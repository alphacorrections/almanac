// Copies changes both ways. Pull first, then push, so a newer edit from the other device is never overwritten.
import { CLOUD } from "./cloud.js";
import { items, ui, saveUi, changed, clearAll, take, sent } from "./store.js";
import { pushBlobs, sweep, unsent } from "./blobs.js";
export const sync = { state: "off", at: 0, error: "" };
/** Things the server said no to, by id: when they were last changed, and why. Each stays safe on this phone and is only sent again once it changes. */
export const refused = new Map();
/** Did the database say no to the row itself: too big, or something in it that it can't keep? Being down, busy or out of reach isn't that. */
const isNo = (e) => e.status === 413 || (e.status === 400 && /^(22|23502|23514|54)/.test(e.code || ""));
let running = null, again = false, timer = 0, tell = () => {}, misses = 0;
export const onSync = (f) => { tell = f; };
export const soon = () => { clearTimeout(timer); timer = setTimeout(run, 1200); };
export const waiting = () => { let n = 0; for (const x of items.values()) if (x.dirty) n++; return n; };
/** What's stuck on this phone, if anything: [{ id, kind, why }]. */
export const stuck = () => [...refused].filter(([id, r]) => { const x = items.get(id); return x && x.dirty && x.at === r.at; }).map(([id, r]) => ({ id, kind: items.get(id).kind, why: r.why }));

export function run() {
  if (!CLOUD.on()) { if (sync.state !== "lost") sync.state = "off"; tell(); return Promise.resolve(); }
  if (running) { again = true; return running; }
  sync.state = "busy";
  running = once().then(
    () => { sync.state = "ok"; sync.at = Date.now(); sync.error = ""; misses = 0; },
    (e) => { sync.state = CLOUD.on() ? "wait" : "lost"; sync.error = e.message; if (sync.state === "wait") later(); },
  ).then(() => { running = null; tell(); if (again) { again = false; if (sync.state === "ok") soon(); } });
  return running;
}
/** Tries again after 2 to 4 seconds, then twice as long each time, up to about a minute. The odd length keeps phones from all coming back at the same moment. */
function later() { const most = Math.min(60000, 4000 * 2 ** misses++); clearTimeout(timer); timer = setTimeout(() => { if (!document.hidden) run(); }, most / 2 + (Math.random() * most) / 2); }
async function once() {
  await CLOUD.token();
  // Another person signing in on this phone starts clean. Their planner never mixes with the last one.
  if (ui.owner && ui.owner !== CLOUD.s.uid) { await clearAll(); refused.clear(); changed(true); }
  ui.owner = CLOUD.s.uid; saveUi();
  // Photos go up before the pages that show them, so another device never finds a page waiting on its pictures.
  // A photo that won't go up doesn't hold back everything else. It's tried again next time.
  await pull(); let late = null;
  try { await pushBlobs(); } catch (e) { late = e; }
  await push();
  try { await sweep(); } catch (e) { late = late || e; }
  if (late) throw late;
}
async function pull() {
  // Look back a minute so a row saved at the same moment as the last pull isn't missed.
  const since = ui.cursor ? new Date(Date.parse(ui.cursor) - 60000).toISOString() : "1970-01-01T00:00:00Z";
  let last = ui.cursor, moved = false, from = since, off = 0;
  // Each batch starts from the last row of the one before, not from a count, so a row that's changed meanwhile can't push another one past unseen.
  for (;;) {
    const rows = await CLOUD.api("GET", `items?select=id,kind,data,deleted,edited_at,synced_at&kind=neq.blob&synced_at=gte.${encodeURIComponent(from)}&order=synced_at,id&limit=500&offset=${off}`);
    for (const r of rows) {
      const at = Date.parse(r.edited_at), mine = items.get(r.id);
      if (!mine || at > mine.at) { take({ id: r.id, kind: r.kind, data: r.data, deleted: r.deleted, at, dirty: false }); moved = true; }
      if (!last || Date.parse(r.synced_at) > Date.parse(last)) last = r.synced_at;
    }
    if (rows.length < 500) break; const end = rows[rows.length - 1].synced_at; if (end === from) off += 500; else { from = end; off = 0; }
  }
  if (last) { ui.cursor = last; saveUi(); }
  if (moved) changed(true);
}
async function push() {
  const list = [...items.values()].filter((x) => x.dirty && (refused.get(x.id) || {}).at !== x.at);
  for (let i = 0; i < list.length; i += 200) await send(list.slice(i, i + 200));
}
/** Sends some rows. The server takes all of a batch or none of it, so if it says no, the batch is halved until only the row it won't take is left out. */
async function send(part) {
  try {
    await CLOUD.api("POST", "items?on_conflict=user_id,id", part.map((x) => ({ id: x.id, kind: x.kind, data: x.data, deleted: x.deleted, edited_at: new Date(x.at).toISOString() })), "resolution=merge-duplicates,return=minimal");
    for (const x of part) { sent(x.id, x.at); refused.delete(x.id); }
  } catch (e) {
    if (!isNo(e)) throw e; if (part.length === 1) { refused.set(part[0].id, { at: part[0].at, why: e.message }); return; }
    const half = part.length >> 1; await send(part.slice(0, half)); await send(part.slice(half));
  }
}
export async function signOut() {
  await run();
  if (waiting() || (await unsent())) throw new Error("Some changes haven't synced yet. Try again when you're online.");
  CLOUD.signOut(); await clearAll(); refused.clear(); sync.state = "off"; changed(true);
}
