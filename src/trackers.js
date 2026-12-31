// What a tracker can be, the pages someone can add, and how a day's value reads.
import { MOODS, SCALE, band, cat, cup, doodle, hash, leaf, moonMark, scrap, square } from "./draw.js";
import { isStamp, stamp, stampName } from "./stamps.js";
import { isSong, songOf } from "./song.js";
import { monthOf } from "./dates.js";

export const KINDS = { yes: "Yes or no", count: "A number", scale: "1 to 5", mood: "Mood cats", sleep: "Hours of sleep", note: "A few words" };
export const COLORS = ["mint", "pink", "sky", "lilac", "butter", "coral", "teal", "red"];

/** Pages to pick from. Each keeps the same id everywhere, so adding one on two devices can't make two. */
export const PRESETS = [
  ["Trackers", "Color in a little drawing each day.", [
    { id: "leaf.mood", what: "tracker", type: "mood", name: "Mood", blurb: "A cat for every day" },
    { id: "leaf.sleep", what: "tracker", type: "sleep", name: "Sleep", unit: "hours", step: 0.5, goal: 8, blurb: "A wheel of the month" },
    { id: "leaf.gym", what: "tracker", type: "yes", look: "vine", color: "mint", name: "Gym and mobility", blurb: "A leaf each time you go" },
    { id: "leaf.art", what: "tracker", type: "yes", look: "doodle", color: "", name: "Art and creativity", blurb: "The month’s doodle" },
    { id: "leaf.food", what: "tracker", type: "note", name: "Food", blurb: "What you ate, in your words" },
    { id: "leaf.water", what: "tracker", type: "count", color: "sky", name: "Water", unit: "glasses", step: 1, goal: 8, blurb: "A mug that fills up" },
    { id: "leaf.energy", what: "tracker", type: "scale", name: "Energy", blurb: "A square from 1 to 5" },
    { id: "leaf.skin", what: "tracker", type: "yes", look: "vine", color: "pink", name: "Skincare", blurb: "A leaf each day" },
    { id: "leaf.outside", what: "tracker", type: "yes", look: "doodle", color: "", name: "Time outside", blurb: "The month’s doodle" },
    { id: "leaf.song", what: "tracker", type: "note", name: "Song of the day", blurb: "Paste it from Spotify, or type it" },
  ]],
  ["Lists", "Each thing colors in when you finish it.", [
    { id: "leaf.movies", what: "list", style: "popcorn", name: "Movies", words: ["To watch", "Watching", "Watched"], one: "movie", blurb: "A popcorn bucket" },
    { id: "leaf.anime", what: "list", style: "notes", name: "Anime", words: ["To watch", "Watching", "Watched"], one: "anime", blurb: "Sticky notes" },
    { id: "leaf.books", what: "list", style: "shelf", name: "Books", words: ["To read", "Reading", "Read"], one: "book", blurb: "A shelf of spines" },
    { id: "leaf.places", what: "list", style: "notes", name: "Places to go", words: ["Someday", "Planned", "Been there"], one: "place", blurb: "Sticky notes" },
    { id: "leaf.wish", what: "list", style: "notes", name: "Wishlist", words: ["Want", "Saving up", "Got it"], one: "thing", blurb: "Sticky notes" },
  ]],
  ["Keeping up", "For things that are easy to lose track of.", [
    { id: "leaf.car", what: "last", name: "Car", miles: true, blurb: "Mileage, oil changes, washes", jobs: [["job.car.oil", "Oil change"], ["job.car.wash", "Car wash"], ["job.car.clean", "Clean the inside"]] },
    { id: "leaf.home", what: "last", name: "Around the house", blurb: "When did I last do that?", jobs: [["job.home.bed", "Wash the bedding"], ["job.home.fridge", "Clean out the fridge"], ["job.home.brush", "New toothbrush"]] },
    { id: "leaf.bills", what: "bills", name: "Bills", blurb: "What’s due, and when" },
    { id: "leaf.jars", what: "jars", name: "Savings jars", blurb: "What you’re saving for" },
  ]],
];
export const presetOf = (id) => { for (const [, , list] of PRESETS) for (const p of list) if (p.id === id) return p; return null; };

