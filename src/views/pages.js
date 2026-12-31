import { ago, dayName, fmtDay, monthDays, monthOf, today, addDays, shiftMonth } from "../dates.js";
import { dayTasks, isDone, nextDue, perMonth } from "../plan.js";
import { all, get, logsOf, noteOf } from "../store.js";
import { BANDS, MOODS, bucket, cat, hash, jar, puff, square, wheel } from "../draw.js";
import { COLORS, asks, average, didWords, isSet, mark, say, sum } from "../trackers.js";
import { isStamp } from "../stamps.js";
import { ic } from "../icons.js";
import { lay } from "../layout.js";
import { S, btn, chip, empty, esc, money, quick, round, title, tools } from "../ui.js";
import { leaves, songCard, tasks, todo } from "./parts.js";
import { isSong, songOf, songsIn } from "../song.js";

/* ---------- the index: every page she keeps ---------- */
export const entriesOf = (id) => all("entry").filter((e) => e.leaf === id);
export const jobsOf = (id) => all("job").filter((j) => j.leaf === id);
export const didsOf = (id) => all("did").filter((d) => d.leaf === id).sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : (b.made || 0) - (a.made || 0)));
export const milesNow = (dids) => { const x = dids.filter((d) => d.miles != null); return x.length ? x.reduce((a, d) => (d.miles > a.miles ? d : a)) : null; };
export const savedIn = (id) => all("coin").filter((c) => c.jar === id).reduce((a, c) => a + c.amount, 0);
const num = (n) => Number(n).toLocaleString("en-US");

function peek(L) {
  const t = today();
  if (L.what === "tracker") {
    const logs = logsOf(L.id), days = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6));
    if (L.type === "note") { const last = days.filter((d) => isSet(logs[d])).pop(); return `<p class="sub clip">${last ? esc(logs[last]) : "Nothing written down this week."}</p>`; }
    return `<div class="strip" aria-hidden="true">${days.map((d, i) => mark({ ...L, strung: false }, logs[d], d, i)).join("")}</div>`;
  }
  if (L.what === "list") {
    const e = entriesOf(L.id), n = (s) => e.filter((x) => (x.status || 0) === s).length;
    return `<p class="sub">${e.length ? [0, 1, 2].filter(n).map((s) => `${n(s)} ${L.words[s].toLowerCase()}`).join(", ") : `No ${esc(L.name.toLowerCase())} yet.`}</p>`;
  }
  if (L.what === "last") {
    const dids = didsOf(L.id), now = milesNow(dids), jobs = jobsOf(L.id).map((j) => ({ j, last: dids.find((d) => d.job === j.id) }));
    const due = jobs.filter(({ j, last }) => (nextDue(j, last, now && now.miles, t) || {}).due), done = jobs.filter((x) => x.last).sort((a, b) => (a.last.day < b.last.day ? 1 : -1))[0];
    return `<p class="sub">${due.length ? `<mark>${esc(due[0].j.name)} is due</mark>` : done ? `${esc(done.j.name)}, ${ago(done.last.day)}` : "Nothing logged yet."}</p>`;
  }
  if (L.what === "bills") {
    const list = tasks().filter((x) => x.cat === "bill"), left = Array.from({ length: 14 }, (_, i) => addDays(t, i)).flatMap((d) => dayTasks(list, d).filter((x) => !isDone(x, d)).map((x) => ({ x, d })));
    return `<p class="sub">${left.length ? `${esc(left[0].x.title)} is due ${dayName(left[0].d).replace(/^T/, "t")}` : list.length ? "Nothing due in the next two weeks." : "No bills yet."}</p>`;
  }
  const jars = all("jar"); return jars.length ? `<div class="strip jars" aria-hidden="true">${jars.slice(0, 4).map((j) => tintJar(j, savedIn(j.id) / j.goal)).join("")}</div>` : `<p class="sub">No jars yet.</p>`;
}
const tintJar = (j, level) => jar(level).replace("<svg ", `<svg style="--c:var(--${COLORS[hash(j.id) % COLORS.length]})" `);
const cardOf = (L) => `<button type="button" class="card" data-key="c${esc(L.id)}" data-act="leaf" data-id="${esc(L.id)}"><h2>${esc(L.name)}</h2>${peek(L)}</button>`;

