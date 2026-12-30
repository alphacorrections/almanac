// What pAIge is told, and what she is allowed to change.
import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { check, contextOf, describe, readReply } from "../src/paige.js";
import { planNudges, remindOf } from "../src/nudges.js";

const DAY = "2026-12-29";   // a Tuesday
const tasks = [
  { id: "a", title: "Laundry", date: DAY, time: 960, dur: 30, cat: "chore" },
  { id: "b", title: "Yoga", date: "2026-12-01", time: 420, repeat: "daily", cat: "care", doneOn: { [DAY]: true } },
  { id: "c", title: "Rent", date: "2026-12-01", repeat: "monthly", cat: "bill", amount: 1200 },
  { id: "d", title: "Old thing", date: "2026-12-27", cat: "todo" },
  { id: "e", title: "Dentist", date: "2027-03-01", time: 600, cat: "event" },
];
const leaves = [
  { id: "leaf.mood", what: "tracker", type: "mood", name: "Mood" }, { id: "leaf.sleep", what: "tracker", type: "sleep", name: "Sleep", unit: "hours", goal: 8 },
  { id: "leaf.gym", what: "tracker", type: "yes", name: "Gym" }, { id: "leaf.energy", what: "tracker", type: "scale", name: "Energy" }, { id: "leaf.food", what: "tracker", type: "note", name: "Food" },
  { id: "leaf.movies", what: "list", name: "Movies", words: ["To watch", "Watching", "Watched"] },
];
const logs = { "leaf.sleep": { "2026-12-28": 7.5, "2026-12-01": 6 }, "leaf.mood": { [DAY]: "calm" } };
const d = { tasks, leaves, logsOf: (id) => logs[id] || {}, ideas: [{ title: "Learn piano", notes: "" }], entries: [{ leaf: "leaf.movies", title: "Dune", status: 2 }], jars: [{ id: "j", name: "Trip", goal: 500 }], coins: [{ jar: "j", amount: 120 }, { jar: "j", amount: -20 }] };

