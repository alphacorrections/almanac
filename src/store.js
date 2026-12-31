// Everything lives on the phone first, in its own small database, so the app works with no signal.
// sync.js copies it to the server.
export const items = new Map();                  // id -> { id, kind, data, deleted, at, dirty }
const UI = "almanac.ui";
export const ui = (() => { try { return JSON.parse(localStorage.getItem(UI)) || {}; } catch (e) { return {}; } })(); // this phone only
export function saveUi() { try { localStorage.setItem(UI, JSON.stringify(ui)); } catch (e) { /* nothing here is precious */ } }
export const disk = { ok: true };                // false when the phone refused to keep something
const subs = [];
export const onChange = (fn) => subs.push(fn);
export const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join(""));

/* ---------- the phone's database ---------- */
let db = null;
const open = () => new Promise((yes, no) => {
  const r = indexedDB.open("almanac", 2);
  // blobs holds journal photos (scrambled), pics the short notes about each one. Kept apart so they're never all loaded at once.
  r.onupgradeneeded = () => { const d = r.result, has = (n) => d.objectStoreNames.contains(n); if (!has("items")) d.createObjectStore("items", { keyPath: "id" }); if (!has("keys")) d.createObjectStore("keys"); if (!has("blobs")) d.createObjectStore("blobs", { keyPath: "id" }); if (!has("pics")) d.createObjectStore("pics", { keyPath: "id" }); };
  r.onsuccess = () => { db = r.result; db.onclose = () => { db = null; }; db.onversionchange = () => { db.close(); db = null; }; yes(db); };
  r.onerror = () => no(r.error); r.onblocked = () => no(new Error("blocked"));
});
/** Runs one transaction. iOS can drop the connection while the app is in the background, so a failure gets one fresh try. */
async function tx(store, mode, fn) {
  for (let i = 0; ; i++) {
    try {
      const d = db || (await open());
      return await new Promise((yes, no) => { const t = d.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => yes(q && q.result); t.onerror = t.onabort = () => no(t.error || new Error("not saved")); });
    } catch (e) { try { if (db) db.close(); } catch (x) { /* already gone */ } db = null; if (i) throw e; }
  }
}
export const idb = tx;
export const keyRing = { get: (k) => tx("keys", "readonly", (s) => s.get(k)), set: (k, v) => tx("keys", "readwrite", (s) => { s.put(v, k); }), clear: () => tx("keys", "readwrite", (s) => { s.clear(); }) };

/** Reads what's on the phone. Also picks up edits made in another tab. Returns true if anything was new. */
export async function load() {
  let rows, moved = false;
  try { rows = await tx("items", "readonly", (s) => s.getAll()); } catch (e) { disk.ok = false; return false; }
  for (const r of rows) { const mine = items.get(r.id); if (!mine || r.at > mine.at) { items.set(r.id, r); moved = true; } }
  if (moved) idx = null;
  return moved;
}
const waiting = new Set(); let writing = null;
function write(id) { waiting.add(id); if (!writing) writing = Promise.resolve().then(flush); }
async function flush() {
  while (waiting.size) {
    const ids = [...waiting]; waiting.clear();
    try { await tx("items", "readwrite", (s) => { for (const id of ids) { const x = items.get(id); if (x) s.put(x); } }); if (!disk.ok) { disk.ok = true; tell(true); } }
    catch (e) { ids.forEach((id) => waiting.add(id)); if (disk.ok) { disk.ok = false; tell(true); } break; }
  }
  writing = null;
}
export const settled = async () => { while (writing) await writing; };

/* ---------- reading ---------- */
let idx = null;
function index() {
  if (idx) return idx;
  const kinds = {}, logs = {};
  for (const x of items.values()) {
    if (x.deleted) continue;
    (kinds[x.kind] = kinds[x.kind] || []).push({ ...x.data, id: x.id });
    if (x.kind === "log") (logs[x.data.leaf] = logs[x.data.leaf] || {})[x.data.day] = x.data.v;
  }
  for (const k in kinds) kinds[k].sort((a, b) => (a.made || 0) - (b.made || 0) || (a.id < b.id ? -1 : 1));
  return (idx = { kinds, logs });
}
export const all = (kind) => index().kinds[kind] || [];
/** Days another app filled in (Spotter), by tracker. A day logged by hand always wins, even one cleared by hand. */
export const extra = {};
export const ownLogs = (leaf) => index().logs[leaf] || {};
export const logsOf = (leaf) => (extra[leaf] ? { ...extra[leaf], ...ownLogs(leaf) } : ownLogs(leaf));
export const get = (id) => { const x = items.get(id); return x && !x.deleted ? { ...x.data, id } : null; };
/** The few words that go with a day that's colored in. */
export const noteOf = (leaf, day) => (get(`log.${leaf}.${day}`) || {}).note || "";
export const prefs = () => ({ theme: "lilac", night: "sunset", ...(items.get("prefs") ? items.get("prefs").data : {}) });

/* ---------- changing ---------- */
const tell = (remote) => subs.forEach((f) => f(remote));
export function changed(remote) { idx = null; tell(remote); }
// Each edit is stamped later than the one before it, even inside the same millisecond.
const stamp = (id) => { const old = items.get(id); return Math.max(Date.now(), old ? old.at + 1 : 0); };
function set(x) { items.set(x.id, x); write(x.id); }
export function put(kind, id, data) { const { id: _, ...clean } = data; set({ id, kind, data: clean, deleted: false, at: stamp(id), dirty: true }); changed(); }
export function patch(id, more) { const x = items.get(id); if (x) put(x.kind, id, { ...x.data, ...more }); }
export function remove(id) { const x = items.get(id); if (x) { set({ ...x, deleted: true, at: stamp(id), dirty: true }); changed(); } }
export function restore(id) { const x = items.get(id); if (x) { set({ ...x, deleted: false, at: stamp(id), dirty: true }); changed(); } }
export const setPrefs = (more) => put("setting", "prefs", { ...prefs(), ...more });
/** From the server: no new stamp, nothing left to send. The caller says when a batch is done. */
export function take(x) { set(x); idx = null; }
export function sent(id, at) { const x = items.get(id); if (x && x.at === at) set({ ...x, dirty: false }); } // edited again meanwhile: stays waiting
export async function clearAll() {
  await settled(); items.clear(); idx = null; delete ui.cursor; delete ui.owner; delete ui.due; delete ui.spot; delete ui.shared; delete ui.news; for (const k in extra) delete extra[k]; saveUi();
  await tx("items", "readwrite", (s) => { s.clear(); }); await keyRing.clear();
  await tx("blobs", "readwrite", (s) => { s.clear(); }); await tx("pics", "readwrite", (s) => { s.clear(); });
}
