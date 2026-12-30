// Looking back at a week or a month, and the few words said when something gets finished. No screen or storage in here.
// The rules, from the research in README.md: say only what's true and specific, count what was done and never what
// was missed, compare only when it's good news, and make coming back after a break something to notice.
import { addDays, daysBetween, fmtDay } from "./dates.js";
import { dayTasks, isDone } from "./plan.js";

const things = (n) => `${n} ${n === 1 ? "thing" : "things"}`;
export const finished = (list, days) => days.flatMap((day) => dayTasks(list, day).filter((t) => isDone(t, day)).map((t) => ({ t, day })));

/** The last time in these days that a repeating thing was picked up again after four or more days away. */
function comeback(list, days) {
  let best = null;
  for (const t of list) {
    if (!["daily", "weekdays"].includes(t.repeat) || !t.doneOn) continue;
    const on = Object.keys(t.doneOn).filter((d) => t.doneOn[d]).sort();
    for (let i = 1; i < on.length; i++) { const away = daysBetween(on[i - 1], on[i]) - 1; if (days.includes(on[i]) && away >= 4 && (!best || on[i] > best.day)) best = { t, day: on[i], away }; }
  }
  return best;
}

/** { done, byDay, total, lines, kept: [{ t, days }] } for a run of days. before is the same length of time just before it. */
export function lookBack(list, days, before, span) {
  const done = finished(list, days), byDay = days.map((d) => done.filter((x) => x.day === d)), total = done.length, was = finished(list, before).length, lines = [];
  const most = Math.max(0, ...byDay.map((x) => x.length)), top = byDay.findIndex((x) => x.length === most), kept = new Map();
  for (const { t } of done) if (t.repeat) kept.set(t.id, { t, days: ((kept.get(t.id) || {}).days || 0) + 1 });
  if (was && total > was) lines.push(`That’s ${total - was} more than the ${span} before.`);
  if (most > 1 && total > most) lines.push(`${fmtDay(days[top], span === "week" ? { weekday: "long" } : { weekday: "long", month: "long", day: "numeric" })} was your fullest day, with ${most}.`);
  const back = comeback(list, days); if (back) lines.push(`You picked ${back.t.title} back up after ${back.away} days away.`);
  return { done, byDay, total, lines, kept: [...kept.values()].filter((k) => k.days > 1).sort((a, b) => b.days - a.days), head: total ? `You finished ${things(total)}.` : "" };
}

/** A few true words when something gets finished. list is how things stand after the tick. */
export function cheer(list, t, day, today) {
  const mine = dayTasks(list, day), n = mine.filter((x) => isDone(x, day)).length, word = day === today ? "today" : "that day";
  if (n === mine.length && n > 1) return day === today ? `That’s all ${n}. The rest of today is yours.` : `That’s all ${n} for that day.`;
  if (t.repeat && t.doneOn) {
    const on = Object.keys(t.doneOn).filter((d) => t.doneOn[d] && d <= day).sort(), prev = on[on.length - 2], away = prev ? daysBetween(prev, day) - 1 : 0;
    if (["daily", "weekdays"].includes(t.repeat) && away >= 4) return `Good to be back at it. ${t.title}, done.`;
    const week = on.filter((d) => d > addDays(day, -7)).length; if (week > 1) return `${t.title}, ${week} times in the last 7 days.`;
  }
  if (!t.repeat && t.made && daysBetween(new Date(t.made).toLocaleDateString("en-CA"), today) >= 7) return `${t.title} has been waiting a while. Now it’s done.`;
  return n === 1 ? `First one done ${word}.` : `${things(n)} done ${word}.`;
}
