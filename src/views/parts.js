// Rows and lists used on more than one screen.
import { dayName, fmtDay, fmtDur, fmtTime, nowMin, today, ymd } from "../dates.js";
import { catOf, colorOf, dayTasks, durOf, isDone, REPEATS, stepsOf } from "../plan.js";
import { all, logsOf, noteOf, ui } from "../store.js";
import { ic, sticker } from "../icons.js";
import { asks, mark, say } from "../trackers.js";
import { S, and, esc, money, round } from "../ui.js";
import { tallyTasks } from "../tally.js";
import { flowOf, iconOf, tall } from "../flow.js";
import { isSong, songOf } from "../song.js";
import { sharedTasks } from "../share.js";
import { withLine } from "./invites.js";
import { hm, nightOn, workoutLine, workoutsOn } from "../spotter.js";

export const tasks = () => [...all("task"), ...tallyTasks(), ...sharedTasks()];
export const leaves = (what) => all("leaf").filter((l) => !l.away && (!what || l.what === what)).sort((a, b) => (a.order || 0) - (b.order || 0) || (a.made || 0) - (b.made || 0));
export const doneOn = (day) => dayTasks(tasks(), day).filter((t) => isDone(t, day));

/** One to-do: tick on the left, the time on the right in its category's marker color. */
export function todo(t, day, { small = false, when = "", color = "" } = {}) {
  const done = isDone(t, day), n = nowMin(), now = !done && !small && day === today() && t.time != null && t.time <= n && t.time + durOf(t) > n;
  const c = catOf(t), key = t.id + day, verb = t.cat === "bill" ? "paid" : "done";
  const meta = small ? "" : [t.tally ? "From Tally" : t.cat && t.cat !== "todo" ? c.name : "", t.amount ? money(t.amount) : "", t.dur ? fmtDur(t.dur) : "", t.repeat ? REPEATS[t.repeat] : ""].filter(Boolean).join(", ");
  return `<div class="todo${done ? " done" : ""}${S.popped === key ? " just" : ""}${now ? " now" : ""}" data-key="t${esc(key)}">
    <button type="button" class="tick" role="checkbox" aria-checked="${done}" aria-label="${esc(t.title)}, ${verb}" data-act="tick" data-id="${esc(t.id)}" data-day="${day}">${done ? `<span class="got${S.popped === key ? " pop" : ""}">${sticker(key, 32, false)}</span>` : "<i></i>"}</button>
    <button type="button" class="open" data-act="edit" data-id="${esc(t.id)}" data-day="${day}"><span class="txt"><b>${esc(t.title)}</b>${meta ? `<small>${meta}</small>` : ""}</span>${now ? '<em class="nowtag">now</em>' : ""}<span class="when" style="--c:var(--${color || c.c})">${when || (t.time != null ? fmtTime(t.time) : ic(c.icon, 17))}</span></button></div>`;
}

