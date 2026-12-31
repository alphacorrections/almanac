// Fingers on the journal: moving, sizing, turning, drawing and rubbing out anywhere on either page, zooming in with two fingers, and
// picking a page up to turn it.
//
// What keeps it smooth on a phone:
//   - A finger only leaves a note of where it is. The page is updated once per frame, however often the phone reports the finger.
//   - Whatever is held is a copy above the book, on a layer of its own, and only its transform changes. The real one is hidden until
//     it's put down. So nothing under it is drawn again, and it can be carried over the fold or past the edge of a scrolled page.
//   - Nothing else is redrawn or saved until it's let go (HELD). A redraw in the middle of a drag is what made things stutter.
import { lay } from "./layout.js";
import { settle, still } from "./flip.js";
import { $, S } from "./ui.js";
import { bandPx, book, clamp, desk, fitPages, floor, frame, gaps, geo, keepLine, nodeOf, putAt, r1, reveal, scrollerOf, sheetOf, spotOf, spread, toLine } from "./surface.js";
import { inkArt, touches } from "./views/inks.js";
import { pageOf, sizeOf } from "./views/scrap.js";

/** on: something is in the hand. again: a redraw came while it was, and is owed. read: so is a look at pages from another device. */
export const HELD = { on: false, again: false, read: false };
const jr = S.jr, A = jr.art, fingers = new Map(), GROW = 1.05, CLOSEST = 6;
let grab = null, H = null, last = null;
export const turned = (r) => ((((r + 180) % 360) + 360) % 360) - 180;
const pathOf = (pts) => "M" + pts.map((q) => q.join(" ")).join("L"), RAD = Math.PI / 180;
/** Close to straight counts as straight. */
const square = (r) => { const s = Math.round(r / 90) * 90; return turned(Math.abs(r - s) < 3.5 ? s : r); };
const every = (id) => document.querySelectorAll(`.spage [data-el="${id}"], .spage [data-twin="${id}"]`);
const idOf = (n) => n.dataset.el || n.dataset.twin;

/* ---------- finding what's under the finger ---------- */
const shapes = "path, circle, ellipse, rect, text, polygon";
/** The thing being touched. Only what's drawn counts, so the middle of a frame is still paper, and a small sticker in a big one's empty
 *  corner can be reached. On the free page, thin lines and small things can be caught from a little way off. */
function under(x, y) {
  const seen = new Map(), look = (px, py) => { for (const n of document.elementsFromPoint(px, py)) { const el = n.closest(".spage .el"); if (el) seen.set(el, seen.get(el) || !el.classList.contains("k-sticker") || n.matches(shapes)); } for (const [el, solid] of seen) if (solid) return el; };
  const hit = look(x, y); if (hit) return hit; const page = $("#spage"); if (!page) return null;
  let near = null, far = 24;
  for (const el of page.querySelectorAll(".k-sticker, .k-tape, .k-text, .k-photo, .k-box")) {
    const r = el.getBoundingClientRect(); if (Math.min(r.width, r.height) > (el.matches(".k-photo, .k-box") ? 26 : 54)) continue; const d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); if (d < far) { far = d; near = el; }
  }
  if (near) return near; const big = page.clientWidth * 0.45, boxed = [...seen.keys()].find((el) => el.offsetWidth < big && el.offsetHeight < big); if (boxed) return boxed;
  for (let i = 0; i < 8; i++) { const el = look(x + Math.cos(i * 0.785) * 12, y + Math.sin(i * 0.785) * 12); if (el && el.classList.contains("k-sticker")) return el; }
  return null;
}

