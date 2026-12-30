// Invitations. An event can carry guests: other people on Almanac. The server keeps a copy of its name, day, time, length,
// repeats, icon and color, and nothing else, and hands it to the people invited. The owner's to-do stays the real one: when it
// changes or goes away, the copy follows. What I'm invited to is kept on this phone and never copied into my own planner.
import { addDays, today } from "./dates.js";
import { CLOUD } from "./cloud.js";
import { get, items, prefs, saveUi, ui } from "./store.js";

export const SHARE = { busy: null, again: false, at: 0, err: "", timer: 0, unknown: new Set(), moved: () => {} };
const kept = () => (CLOUD.on() && ui.shared) || { sent: [], got: [] };
const local = (email) => String(email || "Someone").split("@")[0];
export const hostOf = (g) => g.name || local(g.email);

/* ---------- what I've shared ---------- */
const text = (s, n) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
/** The part of a to-do that travels. The server cuts it down the same way, so the two copies can be compared. */
export function wire(t) {
  const skip = t.repeat && t.skip ? Object.keys(t.skip).filter((d) => t.skip[d]).sort().slice(-60) : [];
  return { title: text(t.title, 300), date: t.date, time: t.time ?? null, dur: t.dur || null, repeat: t.repeat || "", skip, icon: t.icon || "", color: t.color || "" };
}
const list = (g) => [...g].sort().join();
const fresh = (t) => !!t.repeat || t.date >= addDays(today(), -30);
/** What the server doesn't have right yet: { events, cancel, wait }. wait is how long until a deletion counts, so Undo can win. */
export function diff(rows, sent, now = Date.now(), unknown = new Set()) {
  const events = [], cancel = []; let wait = 0;
  const there = new Map(sent.map((e) => [e.id, e]));
  for (const x of rows) {
    if (x.kind !== "task") continue;
    const e = there.get(x.id), t = x.data, guests = t.cat === "event" && !x.deleted ? (t.guests || []).filter((g) => !unknown.has(g)) : [];
    if (x.deleted) { if (e && !e.cancelled) { const left = 8000 - (now - x.at); if (left > 0) wait = Math.max(wait, left); else cancel.push(x.id); } continue; }
    if (!fresh(t) || (!guests.length && (!e || e.cancelled || !e.guests.length))) continue;
    if (!e || e.cancelled || JSON.stringify(e.data) !== JSON.stringify(wire(t)) || list(e.guests.map((g) => g.email)) !== list(guests)) events.push({ id: x.id, ...wire(t), guests, ...(t.origin ? { origin: t.origin } : {}) });
  }
  return { events, cancel, wait };
}
export const sentOf = (id) => kept().sent.find((e) => e.id === id && !e.cancelled) || null;
/** The people on one of my events: [{ email, name, status }]. status is "new" until the server has it. */
export function guestsOf(t) {
  const e = sentOf(t.id), known = prefs().people || [];
  return (t.guests || []).map((email) => { const g = e && e.guests.find((x) => x.email === email), p = known.find((x) => x.e === email); return { email, name: (p && p.n) || (g && g.name) || local(email), status: g ? g.status : "new" }; });
}

/* ---------- what I'm invited to ---------- */
export const keyOf = (g) => `with.${g.owner}.${g.id}`;
const ahead = (g) => g.data && !g.cancelled && (g.data.repeat || g.data.date >= today());
export const asked = () => kept().got.filter((g) => g.status === "asked" && ahead(g));
export const declined = () => kept().got.filter((g) => g.status === "no" && ahead(g));
export const inviteOf = (key) => kept().got.find((g) => keyOf(g) === key) || null;
/** Events I said yes to, as if they were in my planner. My ticks, skips and reminder for them are my own. */
export const sharedTasks = () => kept().got.filter((g) => g.status === "yes" && !g.cancelled && g.data).map((g) => {
  const id = keyOf(g), mine = get(id) || {}, { skip, ...d } = g.data;
  return { ...d, id, cat: "event", host: hostOf(g), skip: { ...Object.fromEntries(skip.map((x) => [x, true])), ...(mine.skip || {}) }, done: !!mine.done, doneOn: mine.doneOn || {}, ...(mine.remind != null ? { remind: mine.remind } : {}), notes: "", amount: null, made: 0 };
});

