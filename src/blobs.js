// Photos on journal pages. Each one is scrambled with the journal's key before it's kept or synced, the same
// as the pages. They live apart from everything else, so opening the app never has to load every photo.
import { CLOUD } from "./cloud.js";
import { b64, raw64, sealBytes, unsealBytes } from "./lock.js";
import { idb, newId } from "./store.js";

const PART = 105000;   // bytes in each row on the server, which keeps every row well under the row size limit
const notes = () => idb("pics", "readonly", (s) => s.getAll());                     // { id, page, parts, sent, dead, at } and no picture
const note = (n) => idb("pics", "readwrite", (s) => { s.put(n); });
const up = (rows) => CLOUD.api("POST", "items?on_conflict=user_id,id", rows, "resolution=merge-duplicates,return=minimal");

/** Scrambles a photo and keeps it on this phone. Returns its id. */
export async function addBlob(key, page, bytes) {
  const id = newId(), { iv, data } = await sealBytes(key, "blob." + id, bytes);
  await idb("blobs", "readwrite", (s) => { s.put({ id, iv, data }); });
  await note({ id, page, parts: Math.max(1, Math.ceil(data.length / PART)), sent: false, dead: 0, at: Date.now() });
  return id;
}
/** The photo itself, from this phone or else from the server. null when it isn't anywhere yet. */
export async function readBlob(key, id, page) {
  let row = await idb("blobs", "readonly", (s) => s.get(id));
  if (!row && CLOUD.on()) {
    const rows = (await CLOUD.api("GET", `items?select=id,data,deleted&kind=eq.blob&id=like.b.${id}.*`)).filter((r) => !r.deleted && r.data && r.data.c).sort((a, b) => a.data.n - b.data.n);
    if (!rows.length || rows.length !== rows[0].data.of) return null;
    const chunks = rows.map((r) => raw64(r.data.c)), data = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0)); let at = 0;
    for (const c of chunks) { data.set(c, at); at += c.length; }
    row = { id, iv: raw64(rows[0].data.i), data };
    await idb("blobs", "readwrite", (s) => { s.put(row); });
    await note({ id, page, parts: rows.length, sent: true, dead: 0, at: Date.now() });
  }
  return row ? unsealBytes(key, "blob." + id, row.iv, row.data) : null;
}
/** Sends the photos the server doesn't have yet, one piece at a time. */
export async function pushBlobs() {
  let late = null; for (const n of await notes()) try { await sendBlob(n); } catch (e) { if (!e.status || e.status >= 500 || e.status === 401) throw e; late = e; }   // one photo that won't go doesn't hold up the others
  if (late) throw late;
}
async function sendBlob(n) {
  if (n.sent || n.dead) return;
  const row = await idb("blobs", "readonly", (s) => s.get(n.id)); if (!row) return;
  for (let i = 0; i < n.parts; i++) await up([{ id: `b.${n.id}.${i}`, kind: "blob", data: { n: i, of: n.parts, ...(i ? {} : { i: b64(row.iv) }), c: b64(row.data.subarray(i * PART, (i + 1) * PART)) }, deleted: false, edited_at: new Date(n.at).toISOString() }]);
  await note({ ...n, sent: true });
}
/** After a page is saved or read: photos it no longer shows are marked to go, and ones it shows again are kept. */
export async function tidy(page, keep) {
  for (const n of await notes()) if (n.page === page) { const dead = keep.has(n.id) ? 0 : n.dead || Date.now(); if (dead !== n.dead) await note({ ...n, dead }); }
}
/** Photos taken off a page a while ago leave this phone and are blanked on the server. The wait leaves time for Undo. */
export async function sweep(now = Date.now(), wait = 600000) {
  for (const n of await notes()) {
    if (!n.dead || now - n.dead < wait) continue;
    if (n.sent) { if (!CLOUD.on()) continue; await up(Array.from({ length: n.parts }, (_, i) => ({ id: `b.${n.id}.${i}`, kind: "blob", data: {}, deleted: true, edited_at: new Date(Math.max(now, n.at + 1)).toISOString() }))); }
    await idb("blobs", "readwrite", (s) => { s.delete(n.id); }); await idb("pics", "readwrite", (s) => { s.delete(n.id); });
  }
}
export const unsent = async () => (await notes()).filter((n) => !n.sent && !n.dead).length;
