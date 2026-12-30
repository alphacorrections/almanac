// What an invitation sends, when it sends it, and what gets said when something changes. No network and no screen.
import test from "node:test";
import assert from "node:assert/strict";
import { diff, newsFrom, wire } from "../src/share.js";
import { addDays, today } from "../src/dates.js";
import { STAMP_SETS, isStamp, stamp, stampAt, stampName } from "../src/stamps.js";
import { STICKERS } from "../src/views/stickers.js";
import { mark } from "../src/trackers.js";
import { FOLKS, MOODS, cat } from "../src/draw.js";

const D = addDays(today(), 3), t = { title: " Date   night ", cat: "event", date: D, time: 1140, dur: 120, repeat: "", notes: "secret", steps: [{ i: "1", t: "secret" }], amount: 5, guests: ["kev@x.com"], made: 1 };
const item = (data, more = {}) => ({ id: "e1", kind: "task", data, deleted: false, at: 1000, ...more }), sent = (data, guests = [{ email: "kev@x.com", status: "asked" }], cancelled = false) => [{ id: "e1", data, guests, cancelled }];
test("only the name, day, time, length, repeats, icon and color go out", () => {
  assert.deepEqual(wire(t), { title: "Date night", date: D, time: 1140, dur: 120, repeat: "", skip: [], icon: "", color: "" });
  assert.deepEqual(wire({ ...t, repeat: "weekly", skip: { "2027-01-10": true, "2027-01-03": true, "2027-01-17": false } }).skip, ["2027-01-03", "2027-01-10"]);
});
test("something is sent only when the server doesn't have it right", () => {
  const e = diff([item(t)], []).events; assert.equal(e.length, 1); assert.ok(!JSON.stringify(e).includes("secret")); assert.deepEqual(e[0].guests, ["kev@x.com"]);
  assert.deepEqual(diff([item(t)], sent(wire(t))), { events: [], cancel: [], wait: 0 }); assert.equal(diff([item({ ...t, done: true, notes: "new" })], sent(wire(t))).events.length, 0, "a tick or a note isn't theirs to know");
  assert.equal(diff([item({ ...t, time: 1200 })], sent(wire(t))).events.length, 1); assert.equal(diff([item(t)], sent(wire(t), undefined, true)).events.length, 1, "brought back");
  assert.deepEqual(diff([item({ ...t, guests: [] })], sent(wire(t))).events[0].guests, [], "the last guest taken off"); assert.deepEqual(diff([item({ ...t, cat: "chore" })], sent(wire(t))).events[0].guests, []);
  assert.equal(diff([item({ ...t, guests: undefined })], []).events.length, 0); assert.equal(diff([item(t)], [], 0, new Set(["kev@x.com"])).events.length, 0, "an email nobody has isn't tried forever");
  assert.equal(diff([item({ ...t, date: "2020-01-01" })], []).events.length, 0, "old things aren't sent");
});
test("a deletion waits for Undo, and a planner that hasn't arrived yet calls nothing off", () => {
  const gone = [item(t, { deleted: true, at: 1000 })]; assert.deepEqual(diff(gone, sent(wire(t)), 3000), { events: [], cancel: [], wait: 6000 }); assert.deepEqual(diff(gone, sent(wire(t)), 9001).cancel, ["e1"]);
  assert.deepEqual(diff(gone, sent(wire(t), undefined, true), 9001).cancel, []); assert.deepEqual(diff([], sent(wire(t)), 9001), { events: [], cancel: [], wait: 0 });
});
test("news is only about what I said yes to", () => {
  const g = (more = {}, d = {}) => ({ owner: "o", id: "e1", name: "Fern", email: "f@x.com", status: "yes", cancelled: false, data: { ...wire(t), ...d }, ...more }), n = (a, b) => newsFrom([a], [b], today()).map((x) => x.how);
  assert.deepEqual(n(g(), g({}, { time: 1200 })), ["moved"]); assert.deepEqual(n(g(), g({ cancelled: true })), ["off"]); assert.deepEqual(n(g(), g({}, { icon: "moon", title: "x" })), []);
  assert.deepEqual(n(g({ status: "asked" }), g({ status: "asked" }, { time: 1200 })), []); assert.deepEqual(n(g({ cancelled: true }), g({ cancelled: true })), []); assert.deepEqual(n(g({}, { date: "2020-01-01" }), g({ cancelled: true }, { date: "2020-01-01" })), [], "the past is left alone");
});

test("every drawing in every set exists, and is blank until there's something to color", () => {
  assert.equal(STAMP_SETS.length, 6); const every = STAMP_SETS.flatMap((s) => s[2]); assert.ok(every.length >= 130, String(every.length)); assert.equal(new Set(every).size, every.length, "in one set only, so opening the picker lands on the right one");
  for (const k of every) { assert.ok(STICKERS[k] && !STICKERS[k].w, k); assert.ok(stampName(k), k); const off = stamp(k, 0), on = stamp(k, 1); assert.ok(!/#[0-9A-F]{6}/.test(off), k + " has color while blank"); assert.match(on, /#[0-9A-Fa-f]{6}|markink/, k); assert.ok(!/NaN|undefined/.test(off + on), k); }
  for (const [id, name, list] of STAMP_SETS) { assert.ok(isStamp("mix:" + id)); assert.equal(stampAt("mix:" + id, list.length), list[0]); assert.match(stampName("mix:" + id), new RegExp(name)); }
  for (const bad of ["", null, "mix:", "mix:nope", "constructor", "__proto__", "vine"]) assert.ok(!isStamp(bad), String(bad)); assert.match(stamp("rose", 1, { tint: "sky" }), /#A8D8F9/);
});
test("a tracker without a picked drawing looks the way it always has", () => {
  assert.match(mark({ id: "g", type: "yes", look: "vine", color: "mint" }, true, "2026-12-02", 1), /viewBox="0 0 48 60"/); assert.ok(!mark({ id: "g", type: "yes", look: "doodle", icon: "gone" }, true, "2026-12-02").includes("stamp"), "a drawing that isn't here anymore falls back");
  const half = mark({ id: "w", type: "count", goal: 8, icon: "drop" }, 4, "2026-12-02"); assert.match(half, /<svg x="0" y="24"/); assert.match(mark({ id: "e", type: "scale", icon: "slove" }, 5, "2026-12-02"), /#FFDD75/);
  assert.equal(cat("happy"), cat("happy", "nobody")); for (const w of Object.keys(FOLKS)) for (const m of ["", ...Object.keys(MOODS)]) assert.ok(!/NaN|undefined/.test(cat(m, w)), w + m);
});
