import { addDays, fmtDay, fmtTime, fromHhmm, hhmm, midSentence, monthDays, monthOf, nowMin, shiftMonth, today } from "./dates.js";
import { catchUp, colorOf, dayTasks, isAnchor, isDone, leftOver, linkAfter, parseQuick, stepTick, stepsOf } from "./plan.js";
import { all, disk, extra, get, items, keyRing, load, logsOf, newId, noteOf, onChange, ownLogs, patch, prefs, put, remove, restore, saveUi, setPrefs, ui } from "./store.js";
import { ic } from "./icons.js";
import { applyTheme } from "./theme.js";
import { lay, readLayout, watchLayout } from "./layout.js";
import { CLOUD } from "./cloud.js";
import { onSync, run as syncNow, signOut, soon, stuck, sync } from "./sync.js";
import { morph } from "./morph.js";
import { COLORS, asks, isSet, mark, presetOf } from "./trackers.js";
import { changePass, freshCode, makeLock, openLock, seal, unseal } from "./lock.js";
import { check, contextOf, readReply } from "./paige.js";
import { remindOf } from "./nudges.js";
import { PUSH } from "./push.js";
import { addBlob, readBlob, tidy } from "./blobs.js";
import { LETTERS, SIZES, TAPES, firstEmoji, pageOf, sizeOf } from "./views/scrap.js";
import { coverOf, entries } from "./views/book.js";
import { settle, still, turn } from "./flip.js";
import { STICKERS } from "./views/stickers.js";
import { MOST, asLines, madeWidth, readDrawing, readHead, readShape } from "./mine.js";
import { TALLY, pullTally, tallyTasks } from "./tally.js";
import { SPOT, logsForPaige, pullSpotter, spotFill, workoutsForPaige } from "./spotter.js";
import { $, S, bubble, btn, esc } from "./ui.js";
import { canWait, dayFacts, leaves, roughDay, tasks } from "./views/parts.js";
import { askFor, topFor } from "./prompts.js";
import { ANY, songOf, songText, songsIn, withoutLinks } from "./song.js";
import { SHARE, answer, findPerson, hostOf, inviteOf, asked as invitesWaiting, sharedTasks, syncShares } from "./share.js";
import { cheer } from "./lookback.js";
import { burstAt, coinIn, enter, hop, land, peel, rise, rows, shower, sink, slide, stick } from "./flair.js";
import { colorIn, watchCrayon } from "./crayon.js";
import { DRAG, watchDrag } from "./drag.js";
import { HELD, setZoom, turned, watchHands } from "./hands.js";
import { clamp, fitPages, followText, geo, nodeOf, place, putAt, r1, reveal, sheetOf, spotOf, windowOf } from "./surface.js";
import { todayView } from "./views/today.js";
import { calendarView } from "./views/calendar.js";
import { didsOf, milesNow, pagesView } from "./views/pages.js";
import { isOpen, journalView, locks } from "./views/journal.js";
import { SHEETS, mixName } from "./views/sheets.js";

/* ---------- drawing the page ---------- */
const VIEWS = { today: todayView, calendar: calendarView, pages: pagesView, journal: journalView };
const TABS = [["today", "sun", "Today"], ["calendar", "cal", "Calendar"], ["pages", "pages", "Pages"], ["journal", "book", "Journal"]];
function render() {
  if (DRAG.on) { DRAG.again = true; return; }   // someone is holding a block
  if (HELD.on) { HELD.again = true; return; }   // or something in the journal
  const v = VIEWS[S.tab](), notes = [];
  if (S.update) notes.push(bubble("A new version is ready.", btn("reload", "Update"), "Update"));
  if (!disk.ok) notes.push('<p class="err" role="alert">This phone isn’t letting Almanac save. Free up some storage, and don’t close the app until this goes away.</p>');
  if (sync.state === "lost") notes.push(`<p class="err">You’re signed out, so changes stay on this phone. ${btn("settings", "Sign in", "quiet")}</p>`);
  const held = stuck(); if (held.length) { const p = held.find((x) => x.kind === "page"), q = p && jr.pages.get(p.id); notes.push(`<p class="err" role="alert">${p ? `${q ? `Your journal page for ${esc(midSentence(q.day))}` : "A journal page"} is too big to copy to your other devices. It’s safe on this phone. Take a few things off it, or carry on with More pages.` : `${held.length === 1 ? "One thing" : `${held.length} things`} couldn’t be copied to your other devices. Everything else is up to date.`}</p>`); }
  const head = `<div class="headblock">${v.head}</div>${notes.length ? `<div class="notes">${notes.join("")}</div>` : ""}`;
  // Open like a book, the top of the page belongs to the left side and the right side starts level with it.
  const body = v.full ? `${head}<div class="full">${v.full}</div>`
    : lay === "one" ? `${head}<div class="pane">${v.left}</div>${v.right ? `<div class="pane">${v.right}</div>` : ""}`
    : `<div class="spread"><div class="pane">${head}${v.left}</div><div class="pane">${v.right}</div></div>`;
  document.documentElement.toggleAttribute("data-book", !!v.book);
  if (v.book) { morph($("#app"), v.book + (notes.length ? `<div class="notes afloat" data-key="afloat">${notes.join("")}</div>` : "")); S.popped = ""; grow(); clearPill(); fitBox(); fitPages(); loadPics(); if (S.sheet) drawSheet(); return; }
  const where = [S.tab, S.leaf, S.mode, lay].join(), was = rows.look(where);
  const tab = ([id, icon, name]) => `<button type="button" class="tab t-${id}" data-act="tab" data-tab="${id}"${S.tab === id ? ' aria-current="page"' : ""}><span>${ic(icon, 21)}${id === "today" && S.tab !== id && invitesWaiting().length ? '<i class="spotdot"></i>' : ""}</span>${name}</button>`;
  morph($("#app"), `<main class="page ${v.cls || ""}" data-key="${S.tab}${S.leaf && S.tab === "pages" ? S.leaf : ""}">${body}</main>
    <nav class="nav" data-key="nav" aria-label="Sections">${TABS.slice(0, 2).map(tab).join("")}<button type="button" class="add" data-act="new" aria-label="Add something">${ic("plus", 26, 3)}</button>${TABS.slice(2).map(tab).join("")}</nav>`);
  S.popped = ""; grow(); clearPill(); rows.go(was, where); loadPics(); loadCovers();
  if (S.sheet) drawSheet();
}
/** Closed Duo: a block that would start just above the bottom of the clock pill starts below it instead, at full width. */
function clearPill() {
  if (!document.documentElement.hasAttribute("data-fold")) return;
  const lf = $(".book .lf.flow"); if (lf) { const top = lf.getBoundingClientRect().top - lf.scrollTop; for (const el of lf.querySelectorAll(":scope > :not(.spage), .leafpage > *, .ixm")) { const y = el.getBoundingClientRect().top + lf.scrollTop; if (y >= 250 || top > 250) break; if (y > 204) el.classList.add("under"); } return; }
  for (const el of document.querySelectorAll(".page > *, :is(.pane, .full, .notes, .group, .todos, .jobs, .jarlist, .leafpage) > *")) {
    const y = el.getBoundingClientRect().top + scrollY + (frozen || 0);
    if (y >= 250) break;
    if (y > 204) el.classList.add("under");
  }
}
/** Writing areas grow with what's in them, so there's never a scroll box inside the page. */
function grow() { for (const t of document.querySelectorAll("textarea.write, textarea.words")) { t.style.height = "auto"; t.style.height = t.scrollHeight + 4 + "px"; } }

/* ---------- sheets ---------- */
let opener = null;
const NAMES = { newpage: "New entry", jpage: "Page settings", cover: "Your cover", guest: "Event", art: "Drawings", deco: "Decorate", workout: "Workout", ring: "Last night", owed: "Due date", watch: "Sleep from your watch", sticker: "Stickers", make: "Describe a sticker", words: "Words", hard: "For a hard day", mix: "Make a playlist", task: "To-do", idea: "Idea", track: "Tracker", fill: "Color it in", gallery: "Pages", leaf: "Page settings", entry: "List item", job: "Keeping up", did: "Log", jar: "Savings jar", coin: "Money", paige: "pAIge", settings: "Settings" };
function sheet(kind, x = {}) {
  const fresh = !S.sheet; if (fresh) opener = document.activeElement;
  S.sheet = { kind, ...x, was: x.f && JSON.stringify(x.f) }; drawSheet(true); if (fresh) rise($("#sheet .sheet"), $("#sheet .shade"), typing());
}
/** Keeps the page behind a pop-up still. The page is pinned where it was scrolled to, so there's nothing left to scroll.
 *  Hiding the overflow instead is what iOS gets wrong in a Home Screen app: once you've scrolled, everything fixed to the
 *  screen, the pop-up too, slides up by that much (WebKit bug 259568). */
let frozen = null;
function freeze(on) {
  const b = document.body; if (on === (frozen != null)) return;
  if (on) { frozen = scrollY; b.style.top = -frozen + "px"; b.classList.add("held"); } else { const y = frozen; frozen = null; b.classList.remove("held"); b.style.top = ""; scrollTo(0, y); }
}
function drawSheet(fresh) {
  const el = $("#sheet"), x = S.sheet; if (!x) { morph(el, ""); delete document.body.dataset.sheet; freeze(false); return; }
  document.body.dataset.sheet = x.kind; freeze(true);
  morph(el, `<div class="shade" data-act="shade" data-key="shade"></div><section class="sheet" data-key="sheet-${x.kind}" role="dialog" aria-modal="true" aria-label="${NAMES[x.kind]}" tabindex="-1">${SHEETS[x.kind](x)}</section>`);
  grow();
  if (fresh) { const box = $(".sheet", el), first = x.f && !x.id && $("input", box); box.scrollTop = 0; (first && !["gallery", "sticker", "hard", "art", "deco", "cover", "jpage"].includes(x.kind) ? first : box).focus({ preventScroll: true }); }
}
function close() { if (S.sheet) sink($("#sheet")); S.sheet = null; drawSheet(); if (opener && opener.isConnected) opener.focus({ preventScroll: true }); opener = null; const go = later; later = []; go.forEach((f) => f()); }
/* What happened while a pop-up was in the way is shown once it's gone. */
let later = []; const soonAs = (f) => { if (S.sheet) later.push(f); else requestAnimationFrame(f); };
const onScreen = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); const nav = $(".nav"), n = nav && nav.getBoundingClientRect(), end = n && n.top > innerHeight / 2 ? n.top : innerHeight + 10; return r.width > 0 && r.top > -10 && r.bottom < end; };
/** Something new is on a day: it lands in its place, or its day gives a little jump if it isn't on screen. */
function arrive(id, follow = true) {
  soonAs(() => {
    const t = tasks().find((x) => x.id === id); if (!t) return; const row = $(`.flow .blk[data-id="${CSS.escape(id)}"]`), color = colorOf(t), big = t.cat === "event";
    const down = () => land(row, { color, big, at: row.querySelector(".shape") }); if (onScreen(row)) down();
    else if (row && follow && !typing()) { row.scrollIntoView({ block: "center", behavior: still() ? "auto" : "smooth" }); setTimeout(() => { if (row.isConnected) down(); }, 330); } else { const day = $(`[data-act=day][data-day="${t.date}"]`) || $('[data-act=tab][data-tab="calendar"]'); if (onScreen(day)) { hop(day); burstAt(day, { color, n: big ? 14 : 7, reach: big ? 70 : 40, ring: big }); } }
  });
}
/** Finished: a few stars from the tick, and if that was the last thing today, a whole skyful. */
function finished(id, day) {
  const box = $(`[data-id="${CSS.escape(id)}"][data-day="${day}"].tick`); if (onScreen(box)) burstAt(box, { color: "butter", n: 9, reach: 48 }); const mine = dayTasks(tasks(), day);
  if (day === today() && mine.length > 1 && mine.every((x) => isDone(x, day))) shower(mine.length > 3 ? 30 : 16);
}
/** The pop-up that asks for a note: colors the big drawing in there, and closes once there's nothing left to ask. */
function fillHere(x, shut) {
  if (typing()) document.activeElement.blur(); const box = $("#sheet .sheet"); if (box) box.scrollTop = 0;   // the drawing has to be in sight to watch it color in
  const big = `.bigmk[data-id="${CSS.escape(x.id)}"] svg`, old = ($(big) || {}).outerHTML; x.f.note = x.f.note.trim(); x.was = JSON.stringify(x.f); setLog(x.id, x.day, true, x.f.note); const pic = $(big); if (pic && old) colorIn(pic, old);
  setTimeout(() => { if (S.sheet === x) { if (pic) burstAt(pic, { color: "butter", n: 12, reach: 84, ring: true }); if (shut || x.f.note) setTimeout(() => { if (S.sheet === x) close(); }, still() ? 0 : 480); } }, still() ? 0 : 640);
}
/** Fills in a tracker, and colors its drawing in wherever it's showing. */
function fillIn(leaf, day, v) {
  const at = [`.mk[data-key="mk${CSS.escape(leaf)}"][data-day="${day}"] .art svg`, S.leaf === leaf ? `.grid .cl[data-key="d${day}"] svg` : ""].filter(Boolean).map((s) => [s, ($(s) || {}).outerHTML]); setLog(leaf, day, v);
  if (isSet(v)) soonAs(() => at.forEach(([s, old]) => { const el = $(s); if (el && old && onScreen(el)) colorIn(el, old); }));
}
function toast(text, undo) {
  const el = $("#toast"); clearTimeout(toast.t); toast.undo = undo;
  el.innerHTML = `<div><span>${esc(text)}</span>${undo ? '<button type="button" data-act="undo">Undo</button>' : ""}</div>`;
  toast.t = setTimeout(() => { el.innerHTML = ""; }, undo ? 7000 : 3500);
}

