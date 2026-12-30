// The planner's rules: repeats, reading a typed to-do, catching up, upkeep and savings.
import test from "node:test";
import assert from "node:assert/strict";
import { catchUp, comingUp, dayTasks, fallsOn, leftOver, nextDue, parseQuick, perMonth } from "../src/plan.js";
import { addDays, addMonths, ago, monthDays, today } from "../src/dates.js";

const T = "2026-12-29";                                    // a Tuesday
const q = (s, day = T) => parseQuick(s, day, T);

test("repeats land on the right days", () => {
  const on = (t, d) => fallsOn({ date: "2026-01-31", ...t }, d);
  assert.ok(on({ repeat: "monthly" }, "2026-02-28") && !on({ repeat: "monthly" }, "2026-02-27"), "the 31st falls on the last day of a short month");
  assert.ok(on({ repeat: "monthly" }, "2026-04-30") && on({ repeat: "monthly" }, "2026-03-31"));
  assert.ok(fallsOn({ date: "2024-02-29", repeat: "yearly" }, "2027-02-28") && fallsOn({ date: "2024-02-29", repeat: "yearly" }, "2028-02-29") && !fallsOn({ date: "2024-02-29", repeat: "yearly" }, "2028-02-28"));
  assert.ok(fallsOn({ date: T, repeat: "biweekly" }, "2027-01-12") && !fallsOn({ date: T, repeat: "biweekly" }, "2027-01-05"));
  assert.ok(fallsOn({ date: T, repeat: "weekdays" }, "2027-01-01") && !fallsOn({ date: T, repeat: "weekdays" }, "2027-01-02"));
  assert.ok(!fallsOn({ date: T, repeat: "daily" }, "2026-12-28"), "never before it starts");
  assert.ok(!fallsOn({ date: T, repeat: "daily", skip: { "2026-12-31": true } }, "2026-12-31"), "a skipped day is skipped");
  assert.ok(fallsOn({ date: T }, T) && !fallsOn({ date: T }, addDays(T, 1)));
});

test("a typed to-do is read for its day, time, length and kind", () => {
  assert.deepEqual(q("Laundry tomorrow at 4pm for 30 min"), { date: "2026-12-30", time: 960, dur: 30, repeat: "", amount: null, title: "Laundry", cat: "chore" });
  assert.deepEqual(q("Phone bill $45 on the 5th every month"), { date: "2027-01-05", time: null, dur: null, repeat: "monthly", amount: 45, title: "Phone bill", cat: "bill" });
  assert.deepEqual(q("Dentist Jan 12 at 9:30am"), { date: "2027-01-12", time: 570, dur: null, repeat: "", amount: null, title: "Dentist", cat: "event" });
  assert.equal(q("Yoga every tuesday at 6pm").date, T, "every Tuesday, typed on a Tuesday, starts today");
  assert.equal(q("Yoga every tuesday at 6pm").repeat, "weekly");
  assert.equal(q("Trash on friday").date, "2027-01-01");
  assert.equal(q("Trash tuesday").date, "2027-01-05", "a bare weekday means the next one, not today");
  assert.deepEqual([q("Mom’s birthday March 3").date, q("Mom’s birthday March 3").repeat, q("Mom’s birthday March 3").cat], ["2027-03-03", "yearly", "event"]);
  assert.equal(q("Rent due on the 31st").date, "2026-12-31");
  assert.equal(q("Pay rent on the 31st", "2027-02-10").date, "2026-12-31", "typed today, so it means this month");
});

test("anything unclear stays in the title", () => {
  assert.deepEqual([q("Read 20 pages").title, q("Read 20 pages").dur, q("Read 20 pages").time], ["Read 20 pages", null, null]);
  assert.deepEqual([q("Meet Sam at 7").title, q("Meet Sam at 7").time], ["Meet Sam at 7", null]);
  assert.deepEqual([q("Buy $20 gift card").title, q("Buy $20 gift card").amount], ["Buy $20 gift card", null], "an amount only counts on a bill");
  assert.equal(q("5pm").title, "5pm", "a to-do always keeps a name");
  assert.equal(q("Call Sam", "2027-01-08").date, "2027-01-08", "no day typed: it goes on the day being looked at");
  assert.equal(q("Lunch at 25:00").time, null);
  assert.equal(q("Feb 30 party").title, "Feb 30 party");
});

