import { addDays, fmtTime, fromHhmm, midSentence, monthDays, monthOf, nowMin, shiftMonth, today } from "./dates.js";
import { catchUp, isDone, leftOver, parseQuick } from "./plan.js";
import { all, disk, get, items, keyRing, load, logsOf, newId, onChange, patch, put, remove, restore, saveUi, setPrefs, ui } from "./store.js";
import { ic } from "./icons.js";
import { applyTheme } from "./theme.js";
import { lay, readLayout, watchLayout } from "./layout.js";
import { CLOUD } from "./cloud.js";
import { onSync, run as syncNow, signOut, soon, sync } from "./sync.js";
import { morph } from "./morph.js";
import { COLORS, isSet, presetOf } from "./trackers.js";
import { changePass, freshCode, makeLock, openLock, seal, unseal } from "./lock.js";
import { $, S, bubble, btn, esc } from "./ui.js";
import { dayFacts, leaves, tasks } from "./views/parts.js";
import { todayView } from "./views/today.js";
import { calendarView } from "./views/calendar.js";
import { didsOf, milesNow, pagesView } from "./views/pages.js";
import { isOpen, journalView, locks } from "./views/journal.js";
import { SHEETS } from "./views/sheets.js";

/* ---------- drawing the page ---------- */
const VIEWS = { today: todayView, calendar: calendarView, pages: pagesView, journal: journalView };
const TABS = [["today", "sun", "Today"], ["calendar", "cal", "Calendar"], ["pages", "pages", "Pages"], ["journal", "book", "Journal"]];
function render() {
  const v = VIEWS[S.tab](), notes = [];
  if (S.update) notes.push(bubble("A new version is ready.", btn("reload", "Update"), "Update"));
  if (!disk.ok) notes.push('<p class="err" role="alert">This phone isn’t letting Almanac save. Free up some storage, and don’t close the app until this goes away.</p>');
  if (sync.state === "lost") notes.push(`<p class="err">You’re signed out, so changes stay on this phone. ${btn("settings", "Sign in", "quiet")}</p>`);
  const head = `<div class="headblock">${v.head}</div>${notes.length ? `<div class="notes">${notes.join("")}</div>` : ""}`;
  // Open like a book, the top of the page belongs to the left side and the right side starts level with it.
  const body = v.full ? `${head}<div class="full">${v.full}</div>`
    : lay === "one" ? `${head}<div class="pane">${v.left}</div>${v.right ? `<div class="pane">${v.right}</div>` : ""}`
    : `<div class="spread"><div class="pane">${head}${v.left}</div><div class="pane">${v.right}</div></div>`;
  const tab = ([id, icon, name]) => `<button type="button" class="tab t-${id}" data-act="tab" data-tab="${id}"${S.tab === id ? ' aria-current="page"' : ""}><span>${ic(icon, 21)}</span>${name}</button>`;
  morph($("#app"), `<main class="page ${v.cls || ""}" data-key="${S.tab}${S.leaf && S.tab === "pages" ? S.leaf : ""}${S.tab === "journal" ? S.jr.open || "" : ""}">${body}</main>
    <nav class="nav" data-key="nav" aria-label="Sections">${TABS.slice(0, 2).map(tab).join("")}<button type="button" class="add" data-act="new" aria-label="Add something">${ic("plus", 26, 3)}</button>${TABS.slice(2).map(tab).join("")}</nav>`);
  S.popped = ""; grow(); clearPill();
  if (S.sheet) drawSheet();
}
/** Closed Duo: a block that would start just above the bottom of the clock pill starts below it instead, at full width. */
function clearPill() {
  if (!document.documentElement.hasAttribute("data-fold")) return;
  for (const el of document.querySelectorAll(".page > *, :is(.pane, .full, .notes, .group, .todos, .jobs, .jarlist) > *")) {
    const y = el.getBoundingClientRect().top + scrollY;
    if (y >= 250) break;
    if (y > 204) el.classList.add("under");
  }
}
/** Writing areas grow with what's in them, so there's never a scroll box inside the page. */
function grow() { for (const t of document.querySelectorAll("textarea.write, textarea.words")) { t.style.height = "auto"; t.style.height = t.scrollHeight + 4 + "px"; } }