const span = (m) => (m < 720 ? "AM" : "PM");
const clock = (m) => fmtTime(m).replace(/ [AP]M$/, "");
/** One block on the day's timeline: when it starts and ends, a shape as long as it takes, and a tick on the right. */
function block(t, day, { at = null, end = null, on = false, clash = "", label = "", of = "" } = {}) {
  const done = isDone(t, day), c = catOf(t), key = t.id + day, h = at == null ? 48 : tall(t), n = nowMin(), verb = t.cat === "bill" ? "paid" : "done", cue = of || (t.time == null && t.after) || "";
  const steps = stepsOf(t, day), got = steps.filter((x) => x.done).length, open = steps.length && (S.steps[key] ?? on);
  const meta = [on ? `${fmtDur(end - n)} left` : t.dur ? fmtDur(t.dur) : "", cue ? `After ${esc(cue)}` : "", t.tally ? "From Tally" : withLine(t) || (t.cat && t.cat !== "todo" ? c.name : ""), t.amount ? money(t.amount) : "", t.repeat ? REPEATS[t.repeat] : "", clash ? `Overlaps ${esc(clash)}` : ""].filter(Boolean).join(", ");
  const when = at == null ? label : `<b>${clock(at)} <i>${span(at)}</i></b>${t.dur && h > 56 ? `<small>${clock(end % 1440)}</small>` : ""}`;
  const drag = done || t.tally || t.host ? "" : t.cat === "bill" ? ' data-drag="day"' : ' data-drag="all"';
  return `<div class="todo blk${done ? " done" : ""}${S.popped === key ? " just" : ""}${on ? " now" : ""}${of ? " then" : ""}" data-key="t${esc(key)}" data-id="${esc(t.id)}"${drag}${at == null ? "" : ` data-at="${at}" data-end="${end}"`} style="--h:${h}px;--c:var(--${colorOf(t)})${on ? `;--p:${Math.round((n - at) / (end - at) * 100)}%` : ""}">
    <span class="at${t.dur && h > 56 ? " ends" : ""}">${when}</span>
    <button type="button" class="open" data-act="edit" data-id="${esc(t.id)}" data-day="${day}"><span class="shape" aria-hidden="true">${ic(iconOf(t), 22)}</span><span class="txt"><b>${esc(t.title)}</b>${meta ? `<small>${meta}</small>` : ""}</span>${on ? '<em class="nowtag">now</em>' : ""}</button>
    <button type="button" class="tick" role="checkbox" aria-checked="${done}" aria-label="${esc(t.title)}, ${verb}" data-act="tick" data-id="${esc(t.id)}" data-day="${day}">${done ? `<span class="got${S.popped === key ? " pop" : ""}">${sticker(key, 32, false)}</span>` : "<i></i>"}</button>
    ${steps.length && !(done && !open) ? `<div class="steplist"><button type="button" class="stepbar" data-act="steps" data-k="${esc(key)}" data-v="${open ? "" : 1}" aria-expanded="${!!open}"><span class="pips" aria-hidden="true">${steps.map((x) => `<i class="${x.done ? "on" : ""}"></i>`).join("")}</span>${got} of ${steps.length} ${steps.length === 1 ? "step" : "steps"}</button>${open ? steps.map((x) => `<button type="button" class="stp${x.done ? " on" : ""}" role="checkbox" aria-checked="${x.done}" data-key="s${esc(x.i)}" data-act="step" data-id="${esc(t.id)}" data-i="${esc(x.i)}" data-day="${day}"><i>${x.done ? ic("check", 14, 3) : ""}</i><span>${esc(x.t)}</span></button>`).join("") : ""}</div>` : ""}</div>`;
}
/** The day's last stop: its journal page. While the journal is locked it can't tell whether there is one, so it just invites. */
function journalStop(day, joined) {
  if (day > today()) return "";
  const p = [...S.jr.pages.values()].find((x) => x.day === day && ((x.text || "").trim() || (x.good || []).some(Boolean) || (x.said || "").trim() || (x.art && x.art.length))), name = day === today() ? "today" : fmtDay(day, { weekday: "long" });
  return `${joined ? '<div class="rest" data-key="rj" style="--h:18px"></div>' : ""}<div class="stop${p ? " written" : ""}" data-key="jr"><span class="at"></span><button type="button" class="open" data-act="jr-day" data-day="${day}"><span class="shape" aria-hidden="true">${ic("book", 22)}</span><span class="txt"><b>${p ? `Your page for ${name}` : `How was ${name}?`}</b><small>${p ? "Read it or add to it" : "Write it in your journal"}</small></span></button></div>`;
}
/** A day from top to bottom: the things with no time, then everything else in order with the free time between. */
export function dayFlow(list, day) {
  const isToday = day === today(), n = nowMin(), { any, rows, of } = flowOf(list, day, isToday ? n : null), timed = rows.some((r) => r.k === "item");
  const row = (r) => (r.k === "item" ? block(r.t, day, r)
    : r.k === "then" ? block(r.t, day, { label: "then", of: r.of })
    : r.k === "rest" ? `<div class="rest" data-key="r${esc(r.id)}" style="--h:${Math.min(26, 6 + Math.round(r.min / 3))}px"></div>`
    : r.k === "now" ? `<div class="nowline" data-key="now" data-at="${n}"><span class="at"><b>${clock(n)} <i>${span(n)}</i></b></span><span class="dash"></span></div>`
    : `<button type="button" class="free" data-key="f${r.from}" data-act="new-on" data-day="${day}" data-time="${r.from}" data-at="${r.from}" data-end="${r.to}" aria-label="Free from ${fmtTime(r.from)} for ${fmtDur(r.to - r.from)}. Add something"><span class="dash"></span><span class="sub">${fmtDur(r.to - r.from)} free</span>${ic("plus", 18)}</button>`);
  return `<div class="todos flow${timed ? "" : " loose"}" data-day="${day}">${any.map((t, i) => block(t, day, { label: of[t.id] ? "then" : i ? "" : "any time", of: of[t.id] || "" })).join("")}${any.length && timed ? '<div class="split" data-key="split"></div>' : ""}${rows.map(row).join("")}${journalStop(day, any.length || timed)}</div>`;
}

/* ---------- hard days ---------- */
export const dayOf = (ms) => ymd(new Date(ms));
export const lines = () => all("line").sort((a, b) => (b.made || 0) - (a.made || 0));
/** What's left today that could wait. Events and bills have their own day, so they stay. */
export const canWait = () => dayTasks(tasks(), today()).filter((t) => !isDone(t, today()) && !t.tally && t.cat !== "event" && t.cat !== "bill");
/** They told a tracker it's a rough one. Nothing else is ever guessed at. */
export const roughDay = () => {
  const t = today(), m = leaves("tracker").find((l) => l.type === "mood"), mood = m && logsOf(m.id)[t], en = logsOf("leaf.energy")[t];
  return ["tired", "anxious", "sad", "angry"].includes(mood) || (en != null && en !== "" && +en <= 2);
};

