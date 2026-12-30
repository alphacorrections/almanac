// Works out the next few days of reminders from the plan itself. The server only delivers them on time.
import { addDays, fmtTime, toDate, ymd } from "./dates.js";
import { dayTasks, isDone } from "./plan.js";
import { isSet } from "./trackers.js";

export const LEADS = [[0, "At the time"], [5, "5 minutes before"], [10, "10 minutes before"], [15, "15 minutes before"], [30, "30 minutes before"], [60, "1 hour before"]];
/** Times are minutes after midnight; null turns that one off. */
export const REMIND = { on: false, lead: 10, morning: 480, evening: 1260, bills: true };
export const remindOf = (prefs) => ({ ...REMIND, ...((prefs && prefs.remind) || {}) });
const at = (day, min) => { const d = toDate(day); d.setHours(0, min, 0, 0); return d.getTime(); };
const and = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
const lead = (t, r) => (t.remind === "off" ? null : t.remind != null && t.remind !== "" ? +t.remind : r.lead);

/**
 * d = { tasks, trackers, logsOf }, r = the person's reminder settings, now = milliseconds.
 * Returns [{ id, at, title, body, tag, url }], soonest first. An id changes when its time does, so a moved to-do reminds again.
 */
export function planNudges(d, r, now, days = 8) {
  const out = [], t0 = ymd(new Date(now));
  if (!r || !r.on) return out;
  for (let i = 0; i < days; i++) {
    const day = addDays(t0, i), next = addDays(day, 1), list = dayTasks(d.tasks, day).filter((t) => !isDone(t, day));
    const bills = list.filter((t) => t.cat === "bill"), todo = list.filter((t) => t.cat !== "bill"), timed = todo.filter((t) => t.time != null);
    for (const t of timed) {
      const n = lead(t, r); if (n == null || !(n >= 0)) continue;
      const when = at(day, t.time - n); if (when <= now) continue;
      out.push({ id: `t.${t.id}.${day}.${t.time - n}`, at: when, title: t.title, body: n ? `${n === 60 ? "In an hour" : `In ${n} minutes`}, at ${fmtTime(t.time)}` : `It’s ${fmtTime(t.time)}`, tag: "t." + t.id, url: "today" });
    }
    if (r.morning != null && at(day, r.morning) > now && (todo.length || bills.length)) {
      const say = [];
      if (todo.length) say.push(`${todo.length} ${todo.length === 1 ? "thing" : "things"} on today’s page.${timed[0] ? ` First up: ${timed[0].title} at ${fmtTime(timed[0].time)}.` : ""}`);
      if (bills.length) say.push(`Due today: ${and(bills.map((b) => b.title))}.`);
      out.push({ id: `am.${day}`, at: at(day, r.morning), title: "Good morning", body: say.join(" "), tag: "am", url: "today" });
    }
    const due = r.bills ? dayTasks(d.tasks, next).filter((t) => t.cat === "bill" && !isDone(t, next)) : [];
    if (due.length && at(day, 1080) > now) out.push({ id: `bill.${next}`, at: at(day, 1080), title: due.length === 1 ? `${due[0].title} is due tomorrow` : `${due.length} bills are due tomorrow`, body: due.length === 1 ? "" : and(due.map((b) => b.title)) + ".", tag: "bill", url: "today" });
    if (r.evening != null && d.trackers.length && at(day, r.evening) > now) {
      const blank = d.trackers.filter((L) => !isSet(d.logsOf(L.id)[day]));
      if (blank.length) out.push({ id: `pm.${day}`, at: at(day, r.evening), title: "Color in today", body: i === 0 && blank.length < d.trackers.length ? `Still blank: ${and(blank.slice(0, 4).map((L) => L.name))}.` : "A minute for your trackers before bed.", tag: "pm", url: "today" });
    }
  }
  return out.sort((a, b) => a.at - b.at).slice(0, 80).map((n) => ({ ...n, title: n.title.slice(0, 120), at: new Date(n.at).toISOString() }));
}