/* ---------- sheets ---------- */
let opener = null;
const NAMES = { task: "To-do", idea: "Idea", track: "Tracker", gallery: "Pages", leaf: "Page settings", entry: "List item", job: "Keeping up", did: "Log", jar: "Savings jar", coin: "Money", paige: "pAIge", settings: "Settings" };
function sheet(kind, x = {}) {
  if (!S.sheet) opener = document.activeElement;
  S.sheet = { kind, ...x, was: x.f && JSON.stringify(x.f) }; drawSheet(true);
}
function drawSheet(fresh) {
  const el = $("#sheet"), x = S.sheet; if (!x) { morph(el, ""); document.body.classList.remove("held"); return; }
  morph(el, `<div class="shade" data-act="shade" data-key="shade"></div><section class="sheet" data-key="sheet-${x.kind}" role="dialog" aria-modal="true" aria-label="${NAMES[x.kind]}" tabindex="-1">${SHEETS[x.kind](x)}</section>`);
  document.body.classList.add("held"); grow();
  if (fresh) { const box = $(".sheet", el), first = x.f && !x.id && $("input", box); box.scrollTop = 0; (first && x.kind !== "gallery" ? first : box).focus({ preventScroll: true }); }
}
function close() { S.sheet = null; drawSheet(); if (opener && opener.isConnected) opener.focus({ preventScroll: true }); opener = null; }
function toast(text, undo) {
  const el = $("#toast"); clearTimeout(toast.t); toast.undo = undo;
  el.innerHTML = `<div><span>${esc(text)}</span>${undo ? '<button type="button" data-act="undo">Undo</button>' : ""}</div>`;
  toast.t = setTimeout(() => { el.innerHTML = ""; }, undo ? 7000 : 3500);
}

/* ---------- moving around ---------- */
const topOf = () => scrollTo(0, 0);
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
      const nid = newId(), { skip, doneOn, ...one } = data; patch(id, { skip: { ...(skip || {}), [m.from]: true } });
      put("task", nid, { ...one, repeat: "", date: m.date, time: m.time, made: Date.now() }); undo.push(() => { patch(id, { skip: skip || {} }); remove(nid); });
    } else { patch(id, { date: m.date, time: m.time }); undo.push(() => patch(id, { date: t.date, time: t.time })); }
  }
  return () => undo.forEach((f) => f());
}
const hide = (k) => { const t = today(); ui.hide = { ...(ui.hide && ui.hide.day === t ? ui.hide : {}), day: t, [k]: true }; saveUi(); render(); };