/* ---------- holding one thing ---------- */
/** Takes hold of something. at is where it is now, on the screen; a hand it's already in carries on. */
function lift(g, had) {
  HELD.on = true; g.t0 = performance.now(); g.n = nodeOf(g.el.id); if (had) { for (const k of ["now", "from", "U", "z", "hand", "copy", "room", "moved", "up"]) g[k] = had[k]; return; }
  const s = spotOf(g.el); g.z = jr.z; g.U = geo(pageOf(g.el)).u; g.now = { x: s.x, y: s.y, w: +g.el.w || 100, h: +g.el.h || s.h / g.U, r: +g.el.r || 0 }; g.from = { ...g.now, tall: s.h, wide: s.w };
  const b = book().getBoundingClientRect(), d = desk().getBoundingClientRect(); g.room = { left: Math.max(b.left, d.left), right: Math.min(b.right, d.right), top: Math.max(b.top, d.top, bandPx()), bottom: Math.min(b.bottom, d.bottom, floor()) };
}
/** Makes the copy that moves. Done on the first real movement, so a tap costs nothing. */
function pickUp(g) {
  if (g.hand || !g.n) return; const c = g.n.cloneNode(true), hand = document.createElement("div"); for (const x of [c, ...c.querySelectorAll("*:not(pattern)")]) for (const a of ["id", "data-el", "data-twin", "data-key", "data-sig", "role", "tabindex", "aria-pressed"]) x.removeAttribute(a);
  hand.className = `hand${g.z > 1 ? " near" : ""}`; hand.setAttribute("aria-hidden", "true"); hand.style.width = g.U * 1000 + "px"; c.className = `${c.className.replace(/ (sel|twin)\b/g, "")} held`; Object.assign(c.style, { left: 0, top: 0, marginLeft: 0 }); if (g.el.k === "box") c.style.minHeight = g.now.h / 10 + "cqw"; hand.append(c);
  g.hand = hand; g.copy = c; show(g, 1); document.body.append(hand); for (const n of every(g.el.id)) n.classList.add("away"); const f = $("#frame"); if (f && g.kind === "move") f.style.visibility = "hidden";
}
function show(g, up) {
  const v = g.now, e = g.el, reflow = e.k === "box" && (v.w !== g.from.w || v.h !== g.from.h), k = reflow ? 1 : v.w / g.from.w; g.up = up; if (!g.copy) return;
  if (reflow) { g.copy.style.width = v.w / 10 + "%"; g.copy.style.minHeight = v.h / 10 + "cqw"; }   // words wrap again as their box changes, so this one can't just be stretched
  g.copy.style.transform = `translate3d(${v.x}px,${v.y}px,0) translate(-50%,-50%) rotate(${v.r}deg) scale(${k * up})`;
  if (g.kind !== "move" && g.f !== false) { const f = $("#frame"); g.f = !!f && f.dataset.for === e.id; if (g.f) { f.style.visibility = ""; frame({ x: v.x, y: v.y, w: reflow ? v.w * g.U : g.from.wide * k, h: reflow ? g.copy.offsetHeight : g.from.tall * k, r: v.r }); } }
}
/** Works out where it is now, and shows it there. */
function pose(g) {
  g.raf = 0; if (!g.moved) return; pickUp(g); WORK[g.kind](g);
  let up = 1; if (g.kind === "move" && still()) { if (performance.now() - g.t0 < 120) next(g); } else if (g.kind === "move") { const t = Math.min(1, (performance.now() - g.t0) / 110); up = 1 + (GROW - 1) * t * (2 - t); if (t < 1) next(g); }
  show(g, up); if (g.kind === "move" && !g.end && along(g)) next(g);
}
const next = (g) => { if (!g.raf) g.raf = requestAnimationFrame(() => { if (grab === g) pose(g); }); };
const start = (g) => { if (g.moved) return; H.before(); g.moved = true; g.t0 = performance.now(); };
const span = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, a: Math.atan2(b[1] - a[1], b[0] - a[0]) / RAD, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
/** Held at the top or bottom of the page, it scrolls. At the very bottom, the page gets longer. */
function along(g) {
  const r = g.room, near = 46, dy = g.y > r.bottom - near ? g.y - (r.bottom - near) : g.y < r.top + near ? g.y - (r.top + near) : 0, dx = g.z > 1 ? (g.x > r.right - near ? g.x - (r.right - near) : g.x < r.left + near ? g.x - (r.left + near) : 0) : 0, t = performance.now();
  if (!dy && !dx) { g.edge = 0; return false; } if (!g.edge) g.edge = t; if (t - g.edge < 320) return true;
  const k = spread() ? (g.x < geo("f").left ? "w" : "f") : sheetOf("w") ? "w" : "f", s = scrollerOf(k); if (!s) return false; const was = s.scrollTop; s.scrollTop += clamp(dy * 0.28, -14, 14); if (dx) s.scrollLeft += clamp(dx * 0.28, -14, 14);
  if (dy > 0 && s.scrollTop <= was && t - g.edge > 900) { const l = sheetOf(k), h = l.offsetHeight; if (h < jr.view * 4) { l.style.height = h + 5 + "px"; s.scrollTop += 5; } } gaps(); return true;
}
const WORK = {
  move(g) { const k = g.lag && !g.end ? Math.max(0, 1 - (performance.now() - g.t0) / 110) : 0, r = g.room; g.now.x = clamp(g.x + g.dx - (k && k * g.lag[0]), Math.min(r.left, g.from.x), Math.max(r.right, g.from.x)); g.now.y = clamp(g.y + g.dy - (k && k * g.lag[1]), r.top, r.bottom); },
  /** Two fingers: it stays under them, so it moves with them as well as growing and turning. */
  pinch(g) {
    const s = g.s, v = g.now, r0 = g.room; v.w = clamp(g.w0 * (s.d / g.d0), g.lo, g.hi); v.r = square(turned(g.r0 + s.a - g.a0)); const k = v.w / g.w0, turn = (v.r - g.r0) * RAD, c = Math.cos(turn), q = Math.sin(turn);
    v.x = clamp(s.x + (g.vx * c - g.vy * q) * k, r0.left, r0.right); v.y = clamp(s.y + (g.vx * q + g.vy * c) * k, r0.top, r0.bottom);
  },
  spin(g) { g.now.r = square(turned(g.r0 + Math.atan2(g.y - g.now.y, g.x - g.now.x) / RAD - g.a0)); },
  size(g) {
    const v = g.now, u = g.U; if (g.el.k !== "box") { v.w = clamp(g.w0 * (Math.hypot(g.x - v.x, g.y - v.y) / g.d0), g.lo, g.hi); return; }
    // the corner across from the handle stays put, whichever way the box is turned
    const vx = g.x + g.ox - g.fx, vy = g.y + g.oy - g.fy, c = Math.cos(g.a), s = Math.sin(g.a); v.w = clamp((vx * c + vy * s) / u, g.lo, g.hi); v.h = clamp((vy * c - vx * s) / u, 60 / g.z, 3000);
    if (g.copy) { g.copy.style.width = v.w / 10 + "%"; g.copy.style.minHeight = v.h / 10 + "cqw"; v.h = Math.max(g.copy.offsetHeight / u, 60 / g.z); } v.x = g.fx + (c * v.w - s * v.h) * u / 2; v.y = g.fy + (s * v.w + c * v.h) * u / 2;
  },
};
/** Puts it down where it is. */
function drop(g, quiet) {
  if (g.raf) cancelAnimationFrame(g.raf); g.raf = 0; g.end = true; if (g.moved) pose(g); if (g.raf) { cancelAnimationFrame(g.raf); g.raf = 0; }
  const e = g.el, p = H.cur(), v = g.now; HELD.on = false; if (g.moved) { putAt(e, v.x, v.y); e.w = r1(v.w); if (e.k === "box") e.h = r1(v.h); e.r = r1(v.r); if (!e.r) e.r = 0; }
  const f = $("#frame"); if (f) f.style.visibility = ""; for (const n of every(e.id)) { n.classList.remove("away"); if (g.moved) n.removeAttribute("data-sig"); }
  if (g.moved && p && !quiet) { A.sel = e.id; A.side = pageOf(e); H.edit(p); } if (g.hand) g.hand.remove();
  const n = nodeOf(e.id); if (g.moved && n && g.up > 1 && n.animate && !still()) n.animate([{ transform: `${n.style.transform} scale(${g.up})` }, { transform: n.style.transform }], { duration: 130, easing: "ease-out" });
}
/** Anything put off while something was held. */
function owed() { HELD.on = false; if (HELD.read) { HELD.read = false; H.read(); } if (HELD.again) { HELD.again = false; H.render(); } }

