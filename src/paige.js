// What pAIge is told about the planner, and what she is allowed to propose. No network and no screen in here.
import { addDays, daysBetween, fmtDay, fmtTime, fromHhmm, hhmm, midSentence, toDate, ymd } from "./dates.js";
import { CATS, REPEATS, dayTasks, fallsOn, isDone, leftOver, stepsOf } from "./plan.js";
import { MOODS } from "./draw.js";
import { isSet, say } from "./trackers.js";

const cut = (s, n) => String(s ?? "").trim().slice(0, n);

/**
 * The planner, boiled down for one message: d = { tasks, ideas, leaves, logsOf, entries, jars, coins }.
 * Journal pages are never in here. They're locked on the phone and pAIge isn't given the key.
 */
export function contextOf(d, day, now) {
  const todos = [], seen = new Set();
  const add = (t, on) => {
    if (seen.has(t.id + on) || todos.length >= 160) return; seen.add(t.id + on);
    todos.push({ id: t.id, title: cut(t.title, 120), day: on, time: t.time == null ? null : hhmm(t.time), minutes: t.dur || undefined, kind: t.cat || "todo", repeats: t.repeat || undefined,
      done: isDone(t, on) || undefined, amount: t.cat === "bill" && t.amount ? t.amount : undefined, notes: t.notes ? cut(t.notes, 200) : undefined, ...(t.steps && t.steps.length ? { steps: stepsOf(t, on).map((s) => ({ title: cut(s.t, 80), done: s.done || undefined })) } : {}),
      ...(t.time == null && (t.afterId || t.after) ? { rightAfter: cut((d.tasks.find((x) => x.id === t.afterId) || {}).title || t.after, 80) || undefined } : {}), ...(t.tally ? { from: "Tally, can’t be moved here" } : t.host ? { from: `${cut(t.host, 40)} invited them, so it can’t be moved here` } : {}) });
  };
  for (const t of leftOver(d.tasks, day)) add(t, t.date);
  for (let i = -1; i <= 14; i++) { const on = addDays(day, i); for (const t of dayTasks(d.tasks, on)) add(t, on); }
  const bills = d.tasks.filter((t) => t.cat === "bill");
  for (let i = 15; i <= 45; i++) { const on = addDays(day, i); for (const t of dayTasks(bills, on)) add(t, on); }
  const week = Array.from({ length: 7 }, (_, i) => addDays(day, i - 6));
  const trackers = d.leaves.filter((l) => l.what === "tracker").map((L) => {
    const logs = d.logsOf(L.id), last7 = {};
    for (const x of week) if (isSet(logs[x])) last7[x] = L.type === "note" ? cut(logs[x], 120) : logs[x];
    return { id: L.id, name: L.name, type: L.type, unit: L.unit || undefined, goal: L.goal || undefined, last7 };
  });
  const lists = d.leaves.filter((l) => l.what === "list").map((L) => ({ id: L.id, name: L.name, steps: L.words,
    items: d.entries.filter((e) => e.leaf === L.id).slice(-40).map((e) => ({ title: cut(e.title, 80), step: L.words[e.status || 0] })) }));
  const jars = d.jars.map((j) => ({ name: j.name, goal: j.goal, saved: Math.round(d.coins.filter((c) => c.jar === j.id).reduce((a, c) => a + c.amount, 0) * 100) / 100, by: j.by || undefined }));
  const workouts = d.workouts && d.workouts.length ? { workouts: d.workouts } : {};
  return { ...workouts, today: day, weekday: fmtDay(day, { weekday: "long" }), now: fmtTime(now), todos, ideas: d.ideas.slice(-40).map((i) => ({ title: cut(i.title, 120), notes: i.notes ? cut(i.notes, 200) : undefined })),
    trackers, moods: Object.keys(MOODS), lists, jars };
}

/* ---------- what she proposes ---------- */
const isDay = (s, day) => typeof s === "string" && /^\d{4}-\d\d-\d\d$/.test(s) && ymd(toDate(s)) === s && Math.abs(daysBetween(day, s)) < 1100;
const timeOf = (v) => { if (v == null || v === "") return null; const m = fromHhmm(String(v)); return m != null && m >= 0 && m < 1440 ? m : undefined; };

