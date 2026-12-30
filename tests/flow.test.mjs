// The day and week timelines, the look back, and what's said when something gets finished.
import test from "node:test";
import assert from "node:assert/strict";
import { flowOf, iconOf, pickFew, tall, weekOf } from "../src/flow.js";
import { cheer, lookBack } from "../src/lookback.js";

const D = "2026-12-29", one = (id, time, dur, more) => ({ id, title: id, date: D, time, dur, cat: "todo", made: Date.UTC(2026, 11, 28), ...more });
const shape = (f) => f.rows.map((r) => (r.k === "item" ? r.t.id : r.k === "gap" ? `${r.from}-${r.to}` : r.k)).join(" ");

test("a day runs in order, with half an hour or more shown as free", () => {
  const list = [one("b", 600, 60), one("a", 480, 60), one("c", 670, 30), one("any", null, null)];
  const f = flowOf(list, D);
  assert.equal(shape(f), "a 540-600 b rest c"); assert.deepEqual(f.any.map((t) => t.id), ["any"]);
});
test("now is marked once: before, between, during, after", () => {
  const list = [one("a", 480, 60), one("b", 720, 60)];
  assert.equal(shape(flowOf(list, D, 400)), "now a 540-720 b");
  assert.equal(shape(flowOf(list, D, 600)), "a now 600-720 b", "the free time left starts now, not hours ago");
  assert.equal(shape(flowOf(list, D, 610)), "a now 615-720 b");
  assert.equal(shape(flowOf(list, D, 705)), "a now b", "15 minutes left isn't offered");
  assert.equal(shape(flowOf(list, D, 750)), "a rest b"); assert.equal(flowOf(list, D, 750).rows[2].on, true);
  assert.equal(shape(flowOf(list, D, 900)), "a rest b now"); assert.equal(shape(flowOf([], D, 900)), "");
});
test("overlaps are said, and a short thing inside a long one doesn't end it early", () => {
  const f = flowOf([one("long", 480, 180), one("in", 500, 15), one("next", 670, 30)], D);
  assert.equal(shape(f), "long in rest next"); assert.equal(f.rows[1].clash, "long"); assert.equal(f.rows[3].clash, "");
  assert.equal(flowOf([one("wake", 450), one("coffee", 465, 30)], D).rows[1].clash, "", "something with no length set can't be run into");
  assert.deepEqual(pickFew([{ id: 1, repeat: "daily" }, { id: 2 }, { id: 3, repeat: "daily" }, { id: 4 }], 3).map((t) => t.id), [1, 2, 4]);
});
test("longer things are taller, up to a point", () => {
  assert.equal(tall({}), 48); assert.ok(tall({ dur: 30 }) < tall({ dur: 60 })); assert.equal(tall({ dur: 700 }), 190);
});
test("the drawing comes from the words, then the category", () => {
  assert.equal(iconOf({ title: "Breakfast with Sam" }), "cup"); assert.equal(iconOf({ title: "Upper A" }), "weights"); assert.equal(iconOf({ title: "Car insurance", cat: "bill" }), "coin");
  assert.equal(iconOf({ title: "Mystery", cat: "goal" }), "star"); assert.equal(iconOf({ title: "Scarf" }), "check", "part of a word doesn't count");
});
test("a week fits its hours, and overlapping things share the width", () => {
  const w = weekOf([one("early", 330, 60), one("x", 600, 60), one("y", 630, 60), one("z", 700, 60)], [D, "2026-12-30"]);
  assert.equal(w.from, 5); assert.equal(w.to, 20); const b = Object.fromEntries(w.cols[0].blocks.map((x) => [x.t.id, [x.lane, x.lanes]]));
  assert.deepEqual(b, { early: [0, 1], x: [0, 2], y: [1, 2], z: [0, 1] }); assert.equal(w.cols[1].blocks.length, 0);
});

const week = ["21", "22", "23", "24", "25", "26", "27"].map((d) => "2026-12-" + d), prev = ["14", "15", "16", "17", "18", "19", "20"].map((d) => "2026-12-" + d);
const on = (...d) => Object.fromEntries(d.map((x) => ["2026-12-" + x, true]));
test("looking back counts what was done and only compares when it's good news", () => {
  const list = [{ id: "s", title: "Stretch", date: "2026-12-01", repeat: "daily", doneOn: on("15", "22", "23", "24") }, { id: "l", title: "Laundry", date: "2026-12-23", done: true }, { id: "m", title: "Missed", date: "2026-12-23" }];
  const b = lookBack(list, week, prev, "week");
  assert.equal(b.head, "You finished 4 things."); assert.deepEqual(b.kept.map((k) => [k.t.id, k.days]), [["s", 3]]);
  assert.deepEqual(b.lines, ["That’s 3 more than the week before.", "Wednesday was your fullest day, with 2.", "You picked Stretch back up after 6 days away."]);
  const worse = lookBack(list, prev, week, "week"); assert.deepEqual(worse.lines, [], "a slower week isn't compared"); assert.ok(!JSON.stringify(b).includes("Missed"));
  assert.equal(lookBack([], week, prev, "week").head, "");
});
test("finishing something gets a few true words", () => {
  const a = one("Laundry", 480, 30, { done: true }), b = one("Dishes", 600, 30), s = one("Stretch", null, null, { date: "2026-12-01", repeat: "daily" });
  assert.equal(cheer([a, b], a, D, D), "First one done today.");
  assert.equal(cheer([a, { ...b, done: true }], b, D, D), "That’s all 2. The rest of today is yours.");
  assert.equal(cheer([a, b, { ...s, doneOn: on("25", "27", "29") }], { ...s, doneOn: on("25", "27", "29") }, D, D), "Stretch, 3 times in the last 7 days.");
  assert.equal(cheer([a, b, { ...s, doneOn: on("10", "29") }], { ...s, doneOn: on("10", "29") }, D, D), "Good to be back at it. Stretch, done.");
});
