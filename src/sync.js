// Copies changes both ways. Pull first, then push, so a newer edit from the other device is never overwritten.
import { CLOUD } from "./cloud.js";
import { items, ui, saveUi, changed, clearAll, take, sent } from "./store.js";
import { pushBlobs, sweep, unsent } from "./blobs.js";
export const sync = { state: "off", at: 0, error: "" };
let running = null, again = false, timer = 0, tell = () => {};
export const onSync = (f) => { tell = f; };
export const soon = () => { clearTimeout(timer); timer = setTimeout(run, 1200); };
export const waiting = () => { let n = 0; for (const x of items.values()) if (x.dirty) n++; return n; };

export function run() {
  if (!CLOUD.on()) { if (sync.state !== "lost") sync.state = "off"; tell(); return Promise.resolve(); }
  if (running) { again = true; return running; }
  sync.state = "busy";
  running = once().then(
    () => { sync.state = "ok"; sync.at = Date.now(); sync.error = ""; },
    (e) => { sync.state = CLOUD.on() ? "wait" : "lost"; sync.error = e.message; },
  ).then(() => { running = null; tell(); if (again) { again = false; if (sync.state === "ok") soon(); } });
  return running;
}
async function once() {
  await CLOUD.token();
  // Another person signing in on this phone starts clean. Their planner never mixes with the last one.
  if (ui.owner && ui.owner !== CLOUD.s.uid) { await clearAll(); changed(true); }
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
  let last = ui.cursor, moved = false;
  for (let off = 0; ; off += 500) {
    const rows = await CLOUD.api("GET", `items?select=id,kind,data,deleted,edited_at,synced_at&kind=neq.blob&synced_at=gte.${encodeURIComponent(since)}&order=synced_at,id&limit=500&offset=${off}`);
    for (const r of rows) {
      const at = Date.parse(r.edited_at), mine = items.get(r.id);
      if (!mine || at > mine.at) { take({ id: r.id, kind: r.kind, data: r.data, deleted: r.deleted, at, dirty: false }); moved = true; }
      if (!last || Date.parse(r.synced_at) > Date.parse(last)) last = r.synced_at;
    }
    if (rows.length < 500) break;
  }
  if (last) { ui.cursor = last; saveUi(); }
  if (moved) changed(true);
}
async function push() {
  const list = [...items.values()].filter((x) => x.dirty);
  for (let i = 0; i < list.length; i += 200) {
    const part = list.slice(i, i + 200);
    await CLOUD.api("POST", "items?on_conflict=user_id,id", part.map((x) => ({ id: x.id, kind: x.kind, data: x.data, deleted: x.deleted, edited_at: new Date(x.at).toISOString() })), "resolution=merge-duplicates,return=minimal");
    part.forEach((x) => sent(x.id, x.at));
  }
}
export async function signOut() {
  await run();
  if (waiting() || (await unsent())) throw new Error("Some changes haven't synced yet. Try again when you're online.");
  CLOUD.signOut(); await clearAll(); sync.state = "off"; changed(true);
}