const stepList = (v) => (Array.isArray(v) ? v.map((x) => cut(x, 200)).filter(Boolean).slice(0, 12) : []);
/** One proposed change, checked against the planner. Returns a clean copy, or null if anything about it is off. */
export function check(a, d, day) {
  if (!a || typeof a !== "object") return null;
  const title = cut(a.title, 300), time = timeOf(a.time);
  if (a.do === "task" || a.do === "bill") {
    if (!title || !isDay(a.date, day) || time === undefined) return null;
    const bill = a.do === "bill", dur = Number.isFinite(+a.dur) && +a.dur >= 5 && +a.dur <= 1440 ? Math.round(+a.dur) : null, amount = bill && Number.isFinite(+a.amount) && +a.amount > 0 ? Math.round(+a.amount * 100) / 100 : null;
    return { do: a.do, title, date: a.date, time: bill ? null : time, dur: bill ? null : dur, cat: bill ? "bill" : CATS[a.cat] && a.cat !== "bill" ? a.cat : "todo", repeat: a.repeat && REPEATS[a.repeat] ? a.repeat : "", notes: cut(a.notes, 2000), amount, ...(!bill && stepList(a.steps).length ? { steps: stepList(a.steps) } : {}),
      ...(!bill && time == null && d.tasks.some((t) => t.id === a.after && t.cat !== "bill" && !t.tally && !t.host) ? { after: a.after, says: cut(d.tasks.find((t) => t.id === a.after).title, 80) } : {}) };
  }
  if (a.do === "steps") { const t = d.tasks.find((x) => x.id === a.id), steps = stepList(a.steps); return t && !t.tally && !t.host && t.cat !== "bill" && steps.length && (t.steps || []).length + steps.length <= 20 ? { do: "steps", id: t.id, title: t.title, steps } : null; }
  if (a.do === "idea") return title ? { do: "idea", title, notes: cut(a.notes, 2000) } : null;
  if (a.do === "move") {
    const t = d.tasks.find((x) => x.id === a.id); if (!t || t.tally || t.host || !isDay(a.date, day) || time === undefined) return null;
    const from = t.repeat ? a.from : t.date;
    if (!isDay(from, day) || !fallsOn(t, from) || (from === a.date && time === (t.time ?? null))) return null;
    return { do: "move", id: t.id, title: t.title, from, date: a.date, time };
  }
  if (a.do === "log") {
    const L = d.leaves.find((x) => x.id === a.tracker && x.what === "tracker"); if (!L || !isDay(a.day, day) || a.day > day) return null;
    let v = a.value;
    if (L.type === "yes") { if (v !== true && v !== "yes") return null; v = true; }
    else if (L.type === "mood") { const k = Object.keys(MOODS).find((m) => m === String(v).toLowerCase() || MOODS[m][0].toLowerCase() === String(v).toLowerCase()); if (!k) return null; v = k; }
    else if (L.type === "note") { v = cut(v, 500); if (!v) return null; }
    else { v = typeof v === "number" ? v : parseFloat(v); if (!Number.isFinite(v) || v < 0) return null;
      if (L.type === "scale") { if (v < 1 || v > 5) return null; v = Math.round(v); } else v = Math.min(L.type === "sleep" ? 24 : 99999, Math.round(v * 100) / 100); }
    return { do: "log", tracker: L.id, name: L.name, day: a.day, value: v, says: say(L, v) };
  }
  if (a.do === "entry") {
    const L = d.leaves.find((x) => x.id === a.list && x.what === "list"), t = cut(a.title, 200);
    return L && t ? { do: "entry", list: L.id, name: L.name, title: t } : null;
  }
  return null;
}

const FENCE = /```almanac[^\n]*\n([\s\S]*?)(?:```|$)/g;
/** Splits a reply into what she said and what she proposes (eight at most). Anything that doesn't check out is dropped. */
export function readReply(text, d, day) {
  const acts = [], take = (o) => { const a = check(o, d, day); if (a && acts.length < 8) acts.push(a); };
  const said = String(text || "").replace(FENCE, (_, body) => {
    try { const o = JSON.parse(body); (Array.isArray(o) ? o : [o]).forEach(take); }
    catch (e) { for (const line of body.split("\n")) { try { take(JSON.parse(line)); } catch (x) { /* not a change */ } } }
    return "";
  }).replace(/\n{3,}/g, "\n\n").trim();
  return { text: said, acts };
}

const when = (date, time) => `${midSentence(date)}${time != null ? " at " + fmtTime(time) : ""}`;
/** A proposed change in plain words, and the word for its button. */
export function describe(a) {
  if (a.do === "steps") return [`Add ${a.steps.length === 1 ? "a step" : `${a.steps.length} steps`} to “${a.title}”: ${a.steps.join("; ")}`, "Add them"];
  if (a.do === "task") return [`Add “${a.title}” for ${when(a.date, a.time)}${a.says ? `, right after ${a.says}` : ""}${a.repeat ? ", " + REPEATS[a.repeat].toLowerCase() : ""}${a.steps ? `, with ${a.steps.length} ${a.steps.length === 1 ? "step" : "steps"}: ${a.steps.join("; ")}` : ""}`, "Add it"];
  if (a.do === "bill") return [`Add the bill “${a.title}”, due ${midSentence(a.date)}${a.repeat ? ", " + REPEATS[a.repeat].toLowerCase() : ""}`, "Add it"];
  if (a.do === "idea") return [`Save “${a.title}” to On my mind`, "Save it"];
  if (a.do === "move") return [`Move “${a.title}” to ${when(a.date, a.time)}`, "Move it"];
  if (a.do === "log") return [`Color in ${a.name} for ${midSentence(a.day)}: ${a.says}`, "Color it in"];
  return [`Add “${a.title}” to ${a.name}`, "Add it"];
}
