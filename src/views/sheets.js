// The cards that slide up: editing a to-do, adding pages, settings.
import { ago, dayName, fmtDay, fmtDur, fmtTime, hhmm, midSentence, nowMin, today } from "../dates.js";
import { CATS, REPEATS, dayTasks, durOf, isDone, lateToday } from "../plan.js";
import { all, get, prefs, ui } from "../store.js";
import { COLORS, KINDS, PRESETS, mark } from "../trackers.js";
import { cat, cup, doodle, jar, leaf, moonMark, puff, scrap, square } from "../draw.js";
import { ic } from "../icons.js";
import { THEMES, sun } from "../theme.js";
import { CLOUD } from "../cloud.js";
import { sync, waiting } from "../sync.js";
import { S, bubble, btn, chip, esc, field, money, round, seg } from "../ui.js";
import { tasks } from "./parts.js";
import { dayPanel, savedIn } from "./pages.js";
import { isOpen, locks } from "./journal.js";

const bar = (name, done) => `<div class="between bar"><h2>${name}</h2>${done ? btn("close", "Done") : round("close", "x", "Close")}</div>`;
const f = (id, label, x, k, more = "") => field(id, label, `<input id="${id}" name="${k}" value="${esc(x.f[k] ?? "")}" autocomplete="off" ${more}>`);
const DURS = [5, 15, 30, 45, 60, 90, 120, 240];
const swatch = (x) => `<div class="field"><p class="lab">Color</p><div class="chips">${COLORS.map((c) => `<button type="button" class="ink-dot" data-act="f" data-k="color" data-v="${c}" aria-pressed="${x.f.color === c}" aria-label="${c}" style="--c:var(--${c})"></button>`).join("")}</div></div>`;