/** The trackers for one day, each a drawing to color in. */
export function trackRow(day) {
  const list = leaves("tracker"); if (!list.length) return "";
  return `<section class="group"><h2>${day === today() ? "Color in today" : `Color in ${fmtDay(day, { weekday: "long" })}`}</h2><div class="marks">${list.map((L) => {
    const v = logsOf(L.id)[day], words = say(L, v), yes = L.type === "yes", byHand = (yes && !v) || L.type === "count" || L.type === "scale", note = asks(L) ? noteOf(L.id, day) : "";
    return `<button type="button" class="mk" data-key="mk${esc(L.id)}" data-act="${asks(L) ? "fill" : yes ? "log-yes" : "track"}" data-id="${esc(L.id)}" data-day="${day}"${byHand ? " data-paint" : ""}${yes && !asks(L) ? ` role="checkbox" aria-checked="${!!v}"` : ""} aria-label="${esc(L.name)}${words && (!yes || asks(L)) ? ": " + esc(words) : ""}${v && note ? ". " + esc(note) : ""}"><span class="art">${mark({ ...L, strung: false }, v, day)}</span><span class="nm">${esc(L.name)}</span></button>`;
  }).join("")}</div>${ui.colored || !list.some((L) => ["yes", "count", "scale"].includes(L.type)) ? "" : '<p class="sub tryit">Swipe across a drawing to color it in yourself. A tap works too.</p>'}${list.filter(isSong).map((L) => songCard(logsOf(L.id)[day], day, "Song of the day")).join("")}</section>`;
}

/** One song: its cover, its name, and two ways to hear it. On a phone Spotify only lets the little player give a taste. */
export function songCard(v, day, more = "", slim = false) {
  const s = songOf(v); if (!s.id) return ""; const pic = ui.songs && ui.songs[s.id], key = s.id + day, on = S.song === key; if (pic == null) S.songNeed.add(`${s.kind}:${s.id}`);
  return `<div class="song" data-key="song${esc(key)}"><div class="songrow"><a class="cover2" href="${s.url}" target="_blank" rel="noopener" aria-label="Open ${esc(s.title)} in Spotify">${pic ? `<img src="${esc(pic)}" alt="" loading="lazy">` : ic("music", 24)}</a><span class="txt"><b>${esc(s.title)}</b><small>${more || "On Spotify"}</small></span>${round("song-play", on ? "x" : "play", on ? "Close the player" : `Hear a bit of ${s.title}`, { k: key })}</div>
    ${on ? `<iframe title="Spotify player" src="https://open.spotify.com/embed/${s.kind}/${s.id}?utm_source=almanac" height="${s.kind === "track" || s.kind === "episode" ? 152 : 352}" allow="encrypted-media; clipboard-write" loading="lazy"></iframe>` : ""}${slim && !on ? "" : `<a class="btn line" href="${s.url}" target="_blank" rel="noopener">Play it in Spotify</a>`}</div>`;
}

/** What Spotter knows about a day: last night, and any workouts. */
export function spotterDay(day) {
  const n = nightOn(day), w = workoutsOn(day); if (!n && !w.length) return "";
  const night = n && (n.minutes ? `Slept ${hm(n.minutes)}` : "Last night"), more = n && [n.readiness ? `Readiness ${n.readiness}` : "", n.hr ? `resting heart rate ${n.hr}` : ""].filter(Boolean).join(", ");
  return `<section class="group"><h2>From Spotter</h2><ul class="soon">${night ? `<li data-key="n${day}"><button type="button" class="open" data-act="ring" data-day="${day}"><span class="when" style="--c:var(--lilac)">${ic("moon", 17)}</span><span class="txt"><b>${night}</b>${more ? `<small>${more}</small>` : ""}</span></button></li>` : ""}${w.map((x) => `<li data-key="w${esc(x.id)}"><button type="button" class="open" data-act="workout" data-id="${esc(x.id)}" data-day="${day}"><span class="when" style="--c:var(--mint)">${ic("bolt", 17)}</span><span class="txt"><b>${esc(x.title)}</b><small>${workoutLine(x)}</small></span></button></li>`).join("")}</ul></section>`;
}

export const ideaRow = (x) => `<div class="todo idea" data-key="i${esc(x.id)}"><button type="button" class="open" data-act="edit-idea" data-id="${esc(x.id)}"><span class="txt"><b>${esc(x.title)}</b></span></button><button type="button" class="tick" data-act="place" data-id="${esc(x.id)}" aria-label="Give ${esc(x.title)} a day">${ic("cal", 21)}</button></div>`;

/** What Almanac can say about a finished day, for the journal. */
export function dayFacts(day) {
  const done = doneOn(day).map((t) => t.title), out = [];
  if (done.length) out.push(`Done: ${and(done)}.`);
  for (const w of workoutsOn(day)) out.push(`Workout: ${w.title}${workoutLine(w) ? `, ${workoutLine(w)}` : ""}.`);
  for (const L of leaves("tracker")) {
    const v = logsOf(L.id)[day], w = say(L, v); if (!w) continue;
    out.push(L.type === "yes" ? `${L.name}: yes.` : `${L.name}: ${L.type === "note" ? w.replace(/\s*\n+\s*/g, ", ") : w.toLowerCase()}.`.replace(/([.!?])\.$/, "$1"));
  }
  return out;
}
export { dayName };
