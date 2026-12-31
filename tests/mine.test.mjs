import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { asLines, madeArt, madeWidth, readDrawing, readHead, readShape } from "../src/mine.js";

const all = JSON.parse(readFileSync(new URL("./sketches.json", import.meta.url)));
test("every shape in a normal drawing is read", () => {
  for (const [k, l] of Object.entries(all)) { const d = { ...readHead(l[0]), a: l.slice(1).map(readShape) }; assert.ok(!d.a.includes(null), k); assert.match(madeArt(d), /^<svg class="stkart made" viewBox="0 0 \d+ \d+"/); assert.deepEqual(readDrawing(JSON.parse(JSON.stringify(d))), d, "kept and read back the same"); }
});
test("a drawing can only ever be a drawing", () => {
  assert.equal(readShape({ p: 'M0 0"/><script>alert(1)</script>', f: "pink" }), null); assert.equal(readShape({ p: "M0 0Lurl(x)" }), null); assert.equal(readShape({ p: "x" }), null); assert.equal(readShape({ c: [1, 2, "3\" onload=x"] }), null);
  assert.equal(readShape({ c: [1, 2] }), null); assert.equal(readShape({ e: [1, 2, 0, 4] }), null); assert.equal(readShape({ r: [1, NaN, 3, 4] }), null); assert.equal(readShape("<img>"), null); assert.equal(readShape(null), null); assert.equal(readShape({ image: "http://x" }), null);
  const s = readShape({ c: [1, 2, 3], f: 'red" onload="x', line: "url(http://x)", l: "9" }); assert.deepEqual(s, { c: [1, 2, 3], f: "white" });
  const art = madeArt({ v: [100, 100], n: "x", e: 1, a: [readShape({ t: '<b onclick="x">hi</b>', at: [5, 5], s: 900 })] }); assert.ok(!art.includes("<b")); assert.ok(art.includes("&lt;b"));
  assert.equal(readShape({ c: [1e9, -1e9, 3], f: "__proto__" }).c[0], 640); assert.equal(readShape({ c: [1, 2, 3], f: "constructor" }).f, "white");
});
test("sizes, names and edges are kept sensible", () => {
  assert.equal(readHead({ size: [100] }), null); assert.equal(readHead({}), null); assert.deepEqual(readHead({ size: [5000, 1], name: "  ", edge: false }), { v: [240, 40], n: "Your sticker", e: 0 }); assert.equal(readHead({ size: [100, 100], name: "a".repeat(99) }).n.length, 40);
  assert.equal(readDrawing({ v: [100, 100], a: [] }), null); assert.equal(readDrawing(null), null); assert.equal(readDrawing({ v: [100, 100], a: Array(99).fill({ c: [1, 2, 3], f: "sky" }) }).a.length, 60);
  assert.equal(madeWidth({ v: [100, 100] }), 280); assert.equal(madeWidth({ v: [200, 64] }), 495); assert.ok(madeWidth({ v: [170, 220] }) > 850);
});
test("what goes back to be changed is what Claude drew", () => { const l = all.cocoa, d = readDrawing({ ...readHead(l[0]), a: l.slice(1) }), back = asLines(d); assert.deepEqual(back[0], l[0]); assert.equal(back.length, l.length); assert.deepEqual(back[6], l[6]); });
test("words are shrunk to fit their sticker", () => { const art = madeArt({ v: [100, 60], n: "x", e: 0, a: [readShape({ t: "a very long set of words", at: [50, 30], s: 60 })] }); assert.ok(+/font-size="([\d.]+)"/.exec(art)[1] < 9); });