/* ---------- drawing and rubbing out ---------- */
/** The line being drawn is above the book too, so it runs on over the fold. */
function pen(g) {
  const d = desk().getBoundingClientRect(), z = jr.z, box = document.createElement("div"); box.className = "hand pen"; Object.assign(box.style, { left: d.left + "px", top: d.top + "px", width: d.width + "px", height: d.height + "px" });
  box.innerHTML = `<svg class="inks" viewBox="0 0 ${1000 * z} ${1000 * z}" style="left:${g.G.left - d.left}px;top:${g.G.top - d.top}px;width:${g.G.w}px;height:${g.G.w}px" aria-hidden="true"><g id="ink-live"></g></svg>`; document.body.append(box); return box;
}
const dot = (g, x, y) => [Math.round(((x - g.G.left) / g.G.u) * jr.z), Math.round(((y - g.G.top) / g.G.u) * jr.z)];
function ink(g, x, y) {
  const pt = dot(g, clamp(x, g.room.left, g.room.right), clamp(y, g.room.top, g.room.bottom)), end = g.pts[g.pts.length - 1]; if (Math.hypot(pt[0] - end[0], pt[1] - end[1]) < 8) return;
  g.pts.push(pt); if (g.pts.length >= 300) { g.lines.push(g.pts); g.pts = [pt]; g.kept = (g.kept || "") + inkArt({ b: A.b, c: A.ink, sw: A.sw, d: pathOf(g.lines[g.lines.length - 1]) }); }   // a very long line goes on as the next one
  if (!g.raf) g.raf = requestAnimationFrame(() => { g.raf = 0; const live = $("#ink-live"); if (live && grab === g) live.innerHTML = (g.kept || "") + inkArt({ b: A.b, c: A.ink, sw: A.sw, d: pathOf(g.pts) }); });
}
function rub(g, x, y, p) {
  const from = g.last || [x, y], n = Math.max(1, Math.ceil(Math.hypot(x - from[0], y - from[1]) / 6)), G = g.where = g.where || {}; g.last = [x, y]; let left = p.art;   // everything between here and the last report too, or a quick finger skips lines
  for (let i = 1; i <= n; i++) { const qx = from[0] + ((x - from[0]) * i) / n, qy = from[1] + ((y - from[1]) * i) / n; left = left.filter((q) => { if (q.k !== "ink") return true; const [lx, ly, z] = toLine(q, qx, qy, G); return !touches(q, lx, ly, (16 * z) / jr.z); }); }
  if (left.length === p.art.length) return; const keep = new Set(left);
  for (const q of p.art) if (!keep.has(q)) for (const el of document.querySelectorAll(`.spage [data-key="i${q.id}"], .spage [data-key="ti${q.id}"]`)) el.remove();
  g.gone += p.art.length - left.length; p.art = left;
}

