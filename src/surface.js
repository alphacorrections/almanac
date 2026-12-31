// The two pages as one surface: where things are on the screen, in page units, and which words they sit beside.
//
// A page is 1000 units wide on every screen. Down the page the same unit is used, starting at the top of the part that can be
// tapped, and a page is as long as what's on it needs. On the writing side a thing is measured from what it was put next to: the top
// of the page, the three good things, the question, or a line of the writing. So it stays by those words when they wrap differently
// on another screen, and moves down with them when more is written above.
//
// Zoomed in, jr.z is how far. The book is drawn that much bigger inside a box that scrolls both ways, so it stays sharp.
import { lay } from "./layout.js";
import { $, S } from "./ui.js";
import { boundsOf } from "./views/inks.js";
import { pageOf, partOf, seatOf } from "./views/scrap.js";

const jr = S.jr, PART = { head: ".leafpage > header", good: ".good", ask: ".asked", text: ".write" };
export const LONGEST = 9000;   // how far down a page can go, in units
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r1 = (n) => Math.round(n * 10) / 10;
export const desk = () => $("#app .book .desk"), book = () => $("#app .book .leaves");
export const sheetOf = (k) => $(k === "w" ? "#wpage" : "#spage"), leafOf = (k) => { const s = sheetOf(k); return s && s.closest(".lf"); };
/** What scrolls: each page on its own, or the whole book when it's zoomed in. */
export const scrollerOf = (k) => { if (jr.z > 1) return desk(); const l = leafOf(k); return l && ($(".sheetbox", l) || l); };
export const nodeOf = (id) => $(`.spage [data-el="${id}"]`) || $(`.spage [data-twin="${id}"]`);
const allOf = (id) => document.querySelectorAll(`.spage [data-el="${id}"], .spage [data-twin="${id}"]`);
/** Both pages are on the screen, side by side. */
export const spread = () => !!(sheetOf("w") && sheetOf("f"));
/** Where a page's units start on the screen, and how many pixels one is. A page that isn't showing is where it would be: across the fold. */
export function geo(k) {
  const s = sheetOf(k), t = s && $(".things", s); if (t) { const r = t.getBoundingClientRect(); return { left: r.left, top: r.top, w: r.width, u: r.width / 1000 || 0.4 }; }
  const o = sheetOf(k === "w" ? "f" : "w") ? geo(k === "w" ? "f" : "w") : { left: 0, top: 0, w: 400, u: 0.4 }; return { ...o, left: o.left + (k === "f" ? o.w : -o.w) };
}

