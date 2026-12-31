// Fingers on the journal's pages: moving, sizing, turning, drawing and rubbing out on the free page, and picking a page up to turn it.
//
// What keeps it smooth on a phone:
//   - A finger only leaves a note of where it is. The page is updated once per frame, however often the phone reports the finger.
//   - While something is held it's lifted onto a layer of its own and only its transform changes, so nothing under it is drawn again.
//     Nothing on the page is measured either: the sizes are read once, when it's picked up.
//   - Nothing else is redrawn or saved until it's let go (HELD). A redraw in the middle of a drag is what made things stutter.
import { lay } from "./layout.js";
import { settle, still } from "./flip.js";
import { $, S } from "./ui.js";
import { inkArt, touches } from "./views/inks.js";
import { sizeOf } from "./views/scrap.js";

/** on: something is in the hand. again: a redraw came while it was, and is owed. read: so is a look at pages from another device. */
export const HELD = { on: false, again: false, read: false };
const jr = S.jr, A = jr.art, fingers = new Map(), GROW = 1.05;
let grab = null, H = null;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turned = (r) => ((((r + 180) % 360) + 360) % 360) - 180;
export const nodeOf = (id) => document.querySelector(`#spage [data-el="${id}"]`), units = () => { const s = $("#spage"); return s ? s.clientWidth / 1000 : 0.4; };
const unit = (x, y, box) => [((x - box.left) / box.width) * 1000, ((y - box.top) / box.width) * 1000];
const pathOf = (pts) => "M" + pts.map((q) => q.join(" ")).join("L");
/** Close to straight counts as straight. */
const square = (r) => { const s = Math.round(r / 90) * 90; return turned(Math.abs(r - s) < 3.5 ? s : r); };
const RAD = Math.PI / 180;

/** Puts one thing where the page says it is. Its mark is taken off, so the next redraw looks at it again. */
export function place(e, n = nodeOf(e.id)) {
  if (!n) return; n.removeAttribute("data-sig");
  n.style.left = e.x / 10 + "%"; n.style.top = e.y / 13 + "%"; n.style.transform = `translate(-50%,-50%) rotate(${e.r || 0}deg)`;
  if (e.k === "text") n.style.fontSize = e.w / 10 + "cqw"; else n.style.width = e.w / 10 + "%"; if (e.k === "box") n.style.minHeight = e.h / 10 + "cqw";
  if (!HELD.on) frame();
}
/** Puts the handles around whatever is picked. They sit outside the page's edge, so they can be reached even there. */
export function frame() {
  const f = $("#frame"); if (!f) return; const n = nodeOf(f.dataset.for); if (!n) { f.hidden = true; return; }
  f.hidden = false; const at = [n.offsetLeft, n.offsetTop, n.offsetWidth, n.offsetHeight].map((v) => v + "px"); Object.assign(f.style, { left: at[0], top: at[1], width: at[2], height: at[3], transform: n.style.transform });
}

/* ---------- finding what's under the finger ---------- */
const shapes = "path, circle, ellipse, rect, text, polygon";
/** The thing being touched. Only what's drawn counts, so the middle of a frame is still paper, and a small sticker in a big one's empty
 *  corner can be reached. Thin lines and small things can be caught from a little way off. */
function under(x, y) {
  const seen = new Map(), look = (px, py) => { for (const n of document.elementsFromPoint(px, py)) { const el = n.closest("#spage [data-el]"); if (el) seen.set(el, seen.get(el) || !el.classList.contains("k-sticker") || n.matches(shapes)); } for (const [el, solid] of seen) if (solid) return el; };
  const hit = look(x, y); if (hit) return hit;
  let near = null, far = 24;
  for (const el of document.querySelectorAll("#spage .k-sticker, #spage .k-tape, #spage .k-text")) {
    const r = el.getBoundingClientRect(); if (Math.min(r.width, r.height) > 44) continue; const d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); if (d < far) { far = d; near = el; }
  }
  if (near) return near; const big = $("#spage").clientWidth * 0.45, boxed = [...seen.keys()].find((el) => el.offsetWidth < big && el.offsetHeight < big); if (boxed) return boxed;
  for (let i = 0; i < 8; i++) { const el = look(x + Math.cos(i * 0.785) * 12, y + Math.sin(i * 0.785) * 12); if (el && el.classList.contains("k-sticker")) return el; }
  return null;
}