export const isSet = (v) => v != null && v !== "" && v !== false;
/** Does coloring this one in ask what they did? Only a yes or no can. Art and creativity does unless it's been turned off. */
export const asks = (L) => L.type === "yes" && !!(L.ask ?? L.id === "leaf.art");
export const askWords = (L) => (L.id === "leaf.art" ? "What did you make?" : "What did you do?"), didWords = (L) => (L.id === "leaf.art" ? "What you made" : "What you did");
const num = (n) => String(Math.round(n * 10) / 10);
const units = (L, n) => { const u = L.unit || ""; return n === 1 ? u.replace(/(sses|s)$/, (x) => (x === "sses" ? "ss" : "")) : u; };

/** How much of a picked drawing gets colored in for a value, from 0 to 1. */
function levelOf(L, v) {
  if (!isSet(v)) return 0;
  if (L.type === "count") return Math.max(0.12, Math.min(1, +v / (L.goal || Math.max(+v, 1))));
  return L.type === "scale" ? Math.max(1, Math.min(5, +v)) / 5 : 1;
}
/** One day's drawing for a tracker, blank until something is logged. i turns every other leaf of the vine over. A picked
 * drawing goes by the day of the month, so a day looks the same everywhere. */
export function mark(L, v, day, i = 0) {
  if (L.type === "mood") return cat(v, L.who);
  // A picked drawing keeps what its color means: how much sleep, or how high from 1 to 5.
  if (isStamp(L.icon)) return stamp(L.icon, levelOf(L, v), { i: +String(day).slice(8) - 1, strung: !!L.strung, tint: !isSet(v) ? "" : L.type === "sleep" ? band(v)[2] : L.type === "scale" ? SCALE[Math.max(1, Math.min(5, Math.round(v))) - 1] : L.tint || "" });
  if (L.type === "sleep") return moonMark(v);
  if (L.type === "count") return tint(L, cup(isSet(v) ? v / (L.goal || Math.max(v, 1)) : 0, L.goal && v >= L.goal));
  if (L.type === "scale") return square(v);
  if (L.type === "note") return tint(L, scrap(isSet(v)));
  return L.look === "vine" ? tint(L, leaf(!!v, i)) : doodle(+monthOf(day).slice(5) - 1, !!v);
}
/** The drawing a tracker has when nobody has picked another one. */
export const ownLook = (L) => ({ sleep: "Moons", count: "A mug", scale: "Squares", note: "A slip of paper", yes: L.look === "vine" ? "A vine" : "The month’s doodle" }[L.type] || "");
export const lookName = (L) => (isStamp(L.icon) ? stampName(L.icon) : ownLook(L));
const tint = (L, s) => s.replace("<svg ", `<svg style="--c:var(--${L.color || COLORS[hash(L.id) % COLORS.length]})" `);

/** How a day reads in words: "Happy", "7.5 hours", "Done". */
export function say(L, v) {
  if (!isSet(v)) return "";
  if (L.type === "mood") return MOODS[v] ? MOODS[v][0] : "";
  if (L.type === "yes") return "Done";
  if (L.type === "scale") return `${v} of 5`;
  if (L.type === "note") return isSong(L) ? songOf(v).title : v;
  return `${num(v)} ${units(L, v)}`.trim();
}

/** The month in one sentence. Counts what's there; never scolds about what isn't. */
export function sum(L, logs, days, upTo) {
  const got = days.filter((d) => d <= upTo && isSet(logs[d])), n = got.length;
  if (!n) return "Nothing colored in yet this month.";
  const plural = `${n} ${n === 1 ? "day" : "days"}`;
  if (L.type === "yes") return `${plural} this month.`;
  if (L.type === "note") return `${plural} written down this month.`;
  if (L.type === "mood") {
    const c = {}; got.forEach((d) => { c[logs[d]] = (c[logs[d]] || 0) + 1; });
    const best = Math.max(...Object.values(c)), top = Object.keys(c).filter((k) => c[k] === best && MOODS[k]);
    return n < 3 || top.length > 2 ? `${plural} colored in this month.` : `Mostly ${top.map((k) => MOODS[k][0].toLowerCase()).join(" and ")} this month.`;
  }
  const avg = got.reduce((a, d) => a + logs[d], 0) / n;
  return L.type === "scale" ? `${num(avg)} out of 5 on average.` : `${num(avg)} ${L.unit || ""} a day on average.`.replace("  ", " ");
}
export const average = (logs, days) => { const g = days.filter((d) => isSet(logs[d])); return g.length ? num(g.reduce((a, d) => a + logs[d], 0) / g.length) : null; };
export { band };