/* ---------- moving around ---------- */
const topOf = () => { if (frozen != null) { frozen = 0; document.body.style.top = "0px"; } scrollTo(0, 0); };
function openLeaf(id) {
  if (S.sheet) close();
  S.tab = "pages"; S.leaf = id; S.show = "all"; S.pick = today(); S.pmonth = monthOf(today());
  history.pushState({ leaf: id }, ""); render(); topOf();
}
addEventListener("popstate", (e) => { S.leaf = (e.state && e.state.leaf) || null; if (S.leaf) S.tab = "pages"; if (S.sheet) close(); render(); topOf(); });
const newDay = () => (S.tab === "calendar" || S.day >= today() ? S.day : today());

/* ---------- to-dos ---------- */
const blank = (more) => ({ title: "", notes: "", cat: "todo", date: newDay(), time: null, dur: null, repeat: "", amount: null, ...more });
const num = (v) => { const n = parseFloat(String(v ?? "").replace(/[^0-9.-]/g, "")); return isFinite(n) ? n : null; };
/** Moves to-dos to another day or time. For a repeat only this one moves: it's skipped in the series and added on its own. */
function move(list) {
  const undo = [];
  for (const m of list) {
    const t = get(m.id); if (!t) continue; const { id, ...data } = t;
    if (t.repeat) {
      const nid = newId(), { skip, doneOn, stepOn, ...one } = data; if (stepOn && stepOn[m.from]) one.stepOn = { x: stepOn[m.from] }; if (m.time != null) { delete one.afterId; delete one.after; } patch(id, { skip: { ...(skip || {}), [m.from]: true } });
      put("task", nid, { ...one, origin: t.origin || id, repeat: "", date: m.date, time: m.time, made: Date.now() }); undo.push(() => { patch(id, { skip: skip || {} }); remove(nid); });
    } else { patch(id, { date: m.date, time: m.time, ...(m.time != null ? { afterId: undefined, after: undefined } : {}) }); undo.push(() => patch(id, { date: t.date, time: t.time, afterId: t.afterId, after: t.after })); }
  }
  return () => undo.forEach((f) => f());
}
const hide = (k) => { const t = today(); ui.hide = { ...(ui.hide && ui.hide.day === t ? ui.hide : {}), day: t, [k]: true }; saveUi(); render(); };

/* ---------- pages ---------- */
const logId = (leaf, day) => `log.${leaf}.${day}`;
function setLog(leaf, day, v, note = noteOf(leaf, day)) { const id = logId(leaf, day); if (isSet(v)) put("log", id, { leaf, day, v, ...(note ? { note } : {}) }); else if (extra[leaf] && isSet(extra[leaf][day])) put("log", id, { leaf, day, v: null }); else if (get(id)) remove(id); }
function addLeaf(id) {
  const old = get(id), p = presetOf(id);
  if (old) return patch(id, { away: false, order: Date.now() });
  const { blurb, jobs, id: _, ...data } = p, now = Date.now();
  put("leaf", id, { ...data, order: now, made: now });
  (jobs || []).forEach(([jid, name], i) => { if (!get(jid)) put("job", jid, { leaf: id, name, made: now + i }); });
}
const partsOf = (id) => [...items.values()].filter((x) => !x.deleted && (x.id === id || (x.data.leaf === id && ["log", "entry", "job", "did"].includes(x.kind)))).map((x) => x.id);

/* ---------- the journal ---------- */
const jr = S.jr; let jrTimer = 0, jrLine = Promise.resolve(), awaySince = 0;
/** Opens any pages this phone has a key for and hasn't read yet. A page being typed in is left alone. */
async function readPages() {
  if (HELD.on) { HELD.read = true; return; } readMine();
  const seen = new Set(); let moved = false;
  for (const x of [...items.values()]) {
    if (x.kind !== "page" || x.deleted) continue; seen.add(x.id);
    const key = jr.keys[x.data.l], have = jr.pages.get(x.id); if (!key || (have && (have.at >= x.at || have.dirty))) continue;
    try { const p = await unseal(key, x.id, x.data); if (!jr.keys[x.data.l]) return;
      const now = jr.pages.get(x.id); if (now && (now.dirty || now.at >= x.at)) continue;   // it was being opened while this phone saved or changed it: this phone's copy is the newer one
      if (HELD.on && x.id === jr.open) { HELD.read = true; continue; }
      jr.pages.set(x.id, { ...p, l: x.data.l, at: x.at }); moved = true; tidy(x.id, photosOf(p)).catch(() => {}); } catch (e) { /* a damaged page stays closed rather than stopping the rest */ }
  }
  for (const [id, p] of [...jr.pages]) if (!seen.has(id) && !p.fresh && !p.dirty) { jr.pages.delete(id); if (jr.open === id) { jr.open = null; jr.at = "index"; } moved = true; }
  if (moved) render();
}
/** Opens the stickers they had made. They're locked like pages, since what someone asks for says something about them. */
async function readMine() {
  let moved = false; const seen = new Set();
  for (const x of [...items.values()]) {
    if (x.kind !== "mine" || x.deleted) continue; seen.add(x.id); const key = jr.keys[x.data.l], have = jr.mine.get(x.id); if (!key || (have && have.at >= x.at)) continue;
    try { const d = readDrawing(await unseal(key, x.id, x.data)); if (!jr.keys[x.data.l]) return; if (d && !(items.get(x.id) || {}).deleted) { jr.mine.set(x.id, { ...d, made: x.data.made || 0, at: x.at }); moved = true; } } catch (e) { /* skip one that won't open */ }
  }
  for (const id of [...jr.mine.keys()]) if (!seen.has(id)) { jr.mine.delete(id); moved = true; }
  if (moved && S.sheet && S.sheet.kind === "sticker") drawSheet();
}
function jrSay(text) { jr.state = text; const el = $("#jr-state"); if (el) el.textContent = text; }
function jrEdit(p) { p.dirty = true; jrSay("Saving…"); clearTimeout(jrTimer); jrTimer = setTimeout(jrSoon, 700); }
/** Saves once nothing is being held. Scrambling a full page takes long enough to feel in the middle of a drag. */
function jrSoon() { if (HELD.on) jrTimer = setTimeout(jrSoon, 300); else jrSave(); }
function jrSave() {
  clearTimeout(jrTimer);
  jrLine = jrLine.then(async () => {
    for (const [id, p] of jr.pages) {
      if (!p.dirty) continue; p.dirty = false; p.fresh = false;
      const key = jr.keys[p.l]; if (!key) continue;
      const { l, at, dirty, fresh, turns, ...page } = p;   // the rest is the page itself, with anything a newer version may have added
      for (const k of ["title", "kind", "paper", "top", "ask", "said"]) if (!page[k]) delete page[k]; if (page.ask) page.said = page.said || ""; if (page.art && !page.art.length) delete page.art;
      const locked = await seal(key, id, page);
      jr.saving = id; try { put("page", id, { l: p.l, ...locked }); } finally { jr.saving = ""; } p.at = items.get(id).at; if (!p.dirty) jrSay("Saved");
      await tidy(id, photosOf(p));
    }
  }).catch(() => jrSay("Couldn’t save. Keep this page open and try again."));
  return jrLine;
}
function jrDrop() { const p = jr.pages.get(jr.open); if (p && p.fresh && !p.dirty) jr.pages.delete(jr.open); } // opened but never written in
/** Goes somewhere in the book, as a page turn. to = { at, open, side }. With held, a finger carries the page and may put it back. */
function bookTo(to, dir, more = {}) {
  boxDone(); if (jr.z > 1) { jr.z = 1; render(); } jrSave(); clearTimeout(jr.timer); const was = { at: jr.at, open: jr.open, side: jr.side }, page = jr.pages.get(jr.open), past = A.past;
  const undo = () => { if (page && !jr.pages.has(was.open)) jr.pages.set(was.open, page); Object.assign(jr, was); A.past = past; render(); };
  const far = Math.abs((to.at === "page" ? placeOf(to.open) : -1) - (was.at === "page" ? placeOf(was.open) : -1)), leap = far > 7 ? 4 : far > 2 ? 3 : Math.max(1, far);   // a jump takes a few pages with it
  return turn(() => {
    if (to.open !== jr.open) { jrDrop(); jr.state = ""; } Object.assign(jr, { open: null, side: "w" }, to); A.sel = A.tool = null; A.side = "f"; A.edit = false; A.past = []; render(); topOf();
  }, dir, { leap, ...more, undo });
}
/** Where turning one page leads from here, or nothing at either end of the book. */
function nextStop(n) {
  const all = entries(), i = jr.at === "index" ? -1 : placeOf(jr.open), one = lay === "one", to = (k, side) => ({ at: "page", open: all[k].id, side });
  if (n > 0) return i >= 0 && one && jr.side !== "f" ? to(i, "f") : i + 1 < all.length ? to(i + 1, "w") : null;
  return i < 0 ? null : one && jr.side === "f" ? to(i, "w") : i ? to(i - 1, "f") : { at: "index" };
}
const placeOf = (id) => entries().findIndex((p) => p.id === id);
/** Opens one entry. It turns forward or back depending on where the book is open now. */
function jrOpen(id, side) {
  const p = jr.pages.get(id); if (!p) return; const from = jr.at === "page" ? placeOf(jr.open) : -1, to = placeOf(id), dir = jr.at !== "page" || to > from || (to === from && side === "f") ? 1 : -1;
  return bookTo({ at: "page", open: id, side: side || (p.kind === "free" ? "f" : "w") }, dir, { cover: jr.at === "cover" });
}
/** A new entry, on the page it goes on. Nothing is saved until something is put on it. */
function jrMake(day, kind = "") {
  const id = newId(), l = locks().map((x) => x.id).find((x) => jr.keys[x]), rough = day === today() && roughDay();
  jr.pages.set(id, { day, text: "", good: ["", "", ""], ...(kind === "free" ? { kind } : { top: topFor(day, rough), ask: askFor(day, rough) }), said: "", made: Date.now(), l, at: 0, fresh: true, art: [] });
  return id;
}
/** The day's page with the questions: the one that's there, or a new one. */
function jrStart(day) { const old = entries().find((p) => p.day === day && p.kind !== "free"); return jrOpen(old ? old.id : jrMake(day)); }
/** Takes the journal off the shelf: the cover shows for a moment, then it opens on the index or on one day's page. */
function bookIn(day) {
  if (S.tab !== "journal") S.from = S.tab; S.tab = "journal"; S.leaf = null; settle(); jrDrop(); Object.assign(jr, { at: "cover", open: null, side: "w", want: day || "", big: !!ui.big, z: 1 }); A.sel = A.tool = null; A.edit = false; A.past = [];
  render(); topOf(); clearTimeout(jr.timer); jr.timer = setTimeout(bookOpen, still() ? 350 : 520);
}
function bookOpen() { clearTimeout(jr.timer); if (jr.at !== "cover" || S.tab !== "journal" || !isOpen()) return; const day = jr.want; jr.want = ""; if (day) return jrStart(day); return bookTo({ at: "index" }, 1, { cover: true }); }
async function bookShut() { const to = VIEWS[S.from] && S.from !== "journal" ? S.from : "today"; await bookTo({ at: "cover" }, -1, { cover: true }); if (jr.at !== "cover" || S.tab !== "journal") return; S.tab = to; jr.at = "index"; render(); topOf(); }
/** Goes to one day's page. If the journal is locked, it opens there as soon as it's unlocked. */
function jrFor(day) { if (S.sheet) close(); if (isOpen() && !jr.code) return S.tab === "journal" && jr.at !== "cover" ? jrStart(day) : bookIn(day); if (S.tab !== "journal") S.from = S.tab; S.tab = "journal"; S.leaf = null; jr.want = day; render(); topOf(); }
function jrWant() { if (isOpen() && !jr.code && S.tab === "journal") bookIn(jr.want); else render(); }
async function jrLock(quiet) {
  boxDone(); await jrSave(); settle(); clearTimeout(jr.timer); jr.keys = {}; jr.pages = new Map(); jr.mine = new Map(); jr.open = null; jr.at = "index"; jr.z = 1; A.past = []; A.recent = []; jr.state = ""; jr.err = ""; jr.code = ""; dropPics();
  if (ui.stay) { ui.stay = false; saveUi(); } keyRing.clear().catch(() => {}); render(); if (!quiet) toast("Locked");
}
async function jrStay() { if (!ui.stay || isOpen()) return; for (const l of locks()) { try { const k = await keyRing.get(l.id); if (k) jr.keys[l.id] = k; } catch (e) { /* ask for the passphrase instead */ } } if (isOpen()) { readPages(); if (S.tab === "journal" && !jr.code) bookIn(jr.want); else render(); } }
/** Runs something slow and says so on the button. Two frames first, so the screen shows it before the phone gets busy. */
async function busy(x, fn) { x.busy = true; render(); await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); try { await fn(); } finally { x.busy = false; render(); } }

