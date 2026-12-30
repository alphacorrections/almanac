// The day and week timelines, the look back, and what's said when something gets finished.
import test from "node:test";
import assert from "node:assert/strict";
import { flowOf, iconOf, pickFew, tall, weekOf } from "../src/flow.js";
import { cheer, lookBack } from "../src/lookback.js";
import { colorOf, linkAfter, parseQuick, stepTick, stepsOf } from "../src/plan.js";
import { timeAt } from "../src/drag.js";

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

test("a habit sits right after the thing it's tied to", () => {
  const list = [one("coffee", 480, 30), one("lunch", 720, 30), one("vitamins", null, 5, { afterId: "coffee" }), one("stretch", null, 10, { afterId: "vitamins" }), one("bill", null, null), one("floss", null, null, { afterId: "gone" })];
  const f = flowOf(list, D); assert.equal(f.rows.map((r) => (r.t ? r.t.id : `${r.k} ${r.from}`)).join(), "coffee,vitamins,stretch,gap 525,lunch"); assert.equal(f.of.stretch, "vitamins"); assert.deepEqual(f.any.map((t) => t.id), ["bill", "floss"]);
  const loop = flowOf([one("a", null, null, { afterId: "b" }), one("b", null, null, { afterId: "a" })], D); assert.deepEqual(loop.any.map((t) => t.id).sort(), ["a", "b"], "two tied to each other still show");
  assert.equal(flowOf([one("copy", 600, 30, { origin: "coffee" }), list[2]], D).rows[1].t.id, "vitamins", "a copy moved for one day still counts");
});
test("typing 'after' ties it, but only to something that's there that day", () => {
  const list = [one("Coffee and journal", 465, 30, { id: "c", date: "2026-12-01", repeat: "daily" })], go = (s) => linkAfter(parseQuick(s, D, D), list);
  const a = go("Stretch every day after coffee"); assert.deepEqual([a.title, a.afterId, a.repeat, a.cat], ["Stretch", "c", "daily", "care"]);
  assert.equal(go("Clean up after the party").title, "Clean up after the party"); assert.equal(go("Call mom after coffee at 5pm").afterId, undefined, "a time wins");
});
test("steps are ticked per day for a repeat, and old days are let go", () => {
  const t = { id: "k", date: "2026-12-01", repeat: "daily", steps: [{ i: "a", t: "Sink" }, { i: "b", t: "Counters" }], stepOn: { "2026-12-01": { a: true }, "2026-12-28": { a: true, b: true } } };
  const next = { ...t, ...stepTick(t, D, "b") }; assert.deepEqual(stepsOf(next, D).map((s) => s.done), [false, true]); assert.deepEqual(Object.keys(next.stepOn).sort(), ["2026-12-28", D]);
  assert.deepEqual(stepsOf({ ...t, ...stepTick(next, D, "b") }, D).map((s) => s.done), [false, false]); assert.deepEqual(stepsOf({ steps: "x" }, D), []);
  const once = { steps: t.steps }; assert.deepEqual(stepTick(once, D, "a"), { stepOn: { x: { a: true } } });
});
test("a picked icon and color win, and nonsense is ignored", () => {
  assert.equal(iconOf({ title: "Breakfast", icon: "paw" }), "paw"); assert.equal(iconOf({ title: "Breakfast", icon: "<script>" }), "cup"); assert.equal(colorOf({ cat: "work", color: "red" }), "red"); assert.equal(colorOf({ cat: "work", color: "url(x)" }), "sky");
});
test("the time under a dragged block follows the blocks around it, in quarter hours", () => {
  const p = () => [{ y: 100, m: 480 }, { y: 160, m: 540 }, { y: 160, m: 540 }, { y: 204, m: 720 }, { y: 204, m: 720 }, { y: 264, m: 780 }];
  assert.equal(timeAt(p(), 100), 480); assert.equal(timeAt(p(), 130), 510); assert.equal(timeAt(p(), 182), 630, "halfway down a three hour gap"); assert.equal(timeAt(p(), 40), 420); assert.equal(timeAt(p(), 294), 810);
  assert.equal(timeAt(p(), 9000), 1425); assert.equal(timeAt(p(), -9000), 0); assert.equal(timeAt([], 5), null);
  assert.equal(timeAt([{ y: 0, m: 600 }, { y: 50, m: 780 }, { y: 50, m: 750 }, { y: 80, m: 765 }], 60), 780, "an overlap never runs time backwards");
});
