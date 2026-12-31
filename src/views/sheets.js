// The cards that slide up: editing a to-do, adding pages, settings.
import { addDays, ago, dayName, fmtDay, fmtDur, fmtTime, hhmm, midSentence, monday, monthLen, monthOf, nowMin, shiftMonth, today } from "../dates.js";
import { songsIn } from "../song.js";
import { CATS, COLORNAMES, REPEATS, colorOf, dayTasks, durOf, fallsOn, isDone, lateToday } from "../plan.js";
import { ICONS, iconOf } from "../flow.js";
import { all, get, logsOf, prefs, ui } from "../store.js";
import { COLORS, KINDS, PRESETS, askWords, isSet, mark, ownLook } from "../trackers.js";
import { FOLKS, MOODS, cat, cup, doodle, jar, leaf, moonMark, puff, scrap, square } from "../draw.js";
import { STAMP_SETS, isStamp, stamp, stampName } from "../stamps.js";
import { ic, paige as face } from "../icons.js";
import { THEMES, sun } from "../theme.js";
import { CLOUD } from "../cloud.js";
import { stuck, sync, waiting } from "../sync.js";
import { S, bubble, btn, chip, esc, field, money, rich, round, seg } from "../ui.js";
import { describe } from "../paige.js";
import { LEADS, remindOf } from "../nudges.js";
import { PUSH } from "../push.js";
import { PAPERS, TAPES, firstEmoji, stickerArt, stickerName } from "./scrap.js";
import { COVERS, PATTERNS, coverArt, coverOf, entries } from "./book.js";
import { SHEETS_OF, STICKERS } from "./stickers.js";
import { madeArt } from "../mine.js";
import { TALLY, linked } from "../tally.js";
import { SPOT, hm, liftLine, nightOn, spotOn, workoutLine, workoutsOn } from "../spotter.js";
import { canWait, dayOf, lines, tasks } from "./parts.js";
import { dayPanel, savedIn } from "./pages.js";
import { isOpen, locks } from "./journal.js";
import { guestSheet, invitePart, inviteSettings } from "./invites.js";

const bar = (name, done) => `<div class="between bar"><h2>${name}</h2>${done ? btn("close", "Done") : round("close", "x", "Close")}</div>`;
const f = (id, label, x, k, more = "") => field(id, label, `<input id="${id}" name="${k}" value="${esc(x.f[k] ?? "")}" autocomplete="off" ${more}>`);
const DURS = [5, 15, 30, 45, 60, 90, 120, 240];
const sampleOne = (L) => mark({ ...L, strung: false }, { sleep: 8, count: (L.goal || 8) * 0.7, scale: 4, note: "x", yes: true }[L.type], `${monthOf(today())}-01`, 0);
const swatch = (x) => `<div class="field"><p class="lab">Color</p><div class="chips">${COLORS.map((c) => `<button type="button" class="ink-dot" data-act="f" data-k="color" data-v="${c}" aria-pressed="${x.f.color === c}" aria-label="${c}" style="--c:var(--${c})"></button>`).join("")}</div></div>`;

/** What a to-do looks like on the page: a drawing and a marker color, picked for it unless someone changes them. */
const lookPart = (x) => { const v = x.f, col = colorOf(v), t = { ...v, title: v.title || "" };
  return `<div class="field lookpart" style="--c:var(--${col})"><p class="lab">Look</p><button type="button" class="lookbtn" data-act="look" aria-expanded="${!!x.look}"><span class="shape" style="--h:48px" aria-hidden="true">${ic(iconOf(t), 22)}</span><span>${x.look ? "Done picking" : "Change the icon or color"}</span></button>
    ${x.look ? `<div class="picks" role="group" aria-label="Icon"><button type="button" class="auto" data-act="f" data-k="icon" data-v="" aria-pressed="${!v.icon}">Auto</button>${ICONS.map((n) => `<button type="button" data-act="f" data-k="icon" data-v="${n}" aria-pressed="${v.icon === n}" aria-label="${n}">${ic(n, 22)}</button>`).join("")}</div>
    <div class="picks" role="group" aria-label="Color"><button type="button" class="auto" data-act="f" data-k="color" data-v="" aria-pressed="${!v.color}">Auto</button>${COLORNAMES.map((c) => `<button type="button" class="ink-dot" data-act="f" data-k="color" data-v="${c}" aria-pressed="${v.color === c}" aria-label="${c}" style="--c:var(--${c})"></button>`).join("")}</div>` : ""}</div>`; };
/** Sets of drawings to pick from. x.f.icon is the pick, x.set the set on screen. first is what "nothing picked" looks like. */
const setOf = (icon) => { const i = STAMP_SETS.findIndex(([id, , list]) => icon === `mix:${id}` || list.includes(icon)); return i < 0 ? 0 : i; };
export function stampPicks(x, first, firstName, week) {
  const v = x.f, at = x.set ?? setOf(v.icon), [id, name, list] = STAMP_SETS[at], mix = `mix:${id}`, one = (k, art, label, cls = "") => `<button type="button" class="stampv ${cls}" data-act="f" data-k="icon" data-v="${k}" data-key="s${k || "own"}" aria-pressed="${(v.icon || "") === k}" aria-label="${esc(label)}">${art}</button>`;
  return `${week ? `<div class="strip preview" aria-hidden="true">${week}</div>` : ""}
    <div class="swipe" role="group" aria-label="Kinds of drawings">${STAMP_SETS.map(([, n], i) => chip("stamp-set", n, i === at, { v: i }, "plain")).join("")}</div>
    <div class="stamps" role="group" aria-label="Drawing">${one("", `${first}<span>${firstName}</span>`, firstName, "wide")}${one(mix, `<span class="four">${[0, 1, 2, 3].map((i) => stamp(mix, 1, { i: i * 2 })).join("")}</span><span>One of each</span>`, `${name}, one of each`, "wide")}${list.map((k) => one(k, stamp(k, 1, { tint: v.tint }), stampName(k))).join("")}</div>`;
}
const tintPart = (x) => `<div class="field"><p class="lab">Main color</p><div class="picks" role="group" aria-label="Main color"><button type="button" class="auto" data-act="f" data-k="tint" data-v="" aria-pressed="${!x.f.tint}">Own</button>${COLORS.map((c) => `<button type="button" class="ink-dot" data-act="f" data-k="tint" data-v="${c}" aria-pressed="${x.f.tint === c}" aria-label="${c}" style="--c:var(--${c})"></button>`).join("")}</div></div>`;
/** Seven days as they'd look, some colored in and some not. */
const sample = (L) => { const mon = `${monthOf(today())}-`, vals = { mood: ["happy", "calm", "", "tired", "excited", "", "soso"], sleep: [8, 6.5, null, 9.5, 7, null, 4.5], count: [1, 0.6, null, 0.3, 1, null, 0.8].map((n) => n && n * (L.goal || 8)), scale: [5, 3, null, 4, 1, null, 2], note: ["x", "x", null, "x", "x", null, "x"], yes: [true, true, null, true, true, null, true] }[L.type]; return vals.map((n, i) => mark(L, n, mon + String(i + 1).padStart(2, "0"), i)).join(""); };

/** "Right after": something else on the same day, or a cue in their own words. Only for things without a time. */
const afterPart = (x) => { const v = x.f, day = x.day || v.date, own = v.afterId === "~" || (!v.afterId && v.after), list = dayTasks(tasks(), day).concat(v.repeat ? tasks().filter((t) => t.repeat && !fallsOn(t, day)) : []).filter((t) => !t.tally && !t.host && t.cat !== "bill" && t.id !== x.id && t.afterId !== x.id), seen = new Set();
  const opts = list.filter((t) => { const k = t.origin || t.id; return k !== x.id && !seen.has(k) && seen.add(k); }), pick = own ? "~" : v.afterId || "";
  return `${field("f-after", "Right after (optional)", `<select id="f-after" name="afterId" data-live="1"><option value="">Nothing, any time is fine</option>${opts.map((t) => `<option value="${esc(t.origin || t.id)}"${pick === (t.origin || t.id) ? " selected" : ""}>${esc(t.title)}</option>`).join("")}<option value="~"${pick === "~" ? " selected" : ""}>Something else…</option></select>`)}
    ${own ? field("f-cue", "After I…", `<input id="f-cue" name="after" value="${esc((v.after || "").replace(/^i\s+/i, ""))}" maxlength="80" placeholder="brush my teeth" autocomplete="off">`) : `<p class="sub">Tying a habit to something you already do makes it easier to remember.</p>`}`; };