/* ---------- keeping both sides the same ---------- */
/** Things worth saying since last time: something I said yes to moved, or was called off. */
export function newsFrom(was, now, day) {
  const out = [];
  for (const g of now) {
    const o = was.find((x) => keyOf(x) === keyOf(g)); if (!o || o.status !== "yes" || o.cancelled || !o.data || !g.data) continue;
    if (!o.data.repeat && o.data.date < day) continue;
    if (g.cancelled) out.push({ id: keyOf(g), how: "off", who: hostOf(g), title: o.data.title, date: o.data.date, time: o.data.time });
    else if (g.data.date !== o.data.date || g.data.time !== o.data.time || g.data.repeat !== o.data.repeat) out.push({ id: keyOf(g), how: "moved", who: hostOf(g), title: g.data.title, date: g.data.date, time: g.data.time });
  }
  return out;
}
function keep(j) {
  const was = kept(), pic = JSON.stringify([was.sent, was.got]), news = newsFrom(was.got, j.got, today());
  ui.shared = { sent: j.sent, got: j.got }; if (news.length) ui.news = [...(ui.news || []).filter((n) => !news.some((x) => x.id === n.id)), ...news].slice(-8);
  saveUi(); return news.length > 0 || pic !== JSON.stringify([j.sent, j.got]);
}
/** Sends what changed here and asks what changed there. Without changes it asks about once a minute. Run it after the planner has synced. */
export function syncShares(force) {
  if (!CLOUD.on()) return Promise.resolve(false);
  if (SHARE.busy) { SHARE.again = true; return SHARE.busy; }
  const d = diff(items.values(), kept().sent, Date.now(), SHARE.unknown);
  if (d.wait) { clearTimeout(SHARE.timer); SHARE.timer = setTimeout(() => syncShares(), d.wait + 200); }
  if (!force && !d.events.length && !d.cancel.length && Date.now() - SHARE.at < 50000) return Promise.resolve(false);
  const uid = CLOUD.s.uid;
  return (SHARE.busy = (async () => {
    let moved = false;
    for (let i = 0, now = d; i < 2; i++) {   // a second time only if what came back still isn't right, say after another phone's change
      const j = await CLOUD.fn("share", { action: "sync", events: now.events, cancel: now.cancel, ...(prefs().name ? { name: prefs().name } : {}) });
      if (!CLOUD.on() || CLOUD.s.uid !== uid) return false;
      if (!j || !j.ok) { SHARE.err = (j && j.error) || "Couldn’t reach the server."; return moved; }
      SHARE.err = j.error || ""; SHARE.at = Date.now(); (j.unknown || []).forEach((e) => SHARE.unknown.add(e)); moved = keep(j) || moved;
      now = diff(items.values(), kept().sent, Date.now(), SHARE.unknown); if ((!now.events.length && !now.cancel.length) || j.error) break;
    }
    return moved;
  })().catch(() => false).then((moved) => { SHARE.busy = null; if (moved) SHARE.moved(); if (SHARE.again) { SHARE.again = false; clearTimeout(SHARE.timer); SHARE.timer = setTimeout(() => syncShares(), 400); } return moved; }));
}
export async function answer(g, yes) {
  const j = await CLOUD.fn("share", { action: "answer", owner: g.owner, id: g.id, yes, ...(prefs().name ? { name: prefs().name } : {}) });
  if (j && j.got) keep(j); if (!j || !j.ok) throw new Error((j && j.error) || "Couldn’t reach the server.");
}
export const findPerson = (email) => CLOUD.fn("share", { action: "find", email });