function index() {
  const list = leaves(), ideas = all("idea"), groups = [["", ["tracker"]], ["", ["list"]], ["", ["last", "bills", "jars"]]].map(([, w]) => list.filter((L) => w.includes(L.what)));
  const mind = `<button type="button" class="card" data-key="cideas" data-act="leaf" data-id="ideas"><h2>On my mind</h2><p class="sub">${ideas.length ? `${ideas.length} ${ideas.length === 1 ? "thing" : "things"} to come back to` : "Ideas land here."}</p></button>`;
  const cards = (a) => (a.length ? `<div class="cards">${a.join("")}</div>` : "");
  return {
    head: `<header class="top">${title("Pages")}${tools()}</header>${quick("idea", "What’s on your mind?", "Add an idea")}${btn("gallery", `${ic("plus", 18, 3)} Add or remove pages`, "line wide")}`,
    left: groups[0].length ? cards(groups[0].map(cardOf)) : `<div class="cards">${mind}</div>${list.length ? "" : empty("Pick the pages you want in your book. You can swap them whenever you like.")}`,
    right: cards(groups[1].map(cardOf)) + cards([...groups[2].map(cardOf), ...(groups[0].length ? [mind] : [])]),
  };
}

/* ---------- a page's top row ---------- */
const head = (name, sub, right, more = "") => `<header class="top"><div class="row back">${round("back", "prev", "Back to Pages")}${title(esc(name), sub)}</div><div class="row tools">${right}</div></header>${more}`;
const cog = (L) => round("leaf-set", "cog", "Page settings", { id: L.id });

/* ---------- trackers ---------- */
/** One day's controls. Used on a tracker's own page and in the sheet that opens from Today. */
export function dayPanel(L, day) {
  const v = logsOf(L.id)[day], id = L.id, set = (label, val, on, inner) => `<button type="button" class="pickv" data-act="log" data-id="${esc(id)}" data-day="${day}" data-v="${val}" aria-pressed="${on}">${inner}<span>${label}</span></button>`;
  if (L.type === "mood") return `<div class="moods">${Object.entries(MOODS).map(([k, [n]]) => set(n, k, v === k, cat(k, L.who))).join("")}</div>`;
  if (asks(L)) { const note = noteOf(id, day); return `${v && note ? `<p class="didnote">${esc(note)}</p>` : ""}${btn("fill", !v ? "Did it" : note ? "Change the note" : "Add a note", v ? "line wide" : "big", { id, day })}`; }
  if (L.type === "yes") return `<button type="button" class="btn big" data-act="log-yes" data-id="${esc(id)}" data-day="${day}" role="checkbox" aria-checked="${!!v}">${v ? "Done. Tap to undo" : "Did it"}</button>`;
  if (L.type === "scale") return `<div class="moods five">${[1, 2, 3, 4, 5].map((n) => (isStamp(L.icon) ? set(["1, low", "2", "3, okay", "4", "5, high"][n - 1], n, v === n, mark({ ...L, strung: false }, n, day)) : set(["Low", "", "Okay", "", "High"][n - 1] || "&nbsp;", n, v === n, square(n)))).join("")}</div>`;
  if (isSong(L)) {
    if (S.songBusy === day) return '<p class="sub" role="status">Looking it up on Spotify…</p>';
    if (songOf(v).id) return `${songCard(v, day, dayName(day))}<div class="btns">${btn("log", "Pick a different one", "quiet", { id, day, v: "" })}</div>`;
    return `<textarea class="words" id="w-${esc(id)}-${day}" data-note="${esc(id)}" data-day="${day}" aria-label="${esc(L.name)}, ${dayName(day)}" maxlength="600" placeholder="Paste a Spotify link, or type a song">${esc(v || "")}</textarea>${v ? `<div class="btns"><a class="btn line" href="https://open.spotify.com/search/${encodeURIComponent(v)}" target="_blank" rel="noopener">Find it on Spotify</a></div>` : ""}<p class="sub">In Spotify, tap Share on a song, then Copy link, and paste it here.</p>`;
  }
  if (L.type === "note") return `<textarea class="words" id="w-${esc(id)}-${day}" data-note="${esc(id)}" data-day="${day}" aria-label="${esc(L.name)}, ${dayName(day)}" maxlength="2000" placeholder="Write it down">${esc(v || "")}</textarea>`;
  return `<div class="step">${round("bump", "minus", "Less", { id, day, n: -(L.step || 1) })}<p><b>${isSet(v) ? esc(say(L, v)) : "–"}</b>${L.goal ? `<span class="sub">${L.type === "sleep" ? "" : `of ${L.goal}`}</span>` : ""}</p>${round("bump", "plus", "More", { id, day, n: L.step || 1 })}</div>${isSet(v) ? btn("log", "Clear", "quiet", { id, day, v: "" }) : ""}`;
}