/* ---------- the scrapbook ---------- */
const A = jr.art, cur = () => { const p = jr.at === "page" ? jr.pages.get(jr.open) : null; if (p && !p.art) p.art = []; return p; };
const picked = () => { const p = cur(); return (p && p.art.find((e) => e.id === A.sel && e.k !== "ink")) || null; };
function photosOf(p) { return new Set((p.art || []).filter((e) => e.k === "photo").map((e) => e.b)); }
const letters = (e, by) => r1(clamp((e.s || LETTERS[2]) * by, Math.min(LETTERS[0] / jr.z, e.s || LETTERS[2]), LETTERS[1]));
function artEdit(p) { jrEdit(p); render(); }
/** Remembers how the page looks, so Undo can bring it back. Called before anything on it changes. */
const before = (p) => { const now = JSON.stringify(p.art); if (A.past[A.past.length - 1] !== now) A.past = [...A.past.slice(-29), now]; };
const full = (p) => JSON.stringify(p.art).length > 120000;
/** Where there's the most room for something new, in the part of the page that shows. w and h are in pixels. Something nearly as big as the page, like a frame, doesn't count as in the way. */
function room(k, w, h) {
  const v = windowOf(k); if (!v) return null; const boxes = [], see = (n, much) => { const r = n.getBoundingClientRect(); if (r.width * r.height < (v.right - v.left) ** 2 * 0.65 || much < 1) boxes.push([r.left, r.top, r.right, r.bottom, much]); };
  for (const n of sheetOf(k).querySelectorAll(".things > *")) see(n, 1); if (k === "w") for (const n of document.querySelectorAll(".leafpage > :is(header, .good, .asked, .deco)")) see(n, 0.5);
  const W = v.right - v.left, T = v.bottom - v.top, x0 = Math.min(v.left + w / 2 + 4, v.left + W / 2), x1 = Math.max(v.right - w / 2 - 4, v.left + W / 2), y0 = Math.min(v.top + h / 2 + 10, v.top + T / 2), y1 = Math.max(v.bottom - h / 2 - 10, v.top + T / 2); let best = null, least = Infinity;
  for (let i = 0; i < 8; i++) for (const q of [0.5, 0, 1]) {
    const x = x0 + (x1 - x0) * q, y = y0 + ((y1 - y0) * i) / 7, over = boxes.reduce((a, b) => a + b[4] * Math.max(0, Math.min(x + w / 2, b[2]) - Math.max(x - w / 2, b[0])) * Math.max(0, Math.min(y + h / 2, b[3]) - Math.max(y - h / 2, b[1])), 0), cost = over / (w * h) + Math.hypot(((x - v.left) / W - 0.5) * 0.8, (y - v.top) / T - 0.42) / 2.4;
    if (cost < least) { least = cost; best = { x, y }; }
  }
  return best;
}
/** The page something new goes on: the one on screen, or the last one of the two that something was put on. */
const pageNow = () => (sheetOf("w") && sheetOf("f") ? (A.side === "w" ? "w" : "f") : sheetOf("w") ? "w" : "f");
/** Puts something new on the page. at is a spot on the screen; without one it goes where there's room. Zoomed in, it goes on that much smaller. */
function addPiece(more, at) {
  const p = cur(); if (!p) return;
  const n = p.art.filter((e) => e.k !== "ink").length; if (n >= 90 || full(p)) return toast("This page is full. Use More pages to keep going.");
  const id = newId().slice(0, 8), z = at && at.as ? 1 : jr.z, k = pageNow(), e = { id, w: SIZES[more.k][2], r: Math.round(Math.random() * 10 - 5), ...more }; for (const q of ["pg", "at", "o", "ch"]) delete e[q]; before(p);
  e.w = r1(e.w / z); if (e.k === "box") { e.h = r1(e.h / z); e.s = r1(e.s / z); }
  const tall = e.v ? (e.w * e.v[1]) / e.v[0] : e.k === "photo" ? e.w * (e.ar || 1) + 40 / z : e.k === "tape" ? 60 / z : e.k === "box" ? e.h : e.w, u = geo(k).u, spot = at || room(k, e.w * u, tall * u) || { x: geo(k).left + 500 * u, y: geo(k).top + 500 * u };
  putAt(e, spot.x, spot.y); p.art = [...p.art, e]; A.sel = id; A.tool = null; A.edit = e.k === "box" && !e.t; artEdit(p); reveal(id); if (A.edit) boxFocus(); else stick(nodeOf(id), e.k); return id;   // a box to write in just appears: an iPhone looks at where it is to make room for the keyboard
}
/** Starts writing at a spot on the screen: the first letter goes where the finger was. */
function writeAt(x, y) {
  const k = sheetOf("w") && sheetOf("f") ? (x < geo("f").left ? "w" : "f") : sheetOf("w") ? "w" : "f", g = geo(k), v = windowOf(k), W = SIZES.box[2] / jr.z, end = Math.min(990, (v.right - g.left) / g.u - 8 / jr.z), pad = 20 / jr.z; if ((v.top || 0) > y) y = v.top + 14;
  let l = (x - g.left) / g.u - pad; const w = clamp(end - l, 260 / jr.z, W); if (l + w > end) l = end - w; A.side = k;
  addPiece({ k: "box", t: "", f: "hand", s: LETTERS[2], c: "ink", bg: "", a: "l", w: w * jr.z, h: 84, r: 0 }, { x: g.left + (l + w / 2) * g.u, y });
}
/* Stickers made to order. pAIge draws them out of shapes, and each shape shows as soon as it arrives. */
const myPiece = (d) => ({ k: "sticker", s: "my", n: d.n, v: d.v, e: d.e, a: d.a, w: madeWidth(d), r: d.e ? Math.round(Math.random() * 8 - 4) : 0 });
/** Keeps one for next time, locked with the journal's key. */
async function keepMine(id, d, l) {
  const made = Date.now(); jr.mine.set(id, { ...d, made, at: Infinity }); const key = jr.keys[l];
  try { if (key) { put("mine", id, { l, made, ...(await seal(key, id, { n: d.n, v: d.v, e: d.e, a: d.a })) }); } } catch (e) { /* it's still on the page */ }
  const m = jr.mine.get(id); if (m && items.get(id)) m.at = items.get(id).at;
}
/** Asks for a drawing. was is the one to change, if there is one. Only the words and that drawing are sent. */
async function makeIt(want, was) {
  const x = S.sheet; want = String(want || "").trim(); if (!x || x.kind !== "make" || x.busy || !want) return; const old = x.got, next = { v: [100, 100], n: "", e: 1, a: [] }; let end = null;
  const a = document.activeElement; if (a && a.blur && a.closest(".sheet")) a.blur(); Object.assign(x, { busy: true, err: "", got: null, stop: new AbortController() }); drawSheet(); const box = $(".sheet"); if (box) box.scrollTop = 0;
  const show = () => { if (S.sheet === x) drawSheet(); else x.stop.abort(); };   // closed: no need to finish it
  try {
    await CLOUD.stream("sticker", { want, ...(was ? { was: asLines(was) } : {}), tz: Intl.DateTimeFormat().resolvedOptions().timeZone }, (o) => {
      if (o.end || o.ok === false) { end = o; return; } const h = o.size && readHead(o), s = !h && readShape(o); if (h) Object.assign(next, h); else if (s && next.a.length < MOST) { next.a.push(s); x.got = next; show(); }
    }, x.stop.signal);
    if (!end) x.err = next.a.length ? "" : "Nothing came back. Try again."; else { if (end.left != null) pg.left = end.left; x.err = end.error || (end.cut ? "It ran out of room before it finished. Try something simpler." : ""); }
  } catch (e) { if (!x.stop.signal.aborted) x.err = e.status === 401 ? "Sign in again and I can draw." : e.status >= 500 ? "The server is having trouble. Try again in a minute." : /fetch|network|load failed/i.test(e.message) ? "I can’t reach the server. Check your connection and try again." : e.message; }
  if (end && !end.error && next.a.length) { x.got = next; x.last = { want, was }; x.f.want = was ? x.f.want : want; x.f.fix = ""; } else x.got = old;
  x.busy = false; x.stop = null; if (S.sheet === x) { drawSheet(); const el = $("#f-fix"); if (el && !x.err) el.value = ""; }
}
/* Text boxes. The one being written in is a real text area, right where it sits on the page. */
function boxFocus() { const el = $("#box-edit"); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }
/** iPhones zoom in on any text area under 16 px. So the letters are kept at 16 or more, and the area is shrunk to fit instead. */
function fitBox() {
  const el = $("#box-edit"); if (!el) return; const tx = el.parentElement, px = parseFloat(getComputedStyle(tx).fontSize) || 16, k = Math.min(1, px / 16), st = getComputedStyle(tx), wide = tx.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight);
  Object.assign(el.style, { fontSize: px / k + "px", width: wide / k + "px", transform: k < 1 ? `scale(${k})` : "", height: "auto" }); const h = el.scrollHeight; el.style.height = h + "px"; el.style.marginBottom = k < 1 ? -(h * (1 - k)) + "px" : ""; el.style.marginRight = k < 1 ? -(wide / k) * (1 - k) + "px" : "";
}
/** A box grows down as it fills, so its top edge stays where it was. */
function boxGrow(e) {
  const n = nodeOf(e.id); if (!n) return; const h = r1(n.offsetHeight / (n.parentElement.clientWidth / 1000)), more = h - (e.h || 80); if (more <= 1 / jr.z) return; const a = ((e.r || 0) * Math.PI) / 180;
  e.h = h; e.x = r1(e.x - (Math.sin(a) * more) / 2); e.y = r1(e.y + (Math.cos(a) * more) / 2); place(e); fitPages(); if (A.edit) reveal(e.id);
}
/** Finishes writing. A box left empty is taken away again. */
function boxDone() {
  if (!A.edit) return; A.edit = false; const p = cur(), e = p && p.art.find((x) => x.id === A.sel), el = $("#box-edit"); if (el) el.blur();
  if (e && e.k === "box" && !(e.t || "").trim()) { p.art = p.art.filter((x) => x !== e); A.sel = null; jrEdit(p); }
}
/** Photos are made smaller before they're scrambled and kept: 1280 across at most, and light enough to sync on a phone. */
async function shrink(file) {
  let img = null;
  try { img = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch (e) { /* read it the long way instead */ }
  if (!img) img = await new Promise((yes, no) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { URL.revokeObjectURL(u); yes(i); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error("not a picture")); }; i.src = u; });
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = Math.min(1, 1280 / Math.max(iw, ih)), w = Math.max(1, Math.round(iw * k)), h = Math.max(1, Math.round(ih * k));
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
  for (const q of [0.82, 0.68, 0.52, 0.38]) { const b = await new Promise((r) => c.toBlob(r, "image/jpeg", q)); if (b && (b.size <= 380000 || q === 0.38)) return { bytes: new Uint8Array(await b.arrayBuffer()), ar: Math.round((h / w) * 1000) / 1000 }; }
  throw new Error("not a picture");
}
async function addPhoto(file) {
  const p = cur(), key = p && jr.keys[p.l], page = jr.open; if (!file || !key) return;
  if (photosOf(p).size >= 12) return toast("A page holds 12 photos. Take one off to add another.");
  toast("Adding your photo…");
  try {
    const { bytes, ar } = await shrink(file), id = await addBlob(key, page, bytes);
    if (jr.open !== page || !jr.keys[p.l]) return;     // they left the page, or locked up, while it was being made ready
    jr.pics.set(id, URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" })));
    addPiece({ k: "photo", b: id, ar }); toast("Photo added");
  } catch (e) { toast("That photo couldn’t be added. Try another one."); }
}
/** Opens the photos the page on screen asked for. Each is unscrambled once and kept until the journal locks. */
function loadPics() {
  const p = cur(); if (!p || !jr.need.size) return; const page = jr.open, key = jr.keys[p.l];
  for (const id of [...jr.need]) {
    jr.need.delete(id); if (jr.pics.has(id) || !key) continue; jr.pics.set(id, "wait");
    readBlob(key, id, page).then((b) => (b ? URL.createObjectURL(new Blob([b], { type: "image/jpeg" })) : "gone"), () => "gone").then((v) => {
      if (jr.pics.get(id) === "wait") { jr.pics.set(id, v); render(); } else if (v !== "gone") URL.revokeObjectURL(v);
    });
  }
}
function dropPics() { for (const v of jr.pics.values()) if (v.startsWith("blob:")) URL.revokeObjectURL(v); jr.pics.clear(); jr.need.clear(); A.sel = A.tool = null; A.edit = false; }
const retryPics = () => { let any = false; for (const [k, v] of [...jr.pics]) if (v === "gone") { jr.pics.delete(k); any = true; } return any; };

watchCrayon({
  /** What there is to color in: a yes, one more of a count, or a number from 1 to 5 that grows as more of it is covered. */
  ask(el) {
    const L = get(el.dataset.id), day = el.dataset.day; if (!L) return null; const look = { ...L, strung: false }, v = logsOf(L.id)[day], base = { name: L.name, was: mark(look, L.type === "scale" ? null : v, day) };
    if (L.type === "yes") return isSet(v) ? null : { ...base, now: () => mark(look, true, day), enough: 0.72 };
    if (L.type === "count") return { ...base, now: () => mark(look, (+v || 0) + (L.step || 1), day), enough: 0.55 };
    return L.type === "scale" ? { ...base, now: (n) => mark(look, n, day), steps: 5, enough: 0.9 } : null;
  },
  done(el, n) { const L = get(el.dataset.id), day = el.dataset.day; if (!L) return; if (!ui.colored) { ui.colored = 1; saveUi(); }
    const x = S.sheet; if (x && x.kind === "fill") { x.f.note = x.f.note.trim(); x.was = JSON.stringify(x.f); return setLog(L.id, day, true, x.f.note); }
    setLog(L.id, day, L.type === "yes" ? true : L.type === "scale" ? n : (+logsOf(L.id)[day] || 0) + (L.step || 1)); },
  /** One that asks what they did: colored from the page, it asks now. Colored in its pop-up with the note written, that's everything. */
  after(el) { const L = get(el.dataset.id), x = S.sheet; if (!L || !asks(L)) return; if (!x) { if (el.isConnected) ACT.fill(el.dataset); } else if (x.kind === "fill" && x.f.note) close(); },
});
watchHands({ cur, picked, before: () => before(cur()), edit: artEdit, render: () => render(), writeAt, read: () => readPages(), boxDone, boxFocus, full, toast, bookTo, nextStop, id: () => newId().slice(0, 8), turnPage: (n) => ACT["jr-turn"]({ n, swipe: true }) });
// iPhones only bring up the keyboard for a tap, so the tap that opened a box for writing asks for it once more.
// It's also what says where to write, once Text has been chosen.
document.addEventListener("click", (e) => { if (!e.target.closest || !e.target.closest(".desk") || jr.at !== "page") return; if (A.tool === "text") return writeAt(e.clientX, e.clientY); if (A.edit && document.activeElement !== $("#box-edit")) boxFocus(); });
// The keyboard can push the whole screen up. The book and pop-ups never scroll the page, so it goes back once the typing stops.
document.addEventListener("focusout", () => { setTimeout(() => { if ((frozen != null || document.documentElement.hasAttribute("data-book")) && !typing()) scrollTo(0, 0); }, 80); });

/* ---------- songs ---------- */
/** A pasted link becomes the song's name and a clean link. If Spotify can't be asked, the link still works. */
async function takeSong(day, text) {
  const link = ANY.exec(text)[0], typed = text.replace(link, "").trim(), plain = songOf(link); if (S.songBusy) return;
  S.songBusy = day; const a = document.activeElement; if (a && a.dataset && a.dataset.note) a.blur(); render(); if (S.sheet) drawSheet();
  let j = null; try { if (CLOUD.on()) j = await CLOUD.fn("spotify", { action: "song", url: link }); } catch (e) { /* the link is kept as it is */ }
  S.songBusy = "";
  if (j && j.ok) { ui.songs = { ...(ui.songs || {}), [j.id]: j.image || "" }; saveUi(); setLog("leaf.song", day, songText(typed || j.title, j.kind, j.id)); toast(`${typed || j.title || "Your song"} it is`); }
  else if (plain.id) { setLog("leaf.song", day, songText(typed, plain.kind, plain.id)); }
  else { setLog("leaf.song", day, typed || null); toast((j && j.error) || "Couldn’t look that link up. Check your connection and paste it again."); }
  render(); if (S.sheet) drawSheet();
}
const asked = new Set();
/** Covers for songs added on another device. Each is asked for once, and only while it's on screen. */
function loadCovers() {
  const want = [...S.songNeed].filter((k) => !asked.has(k)).slice(0, 8); S.songNeed.clear(); if (!want.length || !CLOUD.on()) return; want.forEach((k) => asked.add(k));
  Promise.all(want.map((k) => CLOUD.fn("spotify", { action: "song", url: "spotify:" + k }).then((j) => { if (j && j.ok) ui.songs = { ...(ui.songs || {}), [j.id]: j.image || "" }; }, () => {}))).then(() => { saveUi(); render(); if (S.sheet && S.sheet.kind === "track") drawSheet(); });
}
/** Asks the server about playlists, and shows whatever it says in the open sheet. */
async function mixAsk(body, then) {
  const x = S.sheet; x.err = ""; x.busy = true; drawSheet();
  try { const j = await CLOUD.fn("spotify", body); if (!j || !j.ok) { x.err = (j && j.error) || "Couldn’t reach the server."; if (j && j.off && x.st) x.st.on = false; } else then(j, x); }
  catch (e) { x.err = /fetch|network|load failed/i.test(e.message) ? "Can’t reach the server. Check your connection and try again." : e.message; }
  x.busy = false; if (S.sheet === x) drawSheet();
}
const mixLook = () => { if (CLOUD.on()) mixAsk({ action: "status" }, (j, x) => { x.st = { ready: j.ready, on: j.on, name: j.name }; }); };

/* ---------- pAIge ---------- */
const pg = S.pg, PG = "almanac.paige";
const planner = () => ({ tasks: tasks(), ideas: all("idea"), leaves: leaves(), logsOf: (id) => (id === "leaf.song" ? withoutLinks(ownLogs(id)) : logsForPaige(id, ownLogs(id))), workouts: workoutsForPaige(addDays(today(), -14)), entries: all("entry"), jars: all("jar"), coins: all("coin") });
const pgKeep = () => { try { localStorage.setItem(PG, JSON.stringify({ uid: CLOUD.s && CLOUD.s.uid, msgs: pg.msgs.slice(-30) })); } catch (e) { /* the chat just won't be there next time */ } };
function pgLoad() { try { const j = JSON.parse(localStorage.getItem(PG)); pg.msgs = j && CLOUD.on() && j.uid === CLOUD.s.uid && Array.isArray(j.msgs) ? j.msgs : []; } catch (e) { pg.msgs = []; } }
const pgDraw = () => { if (S.sheet && S.sheet.kind === "paige") { drawSheet(); const box = $(".sheet"); if (box) box.scrollTop = box.scrollHeight; } };
async function pgSend(q) {
  q = String(q || "").trim(); if (!q || pg.busy) return;
  // The box is set by hand: the page updater leaves a box alone while it's being typed in.
  const box = (v) => { S.drafts.paige = v; const el = $("#q-paige"); if (el) el.value = v; };
  pg.msgs.push({ role: "user", text: q }); pg.busy = true; pg.err = ""; box(""); pgDraw();
  const d = planner(), day = today(), back = (why) => { pg.msgs.pop(); box(q); pg.err = why; };
  try {
    const j = await CLOUD.fn("paige", { live: true, messages: pg.msgs.slice(-12).map((m) => ({ role: m.role, content: m.raw || m.text })), context: contextOf(d, day, nowMin()), tz: Intl.DateTimeFormat().resolvedOptions().timeZone }, 130000);
    if (j && j.left != null) pg.left = j.left;
    if (j && j.ok) { const r = readReply(j.text, d, day); pg.msgs.push({ role: "assistant", text: r.text || "Here’s what I’d change.", raw: j.text, acts: r.acts }); }
    else back((j && j.error) || "I couldn’t answer that. Try again.");
  } catch (e) { back(e.status === 401 ? "Sign in again and I can answer." : e.status >= 500 ? "The server is having trouble. Try again in a minute." : /fetch|network|load failed/i.test(e.message) ? "I can’t reach the server. Check your connection and try again." : e.message); }
  pg.busy = false; pgKeep(); pgDraw();
}
/** Makes one change pAIge proposed. It's checked again first, because the plan may have changed since she wrote it. Returns its undo. */
function pgApply(was) {
  const a = check(was.do === "move" || was.do === "task" || was.do === "bill" ? { ...was, time: was.time == null ? null : hhmm(was.time) } : was.do === "log" ? { ...was, value: was.value } : was, planner(), today());
  if (!a) return null;
  const id = newId(), now = Date.now();
  if (a.do === "task" || a.do === "bill") { put("task", id, { title: a.title, notes: a.notes, cat: a.cat, date: a.date, time: a.time, dur: a.dur, repeat: a.repeat, amount: a.amount, ...(a.steps ? { steps: a.steps.map((x) => ({ i: newId().slice(0, 8), t: x })) } : {}), ...(a.after ? { afterId: a.after } : {}), made: now }); arrive(id); return () => remove(id); }
  if (a.do === "steps") { const t = get(a.id), was = t.steps; patch(a.id, { steps: [...(was || []), ...a.steps.map((x) => ({ i: newId().slice(0, 8), t: x }))] }); return () => patch(a.id, { steps: was }); }
  if (a.do === "idea") { put("idea", id, { title: a.title, notes: a.notes, made: now }); return () => remove(id); }
  if (a.do === "move") return move([{ id: a.id, date: a.date, time: a.time, from: a.from }]);
  if (a.do === "log") { const old = ownLogs(a.tracker)[a.day]; setLog(a.tracker, a.day, a.value); return () => setLog(a.tracker, a.day, old ?? null); }
  put("entry", id, { leaf: a.list, title: a.title, status: 0, made: now }); return () => remove(id);
}
function pgDo(i, ks) {
  const m = pg.msgs[i], undo = [], done = []; if (!m || !m.acts) return;
  for (const k of ks) { const a = m.acts[k]; if (!a || a.did) continue; const u = pgApply(a); if (u) { a.did = true; undo.push(u); done.push(a); } else a.gone = true; }
  m.acts = m.acts.filter((a) => !a.gone); pgKeep(); pgDraw();
  if (!done.length) return toast("That one doesn’t fit your planner anymore.");
  toast(done.length === 1 ? "Done" : `Done. ${done.length} changes made.`, () => { undo.forEach((u) => u()); done.forEach((a) => { a.did = false; }); pgKeep(); pgDraw(); });
}

/* ---------- reminders ---------- */
async function remind(x, fn) { x.rbusy = true; x.rerr = ""; drawSheet(); try { await fn(); } catch (e) { x.rerr = /fetch|network|load failed/i.test(e.message) ? "Can’t reach the server. Check your connection and try again." : e.message; } x.rbusy = false; if (S.sheet === x) drawSheet(); }
/** The watch's key and when it last sent something, both kept on the server. */
async function watchAsk(action, then) {
  const x = S.sheet; x.busy = true; x.err = ""; drawSheet();
  try { const j = await CLOUD.fn("sleep", { action, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }); if (!j || !j.ok) throw new Error((j && j.error) || "Couldn’t reach the server."); if (action !== "new") { x.on = j.on; x.used = j.used; x.said = j.said; } else { x.on = true; x.used = null; x.said = ""; } if (then) then(j); }
  catch (e) { x.err = /fetch|network|load failed/i.test(e.message) ? "Can’t reach the server. Check your connection and try again." : e.message; }
  x.busy = false; if (S.sheet === x) drawSheet();
}
function go(where) {
  if (where.startsWith("spotify=")) { history.replaceState(null, "", location.pathname); const how = where.slice(8); return toast(how === "ok" ? "Spotify is connected" : how === "guest" ? "Spotify hasn’t let this account in yet. It has to be added to Almanac’s list first." : "Spotify wasn’t connected. You can try again."); }
  if (where !== "today") return; if (S.sheet) close(); S.tab = "today"; S.day = today(); S.leaf = null; render(); topOf(); }

/** Remembers someone I share things with, so next time they're one tap. */
function knows(e, n) { const was = prefs().people || [], old = was.find((p) => p.e === e); if (old && (old.n || !n)) return; setPrefs({ people: [...was.filter((p) => p.e !== e), { e, n: n || "" }].slice(-30) }); }

/* ---------- what each button does ---------- */
const ACT = {
  tab(d) { if (d.tab === "journal" && isOpen() && !jr.code) return bookIn(""); if (d.tab !== "journal") jr.want = ""; else if (S.tab !== "journal") S.from = S.tab;
    const same = S.tab === d.tab; S.tab = d.tab; if (S.leaf) { S.leaf = null; history.replaceState(null, ""); }
    if (d.tab === "today") S.day = today(); if (d.tab === "calendar" && !same) { S.day = today(); S.month = monthOf(S.day); }
    const old = $(".page"), from = TABS.findIndex((t) => t[0] === (old && old.dataset.key || "").replace(/leaf\..*|ideas$/, "")); render(); topOf(); hop($(`.tab[data-tab="${d.tab}"] span`), 5); if ($(".page") !== old) enter($(".page"), from < 0 || TABS.findIndex((t) => t[0] === d.tab) > from ? 1 : -1);
  },
  back() { if (history.state && history.state.leaf) history.back(); else { S.leaf = null; render(); topOf(); enter($(".page"), -1); } },
  day(d) { const was = S.day; S.day = d.day; if (S.tab === "calendar") S.month = monthOf(d.day); render(); if (was !== S.day) slide(document.querySelectorAll(S.tab === "calendar" ? ".dayof .flow" : ".page .flow, .page .marks"), S.day > was ? 1 : -1); },
  mode(d) { S.mode = d.v; if (d.v !== "week") S.month = monthOf(S.day); render(); },
  span(d) { S.span = d.v; S.month = monthOf(S.day); render(); },
  "back-to"(d) { S.tab = "calendar"; S.mode = "back"; S.span = "week"; S.day = d.day; S.month = monthOf(d.day); render(); topOf(); },
  reflect() { jrFor(today()); }, "jr-day"(d) { jrFor(d.day); },
  move(d) {
    if (S.mode === "week" || (S.mode === "back" && S.span === "week")) { S.day = addDays(S.day, 7 * d.n); S.month = monthOf(S.day); }
    else { S.month = shiftMonth(S.month, +d.n); S.day = S.month === monthOf(today()) ? today() : `${S.month}-01`; }
    render(); slide(document.querySelectorAll(".squares, .garland, .top h1"), +d.n);
  },
  tick(d) {
    if (d.id.startsWith("tally.")) {   // marks it off here; Tally keeps its own record
      const t = tallyTasks().find((x) => x.id === d.id), id = "paid." + d.id.slice(6); if (!t) return;
      if (t.paid) return toast("Tally already has this as paid.");
      if (get(id)) remove(id); else { S.popped = t.id + d.day; put("paid", id, { made: Date.now() }); toast(cheer(tasks(), t, d.day, today())); finished(d.id, d.day); } return;
    }
    if (d.id.startsWith("with.")) {   // someone else's event: my tick is only mine
      const t = sharedTasks().find((x) => x.id === d.id); if (!t) return; const was = isDone(t, d.day), mine = get(d.id) || { made: Date.now() }; if (!was) S.popped = t.id + d.day;
      put("with", d.id, t.repeat ? { ...mine, doneOn: { ...(mine.doneOn || {}), [d.day]: !was } } : { ...mine, done: !was });
      if (!was) { toast(cheer(tasks(), sharedTasks().find((x) => x.id === d.id), d.day, today())); finished(d.id, d.day); } return;
    }
    const t = get(d.id); if (!t) return; const was = isDone(t, d.day); if (!was) S.popped = t.id + d.day;
    if (t.repeat) { const on = { ...(t.doneOn || {}) }; if (was) delete on[d.day]; else on[d.day] = true; patch(t.id, { doneOn: on }); } else patch(t.id, { done: !was });
    if (was) return; finished(t.id, d.day);
    const next = dayTasks(tasks(), d.day).find((x) => isAnchor(t, x) && !isDone(x, d.day));   // the habit tied to this one
    toast(cheer(tasks(), get(t.id), d.day, today()) + (next ? ` Next: ${next.title}.` : ""));
  },
  steps(d) { S.steps[d.k] = !!d.v; render(); },
  step(d) {
    const t = get(d.id); if (!t) return; S.steps[t.id + d.day] = true; patch(t.id, stepTick(t, d.day, d.i));
    const now = get(t.id), all = stepsOf(now, d.day); if (all.length && all.every((x) => x.done) && !isDone(now, d.day)) ACT.tick({ id: t.id, day: d.day });
  },
  "step-add"() { const f = S.sheet.f, i = newId().slice(0, 8); f.steps = [...(f.steps || []), { i, t: "" }]; drawSheet(); const el = $(`#st-${i}`); if (el) el.focus(); },
  "step-del"(d) { S.sheet.f.steps = S.sheet.f.steps.filter((x) => x.i !== d.i); drawSheet(); },
  "song-play"(d) { S.song = S.song === d.k ? "" : d.k; render(); if (S.sheet) drawSheet(); },
  mix(d) { sheet("mix", { id: "mix", f: { from: d.from, to: d.to, name: "" } }); mixLook(); },
  "mix-dates"(d) { Object.assign(S.sheet.f, { from: d.from, to: d.to }); drawSheet(); },
  "mix-on"() { mixAsk({ action: "start" }, (j) => { location.href = j.url; }); },
  "mix-off"() { mixAsk({ action: "off" }, (j, x) => { x.st.on = false; toast("Spotify is disconnected"); }); },
  "mix-again"() { S.sheet.done = null; drawSheet(); },
  look() { S.sheet.look = !S.sheet.look; drawSheet(); },
  "pg-steps"() { const t = S.sheet.f.title.trim(); if (!t) return; sheet("paige"); pgDraw(); pgSend(`Break “${t}” into a few small steps.`); },
  hard() { sheet("hard", { n: 0, f: { line: "" } }); },
  "line-next"() { S.sheet.n = (S.sheet.n || 0) + 1; drawSheet(); },
  "line-del"(d) { remove(d.id); drawSheet(); toast("Deleted", () => { restore(d.id); drawSheet(); }); },
  lighten() {
    const keep = S.sheet.keep || {}, t = today(), go = canWait().filter((x) => !keep[x.id]); if (!go.length) return close();
    const back = move(go.filter((x) => !x.repeat).map((x) => ({ id: x.id, date: addDays(t, 1), time: x.time ?? null, from: t }))), reps = go.filter((x) => x.repeat).map((x) => [x.id, x.skip || {}]);
    reps.forEach(([id, skip]) => patch(id, { skip: { ...skip, [t]: true } })); close();
    toast(`${go.length} ${go.length === 1 ? "thing" : "things"} off today’s list. That’s allowed.`, () => { back(); reps.forEach(([id, skip]) => patch(id, { skip })); });
  },
  new() {
    if (S.tab === "pages" && (!S.leaf || S.leaf === "ideas")) return sheet("idea", { f: { title: "", notes: "" } });
    if (S.tab === "pages" && S.leaf === "leaf.jars") return ACT["jar-new"]();
    if (S.tab === "pages" && S.leaf === "leaf.bills") return ACT["bill-new"]();
    sheet("task", { f: blank() });
  },
  "new-on"(d) { sheet("task", { f: blank({ date: d.day, time: d.time ? +d.time : null }) }); },
  "bill-new"() { sheet("task", { f: blank({ cat: "bill", repeat: "monthly", date: S.pmonth === monthOf(today()) ? today() : `${S.pmonth}-01` }) }); },
  edit(d) { if (d.id.startsWith("tally.")) return sheet("owed", { id: d.id }); if (d.id.startsWith("with.")) return sheet("guest", { id: d.id, day: d.day }); const t = get(d.id); if (t) sheet("task", { id: t.id, day: d.day, wasRepeat: !!t.repeat, times: Object.values(t.doneOn || {}).filter(Boolean).length, f: blank({ ...t, steps: (t.steps || []).map((s) => ({ ...s })), ...(t.guests ? { guests: [...t.guests] } : {}) }) }); },
  guest(d) { const f = S.sheet.f, on = f.guests || []; f.guests = on.includes(d.e) ? on.filter((e) => e !== d.e) : [...on, d.e]; drawSheet(); },
  "guest-add"() { S.sheet.adding = true; S.sheet.gerr = ""; drawSheet(); const el = $("#f-guest"); if (el) el.focus(); },
  async "guest-find"() {
    const x = S.sheet, mail = (x.mail || "").trim(); if (!mail || x.finding) return; x.finding = true; x.gerr = ""; drawSheet();
    try {
      const j = await findPerson(mail);
      if (!j || !j.ok) x.gerr = (j && j.error) || "Couldn’t reach the server.";
      else { SHARE.unknown.delete(j.email); knows(j.email, j.name); x.f.guests = [...new Set([...(x.f.guests || []), j.email])]; x.adding = false; x.mail = ""; }
    } catch (e) { x.gerr = /fetch|network|load failed/i.test(e.message) ? "Can’t reach the server. Check your connection and try again." : e.message; }
    x.finding = false; if (S.sheet === x) drawSheet();
  },
  "person-del"(d) { setPrefs({ people: (prefs().people || []).filter((p) => p.e !== d.e) }); drawSheet(); },
  async rsvp(d) {
    const g = inviteOf(d.k), yes = !!d.v; if (!g || S.rsvp) return; S.rsvp = d.k; render(); if (S.sheet) drawSheet(); let bad = "";
    try { await answer(g, yes); if (yes) knows(g.email, g.name); } catch (e) { bad = /fetch|network|load failed/i.test(e.message) ? "Can’t reach the server. Check your connection and try again." : e.message; }
    S.rsvp = ""; if (S.sheet && S.sheet.kind === "guest" && !bad) close(); render(); if (S.sheet) drawSheet(); PUSH.soon();
    if (bad) return toast(bad); if (yes) { const t = sharedTasks().find((s) => s.title === g.data.title && s.date === g.data.date); if (t) arrive(t.id); } toast(yes ? `${g.data.title} is on your calendar` : `${hostOf(g)} will know you can’t make it`, yes ? null : () => ACT.rsvp({ k: d.k, v: 1 }));
  },
  news(d) { ui.news = (ui.news || []).filter((n) => n.id !== d.k); saveUi(); render(); },
  "with-skip"() { const { id, day } = S.sheet, mine = get(id) || { made: Date.now() }, was = mine.skip || {}; put("with", id, { ...mine, skip: { ...was, [day]: true } }); close(); toast("Skipped", () => patch(id, { skip: was })); },
  "edit-idea"(d) { const t = get(d.id); if (t) sheet("idea", { id: t.id, f: { title: t.title, notes: t.notes || "" } }); },
  place(d) { const i = get(d.id); if (!i) return; const now = S.sheet && S.sheet.kind === "idea" ? S.sheet.f : i, p = parseQuick(now.title, newDay(), today()); sheet("task", { idea: i.id, f: blank({ ...p, notes: now.notes || "" }) }); },
  "to-idea"() { const f = S.sheet.f, t = f.title.trim(); if (!t) return $("#f-title").focus(); put("idea", newId(), { title: t, notes: f.notes || "", made: Date.now() }); close(); toast("Saved to On my mind"); },
  f(d) {
    const f = S.sheet.f, v = ["dur", "status", "hearts"].includes(d.k) ? +d.v : d.v;
    f[d.k] = (d.k === "dur" || d.k === "hearts") && f[d.k] === v ? null : v; drawSheet();
  },
  "f-status"(d) { S.sheet.f.status = +d.v; drawSheet(); }, "f-way"(d) { S.sheet.f.way = d.v; drawSheet(); },
  del() { const { id, kind } = S.sheet, gone = kind === "jar" ? [id, ...all("coin").filter((c) => c.jar === id).map((c) => c.id)] : kind === "job" ? [id, ...all("did").filter((x) => x.job === id).map((x) => x.id)] : [id]; gone.forEach(remove); close(); toast("Deleted", () => gone.forEach(restore)); },
  skip() { const { id, day } = S.sheet, skip = get(id).skip || {}; patch(id, { skip: { ...skip, [day]: true } }); close(); toast("Skipped", () => patch(id, { skip })); },
  close, settings() { sheet("settings"); }, paige() { sheet("paige"); pgDraw(); },
  "pg-ask"(d) { pgSend(d.q); }, "pg-do"(d) { pgDo(+d.i, [+d.k]); }, "pg-all"(d) { const m = pg.msgs[+d.i]; if (m && m.acts) pgDo(+d.i, m.acts.map((_, k) => k)); },
  "pg-new"() { pg.msgs = []; pg.err = ""; pgKeep(); drawSheet(); },
  "remind-on"() { const x = S.sheet; remind(x, async () => { await PUSH.enable(); setPrefs({ remind: { ...remindOf(prefs()), on: true } }); await PUSH.plan(true); await PUSH.test(); toast("Reminders are on. A test is on its way."); }); },
  "remind-off"() { const x = S.sheet; remind(x, async () => { await PUSH.disable(); const s = await CLOUD.fn("push", { action: "status" }).catch(() => null); if (s && s.devices === 0) { setPrefs({ remind: { ...remindOf(prefs()), on: false } }); await PUSH.plan(true).catch(() => {}); } toast("Reminders are off on this phone."); }); },
  async "tally-off"() { setPrefs({ tally: "" }); delete ui.due; TALLY.err = ""; saveUi(); drawSheet(); render(); toast("Tally’s dates are off your calendar."); },
  async "tally-now"() { await pullTally(true); render(); if (!TALLY.err) toast("Up to date with Tally"); },
  workout(d) { sheet("workout", { id: d.id, day: d.day }); }, ring(d) { sheet("ring", { day: d.day }); },
  "spot-off"() { setPrefs({ spotter: "" }); delete ui.spot; SPOT.err = ""; saveUi(); spotFill(); drawSheet(); render(); toast("Spotter is unlinked"); },
  async "spot-now"() { await pullSpotter(true); render(); if (!SPOT.err) toast("Up to date with Spotter"); },
  watch() { sheet("watch"); watchAsk("status"); },
  "watch-new"() { const x = S.sheet; watchAsk("new", (j) => { x.key = j.key; if (!get("leaf.sleep") || get("leaf.sleep").away) addLeaf("leaf.sleep"); }); },
  "watch-off"() { watchAsk("off", () => { S.sheet.key = ""; toast("Your watch is disconnected"); }); }, "watch-look"() { watchAsk("status", () => syncNow()); },
  async copy(d) { try { await navigator.clipboard.writeText(d.v); toast("Copied"); } catch (e) { toast("Couldn’t copy. Press and hold it instead."); } },
  "remind-test"() { const x = S.sheet; remind(x, async () => { const j = await PUSH.test(); if (j && j.ok === false) throw new Error(j.error); toast("Sent. It should arrive in a moment."); }); }, gallery() { ui.welcomed = true; saveUi(); sheet("gallery", { f: { name: "", type: "yes", look: "vine", unit: "", goal: "" } }); },
  welcomed() { ui.welcomed = true; saveUi(); render(); },
  shade() { const x = S.sheet; if (x.f && x.kind !== "gallery" && JSON.stringify(x.f) !== x.was) return toast("Save it, or tap the X to leave without saving."); close(); },
  shift() { const t = today(), list = catchUp(tasks(), t, nowMin()).map((m) => ({ ...m, from: t })); if (S.sheet) close(); const u = move(list), over = list.filter((m) => m.date !== t).length; toast(over ? `Shifted. ${over} moved to tomorrow.` : "Shifted the rest of today", u); },
  bring() { const t = today(), old = leftOver(tasks(), t), u = move(old.map((k) => ({ id: k.id, date: t, time: null, from: k.date }))); toast(old.length === 1 ? "Moved to today" : `Moved ${old.length} to today`, u); },
  hide(d) { hide(d.k); },
  undo() { const u = toast.undo; $("#toast").innerHTML = ""; if (u) u(); },

  leaf(d) { openLeaf(d.id); },
  track(d) { sheet("track", { id: d.id, day: d.day }); },
  fill(d) { sheet("fill", { id: d.id, day: d.day, f: { note: noteOf(d.id, d.day) } }); },
  "fill-tap"() { const x = S.sheet; if (x && x.kind === "fill" && !isSet(logsOf(x.id)[x.day])) fillHere(x, false); },
  "fill-month"(d) { const x = S.sheet, note = x.f.note.trim(); if (note !== noteOf(x.id, x.day)) setLog(x.id, x.day, logsOf(x.id)[x.day], note); openLeaf(d.id); },
  unfill(d) { const v = logsOf(d.id)[d.day], note = noteOf(d.id, d.day); close(); setLog(d.id, d.day, null); toast("Blanked out", () => setLog(d.id, d.day, v, note)); },
  "log-yes"(d) { fillIn(d.id, d.day, logsOf(d.id)[d.day] ? null : true); },
  log(d) { const L = get(d.id), v = L.type === "mood" ? d.v : d.v === "" ? null : +d.v; fillIn(d.id, d.day, logsOf(d.id)[d.day] === v ? null : v); },
  bump(d) {
    const L = get(d.id), v = logsOf(d.id)[d.day], n = +d.n; let x;
    if (!isSet(v)) { if (L.type === "sleep") x = L.goal || 8; else if (n > 0) x = n; else return; } else x = Math.max(0, Math.min(L.type === "sleep" ? 24 : 99999, Math.round((v + n) * 100) / 100));
    fillIn(d.id, d.day, x);
  },
  "pick-day"(d) { if (d.day > today()) return; S.pick = d.day; S.pmonth = monthOf(d.day); render(); },
  "pick-move"(d) { const x = addDays(S.pick, +d.n); if (x > today()) return; S.pick = x; S.pmonth = monthOf(x); render(); },
  pmonth(d) { S.pmonth = shiftMonth(S.pmonth, +d.n); S.pick = S.pmonth === monthOf(today()) ? today() : monthDays(S.pmonth).pop(); render(); slide(document.querySelectorAll("section.art, .mname, .page .todos"), +d.n); },
  show(d) { S.show = d.v; render(); },
  "leaf-add"(d) { addLeaf(d.id); }, "leaf-back"(d) { patch(d.id, { away: false, order: Date.now() }); },
  "leaf-away"(d) { const L = get(d.id); patch(d.id, { away: true }); if (S.sheet && S.sheet.kind === "leaf") { close(); if (S.leaf === d.id) ACT.back(); } toast(`${L.name} is put away`, () => patch(d.id, { away: false })); },
  "leaf-set"(d) { const L = get(d.id); sheet("leaf", { id: L.id, f: { name: L.name, unit: L.unit || "", goal: L.goal ?? "", ...(L.type === "yes" ? { ask: asks(L) } : {}) } }); },
  "leaf-art"(d) { const L = get(d.id); if (L) sheet("art", { id: L.id, f: L.type === "mood" ? { who: L.who || "cat" } : { icon: L.icon || "", tint: L.tint || "", strung: !!L.strung, grid: !!L.grid, look: L.look || "doodle", color: L.color || "" } }); },
  "stamp-set"(d) { S.sheet.set = +d.v; drawSheet(); },
  deco(d) { const p = prefs().deco || {}, now = p[d.month] || p.all || {}; sheet("deco", { month: d.month, f: { icon: now.icon || "", tint: now.tint || "", every: p[d.month] || !p.all ? "" : "1" } }); }, "f-every"(d) { S.sheet.f.every = d.v; drawSheet(); },
  "leaf-sure"() { S.sheet.sure = !S.sheet.sure; drawSheet(); },
  "leaf-kill"(d) { const L = get(d.id), gone = partsOf(d.id); gone.forEach(remove); close(); if (S.leaf === d.id) ACT.back(); toast(`Deleted ${L.name}`, () => gone.forEach(restore)); },
  entry(d) { const e = get(d.id); sheet("entry", { id: e.id, f: { title: e.title, status: e.status || 0, hearts: e.hearts || null, at: e.at || "", notes: e.notes || "" } }); },
  "job-new"(d) { sheet("job", { leaf: d.id, f: { name: "", months: "", miles: "" } }); },
  job(d) { const j = get(d.id); sheet("job", { id: j.id, leaf: j.leaf, f: { name: j.name, months: j.months ?? "", miles: j.miles ?? "" } }); },
  did(d) {
    const j = get(d.id), L = get(j.leaf);
    if (L.miles) { const m = milesNow(didsOf(L.id)); return sheet("did", { name: j.name, leaf: L.id, miles: true, f: { job: j.id, day: today(), miles: m ? m.miles : "" } }); }
    const id = newId(); put("did", id, { leaf: L.id, job: j.id, day: today(), made: Date.now() }); toast(`${j.name}: done today`, () => remove(id));
  },
  miles(d) { const m = milesNow(didsOf(d.id)); sheet("did", { name: "Mileage", leaf: d.id, miles: true, f: { job: "", day: today(), miles: m ? m.miles : "" } }); },
  "did-edit"(d) { const x = get(d.id), L = get(x.leaf), j = x.job && get(x.job); sheet("did", { id: x.id, leaf: x.leaf, miles: !!L.miles, name: j ? j.name : "Mileage", f: { job: x.job || "", day: x.day, miles: x.miles ?? "" } }); },
  "jar-new"() { sheet("jar", { f: { name: "", goal: "", by: "" } }); },
  jar(d) { const j = get(d.id); sheet("jar", { id: j.id, f: { name: j.name, goal: j.goal, by: j.by || "" } }); },
  coin(d) { const j = get(d.id); sheet("coin", { name: j.name, jar: j.id, f: { amount: "", way: "in" } }); },
  "coin-del"(d) { remove(d.id); toast("Removed", () => restore(d.id)); },

  "pens"() { A.pens = !A.pens; render(); },
  "scrap-tool"(d) {
    const p = cur(), was = A.tool; if (!p) return; boxDone();
    if (d.v === "sticker") return sheet("sticker", { set: 0, f: { emo: "" } });
    if (d.v === "tape") return void addPiece({ k: "tape", c: TAPES[p.art.filter((e) => e.k === "tape").length % TAPES.length], r: -6 });
    A.tool = ["draw", "erase", "text"].includes(d.v) ? d.v : null; if (d.v === "draw" && was !== "erase") A.pens = true; A.sel = null; render();
  },
  "scrap-sticker"(d) {
    if (d.s.startsWith("my:")) { const m = jr.mine.get(d.s.slice(3)); if (!m) return; close(); A.recent = [d.s, ...A.recent.filter((x) => x !== d.s)].slice(0, 12); return void addPiece(myPiece(m)); }
    const word = STICKERS[d.s] && STICKERS[d.s].w; close(); A.recent = [d.s, ...A.recent.filter((x) => x !== d.s)].slice(0, 12); addPiece({ k: "sticker", s: d.s, ...(word ? { w: Math.min(480, 90 + word.length * 26) } : {}) }); },
  "stick-new"(d) { sheet("make", { got: null, f: { want: d.q || "", fix: "" } }); if (d.q) makeIt(d.q); }, "make-tip"(d) { S.sheet.f.want = d.q; const el = $("#f-want"); if (el) el.value = d.q; makeIt(d.q); },
  "el-redraw"() { const e = picked(), d = e && readDrawing(e); if (d) sheet("make", { into: e.id, got: d, f: { want: "", fix: "" } }); },
  "make-again"() { const x = S.sheet; if (x.last) makeIt(x.last.want, x.last.was); }, "make-stop"() { const x = S.sheet; if (x.stop) x.stop.abort(); },
  "make-use"() {
    const x = S.sheet, p = cur(), d = x.got; if (!p || !d) return close(); const id = newId(); keepMine(id, d, p.l); A.recent = ["my:" + id, ...A.recent].slice(0, 12); close();
    const e = x.into && p.art.find((q) => q.id === x.into); if (!e) return void addPiece(myPiece(d));
    before(p); const k = Math.sqrt((e.v[0] / e.v[1]) / (d.v[0] / d.v[1])); Object.assign(e, { n: d.n, v: d.v, e: d.e, a: d.a, w: Math.round(clamp(e.w / k, ...sizeOf(e))) }); artEdit(p);
  },
  "mine-tidy"() { S.sheet.tidy = !S.sheet.tidy; drawSheet(); }, "mine-del"(d) { const was = jr.mine.get(d.id); jr.mine.delete(d.id); remove(d.id); if (![...jr.mine.keys()].length) S.sheet.tidy = false; drawSheet(); toast("Deleted. It stays on any page it’s on.", () => { if (was) jr.mine.set(d.id, was); restore(d.id); if (S.sheet && S.sheet.kind === "sticker") drawSheet(); }); },
  "el-size"(d) { const e = picked(), p = cur(); if (!e) return; before(p); const up = +d.n > 0 ? 1.18 : 1 / 1.18, [lo, hi] = sizeOf(e); e.w = r1(clamp(e.w * up, lo, hi)); if (e.k === "box") { e.h = r1(clamp((e.h || 80) * up, 60 / jr.z, 3000)); e.s = letters(e, up); } artEdit(p); },
  "el-turn"(d) { const e = picked(); if (!e) return; before(cur()); e.r = turned((e.r || 0) + +d.n); artEdit(cur()); },
  "el-front"() { const p = cur(), e = picked(); if (!e) return; before(p); p.art = [...p.art.filter((x) => x !== e), e]; artEdit(p); },
  "el-color"(d) { const e = picked(); if (!e) return; before(cur()); e.c = d.v; artEdit(cur()); },
  "el-words"() {
    const e = picked(); if (!e) return; if (e.k === "text") return sheet("words", { id: e.id, f: { t: e.t, f: e.f || "brush", c: e.c || "" } });
    if (A.edit) { boxDone(); return render(); } before(cur()); A.edit = true; render(); boxFocus();
  },
  "el-drop"() { boxDone(); A.sel = null; render(); },
  "box-pane"(d) { A.pane = d.v; render(); }, "box-ink"(d) { ACT.box({ c: d.v }); }, "box-back"(d) { ACT.box({ bg: d.v }); }, "box-font"(d) { ACT.box({ f: d.v }); }, "box-align"(d) { ACT.box({ a: d.v }); },
  "box-size"(d) { const e = picked(); if (e) ACT.box({ s: letters(e, +d.n > 0 ? 1.15 : 1 / 1.15) }); },
  box(more) { const e = picked(), p = cur(); if (!e || e.k !== "box") return; before(p); Object.assign(e, more); artEdit(p); boxGrow(e); fitBox(); },
  "el-del"() {
    const p = cur(), e = picked(); if (!e) return; A.edit = false; before(p); const i = p.art.indexOf(e), node = nodeOf(e.id); p.art = p.art.filter((x) => x !== e); A.sel = null; artEdit(p); peel(node, node && node.parentElement);
    toast("Taken off the page", () => { if (cur() !== p) return; p.art = [...p.art.slice(0, i), e, ...p.art.slice(i)]; artEdit(p); });
  },
  "ink-color"(d) { A.ink = d.v; A.tool = "draw"; render(); }, "ink-size"(d) { A.sw = +d.v; A.tool = "draw"; render(); }, "ink-brush"(d) { A.b = d.v; A.tool = "draw"; render(); },
  "el-copy"() { const e = picked(); if (!e) return; const { id, ...one } = e, s = spotOf(e), by = 60 * geo(pageOf(e)).u / jr.z; addPiece(one, { x: s.x + by, y: s.y + by, as: true }); }, "stick-set"(d) { S.sheet.set = d.v === "my" ? "my" : +d.v; S.sheet.tidy = false; S.sheet.f.emo = ""; drawSheet(); const el = $(".sheet"), box = $("#f-emo"); if (box) box.value = ""; if (el) el.scrollTop = 0; },
  "ink-undo"() {
    const p = cur(); if (!p) return; boxDone(); const was = A.past.pop(); if (was) p.art = JSON.parse(was); else { const last = p.art.map((e) => e.k).lastIndexOf("ink"); if (last < 0) return; p.art = p.art.filter((_, i) => i !== last); }
    if (!p.art.some((e) => e.id === A.sel)) A.sel = null; artEdit(p);
  },
  "book-open"() { bookOpen(); }, "jr-shut"() { bookShut(); }, "jr-index"() { bookTo({ at: "index" }, -1); }, "jr-fit"() { boxDone(); setZoom(1); }, "jr-big"() { boxDone(); jr.z = 1; jr.big = ui.big = !jr.big; saveUi(); render(); },
  "jr-turn"(d) { if (jr.at === "cover") return; const to = nextStop(+d.n); if (to) return bookTo(to, +d.n); if (+d.n > 0) return ACT["jr-new"](); },
  /** Two more pages for the same day, right behind the ones that are open. */
  "jr-more"() {
    const p = cur(); if (!p) return; if (S.sheet) close(); const all = entries(), i = placeOf(jr.open), at = all[i], after = all[i + 1], n = at.id === at.root ? 0 : at.n || 0, id = newId(); boxDone(); p.fresh = false; jrEdit(p);
    jr.pages.set(id, { day: p.day, kind: "free", of: at.root, n: after && after.root === at.root ? (n + (after.n || 0)) / 2 : n + 1, text: "", good: ["", "", ""], said: "", ...(p.paper ? { paper: p.paper } : {}), made: Date.now(), l: p.l, at: 0, fresh: true, art: [] }); jrOpen(id, "w");
  },
  "jr-over"() { jrOpen(jr.open, "f"); }, "jr-month"(d) { jr.month = shiftMonth(jr.month || monthOf(today()), +d.n); render(); },
  "jr-new"(d) { boxDone(); sheet("newpage", { f: { day: (d && d.day) || today() } }); }, "jr-date"(d) { const p = entries().find((x) => x.day === d.day); if (p) jrOpen(p.id); else ACT["jr-new"](d); },
  "jr-make"(d) { const day = S.sheet.f.day || today(); if (day > today()) return toast("That day hasn’t happened yet."); close(); if (d.v === "free") jrOpen(jrMake(day, "free")); else jrStart(day); },
  "jr-page"() { const p = cur(); if (!p) return; boxDone(); sheet("jpage", { id: jr.open, f: { title: p.title || "", day: p.day, paper: p.paper || "" } }); },
  "jr-cover"() { const c = coverOf(); sheet("cover", { set: 0, f: { t: (prefs().cover || {}).t || "", c: c.c, p: c.p, s: [...c.s] } }); },
  "cover-stk"(d) { const f = S.sheet.f; f.s = f.s.includes(d.s) ? f.s.filter((x) => x !== d.s) : f.s.length >= 5 ? f.s : [...f.s, d.s]; drawSheet(); },
  "jr-asks"() { const p = cur(); if (!p) return; delete p.kind; p.top = p.top || topFor(p.day); p.ask = p.ask || askFor(p.day); jrEdit(p); render(); },
  "jr-open"(d) { jrOpen(d.id); }, "jr-lock"() { if (S.sheet) close(); jrLock(); },
  "jr-facts"() { const p = jr.pages.get(jr.open), t = p.text.trimEnd(); p.text = `${t ? t + "\n\n" : ""}${dayFacts(p.day).join("\n")}\n`; const el = $("textarea.write"); if (el) el.value = p.text; jrEdit(p); grow(); fitPages(); if (el) el.focus(); },
  "jr-delete"() {
    const id = S.sheet.id, p = jr.pages.get(id); if (!p) return close(); const kept = { ...p, dirty: false }, there = !!items.get(id); close(); clearTimeout(jrTimer); p.dirty = false;
    bookTo({ at: "index" }, -1); jr.pages.delete(id); render(); tidy(id, new Set()).catch(() => {});
    if (there) { remove(id); toast("Page deleted", () => { jr.pages.set(id, kept); restore(id); tidy(id, photosOf(kept)).catch(() => {}); render(); }); } else toast("Page deleted");
  },
  async "code-copy"() { try { await navigator.clipboard.writeText(jr.code); toast("Copied"); } catch (e) { toast("Couldn’t copy. Write it down instead."); } },
  "jr-ask"() { const p = cur(); if (!p) return; p.turns = (p.turns || 0) + 1; p.ask = askFor(p.day, p.day === today() && roughDay(), p.turns); if (p.fresh) render(); else { jrEdit(p); render(); } },
  "code-done"() { const l = jr.codeFor; jr.code = ""; if (l) patch(l, { saved: true }); jrWant(); },
  repass() { S.sheet.pass = !S.sheet.pass; S.sheet.perr = ""; drawSheet(); },

  theme(d) { setPrefs({ theme: d.v }); applyTheme(); }, night(d) { setPrefs({ night: d.v }); applyTheme(); render(); },
  loc() {
    if (!navigator.geolocation) return toast("This phone can’t share a location.");
    navigator.geolocation.getCurrentPosition((p) => { ui.loc = [Math.round(p.coords.latitude * 10) / 10, Math.round(p.coords.longitude * 10) / 10]; saveUi(); applyTheme(); render(); }, () => toast("Your phone didn’t share a location. The guess still works."), { maximumAge: 864e5, timeout: 15000 });
  },
  unloc() { delete ui.loc; saveUi(); applyTheme(); render(); },
  "other-email"() { S.sheet.code = false; S.sheet.err = ""; drawSheet(); },
  sync() { syncNow(); render(); }, reload() { const w = navigator.serviceWorker && navigator.serviceWorker.controller; if (w) w.postMessage({ retry: true }); setTimeout(() => location.reload(), w ? 60 : 0); },
  async signout() { const x = S.sheet; await jrSave(); try { await signOut(); ui.stay = false; ui.welcomed = false; saveUi(); Object.assign(jr, { keys: {}, pages: new Map(), mine: new Map(), open: null, at: "index", code: "" }); dropPics(); pg.msgs = []; pg.left = null; try { localStorage.removeItem(PG); } catch (e) { /* nothing to clear */ } applyTheme(); toast("Signed out. This phone’s copy is cleared."); } catch (e) { x.err = e.message; } render(); },
};
const FORM = {
  quick(form) {
    const kind = form.dataset.kind, el = form.elements.q, v = el.value.trim(); if (!v) return; el.value = ""; S.drafts[kind] = ""; const id = newId(), now = Date.now();
    if (kind === "idea") { put("idea", id, { title: v, notes: "", made: now }); toast("Caught it", () => remove(id)); soonAs(() => { const el = $(`[data-key="i${id}"]`) || $('[data-key="cideas"]'); if (onScreen(el)) land(el, { color: "lilac" }); }); }
    else if (kind === "entry") { put("entry", id, { leaf: S.leaf, title: v, status: 0, made: now }); S.show = S.show === "2" || S.show === "1" ? "all" : S.show; render(); soonAs(() => { const el = $(`[data-key="e${id}"]`); if (onScreen(el)) land(el, { color: "sky" }); }); }
    else { const p = linkAfter(parseQuick(v, S.day, today()), tasks()); put("task", id, { ...p, notes: "", made: now }); toast(`Added for ${midSentence(p.date)}${p.time != null ? " at " + fmtTime(p.time) : ""}`, () => remove(id)); arrive(id, false); }
    el.focus({ preventScroll: true });
  },
  async task() {
    if (S.sheet.adding && S.sheet.f.cat === "event" && (S.sheet.mail || "").trim()) { await ACT["guest-find"](); if (!S.sheet || S.sheet.kind !== "task" || S.sheet.gerr) return; }   // an email typed but not added yet
    const x = S.sheet, f = { ...x.f, title: x.f.title.trim() }; delete f.id; if (!f.title || !f.date) return;
    f.amount = f.cat === "bill" ? num(f.amount) : null; if (f.cat === "bill") { f.time = null; f.dur = null; }
    const id = x.id || newId(), old = x.id && get(x.id);
    f.steps = (f.steps || []).map((s) => ({ i: s.i, t: s.t.trim() })).filter((s) => s.t); if (!f.steps.length || f.cat === "bill") { delete f.steps; delete f.stepOn; } if (!f.icon) delete f.icon; if (!f.color) delete f.color;
    if (f.time != null || f.cat === "bill") { delete f.afterId; delete f.after; } else if (f.afterId && f.afterId !== "~") delete f.after;
    else { delete f.afterId; f.after = String(f.after || "").trim().replace(/^after\s+/i, ""); if (!f.after) delete f.after; else if (!/^i\b/i.test(f.after)) f.after = "I " + f.after; }
    if (old && !!old.repeat !== !!f.repeat) { // turning a repeat on or off keeps the day you were looking at
      const was = isDone(old, x.day); delete f.doneOn; delete f.skip; delete f.done; delete f.stepOn;
      if (!f.repeat) { if (f.date === old.date) f.date = x.day; f.done = was; } else if (was) f.doneOn = { [f.date]: true };
    }
    if (f.cat !== "event" || !(f.guests || []).length) delete f.guests; if (f.guests && !prefs().name && (x.me || "").trim()) setPrefs({ name: x.me.trim().slice(0, 40) });
    const invited = (f.guests || []).filter((e) => !((old && old.guests) || []).includes(e)).map((e) => ((prefs().people || []).find((p) => p.e === e) || {}).n || e);
    if (f.remind == null || f.remind === "" || f.time == null) delete f.remind; else if (f.remind !== "off") f.remind = +f.remind;
    put("task", id, { ...f, made: f.made || Date.now() }); if (x.idea) remove(x.idea); if (!x.id) arrive(id); close(); toast(`${x.id ? "Saved" : `Added for ${midSentence(f.date)}`}${invited.length ? `. ${invited.length === 1 ? invited[0] : `${invited.length} people`} will get the invitation.` : ""}`);
  },
  newpage() {},
  myname(form) { setPrefs({ name: form.elements.myname.value.trim().slice(0, 40) }); syncShares(true); toast("Saved"); },
  ask(form) { pgSend(form.elements.q.value); },
  mix() {
    const f = S.sheet.f, days = []; for (let d = f.from; d <= f.to && days.length < 400; d = addDays(d, 1)) days.push(d);
    const name = f.name.trim() || mixName(f.from, f.to); mixAsk({ action: "playlist", name, ids: songsIn(logsOf("leaf.song"), days).ids }, (j, x) => { x.done = { name, n: j.n, url: j.url }; });
  },
  make() { const x = S.sheet, on = x.got && x.got.a.length, t = String((on ? x.f.fix : x.f.want) || "").trim(); if (t && !x.busy) makeIt(t, on ? x.got : null); },
  emoji() { const x = S.sheet, e = firstEmoji(x.f.emo || ""), first = $(".stickers [data-s]"); if (!e) return x.f.emo && first ? ACT["scrap-sticker"]({ s: first.dataset.s }) : toast("Type an emoji, or a word to look for"); ACT["scrap-sticker"]({ s: "e:" + e }); },
  jpage() {
    const x = S.sheet, p = jr.pages.get(x.id), f = x.f; if (!p) return close(); if (f.day > today()) return toast("That day hasn’t happened yet.");
    Object.assign(p, { title: f.title.trim().slice(0, 80), day: f.day || p.day, paper: f.paper }); const root = p.of || x.id; for (const [id, q] of jr.pages) if (q !== p && (q.of || id) === root && q.day !== p.day) { q.day = p.day; jrEdit(q); } const ti = $(".ptitle"); if (ti) ti.value = p.title; close(); jrEdit(p); render();
  },
  cover() { const x = S.sheet, f = x.f; setPrefs({ cover: { t: f.t.trim().slice(0, 24), c: f.c, p: f.p, s: f.s } }); close(); toast("New cover"); },
  line() { const x = S.sheet, t = x.f.line.trim(); if (!t) return; put("line", newId(), { text: t.slice(0, 300), made: Date.now() }); x.f.line = ""; x.n = 0; drawSheet(); const el = $("#f-line"); if (el) el.value = ""; toast("Kept for when you need it"); },
  words() {
    const x = S.sheet, t = x.f.t.trim().slice(0, 60), p = cur(); if (!t) return; if (!p) return close();
    if (!x.id) { close(); return addPiece({ k: "text", t, f: x.f.f, c: x.f.c, r: -3 }); }
    const e = p.art.find((q) => q.id === x.id); before(p); if (e) Object.assign(e, { t, f: x.f.f, c: x.f.c }); close(); artEdit(p);
  },
  idea() { const x = S.sheet, t = x.f.title.trim(); if (!t) return; const old = x.id && get(x.id); put("idea", x.id || newId(), { title: t, notes: x.f.notes || "", made: old ? old.made : Date.now() }); close(); toast("Saved"); },
  own() {
    const f = S.sheet.f, name = f.name.trim(); if (!name) return; const id = "leaf." + newId(), now = Date.now(), base = { name, order: now, made: now };
    if (f.type === "list") put("leaf", id, { ...base, what: "list", style: "notes", words: ["To do", "Doing", "Done"], one: "thing" });
    else put("leaf", id, { ...base, what: "tracker", type: f.type, ...(f.type === "yes" ? { look: f.look, color: COLORS[leaves("tracker").length % COLORS.length] } : {}), ...(f.type === "count" ? { unit: f.unit.trim(), goal: num(f.goal), step: 1, color: "sky" } : {}) });
    Object.assign(f, { name: "", unit: "", goal: "" }); drawSheet(); const el = $("#f-name"); if (el) el.value = ""; toast(`Added ${name}`);
  },
  leaf() { const x = S.sheet, f = x.f, L = get(x.id), name = f.name.trim(); if (!name) return; patch(x.id, { name, ...(L.type === "count" ? { unit: f.unit.trim(), goal: num(f.goal) } : {}), ...(L.type === "yes" ? { ask: !!f.ask } : {}) }); close(); toast("Saved"); },
  fill() { const x = S.sheet, v = logsOf(x.id)[x.day]; if (!isSet(v)) return fillHere(x, true); setLog(x.id, x.day, v, x.f.note.trim()); close(); toast("Saved"); },
  art() {
    const x = S.sheet, f = x.f, L = get(x.id); if (!L) return close();
    const was = Object.fromEntries(["who", "icon", "tint", "strung", "grid", "look", "color"].map((k) => [k, L[k]])), on = !!f.icon;
    patch(x.id, L.type === "mood" ? { who: f.who === "cat" ? undefined : f.who } : { icon: f.icon || undefined, tint: on && f.tint ? f.tint : undefined, strung: on && f.strung ? true : undefined, grid: on && f.grid && L.type === "sleep" ? true : undefined, ...(L.type === "yes" ? { look: f.look } : {}), ...(!on && f.color ? { color: f.color } : {}) });
    close(); toast("New drawings", () => patch(x.id, was));
  },
  deco() {
    const x = S.sheet, f = x.f, was = prefs().deco || {}, pick = f.icon ? { icon: f.icon, ...(f.tint ? { tint: f.tint } : {}) } : { icon: "" }, next = f.every ? { all: pick } : { ...was, [x.month]: pick };
    setPrefs({ deco: next }); close(); toast(f.every ? "Every month is decorated" : `${fmtDay(x.month, { month: "long" })} is decorated`, () => setPrefs({ deco: was }));
  },
  entry() { const x = S.sheet, t = x.f.title.trim(), old = get(x.id); if (!t) return; const row = `[data-key="e${CSS.escape(x.id)}"]`, was = ($(`${row} svg.puff`) || {}).outerHTML; patch(x.id, { ...x.f, title: t, doneOn: x.f.status === 2 ? old.doneOn || today() : null });
    if (x.f.status === 2 && (old.status || 0) !== 2) soonAs(() => { const el = $(row); if (!onScreen(el)) return; const puff = $(`${row} svg.puff`); if (puff && was) colorIn(puff, was); else hop(el, 5); burstAt(el, { color: "butter", n: 10, reach: 62 }); });
    close(); toast("Saved"); },
  job() { const x = S.sheet, name = x.f.name.trim(); if (!name) return; put("job", x.id || newId(), { ...(x.id ? get(x.id) : { made: Date.now() }), leaf: x.leaf, name, months: num(x.f.months) || null, miles: num(x.f.miles) || null }); close(); toast("Saved"); },
  did() { const x = S.sheet, f = x.f, m = x.miles ? num(f.miles) : null; if (!f.day || (!f.job && m == null)) return; const old = x.id && get(x.id); put("did", x.id || newId(), { leaf: x.leaf, job: f.job || null, day: f.day, miles: m, made: old ? old.made : Date.now() }); close(); toast("Saved"); },
  jar() { const x = S.sheet, name = x.f.name.trim(), goal = num(x.f.goal); if (!name || !(goal > 0)) return toast("Give it an amount bigger than zero."); const old = x.id && get(x.id); put("jar", x.id || newId(), { name, goal, by: x.f.by || null, made: old ? old.made : Date.now() }); close(); toast("Saved"); },
  coin() { const x = S.sheet, a = num(x.f.amount); if (!(a > 0)) return toast("Type an amount bigger than zero."); const id = newId(); put("coin", id, { jar: x.jar, amount: x.f.way === "out" ? -a : a, day: today(), made: Date.now() }); if (x.f.way !== "out") soonAs(() => { const art = $(`[data-key="J${CSS.escape(x.jar)}"] .art`); if (onScreen(art)) coinIn(art); }); close(); toast(x.f.way === "out" ? "Taken out" : "In the jar", () => remove(id)); },
  async spotter(form) {
    const x = S.sheet, code = form.elements.scode.value.trim(); if (!code) return; x.serr = ""; x.sbusy = true; setPrefs({ spotter: code }); delete ui.spot; drawSheet();
    if (SPOT.busy) await SPOT.busy; await pullSpotter(true); x.sbusy = false;
    if (SPOT.err) { x.serr = SPOT.err; SPOT.err = ""; setPrefs({ spotter: "" }); delete ui.spot; spotFill(); }
    else { for (const id of ["leaf.sleep", "leaf.gym"]) if (!get(id) || get(id).away) addLeaf(id); toast("Linked. Your workouts and sleep are in."); }
    render(); if (S.sheet === x) drawSheet();
  },
  async tally(form) {
    const x = S.sheet, code = form.elements.tcode.value.trim(); if (!code) return; x.terr = ""; x.tbusy = true; setPrefs({ tally: code }); delete ui.due; drawSheet();
    if (TALLY.busy) await TALLY.busy; await pullTally(true); x.tbusy = false;
    if (TALLY.err) { x.terr = TALLY.err; TALLY.err = ""; setPrefs({ tally: "" }); } else toast("Linked. Tally’s due dates are on your calendar.");
    render(); if (S.sheet === x) drawSheet();
  },
  async email(form) { const x = S.sheet; x.email = form.elements.email.value.trim(); await wait(x, async () => { await CLOUD.sendCode(x.email); x.code = true; }); if (x.code && S.sheet === x) $("#f-code").focus(); },
  async code(form) { const x = S.sheet, c = form.elements.code.value.replace(/\D/g, ""); await wait(x, async () => { await CLOUD.verify(x.email, c); x.code = false; await syncNow(); applyTheme(); }); render(); },

  async "lock-new"(form) {
    const a = form.elements.p1.value, b = form.elements.p2.value; jr.err = a.length < 8 ? "That’s a bit short. Use at least 8 characters." : a !== b ? "Those two don’t match. Try again." : "";
    if (jr.err) return render();
    await busy(jr, async () => { const { data, key, code } = await makeLock(a), id = "lock." + newId(); put("lock", id, { ...data, made: Date.now() }); jr.keys[id] = key; jr.code = code; jr.codeFor = id; });
  },
  async unlock(form) {
    const secret = form.elements.pw.value, stay = form.elements.stay.checked; jr.err = "";
    await busy(jr, async () => {
      for (const l of locks()) {
        const key = await openLock(l, secret); if (!key) continue; jr.keys[l.id] = key;
        if (stay) await keyRing.set(l.id, key).catch(() => {});
        // The code was never marked as saved, so make a new one while we can.
        if (!l.saved) { const f = await freshCode(l, secret); if (f) { patch(l.id, { code: f.data.code }); jr.code = f.code; jr.codeFor = l.id; } }
      }
      if (isOpen()) { jr.at = "cover"; jr.open = null; ui.stay = stay; saveUi(); const pw = $("#pw"); if (pw) pw.value = ""; } else jr.err = "That doesn’t open it. Check the passphrase and try again.";
    });
    if (isOpen()) { await readPages(); if (!jr.code) jrWant(); else render(); } else { const pw = $("#pw"); if (pw) pw.select(); }
  },
  async repass(form) {
    const x = S.sheet, now = form.elements.o1.value, next = form.elements.n1.value; x.perr = "";
    await busy(x, async () => {
      let done = 0; for (const l of locks()) { const d = await changePass(l, now, next); if (d) { patch(l.id, { pass: d.pass }); done++; } }
      if (done) { x.pass = false; toast("Passphrase changed"); } else x.perr = "That isn’t the passphrase or the recovery code.";
    });
  },
};
async function wait(x, fn) { x.busy = true; x.err = ""; drawSheet(); try { await fn(); } catch (e) { x.err = /fetch|network|load failed/i.test(e.message) ? "Can’t reach the server. Check your connection and try again." : /signups? not allowed/i.test(e.message) ? "Almanac isn’t open to new people yet. Check that this is the email you signed up with." : e.message; } x.busy = false; if (S.sheet === x) drawSheet(); }

/* ---------- listening ---------- */
document.addEventListener("click", (e) => { const b = e.target.closest("[data-act]"); if (b && !b.disabled && ACT[b.dataset.act]) ACT[b.dataset.act](b.dataset); });
document.addEventListener("submit", (e) => { e.preventDefault(); FORM[e.target.dataset.form](e.target); });
const noteTimers = {};
document.addEventListener("input", (e) => {
  const t = e.target, d = t.dataset;
  if (d.draft) { S.drafts[d.draft] = t.value; return; }
  if (d.note === "leaf.song" && ANY.test(t.value)) { clearTimeout(noteTimers[d.note + d.day]); takeSong(d.day, t.value); return; }
  if (d.note) { grow(); clearTimeout(noteTimers[d.note + d.day]); noteTimers[d.note + d.day] = setTimeout(() => setLog(d.note, d.day, t.value.trim() ? t.value : null), 500); return; }
  if (d.box) { const p = cur(), e = p && p.art.find((x) => x.id === d.box); if (e) { e.t = t.value; fitBox(); boxGrow(e); jrEdit(p); } return; }
  if (d.jr === "title") { const p = jr.pages.get(jr.open); if (p) { p.title = t.value; jrEdit(p); } return; }
  if (d.jr) { const p = jr.pages.get(jr.open); if (!p) return; if (d.jr === "text") { followText(p, p.text || "", t.value); p.text = t.value; } else if (d.jr === "said") { p.said = t.value; if (!p.ask) p.ask = askFor(p.day); grow(); fitPages(); return jrEdit(p); } else { p.good = [...(p.good || ["", "", ""])]; p.good[+d.i] = t.value; } if (d.jr === "text") { grow(); fitPages(); } jrEdit(p); return; }
  if (d.step && S.sheet) { const s = (S.sheet.f.steps || []).find((q) => q.i === d.step); if (s) s.t = t.value; return; }
  if (d.guest && S.sheet) { S.sheet.mail = t.value; return; } if (d.me && S.sheet) { S.sheet.me = t.value; return; }
  if (d.wait && S.sheet) { S.sheet.keep = { ...(S.sheet.keep || {}), [d.wait]: !t.checked }; return; }
  const x = S.sheet; if (x && t.name === "email") x.email = t.value;
  if (x && x.f && t.name && t.closest(".sheet")) { x.f[t.name] = d.bool ? t.checked : d.as === "time" ? fromHhmm(t.value) : t.value; if (d.live || d.bool) drawSheet(); }
});
document.addEventListener("change", (e) => { const d = e.target.dataset;
  if (e.target.id === "scrap-file") { const f = e.target.files && e.target.files[0]; e.target.value = ""; addPhoto(f); return; }
  if (d.withremind) { const v = e.target.value, id = d.withremind; put("with", id, { ...(get(id) || { made: Date.now() }), remind: v === "" ? null : v === "off" ? v : +v }); return; }
  if (d.remind) { const v = e.target.value; setPrefs({ remind: { ...remindOf(prefs()), [d.remind]: d.remind === "bills" ? !!v : v === "" ? null : +v } }); return; } if (d.note && !(d.note === "leaf.song" && ANY.test(e.target.value))) { clearTimeout(noteTimers[d.note + d.day]); setLog(d.note, d.day, e.target.value.trim() ? e.target.value : null); } if (d.jr) jrSave(); });
document.addEventListener("keydown", (e) => {
  if (e.target.dataset && e.target.dataset.send && e.key === "Enter" && !e.shiftKey) { e.preventDefault(); return e.target.form.requestSubmit(); }
  if (e.target.id === "box-edit") { if (e.key === "Escape") { boxDone(); render(); } return; }
  const el = !S.sheet && e.target.closest ? e.target.closest(".spage [data-el]") : null, p = cur();
  if (el && p) {   // either page by keyboard: Enter picks a thing (and writes in a text box), the arrows move it
    const it = p.art.find((x) => x.id === el.dataset.el), step = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key]; if (!it) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (A.sel === it.id && it.k === "box") return ACT["el-words"](); A.sel = A.sel === it.id ? null : it.id; render(); }
    else if ((e.key === "Delete" || e.key === "Backspace") && A.sel === it.id) { e.preventDefault(); ACT["el-del"](); }
    else if (step && A.sel === it.id) { e.preventDefault(); before(p); const s = spotOf(it), u = geo(pageOf(it)).u; putAt(it, s.x + step[0] * u, s.y + step[1] * u); artEdit(p); const n = nodeOf(it.id); if (n) n.focus(); }
    return;
  }
  if (!S.sheet && S.tab === "journal" && isOpen() && !typing()) { if (e.key === "ArrowRight" || e.key === "ArrowLeft") return ACT["jr-turn"]({ n: e.key === "ArrowRight" ? 1 : -1 }); }
  if (!S.sheet) return; if (e.key === "Escape") return ACT.shade();
  if (e.key === "Enter" && e.target.dataset.guest) { e.preventDefault(); ACT["guest-find"](); return; }
  if (e.key === "Enter" && e.target.dataset.step) { e.preventDefault(); if ((S.sheet.f.steps || []).length < 20) ACT["step-add"](); return; }
  if (e.key === "Tab") { const f = [...document.querySelectorAll(".sheet :is(button,input,select,textarea):not([disabled])")], i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
});