test("pAIge is told the plan, and nothing from the journal", () => {
  const c = contextOf({ ...d, pages: [{ text: "dear diary" }] }, DAY, 870), ids = c.todos.map((t) => t.id + t.day);
  assert.equal(c.today, DAY); assert.equal(c.weekday, "Tuesday"); assert.equal(c.now, "2:30 PM");
  assert.ok(ids.includes("a" + DAY) && ids.includes("d2026-12-27"), "today's and what's left over");
  assert.ok(ids.includes("b2026-12-30") && ids.includes("c2027-01-01"), "repeats and next month's bill");
  assert.ok(!ids.some((x) => x.startsWith("e")), "far-off things are left out");
  assert.deepEqual(c.todos.find((t) => t.id === "b" && t.day === DAY), { id: "b", title: "Yoga", day: DAY, time: "07:00", minutes: undefined, kind: "care", repeats: "daily", done: true, amount: undefined, notes: undefined });
  assert.deepEqual(c.trackers.find((t) => t.id === "leaf.sleep").last7, { "2026-12-28": 7.5 }, "a week of each tracker");
  assert.deepEqual(c.lists[0].items, [{ title: "Dune", step: "Watched" }]); assert.deepEqual(c.jars, [{ name: "Trip", goal: 500, saved: 100, by: undefined }]);
  assert.ok(!JSON.stringify(c).includes("diary"));
});
test("a proposed to-do is cleaned up, and a broken one is dropped", () => {
  assert.deepEqual(check({ do: "task", title: " Call mom ", date: "2026-12-30", time: "18:30", dur: 20, cat: "care", repeat: "weekly", extra: "x" }, d, DAY),
    { do: "task", title: "Call mom", date: "2026-12-30", time: 1110, dur: 20, cat: "care", repeat: "weekly", notes: "", amount: null });
  assert.equal(check({ do: "task", title: "x", date: "2026-12-30", cat: "nonsense", repeat: "hourly", dur: 100000 }, d, DAY).cat, "todo");
  for (const bad of [{ do: "task", title: "", date: DAY }, { do: "task", title: "x", date: "2026-02-31" }, { do: "task", title: "x", date: "tomorrow" }, { do: "task", title: "x", date: DAY, time: "25:00" }, { do: "task", title: "x", date: "2036-01-01" }, { do: "delete-everything" }, null, "task"])
    assert.equal(check(bad, d, DAY), null);
  assert.deepEqual(check({ do: "bill", title: "Phone", date: "2027-01-05", repeat: "monthly", amount: "45.5", time: "10:00" }, d, DAY), { do: "bill", title: "Phone", date: "2027-01-05", time: null, dur: null, cat: "bill", repeat: "monthly", notes: "", amount: 45.5 });
});
test("she can only move a to-do that's really there, on the day it's really on", () => {
  assert.deepEqual(check({ do: "move", id: "a", from: "2020-01-01", date: "2026-12-30", time: "17:00" }, d, DAY), { do: "move", id: "a", title: "Laundry", from: DAY, date: "2026-12-30", time: 1020 });
  assert.equal(check({ do: "move", id: "nope", date: "2026-12-30" }, d, DAY), null);
  assert.equal(check({ do: "move", id: "a", date: DAY, time: "16:00" }, d, DAY), null, "moving to where it already is does nothing");
  assert.equal(check({ do: "move", id: "b", from: "2026-11-01", date: DAY }, d, DAY), null, "a repeat has to be on the day she says");
  assert.equal(check({ do: "move", id: "b", from: DAY, date: "2026-12-30", time: null }, d, DAY).from, DAY);
});
test("tracker values have to fit the tracker", () => {
  const log = (tracker, value, day = DAY) => check({ do: "log", tracker, day, value }, d, DAY);
  assert.equal(log("leaf.sleep", "7.5").value, 7.5); assert.equal(log("leaf.sleep", 30).value, 24); assert.equal(log("leaf.sleep", 7.5).says, "7.5 hours");
  assert.equal(log("leaf.mood", "Happy").value, "happy"); assert.equal(log("leaf.mood", "furious"), null);
  assert.equal(log("leaf.gym", true).value, true); assert.equal(log("leaf.gym", false), null);
  assert.equal(log("leaf.energy", 4.4).value, 4); assert.equal(log("leaf.energy", 9), null); assert.equal(log("leaf.food", " soup ").value, "soup");
  assert.equal(log("leaf.sleep", 8, "2026-12-30"), null, "not for a day that hasn't happened"); assert.equal(log("leaf.movies", 1), null); assert.equal(log("leaf.sleep", -1), null);
  assert.deepEqual(check({ do: "entry", list: "leaf.movies", title: "Arrival" }, d, DAY), { do: "entry", list: "leaf.movies", name: "Movies", title: "Arrival" });
  assert.equal(check({ do: "entry", list: "leaf.sleep", title: "x" }, d, DAY), null);
});
test("a reply splits into what she said and what she proposes", () => {
  const r = readReply("Sure, here's the plan.\n\n```almanac\n{\"do\":\"task\",\"title\":\"Cook\",\"date\":\"2026-12-29\",\"time\":\"18:00\"}\n```\n```almanac\n{\"do\":\"idea\",\"title\":\"Paint the hallway\"}\n{\"do\":\"nonsense\"}\n```\nTap to add them.", d, DAY);
  assert.equal(r.text, "Sure, here's the plan.\n\nTap to add them."); assert.deepEqual(r.acts.map((a) => a.do), ["task", "idea"]);
  assert.equal(readReply("Just words.", d, DAY).acts.length, 0);
  assert.equal(readReply("Cut off\n```almanac\n{\"do\":\"task\",\"title\":\"x\",\"da", d, DAY).text, "Cut off");
  assert.equal(readReply("```almanac\n" + Array.from({ length: 12 }, (_, i) => JSON.stringify({ do: "idea", title: "i" + i })).join("\n") + "\n```", d, DAY).acts.length, 8, "eight at most");
  assert.equal(readReply("<b>hi</b> ```js\nalert(1)\n```", d, DAY).text, "<b>hi</b> ```js\nalert(1)\n```", "other code is left as words (the screen escapes it)");
});
test("each change reads as a plain sentence", () => {
  mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 29, 14, 30) });
  const s = (a) => describe(check(a, d, DAY))[0];
  assert.equal(s({ do: "task", title: "Cook", date: "2026-12-30", time: "18:00", repeat: "weekly" }), "Add “Cook” for tomorrow at 6:00 PM, every week");
  assert.equal(s({ do: "move", id: "a", date: "2026-12-31", time: null }), "Move “Laundry” to Thu, Dec 31");
  assert.equal(s({ do: "log", tracker: "leaf.mood", day: "2026-12-27", value: "calm" }), "Color in Mood for Sun, Dec 27: Calm");
  assert.equal(s({ do: "bill", title: "Phone", date: "2027-01-05", repeat: "monthly" }), "Add the bill “Phone”, due Tue, Jan 5, every month");
  assert.equal(s({ do: "entry", list: "leaf.movies", title: "Arrival" }), "Add “Arrival” to Movies");
  mock.timers.reset();
});