const stepsPart = (x) => { const list = x.f.steps || [];
  return `<div class="field"><p class="lab">Steps</p>${list.map((s, i) => `<div class="steprow" data-key="sr${esc(s.i)}"><input id="st-${esc(s.i)}" data-step="${esc(s.i)}" value="${esc(s.t)}" maxlength="200" aria-label="Step ${i + 1}" placeholder="Step ${i + 1}" autocomplete="off" enterkeyhint="next">${round("step-del", "x", `Remove step ${i + 1}`, { i: s.i })}</div>`).join("")}
    <div class="btns">${list.length < 20 ? btn("step-add", `${ic("plus", 18)} Add a step`, "line") : ""}${x.id && CLOUD.on() ? btn("pg-steps", "Ask pAIge to break it down", "quiet") : ""}</div></div>`; };

/** What to call a playlist when nobody typed a name. */
export function mixName(a, b) {
  if (!a || !b) return "Songs of the day"; const m = a.slice(0, 7), md = { month: "short", day: "numeric" };
  return a === `${m}-01` && b === `${m}-${String(monthLen(m)).padStart(2, "0")}` ? fmtDay(a, { month: "long", year: "numeric" }) : a === b ? fmtDay(a, { month: "long", day: "numeric" }) : `${fmtDay(a, md)} to ${fmtDay(b, md)}`;
}

