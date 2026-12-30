// The planner's rules, with no screen or storage in them: what falls on a day, what is late, how to catch up.
import { addDays, addMonths, daysBetween, dow, monthLen, monthOf, pad, shiftMonth } from "./dates.js";

export const CATS = {
  todo: { name: "To-do", icon: "check", c: "lilac" },
  care: { name: "Self care", icon: "sparkle", c: "mint" },
  chore: { name: "Chores", icon: "shirt", c: "pink" },
  event: { name: "Events", icon: "cal", c: "butter" },
  goal: { name: "Goals", icon: "star", c: "coral" },
  work: { name: "Work", icon: "bag", c: "sky" },
  bill: { name: "Bills", icon: "coin", c: "sand" },
};
export const catOf = (t) => CATS[t.cat] || CATS.todo;
export const REPEATS = { "": "Never", daily: "Every day", weekdays: "Weekdays", weekly: "Every week", biweekly: "Every 2 weeks", monthly: "Every month", yearly: "Every year" };
export const durOf = (t) => t.dur || 30;
const still = (t) => t.cat === "event" || t.cat === "bill";   // these have their own day and don't get moved for you

export function fallsOn(t, day) {
  if (!t.date || day < t.date) return false;
  if (!t.repeat) return t.date === day;
  if (t.skip && t.skip[day]) return false;
  switch (t.repeat) {
    case "daily": return true;
    case "weekdays": return dow(day) > 0 && dow(day) < 6;
    case "weekly": return dow(day) === dow(t.date);
    case "biweekly": return dow(day) === dow(t.date) && daysBetween(t.date, day) % 14 === 0;
    // The 31st repeats on the last day of shorter months, and Feb 29 on Feb 28.
    case "monthly": return +day.slice(8) === Math.min(+t.date.slice(8), monthLen(monthOf(day)));
    case "yearly": return day.slice(5, 7) === t.date.slice(5, 7) && +day.slice(8) === Math.min(+t.date.slice(8), monthLen(monthOf(day)));
    default: return false;
  }
}
export const isDone = (t, day) => (t.repeat ? !!(t.doneOn && t.doneOn[day]) : !!t.done);

export const COLORNAMES = ["pink", "coral", "butter", "mint", "teal", "sky", "lilac", "red", "sand"];
/** The marker color someone picked for it, or its category's. */
export const colorOf = (t) => (COLORNAMES.includes(t.color) ? t.color : catOf(t).c);

/** A to-do's steps, with what's ticked on that day. A repeat starts fresh each time. */
const stepKey = (t, day) => (t.repeat ? day : "x");
export const stepsOf = (t, day) => { const on = (t.stepOn && t.stepOn[stepKey(t, day)]) || {}; return (Array.isArray(t.steps) ? t.steps : []).map((s) => ({ ...s, done: !!on[s.i] })); };
/** What to save after ticking one step. Old days of a repeat are dropped after two weeks. */
export function stepTick(t, day, i) {
  const k = stepKey(t, day), all = { ...(t.stepOn || {}) }, on = { ...(all[k] || {}) };
  if (on[i]) delete on[i]; else on[i] = true; all[k] = on;
  if (t.repeat) for (const d of Object.keys(all)) if (d < addDays(day, -14)) delete all[d];
  return { stepOn: all };
}

/** Is a the thing that t comes right after? A copy moved for one day still counts as the original. */
export const isAnchor = (a, t) => !!t.afterId && t.time == null && a.id !== t.id && (a.id === t.afterId || a.origin === t.afterId);
/** "Stretch after coffee": if coffee is something on that day, the new thing gets tied to it. */
export function linkAfter(p, list) {
  const m = p.time == null && p.cat !== "bill" && /^(.+?) (?:right )?after (?:my |the )?(.+)$/i.exec(p.title); if (!m) return p;
  const cue = m[2].toLowerCase(), a = list.find((t) => t.cat !== "bill" && fallsOn(t, p.date) && (t.title.toLowerCase() === cue || t.title.toLowerCase().startsWith(cue + " ")));
  return a ? { ...p, title: m[1], afterId: a.origin || a.id, cat: guessCat(m[1]) } : p;
}