export const SHEETS = {
  task(x) {
    const v = x.f, isNew = !x.id, rep = !isNew && x.wasRepeat, bill = v.cat === "bill", durs = v.dur && !DURS.includes(v.dur) ? [...DURS, v.dur].sort((a, b) => a - b) : DURS;
    return `<form data-form="task" class="stack">${bar(isNew ? (bill ? "New bill" : "New to-do") : bill ? "Bill" : "To-do")}
      ${f("f-title", "What", x, "title", 'maxlength="300" required')}
      <div class="chips" role="group" aria-label="Kind">${Object.entries(CATS).map(([k, c]) => `<button type="button" class="chip" data-act="f" data-k="cat" data-v="${k}" aria-pressed="${v.cat === k}" style="--c:var(--${c.c})">${ic(c.icon, 17)}${c.name}</button>`).join("")}</div>
      <div class="two">${field("f-date", v.repeat ? "Starts" : bill ? "Due" : "Day", `<input id="f-date" name="date" type="date" value="${esc(v.date)}" required>`)}
      ${bill ? field("f-amt", "Amount (optional)", `<input id="f-amt" name="amount" data-as="num" inputmode="decimal" value="${esc(v.amount ?? "")}" autocomplete="off">`) : field("f-time", "Time (optional)", `<input id="f-time" name="time" data-as="time" type="time" value="${hhmm(v.time)}">`)}</div>
      ${bill ? "" : `<div class="field"><p class="lab">How long</p><div class="chips" role="group" aria-label="How long">${durs.map((n) => chip("f", fmtDur(n), v.dur === n, { k: "dur", v: n }, "plain")).join("")}</div></div>`}
      ${field("f-rep", "Repeats", `<select id="f-rep" name="repeat" data-live="1">${Object.entries(REPEATS).map(([k, n]) => `<option value="${k}"${(v.repeat || "") === k ? " selected" : ""}>${n}</option>`).join("")}</select>`)}
      ${field("f-notes", "Notes", `<textarea id="f-notes" name="notes" maxlength="5000">${esc(v.notes)}</textarea>`)}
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
  gallery(x) {
    const on = (id) => { const l = get(id); return !!l && !l.away; }, m = +today().slice(5, 7) - 1;
    const art = (p) => (p.what === "list" ? (p.style === "popcorn" ? `<svg class="dr on" viewBox="0 0 102 70" style="--c:var(--butter)"><path class="m" d="M14 58C3 58 1 45 9 39C2 28 11 17 22 20C25 7 43 3 51 12C61 2 80 6 82 19C94 17 101 29 94 39C102 48 95 60 84 57C78 68 61 69 54 61C46 70 28 69 24 58z"/></svg>` : p.style === "shelf" ? BOOKS : NOTE) : p.what === "last" ? (p.miles ? CAR : HOUSE) : p.what === "bills" ? BILL : p.what === "jars" ? jar(0.6).replace("<svg ", '<svg style="--c:var(--mint)" ') : { mood: cat("happy"), sleep: moonMark(8), count: cup(0.7).replace("<svg ", `<svg style="--c:var(--${p.color || "sky"})" `), scale: square(4), note: scrap(true).replace("<svg ", '<svg style="--c:var(--lilac)" '), yes: p.look === "vine" ? leaf(true, 0).replace("<svg ", `<svg style="--c:var(--${p.color})" `) : doodle(m) }[p.type]);
    const row = (p) => `<li data-key="g${p.id}"><span class="art" aria-hidden="true">${art(p)}</span><span class="txt"><b>${esc(p.name)}</b><small>${esc(p.blurb)}</small></span>${on(p.id) ? btn("leaf-away", "Remove", "line", { id: p.id }) : btn("leaf-add", "Add", "", { id: p.id })}</li>`;
    const known = new Set(PRESETS.flatMap((g) => g[2].map((p) => p.id))), own = all("leaf").filter((l) => !known.has(l.id));
    return `${bar("Pages", true)}<p class="sub">Swap these whenever you like. Removing a page keeps everything in it, so it’s all there if you add it back.</p>
      ${own.length ? `<section class="group"><h3>Yours</h3><ul class="gal">${own.map((l) => `<li data-key="g${esc(l.id)}"><span class="art" aria-hidden="true">${l.what === "tracker" ? mark(l, l.type === "yes" ? true : l.type === "count" ? (l.goal || 1) * 0.6 : l.type === "note" ? "x" : 4, today()) : NOTE}</span><span class="txt"><b>${esc(l.name)}</b><small>${l.what === "tracker" ? KINDS[l.type] : "Your own list"}</small></span>${l.away ? btn("leaf-back", "Add", "", { id: l.id }) : btn("leaf-away", "Remove", "line", { id: l.id })}</li>`).join("")}</ul></section>` : ""}
      ${PRESETS.map(([name, note, list]) => `<section class="group"><h3>${name}</h3><p class="sub">${note}</p><ul class="gal">${list.map(row).join("")}</ul></section>`).join("")}
      <section class="group"><h3>Make your own</h3><form data-form="own" class="stack">${f("f-name", "Name", x, "name", 'maxlength="40" required placeholder="Piano practice"')}
      <div class="field"><p class="lab">What kind</p><div class="chips">${[["yes", "Yes or no"], ["count", "A number"], ["scale", "1 to 5"], ["note", "A few words"], ["list", "A list"]].map(([k, n]) => chip("f", n, x.f.type === k, { k: "type", v: k }, "plain")).join("")}</div></div>
      ${x.f.type === "count" ? `<div class="two">${f("f-unit", "Counting what", x, "unit", 'maxlength="20" placeholder="pages"')}${field("f-goal", "Full at (optional)", `<input id="f-goal" name="goal" data-as="num" inputmode="decimal" value="${esc(x.f.goal ?? "")}">`)}</div>` : ""}
      ${x.f.type === "yes" ? `<div class="field"><p class="lab">Drawn as</p><div class="chips">${chip("f", "A vine", x.f.look === "vine", { k: "look", v: "vine" }, "plain")}${chip("f", "The month’s doodle", x.f.look === "doodle", { k: "look", v: "doodle" }, "plain")}</div></div>` : ""}
      <button class="btn">Add it</button></form></section>`;
  },
  leaf(x) {
    const L = get(x.id); if (!L) return bar("Page", true);
    const yes = L.type === "yes", count = L.type === "count";
    return `<form data-form="leaf" class="stack">${bar("Page settings")}${f("f-name", "Name", x, "name", 'maxlength="40" required')}
      ${count ? `<div class="two">${f("f-unit", "Counting what", x, "unit", 'maxlength="20"')}${field("f-goal", "Full at", `<input id="f-goal" name="goal" data-as="num" inputmode="decimal" value="${esc(x.f.goal ?? "")}">`)}</div>` : ""}
      ${yes ? `<div class="field"><p class="lab">Drawn as</p><div class="chips">${chip("f", "A vine", x.f.look === "vine", { k: "look", v: "vine" }, "plain")}${chip("f", "The month’s doodle", x.f.look !== "vine", { k: "look", v: "doodle" }, "plain")}</div></div>` : ""}
      ${count || (yes && x.f.look === "vine") || L.type === "note" ? swatch(x) : ""}
      <div class="btns"><button class="btn">Save</button></div></form><hr>
      <div class="btns">${btn("leaf-away", "Remove this page", "line", { id: L.id })}${x.sure ? "" : btn("leaf-sure", "Delete for good", "quiet")}</div>
      <p class="sub">${x.sure ? "" : "Removing keeps everything in it. You can add it back from Add or remove pages."}</p>
      ${x.sure ? `<div class="err"><p>This deletes ${esc(L.name)} and everything in it, on all your devices.</p><div class="btns">${btn("leaf-kill", "Delete it all", "", { id: L.id })}${btn("leaf-sure", "Keep it", "quiet")}</div></div>` : ""}`;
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
  paige() {
    const list = tasks(), t = today(), mine = dayTasks(list, t), left = mine.filter((k) => !isDone(k, t)), nxt = left.find((k) => k.time != null && k.time + durOf(k) > nowMin());
    const say = !mine.length ? "Nothing on today’s page yet." : !left.length ? "Everything on today’s page is done." : `${left.length} left today.${nxt ? ` Next up is <b>${esc(nxt.title)}</b> at ${fmtTime(nxt.time)}.` : ""}`;
    return `${bar("pAIge")}${bubble(say, lateToday(list, t, nowMin()).length ? btn("shift", "Catch me up") : "")}<p class="sub">You can’t chat with me yet. That comes in a later version. For now I do the catch-up math, right here on your phone.</p>`;
  },
  settings(x) {
    const p = prefs(), s = sun(), hm = (d) => fmtTime(d.getHours() * 60 + d.getMinutes()), n = waiting(), signed = CLOUD.on();
    const note = { off: "Your day theme stays on all night.", sunset: `Turns starry at sunset, about ${hm(s.sunset)} today, and back at sunrise. It changes when you open the app.`, always: "Starry all day. Your day theme is kept for later." }[p.night];
    const state = { ok: n ? `${n} waiting to sync.` : "Everything is synced.", busy: "Syncing…", wait: `Can’t reach the server right now. ${n ? `${n} ${n === 1 ? "change is" : "changes are"} waiting, safe on this phone.` : ""}`, off: "", lost: "" }[sync.state];
    const acct = signed ? `<p>Signed in as <b>${esc(CLOUD.s.email)}</b></p><p class="sub">${state}</p><div class="btns">${btn("sync", "Sync now", "line")}${btn("signout", "Sign out", "quiet")}</div>`
      : x.code ? `<form data-form="code" class="stack"><p>Enter the code sent to <b>${esc(x.email)}</b>.</p>${field("f-code", "Code", '<input id="f-code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required>')}<div class="btns"><button class="btn"${x.busy ? " disabled" : ""}>Sign in</button>${btn("other-email", "Use another email", "quiet")}</div></form>`
      : `<form data-form="email" class="stack"><p>Sign in to keep a private copy online and use Almanac on more than one device. There’s no password. You get a code by email.</p>${field("f-email", "Email", `<input id="f-email" name="email" type="email" autocomplete="email" value="${esc(x.email || (CLOUD.s && CLOUD.s.email) || "")}" required>`)}<div class="btns"><button class="btn"${x.busy ? " disabled" : ""}>Send me a code</button></div></form>`;
    const jr = locks().length ? `<hr><h3>Journal</h3>${x.pass ? `<form data-form="repass" class="stack">${x.perr ? `<p class="err" role="alert">${esc(x.perr)}</p>` : ""}${field("o1", "Passphrase now, or your recovery code", '<input id="o1" name="o1" type="password" autocomplete="current-password" required>')}${field("n1", "New passphrase", '<input id="n1" name="n1" type="password" autocomplete="new-password" minlength="8" required>')}<div class="btns"><button class="btn"${x.busy ? " disabled" : ""}>Change it</button>${btn("repass", "Cancel", "quiet")}</div></form>` : `<p class="sub">${isOpen() ? (ui.stay ? "Open, and it stays open on this phone." : "Open. It locks when you’ve been away a couple of minutes.") : "Locked."}</p><div class="btns">${isOpen() ? btn("jr-lock", "Lock it now", "line") : ""}${btn("repass", "Change passphrase", "quiet")}</div>`}` : "";
    return `${bar("Settings", true)}<h3>Day theme</h3><div class="swatches">${Object.entries(THEMES).map(([k, t]) => `<button type="button" class="swatch" data-act="theme" data-v="${k}" aria-pressed="${p.theme === k}"><span style="background:${t[1]}"><i style="background:${t[2]}"></i></span>${t[0]}</button>`).join("")}</div>
      <h3>Night mode</h3>${seg("night", [["off", "Off"], ["sunset", "At sunset"], ["always", "Always"]], p.night)}<p class="sub">${note}</p>
      ${p.night === "sunset" ? `<div class="btns">${ui.loc ? btn("unloc", "Forget my location", "quiet") : btn("loc", "Use my location", "line")}</div><p class="sub">${ui.loc ? "Your rough location stays on this phone." : "The time is a guess from your time zone. Your location makes it exact, and it stays on this phone."}</p>` : ""}
      <hr><h3>Account</h3>${x.err ? `<p class="err" role="alert">${esc(x.err)}</p>` : ""}${acct}${jr}<hr><p class="sub">Almanac ${__VERSION__}</p>`;
  },
};
const BOOKS = '<svg class="dr on" viewBox="0 0 48 48"><path class="m" style="--c:var(--pink)" d="M8 8h9v34H8z"/><path class="m" style="--c:var(--sky)" d="M17 13h8v29h-8z"/><path class="m" style="--c:var(--butter)" d="M27 14l8-3 9 28-8 3z"/><path class="l" d="M3 43h42"/></svg>';
const NOTE = '<svg class="dr on" viewBox="0 0 48 48" style="--c:var(--butter)"><path class="m" d="M7 8h34v24l-9 9H7z"/><path class="wing" d="M41 32h-9v9z"/><path class="l f" d="M14 17h19M14 24h13"/></svg>';
const CAR = '<svg class="dr on" viewBox="0 0 48 48" style="--c:var(--sky)"><path class="m" d="M4 32v-6c0-3 2-4 5-4.500l5-8C15 12 17 11 19 11h10c2 0 4 1 5 3l4 7.500c4 .5 6 2 6 5V32z"/><path class="wing" d="M17 21l3-6h7l4 6z"/><circle class="mid" cx="14" cy="33" r="5"/><circle class="mid" cx="34" cy="33" r="5"/></svg>';
const HOUSE = '<svg class="dr on" viewBox="0 0 48 48" style="--c:var(--coral)"><path class="wing" d="M10 22v20h28V22"/><path class="m" d="M4 24L24 7l20 17-4 3L24 14 8 27z"/><path class="m" d="M20 42V31h8v11z"/></svg>';
const BILL = '<svg class="dr on" viewBox="0 0 48 48" style="--c:var(--sand)"><path class="m" d="M10 5l4 3 4-3 4 3 4-3 4 3 4-3 4 3v35l-4-3-4 3-4-3-4 3-4-3-4 3-4-3z"/><path class="l f" d="M17 17h14M17 24h14M17 31h8"/></svg>';
export { ago };