/* ---------- pages ---------- */
const logId = (leaf, day) => `log.${leaf}.${day}`;
function setLog(leaf, day, v) { const id = logId(leaf, day); if (isSet(v)) put("log", id, { leaf, day, v }); else if (get(id)) remove(id); }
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
  const seen = new Set(); let moved = false;
  for (const x of [...items.values()]) {
    if (x.kind !== "page" || x.deleted) continue; seen.add(x.id);
    const key = jr.keys[x.data.l], have = jr.pages.get(x.id); if (!key || (have && (have.at >= x.at || have.dirty))) continue;
    try { const p = await unseal(key, x.id, x.data); if (!jr.keys[x.data.l]) return; jr.pages.set(x.id, { ...p, l: x.data.l, at: x.at }); moved = true; } catch (e) { /* a damaged page stays closed rather than stopping the rest */ }
  }
  for (const [id, p] of [...jr.pages]) if (!seen.has(id) && !p.fresh && !p.dirty) { jr.pages.delete(id); if (jr.open === id) jr.open = null; moved = true; }
  if (moved) render();
}
function jrSay(text) { jr.state = text; const el = $("#jr-state"); if (el) el.textContent = text; }
function jrEdit(p) { p.dirty = true; jrSay("Saving…"); clearTimeout(jrTimer); jrTimer = setTimeout(jrSave, 700); }
function jrSave() {
  clearTimeout(jrTimer);
  jrLine = jrLine.then(async () => {
    for (const [id, p] of jr.pages) {
      if (!p.dirty) continue; p.dirty = false; p.fresh = false;
      const key = jr.keys[p.l]; if (!key) continue;
      const locked = await seal(key, id, { day: p.day, text: p.text, good: p.good, made: p.made });
      put("page", id, { l: p.l, ...locked }); p.at = items.get(id).at; if (!p.dirty) jrSay("Saved");
    }
  }).catch(() => jrSay("Couldn’t save. Keep this page open and try again."));
  return jrLine;
}
function jrOpen(id) { jrDrop(); jr.open = id; jr.state = ""; render(); topOf(); }
function jrDrop() { const p = jr.pages.get(jr.open); if (p && p.fresh && !p.dirty) jr.pages.delete(jr.open); } // opened but never written in
function jrStart(day) {
  const old = [...jr.pages].find(([, p]) => p.day === day); if (old) return jrOpen(old[0]);
  const id = newId(), l = locks().map((x) => x.id).find((x) => jr.keys[x]); jrDrop();
  jr.pages.set(id, { day, text: "", good: ["", "", ""], made: Date.now(), l, at: 0, fresh: true }); jr.open = id; jr.state = ""; render(); topOf();
}
async function jrLock(quiet) {
  await jrSave(); jr.keys = {}; jr.pages = new Map(); jr.open = null; jr.state = ""; jr.err = ""; jr.code = "";
  if (ui.stay) { ui.stay = false; saveUi(); } keyRing.clear().catch(() => {}); render(); if (!quiet) toast("Locked");
}
async function jrStay() { if (!ui.stay || isOpen()) return; for (const l of locks()) { try { const k = await keyRing.get(l.id); if (k) jr.keys[l.id] = k; } catch (e) { /* ask for the passphrase instead */ } } if (isOpen()) { render(); readPages(); } }
/** Runs something slow and says so on the button. Two frames first, so the screen shows it before the phone gets busy. */
async function busy(x, fn) { x.busy = true; render(); await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); try { await fn(); } finally { x.busy = false; render(); } }