/** A day's things: timed ones in order, then the anytime ones. */
export function dayTasks(tasks, day) {
  return tasks.filter((t) => fallsOn(t, day)).sort((a, b) => (a.time ?? 9999) - (b.time ?? 9999) || (a.made || 0) - (b.made || 0));
}

/** Timed, unfinished things today whose slot has fully passed. Events aren't late, they're over. */
export const lateToday = (tasks, day, now) =>
  dayTasks(tasks, day).filter((t) => t.time != null && !still(t) && !isDone(t, day) && t.time + durOf(t) <= now);

/** One-off things left unfinished on earlier days. */
export const leftOver = (tasks, day) =>
  tasks.filter((t) => t.date && !t.repeat && !t.done && !still(t) && t.date < day && t.date >= addDays(day, -30)).sort((a, b) => (a.date < b.date ? -1 : 1));

/** Bills and events in the next week, after any bill whose day has passed unpaid. */
export function comingUp(tasks, day, ahead = 7) {
  const soon = tasks.filter(still), out = [];
  for (let i = -14; i <= ahead; i++) {
    const d = addDays(day, i);
    for (const t of dayTasks(soon, d)) if (!isDone(t, d) && (i > 0 || (i < 0 && t.cat === "bill" && !t.tally))) out.push({ t, day: d });
  }
  return out;
}

/**
 * One-tap catch-up. Late things start from now, in order, and later things move only if they'd overlap.
 * Events stay put and everything flows around them. What no longer fits before midnight goes to tomorrow.
 * Returns [{ id, time, date }] for the ones that change.
 */
export function catchUp(tasks, day, now) {
  const open = dayTasks(tasks, day).filter((t) => t.time != null && !isDone(t, day));
  const fixed = open.filter(still).map((t) => [t.time, t.time + durOf(t)]);
  let cursor = Math.ceil(now / 5) * 5;
  const out = [];
  for (const t of open) {
    if (still(t)) continue;
    if (t.time <= now && t.time + durOf(t) > now) { cursor = Math.max(cursor, t.time + durOf(t)); continue; } // on it right now
    let at = Math.max(t.time, cursor), hit;
    while ((hit = fixed.find(([a, b]) => at < b && at + durOf(t) > a))) at = hit[1];
    // Only something being moved can run out of day. A late-night plan that's still on time stays where it was put.
    if (at !== t.time && at + durOf(t) > 1440) { out.push({ id: t.id, date: addDays(day, 1), time: t.time }); continue; }
    if (at !== t.time) out.push({ id: t.id, date: day, time: at });
    cursor = at + durOf(t);
  }
  return out;
}

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const BILL = /\b(bill|rent|payment|subscription|insurance|due)\b/i;
const GUESS = [
  ["bill", BILL],
  ["event", /\b(appointment|appt|dentist|doctor|vet|birthday|anniversary|party|wedding|concert|flight|reservation|dinner with|lunch with|meeting)\b/i],
  ["care", /\b(skincare|stretch|walk|yoga|gym|workout|meditate|bath|shower|nap|vitamins?|meds|read|therapy|journal)\b/i],
  ["chore", /\b(laundry|dishes|vacuum|clean|trash|groceries|sweep|mop|tidy|sheets|bedding|litter|feed)\b/i],
  ["work", /\b(shift|client|invoice|work)\b/i],
];
export const guessCat = (s) => (GUESS.find(([, re]) => re.test(s)) || ["todo"])[0];

