// Makes a journal the way the version before the book saved it (2026.12.30.3): a lock, a page of writing, and a scrapbook
// page with one of everything on it, photo included. Prints the rows the server would hold.
//   node tests/oldbook.mjs "passphrase" photo.jpg
import { readFileSync } from "node:fs";
import { b64, makeLock, seal, sealBytes } from "../src/lock.js";
const [, , pass, photo] = process.argv, { data, key } = await makeLock(pass), l = "lock.old", rows = [{ id: l, kind: "lock", data: { ...data, saved: true, made: 1 } }];
const page = async (id, p) => rows.push({ id, kind: "page", data: { l, ...(await seal(key, id, p)) } });
await page("old-1", { day: "2026-12-27", text: "First page ever.\nIt rained.", good: ["Soup", "", "Socks"], made: 1000 });
const pic = new Uint8Array(readFileSync(photo)), { iv, data: locked } = await sealBytes(key, "blob.pic1", pic), PART = 105000, of = Math.ceil(locked.length / PART);
for (let i = 0; i < of; i++) rows.push({ id: `b.pic1.${i}`, kind: "blob", data: { n: i, of, ...(i ? {} : { i: b64(iv) }), c: b64(locked.subarray(i * PART, (i + 1) * PART)) } });
await page("old-2", { day: "2026-12-28", text: "Beach day", good: ["", "", ""], made: 2000, top: "Three things you noticed", ask: "What are you looking forward to?", said: "Lemon cake", art: [
  { id: "aa", k: "photo", b: "pic1", ar: 0.75, x: 420, y: 500, w: 520, r: -4 }, { id: "bb", k: "tape", c: "mint", x: 430, y: 300, w: 380, r: 6 }, { id: "cc", k: "sticker", s: "heart", c: "sky", x: 800, y: 900, w: 210, r: 12 },
  { id: "dd", k: "text", t: "best day ever", f: "hand", c: "butter", x: 500, y: 1100, w: 76, r: -3 }, { id: "ee", k: "ink", b: "crayon", c: "pink", sw: 9, d: "M100 1200L300 1180L520 1210" }, { id: "ff", k: "ink", c: "ink", sw: 6, d: "M600 1200L700 1180" }] });
console.log(JSON.stringify(rows));