export const SHEETS = {
  task(x) {
    const v = x.f, isNew = !x.id, rep = !isNew && x.wasRepeat, bill = v.cat === "bill", durs = v.dur && !DURS.includes(v.dur) ? [...DURS, v.dur].sort((a, b) => a - b) : DURS;
    return `<form data-form="task" class="stack">${bar(isNew ? (bill ? "New bill" : v.cat === "event" ? "New event" : "New to-do") : bill ? "Bill" : v.cat === "event" ? "Event" : "To-do")}
      ${f("f-title", "What", x, "title", 'maxlength="300" required')}
      <div class="chips" role="group" aria-label="Kind">${Object.entries(CATS).map(([k, c]) => `<button type="button" class="chip" data-act="f" data-k="cat" data-v="${k}" aria-pressed="${v.cat === k}" style="--c:var(--${c.c})">${ic(c.icon, 17)}${c.name}</button>`).join("")}</div>
      <div class="two">${field("f-date", v.repeat ? "Starts" : bill ? "Due" : "Day", `<input id="f-date" name="date" type="date" value="${esc(v.date)}" required>`)}
      ${bill ? field("f-amt", "Amount (optional)", `<input id="f-amt" name="amount" data-as="num" inputmode="decimal" value="${esc(v.amount ?? "")}" autocomplete="off">`) : field("f-time", "Time (optional)", `<input id="f-time" name="time" data-as="time" data-live="1" type="time" value="${hhmm(v.time)}">`)}</div>
      ${bill || v.time == null || !remindOf(prefs()).on ? "" : field("f-remind", "Remind me", `<select id="f-remind" name="remind">${[["", `The usual (${LEADS.find((l) => l[0] === remindOf(prefs()).lead)[1].toLowerCase()})`], ...LEADS, ["off", "Don’t remind me"]].map(([k, n]) => `<option value="${k}"${String(v.remind ?? "") === String(k) ? " selected" : ""}>${n}</option>`).join("")}</select>`)}
      ${v.cat === "event" ? invitePart(x) : ""}
      ${bill || v.time != null ? "" : afterPart(x)}
      ${bill ? "" : `<div class="field"><p class="lab">How long</p><div class="chips" role="group" aria-label="How long">${durs.map((n) => chip("f", fmtDur(n), v.dur === n, { k: "dur", v: n }, "plain")).join("")}</div></div>`}
      ${field("f-rep", "Repeats", `<select id="f-rep" name="repeat" data-live="1">${Object.entries(REPEATS).map(([k, n]) => `<option value="${k}"${(v.repeat || "") === k ? " selected" : ""}>${n}</option>`).join("")}</select>`)}
      ${bill ? "" : stepsPart(x)}${lookPart(x)}
      ${field("f-notes", "Notes", `<textarea id="f-notes" name="notes" maxlength="5000">${esc(v.notes)}</textarea>`)}
      ${rep && x.times > 1 ? `<p class="sub">Done ${x.times} times so far. Habits often take two months or more to feel automatic, and it varies a lot.</p>` : ""}${isNew || bill ? "" : '<p class="sub">You can also hold a block on the day’s timeline and slide it to a new time.</p>'}
      ${rep ? '<p class="sub">Saving changes every repeat.</p>' : ""}
      <div class="btns"><button class="btn">${isNew ? "Add it" : "Save"}</button>${isNew && !bill && !x.idea ? btn("to-idea", "Not sure when", "line") : ""}${rep ? btn("skip", `Skip ${midSentence(x.day)}`, "line") : ""}${isNew ? "" : btn("del", rep ? "Delete all repeats" : "Delete", "quiet")}</div></form>`;
  },
  idea(x) {
    return `<form data-form="idea" class="stack">${bar(x.id ? "On my mind" : "New idea")}${f("f-title", "Idea", x, "title", 'maxlength="300" required')}
      ${field("f-notes", "Notes", `<textarea id="f-notes" name="notes" maxlength="5000" class="tall">${esc(x.f.notes)}</textarea>`)}
      <div class="btns"><button class="btn">Save</button>${x.id ? btn("place", "Give it a day", "line", { id: x.id }) + btn("del", "Delete", "quiet") : ""}</div></form>`;
  },
  track(x) {
    const L = get(x.id); if (!L) return bar("Tracker", true);
    return `${bar(esc(L.name), true)}<p class="sub">${dayName(x.day)}</p>${dayPanel(L, x.day)}<div class="btns">${btn("leaf", "See the whole month", "quiet", { id: L.id })}</div>`;
  },
  /** A yes or no that asks what they did: the day's drawing, big enough to color in with a finger, and room for a note. */
  fill(x) {
    const L = get(x.id); if (!L) return bar("Tracker", true);
    const v = logsOf(L.id)[x.day], on = isSet(v), pic = mark({ ...L, strung: false }, v, x.day), at = `data-key="big${esc(L.id)}" data-id="${esc(L.id)}" data-day="${x.day}"`;
    return `<form data-form="fill" class="stack">${bar(esc(L.name))}${x.day === today() ? "" : `<p class="sub">${dayName(x.day)}</p>`}
      ${on ? `<div class="bigmk" role="img" aria-label="Colored in" ${at}>${pic}</div>` : `<button type="button" class="bigmk" data-act="fill-tap" data-paint="any" aria-label="Color it in" ${at}>${pic}</button>`}
      ${field("f-note", askWords(L), `<textarea id="f-note" name="note" maxlength="600" placeholder="A little note">${esc(x.f.note)}</textarea>`)}
      <div class="btns"><button class="btn">${on ? "Save" : "Color it in"}</button>${on ? "" : '<p class="sub">or swipe over the drawing</p>'}${on ? btn("unfill", "Blank it out", "line", { id: L.id, day: x.day }) + btn("fill-month", "See the whole month", "quiet", { id: L.id }) : ""}</div></form>`;
  },
  gallery(x) {
    const on = (id) => { const l = get(id); return !!l && !l.away; }, m = +today().slice(5, 7) - 1;
    const art = (p) => (p.what === "list" ? (p.style === "popcorn" ? `<svg class="dr on" viewBox="0 0 102 70" style="--c:var(--butter)"><path class="m" d="M14 58C3 58 1 45 9 39C2 28 11 17 22 20C25 7 43 3 51 12C61 2 80 6 82 19C94 17 101 29 94 39C102 48 95 60 84 57C78 68 61 69 54 61C46 70 28 69 24 58z"/></svg>` : p.style === "shelf" ? BOOKS : NOTE) : p.what === "last" ? (p.miles ? CAR : HOUSE) : p.what === "bills" ? BILL : p.what === "jars" ? jar(0.6).replace("<svg ", '<svg style="--c:var(--mint)" ') : { mood: cat("happy"), sleep: moonMark(8), count: cup(0.7).replace("<svg ", `<svg style="--c:var(--${p.color || "sky"})" `), scale: square(4), note: scrap(true).replace("<svg ", '<svg style="--c:var(--lilac)" '), yes: p.look === "vine" ? leaf(true, 0).replace("<svg ", `<svg style="--c:var(--${p.color})" `) : doodle(m) }[p.type]);
    const look = (p) => { const l = get(p.id); return l && l.what === "tracker" && (isStamp(l.icon) || l.who) ? (l.type === "mood" ? cat("happy", l.who) : sampleOne(l)) : art(p); };
    const row = (p) => `<li data-key="g${p.id}"><span class="art" aria-hidden="true">${look(p)}</span><span class="txt"><b>${esc(p.name)}</b><small>${esc(p.blurb)}</small></span>${on(p.id) ? btn("leaf-away", "Remove", "line", { id: p.id }) : btn("leaf-add", "Add", "", { id: p.id })}</li>`;
    const known = new Set(PRESETS.flatMap((g) => g[2].map((p) => p.id))), own = all("leaf").filter((l) => !known.has(l.id));
    return `${bar("Pages", true)}<p class="sub">Swap these whenever you like. Removing a page keeps everything in it, so it’s all there if you add it back.</p>
      ${own.length ? `<section class="group"><h3>Yours</h3><ul class="gal">${own.map((l) => `<li data-key="g${esc(l.id)}"><span class="art" aria-hidden="true">${l.what === "tracker" ? sampleOne(l) : NOTE}</span><span class="txt"><b>${esc(l.name)}</b><small>${l.what === "tracker" ? KINDS[l.type] : "Your own list"}</small></span>${l.away ? btn("leaf-back", "Add", "", { id: l.id }) : btn("leaf-away", "Remove", "line", { id: l.id })}</li>`).join("")}</ul></section>` : ""}
      ${PRESETS.map(([name, note, list]) => `<section class="group"><h3>${name}</h3><p class="sub">${note}</p><ul class="gal">${list.map(row).join("")}</ul></section>`).join("")}
      <section class="group"><h3>Make your own</h3><form data-form="own" class="stack">${f("f-name", "Name", x, "name", 'maxlength="40" required placeholder="Piano practice"')}
      <div class="field"><p class="lab">What kind</p><div class="chips">${[["yes", "Yes or no"], ["count", "A number"], ["scale", "1 to 5"], ["note", "A few words"], ["list", "A list"]].map(([k, n]) => chip("f", n, x.f.type === k, { k: "type", v: k }, "plain")).join("")}</div></div>
      ${x.f.type === "count" ? `<div class="two">${f("f-unit", "Counting what", x, "unit", 'maxlength="20" placeholder="pages"')}${field("f-goal", "Full at (optional)", `<input id="f-goal" name="goal" data-as="num" inputmode="decimal" value="${esc(x.f.goal ?? "")}">`)}</div>` : ""}
      ${x.f.type === "yes" ? `<div class="field"><p class="lab">Drawn as</p><div class="chips">${chip("f", "A vine", x.f.look === "vine", { k: "look", v: "vine" }, "plain")}${chip("f", "The month’s doodle", x.f.look === "doodle", { k: "look", v: "doodle" }, "plain")}</div></div>` : ""}
      <button class="btn">Add it</button></form></section>`;
  },
  leaf(x) {
    const L = get(x.id); if (!L) return bar("Page", true);
    const count = L.type === "count";
    return `<form data-form="leaf" class="stack">${bar("Page settings")}${f("f-name", "Name", x, "name", 'maxlength="40" required')}
      ${count ? `<div class="two">${f("f-unit", "Counting what", x, "unit", 'maxlength="20"')}${field("f-goal", "Full at", `<input id="f-goal" name="goal" data-as="num" inputmode="decimal" value="${esc(x.f.goal ?? "")}">`)}</div>` : ""}
      ${L.what === "tracker" ? `<div class="field"><p class="lab">Drawings</p><button type="button" class="lookrow" data-act="leaf-art" data-id="${esc(L.id)}"><span class="strip" aria-hidden="true">${sample({ ...L, strung: false })}</span><span>Change the drawings</span></button></div>` : ""}
      ${L.type === "yes" ? `<label class="check"><input type="checkbox" name="ask" data-bool="1"${x.f.ask ? " checked" : ""}><span>Ask for a little note when I color it in</span></label>` : ""}
      <div class="btns"><button class="btn">Save</button></div></form><hr>
      <div class="btns">${btn("leaf-away", "Remove this page", "line", { id: L.id })}${x.sure ? "" : btn("leaf-sure", "Delete for good", "quiet")}</div>
      <p class="sub">${x.sure ? "" : "Removing keeps everything in it. You can add it back from Add or remove pages."}</p>
      ${x.sure ? `<div class="err"><p>This deletes ${esc(L.name)} and everything in it, on all your devices.</p><div class="btns">${btn("leaf-kill", "Delete it all", "", { id: L.id })}${btn("leaf-sure", "Keep it", "quiet")}</div></div>` : ""}`;
  },
  /** Which drawings a tracker uses. Nothing here touches what's been logged. */
  art(x) {
    const L = get(x.id); if (!L) return bar("Drawings", true);
    const v = x.f, now = { ...L, ...v, look: v.look || L.look }, on = isStamp(v.icon), yes = L.type === "yes";
    if (L.type === "mood") return `<form data-form="art" class="stack">${bar("Who wears your mood")}<div class="strip preview" aria-hidden="true">${sample(now)}</div>
      <div class="stamps folks" role="group" aria-label="Who">${Object.entries(FOLKS).map(([k, [n]]) => `<button type="button" class="stampv wide" data-act="f" data-k="who" data-v="${k}" data-key="w${k}" aria-pressed="${(v.who || "cat") === k}">${cat(Object.keys(MOODS)[0], k)}<span>${n}</span></button>`).join("")}</div><p class="sub">The faces and colors for each mood stay the same, so your old days still read right.</p><div class="btns"><button class="btn">Use these</button></div></form>`;
    return `<form data-form="art" class="stack">${bar(`Drawings for ${esc(L.name)}`)}
      ${stampPicks(x, sampleOne({ ...now, icon: "" }), ownLook(now), sample(now))}
      ${yes && !on ? `<div class="field"><p class="lab">Drawn as</p><div class="chips">${chip("f", "A vine", v.look === "vine", { k: "look", v: "vine" }, "plain")}${chip("f", "The month’s doodle", v.look !== "vine", { k: "look", v: "doodle" }, "plain")}</div></div>` : ""}
      ${on && L.type !== "note" ? `<label class="check"><input type="checkbox" name="strung" data-bool="1"${v.strung ? " checked" : ""}><span>Hang them on a vine, one day after the next</span></label>` : ""}
      ${on && L.type === "sleep" ? `<label class="check"><input type="checkbox" name="grid" data-bool="1"${v.grid ? " checked" : ""}><span>Use them for the month too, instead of the wheel</span></label>` : ""}
      ${on ? (["sleep", "scale"].includes(L.type) ? `<p class="sub">Their color still shows ${L.type === "sleep" ? "how long you slept" : "how high it was, from 1 to 5"}.</p>` : tintPart(x)) : L.type === "count" || L.type === "note" || (yes && v.look === "vine") ? swatch(x) : ""}
      <div class="btns"><button class="btn">Use these</button></div><p class="sub">Only the drawings change. Everything you’ve colored in stays.</p></form>`;
  },
  /** What hangs over the calendar, for one month or all of them. */
  deco(x) {
    const v = x.f, name = fmtDay(x.month, { month: "long" }), mo = +x.month.slice(5) - 1;
    return `<form data-form="deco" class="stack">${bar(`Decorate ${name}`)}${stampPicks(x, doodle(mo), `${name}’s own`, [0, 1, 2, 3, 4].map((i) => (isStamp(v.icon) ? stamp(v.icon, 1, { i, tint: v.tint }) : doodle(mo))).join(""))}
      ${isStamp(v.icon) ? tintPart(x) : ""}${seg("f-every", [["", `Only ${name}`], ["1", "Every month"]], v.every)}<div class="btns"><button class="btn">Use these</button></div></form>`;
  },
  entry(x) {
    const e = get(x.id), L = e && get(e.leaf); if (!L) return bar("Gone", true);
    return `<form data-form="entry" class="stack">${bar(`${(L.one || "thing").replace(/^./, (c) => c.toUpperCase())}`)}${f("f-title", "Title", x, "title", 'maxlength="200" required')}
      ${seg("f-status", L.words.map((w, i) => [i, w]), x.f.status || 0)}
      ${x.f.status === 1 ? f("f-at", "Where you are", x, "at", 'maxlength="60" placeholder="Episode 4"') : ""}
      <div class="field"><p class="lab">Hearts</p><div class="heartrow">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-act="f" data-k="hearts" data-v="${n}" aria-pressed="${(x.f.hearts || 0) >= n}" aria-label="${n} ${n === 1 ? "heart" : "hearts"}">${ic("heart", 28)}</button>`).join("")}</div></div>
      ${field("f-notes", "Notes", `<textarea id="f-notes" name="notes" maxlength="5000">${esc(x.f.notes)}</textarea>`)}
      <div class="btns"><button class="btn">Save</button>${btn("del", "Delete", "quiet")}</div></form>`;
  },
  job(x) {
    const L = get(x.leaf);
    return `<form data-form="job" class="stack">${bar(x.id ? "Keep up with" : "New thing to keep up with")}${f("f-name", "What", x, "name", 'maxlength="60" required')}
      <p class="sub">Want a nudge when it’s due? Set how often. Leave it blank to only keep the history.</p>
      <div class="two">${field("f-months", "Every … months", `<input id="f-months" name="months" data-as="num" inputmode="numeric" value="${esc(x.f.months ?? "")}">`)}${L && L.miles ? field("f-jm", "Or every … miles", `<input id="f-jm" name="miles" data-as="num" inputmode="numeric" value="${esc(x.f.miles ?? "")}">`) : ""}</div>
      <div class="btns"><button class="btn">Save</button>${x.id ? btn("del", "Delete", "quiet") : ""}</div></form>`;
  },
  did(x) {
    return `<form data-form="did" class="stack">${bar(esc(x.name))}<div class="two">${field("f-date", "Day", `<input id="f-date" name="day" type="date" value="${esc(x.f.day)}" max="${today()}" required>`)}${x.miles ? field("f-dm", x.f.job ? "Mileage (optional)" : "Mileage", `<input id="f-dm" name="miles" data-as="num" inputmode="numeric" value="${esc(x.f.miles ?? "")}"${x.f.job ? "" : " required"}>`) : ""}</div><div class="btns"><button class="btn">Save</button>${x.id ? btn("del", "Delete", "quiet") : ""}</div></form>`;
  },
  jar(x) {
    const coins = x.id ? all("coin").filter((c) => c.jar === x.id).sort((a, b) => (a.day < b.day ? 1 : -1)) : [];
    return `<form data-form="jar" class="stack">${bar(x.id ? "Savings jar" : "New jar")}${f("f-name", "Saving for", x, "name", 'maxlength="60" required placeholder="A trip"')}
      <div class="two">${field("f-goal", "How much", `<input id="f-goal" name="goal" data-as="num" inputmode="decimal" value="${esc(x.f.goal ?? "")}" required>`)}${field("f-by", "By when (optional)", `<input id="f-by" name="by" type="date" value="${esc(x.f.by || "")}">`)}</div>
      <div class="btns"><button class="btn">Save</button>${x.id ? btn("del", "Delete", "quiet") : ""}</div></form>
      ${coins.length ? `<section class="group"><h3>${money(savedIn(x.id))} so far</h3><ul class="hist">${coins.slice(0, 30).map((c) => `<li data-key="k${esc(c.id)}"><span>${dayName(c.day)}</span><b>${c.amount < 0 ? "−" : ""}${money(Math.abs(c.amount))}</b>${round("coin-del", "x", "Remove this", { id: c.id })}</li>`).join("")}</ul></section>` : ""}`;
  },
  coin(x) {
    return `<form data-form="coin" class="stack">${bar(esc(x.name))}${seg("f-way", [["in", "Put in"], ["out", "Take out"]], x.f.way)}${field("f-amt", "Amount", `<input id="f-amt" name="amount" data-as="num" inputmode="decimal" value="${esc(x.f.amount ?? "")}" required>`)}<div class="btns"><button class="btn">${x.f.way === "out" ? "Take it out" : "Add it"}</button></div></form>`;
  },
  workout(x) {
    const w = workoutsOn(x.day).find((k) => k.id === x.id); if (!w) return `${bar("Workout", true)}<p>Spotter doesn’t have this one anymore.</p>`;
    return `${bar(esc(w.title), true)}<p>${dayName(w.day)}${workoutLine(w) ? `, ${workoutLine(w)}` : ""}</p>${w.best.length ? `<section class="group"><h3>Best sets</h3><ul class="hist">${w.best.map((b, i) => `<li data-key="b${i}"><span>${esc(b.name)}</span><b>${esc(liftLine(b))}</b></li>`).join("")}</ul></section>` : ""}<p class="sub">From Spotter. Change it there.</p>`;
  },
  ring(x) {
    const n = nightOn(x.day); if (!n) return `${bar("Last night", true)}<p>Nothing from Spotter for this night.</p>`;
    const rows = [["Slept", n.minutes ? hm(n.minutes) : ""], ["Sleep score", n.score], ["Readiness", n.readiness], ["Resting heart rate", n.hr], ["HRV", n.hrv ? `${n.hrv} ms` : ""], ["Steps", n.steps ? n.steps.toLocaleString("en-US") : ""]].filter((r) => r[1]);
    return `${bar(`Night before ${fmtDay(x.day, { weekday: "long" })}`, true)}<ul class="hist">${rows.map(([k, v]) => `<li data-key="${k}"><span>${k}</span><b>${v}</b></li>`).join("")}</ul><p class="sub">From your Oura ring, through Spotter. pAIge is never sent any of this, because Oura doesn’t allow its data to go to an AI.</p>`;
  },
  /** A playlist from the songs of the day: a week, a month, or any dates, like a trip. */
  mix(x) {
    const v = x.f, days = []; for (let d = v.from; d && v.to && d <= v.to && days.length < 400; d = addDays(d, 1)) days.push(d);
    const s = songsIn(logsOf("leaf.song"), days), n = s.ids.length, st = x.st, t = today(), mon = monday(t), m = monthOf(t), last = shiftMonth(m, -1), ends = (k) => [`${k}-01`, `${k}-${String(monthLen(k)).padStart(2, "0")}`];
    const pick = (label, [a, b]) => chip("mix-dates", label, v.from === a && v.to === b, { from: a, to: b }, "plain");
    return `${bar("Make a playlist")}${x.done ? `<div class="box won"><h2>It’s in your Spotify</h2><p>${esc(x.done.name)}, with ${x.done.n} ${x.done.n === 1 ? "song" : "songs"}.</p><div class="btns"><a class="btn" href="${esc(x.done.url)}" target="_blank" rel="noopener">Open it in Spotify</a>${btn("mix-again", "Make another", "line")}</div></div>` : `<form data-form="mix" class="stack">
      <div class="chips" role="group" aria-label="Which days">${pick("This week", [mon, addDays(mon, 6)])}${pick("This month", ends(m))}${pick("Last month", ends(last))}</div>
      <div class="two">${field("f-from", "From", `<input id="f-from" name="from" type="date" data-live="1" value="${esc(v.from)}" required>`)}${field("f-to", "To", `<input id="f-to" name="to" type="date" data-live="1" value="${esc(v.to)}" required>`)}</div>
      <p class="sub">For a trip, pick the days you were away.</p>
      ${field("f-name", "Name", `<input id="f-name" name="name" value="${esc(v.name)}" placeholder="${esc(mixName(v.from, v.to))}" maxlength="100" autocomplete="off">`)}
      <p>${n ? `${n} ${n === 1 ? "song" : "songs"} from those days${s.left ? `. ${s.left} ${s.left === 1 ? "isn’t" : "aren’t"} a Spotify song, so ${s.left === 1 ? "it stays" : "they stay"} here` : ""}.` : "No Spotify songs on those days yet."}</p>
      ${x.err ? `<p class="err" role="alert">${esc(x.err)}</p>` : ""}
      ${!CLOUD.on() ? '<p class="sub">Sign in to Almanac in Settings first.</p>' : !st ? '<p class="sub" role="status">Checking Spotify…</p>' : !st.ready ? '<p class="sub">Playlists need one more step from whoever looks after Almanac: a Spotify app key on the server.</p>'
        : !st.on ? `<div class="btns">${btn("mix-on", "Connect Spotify")}</div><p class="sub">Almanac can only add private playlists. It can’t see what you listen to.</p>`
        : `<div class="btns"><button class="btn"${x.busy || !n ? " disabled" : ""}>${x.busy ? "Making it…" : "Make it in Spotify"}</button></div><p class="sub">Connected${st.name ? ` as ${esc(st.name)}` : ""}. It’ll be private. ${btn("mix-off", "Disconnect", "quiet")}</p>`}</form>`}`;
  },
  /** For a hard day: something they wrote to themselves, and a way to put things down. */
  hard(x) {
    const mine = lines(), it = mine.length ? mine[(x.n || 0) % mine.length] : null, later = canWait();
    return `${bar("For a hard day", true)}
      ${it ? `<figure class="box tape fromme"><blockquote>${esc(it.text)}</blockquote><figcaption class="sub">You wrote this ${midSentence(dayOf(it.made)) === "today" ? "today" : `on ${fmtDay(dayOf(it.made), { month: "long", day: "numeric" })}`}.</figcaption></figure>${mine.length > 1 ? `<div class="btns">${btn("line-next", "Another one", "line")}</div>` : ""}` : `<p>Nothing here yet. On a good day, write yourself something you know is true. It’ll be here when you need it.</p>`}
      <form data-form="line" class="stack">${field("f-line", it ? "Write another" : "Write one", `<textarea id="f-line" name="line" maxlength="300" placeholder="Something you’d want to hear from yourself">${esc(x.f.line)}</textarea>`)}<div class="btns"><button class="btn">Keep it</button></div></form>
      ${later.length ? `<hr><h3>Make today lighter</h3><p class="sub">Uncheck what can’t wait. The rest moves to tomorrow, and repeats just skip today.</p><ul class="waits">${later.map((t) => `<li data-key="wt${esc(t.id)}"><label class="check"><input type="checkbox" data-wait="${esc(t.id)}"${x.keep && x.keep[t.id] ? "" : " checked"}><span>${esc(t.title)}</span></label></li>`).join("")}</ul><div class="btns">${btn("lighten", "Lighten today")}</div>` : ""}
      <hr><div class="btns">${btn("jr-day", "Write in your journal", "line", { day: today() })}</div>
      ${mine.length ? `<details><summary>Everything you’ve written</summary><ul class="hist">${mine.map((l) => `<li data-key="ln${esc(l.id)}"><span>${esc(l.text)}</span>${round("line-del", "trash", "Delete this line", { id: l.id })}</li>`).join("")}</ul></details>` : ""}
      <p class="sub">These are saved with your to-dos, not locked like your journal. pAIge never sees them. If it’s more than a hard day, you can call or text 988 any time in the US.</p>`;
  },
  guest: (x) => guestSheet(x, bar),
  owed(x) {
    const t = tasks().find((k) => k.id === x.id); if (!t) return `${bar("Due date", true)}<p>Tally doesn’t have this one anymore.</p>`;
    return `${bar(esc(t.title), true)}<p>Due <b>${midSentence(t.date)}</b>${t.amount ? `, ${money(t.amount)}` : ""}.${t.paid ? " Tally has it as paid." : ""}</p><p class="sub">This comes from Tally, so change it there. Ticking it off here is only a mark for you. It doesn’t tell Tally it’s paid.</p>`;
  },
  watch(x) {
    const url = __URL__ + "/functions/v1/sleep", box = (label, v) => `<div class="copyrow"><span><small>${label}</small><code>${esc(v)}</code></span>${btn("copy", `${ic("copy", 18)} Copy`, "line", { v })}</div>`;
    const err = x.err ? `<p class="err" role="alert">${esc(x.err)}</p>` : "";
    if (x.on == null) return `${bar("Sleep from your watch", true)}${err || '<p class="sub">Checking…</p>'}`;
    if (!x.on) return `${bar("Sleep from your watch", true)}${err}<p>Your Garmin already knows how you slept. It can pass that to Apple Health, and a Shortcut on your iPhone sends it here, so your Sleep page colors itself in.</p><p class="sub">It takes about 10 minutes, once. The Shortcut only sends when you slept, nothing else from Health.</p><div class="btns"><button type="button" class="btn" data-act="watch-new"${x.busy ? " disabled" : ""}>Start</button></div>`;
    const steps = `<h3>1. Garmin to Apple Health</h3><ol class="steps"><li>In Garmin Connect, tap <b>More</b>, then <b>Settings</b>, <b>Connected Apps</b>, <b>Apple Health</b>.</li><li>Connect it and allow <b>Sleep</b>.</li></ol>
      <h3>2. Make the Shortcut</h3><ol class="steps"><li>Open <b>Shortcuts</b> and tap <b>+</b>.</li><li>Add <b>Find Health Samples</b>. Set Type to <b>Sleep</b>, and Start Date to <b>is in the last 1 day</b>.</li><li>Add <b>Get Contents of URL</b> and paste the address. Tap the arrow, set Method to <b>POST</b> and Request Body to <b>JSON</b>.</li>
      <li>Add four Text fields:<ul><li><b>key</b>: paste your key</li><li><b>start</b>: pick Health Samples, tap it, choose <b>Start Date</b>, Date Format <b>ISO 8601</b>, Include Time on</li><li><b>end</b>: the same, with <b>End Date</b></li><li><b>value</b>: pick Health Samples, tap it, choose <b>Value</b></li></ul></li><li>Tap play. Say yes when it asks. You should see how many hours were saved.</li></ol>
      <h3>3. Make it run itself</h3><ol class="steps"><li>In Shortcuts, open <b>Automation</b> and tap <b>+</b>, then <b>App</b>.</li><li>Pick <b>Garmin Connect</b>, <b>Is Closed</b>, <b>Run Immediately</b>, and choose your Shortcut.</li><li>Each morning, open Garmin Connect for a moment and close it.</li></ol>`;
    const last = x.used ? `<p>Last heard from it ${new Date(x.used).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}: ${esc(x.said)}</p>` : '<p class="sub">Nothing has arrived yet.</p>';
    return `${bar("Sleep from your watch", true)}${err}${last}${x.key ? `${box("Address", url)}${box("Your key, shown only once", x.key)}${steps}` : ""}
      <div class="btns">${btn("watch-look", "Check again", "line")}${x.key ? "" : btn("watch-new", "New key and steps", "line")}${btn("watch-off", "Disconnect", "quiet")}</div>${x.key ? "" : '<p class="sub">A new key stops the old one, so you’d paste it into the Shortcut again.</p>'}<p class="sub">A night you type in yourself is never changed.</p>`;
  },
  /** The sticker library: a way to have one drawn, sheets to flip through, a search, the ones just used, and any emoji. */
  sticker(x) {
    const mine = [...S.jr.mine.entries()].sort((a, b) => b[1].made - a[1].made).map(([id]) => "my:" + id), n = x.set === "my" ? (mine.length ? "my" : 0) : x.set || 0, typed = (x.f.emo || "").trim(), q = typed.toLowerCase(), emo = firstEmoji(typed), recent = S.jr.art.recent.filter((k) => stickerArt(k));
    const wide = (k) => (STICKERS[k] && STICKERS[k].w) || (k.startsWith("my:") && S.jr.mine.get(k.slice(3)).v[0] > S.jr.mine.get(k.slice(3)).v[1] * 1.5);
    const one = (k) => `<button type="button" class="${wide(k) ? "word" : ""}" data-act="scrap-sticker" data-s="${esc(k)}" data-key="s${esc(k)}" aria-label="${esc(stickerName(k))}">${stickerArt(k)}</button>`;
    const gone = (k) => `<button type="button" class="going ${wide(k) ? "word" : ""}" data-act="mine-del" data-id="${esc(k.slice(3))}" data-key="g${esc(k)}" aria-label="Delete ${esc(stickerName(k))}">${stickerArt(k)}<i>${ic("trash", 16)}</i></button>`;
    const hits = q && !emo ? [...mine, ...SHEETS_OF.flatMap(([set, list]) => Object.keys(list).filter((k) => q.length > 2 && set.toLowerCase().startsWith(q) || stickerName(k).toLowerCase().includes(q)))].filter((k) => !k.startsWith("my:") || stickerName(k).toLowerCase().includes(q)) : [];
    const order = (text, small) => `<button type="button" class="order" data-act="stick-new" data-q="${esc(emo ? "" : typed)}" data-key="order"><span class="face" aria-hidden="true">${face(40)}</span><span><b>${text}</b><small>${small}</small></span></button>`;
    const body = emo ? `<div class="stickers">${one("e:" + emo)}</div>` : q ? `${hits.length ? `<div class="stickers">${hits.map(one).join("")}</div>` : ""}${order(`Draw “${esc(typed.slice(0, 40))}”`, hits.length ? "Not what you wanted? pAIge can draw it." : "Not in the library, but pAIge can draw it.")}`
      : `${order("Describe your own", "A sticker, a banner, a frame. pAIge draws it.")}${recent.length ? `<p class="lab">Just used</p><div class="swipe recents" role="group" aria-label="Just used">${recent.map(one).join("")}</div>` : ""}<div class="swipe" role="group" aria-label="Kinds of stickers">${mine.length ? chip("stick-set", "Yours", n === "my", { v: "my" }, "plain") : ""}${SHEETS_OF.map(([name], i) => chip("stick-set", name, n === i, { v: i }, "plain")).join("")}</div>
      ${n === "my" ? `<div class="stickers">${mine.map(x.tidy ? gone : one).join("")}</div><div class="btns">${btn("mine-tidy", x.tidy ? "Done" : "Delete some", "quiet")}</div>` : `<div class="stickers${SHEETS_OF[n][0] === "Words" ? " words2" : ""}">${Object.keys(SHEETS_OF[n][1]).map(one).join("")}</div>`}`;
    return `${bar("Sticker library")}<form data-form="emoji" class="quick emo"><label class="sr" for="f-emo">Search the stickers, or type an emoji</label><input id="f-emo" name="emo" data-live="1" value="${esc(x.f.emo)}" placeholder="Search, or type any emoji" autocomplete="off"><button aria-label="Add it">${ic("plus", 22)}</button></form>
      ${body}<p class="sub">Once it’s on the page, drag it where you want. Tap it to change its color or size, or make another.</p>`;
  },
  /** One made to order: describe it, watch it being drawn, change it, put it on the page. */
  make(x) {
    if (!CLOUD.on()) return `${bar("Describe a sticker")}<p class="sub">Sign in and pAIge can draw stickers for you.</p><div class="btns">${btn("settings", "Sign in")}</div>`;
    const d = x.got, on = d && d.a.length, ready = on && !x.busy, tips = ["A sleepy cat on a stack of books", "A banner that says Beach day", "A frame of little wildflowers", "A string of fairy lights"];
    const proof = on || x.busy ? `<div class="proof${x.busy ? " busy" : ""}" data-key="proof" role="img" aria-label="${on ? esc(d.n) : "Being drawn"}">${on ? madeArt(d) : `<span class="face" aria-hidden="true">${face(64)}</span>`}</div><p class="sub mid" role="status" data-key="said">${x.busy ? (on ? "Drawing…" : "Thinking it up…") : `<b>${esc(d.n)}</b>`}</p>` : "";
    const ask = (id, name, label, hint, verb, cls) => `<form data-form="make" class="stack" data-key="${id}"><div class="field"><label for="${id}">${label}</label><textarea id="${id}" name="${name}" rows="2" maxlength="400" data-send="1" enterkeyhint="send" placeholder="${hint}">${esc(x.f[name] || "")}</textarea></div><div class="btns"><button class="btn ${cls}">${verb}</button>${ready && x.last ? btn("make-again", "Try again", "line") : ""}</div></form>`;
    return `${bar(x.into ? "Change this drawing" : "Describe a sticker")}${proof}${x.err ? `<p class="err" role="alert">${esc(x.err)}</p>` : ""}
      ${x.busy ? `<div class="btns mid">${btn("make-stop", "Stop", "line")}</div>` : `${ready && !(x.into && !x.last) ? `<div class="btns mid">${btn("make-use", x.into ? "Use this one" : "Put it on my page", "big")}</div>` : ""}
      ${ready ? ask("f-fix", "fix", "Change something", "Make it blue, add a hat", "Change it", "line") : ask("f-want", "want", "What should it be?", "A corgi with a coffee, in a yellow raincoat", "Draw it", "big")}
      ${ready || x.f.want ? "" : `<div class="chips tips">${tips.map((t) => `<button type="button" class="chip plain" data-act="make-tip" data-q="${t}">${t}</button>`).join("")}</div>`}`}
      <p class="sub">Only what you type here is sent${x.into || ready ? ", with the drawing" : ""}. Your page stays locked.${S.pg.left != null ? ` ${S.pg.left} left today.` : ""}</p>`;
  },
  /** A new entry: a page with the day's questions, or an empty one. */
  newpage(x) {
    const day = x.f.day || today(), mine = entries().find((p) => p.day === day && p.kind !== "free"), word = day === today() ? "today’s" : `${fmtDay(day, { weekday: "long" })}’s`;
    const tile = (v, art, name, more) => `<button type="button" class="ptile" data-act="jr-make" data-v="${v}"><span class="pic" aria-hidden="true">${art}</span><span class="txt"><b>${name}</b><small>${more}</small></span></button>`;
    return `${bar("New Entry")}<form data-form="newpage" class="stack">${field("f-day", "For", `<input id="f-day" name="day" data-live="1" type="date" value="${esc(day)}" max="${today()}">`)}</form>
      ${tile("free", '<i class="pg dotty"><u></u><s></s><em></em></i>', "A free page", "Empty dotted paper. Put words, photos and stickers anywhere.")}
      ${tile("", '<i class="pg asky"><u></u><u></u><u></u><b></b></i>', mine ? `Open ${word} page` : `${word.replace(/^t/, "T")} questions`, mine ? "You’ve already started it." : "Three things, a question, and room to write, with a free page facing it.")}`;
  },
  jpage(x) {
    const v = x.f, all = entries(), me = all.find((p) => p.id === x.id), long = me ? all.filter((p) => p.root === me.root).length * 2 : 2;
    return `<form data-form="jpage" class="stack">${bar("Page settings")}${f("f-title", "Title", x, "title", 'maxlength="80" placeholder="Beach day"')}${field("f-day", "Day", `<input id="f-day" name="day" type="date" value="${esc(v.day)}" max="${today()}" required>`)}
      <div class="field"><p class="lab">Paper on the free page</p><div class="chips papers">${Object.entries(PAPERS).map(([k, n]) => `<button type="button" class="chip plain" data-act="f" data-k="paper" data-v="${k}" aria-pressed="${(v.paper || "") === k}"><i class="pp-${k || "dots"}"></i>${n}</button>`).join("")}</div></div>
      <div class="btns"><button class="btn">Save</button></div></form><hr><div class="btns">${btn("jr-more", "Add two more pages to this day", "line")}</div>${x.sure ? `<div class="err"><p>This deletes ${long > 2 ? `these two pages, on all your devices. The other ${long - 2} pages of this entry stay` : "both sides of this entry, on all your devices"}.</p><div class="btns">${btn("jr-delete", "Delete it")}${btn("leaf-sure", "Keep it", "quiet")}</div></div>` : `<div class="btns">${btn("leaf-sure", long > 2 ? "Delete these two pages" : "Delete this entry", "quiet")}</div>`}`;
  },
  cover(x) {
    const v = x.f, n = x.set || 0, c = { ...coverOf(), t: v.t || "Journal", c: v.c, p: v.p, s: v.s };
    return `<form data-form="cover" class="stack">${bar("Your cover")}<div class="tryon" aria-hidden="true">${coverArt(c)}</div>
      ${f("f-t", "Written on it", x, "t", 'maxlength="24" placeholder="Journal" data-live="1"')}
      <div class="field"><p class="lab">Color</p><div class="swipe" role="group" aria-label="Color">${COVERS.map((k) => `<button type="button" class="ink-dot" data-act="f" data-k="c" data-v="${k}" aria-pressed="${v.c === k}" aria-label="${k}" style="--c:var(--${k})"></button>`).join("")}</div></div>
      <div class="field"><p class="lab">Pattern</p><div class="chips">${Object.entries(PATTERNS).map(([k, name]) => chip("f", name, (v.p || "") === k, { k: "p", v: k }, "plain")).join("")}</div></div>
      <div class="field"><p class="lab">Stickers, up to five</p><div class="swipe" role="group" aria-label="Kinds of stickers">${SHEETS_OF.map(([name], i) => chip("stamp-set", name, n === i, { v: i }, "plain")).join("")}</div>
      <div class="stickers${SHEETS_OF[n][0] === "Words" ? " words2" : ""}">${Object.keys(SHEETS_OF[n][1]).map((k) => `<button type="button" class="${STICKERS[k].w ? "word" : ""}" data-act="cover-stk" data-s="${k}" data-key="c${k}" aria-pressed="${v.s.includes(k)}" aria-label="${esc(stickerName(k))}">${stickerArt(k)}</button>`).join("")}</div></div>
      <p class="sub">The cover shows before your passphrase, so don’t write anything private on it.</p><div class="btns"><button class="btn">Use this cover</button></div></form>`;
  },
  words(x) {
    return `<form data-form="words" class="stack">${bar(x.id ? "Change the words" : "Add some words")}${f("f-t", "Words", x, "t", 'maxlength="60" required placeholder="best day"')}
      <div class="field"><p class="lab">Written in</p><div class="chips">${chip("f", "Brush pen", x.f.f !== "hand", { k: "f", v: "brush" }, "plain")}${chip("f", "Handwriting", x.f.f === "hand", { k: "f", v: "hand" }, "plain")}</div></div>
      <div class="field"><p class="lab">Highlighter</p><div class="chips">${chip("f", "None", !x.f.c, { k: "c", v: "" }, "plain")}${TAPES.map((c) => `<button type="button" class="ink-dot" data-act="f" data-k="c" data-v="${c}" aria-pressed="${x.f.c === c}" aria-label="${c}" style="--c:var(--${c})"></button>`).join("")}</div></div>
      <div class="btns"><button class="btn">${x.id ? "Save" : "Add it"}</button></div></form>`;
  },
  paige() {
    const list = tasks(), t = today(), mine = dayTasks(list, t), left = mine.filter((k) => !isDone(k, t)), nxt = left.find((k) => k.time != null && k.time + durOf(k) > nowMin());
    const say = !mine.length ? "Nothing on today’s page yet." : !left.length ? "Everything on today’s page is done." : `${left.length} left today.${nxt ? ` Next up is <b>${esc(nxt.title)}</b> at ${fmtTime(nxt.time)}.` : ""}`;
    const pg = S.pg, hello = bubble(say, lateToday(list, t, nowMin()).length ? btn("shift", "Catch me up") : "");
    if (!CLOUD.on()) return `${bar("pAIge")}${hello}<p class="sub">Sign in and we can chat. I can plan your day with you, move things around and add to your lists.</p><div class="btns">${btn("settings", "Sign in")}</div>`;
    const offers = (m, i) => {
      if (!m.acts || !m.acts.length) return "";
      const open = m.acts.filter((a) => !a.did).length;
      return `<div class="offers">${m.acts.map((a, k) => { const [text, verb] = describe(a); return `<div class="offer${a.did ? " did" : ""}" data-key="o${i}-${k}"><span>${esc(text)}</span>${a.did ? `<em>${ic("check", 16, 3)}Done</em>` : btn("pg-do", verb, "", { i, k })}</div>`; }).join("")}${open > 1 ? btn("pg-all", `Do all ${open}`, "line", { i }) : ""}</div>`;
    };
    const line = (m, i) => (m.role === "user" ? `<div class="said me" data-key="m${i}"><p>${esc(m.text)}</p></div>` : `<div class="said" data-key="m${i}"><span class="face" aria-hidden="true">${face(30)}</span><div class="talk">${rich(m.text)}${offers(m, i)}</div></div>`);
    const tips = ["Plan my day", "What’s left this week?", "Help me catch up", "What should I do first?"];
    return `${bar("pAIge")}<div class="chat" role="log" aria-live="polite" aria-label="Conversation">
      ${pg.msgs.length ? pg.msgs.map(line).join("") : `${hello}<div class="chips tips">${tips.map((q) => `<button type="button" class="chip plain" data-act="pg-ask" data-q="${q}">${q}</button>`).join("")}</div>`}
      ${pg.busy ? `<div class="said" data-key="busy"><span class="face" aria-hidden="true">${face(30)}</span><div class="talk"><p class="sub">Thinking…</p></div></div>` : ""}
      ${pg.err ? `<p class="err" role="alert" data-key="pgerr">${esc(pg.err)}</p>` : ""}</div>
      <div class="askbar" data-key="askbar"><form class="quick ask" data-form="ask"><label class="sr" for="q-paige">Message pAIge</label><input id="q-paige" name="q" data-draft="paige" value="${esc(S.drafts.paige || "")}" placeholder="Ask about your plans" autocomplete="off" enterkeyhint="send" maxlength="2000"><button aria-label="Send"${pg.busy ? " disabled" : ""}>${ic("send", 22)}</button></form>
      <p class="sub">I see your plans, trackers, lists and ideas. Never your journal.${pg.left != null ? ` ${pg.left} left today.` : ""}${pg.msgs.length && !pg.busy ? ` <button type="button" class="link" data-act="pg-new">Start over</button>` : ""}</p></div>`;
  },
  settings(x) {
    const p = prefs(), s = sun(), hm = (d) => fmtTime(d.getHours() * 60 + d.getMinutes()), n = waiting(), signed = CLOUD.on();
    const note = { off: "Your day theme stays on all night.", sunset: `Turns starry at sunset, about ${hm(s.sunset)} today, and back at sunrise. It changes when you open the app.`, always: "Starry all day. Your day theme is kept for later." }[p.night];
    const state = { ok: stuck().length ? `${stuck().length === 1 ? "One thing is" : `${stuck().length} things are`} too big to sync. The rest is synced.` : n ? `${n} waiting to sync.` : "Everything is synced.", busy: "Syncing…", wait: `Can’t reach the server right now. ${n ? `${n} ${n === 1 ? "change is" : "changes are"} waiting, safe on this phone.` : ""}`, off: "", lost: "" }[sync.state];
    const acct = signed ? `<p>Signed in as <b>${esc(CLOUD.s.email)}</b></p><p class="sub">${state}</p><div class="btns">${btn("sync", "Sync now", "line")}${btn("signout", "Sign out", "quiet")}</div>`
      : x.code ? `<form data-form="code" class="stack"><p>Enter the code sent to <b>${esc(x.email)}</b>.</p>${field("f-code", "Code", '<input id="f-code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required>')}<div class="btns"><button class="btn"${x.busy ? " disabled" : ""}>Sign in</button>${btn("other-email", "Use another email", "quiet")}</div></form>`
      : `<form data-form="email" class="stack"><p>Sign in to keep a private copy online and use Almanac on more than one device. There’s no password. You get a code by email.</p>${field("f-email", "Email", `<input id="f-email" name="email" type="email" autocomplete="email" value="${esc(x.email || (CLOUD.s && CLOUD.s.email) || "")}" required>`)}<div class="btns"><button class="btn"${x.busy ? " disabled" : ""}>Send me a code</button></div></form>`;
    const r = remindOf(p), half = (a, b) => Array.from({ length: (b - a) / 30 + 1 }, (_, i) => [a + i * 30, fmtTime(a + i * 30)]);
    const pick = (k, label, opts, v) => field("r-" + k, label, `<select id="r-${k}" data-remind="${k}">${opts.map(([val, name]) => `<option value="${val}"${String(v) === String(val) ? " selected" : ""}>${name}</option>`).join("")}</select>`);
    const remind = !signed ? '<p class="sub">Sign in first, then you can turn on reminders.</p>'
      : !PUSH.can() ? `<p class="sub">${PUSH.ios() && !PUSH.standalone() ? "To get reminders on an iPhone, add Almanac to your Home Screen and open it from there." : "This browser can’t show reminders."}</p>`
      : `${x.rerr ? `<p class="err" role="alert">${esc(x.rerr)}</p>` : ""}<p class="sub">${PUSH.here() ? "On for this phone." : r.on ? "On for your account, but not on this phone yet." : "A nudge before timed to-dos, your plan each morning, and a reminder to color in your trackers."}</p>
        <div class="btns">${PUSH.here() ? btn("remind-test", "Send a test", "line") + btn("remind-off", "Turn off on this phone", "quiet") : `<button type="button" class="btn" data-act="remind-on"${x.rbusy ? " disabled" : ""}>${x.rbusy ? "Turning on…" : "Turn on reminders"}</button>`}</div>
        ${r.on ? `<div class="two">${pick("lead", "Before a timed to-do", LEADS, r.lead)}${pick("morning", "Morning plan", [["", "Off"], ...half(300, 660)], r.morning ?? "")}</div><div class="two">${pick("evening", "Color-in nudge", [["", "Off"], ...half(1080, 1410)], r.evening ?? "")}${pick("bills", "Bill due tomorrow", [["1", "On"], ["", "Off"]], r.bills ? "1" : "")}</div>` : ""}`;
    const jr = locks().length ? `<hr><h3>Journal</h3>${x.pass ? `<form data-form="repass" class="stack">${x.perr ? `<p class="err" role="alert">${esc(x.perr)}</p>` : ""}${field("o1", "Passphrase now, or your recovery code", '<input id="o1" name="o1" type="password" autocomplete="current-password" required>')}${field("n1", "New passphrase", '<input id="n1" name="n1" type="password" autocomplete="new-password" minlength="8" required>')}<div class="btns"><button class="btn"${x.busy ? " disabled" : ""}>Change it</button>${btn("repass", "Cancel", "quiet")}</div></form>` : `<p class="sub">${isOpen() ? (ui.stay ? "Open, and it stays open on this phone." : "Open. It locks when you’ve been away a couple of minutes.") : "Locked."}</p><div class="btns">${isOpen() ? btn("jr-lock", "Lock it now", "line") : ""}${btn("repass", "Change passphrase", "quiet")}</div>`}` : "";
    return `${bar("Settings", true)}<h3>Day theme</h3><div class="swatches">${Object.entries(THEMES).map(([k, t]) => `<button type="button" class="swatch" data-act="theme" data-v="${k}" aria-pressed="${p.theme === k}"><span style="background:${t[1]}"><i style="background:${t[2]}"></i></span>${t[0]}</button>`).join("")}</div>
      <h3>Night mode</h3>${seg("night", [["off", "Off"], ["sunset", "At sunset"], ["always", "Always"]], p.night)}<p class="sub">${note}</p>
      ${p.night === "sunset" ? `<div class="btns">${ui.loc ? btn("unloc", "Forget my location", "quiet") : btn("loc", "Use my location", "line")}</div><p class="sub">${ui.loc ? "Your rough location stays on this phone." : "The time is a guess from your time zone. Your location makes it exact, and it stays on this phone."}</p>` : ""}
      <hr><h3>Reminders</h3>${remind}
      ${signed ? `${inviteSettings()}<hr><h3>Tally</h3>${x.terr || TALLY.err ? `<p class="err" role="alert">${esc(x.terr || TALLY.err)}</p>` : ""}${linked() && !x.tbusy ? `<p class="sub">Linked. Your bills and card payments show on their due dates.</p><div class="btns">${btn("tally-now", "Check now", "line")}${btn("tally-off", "Unlink", "quiet")}</div>` : `<p class="sub">Show when your bills and card payments are due. In Tally, open Settings, find Almanac, and tap Link Almanac. Then put the code here.</p><form data-form="tally" class="stack">${field("tcode", "Code from Tally", '<input id="tcode" name="tcode" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40" required>')}<div class="btns"><button class="btn"${x.tbusy ? " disabled" : ""}>${x.tbusy ? "Linking…" : "Link it"}</button></div></form>`}
      <hr><h3>Spotter</h3>${x.serr || SPOT.err ? `<p class="err" role="alert">${esc(x.serr || SPOT.err)}</p>` : ""}${spotOn() && !x.sbusy ? `<p class="sub">Linked. Your workouts and Oura sleep color in Gym and Sleep. A day you log by hand is kept. pAIge sees your workouts, not your sleep.</p><div class="btns">${btn("spot-now", "Check now", "line")}${btn("spot-off", "Unlink", "quiet")}</div>` : `<p class="sub">Bring in your workouts and Oura sleep. In Spotter, open Settings, Almanac, and tap Link Almanac. Then put the code here.</p><form data-form="spotter" class="stack">${field("scode", "Code from Spotter", '<input id="scode" name="scode" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40" required>')}<div class="btns"><button class="btn"${x.sbusy ? " disabled" : ""}>${x.sbusy ? "Linking…" : "Link it"}</button></div></form>`}
      <hr><h3>Sleep from your watch</h3><p class="sub">Your Garmin can fill in the Sleep page for you.</p><div class="btns">${btn("watch", "Set it up or check on it", "line")}</div>` : ""}
      <hr><h3>Account</h3>${x.err ? `<p class="err" role="alert">${esc(x.err)}</p>` : ""}${acct}${jr}<hr><p class="sub">Almanac ${__VERSION__}</p>`;
  },
};
const BOOKS = '<svg class="dr on" viewBox="0 0 48 48"><path class="m" style="--c:var(--pink)" d="M8 8h9v34H8z"/><path class="m" style="--c:var(--sky)" d="M17 13h8v29h-8z"/><path class="m" style="--c:var(--butter)" d="M27 14l8-3 9 28-8 3z"/><path class="l" d="M3 43h42"/></svg>';
const NOTE = '<svg class="dr on" viewBox="0 0 48 48" style="--c:var(--butter)"><path class="m" d="M7 8h34v24l-9 9H7z"/><path class="wing" d="M41 32h-9v9z"/><path class="l f" d="M14 17h19M14 24h13"/></svg>';
const CAR = '<svg class="dr on" viewBox="0 0 48 48" style="--c:var(--sky)"><path class="m" d="M4 32v-6c0-3 2-4 5-4.500l5-8C15 12 17 11 19 11h10c2 0 4 1 5 3l4 7.500c4 .5 6 2 6 5V32z"/><path class="wing" d="M17 21l3-6h7l4 6z"/><circle class="mid" cx="14" cy="33" r="5"/><circle class="mid" cx="34" cy="33" r="5"/></svg>';
const HOUSE = '<svg class="dr on" viewBox="0 0 48 48" style="--c:var(--coral)"><path class="wing" d="M10 22v20h28V22"/><path class="m" d="M4 24L24 7l20 17-4 3L24 14 8 27z"/><path class="m" d="M20 42V31h8v11z"/></svg>';
const BILL = '<svg class="dr on" viewBox="0 0 48 48" style="--c:var(--sand)"><path class="m" d="M10 5l4 3 4-3 4 3 4-3 4 3 4-3 4 3v35l-4-3-4 3-4-3-4 3-4-3-4 3-4-3z"/><path class="l f" d="M17 17h14M17 24h14M17 31h8"/></svg>';
export { ago };