/* ---------- zooming in ---------- */
// While two fingers are down only a transform changes. When they lift, the book is drawn at its new size, so it's sharp again.
function zoom(s) {
  const r = book().getBoundingClientRect(), z = jr.z, d = desk(); grab = { kind: "zoom", s, s0: s, z0: z, L: [r.left, r.top], c: [(s.x - r.left) / z, (s.y - r.top) / z], k: spread() && s.x < geo("f").left ? "w" : sheetOf("f") ? "f" : "w" };
  grab.sc = scrollerOf(grab.k); grab.y0 = grab.sc.scrollTop; grab.x0 = grab.sc.scrollLeft; HELD.on = true; d.classList.add("zooming");
}
function zooming(g) {
  g.raf = 0; const s = g.s, s0 = g.s0, by = s.d / s0.d; if (g.mode !== "zoom" && Math.abs(Math.log(by)) > (g.mode ? 0.14 : 0.06)) { g.mode = "zoom"; if (g.sc.scrollTop !== g.y0 || g.sc.scrollLeft !== g.x0) { g.sc.scrollTop = g.y0; g.sc.scrollLeft = g.x0; } book().style.willChange = "transform"; $("#frame") && ($("#frame").style.visibility = "hidden"); }
  if (g.mode !== "zoom") { if (g.mode || Math.hypot(s.x - s0.x, s.y - s0.y) > 8) { g.mode = "pan"; g.sc.scrollTop = g.y0 - (s.y - s0.y); g.sc.scrollLeft = g.x0 - (s.x - s0.x); gaps(); } return; }
  const raw = g.z0 * by; g.z = raw < 1 ? 1 - (1 - raw) * 0.45 : raw > CLOSEST ? CLOSEST + (raw - CLOSEST) * 0.2 : raw; g.at = [s.x - g.c[0] * g.z, s.y - g.c[1] * g.z];
  book().style.transform = `translate(${g.at[0] - g.L[0]}px,${g.at[1] - g.L[1]}px) scale(${g.z})`;
}
function zoomed(g) {
  if (g.raf) cancelAnimationFrame(g.raf); if (g.mode !== "pan") zooming(g); HELD.on = false; const d = desk(), b = book(); d.classList.remove("zooming"); b.style.willChange = ""; const f = $("#frame"); if (f) f.style.visibility = ""; if (g.mode !== "zoom") return owed();
  setZoom(g.z < 1.12 ? 1 : Math.min(g.z, CLOSEST), g.c, [g.s.x, g.s.y], g.k, { z: g.z, at: g.at }); owed();
}
/** Sets how far in the book is. c is a spot on it, in its own pixels, that should end up at a spot on the screen. from is how it looks right now, if that's different. */
export function setZoom(z, c, at, k = "f", from) {
  const b = book(), d = desk(); if (!b || !d) return; const was = jr.z, r0 = b.getBoundingClientRect(), v = d.getBoundingClientRect(); from = from || { z: was, at: [r0.left, r0.top] }; at = at || [v.left + v.width / 2, v.top + v.height / 2]; c = c || [(at[0] - from.at[0]) / from.z, (at[1] - from.at[1]) / from.z];
  const inner = was === 1 && scrollerOf(k), up = inner ? inner.scrollTop : 0, y = c[1] + up; jr.z = z = Math.round(z * 100) / 100; b.style.transform = ""; H.render();
  if (z > 1) { const L = b.getBoundingClientRect(), D = desk(); D.scrollLeft += L.left + c[0] * z - at[0]; D.scrollTop += L.top + y * z - at[1]; }
  else if (was > 1) { const L = b.getBoundingClientRect(); for (const q of ["w", "f"]) { const s = scrollerOf(q); if (s) s.scrollTop = Math.max(0, y - (at[1] - L.top)); } }
  gaps(); frame(); if (still() || !b.animate) return; const now = b.getBoundingClientRect(), s = z === 1 && scrollerOf(k), shift = s && was > 1 ? s.scrollTop : 0, dx = from.at[0] - now.left, dy = from.at[1] + (shift - (z > 1 ? up : 0)) * from.z - now.top; if (Math.abs(from.z / z - 1) < 0.02 && Math.hypot(dx, dy) < 6) return;
  const D = desk(); D.classList.add("zooming"); const run = b.animate([{ transform: `translate(${dx}px,${dy}px) scale(${from.z})` }, { transform: z > 1 ? `scale(${z})` : "none" }], { duration: 200, easing: "cubic-bezier(.2,.8,.3,1)" }), end = () => { D.classList.remove("zooming"); frame(); }; run.finished.then(end, end);
}