/* ---------- starting up, and coming back ---------- */
const typing = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };
async function wake() { // opened again: a new day, sunset, the other device's changes, a new version
  if (S.seen !== today()) { if (S.day === S.seen) S.day = today(); if (S.pick === S.seen) S.pick = today(); S.seen = today(); }
  await load(); spotFill();
  if (!typing() && !S.sheet) applyTheme();
  render(); syncNow(); PUSH.soon(); tallySoon(); if (S.sheet && S.sheet.kind === "mix" && !S.sheet.busy) mixLook();
  fetch("version.json?t=" + Date.now(), { cache: "no-store" }).then((r) => r.json()).then((j) => { if (j.version !== __VERSION__ && S.update !== j.version) { S.update = j.version; render(); } }).catch(() => {});
}
const tallySoon = () => { for (const pull of [pullTally, pullSpotter]) pull().then((moved) => { if (moved) { render(); PUSH.soon(); } }); };
onChange((remote) => {
  if (!remote && jr.saving && jr.saving === jr.open && S.tab === "journal" && jr.at === "page") { soon(); return PUSH.soon(); }   // the page on screen, just saved: it already looks like this
  if (remote) { applyTheme(); spotFill(); tallySoon(); } else soon(); render(); if (isOpen()) readPages(); PUSH.soon();
});
SHARE.moved = () => { render(); PUSH.soon(); if (S.sheet && ["task", "guest", "settings"].includes(S.sheet.kind)) drawSheet(); };
onSync(() => { if (sync.state === "ok") syncShares(); if (S.sheet && S.sheet.kind === "settings") drawSheet(); const held = stuck().length; if (sync.state === "lost" || (sync.state === "ok" && retryPics()) || held !== S.held) { S.held = held; render(); } });
document.addEventListener("visibilitychange", async () => {
  if (document.hidden) { awaySince = Date.now(); jrSave(); return; }
  if (isOpen() && !ui.stay && awaySince && Date.now() - awaySince > 120000) await jrLock(true);
  wake();
});
addEventListener("pagehide", () => { jrSave(); });
addEventListener("online", () => syncNow());
addEventListener("hashchange", () => { const h = location.hash.slice(1); if (h.startsWith("spotify=")) { go(h); if (S.sheet && S.sheet.kind === "mix") mixLook(); } });
setInterval(() => { if (document.hidden) return; if (S.seen !== today()) wake(); else render(); syncNow(); }, 60000);
if (history.state) history.replaceState(null, "");
readLayout(); applyTheme(); pgLoad();
watchDrag({
  start: (day) => (day === today() ? Math.min(1380, Math.ceil(nowMin() / 15) * 15) : 540), redraw: render,
  drop({ id, day, date, time }) {
    const t = get(id); if (!t) return render(); const to = time === undefined ? t.time ?? null : time;
    const undo = move([{ id, from: day, date, time: to }]); render();
    toast(`${t.title}: ${date === day ? (to == null ? "any time" : fmtTime(to)) : `${midSentence(date)}${to == null ? "" : " at " + fmtTime(to)}`}${t.repeat ? ", just this once" : ""}`, undo);
  },
});
/** The app is on the screen: the way back to the last version isn't needed, and this one is worth keeping. */
function up() {
  window.almanacUp = true; clearTimeout(window.almanacWait); try { sessionStorage.removeItem("almanac.again"); } catch (e) { /* only used when it doesn't open */ }
  const mark = document.documentElement.dataset.try, w = mark && navigator.serviceWorker && navigator.serviceWorker.controller; if (w) w.postMessage({ opened: mark });
}
wake().then(() => { if ($(".nav") || $(".book")) up(); }).then(jrStay).then(() => go(location.hash.slice(1)));
watchLayout(() => { jr.z = 1; render(); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(render);
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
// The service worker keeps the app opening with no signal and shows reminders. It's told where the server is in its own address.
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "127.0.0.1")) {
  navigator.serviceWorker.register("sw.js?u=" + encodeURIComponent(__URL__)).then((r) => PUSH.init(r)).then(() => { if (S.sheet && S.sheet.kind === "settings") drawSheet(); }).catch(() => {});
  navigator.serviceWorker.addEventListener("message", (e) => { if (e.data && e.data.go) go(e.data.go); });
}
