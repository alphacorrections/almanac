// Due dates from Tally, shown in the planner. Tally makes a code that can only read what's due (name, date,
// amount). The last answer is kept on this phone, so the dates are there with no signal.
import { CLOUD } from "./cloud.js";
import { get, prefs, saveUi, ui } from "./store.js";

export const TALLY = { err: "", busy: null };
export const linked = () => CLOUD.on() && !!prefs().tally;
/** Tally's due dates as if they were bills in the planner. Ticking one here is a mark in Almanac only. */
export const tallyTasks = () => (!linked() || !ui.due ? [] : ui.due.items.map((x) => {
  const id = "tally." + x.id;
  return { id, title: x.name, date: x.d, time: null, dur: null, repeat: "", cat: "bill", amount: x.a, tally: true, paid: !!x.paid, done: !!x.paid || !!get("paid." + x.id), made: 0 };
}));
/** Asks Tally again, at most every ten minutes unless told to. Returns true if anything changed. */
export function pullTally(force) {
  const code = prefs().tally; if (!linked()) return Promise.resolve(false);
  if (TALLY.busy) return TALLY.busy;
  if (!force && ui.due && Date.now() - ui.due.at < 600000) return Promise.resolve(false);
  return (TALLY.busy = (async () => {
    const was = JSON.stringify((ui.due && ui.due.items) || []);
    try {
      const j = await (await fetch(__TALLY__ + "/functions/v1/almanac", { method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(20000), body: JSON.stringify({ code }) })).json();
      if (prefs().tally !== code) return false;
      if (j.ok) { TALLY.err = ""; ui.due = { at: Date.now(), items: j.items }; }
      else { TALLY.err = j.error || "Tally couldn’t answer. Try again."; if (j.gone) ui.due = { at: Date.now(), items: [] }; }
      saveUi();
    } catch (e) { TALLY.err = "Can’t reach Tally right now. These are the last dates it sent."; }
    return was !== JSON.stringify((ui.due && ui.due.items) || []);
  })().finally(() => { TALLY.busy = null; }));
}
