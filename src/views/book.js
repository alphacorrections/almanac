// The journal, opened: a cover, an index, and entries of two facing pages. The left page is for writing and the right one is
// free: photos, text boxes, stickers, tape and drawings, wherever they're put. A phone shows one page at a time.
import { addDays, dayName, fmtDay, monday, monthLen, monthOf, toDate, today } from "../dates.js";
import { logsOf, prefs } from "../store.js";
import { cat } from "../draw.js";
import { ic, sticker } from "../icons.js";
import { lay } from "../layout.js";
import { S, btn, empty, esc, round } from "../ui.js";
import { dayFacts, doneOn, leaves } from "./parts.js";
import { dock, freePage, handles, placed, stickerArt } from "./scrap.js";
import { STICKERS } from "./stickers.js";
import { askFor } from "../prompts.js";

const jr = S.jr;
/** Every entry this phone can read, the way they sit in the book: oldest first. Each takes two pages, after the index on page 1.
 *  An entry can go on for more pages (of: the entry they're part of, n: their place after it). Those come right behind it, and stay
 *  together even if the first two are deleted. root is what they share, lead is the first of them, and more is true for the rest. */
export function entries() {
  const all = [...jr.pages.entries()].map(([id, p]) => ({ ...p, id, root: p.of || id })), since = new Map(), lead = new Map(), nth = (p) => (p.id === p.root ? -1 : p.n || 0), first = (a, b) => nth(a) - nth(b) || (a.made || 0) - (b.made || 0);
  for (const p of all) { const k = p.root; since.set(k, Math.min(since.get(k) ?? Infinity, p.made || 0)); if (!lead.has(k) || first(p, lead.get(k)) < 0) lead.set(k, p); }
  for (const p of all) { p.lead = lead.get(p.root).id; p.more = p.lead !== p.id; }
  return all.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.root === b.root ? first(a, b) : since.get(a.root) - since.get(b.root) || (a.root < b.root ? -1 : 1)));
}
export const pageNo = (i) => 2 + i * 2;
const moodOn = (day) => { const L = leaves("tracker").find((x) => x.type === "mood"), v = L && logsOf(L.id)[day]; return v ? cat(v, L.who) : ""; };
const cut = (s) => String(s || "").trim().split("\n")[0].trim();
/** What the index calls an entry: its title, or the first words in it. */
export function nameOf(p) {
  const art = p.art || [];
  return cut(p.title) || cut(p.text) || cut((p.good || []).find((x) => (x || "").trim())) || cut(p.said) || cut((art.find((e) => (e.k === "box" || e.k === "text") && (e.t || "").trim()) || {}).t) || (art.length ? "A page of pictures" : "A blank page");
}

/* ---------- the cover ---------- */
export const COVERS = ["pink", "coral", "butter", "mint", "teal", "sky", "lilac", "red", "sand", "grape", "forest", "ocean", "berry", "cocoa"];
export const PATTERNS = { "": "Plain", dots: "Dots", stripes: "Stripes", check: "Gingham" };
export const coverOf = () => { const c = prefs().cover || {}; return { t: c.t || "Journal", c: COVERS.includes(c.c) ? c.c : "pink", p: Object.hasOwn(PATTERNS, c.p || "") ? c.p || "" : "", s: (Array.isArray(c.s) ? c.s : ["moon", "flower", "sparkles"]).filter((k) => STICKERS[k]).slice(0, 5) }; };
/** The cover is the only part that shows before the passphrase, so nothing from inside is on it. */
export const coverArt = (c = coverOf()) => `<div class="jcover pt-${c.p}" style="--cover:var(--${c.c})"><i class="bspine"></i><i class="band"></i><div class="plate"><b>${esc(c.t)}</b><small>${today().slice(0, 4)}</small></div><div class="onit" aria-hidden="true">${c.s.map((k, i) => `<span class="s${i}">${stickerArt(k)}</span>`).join("")}</div></div>`;
const coverPage = () => `<section class="lf right covering" data-key="lf-cover"><button type="button" class="opens" data-act="book-open" aria-label="Open the journal">${coverArt()}</button></section>`;