/* ---------- what each button does ---------- */
const ACT = {
  tab(d) {
    const same = S.tab === d.tab; S.tab = d.tab; if (S.leaf) { S.leaf = null; history.replaceState(null, ""); }
    if (d.tab === "today") S.day = today(); if (d.tab === "calendar" && !same) { S.day = today(); S.month = monthOf(S.day); }
    render(); topOf();
  },
  back() { if (history.state && history.state.leaf) history.back(); else { S.leaf = null; render(); topOf(); } },
  day(d) { S.day = d.day; if (S.tab === "calendar") S.month = monthOf(d.day); render(); },
  mode(d) { S.mode = d.v; if (d.v === "month") S.month = monthOf(S.day); render(); },
  move(d) {
    if (S.mode === "week") { S.day = addDays(S.day, 7 * d.n); S.month = monthOf(S.day); }
    else { S.month = shiftMonth(S.month, +d.n); S.day = S.month === monthOf(today()) ? today() : `${S.month}-01`; }
    render();
  },
  tick(d) {
    const t = get(d.id); if (!t) return; const was = isDone(t, d.day); if (!was) S.popped = t.id + d.day;
    if (t.repeat) { const on = { ...(t.doneOn || {}) }; if (was) delete on[d.day]; else on[d.day] = true; patch(t.id, { doneOn: on }); } else patch(t.id, { done: !was });
  },
  new() {
    if (S.tab === "journal" && isOpen()) return jrStart(today());
    if (S.tab === "pages" && (!S.leaf || S.leaf === "ideas")) return sheet("idea", { f: { title: "", notes: "" } });
    if (S.tab === "pages" && S.leaf === "leaf.jars") return ACT["jar-new"]();
    if (S.tab === "pages" && S.leaf === "leaf.bills") return ACT["bill-new"]();
    sheet("task", { f: blank() });
  },
  "new-on"(d) { sheet("task", { f: blank({ date: d.day }) }); },
  "bill-new"() { sheet("task", { f: blank({ cat: "bill", repeat: "monthly", date: S.pmonth === monthOf(today()) ? today() : `${S.pmonth}-01` }) }); },
  edit(d) { const t = get(d.id); if (t) sheet("task", { id: t.id, day: d.day, wasRepeat: !!t.repeat, f: blank(t) }); },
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
  close, settings() { sheet("settings"); }, paige() { sheet("paige"); }, gallery() { ui.welcomed = true; saveUi(); sheet("gallery", { f: { name: "", type: "yes", look: "vine", unit: "", goal: "" } }); },
  welcomed() { ui.welcomed = true; saveUi(); render(); },
  shade() { const x = S.sheet; if (x.f && x.kind !== "gallery" && JSON.stringify(x.f) !== x.was) return toast("Save it, or tap the X to leave without saving."); close(); },
  shift() { const t = today(), list = catchUp(tasks(), t, nowMin()).map((m) => ({ ...m, from: t })); if (S.sheet) close(); const u = move(list), over = list.filter((m) => m.date !== t).length; toast(over ? `Shifted. ${over} moved to tomorrow.` : "Shifted the rest of today", u); },
  bring() { const t = today(), old = leftOver(tasks(), t), u = move(old.map((k) => ({ id: k.id, date: t, time: null, from: k.date }))); toast(old.length === 1 ? "Moved to today" : `Moved ${old.length} to today`, u); },
  hide(d) { hide(d.k); },
  undo() { const u = toast.undo; $("#toast").innerHTML = ""; if (u) u(); },

  leaf(d) { openLeaf(d.id); },
  track(d) { sheet("track", { id: d.id, day: d.day }); },
  "log-yes"(d) { setLog(d.id, d.day, logsOf(d.id)[d.day] ? null : true); },
  log(d) { const L = get(d.id), v = L.type === "mood" ? d.v : d.v === "" ? null : +d.v; setLog(d.id, d.day, logsOf(d.id)[d.day] === v ? null : v); },
  bump(d) {
    const L = get(d.id), v = logsOf(d.id)[d.day], n = +d.n; let x;
    if (!isSet(v)) { if (L.type === "sleep") x = L.goal || 8; else if (n > 0) x = n; else return; } else x = Math.max(0, Math.min(L.type === "sleep" ? 24 : 99999, Math.round((v + n) * 100) / 100));
    setLog(d.id, d.day, x);
  },
  "pick-day"(d) { if (d.day > today()) return; S.pick = d.day; S.pmonth = monthOf(d.day); render(); },
  "pick-move"(d) { const x = addDays(S.pick, +d.n); if (x > today()) return; S.pick = x; S.pmonth = monthOf(x); render(); },
  pmonth(d) { S.pmonth = shiftMonth(S.pmonth, +d.n); S.pick = S.pmonth === monthOf(today()) ? today() : monthDays(S.pmonth).pop(); render(); },
  show(d) { S.show = d.v; render(); },
  "leaf-add"(d) { addLeaf(d.id); }, "leaf-back"(d) { patch(d.id, { away: false, order: Date.now() }); },
  "leaf-away"(d) { const L = get(d.id); patch(d.id, { away: true }); if (S.sheet && S.sheet.kind === "leaf") { close(); if (S.leaf === d.id) ACT.back(); } toast(`${L.name} is put away`, () => patch(d.id, { away: false })); },
  "leaf-set"(d) { const L = get(d.id); sheet("leaf", { id: L.id, f: { name: L.name, unit: L.unit || "", goal: L.goal ?? "", look: L.look || "doodle", color: L.color || "" } }); },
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

  "jr-today"() { jrStart(today()); }, "jr-yesterday"() { jrStart(addDays(today(), -1)); },
  "jr-open"(d) { jrOpen(d.id); }, "jr-close"() { jrSave(); jrDrop(); jr.open = null; render(); topOf(); }, "jr-lock"() { if (S.sheet) close(); jrLock(); },
  "jr-facts"() { const p = jr.pages.get(jr.open), t = p.text.trimEnd(); p.text = `${t ? t + "\n\n" : ""}${dayFacts(p.day).join("\n")}\n`; const el = $("textarea.write"); if (el) el.value = p.text; jrEdit(p); grow(); if (el) el.focus(); },
  "jr-delete"() { const id = jr.open, p = jr.pages.get(id), kept = { ...p }; jr.pages.delete(id); jr.open = null; if (items.get(id)) { remove(id); toast("Page deleted", () => { jr.pages.set(id, kept); restore(id); render(); }); } else render(); },
  async "code-copy"() { try { await navigator.clipboard.writeText(jr.code); toast("Copied"); } catch (e) { toast("Couldn’t copy. Write it down instead."); } },
  "code-done"() { const l = jr.codeFor; jr.code = ""; if (l) patch(l, { saved: true }); render(); },
  repass() { S.sheet.pass = !S.sheet.pass; S.sheet.perr = ""; drawSheet(); },

  theme(d) { setPrefs({ theme: d.v }); applyTheme(); }, night(d) { setPrefs({ night: d.v }); applyTheme(); render(); },
  loc() {
    if (!navigator.geolocation) return toast("This phone can’t share a location.");
    navigator.geolocation.getCurrentPosition((p) => { ui.loc = [Math.round(p.coords.latitude * 10) / 10, Math.round(p.coords.longitude * 10) / 10]; saveUi(); applyTheme(); render(); }, () => toast("Your phone didn’t share a location. The guess still works."), { maximumAge: 864e5, timeout: 15000 });
  },
  unloc() { delete ui.loc; saveUi(); applyTheme(); render(); },
  "other-email"() { S.sheet.code = false; S.sheet.err = ""; drawSheet(); },
  sync() { syncNow(); render(); }, reload() { location.reload(); },
  async signout() { const x = S.sheet; await jrSave(); try { await signOut(); ui.stay = false; ui.welcomed = false; saveUi(); Object.assign(jr, { keys: {}, pages: new Map(), open: null, code: "" }); applyTheme(); toast("Signed out. This phone’s copy is cleared."); } catch (e) { x.err = e.message; } render(); },
};
const FORM = {
  quick(form) {
    const kind = form.dataset.kind, el = form.elements.q, v = el.value.trim(); if (!v) return; el.value = ""; S.drafts[kind] = ""; const id = newId(), now = Date.now();
    if (kind === "idea") { put("idea", id, { title: v, notes: "", made: now }); toast("Caught it", () => remove(id)); }
    else if (kind === "entry") { put("entry", id, { leaf: S.leaf, title: v, status: 0, made: now }); S.show = S.show === "2" || S.show === "1" ? "all" : S.show; render(); }
    else { const p = parseQuick(v, S.day, today()); put("task", id, { ...p, notes: "", made: now }); toast(`Added for ${midSentence(p.date)}${p.time != null ? " at " + fmtTime(p.time) : ""}`, () => remove(id)); }
    el.focus({ preventScroll: true });
  },
  task() {
    const x = S.sheet, f = { ...x.f, title: x.f.title.trim() }; delete f.id; if (!f.title || !f.date) return;
    f.amount = f.cat === "bill" ? num(f.amount) : null; if (f.cat === "bill") { f.time = null; f.dur = null; }
    const id = x.id || newId(), old = x.id && get(x.id);
    if (old && !!old.repeat !== !!f.repeat) { // turning a repeat on or off keeps the day you were looking at
      const was = isDone(old, x.day); delete f.doneOn; delete f.skip; delete f.done;
      if (!f.repeat) { if (f.date === old.date) f.date = x.day; f.done = was; } else if (was) f.doneOn = { [f.date]: true };
    }
    put("task", id, { ...f, made: f.made || Date.now() }); if (x.idea) remove(x.idea); close(); toast(x.id ? "Saved" : `Added for ${midSentence(f.date)}`);
  },
  idea() { const x = S.sheet, t = x.f.title.trim(); if (!t) return; const old = x.id && get(x.id); put("idea", x.id || newId(), { title: t, notes: x.f.notes || "", made: old ? old.made : Date.now() }); close(); toast("Saved"); },
  own() {
    const f = S.sheet.f, name = f.name.trim(); if (!name) return; const id = "leaf." + newId(), now = Date.now(), base = { name, order: now, made: now };
    if (f.type === "list") put("leaf", id, { ...base, what: "list", style: "notes", words: ["To do", "Doing", "Done"], one: "thing" });
    else put("leaf", id, { ...base, what: "tracker", type: f.type, ...(f.type === "yes" ? { look: f.look, color: COLORS[leaves("tracker").length % COLORS.length] } : {}), ...(f.type === "count" ? { unit: f.unit.trim(), goal: num(f.goal), step: 1, color: "sky" } : {}) });
    Object.assign(f, { name: "", unit: "", goal: "" }); drawSheet(); const el = $("#f-name"); if (el) el.value = ""; toast(`Added ${name}`);
  },
  leaf() { const x = S.sheet, f = x.f, L = get(x.id), name = f.name.trim(); if (!name) return; patch(x.id, { name, ...(L.type === "count" ? { unit: f.unit.trim(), goal: num(f.goal) } : {}), ...(L.type === "yes" ? { look: f.look } : {}), ...(f.color ? { color: f.color } : {}) }); close(); toast("Saved"); },
  entry() { const x = S.sheet, t = x.f.title.trim(), old = get(x.id); if (!t) return; patch(x.id, { ...x.f, title: t, doneOn: x.f.status === 2 ? old.doneOn || today() : null }); close(); toast("Saved"); },
  job() { const x = S.sheet, name = x.f.name.trim(); if (!name) return; put("job", x.id || newId(), { ...(x.id ? get(x.id) : { made: Date.now() }), leaf: x.leaf, name, months: num(x.f.months) || null, miles: num(x.f.miles) || null }); close(); toast("Saved"); },
  did() { const x = S.sheet, f = x.f, m = x.miles ? num(f.miles) : null; if (!f.day || (!f.job && m == null)) return; const old = x.id && get(x.id); put("did", x.id || newId(), { leaf: x.leaf, job: f.job || null, day: f.day, miles: m, made: old ? old.made : Date.now() }); close(); toast("Saved"); },
  jar() { const x = S.sheet, name = x.f.name.trim(), goal = num(x.f.goal); if (!name || !(goal > 0)) return toast("Give it an amount bigger than zero."); const old = x.id && get(x.id); put("jar", x.id || newId(), { name, goal, by: x.f.by || null, made: old ? old.made : Date.now() }); close(); toast("Saved"); },
  coin() { const x = S.sheet, a = num(x.f.amount); if (!(a > 0)) return toast("Type an amount bigger than zero."); const id = newId(); put("coin", id, { jar: x.jar, amount: x.f.way === "out" ? -a : a, day: today(), made: Date.now() }); close(); toast(x.f.way === "out" ? "Taken out" : "In the jar", () => remove(id)); },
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
      if (isOpen()) { ui.stay = stay; saveUi(); const pw = $("#pw"); if (pw) pw.value = ""; } else jr.err = "That doesn’t open it. Check the passphrase and try again.";
    });
    if (isOpen()) { await readPages(); render(); } else { const pw = $("#pw"); if (pw) pw.select(); }
  },
  async repass(form) {
    const x = S.sheet, now = form.elements.o1.value, next = form.elements.n1.value; x.perr = "";
    await busy(x, async () => {
      let done = 0; for (const l of locks()) { const d = await changePass(l, now, next); if (d) { patch(l.id, { pass: d.pass }); done++; } }
      if (done) { x.pass = false; toast("Passphrase changed"); } else x.perr = "That isn’t the passphrase or the recovery code.";
    });
  },
};
async function wait(x, fn) { x.busy = true; x.err = ""; drawSheet(); try { await fn(); } catch (e) { x.err = /fetch|network|load failed/i.test(e.message) ? "Can’t reach the server. Check your connection and try again." : e.message; } x.busy = false; if (S.sheet === x) drawSheet(); }