function trackerPage(L) {
  const m = S.pmonth, days = monthDays(m), t = today(), logs = logsOf(L.id), day = S.pick, n = lay === "two" ? 6 : 7;
  const cell = (d, i) => `<button type="button" class="cl${d === day ? " pick" : ""}${d === t ? " today" : ""}" data-key="d${d}" data-act="pick-day" data-day="${d}" aria-pressed="${d === day}" aria-label="${fmtDay(d, { month: "long", day: "numeric" })}${isSet(logs[d]) ? ": " + esc(say(L, logs[d])) : ", blank"}"${d > t ? " disabled" : ""}>${mark(L, logs[d], d, i)}<span>${i + 1}</span></button>`;
  const avg = L.type === "sleep" ? average(logs, days.filter((d) => d <= t)) : null;
  const picked = isStamp(L.icon), wheeled = L.type === "sleep" && !(picked && L.grid);
  const art = wheeled ? wheel(days, (d) => (isSet(logs[d]) ? logs[d] : null), day, avg ? [avg, "hours on average"] : ["", "Tap a day"])
    : L.type === "note" ? notes(L, logs, days, t)
    : `<div class="grid ${L.type}${picked ? (L.strung ? " vine" : " drawn") : L.look ? " " + L.look : ""}" style="--n:${n}">${days.map(cell).join("")}</div>`;
  const key = L.type === "sleep" ? `<ul class="key">${BANDS.map(([, name, c]) => `<li><i style="--c:var(--${c})"></i>${name} hours</li>`).join("")}</ul>` : "";
  return {
    head: head(L.name, "", cog(L), `<div class="between monthbar">${round("pmonth", "prev", "Previous month", { n: -1 })}<p class="mname">${fmtDay(m, { month: "long", year: "numeric" })}</p>${m < monthOf(t) ? round("pmonth", "next", "Next month", { n: 1 }) : '<span class="round ghost"></span>'}</div>`),
    left: `<section class="art art-${L.type}">${art}${key}</section><div class="btns mid">${btn("leaf-art", `${ic("brush", 18)} Change the drawings`, "line", { id: L.id })}</div>`,
    right: `<section class="box"><div class="between">${round("pick-move", "prev", "Day before", { n: -1 })}<h2>${dayName(day)}</h2>${day < t ? round("pick-move", "next", "Day after", { n: 1 }) : '<span class="round ghost"></span>'}</div>${dayPanel(L, day)}</section>${L.type === "sleep" ? "" : `<p class="sub">${esc(sum(L, logs, days, t))}</p>`}${asks(L) ? whatTheyDid(L, logs, days, t) : ""}`,
  };
}
/** The notes that go with a month's colored-in days, newest first. */
function whatTheyDid(L, logs, days, t) {
  const got = days.filter((d) => d <= t && isSet(logs[d]) && noteOf(L.id, d)).reverse();
  return got.length ? `<section class="group"><h2>${didWords(L)}</h2><ul class="diary">${got.map((d) => `<li data-key="n${d}"><button type="button" data-act="pick-day" data-day="${d}"><b>${dayName(d)}</b><span>${esc(noteOf(L.id, d))}</span></button></li>`).join("")}</ul></section>` : "";
}
function notes(L, logs, days, t) {
  const got = days.filter((d) => d <= t && isSet(logs[d])).reverse();
  if (isSong(L) && got.length) return `${songsIn(logs, days).can.length ? `<div class="btns">${btn("mix", `${ic("music", 18)} Make a playlist`, "", { from: days[0], to: days[days.length - 1] })}<p class="sub">Tap a cover to play it in Spotify.</p></div>` : ""}<ul class="songs">${got.map((d) => `<li data-key="n${d}">${songOf(logs[d]).id ? songCard(logs[d], d, `${dayName(d)}, on Spotify`, true) : `<button type="button" class="plain-song" data-act="pick-day" data-day="${d}"><b>${esc(logs[d])}</b><small>${dayName(d)}</small></button>`}</li>`).join("")}</ul>`;
  return got.length ? `<ul class="diary">${got.map((d) => `<li data-key="n${d}"><button type="button" data-act="pick-day" data-day="${d}">${isStamp(L.icon) ? `<i class="who" aria-hidden="true">${mark({ ...L, strung: false }, logs[d], d)}</i>` : ""}<b>${dayName(d)}</b><span>${esc(say(L, logs[d]))}</span></button></li>`).join("")}</ul>` : empty("Nothing written down this month.");
}

