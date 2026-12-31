// Workouts and Oura nights from Spotter. Spotter makes a code that can only read those. The last answer stays on
// this phone, so it's there with no signal, and it's never copied into Almanac's database.
// Oura's API terms don't allow its data to reach an AI model: nothing in `nights` may go to pAIge.
import { CLOUD } from "./cloud.js";
import { extra, prefs, saveUi, ui } from "./store.js";

export const SPOT = { err: "", busy: null };
export const spotOn = () => CLOUD.on() && !!prefs().spotter;
const got = () => (spotOn() && ui.spot) || { workouts: [], nights: [] };
export const workoutsOn = (day) => got().workouts.filter((w) => w.day === day).sort((a, b) => (a.at < b.at ? -1 : 1));
export const nightOn = (day) => got().nights.find((n) => n.day === day) || null;
export const nightHours = (n) => (n && n.minutes ? Math.round(n.minutes / 6) / 10 : null);
export const hm = (m) => `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ""}`;
const TRAINED = new Set(["strength", "cardio", "yoga", "mobility"]);

/** Colors in Sleep and Gym from Spotter. Anything logged by hand wins (see logsOf in store.js). */
export function spotFill() {
  const { workouts, nights } = got(), sleep = {}, gym = {};
  for (const n of nights) { const h = nightHours(n); if (h) sleep[n.day] = h; }
  for (const w of workouts) if (TRAINED.has(w.kind)) gym[w.day] = true;
  extra["leaf.sleep"] = sleep; extra["leaf.gym"] = gym;
}
/** "52 min, 18 sets" or "31 min, 3.1 mi" */
export const workoutLine = (w) => [w.minutes ? hm(w.minutes).replace(/^0 hr /, "") : "", w.kind === "strength" && w.sets ? `${w.sets} ${w.sets === 1 ? "set" : "sets"}` : "", w.meters > 160 ? `${Math.round(w.meters / 160.934) / 10} mi` : ""].filter(Boolean).join(", ");
export const liftLine = (b) => `${b.weight ? `${b.weight} ${b.unit || "lb"}` : "Body weight"} × ${b.reps}`;
/** The last two weeks of workouts for pAIge. Built field by field, so no sleep, readiness or heart rate can come along. */
export const workoutsForPaige = (from) => got().workouts.filter((w) => w.day >= from).slice(0, 20).map((w) => ({ day: w.day, title: w.title, kind: w.kind, minutes: w.minutes || undefined, sets: w.sets || undefined, best: w.best.slice(0, 6).map((b) => `${b.name}: ${liftLine(b)}`) }));

/** Hand-kept logs for pAIge. A night Oura knows about is left out even if it was adjusted by hand, since that number started with Oura. */
export function logsForPaige(leaf, logs) {
  if (leaf !== "leaf.sleep" || !got().nights.length) return logs;
  return Object.fromEntries(Object.entries(logs).filter(([day]) => !nightOn(day)));
}

/** Asks Spotter again, at most every ten minutes unless told to. Returns true if anything changed. */
export function pullSpotter(force) {
  const code = prefs().spotter; if (!spotOn()) return Promise.resolve(false);
  if (SPOT.busy) return SPOT.busy;
  if (!force && ui.spot && Date.now() - ui.spot.at < 600000) return Promise.resolve(false);
  return (SPOT.busy = (async () => {
    const pic = () => JSON.stringify(ui.spot ? [ui.spot.workouts, ui.spot.nights] : []), was = pic();
    try {
      const j = await (await fetch(__SPOTTER__ + "/functions/v1/almanac", { method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(20000), body: JSON.stringify({ code, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }) })).json();
      if (prefs().spotter !== code) return false;
      if (j.ok) { SPOT.err = ""; ui.spot = { at: Date.now(), workouts: j.workouts, nights: j.nights }; }
      else { SPOT.err = j.error || "Spotter couldn’t answer. Try again."; if (j.gone) ui.spot = { at: Date.now(), workouts: [], nights: [] }; }
      saveUi();
    } catch (e) { SPOT.err = "Can’t reach Spotter right now. This is the last it sent."; }
    spotFill(); return was !== pic();
  })().finally(() => { SPOT.busy = null; }));
}