/* ---------- fingers ---------- */
// Drag anything where you want it. Two fingers move, size and turn it, and so do its two handles. A tap picks a thing, and a tap on a
// picked text box writes in it. Two fingers on the paper zoom in and out. A sideways swipe on the paper turns the page.
function pinch(el, had) {
  const s = span(); grab = { kind: "pinch", el, s }; lift(grab, had); const v = grab.now, [lo, hi] = sizeOf(el); Object.assign(grab, { lo, hi, d0: s.d, a0: s.a, w0: v.w, r0: v.r, vx: v.x - s.x, vy: v.y - s.y });
}
const hold = (e) => { e.preventDefault(); try { desk().setPointerCapture(e.pointerId); } catch (x) { /* fine without it */ } };
/** What two fingers are on: the thing that's picked, if either is on it or it's between them, or one they're both on that's big enough to take hold of. Anything else is zooming. */
function between(had) {
  const near = (el, all) => { const n = el && nodeOf(el.id); if (!n) return false; const s = span(), r = n.getBoundingClientRect(), on = ([x, y]) => x > r.left - 14 && x < r.right + 14 && y > r.top - 14 && y < r.bottom + 14, two = [...fingers.values()]; return all ? Math.min(r.width, r.height) > 56 && two.every(on) : on([s.x, s.y]) || two.some(on); };
  const el = H.picked(); return near(el) ? el : had && near(had, true) ? had : null;
}
function down(e) {
  if (!e.target.closest || (grab && grab.held)) return;
  if (e.isPrimary) { fingers.clear(); const g = grab; grab = null; if (g && g.kind === "zoom") zoomed(g); else if (g && g.el) drop(g); else if (g && g.box) g.box.remove(); if (HELD.on) owed(); }   // the first finger down: whatever was left over from before is let go
  const grip = e.target.closest("[data-grip]"), on = e.target.closest(".desk"), p = H.cur(); if (!on || jr.at === "cover") return;
  const base = { pid: e.pointerId, x: e.clientX, y: e.clientY };
  if (!p) { if (e.isPrimary && e.target.closest(".lf") && e.target !== document.activeElement && !e.target.closest(".swipe")) grab = { ...base, kind: "swipe", t: Date.now() }; return; }
  if (e.target.id === "box-edit") return;   // writing: leave the text area to the phone
  if (grip) {
    const el = H.picked(); if (!el || !nodeOf(el.id)) return; hold(e); fingers.set(e.pointerId, [e.clientX, e.clientY]); const g = grab = { ...base, kind: grip.dataset.grip, el }; lift(g); const v = g.now, u = g.U, a = v.r * RAD, c = Math.cos(a), s = Math.sin(a), w = g.from.wide, h = g.from.tall;
    if (g.kind === "spin") return Object.assign(g, { a0: Math.atan2(g.y - v.y, g.x - v.x) / RAD, r0: v.r });
    const [lo, hi] = sizeOf(el); return Object.assign(g, { lo, hi, a, w0: v.w, d0: Math.hypot(g.x - v.x, g.y - v.y) || 1, fx: v.x - (c * w - s * h) / 2, fy: v.y - (s * w + c * h) / 2, ox: v.x + (c * w - s * h) / 2 - g.x, oy: v.y + (s * w + c * h) / 2 - g.y, u });
  }
  fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size > 2) return; const drawing = A.tool === "draw" || A.tool === "erase";
  if (fingers.size === 2) {
    const g = grab, el = drawing ? null : g && g.kind === "move" && g.moved ? g.el : between(g && g.el); if (el) { hold(e); if (g && g.raf) cancelAnimationFrame(g.raf); A.sel = el.id; return pinch(el, g && g.el === el ? g : null); }
    if (g && (g.kind === "ink" || g.kind === "rub")) { if (g.kind === "rub" ? g.gone : g.lines.length || g.pts.length > 14) return; if (g.raf) cancelAnimationFrame(g.raf); if (g.box) g.box.remove(); }   // a second finger soon after the first meant to zoom, not to draw
    if (g && g.el) { grab = null; drop(g); } if (A.edit) { H.boxDone(); H.render(); } e.preventDefault(); return zoom(span());
  }
  if (A.edit) { H.boxDone(); A.sel = null; H.render(); grab = { ...base, kind: "tap", t: 0 }; return; }
  if (drawing) {
    if (grab) return; hold(e); settle(); HELD.on = true; const k = spread() ? (e.clientX < geo("f").left ? "w" : "f") : sheetOf("w") ? "w" : "f", d = desk().getBoundingClientRect(), b = book().getBoundingClientRect(); A.side = k;
    if (A.tool === "erase") { grab = { ...base, kind: "rub", gone: 0, was: JSON.stringify(p.art) }; return rub(grab, e.clientX, e.clientY, p); }
    const g = grab = { ...base, kind: "ink", k, G: geo(k), lines: [], room: { left: Math.max(b.left, d.left), right: Math.min(b.right, d.right), top: Math.max(b.top, d.top), bottom: Math.min(b.bottom, d.bottom) } }; g.pts = [dot(g, e.clientX, e.clientY)]; g.box = pen(g); return;
  }
  if (A.tool === "text") { grab = { ...base, kind: "tap", t: 0 }; return; }   // the tap itself says where the words go
  const free = !!e.target.closest(".fpage"), blank = free || !e.target.closest("input, textarea, button, label"), hit = e.target.closest(".el"), node = free || hit ? under(e.clientX, e.clientY) : null, el = node && p.art.find((x) => x.id === idOf(node));
  if (el) { hold(e); settle(); const g = grab = { ...base, kind: "move", el, was: el.id === A.sel }; lift(g); g.dx = g.now.x - g.x; g.dy = g.now.y - g.y; return; }
  if (!e.target.closest(".lf") || e.target === document.activeElement) return; grab = { ...base, kind: "tap", t: Date.now(), blank };
}
function moveTo(e) {
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]); const g = grab; if (!g) return;
  if (g.kind === "zoom") { if (fingers.size < 2) return; g.s = span(); if (!g.raf) g.raf = requestAnimationFrame(() => { if (grab === g) zooming(g); }); return; }
  if ((g.kind === "swipe" || g.kind === "tap") && fingers.size < 2) return carry(e, g);
  if (g.kind === "pinch") { if (fingers.size < 2) return; g.s = span(); start(g); return next(g); }
  if (e.pointerId !== g.pid) return;
  if (g.kind === "ink") { const all = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of all.length ? all : [e]) ink(g, q.clientX, q.clientY); return; }
  if (g.kind === "rub") { const p = H.cur(); if (p) rub(g, e.clientX, e.clientY, p); return; }
  if (!g.el) return;
  if (!g.moved) {   // a finger is never quite still, so a tap may wander a little. Past that it's a drag, and it catches up over the first tenth of a second.
    if (g.kind === "move") { const mx = e.clientX - g.x, my = e.clientY - g.y, d = Math.hypot(mx, my); if (d < 6) return; const k = 6 / d; g.lag = [mx * k, my * k]; }
    start(g);
  }
  g.x = e.clientX; g.y = e.clientY; next(g);
}
/** A sideways drag on the paper picks the page up, and it follows the finger from there. Zoomed in, a drag moves around the page instead. */
function carry(e, g) {
  const dx = e.clientX - g.x, dy = e.clientY - g.y; if (e.pointerId !== g.pid) return;
  if (g.held === undefined) {
    if (Math.hypot(dx, dy) < 10) return; if (jr.z > 1 || !g.t || Math.abs(dx) < Math.abs(dy) * 1.3) { g.held = null; return; }
    const dir = dx < 0 ? 1 : -1, to = H.nextStop(dir), lf = $("#app .leaves > .lf"); g.held = null; if (!to || !lf) return;
    g.dir = dir; g.wide = lf.clientWidth * (lay === "one" || jr.big ? 0.95 : 1.45); g.x1 = e.clientX; g.held = H.bookTo(to, dir, { held: true }); g.track = [];
    if (g.held) try { getSelection().removeAllRanges(); } catch (x) { /* nothing was selected */ }
  }
  if (!g.held) return; g.track.push([e.clientX, e.timeStamp]); if (g.track.length > 6) g.track.shift();
  g.p = ((g.x1 - e.clientX) * g.dir) / g.wide; if (!g.wait) { g.wait = true; requestAnimationFrame(() => { g.wait = false; g.held.seek(g.p); }); }
}
function letGo(e) {
  const both = fingers.size > 1; fingers.delete(e.pointerId); const g = grab, p = H.cur(); if (!g || (g.pid != null && e.pointerId !== g.pid)) return;
  if (g.kind === "zoom") { grab = null; fingers.clear(); return zoomed(g); }
  if (g.kind === "pinch" && fingers.size === 1 && g.moved && e.type === "pointerup") {   // one finger is still down: it carries on from there
    if (g.raf) cancelAnimationFrame(g.raf); g.raf = 0; pose(g); const [pid, [x, y]] = [...fingers][0]; grab = { kind: "move", pid, el: g.el, x, y, was: true }; lift(grab, g); Object.assign(grab, { dx: g.now.x - x, dy: g.now.y - y, t0: -1e4 }); return;
  }
  if (g.kind === "pinch" && fingers.size && both && !g.moved) { grab = null; drop(g); fingers.clear(); return owed(); }
  grab = null; const dx = e.clientX - g.x, dy = e.clientY - g.y;
  if (g.held) {   // over if it's a third of the way, or was flicked; otherwise it falls back
    const [a, b] = [g.track[0], g.track[g.track.length - 1]], v = a && b && b[1] > a[1] && e.timeStamp - b[1] < 90 ? ((a[0] - b[0]) * g.dir) / (b[1] - a[1]) : 0;   // held still before letting go: no speed
    return g.held.end(e.type === "pointerup" && v > -0.2 && (g.p > 0.3 || v > 0.25));
  }
  if (g.kind === "swipe" || g.kind === "tap") {
    if (e.type !== "pointerup") return; if (jr.z === 1 && g.t && Math.abs(dx) > 60 && Math.abs(dy) < Math.abs(dx) * 0.6 && Date.now() - g.t < 900) return H.turnPage(dx < 0 ? 1 : -1);
    if (g.kind === "tap" && g.t && Math.hypot(dx, dy) < 10) { if (A.sel) { H.boxDone(); A.sel = null; H.render(); last = null; } else if (g.blank) { const t = Date.now(); if (last && t - last.t < 420 && Math.hypot(last.x - e.clientX, last.y - e.clientY) < 28) { last = null; H.writeAt(e.clientX, e.clientY); } else last = { t, x: e.clientX, y: e.clientY }; } } return;
  }
  if (g.kind === "rub") { HELD.on = false; if (g.gone && p) { A.past = [...A.past.slice(-29), g.was]; H.edit(p); } return owed(); }
  if (g.kind === "ink") {
    if (g.raf) cancelAnimationFrame(g.raf); HELD.on = false; const end = () => { g.box.remove(); owed(); }; if (!p || e.type === "pointercancel") return end();
    if (H.full(p) || p.art.filter((x) => x.k === "ink").length >= 200) { end(); return H.toast("This page is full of doodles. Use More pages to keep going."); }
    const lines = [...g.lines, ...(g.pts.length > 1 || !g.lines.length ? [g.pts.length > 1 ? g.pts : [g.pts[0], [g.pts[0][0] + 1, g.pts[0][1] + 1]]] : [])];   // a tap leaves a dot
    H.before(); p.art = [...p.art, ...lines.map((q) => { const l = { id: H.id(), k: "ink", b: A.b, c: A.ink, sw: A.sw, d: pathOf(q), ...(jr.z > 1 ? { z: jr.z } : {}) }; keepLine(l, g.k); return l; })]; if (!spread()) A.pens = false; H.edit(p); return end();
  }
  if (e.type === "pointerup" && g.moved && g.kind !== "pinch") { g.x = e.clientX; g.y = e.clientY; }
  drop(g); if (g.moved || g.kind !== "move" || e.type !== "pointerup") return owed();
  if (g.was && g.el.k === "box") { H.before(); A.edit = true; H.render(); H.boxFocus(); return owed(); } if (A.sel !== g.el.id) { A.sel = g.el.id; A.side = pageOf(g.el); H.render(); reveal(A.sel); } owed();
}
export function watchHands(how) {
  H = how; document.addEventListener("pointerdown", down); document.addEventListener("pointermove", moveTo); document.addEventListener("pointerup", letGo); document.addEventListener("pointercancel", letGo);
  document.addEventListener("lostpointercapture", (e) => { if (e.target.closest && e.target.closest(".desk") && grab && (grab.el || grab.kind === "ink" || grab.kind === "rub") && (e.pointerId === grab.pid || fingers.has(e.pointerId))) letGo(e); });   // the phone took the finger back without saying so
  // The page may scroll under one finger, but not while that finger is holding or drawing something, and never under two.
  document.addEventListener("touchmove", (e) => { if (grab && e.cancelable && (grab.el || grab.box || grab.kind === "rub" || grab.kind === "zoom" || grab.held)) e.preventDefault(); }, { passive: false });
  for (const n of ["gesturestart", "gesturechange"]) document.addEventListener(n, (e) => { if (e.target.closest && e.target.closest(".book")) e.preventDefault(); }, { passive: false });
  let wait = 0; document.addEventListener("scroll", (e) => { if (!wait && e.target.closest && e.target.closest(".desk")) wait = requestAnimationFrame(() => { wait = 0; gaps(); if (!HELD.on) frame(); }); }, { capture: true, passive: true });
  addEventListener("resize", () => { if (!HELD.on && !(grab && grab.held)) fitPages(); });
}