/* ---------- lists: popcorn, a bookshelf, sticky notes ---------- */
function listPage(L) {
  const every = entriesOf(L.id), show = S.show === "all" ? every : every.filter((e) => String(e.status || 0) === S.show), one = L.one || "thing";
  const label = (e) => `${esc(e.title)}, ${L.words[e.status || 0].toLowerCase()}${e.hearts ? `, ${e.hearts} hearts` : ""}`, hearts = (e) => (e.hearts ? `<span class="hearts" aria-hidden="true">${ic("heart", 12, 2.4).repeat(e.hearts)}</span>` : "");
  const open = (e, cls, inner, style = "") => `<button type="button" class="${cls} s${e.status || 0}" data-key="e${esc(e.id)}" data-act="entry" data-id="${esc(e.id)}" aria-label="${label(e)}"${style ? ` style="${style}"` : ""}>${inner}</button>`;
  const color = (e) => `--c:var(--${COLORS[hash(e.id) % COLORS.length]})`;
  const draw = {
    popcorn: (a) => `<div class="popcorn">${a.map((e) => open(e, "pf", `${puff(e.id, (e.status || 0) > 0, e.status === 1 ? "half" : "")}<span>${esc(e.title)}</span>${hearts(e)}`)).join("")}</div>`,
    shelf: (a) => `<div class="shelf">${a.map((e) => { const h = hash(e.id); return open(e, "spine", `<span class="cover" style="width:${46 + (h % 4) * 4}px;height:${126 + (h >> 3) % 5 * 8}px"><span>${esc(e.title)}</span></span>`, color(e)); }).join("")}</div>`,
    notes: (a) => `<div class="stickies">${a.map((e) => open(e, "sticky", `<span>${esc(e.title)}</span>${e.at && e.status === 1 ? `<small>${esc(e.at)}</small>` : ""}${hearts(e)}`, `${color(e)};--r:${(hash(e.id) % 5 - 2) * 0.7}deg`)).join("")}</div>`,
  }[L.style || "notes"];
  const half = lay === "one" ? show.length : Math.ceil(show.length / 2), done = every.filter((e) => e.status === 2).length;
  const foot = L.style === "popcorn" && every.length ? `<div class="tub">${bucket()}<p>${done} ${L.words[2].toLowerCase()}</p></div>` : "";
  return {
    head: head(L.name, "", cog(L), `${quick("entry", `Add a ${one}`.replace("Add a anime", "Add an anime"), `Add a ${one}`)}<div class="chips">${chip("show", `All ${every.length || ""}`, S.show === "all", { v: "all" }, "plain")}${L.words.map((w, i) => chip("show", w, S.show === String(i), { v: i }, "plain")).join("")}</div>`),
    left: show.length ? draw(show.slice(0, half)) + (lay === "one" ? foot : "") : empty(every.length ? "Nothing here yet." : `Add the first one above. It starts as an outline and colors in when you’re done with it.`),
    right: show.length > half ? draw(show.slice(half)) + foot : lay === "one" ? "" : foot,
  };
}

/* ---------- When did I last... ---------- */
function lastPage(L) {
  const dids = didsOf(L.id), now = milesNow(dids), t = today(), jobs = jobsOf(L.id);
  const row = (j) => {
    const last = dids.find((d) => d.job === j.id), due = nextDue(j, last, now && now.miles, t);
    const next = due ? [due.by && dayName(due.by), due.at != null && `${num(due.at)} miles`].filter(Boolean).join(" or ") : "";
    return `<li class="job" data-key="j${esc(j.id)}"><button type="button" class="open" data-act="job" data-id="${esc(j.id)}"><span class="lbl">${esc(j.name)}</span><span class="txt"><b>${last ? ago(last.day).replace(/^./, (c) => c.toUpperCase()) : "Not yet"}</b><small>${last ? `${fmtDay(last.day, { month: "short", day: "numeric", year: last.day.slice(0, 4) === t.slice(0, 4) ? undefined : "numeric" })}${last.miles != null ? ` at ${num(last.miles)} miles` : ""}` : "Tap Did it when you do"}</small>${next ? `<small class="${due.due ? "due" : ""}">${due.due ? "Due now" : `Next by ${next}`}</small>` : ""}</span></button>${btn("did", "Did it", "", { id: j.id })}</li>`;
  };
  return {
    head: head(L.name, "When did I last…", cog(L), L.miles ? `<div class="between miles"><p><b>${now ? `${num(now.miles)} miles` : "No mileage yet"}</b>${now ? `<span class="sub"> ${ago(now.day)}</span>` : ""}</p>${btn("miles", now ? "Update" : "Add mileage", "line", { id: L.id })}</div>` : ""),
    left: `<ul class="jobs">${jobs.map(row).join("")}</ul>${btn("job-new", `${ic("plus", 18, 3)} Add something to keep up with`, "line", { id: L.id })}`,
    right: dids.length ? `<section class="group"><h2>History</h2><ul class="hist">${dids.slice(0, 20).map((d) => `<li data-key="h${esc(d.id)}"><button type="button" data-act="did-edit" data-id="${esc(d.id)}"><span>${dayName(d.day)}</span><b>${d.job ? esc((get(d.job) || { name: "Something" }).name) : "Mileage"}</b><span class="sub">${d.miles != null ? num(d.miles) : ""}</span></button></li>`).join("")}</ul></section>` : "",
  };
}