const NOW = new Date(2026, 11, 29, 14, 30).getTime(), on = { ...remindOf({}), on: true }, P = { tasks, trackers: leaves.filter((l) => l.what === "tracker"), logsOf: d.logsOf };
const local = (n) => { const x = new Date(n.at); return `${x.getMonth() + 1}/${x.getDate()} ${x.getHours()}:${String(x.getMinutes()).padStart(2, "0")}`; };
test("reminders: off until someone turns them on", () => { assert.deepEqual(planNudges(P, remindOf({}), NOW), []); assert.equal(remindOf({ remind: { on: true, lead: 30 } }).lead, 30); });
test("reminders: a timed to-do reminds ahead of time, and only if it isn't done", () => {
  const list = planNudges(P, on, NOW), mine = list.filter((n) => n.tag === "t.a");
  assert.deepEqual(mine.map((n) => [n.id, local(n), n.title, n.body, n.url]), [["t.a.2026-12-29.950", "12/29 15:50", "Laundry", "In 10 minutes, at 4:00 PM", "today"]]);
  assert.ok(!list.some((n) => n.id.startsWith("t.b.2026-12-29")), "yoga was this morning and is done");
  assert.equal(list.filter((n) => n.tag === "t.b").length, 7, "tomorrow's and the rest of the week's are there");
  assert.equal(list.find((n) => n.tag === "t.b").body, "In 10 minutes, at 7:00 AM");
  assert.ok(list.every((n, i) => !i || list[i - 1].at <= n.at) && list.every((n) => Date.parse(n.at) > NOW), "soonest first, nothing in the past");
});
test("reminders: each to-do can have its own lead, or none", () => {
  const set = (remind) => planNudges({ ...P, tasks: [{ ...tasks[0], remind }] }, on, NOW).filter((n) => n.tag === "t.a").map((n) => local(n) + " " + n.body);
  assert.deepEqual(set(60), ["12/29 15:00 In an hour, at 4:00 PM"]); assert.deepEqual(set(0), ["12/29 16:00 It’s 4:00 PM"]); assert.deepEqual(set("off"), []); assert.deepEqual(set(""), ["12/29 15:50 In 10 minutes, at 4:00 PM"]);
  assert.deepEqual(planNudges({ ...P, tasks: [{ ...tasks[0], time: 880 }] }, on, NOW).filter((n) => n.tag === "t.a"), [], "too late to remind 10 minutes before 2:40");
});
test("reminders: mornings sum up the day, bills warn the evening before, evenings ask about trackers", () => {
  const list = planNudges(P, on, NOW), am = list.find((n) => n.id === "am.2026-12-30"), jan1 = planNudges(P, on, new Date(2026, 11, 31, 12).getTime());
  assert.equal(local(am), "12/30 8:00"); assert.equal(am.body, "1 thing on today’s page. First up: Yoga at 7:00 AM.");
  assert.ok(!list.some((n) => n.id === "am.2026-12-29"), "this morning has passed");
  assert.deepEqual(jan1.filter((n) => n.tag === "bill").map((n) => [local(n), n.title]), [["12/31 18:00", "Rent is due tomorrow"]]);
  assert.match(jan1.find((n) => n.id === "am.2027-01-01").body, /Due today: Rent\.$/);
  const pm = list.find((n) => n.id === "pm.2026-12-29"); assert.equal(local(pm), "12/29 21:00"); assert.equal(pm.body, "Still blank: Sleep, Gym, Energy and Food.");
  const full = { ...P, logsOf: () => ({ [DAY]: 1 }) }; assert.ok(!planNudges(full, on, NOW).some((n) => n.id === "pm.2026-12-29"), "nothing to ask once today is colored in");
  const quiet = planNudges(P, { ...on, morning: null, evening: null, bills: false }, NOW); assert.ok(quiet.length && quiet.every((n) => n.tag.startsWith("t.")));
});

test("steps and habits: what she sees, and what she may propose", () => {
  const list = [...tasks, { id: "s", title: "Kitchen", date: DAY, cat: "chore", steps: [{ i: "1", t: "Sink" }], stepOn: { x: { 1: true } }, afterId: "b" }], D2 = { ...d, tasks: list };
  const k = contextOf(D2, DAY, 600).todos.find((t) => t.id === "s"); assert.deepEqual(k.steps, [{ title: "Sink", done: true }]); assert.equal(k.rightAfter, "Yoga");
  assert.deepEqual(check({ do: "steps", id: "s", steps: [" Counters ", "", 7] }, D2, DAY), { do: "steps", id: "s", title: "Kitchen", steps: ["Counters", "7"] });
  assert.equal(check({ do: "steps", id: "c", steps: ["x"] }, D2, DAY), null, "not on a bill"); assert.equal(check({ do: "steps", id: "nope", steps: ["x"] }, D2, DAY), null); assert.equal(check({ do: "steps", id: "s", steps: [] }, D2, DAY), null);
  const h = check({ do: "task", title: "Floss", date: DAY, repeat: "daily", after: "b" }, D2, DAY); assert.equal(h.after, "b"); assert.match(describe(h)[0], /right after Yoga, every day/);
  assert.equal(check({ do: "task", title: "Floss", date: DAY, after: "b", time: "08:00" }, D2, DAY).after, undefined, "a time wins"); assert.equal(check({ do: "task", title: "Floss", date: DAY, after: "c" }, D2, DAY).after, undefined);
});