/* ---------- the index ---------- */
const kinds = (p) => { const a = p.art || [], n = (k) => a.some((e) => e.k === k); return [n("photo") ? "image" : "", n("sticker") || n("tape") ? "smile" : "", n("ink") ? "pen" : ""].filter(Boolean).map((k) => ic(k, 15)).join(""); };
function indexPage(all) {
  const list = all.filter((p) => !p.more).reverse(), long = new Map(); for (const p of all) long.set(p.root, (long.get(p.root) || 0) + 2); const months = [...new Set(list.map((p) => monthOf(p.day)))], t = today(), no = new Map(all.map((p, i) => [p.id, pageNo(i)]));
  const deep = (p) => kinds({ art: all.filter((x) => x.root === p.root).flatMap((x) => x.art || []) }), row = (p) => `<li data-key="r${esc(p.id)}"><button type="button" data-act="jr-open" data-id="${esc(p.id)}"><span class="ln1"><b>${esc(nameOf(p))}</b><i class="dots"></i><em>${no.get(p.id) + (p.kind === "free" ? 1 : 0)}</em></span><small>${dayName(p.day)}${long.get(p.root) > 2 ? `, ${long.get(p.root)} pages` : ""}${deep(p)}</small></button></li>`;
  return `<section class="lf right flow" data-key="lf-index" aria-label="Index"><h1>Index</h1>
    ${jr.other ? `<p class="err">Some pages use a different passphrase. ${btn("jr-lock", "Lock and open those", "quiet")}</p>` : ""}
    ${list.length ? months.map((m) => `<section class="ixm" data-key="m${m}"><h3>${fmtDay(`${m}-01`, { month: "long", ...(m.slice(0, 4) === t.slice(0, 4) ? {} : { year: "numeric" }) })}</h3><ul class="index">${list.filter((p) => monthOf(p.day) === m).map(row).join("")}</ul></section>`).join("") : empty("Nothing in here yet. Your first entry goes on page 2.")}</section>`;
}
/** Under the index: starting an entry, today's page, and the cover. It takes the same room as an entry's tools, so the book is one size all the way through. */
const indexDock = (all) => { const mine = all.find((p) => p.day === today() && p.kind !== "free"), tool = (act, icon, name, id) => `<button type="button" class="tool" data-act="${act}"${id ? ` data-id="${esc(id)}"` : ""}>${ic(icon, 22)}<span>${name}</span></button>`; return `<div class="dock" data-key="dock"><div class="kit starts" role="group" aria-label="Journal"><button type="button" class="tool strong" data-act="jr-new">${ic("plus", 22, 3)}<span>New Entry</span></button>${mine ? tool("jr-open", "book", "Today’s page", mine.id) : ""}${tool("jr-cover", "brush", "Cover")}</div></div>`; };
/** Facing the index on a spread: whose book it is, and the month with a mark on every day that has an entry. */
function frontPage(all) {
  const m = jr.month || monthOf(today()), t = today(), first = `${m}-01`, start = monday(first), lead = (toDate(first).getDay() + 6) % 7, n = Math.ceil((lead + monthLen(m)) / 7) * 7, on = new Set(all.map((p) => p.day)), me = prefs().name;
  const cell = (d) => (d.slice(0, 7) !== m ? "<span></span>" : `<button type="button" data-act="jr-date" data-day="${d}" class="${on.has(d) ? "on" : ""}${d === t ? " today" : ""}" aria-label="${fmtDay(d, { month: "long", day: "numeric" })}${on.has(d) ? ", has an entry" : ""}"${d > t ? " disabled" : ""}>${toDate(d).getDate()}</button>`);
  return `<section class="lf left front" data-key="lf-front" aria-label="First page"><div class="belongs"><p class="sub">This book belongs to</p><h2>${me ? esc(me) : "you"}</h2><p class="sub">Only you can read it.</p></div>
    <div class="mini"><div class="between">${round("jr-month", "prev", "Previous month", { n: -1 })}<h3>${fmtDay(first, { month: "long", year: "numeric" })}</h3>${m < monthOf(t) ? round("jr-month", "next", "Next month", { n: 1 }) : '<span class="round ghost"></span>'}</div><div class="mdays">${["M", "T", "W", "T", "F", "S", "S"].map((x) => `<small aria-hidden="true">${x}</small>`).join("")}${Array.from({ length: n }, (_, i) => cell(addDays(start, i))).join("")}</div></div></section>`;
}

/* ---------- the writing side ---------- */
function writePage(p) {
  const day = p.day, got = doneOn(day), mood = moodOn(day), facts = dayFacts(day), good = p.good || ["", "", ""], free = p.kind === "free", more = p.more && jr.pages.get(p.lead), ask = free ? "" : p.ask || (day === today() ? askFor(day) : "");
  return `<section class="lf left flow" data-key="lf-w-${esc(p.id)}" aria-label="Writing page"><article class="leafpage">
    <header><p class="sub dayline"><b>${fmtDay(day, { weekday: "long" })}</b><i>, </i><span>${fmtDay(day, { month: "long", day: "numeric", ...(day.slice(0, 4) === today().slice(0, 4) ? {} : { year: "numeric" }) })}${more ? ", <em>continued</em>" : ""}</span></p><input class="ptitle" id="ti-${esc(p.id)}" data-jr="title" value="${esc(p.title || "")}" maxlength="80" placeholder="${more ? esc(cut(more.title) || "Give this part a title") : "Give it a title"}" aria-label="Title" autocomplete="off"></header>
    ${!more && (got.length || mood) ? `<div class="deco" aria-hidden="true">${mood}${got.slice(0, 8).map((t) => sticker(t.id + day, 34, false)).join("")}</div>` : ""}
    ${free ? "" : `<fieldset class="good"><legend>${esc(p.top || "Three good things")}</legend>${[0, 1, 2].map((i) => `<label><span class="sr">${esc(p.top || "Good thing")}, ${i + 1}</span><b aria-hidden="true">${i + 1}</b><input id="g${i}-${esc(p.id)}" data-jr="good" data-i="${i}" value="${esc(good[i] || "")}" maxlength="300" autocomplete="off"></label>`).join("")}</fieldset>`}
    ${ask ? `<section class="asked"><div class="between"><p id="q-${esc(p.id)}">${esc(ask)}</p>${p.said ? "" : round("jr-ask", "turn", "Ask me something else")}</div><textarea class="words" id="sd-${esc(p.id)}" data-jr="said" aria-labelledby="q-${esc(p.id)}" maxlength="5000" placeholder="A line is plenty">${esc(p.said || "")}</textarea></section>` : ""}
    <textarea class="write" id="jr-${esc(p.id)}" data-jr="text" aria-label="Journal page" placeholder="${more ? "Keep going" : free ? "Notes for this page" : "How was today?"}">${esc(p.text || "")}</textarea>
    <div class="btns">${free && !more ? btn("jr-asks", "Add the day’s questions", "line") : ""}${facts.length ? btn("jr-facts", "Bring in my day", "line") : ""}${lay === "one" ? btn("jr-over", `Turn the page ${ic("next", 18)}`) : ""}</div></article>${placed(p, "w")}</section>`;
}

