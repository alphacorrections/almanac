// Days are "2026-12-29", months are "2026-12", and times are minutes after midnight, all in the phone's own time zone.
export const pad = (n) => String(n).padStart(2, "0");
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toDate = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d || 1, 12); };
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return ymd(d); };
export const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
export const today = () => ymd(new Date());
export const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
export const dow = (s) => toDate(s).getDay();
export const monday = (s) => addDays(s, -((dow(s) + 6) % 7));
export const monthOf = (day) => day.slice(0, 7);
export const shiftMonth = (m, n) => { const d = toDate(m); d.setMonth(d.getMonth() + n); return ymd(d).slice(0, 7); };
export const monthLen = (m) => new Date(+m.slice(0, 4), +m.slice(5), 0).getDate();
export const monthDays = (m) => Array.from({ length: monthLen(m) }, (_, i) => `${m}-${pad(i + 1)}`);
/** The same day of the month n months on, or that month's last day if it's shorter. */
export const addMonths = (day, n) => { const m = shiftMonth(monthOf(day), n); return `${m}-${pad(Math.min(+day.slice(8), monthLen(m)))}`; };
export const fmtDay = (s, o) => toDate(s).toLocaleDateString("en-US", o);
export const fmtTime = (m) => { const h = Math.floor(m / 60) % 24, x = m % 60; return `${h % 12 || 12}:${pad(x)} ${h < 12 ? "AM" : "PM"}`; };
export const fmtDur = (m) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : `${m / 60} hr`);
export const hhmm = (m) => (m == null ? "" : `${pad(Math.floor(m / 60))}:${pad(m % 60)}`);
export const fromHhmm = (s) => { const m = /^(\d{1,2}):(\d{2})/.exec(s || ""); return m ? +m[1] * 60 + +m[2] : null; };
/** "Today", "Tomorrow", "Yesterday", or "Fri, Jan 2" (with the year when it isn't this one). */
export function dayName(s) {
  const t = today();
  if (s === t) return "Today";
  if (s === addDays(t, 1)) return "Tomorrow";
  if (s === addDays(t, -1)) return "Yesterday";
  const far = Math.abs(daysBetween(t, s)) > 180;
  return fmtDay(s, { weekday: far ? undefined : "short", month: "short", day: "numeric", year: far ? "numeric" : undefined });
}
export const midSentence = (s) => { const n = dayName(s); return /^(Today|Tomorrow|Yesterday)$/.test(n) ? n.toLowerCase() : n; };
/** "today", "5 days ago", "3 weeks ago", "2 months ago", "over a year ago". */
export function ago(s) {
  const n = daysBetween(s, today()), say = (x, w) => `${x} ${w}${x === 1 ? "" : "s"} ago`;
  if (n <= 0) return "today";
  if (n === 1) return "yesterday";
  if (n < 14) return say(n, "day");
  if (n < 60) return say(Math.round(n / 7), "week");
  if (n < 365) return say(Math.round(n / 30.4), "month");
  return n < 730 ? "over a year ago" : say(Math.floor(n / 365), "year");
}