/* ---------- holding one thing ---------- */
/** Lifts it off the page: from here until it's dropped, only its transform changes. */
function lift(g) {
  const e = g.el, n = g.n = nodeOf(e.id); HELD.on = true; g.u = g.box.width / 1000; g.from = { x: e.x, y: e.y, w: e.w, h: e.h }; g.t0 = performance.now(); if (!n) return;
  n.classList.add("held"); const f = $("#frame"); if (f && f.dataset.for === e.id) { g.f = f; g.fw = n.offsetWidth; g.fh = n.offsetHeight; }
}
/** Works out where it is now, and shows it there. */
function pose(g) {
  g.raf = 0; if (!g.moved) return; const e = g.el, n = g.n, f = g.from; WORK[g.kind](g); if (!n) return;
  const dx = (e.x - f.x) * g.u, dy = (e.y - f.y) * g.u, reflow = e.k === "box" && (e.w !== f.w || e.h !== f.h), k = reflow ? 1 : e.w / f.w, at = `translate3d(${dx}px,${dy}px,0) translate(-50%,-50%) rotate(${e.r || 0}deg)`;
  if (reflow) { n.style.width = e.w / 10 + "%"; n.style.minHeight = e.h / 10 + "cqw"; }   // words wrap again as their box changes, so this one can't just be stretched
  let up = 1; if (g.kind === "move" && still()) { if (performance.now() - g.t0 < 120) next(g); } else if (g.kind === "move") { const t = Math.min(1, (performance.now() - g.t0) / 110); up = 1 + (GROW - 1) * t * (2 - t); if (t < 1) next(g); }
  g.up = up; n.style.transform = `${at} scale(${k * up})`;
  if (g.f) { if (g.kind === "move") g.f.style.visibility = "hidden"; else Object.assign(g.f.style, { visibility: "", transform: at, width: (reflow ? n.offsetWidth : g.fw * k) + "px", height: (reflow ? n.offsetHeight : g.fh * k) + "px" }); }
}
const next = (g) => { if (!g.raf) g.raf = requestAnimationFrame(() => { if (grab === g) pose(g); }); };
const start = (g) => { if (g.moved) return; H.before(); g.moved = true; g.t0 = performance.now(); };
const span = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, a: Math.atan2(b[1] - a[1], b[0] - a[0]) / RAD, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
const WORK = {
  move(g) { const [ux, uy] = unit(g.x, g.y, g.box), k = g.lag && !g.end ? Math.max(0, 1 - (performance.now() - g.t0) / 110) : 0; g.el.x = clamp(ux + g.dx - (k && k * g.lag[0]), 0, 1000); g.el.y = clamp(uy + g.dy - (k && k * g.lag[1]), 0, 1300); },
  /** Two fingers: it stays under them, so it moves with them as well as growing and turning. */
  pinch(g) {
    const s = g.s, [lo, hi] = sizeOf(g.el), e = g.el; e.w = clamp(g.w0 * (s.d / g.d0), lo, hi); const r = square(turned(g.r0 + s.a - g.a0)), k = e.w / g.w0, turn = (r - g.r0) * RAD, [mx, my] = unit(s.x, s.y, g.box), c = Math.cos(turn), q = Math.sin(turn);
    e.r = r; e.x = clamp(mx + (g.vx * c - g.vy * q) * k, 0, 1000); e.y = clamp(my + (g.vx * q + g.vy * c) * k, 0, 1300);
  },
  spin(g) { const [ux, uy] = unit(g.x, g.y, g.box); g.el.r = square(turned(g.r0 + Math.atan2(uy - g.el.y, ux - g.el.x) / RAD - g.a0)); },
  size(g) {
    const [ux, uy] = unit(g.x, g.y, g.box), e = g.el, [lo, hi] = sizeOf(e); if (e.k !== "box") { e.w = clamp(g.w0 * (Math.hypot(ux - e.x, uy - e.y) / g.d0), lo, hi); return; }
    // the corner across from the handle stays put, whichever way the box is turned
    const vx = ux + g.ox - g.fx, vy = uy + g.oy - g.fy, c = Math.cos(g.a), s = Math.sin(g.a), w = clamp(vx * c + vy * s, lo, hi); e.w = Math.round(w); e.h = Math.round(clamp(vy * c - vx * s, 60, 1250));
    if (g.n) { g.n.style.width = e.w / 10 + "%"; g.n.style.minHeight = e.h / 10 + "cqw"; e.h = Math.round(Math.max(g.n.offsetHeight / g.u, 60)); } e.x = g.fx + (c * w - s * e.h) / 2; e.y = g.fy + (s * w + c * e.h) / 2;
  },
};
/** Puts it down where it is. */
function drop(g) {
  if (g.raf) cancelAnimationFrame(g.raf); g.raf = 0; g.end = true; if (g.moved) pose(g); if (g.raf) { cancelAnimationFrame(g.raf); g.raf = 0; } const e = g.el, n = g.n; HELD.on = false; if (!n) return;
  if (g.moved) { for (const k of ["x", "y", "w", "h", "r"]) if (e[k] != null) e[k] = Math.round(e[k]); place(e, n); if (g.up > 1 && n.animate) n.animate([{ transform: `${n.style.transform} scale(${g.up})` }, { transform: n.style.transform }], { duration: 130, easing: "ease-out" }); }
  if (g.f) g.f.style.visibility = ""; n.classList.remove("held");
}
/** Anything put off while something was held. */
function owed() { HELD.on = false; if (HELD.read) { HELD.read = false; H.read(); } if (HELD.again) { HELD.again = false; H.render(); } }

