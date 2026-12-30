// Brushes, sticker sheets and the daily questions, with no screen.
import test from "node:test";
import assert from "node:assert/strict";
import { BRUSHES, INKS, along, inkArt, inkDefs, pointsOf, touches } from "../src/views/inks.js";
import { HEX, SHEETS_OF, STICKERS } from "../src/views/stickers.js";
import { songOf, songText, songsIn, withoutLinks } from "../src/song.js";
import { say } from "../src/trackers.js";
import { ASK, GENTLE, TOPS, askFor, topFor } from "../src/prompts.js";

test("every brush draws something from a line, a dot, and a line kept before brushes existed", () => {
  for (const b of Object.keys(BRUSHES)) for (const d of ["M10 10L60 40L120 20", "M10 10L11 11"]) { const s = inkArt({ b, c: "pink", sw: 9, d }); assert.ok(s.startsWith("<path"), b); assert.ok(!/NaN|undefined|Infinity/.test(s), b + s.slice(0, 200)); }
  assert.match(inkArt({ c: "pink", sw: 6, d: "M0 0L10 10" }), /stroke="var\(--pink\)" stroke-width="6"/); assert.equal(inkArt({ d: "" }), "");
  assert.ok(!inkArt({ b: "pen", c: '"><script>', sw: "x", d: 'M0 0L9 9"><img>' }).includes("<img"), "whatever is in a saved line, only its numbers are used"); assert.match(inkArt({ b: "constructor", c: "ink", sw: 4, d: "M0 0L9 9" }), /stroke-width="4"/);
});
test("patterns are made once per color, and only when needed", () => {
  const p = inkDefs([{ b: "crayon", c: "pink" }, { b: "crayon", c: "pink" }, { b: "crayon", c: "sky" }, { b: "pen", c: "red" }]); assert.equal(p.match(/<pattern/g).length, 2); assert.equal(inkDefs([{ b: "pen", c: "ink" }]), "");
});
test("stamps are spaced along the line, and the eraser knows what it touches", () => {
  assert.deepEqual(along([[0, 0], [100, 0]], 25).map((q) => q[0]), [0, 25, 50, 75, 100]); assert.ok(along([[0, 0], [100000, 0]], 10).length <= 90);
  const e = { b: "pen", sw: 6, d: "M0 0L100 0" }; assert.ok(touches(e, 50, 15, 16)); assert.ok(!touches(e, 50, 60, 16)); assert.deepEqual(pointsOf("M1 2L3 4"), [[1, 2], [3, 4]]);
});
test("sticker names never clash, the first two dozen are all still there, and each can be recolored", () => {
  const names = SHEETS_OF.flatMap((g) => Object.keys(g[1])); assert.equal(new Set(names).size, names.length); assert.ok(names.length >= 180, String(names.length));
  for (const k of "star heart sparkle sun moon cloud rainbow flower leaf sprout cat paw cup cake cherry mushroom balloon bow note book camera plane house done".split(" ")) assert.ok(STICKERS[k], k);
  for (const [k, s] of Object.entries(STICKERS)) if (!s.w) { assert.ok(!/NaN|undefined/.test(s[1]), k); assert.ok(s[0], k); } assert.equal(new Set(INKS).size, INKS.length); assert.ok(Object.keys(HEX).length >= 8);
});
test("the question changes every day and none comes back for months", () => {
  const days = Array.from({ length: ASK.length }, (_, i) => new Date(Date.UTC(2026, 11, 30 + i, 12)).toISOString().slice(0, 10)); assert.equal(new Set(days.map((d) => askFor(d))).size, ASK.length); assert.ok(ASK.length >= 120);
  for (let i = 1; i < days.length; i++) assert.notEqual(topFor(days[i]), topFor(days[i - 1])); assert.equal(new Set(days.slice(0, TOPS.length).map((d) => topFor(d))).size, TOPS.length);
  assert.ok(GENTLE.includes(askFor("2026-12-30", true))); assert.notEqual(askFor("2026-12-30", false, 1), askFor("2026-12-30")); assert.equal(askFor("2025-01-01").length > 5, true);
});

test("a song keeps its name and link in one line, and a day with a link never goes to pAIge", () => {
  const T = "11dFghVXANMlKmJXsNCbNl", v = songText("Cut To The Feeling", "track", T); assert.deepEqual(songOf(v), { title: "Cut To The Feeling", kind: "track", id: T, url: `https://open.spotify.com/track/${T}` });
  assert.equal(songOf("Dreams, Fleetwood Mac").id, ""); assert.equal(songOf(`https://open.spotify.com/intl-pt/track/${T}?si=x`).title, "A song on Spotify"); assert.equal(say({ id: "leaf.song", type: "note" }, v), "Cut To The Feeling"); assert.equal(say({ id: "leaf.food", type: "note" }, "Toast"), "Toast");
  const logs = { "2026-12-01": v, "2026-12-02": "Hummed something", "2026-12-03": v, "2026-12-04": songText("Album", "album", T) }, s = songsIn(logs, ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]); assert.deepEqual([s.all.length, s.ids, s.left], [4, [`track:${T}`], 2]);
  assert.deepEqual(withoutLinks({ ...logs, x: "https://spotify.link/abc" }), { "2026-12-02": "Hummed something" });
});
