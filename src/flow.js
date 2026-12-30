// The shape of a day: what comes after what, how long it takes, and what's free in between. No screen or storage in here.
import { catOf, dayTasks, durOf, isAnchor, isDone } from "./plan.js";

// A small drawing picked from the words in the title. Anything it doesn't know gets its category's icon.
const PICK = [
  ["alarm", /\b(wake|get up|alarm|morning routine)\b/i], ["moon", /\b(sleep|bed ?time|go to bed|nap|wind down)\b/i],
  ["steth", /\b(doctor|dr|dentist|therapy|therapist|appointment|appt|checkup|physical|clinic)\b/i],
  ["paw", /\b(dogs?|cats?|vet|litter|pets?|puppy|kitten)\b/i],
  ["weights", /\b(gym|workout|lift|lifting|training|legs|upper|lower|push day|pull day)\b/i], ["shoe", /\b(walk|run|running|hike|steps)\b/i],
  ["cup", /\b(coffee|tea|breakfast|cafe)\b/i], ["fork", /\b(lunch|dinner|brunch|cook|cooking|meal|eat|supper|restaurant)\b/i],
  ["cart", /\b(groceries|grocery|shop|shopping|store|target|costco|pick ?up|order|buy)\b/i],
  ["phone", /\b(call|phone|facetime)\b/i], ["video", /\b(zoom|teams|google meet|webinar|video)\b/i],
  ["drop", /\b(shower|bath|skincare|water|dishes|wash)\b/i], ["shirt", /\b(laundry|clothes|fold|iron)\b/i],
  ["cake", /\b(birthday|party|anniversary|cake|bake)\b/i], ["car", /\b(drive|car|oil change|gas|commute|tires?)\b/i], ["plane", /\b(flight|airport|fly|pack|trip)\b/i],
  ["book", /\b(read|reading|book|study|homework|class|lesson|library)\b/i], ["film", /\b(movies?|film|anime|show|tv|episode|watch)\b/i],
  ["pen", /\b(write|journal|draft|email|paperwork|form)\b/i], ["bag", /\b(work|shift|meeting|presentation|client|interview)\b/i],
  ["sparkle", /\b(clean|tidy|vacuum|mop|sweep|yoga|stretch|meditate)\b/i],
];
/** The drawings someone can pick from. */
export const ICONS = ["alarm", "moon", "sun", "bed", "cup", "fork", "cart", "drop", "shirt", "sparkle", "home", "leaf", "paw", "weights", "shoe", "steth", "pill", "heart", "smile", "friends", "phone", "video", "bag", "pen", "book", "bulb", "film", "music", "image", "cake", "gift", "car", "plane", "cal", "star", "bolt", "coin", "check"];
export const iconOf = (t) => (ICONS.includes(t.icon) ? t.icon : t.cat === "bill" ? "coin" : (PICK.find(([, re]) => re.test(t.title || "")) || [catOf(t).icon])[0]);

/** A few of a day's things for a small space, in order. One-off things win over the ones that are there every day. */
export const pickFew = (list, n) => { const keep = new Set([...list.filter((t) => !t.repeat), ...list.filter((t) => t.repeat)].slice(0, n)); return list.filter((t) => keep.has(t)); };

/** How tall a block is drawn: a circle for something short, taller with time, and never a whole screen. */
export const tall = (t) => (t.dur ? Math.round(Math.min(190, 48 + Math.max(0, t.dur - 15) * 0.8)) : 48);

/**
 * One day in order. now is minutes after midnight, or null when the day isn't today.
 * { any: things with no time, rows: [{ k: "item", t, at, end, on, clash }, { k: "then", t, of }, { k: "gap", from, to }, { k: "now" }], of: { id: title } }
 * A habit tied to something else that day comes right after it ("then"), and of says what it comes after.
 * A gap is half an hour or more that's still ahead. Shorter breaks are only a longer line.
 */
export function flowOf(list, day, now = null) {
  const mine = dayTasks(list, day), rows = [], of = {}, seen = new Set(), any = [];
  // Everything tied to a, then everything tied to that. seen keeps two things tied to each other from going round forever.
  const after = (a) => mine.filter((t) => isAnchor(a, t) && !seen.has(t.id)).flatMap((t) => { seen.add(t.id); of[t.id] = a.title; return [t, ...after(t)]; });
  const tied = (t) => mine.some((a) => isAnchor(a, t));
  let end = null, told = now == null, last = null;
  const mark = () => { if (!told) { told = true; rows.push({ k: "now" }); } };
  for (const t of mine.filter((x) => x.time != null)) {
    const at = t.time, stop = at + durOf(t);
    if (end == null) { if (now != null && now < at) mark(); }
    else if (at > end) {
      if (now != null && !told && now < at && now >= end) { mark(); const from = Math.ceil(now / 15) * 15; if (at - from >= 30) rows.push({ k: "gap", from, to: at }); }
      else if (at - end >= 30 && (now == null || at > now)) rows.push({ k: "gap", from: end, to: at });
      else rows.push({ k: "rest", min: at - end, id: t.id });
    }
    const on = now != null && at <= now && stop > now && !isDone(t, day); if (now != null && at <= now && stop > now) told = true;
    rows.push({ k: "item", t, at, end: stop, on, clash: end != null && at < end && last.dur ? last.title : "" });
    const kids = after(t); for (const x of kids) rows.push({ k: "then", t: x, of: of[x.id] });
    const long = stop + kids.reduce((n, x) => n + (x.dur || 0), 0);
    if (end == null || long > end) { end = long; last = t; }
  }
  for (const t of mine) if (t.time == null && !seen.has(t.id) && !tied(t)) { seen.add(t.id); any.push(t, ...after(t)); }
  for (const t of mine) if (t.time == null && !seen.has(t.id)) { seen.add(t.id); any.push(t); }   // two things tied to each other
  if (end != null) mark();
  return { any, rows, of };
}

/** A week side by side: the hours to show, and each day's blocks with things that overlap set next to each other. */
export function weekOf(list, days, least = 45) {
  const timed = days.map((d) => dayTasks(list, d).filter((t) => t.time != null)), all = timed.flat();
  const from = Math.min(8, ...all.map((t) => Math.floor(t.time / 60))), to = Math.min(24, Math.max(20, ...all.map((t) => Math.ceil((t.time + durOf(t)) / 60))));
  const cols = timed.map((mine, i) => {
    const out = []; let group = [], until = -1;
    const close = () => { const n = Math.max(0, ...group.map((b) => b.lane)) + 1; group.forEach((b) => { b.lanes = n; }); group = []; };
    for (const t of mine) {
      const stop = t.time + Math.max(least, durOf(t)); if (t.time >= until) { close(); until = -1; }
      const used = group.filter((b) => b.stop > t.time).map((b) => b.lane); let lane = 0; while (used.includes(lane)) lane++;
      const b = { t, at: t.time, stop, end: t.time + durOf(t), lane, lanes: 1 }; group.push(b); out.push(b); until = Math.max(until, stop);
    }
    close(); return { day: days[i], blocks: out, any: dayTasks(list, days[i]).filter((t) => t.time == null) };
  });
  return { from, to, cols };
}