/* ---------- drawing and rubbing out ---------- */
function ink(g, x, y) {
  const [ux, uy] = unit(x, y, g.box), pt = [clamp(Math.round(ux), 0, 1000), clamp(Math.round(uy), 0, 1300)], last = g.pts[g.pts.length - 1]; if (Math.hypot(pt[0] - last[0], pt[1] - last[1]) < 8) return;
  g.pts.push(pt); if (g.pts.length >= 300) { g.lines.push(g.pts); g.pts = [pt]; g.kept = (g.kept || "") + inkArt({ b: A.b, c: A.ink, sw: A.sw, d: pathOf(g.lines[g.lines.length - 1]) }); }   // a very long line goes on as the next one
  if (!g.raf) g.raf = requestAnimationFrame(() => { g.raf = 0; const live = $("#ink-live"); if (live && grab === g) live.innerHTML = (g.kept || "") + inkArt({ b: A.b, c: A.ink, sw: A.sw, d: pathOf(g.pts) }); });
}
function rub(g, x, y, p) {
  const to = unit(x, y, g.box), from = g.last || to, n = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 14)); g.last = to; let left = p.art;   // everything between here and the last report too, or a quick finger skips lines
  for (let i = 1; i <= n; i++) { const qx = from[0] + ((to[0] - from[0]) * i) / n, qy = from[1] + ((to[1] - from[1]) * i) / n; left = left.filter((q) => q.k !== "ink" || !touches(q, qx, qy, 16)); }
  if (left.length === p.art.length) return; const keep = new Set(left);
  for (const q of p.art) if (!keep.has(q)) { const el = document.querySelector(`#spage [data-key="i${q.id}"]`); if (el) el.remove(); }
  g.gone += p.art.length - left.length; p.art = left;
}

