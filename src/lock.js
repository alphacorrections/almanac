// The journal's lock. Pages are encrypted on the phone before they're saved or synced, so the database only ever
// holds scrambled text. One random key locks the pages. That key is itself locked twice: once with the passphrase,
// once with the recovery code. Without either one, nobody can open the pages, including whoever runs the server.
const S = crypto.subtle, enc = new TextEncoder(), dec = new TextDecoder(), ROUNDS = 600000;
const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
const b64 = (buf) => { const a = new Uint8Array(buf); let s = ""; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return btoa(s); };
const raw64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const gcm = (iv, label) => ({ name: "AES-GCM", iv, additionalData: enc.encode(label) });

async function stretch(secret, salt, rounds) {
  const base = await S.importKey("raw", enc.encode(secret.normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
  return S.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: rounds }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function wrap(raw, secret, label) {
  const salt = rnd(16), iv = rnd(12);
  return { s: b64(salt), i: b64(iv), n: ROUNDS, c: b64(await S.encrypt(gcm(iv, label), await stretch(secret, salt, ROUNDS), raw)) };
}
const unwrap = async (w, secret, label) => S.decrypt(gcm(raw64(w.i), label), await stretch(secret, raw64(w.s), w.n), raw64(w.c));
// The working key can't be read back out of the browser, only used.
const useKey = (raw) => S.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);

const ABC = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";   // no I, L, O or U, so it's hard to misread
const newCode = () => Array.from(rnd(20), (b) => ABC[b & 31]).join("").replace(/(.{4})(?=.)/g, "$1-");
export const cleanCode = (s) => s.toUpperCase().replace(/O/g, "0").replace(/[IL]/g, "1").replace(/[^0-9A-Z]/g, "");

export async function makeLock(pass) {
  const raw = rnd(32), code = newCode();
  const data = { v: 1, pass: await wrap(raw, pass, "pass"), code: await wrap(raw, cleanCode(code), "code") };
  const key = await useKey(raw); raw.fill(0);
  return { data, key, code };
}
/** Opens the lock with the passphrase or the recovery code. Returns null when neither fits. */
async function openRaw(data, secret) {
  try { return new Uint8Array(await unwrap(data.pass, secret, "pass")); } catch (e) { /* not the passphrase */ }
  const code = cleanCode(secret);
  if (code.length === 20) try { return new Uint8Array(await unwrap(data.code, code, "code")); } catch (e) { /* not the code either */ }
  return null;
}
export async function openLock(data, secret) { const raw = await openRaw(data, secret); if (!raw) return null; const key = await useKey(raw); raw.fill(0); return key; }
/** A new passphrase for the same pages. The recovery code stays the same. */
export async function changePass(data, secret, pass) {
  const raw = await openRaw(data, secret); if (!raw) return null;
  const next = { ...data, pass: await wrap(raw, pass, "pass") }; raw.fill(0); return next;
}
// A page is tied to its own id, so scrambled pages can't be swapped around.
export async function seal(key, id, page) { const iv = rnd(12); return { i: b64(iv), c: b64(await S.encrypt(gcm(iv, id), key, enc.encode(JSON.stringify(page)))) }; }
export async function unseal(key, id, x) { return JSON.parse(dec.decode(await S.decrypt(gcm(raw64(x.i), id), key, raw64(x.c)))); }
// A photo is scrambled the same way as a page, as bytes, and tied to its own id.
export async function sealBytes(key, id, bytes) { const iv = rnd(12); return { iv, data: new Uint8Array(await S.encrypt(gcm(iv, id), key, bytes)) }; }
export async function unsealBytes(key, id, iv, data) { return new Uint8Array(await S.decrypt(gcm(iv, id), key, data)); }
export { b64, raw64 };
/** A fresh recovery code, for when the first one was never saved. The old code stops working. */
export async function freshCode(data, secret) {
  const raw = await openRaw(data, secret); if (!raw) return null;
  const code = newCode(), next = { ...data, code: await wrap(raw, cleanCode(code), "code") }; raw.fill(0); return { data: next, code };
}