test("catch-up moves late things to now and flows around events", () => {
  const tasks = [
    { id: "a", date: T, time: 420, dur: 30, cat: "care", made: 1 },                    // 7:00, missed
    { id: "b", date: T, time: 600, dur: 60, cat: "todo", made: 2 },                    // 10:00, missed
    { id: "e", date: T, time: 900, dur: 60, cat: "event", made: 3 },                   // 3:00 PM event, stays
    { id: "c", date: T, time: 930, dur: 30, cat: "chore", made: 4 },                   // 3:30 PM, pushed by the ones before it
    { id: "d", date: T, time: 1400, dur: 60, cat: "todo", made: 5 },                   // 11:20 PM, no longer fits
    { id: "x", date: T, time: 480, dur: 30, cat: "todo", done: true, made: 6 },        // done: left alone
  ];
  assert.deepEqual(catchUp(tasks, T, 870), [{ id: "a", date: T, time: 870 }, { id: "b", date: T, time: 960 }, { id: "c", date: T, time: 1020 }]);
  assert.deepEqual(catchUp(tasks, T, 1390), [{ id: "a", date: T, time: 1390 }, { id: "b", date: addDays(T, 1), time: 600 }, { id: "c", date: addDays(T, 1), time: 930 }, { id: "d", date: addDays(T, 1), time: 1400 }]);
  assert.deepEqual(catchUp([{ id: "n", date: T, time: 600, dur: 60, cat: "todo" }, { id: "m", date: T, time: 700, cat: "todo" }], T, 620), [], "something under way isn't moved, and nothing after it needs to be");
});

test("left over and coming up", () => {
  const tasks = [
    { id: "old", date: "2026-12-27", cat: "todo" }, { id: "done", date: "2026-12-27", cat: "todo", done: true }, { id: "party", date: "2026-12-27", cat: "event" },
    { id: "ancient", date: "2026-10-01", cat: "todo" }, { id: "daily", date: "2026-12-01", cat: "care", repeat: "daily" },
    { id: "rent", date: "2026-12-26", cat: "bill" }, { id: "phone", date: "2026-01-05", cat: "bill", repeat: "monthly" }, { id: "gig", date: "2027-01-02", cat: "event", time: 1200 },
  ];
  assert.deepEqual(leftOver(tasks, T).map((t) => t.id), ["old"], "only one-off to-dos from the last month, never events, bills or repeats");
  assert.deepEqual(comingUp(tasks, T).map((x) => [x.t.id, x.day]), [["rent", "2026-12-26"], ["gig", "2027-01-02"], ["phone", "2027-01-05"]], "an unpaid bill stays on the list after its day");
  assert.deepEqual(dayTasks([{ id: 2, date: T, made: 2 }, { id: 1, date: T, time: 600, made: 3 }, { id: 0, date: T, time: 300, made: 9 }], T).map((t) => t.id), [0, 1, 2]);
});

test("upkeep, savings and dates", () => {
  assert.deepEqual(nextDue({ months: 6, miles: 5000 }, { day: T, miles: 30250 }, 30250, T), { by: "2027-06-29", at: 35250, due: false });
  assert.equal(nextDue({ months: 6, miles: 5000 }, { day: T, miles: 30250 }, 35250, T).due, true, "due by miles");
  assert.equal(nextDue({ months: 1 }, { day: "2026-11-29" }, null, T).due, true, "due by date");
  assert.equal(nextDue({}, { day: T }, null, T), null);
  assert.equal(nextDue({ months: 3 }, null, null, T), null);
  assert.ok(Math.abs(perMonth(3000, 450, "2027-10-01", T) - 281) < 2);
  assert.equal(perMonth(3000, 3000, "2027-10-01", T), null);
  assert.equal(perMonth(3000, 0, null, T), null);
  assert.equal(addMonths("2027-01-31", 1), "2027-02-28");
  assert.equal(addMonths("2026-08-31", 6), "2027-02-28");
  assert.equal(monthDays("2028-02").length, 29);
  assert.deepEqual([ago(today()), ago(addDays(today(), -1)), ago(addDays(today(), -5)), ago(addDays(today(), -21)), ago(addDays(today(), -400))], ["today", "yesterday", "5 days ago", "3 weeks ago", "over a year ago"]);
});