/* ---------- listening ---------- */
document.addEventListener("click", (e) => { const b = e.target.closest("[data-act]"); if (b && !b.disabled && ACT[b.dataset.act]) ACT[b.dataset.act](b.dataset); });
document.addEventListener("submit", (e) => { e.preventDefault(); FORM[e.target.dataset.form](e.target); });
const noteTimers = {};
document.addEventListener("input", (e) => {
  const t = e.target, d = t.dataset;
  if (d.draft) { S.drafts[d.draft] = t.value; return; }
  if (d.note) { grow(); clearTimeout(noteTimers[d.note + d.day]); noteTimers[d.note + d.day] = setTimeout(() => setLog(d.note, d.day, t.value.trim() ? t.value : null), 500); return; }
  if (d.jr) { const p = jr.pages.get(jr.open); if (!p) return; if (d.jr === "text") p.text = t.value; else { p.good = [...(p.good || ["", "", ""])]; p.good[+d.i] = t.value; } if (d.jr === "text") grow(); jrEdit(p); return; }
  const x = S.sheet; if (x && t.name === "email") x.email = t.value;
  if (x && x.f && t.name && t.closest(".sheet")) { x.f[t.name] = d.as === "time" ? fromHhmm(t.value) : t.value; if (d.live) drawSheet(); }
});
document.addEventListener("change", (e) => { const d = e.target.dataset; if (d.note) { clearTimeout(noteTimers[d.note + d.day]); setLog(d.note, d.day, e.target.value.trim() ? e.target.value : null); } if (d.jr) jrSave(); });
document.addEventListener("keydown", (e) => {
  if (!S.sheet) return; if (e.key === "Escape") return ACT.shade();
  if (e.key === "Tab") { const f = [...document.querySelectorAll(".sheet :is(button,input,select,textarea):not([disabled])")], i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
});

/* ---------- starting up, and coming back ---------- */
const typing = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };
async function wake() { // opened again: a new day, sunset, the other device's changes, a new version
  if (S.seen !== today()) { if (S.day === S.seen) S.day = today(); if (S.pick === S.seen) S.pick = today(); S.seen = today(); }
  await load();
  if (!typing() && !S.sheet) applyTheme();
  render(); syncNow();
  fetch("version.json?t=" + Date.now(), { cache: "no-store" }).then((r) => r.json()).then((j) => { if (j.version !== __VERSION__ && S.update !== j.version) { S.update = j.version; render(); } }).catch(() => {});
}
onChange((remote) => { if (remote) applyTheme(); else soon(); render(); if (isOpen()) readPages(); });
onSync(() => { if (S.sheet && S.sheet.kind === "settings") drawSheet(); if (sync.state === "lost") render(); });
document.addEventListener("visibilitychange", async () => {
  if (document.hidden) { awaySince = Date.now(); jrSave(); return; }
  if (isOpen() && !ui.stay && awaySince && Date.now() - awaySince > 120000) await jrLock(true);
  wake();
});
addEventListener("pagehide", () => { jrSave(); });
addEventListener("online", () => syncNow());
setInterval(() => { if (document.hidden) return; if (S.seen !== today()) wake(); else render(); syncNow(); }, 60000);
if (history.state) history.replaceState(null, "");
readLayout(); applyTheme();
wake().then(jrStay);
watchLayout(render);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(render);
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