/* ---------- beside which words ---------- */
let glass = null;   // a copy of the writing, out of sight, for asking where its lines are
const SAME = ["fontFamily", "fontSize", "fontWeight", "fontStyle", "lineHeight", "letterSpacing", "wordSpacing", "textIndent", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "borderTopWidth", "borderLeftWidth", "borderRightWidth"];
function linesOf(area) {
  if (!glass) { glass = document.createElement("div"); glass.setAttribute("aria-hidden", "true"); Object.assign(glass.style, { position: "fixed", left: 0, top: 0, visibility: "hidden", pointerEvents: "none", whiteSpace: "pre-wrap", overflowWrap: "break-word", boxSizing: "border-box", borderStyle: "solid", zIndex: -1 }); document.body.append(glass); }
  const st = getComputedStyle(area); for (const k of SAME) glass.style[k] = st[k]; glass.style.width = area.offsetWidth + "px"; glass.textContent = area.value + "\u200b";
  const node = glass.firstChild, box = glass.getBoundingClientRect(), range = document.createRange(), n = area.value.length;
  const top = (c) => { c = clamp(c, 0, n); range.setStart(node, c); range.setEnd(node, c + 1); const r = range.getClientRects(); return (r.length ? r[r.length - 1].top : box.top) - box.top; };
  return { top, /** The first letter of the line that's this far down. */ at(y) { let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (top(m) <= y) lo = m; else hi = m - 1; } const t = top(lo); let a = 0, b = lo; while (a < b) { const m = (a + b) >> 1; if (top(m) < t - 1) a = m + 1; else b = m; } return a; } };
}
/** How far down the writing page its parts are, in units from where things are measured. */
function partsNow() {
  const s = sheetOf("w"); if (!s) return null; const g = geo("w"), leaf = s.closest(".lf"), out = { u: g.u, el: {} }; for (const k in PART) { const n = $(PART[k], leaf); if (n) { out[k] = (n.getBoundingClientRect().top - g.top) / g.u; out.el[k] = n; } }
  let lines = null; out.lines = () => (lines = lines || linesOf(out.el.text)); out.px = jr.z / g.u; return out;   // px: one of the page's own pixels, in units
}
const baseIn = (e, P) => { const b = partOf(e); return !b ? 0 : !P || P[b] == null ? +e.o || 0 : P[b] + (b === "text" && e.ch ? P.lines().top(e.ch) * P.px : 0); };
/** How far down the thing something is measured from is right now. */
export const baseOf = (e) => (partOf(e) ? baseIn(e, partsNow()) : 0);
/** Ties something on the writing page to what's beside y. mid is where on it to look, for a drawing. */
function tie(e, y, mid = y) {
  const P = partsNow(); let b = ""; delete e.at; delete e.o; delete e.ch; if (P) for (const k in PART) if (P[k] != null && P[k] <= mid + 1 && (!b || P[k] >= P[b])) b = k;
  if (!b) { e.y = r1(y); return; } e.at = b; let base = P[b]; if (b === "text") { const c = P.lines().at((mid - base) / P.px); if (c) { e.ch = c; base += P.lines().top(c) * P.px; } } e.o = r1(base); e.y = r1(y - base);
}
/** Puts something at a spot on the screen: on whichever page is there. */
export function putAt(e, sx, sy) {
  let k = spread() ? (sx < geo("f").left ? "w" : "f") : sheetOf("w") ? "w" : "f"; const g = geo(k); let x = (sx - g.left) / g.u; const y = clamp((sy - g.top) / g.u, 0, LONGEST);
  if (x < 0 && k === "f") { k = "w"; x += 1000; } else if (x > 1000 && k === "w") { k = "f"; x -= 1000; }
  e.x = r1(clamp(x, 0, 1000)); if (k === "w") { e.pg = "w"; tie(e, y); } else { for (const q of ["pg", "at", "o", "ch"]) delete e[q]; e.y = r1(y); } return k;
}
/** Where the middle of something is on the screen, and how big it is there before it's turned. */
export function spotOf(e) {
  const n = nodeOf(e.id), z = jr.z, g = geo(pageOf(e)), px = (v) => (parseFloat(v) || 0) * z, base = !partOf(e) ? 0 : n && n.style.getPropertyValue("--p") ? px(n.style.getPropertyValue("--p")) : baseOf(e) * g.u;
  return { x: g.left + e.x * g.u + (n ? px(n.style.marginLeft) : 0), y: g.top + base + (+e.y || 0) * g.u, w: n ? n.offsetWidth * z : (e.w || 100) * g.u, h: n ? n.offsetHeight * z : (e.h || e.w || 100) * g.u, r: +e.r || 0 };
}
/** Turns a drawn line, in points on page k, into one that belongs to the page most of it is on. Its points are in units times z, so small lines are as fine as big ones. */
export function keepLine(e, k) {
  const z = +e.z || 1, [l, t, r, b] = boundsOf(e), mid = (l + r) / 2 / z, to = k === "f" && mid < 0 ? "w" : k === "w" && mid > 1000 ? "f" : k; let down = 0;
  if (to !== k) { const by = to === "w" ? 1000 : -1000; down = (geo(k).top - geo(to).top) / geo(k).u; e.d = e.d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${Math.round(+x + by * z)} ${y}`); }
  if (to === "w") { e.pg = "w"; tie(e, down, (t + b) / 2 / z + down); if (!e.y) delete e.y; } else if (down) e.y = r1(down);
}
/** Where a point on the screen is for one line, in that line's own numbers. */
export function toLine(e, sx, sy, G = {}) { const k = pageOf(e), g = (G[k] = G[k] || geo(k)), z = +e.z || 1; if (k === "w" && !G.P) G.P = partsNow(); return [((sx - g.left) / g.u) * z, ((sy - g.top) / g.u - (partOf(e) ? baseIn(e, G.P) : 0) - (+e.y || 0)) * z, z]; }
/** Writing was added or taken out above some things: they stay with the line they were beside. */
export function followText(p, was, now) {
  if (was === now || !(p.art || []).some((e) => e.ch)) return; let k = 0; const most = Math.min(was.length, now.length), by = now.length - was.length; while (k < most && was[k] === now[k]) k++;
  for (const e of p.art) if (e.ch && e.ch > k) e.ch = Math.max(k, e.ch + by);
}

/* ---------- fitting it all in ---------- */
/** Puts one thing where the page says it is. Its mark is taken off, so the next redraw looks at it again. */
export function place(e) {
  for (const n of allOf(e.id)) {
    n.removeAttribute("data-sig"); const tw = n.dataset.twin ? (pageOf(e) === "w" ? "f" : "w") : ""; Object.assign(n.style, seatOf(e, tw));
    if (e.k === "text") n.style.fontSize = e.w / 10 + "cqw"; else n.style.width = e.w / 10 + "%"; if (e.k === "box") n.style.minHeight = e.h / 10 + "cqw";
  }
  frame();
}
/** After anything is redrawn: works out where the words are, puts what's beside them there, and makes each page long enough. */
export function fitPages() {
  const w = sheetOf("w"), f = sheetOf("f"), p = jr.at === "page" && jr.pages.get(jr.open); if (!p || (!w && !f)) return; const art = p.art || [], P = partsNow(), at = new Map(), z = jr.z;
  for (const n of document.querySelectorAll("#app .spage .things > *, #app .spage .inks > g")) { const k = n.dataset.el || n.dataset.twin || String(n.dataset.key).replace(/^t?i/, ""); if (!at.has(k)) at.set(k, []); at.get(k).push(n); }
  if (P) for (const e of art) if (partOf(e) && at.has(e.id)) { const y = baseIn(e, P); for (const n of at.get(e.id)) if (e.k === "ink") n.style.setProperty("--t", r1(y)); else n.style.setProperty("--p", `${r1((y * P.u) / z)}px`); }
  const low = { w: 0, f: 0 };
  for (const e of art) { const k = pageOf(e), s = sheetOf(k); if (!s) continue; if (e.k === "ink") { low[k] = Math.max(low[k], (boundsOf(e)[3] / (+e.z || 1) + (+e.y || 0) + (partOf(e) ? baseIn(e, P) : 0) + (+e.sw || 6)) * (s.clientWidth / 1000)); continue; }
    const n = (at.get(e.id) || []).find((q) => q.dataset.el); if (n) { const a = ((+e.r || 0) * Math.PI) / 180; low[k] = Math.max(low[k], n.offsetTop + (Math.abs(Math.sin(a)) * n.offsetWidth + Math.abs(Math.cos(a)) * n.offsetHeight) / 2); } }
  const panel = $("#app .panel.over-whole"), room = panel ? panel.offsetHeight + 6 : 0, tall = {};
  for (const [k, s] of [["w", w], ["f", f]]) {
    if (!s) continue; const t = $(".things", s), sc = $(".sheetbox", s.closest(".lf")) || s.closest(".lf"); if (z === 1) jr.view = sc.clientHeight; const art1 = k === "w" ? $(".leafpage", sc) : null, end = art1 ? art1.offsetTop + art1.offsetHeight + parseFloat(getComputedStyle(sc).paddingBottom) : 0;
    tall[k] = Math.ceil(Math.max(jr.view || 0, end, low[k] ? low[k] + t.offsetTop + 14 : 0)) + room;
  }
  if (z > 1) tall.w = tall.f = Math.max(tall.w || 0, tall.f || 0);
  if (w) w.style.height = tall.w + "px"; if (f) f.style.height = tall.f + "px"; clock(); gaps(); frame();
}
/** Closed, the Duo's clock covers a corner of the writing page. What would be under it is shown beside it instead. */
function clock() {
  if (!document.documentElement.hasAttribute("data-fold")) return; const w = sheetOf("w"); if (!w || jr.z > 1) return; const s = scrollerOf("w"), edge = w.clientWidth - 78;
  for (const n of w.querySelectorAll(".things > *")) { n.style.marginLeft = ""; const y = n.offsetTop - n.offsetHeight / 2, r = n.offsetLeft + n.offsetWidth / 2; if (y < 232 && r > edge && n.offsetWidth < edge && s) n.style.marginLeft = `${Math.max(edge - r, n.offsetWidth / 2 - n.offsetLeft)}px`; }
}
/** When the two pages are scrolled differently, whatever lies over the fold is kept in line with the page it's on. */
export function gaps() {
  if (!spread()) return; const a = scrollerOf("w"), b = scrollerOf("f"), by = a === b ? 0 : a.scrollTop - b.scrollTop, w = sheetOf("w"), f = sheetOf("f"), u = w.clientWidth / 1000 || 0.4;
  for (const [s, v] of [[w, by], [f, -by]]) { s.style.setProperty("--gap", v + "px"); s.style.setProperty("--ugap", r1(v / u)); }
}
/** Closed, the Duo's tools lie over the bottom of the writing page. Nothing goes under them. */
export const floor = () => { const d = document.documentElement.hasAttribute("data-fold") && $("#app .book[data-side=w] .dock"); return d ? d.getBoundingClientRect().top : Infinity; };
/** Brings what's picked into view if the choices for it, or the edge of the page, are over it. */
export function reveal(id) {
  const n = nodeOf(id), k = n && (n.closest("#wpage") ? "w" : "f"), s = n && scrollerOf(k); if (!s) return; const r = n.getBoundingClientRect(), v = s.getBoundingClientRect(), panel = $("#app .panel.over-whole"), end = panel ? panel.getBoundingClientRect().top : Math.min(v.bottom, floor());
  const by = r.bottom + 12 > end ? Math.min(r.bottom + 12 - end, r.top - v.top - 12) : 0; if (by > 1) { s.scrollTop += by; gaps(); frame(); }
}
/** The part of the screen a page shows in: under the clock's band, and above the choices. */
export function windowOf(k) {
  const s = scrollerOf(k), l = leafOf(k); if (!s || !l) return null; const a = s.getBoundingClientRect(), b = l.getBoundingClientRect(), panel = $("#app .panel"), q = panel && panel.getBoundingClientRect();
  const left = Math.max(a.left, b.left), right = Math.min(a.right, b.right); let bottom = Math.min(a.bottom, b.bottom, floor()); if (q && q.left < right - 20 && q.right > left + 20) bottom = Math.min(bottom, q.top); return { left, right, top: Math.max(a.top, b.top, bandPx()), bottom };
}
/** Open, the top of the Duo's screen takes no taps. This is how far down that goes. */
export const bandPx = () => { const e = document.documentElement; return e.hasAttribute("data-duo") && !e.hasAttribute("data-short") && lay !== "one" ? parseFloat(getComputedStyle(e).getPropertyValue("--top")) || 0 : 0; };

/* ---------- the handles ---------- */
/** Puts the handles around whatever is picked, and keeps both where a finger can reach them. at is where it is, if it's being held. */
export function frame(at) {
  const f = $("#frame"), b = book(), d = desk(); if (!f || !b) return; const id = f.dataset.for; let s = at; if (!s) { const n = nodeOf(id); if (!n) { f.hidden = true; return; } const p = jr.pages.get(jr.open), e = ((p && p.art) || []).find((x) => x.id === id); if (!e) return; s = spotOf(e); }
  const z = jr.z, r = b.getBoundingClientRect(), v = d.getBoundingClientRect(), ox = r.left + b.clientLeft * z, oy = r.top + b.clientTop * z, a = (s.r * Math.PI) / 180, c = Math.cos(a), q = Math.sin(a), top = Math.max(v.top, bandPx());
  f.hidden = !at && (s.y + s.h / 2 < top || s.y - s.h / 2 > v.bottom || s.x + s.w / 2 < v.left || s.x - s.w / 2 > v.right); if (f.hidden) return;
  const put = (n, x, y) => { n.style.left = (x - ox) / z + "px"; n.style.top = (y - oy) / z + "px"; }, reach = (x, y) => [clamp(x, v.left + 20, v.right - 20), clamp(y, top + 18, Math.min(v.bottom, floor()) - 20)], edge = $(".edge", f);
  put(edge, s.x, s.y); Object.assign(edge.style, { width: s.w / z + "px", height: s.h / z + "px", transform: `translate(-50%,-50%) rotate(${s.r}deg)` });
  const cx = s.w / 2 + 6, cy = s.h / 2 + 6, up = -s.h / 2 - 28; put($(".size", f), ...reach(s.x + cx * c - cy * q, s.y + cx * q + cy * c)); put($(".spin", f), ...reach(s.x - up * q, s.y + up * c));
}