/** "Laundry tomorrow at 4:30pm for 30 min" -> a task. Only clear patterns count; anything else stays in the title. */
export function parseQuick(text, day, base) {
  let s = " " + text.trim() + " ";
  const out = { date: day, time: null, dur: null, repeat: "", amount: null };
  const take = (re, fn) => { const m = re.exec(s); if (m && fn(m) !== false) { s = s.slice(0, m.index) + " " + s.slice(m.index + m[0].length); return true; } return false; };
  if (BILL.test(s)) take(/\s\$(\d{1,6}(?:\.\d{1,2})?)(?=\s)/, (m) => { out.amount = +m[1]; });
  take(/\s(?:for )?(\d{1,3}(?:\.5)?) ?(min|mins|minutes|hr|hrs|hours?)(?=\s)/i, (m) => {
    const n = Math.round(+m[1] * (/^h/i.test(m[2]) ? 60 : 1)); if (n < 1 || n > 720) return false; out.dur = n;
  });
  take(/\s(?:at )?(\d{1,2})(?::(\d{2}))? ?(am|pm)(?=\s)/i, (m) => {
    const h = +m[1], x = +(m[2] || 0); if (h < 1 || h > 12 || x > 59) return false;
    out.time = ((h % 12) + (/pm/i.test(m[3]) ? 12 : 0)) * 60 + x;
  });
  if (out.time == null) take(/\sat (\d{1,2}):(\d{2})(?=\s)/i, (m) => { if (+m[1] > 23 || +m[2] > 59) return false; out.time = +m[1] * 60 + +m[2]; });
  take(/\s(every ?day|daily)(?=\s)/i, () => { out.repeat = "daily"; })
    || take(/\s(every ?month|monthly)(?=\s)/i, () => { out.repeat = "monthly"; })
    || take(/\s(every ?year|yearly)(?=\s)/i, () => { out.repeat = "yearly"; })
    || take(/\s(every (?:2|two|other) weeks?|biweekly)(?=\s)/i, () => { out.repeat = "biweekly"; })
    || take(/\severy (sunday|monday|tuesday|wednesday|thursday|friday|saturday)(?=\s)/i, (m) => { out.repeat = "weekly"; out.date = nextDow(base, m[1], true); })
    || take(/\s(every ?week|weekly)(?=\s)/i, () => { out.repeat = "weekly"; });
  take(/\s(today|tonight)(?=\s)/i, () => { out.date = base; })
    || take(/\stomorrow(?=\s)/i, () => { out.date = addDays(base, 1); })
    || take(/\s(?:on )?(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)(?:uary|ruary|ch|il|e|y|ust|tember|ober|ember)?\.? (\d{1,2})(?:st|nd|rd|th)?(?=[\s,])/i, (m) => {
      const mo = pad(MON.indexOf(m[1].slice(0, 3).toLowerCase()) + 1), d = +m[2], y = +base.slice(0, 4);
      if (d < 1 || d > monthLen(`${y}-${mo}`)) return false;
      const here = `${y}-${mo}-${pad(d)}`; out.date = here >= base ? here : `${y + 1}-${mo}-${pad(d)}`;
    })
    || take(/\son the (\d{1,2})(?:st|nd|rd|th)(?=\s)/i, (m) => {
      const d = +m[1]; if (d < 1 || d > 31) return false;
      const fit = (mo) => `${mo}-${pad(Math.min(d, monthLen(mo)))}`, here = fit(monthOf(base)); out.date = here >= base ? here : fit(shiftMonth(monthOf(base), 1));
    })
    || (out.repeat !== "weekly" && take(/\s(?:on )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)(?=\s)/i, (m) => { out.date = nextDow(base, m[1], false); }));
  out.title = s.replace(/\s+/g, " ").replace(/^[\s,]+|[\s,]+$/g, "");
  if (!out.title) return { title: text.trim(), date: day, time: null, dur: null, repeat: "", amount: null, cat: guessCat(text) };
  out.cat = guessCat(out.title);
  if (!out.repeat && /\b(birthday|anniversary)\b/i.test(out.title)) out.repeat = "yearly";
  return out;
}
function nextDow(base, name, sameOk) {
  const n = (DAYS.indexOf(name.toLowerCase()) - dow(base) + 7) % 7;
  return addDays(base, n || (sameOk ? 0 : 7));
}

/** When an upkeep job is next due, from the last time it was done. Either limit can be left out. */
export function nextDue(job, last, milesNow, day) {
  if (!last) return null;
  const by = job.months ? addMonths(last.day, job.months) : null, at = job.miles && last.miles != null ? last.miles + job.miles : null;
  if (!by && at == null) return null;
  return { by, at, due: (by && by <= day) || (at != null && milesNow != null && milesNow >= at) };
}

/** What to put away each month to fill a jar in time. */
export function perMonth(goal, saved, by, day) {
  const left = goal - saved; if (!by || by <= day || left <= 0) return null;
  return left / Math.max(1, daysBetween(day, by) / 30.4);
}