/* ---------- fingers ---------- */
// Drag anything where you want it. Two fingers move, size and turn it, and so do its two handles. A tap picks a thing, and a tap
// on a picked text box writes in it. A sideways swipe on empty paper turns the page.
function pinch(el, box, moved) {
  const s = span(), [mx, my] = unit(s.x, s.y, box); grab = { kind: "pinch", el, box, d0: s.d, a0: s.a, w0: el.w, r0: el.r || 0, vx: el.x - mx, vy: el.y - my, moved, s };
  lift(grab);
}
function down(e) {
  if (!e.target.closest || (grab && grab.held)) return;
  if (e.isPrimary) { fingers.clear(); if (grab && grab.el) drop(grab); grab = null; if (HELD.on) owed(); }   // the first finger down: whatever was left over from before is let go
  const pageEl = $("#spage"), grip = e.target.closest("[data-grip]"), on = e.target.closest("#spage"), p = H.cur();
  if (!p || !pageEl || (!on && !grip)) { if (e.isPrimary && jr.at !== "cover" && e.target.closest(".book .lf") && e.target !== document.activeElement && !e.target.closest(".swipe, .kit, .tray, .panes")) grab = { kind: "swipe", pid: e.pointerId, x: e.clientX, y: e.clientY, t: Date.now(), margin: !!e.target.closest(".fpage") }; return; }
  if (e.target.id === "box-edit") return;   // writing: leave the text area to the phone
  const box = pageEl.getBoundingClientRect(), hold = () => { e.preventDefault(); try { pageEl.setPointerCapture(e.pointerId); } catch (x) { /* fine without it */ } }, [ux, uy] = unit(e.clientX, e.clientY, box), base = { pid: e.pointerId, box, x: e.clientX, y: e.clientY };
  if (grip) {
    const el = H.picked(), n = el && nodeOf(el.id); if (!n) return; hold(); const h = n.offsetHeight / units(), a = (el.r || 0) * RAD, w = el.k === "box" ? el.w : n.offsetWidth / units();
    grab = grip.dataset.grip === "spin" ? { ...base, kind: "spin", el, a0: Math.atan2(uy - el.y, ux - el.x) / RAD, r0: el.r || 0 }
      : { ...base, kind: "size", el, a, w0: el.w, d0: Math.hypot(ux - el.x, uy - el.y) || 1, fx: el.x - (Math.cos(a) * w - Math.sin(a) * h) / 2, fy: el.y - (Math.sin(a) * w + Math.cos(a) * h) / 2, ox: el.x + (Math.cos(a) * w - Math.sin(a) * h) / 2 - ux, oy: el.y + (Math.sin(a) * w + Math.cos(a) * h) / 2 - uy };
    return lift(grab);
  }
  if (A.edit) { H.boxDone(); A.sel = null; H.render(); return; }
  if (A.tool === "erase") { if (!grab) { hold(); settle(); HELD.on = true; grab = { ...base, kind: "rub", gone: 0, was: JSON.stringify(p.art) }; rub(grab, e.clientX, e.clientY, p); } return; }
  if (A.tool === "draw") { if (!grab) { hold(); settle(); HELD.on = true; grab = { ...base, kind: "ink", lines: [], pts: [[clamp(Math.round(ux), 0, 1000), clamp(Math.round(uy), 0, 1300)]] }; } return; }
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  const inHand = grab && grab.kind === "move" ? grab.el : H.picked();
  if (fingers.size === 2 && inHand) { hold(); let moved = false; if (grab && grab.el) { moved = grab.moved; drop(grab); } A.sel = inHand.id; return pinch(inHand, box, moved); }
  if (fingers.size > 2) return;
  const node = under(e.clientX, e.clientY), el = node && p.art.find((x) => x.id === node.dataset.el); hold();
  if (el) { settle(); grab = { ...base, kind: "move", el, dx: el.x - ux, dy: el.y - uy, was: el.id === A.sel }; return lift(grab); }
  grab = { ...base, kind: "tap", t: Date.now() };
}
function moveTo(e) {
  const g = grab; if (!g) return;
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if ((g.kind === "swipe" || g.kind === "tap") && fingers.size < 2) return carry(e, g);
  if (g.kind === "pinch") { if (fingers.size < 2) return; g.s = span(); start(g); return next(g); }
  if (e.pointerId !== g.pid) return;
  if (g.kind === "ink") { const all = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of all.length ? all : [e]) ink(g, q.clientX, q.clientY); return; }
  if (g.kind === "rub") { const p = H.cur(); if (p) rub(g, e.clientX, e.clientY, p); return; }
  if (!g.el) return;
  if (!g.moved) {   // a finger is never quite still, so a tap may wander a little. Past that it's a drag, and it catches up over the first tenth of a second.
    if (g.kind === "move") { const mx = e.clientX - g.x, my = e.clientY - g.y, d = Math.hypot(mx, my); if (d < 6) return; const k = (6 / d) * (1000 / g.box.width); g.lag = [mx * k, my * k]; }
    start(g);
  }
  g.x = e.clientX; g.y = e.clientY; next(g);
}
/** A sideways drag on the paper picks the page up, and it follows the finger from there. */
function carry(e, g) {
  const dx = e.clientX - g.x, dy = e.clientY - g.y; if (e.pointerId !== g.pid) return;
  if (g.held === undefined) {
    if (Math.hypot(dx, dy) < 10) return; if (Math.abs(dx) < Math.abs(dy) * 1.3) { g.held = null; return; }
    const dir = dx < 0 ? 1 : -1, to = H.nextStop(dir), lf = $("#app .leaves > .lf"); g.held = null; if (!to || !lf) return;
    g.dir = dir; g.wide = lf.clientWidth * (lay === "one" || jr.big ? 0.95 : 1.45); g.x1 = e.clientX; g.held = H.bookTo(to, dir, { held: true }); g.track = [];
    if (g.held) try { getSelection().removeAllRanges(); } catch (x) { /* nothing was selected */ }
  }
  if (!g.held) return; g.track.push([e.clientX, e.timeStamp]); if (g.track.length > 6) g.track.shift();
  g.p = ((g.x1 - e.clientX) * g.dir) / g.wide; if (!g.wait) { g.wait = true; requestAnimationFrame(() => { g.wait = false; g.held.seek(g.p); }); }
}
function letGo(e) {
  fingers.delete(e.pointerId); const g = grab, p = H.cur(); if (!g || (g.pid != null && e.pointerId !== g.pid)) return;
  if (g.kind === "pinch" && fingers.size === 1 && g.moved && e.type === "pointerup") {   // one finger is still down: it carries on from there
    const [pid, [x, y]] = [...fingers][0]; drop(g); const box = $("#spage").getBoundingClientRect(), [ux, uy] = unit(x, y, box); grab = { kind: "move", pid, el: g.el, box, x, y, dx: g.el.x - ux, dy: g.el.y - uy, moved: true, was: true }; lift(grab); grab.t0 = -1e4; return;
  }
  grab = null; const dx = e.clientX - g.x, dy = e.clientY - g.y;
  if (g.held) {   // over if it's a third of the way, or was flicked; otherwise it falls back
    const [a, b] = [g.track[0], g.track[g.track.length - 1]], v = a && b && b[1] > a[1] && e.timeStamp - b[1] < 90 ? ((a[0] - b[0]) * g.dir) / (b[1] - a[1]) : 0;   // held still before letting go: no speed
    return g.held.end(e.type === "pointerup" && v > -0.2 && (g.p > 0.3 || v > 0.25));
  }
  if (g.kind === "swipe" || g.kind === "tap") {
    if (e.type === "pointerup" && Math.abs(dx) > 60 && Math.abs(dy) < Math.abs(dx) * 0.6 && Date.now() - g.t < 900) return H.turnPage(dx < 0 ? 1 : -1);
    if ((g.kind === "tap" || g.margin) && e.type === "pointerup" && Math.hypot(dx, dy) < 10 && A.sel) { H.boxDone(); A.sel = null; H.render(); } return;
  }
  if (g.kind === "rub") { HELD.on = false; if (g.gone && p) { A.past = [...A.past.slice(-29), g.was]; H.edit(p); } return owed(); }
  if (g.kind === "ink") {
    if (g.raf) cancelAnimationFrame(g.raf); HELD.on = false; const live = $("#ink-live"); if (live) live.innerHTML = ""; if (!p || e.type === "pointercancel") return owed();
    if (H.full(p) || p.art.filter((x) => x.k === "ink").length >= 200) { owed(); return H.toast("This page is full of doodles. Start a new page for more."); }
    const lines = [...g.lines, ...(g.pts.length > 1 || !g.lines.length ? [g.pts.length > 1 ? g.pts : [g.pts[0], [g.pts[0][0] + 1, g.pts[0][1] + 1]]] : [])];   // a tap leaves a dot
    H.before(); p.art = [...p.art, ...lines.map((q) => ({ id: H.id(), k: "ink", b: A.b, c: A.ink, sw: A.sw, d: pathOf(q) }))]; H.edit(p); return owed();
  }
  if (e.type === "pointerup" && g.moved && g.kind !== "pinch") { g.x = e.clientX; g.y = e.clientY; }
  drop(g);
  if (g.kind === "move" && !g.moved) { if (e.type !== "pointerup") return owed(); if (g.was && g.el.k === "box") { H.before(); A.edit = true; H.render(); H.boxFocus(); return owed(); } if (A.sel !== g.el.id) { A.sel = g.el.id; H.render(); } return owed(); }
  if (g.moved && p) { A.sel = g.el.id; H.edit(p); } owed();
}
export function watchHands(how) {
  H = how; document.addEventListener("pointerdown", down); document.addEventListener("pointermove", moveTo); document.addEventListener("pointerup", letGo); document.addEventListener("pointercancel", letGo);
  document.addEventListener("lostpointercapture", (e) => { if (e.target.id === "spage" && grab && (grab.el || grab.kind === "ink" || grab.kind === "rub") && (e.pointerId === grab.pid || fingers.has(e.pointerId))) letGo(e); });   // the phone took the finger back without saying so
}