/* ---------- bills, savings jars, ideas ---------- */
function billsPage() {
  const list = tasks().filter((x) => x.cat === "bill"), m = S.pmonth, t = today();
  const inMonth = (mo) => monthDays(mo).flatMap((d) => dayTasks(list, d).map((x) => ({ x, d })));
  const block = (mo) => { const a = inMonth(mo); return `<section class="group" data-key="b${mo}"><h2>${fmtDay(mo, { month: "long" })}</h2>${a.length ? `<div class="todos">${a.map(({ x, d }) => todo(x, d, { when: fmtDay(d, { month: "short", day: "numeric" }), color: d < t && !isDone(x, d) && !x.tally ? "red" : "" })).join("")}</div>` : empty("Nothing due.")}</section>`; };
  return {
    head: head("Bills", "Due dates only. The rest stays in Tally.", "", `<div class="between monthbar">${round("pmonth", "prev", "Previous month", { n: -1 })}<p class="mname">${fmtDay(m, { month: "long", year: "numeric" })}</p>${round("pmonth", "next", "Next month", { n: 1 })}</div>${btn("bill-new", `${ic("plus", 18, 3)} Add a bill`, "line")}`),
    left: block(m), right: block(shiftMonth(m, 1)),
  };
}
function jarsPage() {
  const jars = all("jar"), t = today();
  const card = (j) => {
    const got = savedIn(j.id), pm = perMonth(j.goal, got, j.by, t), full = got >= j.goal;
    return `<li class="jarcard" data-key="J${esc(j.id)}"><button type="button" class="open" data-act="jar" data-id="${esc(j.id)}"><span class="art">${tintJar(j, got / j.goal)}</span><span class="txt"><b>${esc(j.name)}</b><small>${money(got)} of ${money(j.goal)}${j.by ? `, by ${fmtDay(j.by, { month: "long", year: "numeric" })}` : ""}</small>${full ? "<small>You made it.</small>" : pm ? `<small>About ${money(Math.ceil(pm))} a month gets you there.</small>` : ""}</span></button>${btn("coin", "Add money", "", { id: j.id })}</li>`;
  };
  return {
    head: head("Savings jars", "", "", btn("jar-new", `${ic("plus", 18, 3)} Start a jar`, "line")),
    left: jars.length ? `<ul class="jarlist">${jars.filter((_, i) => lay === "one" || i % 2 === 0).map(card).join("")}</ul>` : empty("Name something you’re saving for, and watch the jar fill up."),
    right: lay === "one" || jars.length < 2 ? "" : `<ul class="jarlist">${jars.filter((_, i) => i % 2).map(card).join("")}</ul>`,
  };
}
function ideasPage() {
  const list = [...all("idea")].reverse(), half = lay === "one" ? list.length : Math.ceil(list.length / 2);
  const cloud = (x) => `<button type="button" class="thought" data-key="i${esc(x.id)}" data-act="edit-idea" data-id="${esc(x.id)}">${puff(x.id, false)}<span>${esc(x.title)}</span></button>`;
  return {
    head: head("On my mind", "", "", quick("idea", "What’s on your mind?", "Add an idea")),
    left: list.length ? `<div class="mind">${list.slice(0, half).map(cloud).join("")}</div>` : empty("Catch it before it’s gone. You can give it a day later."),
    right: list.length > half ? `<div class="mind">${list.slice(half).map(cloud).join("")}</div>` : "",
  };
}

export function pagesView() {
  if (!S.leaf) return index();
  if (S.leaf === "ideas") return ideasPage();
  const L = get(S.leaf); if (!L || L.away) { S.leaf = null; return index(); }
  return { tracker: trackerPage, list: listPage, last: lastPage, bills: billsPage, jars: jarsPage }[L.what](L);
}
