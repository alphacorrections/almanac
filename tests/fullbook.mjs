// A journal with one very full free page (two photos, 12 drawn lines, 33 stickers, a text box) and one nearly empty one. For timing drags.
//   node tests/fullbook.mjs "passphrase" photo.jpg
import { readFileSync } from "node:fs";
import { b64, makeLock, seal, sealBytes } from "../src/lock.js";
import { STICKERS } from "../src/views/stickers.js";
const [, , pass, photo] = process.argv, { data, key } = await makeLock(pass), l = "lock.full", rows = [{ id: l, kind: "lock", data: { ...data, saved: true, made: 1 } }];
const page = async (id, p) => rows.push({ id, kind: "page", data: { l, ...(await seal(key, id, p)) } });
const pic = new Uint8Array(readFileSync(photo)), PART = 105000;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const art = [];
for (const [n, x, y] of [["p1", 300, 330], ["p2", 720, 760]]) { const { iv, data: locked } = await sealBytes(key, "blob." + n, pic), of = Math.ceil(locked.length / PART);
  for (let i = 0; i < of; i++) rows.push({ id: `b.${n}.${i}`, kind: "blob", data: { n: i, of, ...(i ? {} : { i: b64(iv) }), c: b64(locked.subarray(i * PART, (i + 1) * PART)) } });
  art.push({ id: "ph" + n, k: "photo", b: n, ar: 0.75, x, y, w: 480, r: n === "p1" ? -4 : 5 }); }
const line = (y, amp) => "M" + Array.from({ length: 120 }, (_, i) => `${60 + i * 7} ${Math.round(y + Math.sin(i / 4) * amp)}`).join("L");
["crayon", "pencil", "glitter", "rainbow", "brush", "marker", "stars", "hearts", "pen", "gel", "crayon", "pencil"].forEach((b, i) => art.push({ id: "ink" + i, k: "ink", b, c: ["pink", "sky", "mint", "grape"][i % 4], sw: 18, d: line(120 + i * 95, 40) }));
Object.keys(STICKERS).slice(0, 32).forEach((s, i) => art.push({ id: "st" + i, k: "sticker", s, x: Math.round(80 + rnd() * 840), y: Math.round(80 + rnd() * 1140), w: 150 + Math.round(rnd() * 120), r: Math.round(rnd() * 30 - 15) }));
art.push({ id: "box1", k: "box", t: "Beach day with everyone. The water was freezing and nobody cared.", f: "hand", c: "ink", bg: "butter", s: 46, x: 500, y: 640, w: 470, h: 200, r: -3 });
art.push({ id: "free", k: "sticker", s: "star", x: 500, y: 1080, w: 230, r: 0 });
await page("full-1", { day: "2026-12-28", text: "Beach day", good: ["", "", ""], made: 2000, art });
await page("bare-1", { day: "2026-12-27", text: "Plain", good: ["", "", ""], made: 1000, art: [{ id: "free", k: "sticker", s: "star", x: 500, y: 600, w: 230, r: 0 }, { id: "box1", k: "box", t: "Words", f: "hand", c: "ink", bg: "butter", s: 46, x: 500, y: 900, w: 470, h: 100, r: 0 }] });
console.log(JSON.stringify(rows));