/* ---------- the book around them ---------- */
/** The pages run to the edges of the screen. Everything to tap is in one bar: under the book, or down its right side when the screen is wide or short. */
export function bookView() {
  const all = entries(), i = all.findIndex((p) => p.id === jr.open), p = i < 0 ? null : all[i]; if (jr.at === "page" && !p) jr.at = "index";
  const two = lay !== "one", tall = lay === "two" && !document.documentElement.hasAttribute("data-short"), beside = lay === "wide" || document.documentElement.hasAttribute("data-short"), c = coverOf(), at = jr.at, big = lay === "two" && jr.big && at === "page";
  const side = jr.side === "f" ? "f" : "w", A = jr.art, picked = p && (p.art || []).find((e) => e.id === A.sel && e.k !== "ink");
  const mode = at !== "page" ? "" : A.tool ? "draw" : A.edit ? "edit" : picked ? "pick" : "";
  let body = "", bar = "";
  if (at === "cover") body = `${two ? '<section class="lf left desk" data-key="lf-desk" aria-hidden="true"></section>' : ""}${coverPage()}`;
  else {
    if (at === "index") body = (two ? frontPage(all) : "") + indexPage(all);
    else body = big ? freePage(p, true) : two ? writePage(p) + freePage(p) : side === "w" ? writePage(p) : freePage(p);
    const no = at === "index" ? 1 : pageNo(i) + (two && !big ? 0 : big || side === "f" ? 1 : 0), last = at === "index" ? !all.length : i === all.length - 1 && (two || side === "f"), pair = two && !big && at === "page";
    const prev = at === "index" ? "" : round("jr-turn", "prev", "Turn back a page", { n: -1 }), next = last ? round("jr-new", "plus", "New entry") : round("jr-turn", "next", "Turn the page", { n: 1 });
    const state = `<span class="sub" id="jr-state" role="status">${esc(jr.state)}</span>`, shut = round("jr-shut", "x", "Close the journal"), lock = round("jr-lock", "lock", "Lock the journal");
    const list = at === "index" ? "" : round("jr-index", "list", "Back to the index"), undo = at === "page" && (!A.tool || A.tool === "text") && A.past.length ? round("ink-undo", "undo", "Undo") : "", page = at === "index" ? round("settings", "cog", "Settings") : round("jr-page", "paper", "Page settings");
    const grow = big ? round("jr-big", "shrink", "Show both pages") : beside && lay === "two" && at === "page" ? round("jr-big", "expand", "Make the free page bigger") : "", num = (n) => `<b class="no">${n}</b>`, gap = '<i class="gap"></i>';
    // Open and upright, each half of the bar keeps to its own page, so nothing sits on the fold.
    bar = beside ? `${shut}${list}${grow}${undo}${page}${lock}${gap}<div class="nos">${num(pair ? `${no}–${no + 1}` : no)}${state}</div>${next}${prev}`
      : tall ? `<div class="half">${prev}${pair ? num(no) : ""}${state}${gap}${list}${undo}</div><div class="half">${grow}${page}${lock}${shut}${gap}${num(pair ? no + 1 : no)}${next}</div>`
      : `${prev}<div class="nos">${num(no)}${state}</div>${list}${undo}${page}${lock}${shut}${next}`;
    bar = `<div class="bbar" role="toolbar" aria-label="Journal">${bar}</div>`;
  }
  return `<main class="book" data-key="book" data-at="${at}" data-mode="${mode}"${at !== "cover" && !two ? ` data-side="${at === "page" ? side : "w"}"` : ""}${big ? " data-big" : ""} style="--cover:var(--${c.c})">${at === "page" ? `<h1 class="sr">${esc(cut(p.title) || dayName(p.day))}</h1>` : ""}<div class="desk" data-key="desk"${jr.z > 1 ? ` data-zoom style="--z:${jr.z}"` : ""}><div class="leaves">${body}${at === "page" ? handles(p) : ""}</div></div>${at === "page" ? dock(p, big, two && !big) : at === "index" ? indexDock(all) : ""}${bar}</main>`;
}
