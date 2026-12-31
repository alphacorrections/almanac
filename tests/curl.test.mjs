import assert from "node:assert/strict";
import { test } from "node:test";
import { GONE, across, bend, over, sheet, when } from "../src/curl.js";

const near = (a, b, by = 0.02) => Math.abs(a - b) <= by;
test("a page starts flat on the right and ends flat on the left", () => {
  const a = bend(0, 10), z = bend(1, 10); assert.ok(near(a.edge.x, 1) && near(a.edge.z, 0)); assert.ok(near(z.edge.x, -1) && near(z.edge.z, 0));
  for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) { const b = bend(t, 10); assert.ok(b.every((s) => s.z > -0.001) && b.edge.z > 0, "never through the book"); for (let i = 1; i < 10; i++) assert.ok(b[i].a >= b[i - 1].a, "the outer edge leads"); }
});
test("the strips stay joined, so there are no gaps in the paper", () => { for (const t of [0.2, 0.5, 0.8]) { const b = bend(t, 8); for (let i = 1; i < 8; i++) assert.ok(near(Math.hypot(b[i].x - b[i - 1].x, b[i].z - b[i - 1].z), 1 / 8, 1e-9)); } });
test("the edge only ever goes one way, and stays under the finger", () => {
  for (const [dir, one] of [[1, false], [-1, false], [1, true], [-1, true]]) {
    let last = -1; for (let u = 0; u <= 1.0001; u += 0.05) { const q = across(over(u, dir, one), 10, 400, one), p = dir > 0 ? q : 1 - q; assert.ok(p >= last - 1e-9); last = p; }
    for (const p of [0.1, 0.35, 0.6, 0.9]) { const q = across(over(when(p, { n: 10, w: 400, dir, one }), dir, one), 10, 400, one); assert.ok(near(dir > 0 ? q : 1 - q, p, 0.01), `${dir} ${one} ${p} ${q}`); }
  }
});
test("keyframes are in order, start and end where the page rests, and each strip shows one side at a time", () => {
  for (const o of [{}, { from: 0.2, to: 0.9 }, { one: true }, { dark: true }, { dir: -1 }]) {
    const s = sheet({ n: 8, w: 300, dir: 1, ...o });
    for (const side of [s.front, s.back]) for (const [move, show] of side) { for (const f of [move, show]) { assert.equal(f[0].offset, 0); assert.equal(f[f.length - 1].offset, 1); for (let i = 1; i < f.length; i++) assert.ok(f[i].offset >= f[i - 1].offset); } assert.ok(move.every((k) => !/NaN/.test(k.transform + k.filter))); }
    s.front.forEach(([, a], i) => { const b = s.back[i][1]; assert.deepEqual(a.map((k) => k.opacity), b.map((k) => 1 - k.opacity)); });
  }
  assert.ok(GONE > 0.6 && GONE < 1);
});
