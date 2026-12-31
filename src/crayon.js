// Coloring in. A drawing that changes is colored over the old one by a crayon, and a drawing can be colored by hand:
// swipe over it, it grows under the finger, and wherever the finger goes the color comes through.
//
// Both work the same way: the finished drawing is already underneath, and the old one lies on top and is rubbed away along a line.
import { burst } from "./flair.js";
import { still } from "./flip.js";

const NS = "http://www.w3.org/2000/svg"; let count = 0;
const node = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const spot = (i, k) => { const x = Math.sin(i * 91.7 + k * 47.3) * 43758.5453; return x - Math.floor(x); };
/** Lets the paper's grain show through a crayon line. */
const GRAIN = (id, s) => { let d = `M0 0H${s}V${s}H0z`; for (let i = 0; i < 26; i++) { const r = s * (0.018 + spot(i, 3) * 0.03), x = r + spot(i, 1) * (s - 2 * r), y = r + spot(i, 2) * (s - 2 * r), n = (v) => v.toFixed(2); d += `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0z`; } return `<pattern id="${id}" width="${s}" height="${s}" patternUnits="userSpaceOnUse" patternTransform="rotate(24)"><path style="fill:#000;stroke:none" fill-rule="evenodd" d="${d}"/></pattern>`; };

/** Turns a drawing into a cover that a line can be rubbed through. Returns it and the line. */
function cover(html, wide) {
  const svg = node(html), [x, y, w, h] = svg.getAttribute("viewBox").split(/\s+/).map(Number), id = `rub${++count}`, g = document.createElementNS(NS, "g"), pad = w * 0.4; while (svg.firstChild) g.append(svg.firstChild);
  svg.innerHTML = `<defs>${GRAIN(id + "g", w / 3.2)}<mask id="${id}" maskUnits="userSpaceOnUse" x="${x - pad}" y="${y - pad}" width="${w + 2 * pad}" height="${h + 2 * pad}"><rect x="${x - pad}" y="${y - pad}" width="${w + 2 * pad}" height="${h + 2 * pad}" fill="#fff" stroke="none"/><path class="line" style="fill:none;stroke:url(#${id}g);stroke-width:${w * wide}px;stroke-linecap:round;stroke-linejoin:round;vector-effect:none"/></mask></defs>`;
  g.setAttribute("mask", `url(#${id})`); svg.append(g); svg.classList.add("overdraw"); return { svg, line: svg.querySelector(".line"), box: [x, y, w, h] };
}
const CRAYON = (c) => `<svg class="crayon" viewBox="0 0 30 30" width="26" height="26"><g stroke="#2E2147" stroke-width="2" stroke-linejoin="round"><path d="M2.500 27.500L6 18.500l6 6z" fill="${c}"/><path d="M6 18.500L20.500 4l6 6L12 24.500z" fill="${c}"/><path d="M9.500 15l6 6M18 6.500l6 6" fill="none"/></g></svg>`;
/** The crayon to use. The page's own drawings say it in --c (their fill is still fading in when this is asked). A picked drawing has it on its first part. */
const colorOf = (svg) => { const m = svg.querySelector(".m"), s = !m && svg.querySelector(".st.on [style*=fill]"), c = m ? getComputedStyle(svg).getPropertyValue("--c").trim() : s ? getComputedStyle(s).fill : ""; return c && c !== "none" ? c : "var(--butter)"; };

/** Colors a drawing in by itself: old is how it looked a moment ago. The crayon goes back and forth across it. */
export function colorIn(svg, old, { ms = 620 } = {}) {
  if (still() || !svg || !old || !svg.animate || svg.outerHTML === old) return; const home = svg.parentElement; if (!home) return;
  const { svg: top, line, box: [x, y, w, h] } = cover(old, 0.27), n = 6; let d = `M${x - w * 0.02} ${y + h * 0.16}`; for (let i = 0; i < n; i++) d += `L${x + w * (i % 2 ? 0.02 : 0.98)} ${(y + h * (0.04 + ((i + 0.6) / n) * 0.96)).toFixed(1)}`; line.setAttribute("d", d);
  const long = line.getTotalLength ? line.getTotalLength() || w * n : w * n; Object.assign(line.style, { strokeDasharray: `${long} ${long}`, strokeDashoffset: long });
  const was = home.style.position; if (getComputedStyle(home).position === "static") home.style.position = "relative";
  Object.assign(top.style, { position: "absolute", left: svg.offsetLeft != null ? svg.offsetLeft + "px" : "0", top: "0", pointerEvents: "none" }); home.append(top);
  const a = svg.getBoundingClientRect(), b = top.getBoundingClientRect(), base = home.getBoundingClientRect(); Object.assign(top.style, { left: a.left - base.left - home.clientLeft + "px", top: a.top - base.top - home.clientTop + "px", width: a.width + "px", height: a.height + "px", margin: 0, maxWidth: "none" }); void b;
  const pen = node(CRAYON(colorOf(svg))), k = a.width / w, pts = Array.from({ length: 19 }, (_, i) => { const p = line.getPointAtLength((long * i) / 18); return { transform: `translate(${((p.x - x) * k).toFixed(1)}px,${((p.y - y) * k - 24).toFixed(1)}px)` }; });
  Object.assign(pen.style, { position: "absolute", left: top.style.left, top: top.style.top, pointerEvents: "none", zIndex: 2 }); home.append(pen);
  const over = () => { top.remove(); pen.remove(); home.style.position = was; };
  line.animate([{ strokeDashoffset: long }, { strokeDashoffset: 0 }], { duration: ms, easing: "cubic-bezier(.4,.1,.6,.9)", fill: "both" }); pen.animate(pts, { duration: ms, easing: "cubic-bezier(.4,.1,.6,.9)", fill: "both" });
  setTimeout(() => { pen.remove(); top.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "both" }).finished.then(over, over); }, ms); setTimeout(over, ms + 500);
}

/* ---------- by hand ---------- */
const SIZE = 212, SHAPES = "path, circle, ellipse, rect, polygon";
/**
 * Watches for a swipe across anything marked data-paint. ask(el) answers { name, was, now(n), steps, enough }: how the drawing looks
 * already, how it looks colored (n of steps of it, for a scale), and how much has to be covered. done(el, n) keeps it, and after(el)
 * is told once the drawing is back in its place. Marked data-paint="any", it can be started in any direction, up and down too.
 */
export function watchCrayon({ ask, done, after }) {
  let from = null, box = null, quiet = false;
  const paint = (x, y) => {
    const b = box; if (!b || b.over) return; const p = [((x - b.at.left) / b.at.width) * b.vb[2] + b.vb[0], ((y - b.at.top) / b.at.height) * b.vb[3] + b.vb[1]], last = b.last || p, reach = b.vb[2] * 0.095, gap = Math.hypot(p[0] - last[0], p[1] - last[1]), n = Math.max(1, Math.ceil(gap / (reach * 0.6)));
    if (b.last && gap < b.vb[2] * 0.012) return; b.d += b.last ? `L${p[0].toFixed(1)} ${p[1].toFixed(1)}` : `M${p[0].toFixed(1)} ${p[1].toFixed(1)}l.1 0`; b.last = p;
    for (let i = 0; i <= n; i++) { const qx = last[0] + ((p[0] - last[0]) * i) / n, qy = last[1] + ((p[1] - last[1]) * i) / n; for (const q of b.dots) if (!q[2] && Math.hypot(q[0] - qx, q[1] - qy) < reach) { q[2] = true; b.got++; } }
    if (!b.raf) b.raf = requestAnimationFrame(() => { b.raf = 0; if (box === b) { b.line.setAttribute("d", b.d); b.pen.style.transform = `translate(${x - b.home.left}px,${y - b.home.top - 26}px)`; } });
    const part = b.got / Math.max(1, b.dots.length);
    if (b.steps) { const v = Math.min(b.steps, Math.floor((part / b.enough) * b.steps + 0.25)); if (v !== b.v) { b.v = v; if (v) { const next = node(b.now(v)); b.under.replaceWith(next); b.under = next; } b.say.textContent = v ? `${v} of ${b.steps}` : b.name; } if (v === b.steps) finish(); }
    else if (part >= b.enough) finish();
  };
  function open(el, x, y) {
    const job = ask(el); if (!job) return false; const pic = el.querySelector("svg"), r = pic.getBoundingClientRect(), root = document.createElement("div"); root.id = "coloring";
    const edge = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--top")) || 0, left = Math.max(8, Math.min(innerWidth - SIZE - 8, r.x + r.width / 2 - SIZE / 2)), top = Math.max(edge + 10, Math.min(innerHeight - SIZE - 62, r.y + r.height / 2 - SIZE / 2));
    root.innerHTML = `<div class="veil"></div><div class="colorbox" role="dialog" aria-label="Color in ${job.name.replace(/[<>&"]/g, "")}" style="left:${left}px;top:${top}px"><div class="pic"></div><p></p></div>`;
    const card = root.querySelector(".colorbox"), at = card.querySelector(".pic"), say = card.querySelector("p"), size = Math.max(0.28, Math.min(1, r.width / 178)), under = node(job.now(job.steps || 1)), c = cover(job.was, 0.2); say.textContent = job.name; at.append(under, c.svg); document.body.append(root);
    const home = card.getBoundingClientRect(), pen = node(CRAYON(colorOf(under))); card.append(pen); box = { el, root, card, under, line: c.line, vb: c.box, at: under.getBoundingClientRect(), home, pen, say, size, d: "", dots: [], got: 0, v: 0, ...job };
    c.svg.style.pointerEvents = "none"; const N = 15; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const px = box.at.left + ((i + 0.5) / N) * box.at.width, py = box.at.top + ((j + 0.5) / N) * box.at.height; if (document.elementsFromPoint(px, py).some((n) => under.contains(n) && n.matches(SHAPES))) box.dots.push([box.vb[0] + ((i + 0.5) / N) * box.vb[2], box.vb[1] + ((j + 0.5) / N) * box.vb[3], false]); }
    if (job.steps) { under.style.opacity = 1; }
    if (!still()) card.animate([{ transform: `translate(${r.x + r.width / 2 - left - SIZE / 2}px,${r.y + r.height / 2 - top - home.height / 2}px) scale(${size})`, opacity: 0.5 }, { transform: "none", opacity: 1 }], { duration: 210, easing: "cubic-bezier(.2,1.2,.4,1)" });
    paint(x, y); return true;
  }
  function shut(kept) {
    const b = box; if (!b) return; box = null; clearTimeout(b.wait); let gone = false; const end = () => { if (gone) return; gone = true; b.root.remove(); if (kept && after) after(b.el); }, r = b.el.isConnected ? (b.el.querySelector("svg") || b.el).getBoundingClientRect() : null; b.root.style.pointerEvents = "none"; b.root.classList.add("going");
    if (still() || !r) return end();
    b.card.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${r.x + r.width / 2 - b.home.left - SIZE / 2}px,${r.y + r.height / 2 - b.home.top - b.home.height / 2}px) scale(${b.size * 0.86})`, opacity: kept ? 0.7 : 0 }], { duration: 230, easing: "cubic-bezier(.5,0,.6,1)", fill: "both" }).finished.then(end, end); setTimeout(end, 700);
  }
  function finish() {
    const b = box; if (!b || b.over) return; b.over = true; clearTimeout(b.wait); const v = b.steps ? b.v : 1; if (!v) return shut(false);
    b.pen.remove(); const top = b.card.querySelector(".overdraw"); if (still()) top.remove(); else top.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: "both" });
    if (!still()) b.under.animate([{ transform: "none" }, { transform: "scale(1.1) rotate(-3deg)", offset: 0.4 }, { transform: "scale(.98) rotate(1deg)", offset: 0.75 }, { transform: "none" }], { duration: 420, easing: "ease-out" });
    burst(b.at.left + b.at.width / 2, b.at.top + b.at.height / 2, { n: 14, reach: 104, ring: true, color: "butter" }); done(b.el, v); b.el = document.querySelector(`[data-key="${CSS.escape(b.el.dataset.key)}"]`) || b.el; setTimeout(() => { if (box === b) shut(true); }, still() ? 0 : 520);
  }
  document.addEventListener("pointerdown", (e) => {
    if (box) { e.preventDefault(); if (box.over) return; clearTimeout(box.wait); if (!e.target.closest || !e.target.closest(".colorbox")) { quiet = true; setTimeout(() => { quiet = false; }, 400); return settle(); } from = { pid: e.pointerId, on: true }; box.last = null; return paint(e.clientX, e.clientY); }
    from = null; quiet = false; if (e.button || !e.isPrimary || !e.target.closest) return; const el = e.target.closest("[data-paint]"); if (el && (!document.body.classList.contains("held") || el.closest(".sheet"))) from = { pid: e.pointerId, el, x: e.clientX, y: e.clientY, touch: e.pointerType !== "mouse" };
  });
  const moved = (e) => {
    if (!from || e.pointerId !== from.pid) return; if (from.on) { const all = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of all.length ? all : [e]) paint(q.clientX, q.clientY); return; }
    const dx = Math.abs(e.clientX - from.x), dy = Math.abs(e.clientY - from.y); if (Math.max(dx, dy) < 9) return; if (from.touch && dy > dx && from.el.dataset.paint !== "any") { from = null; return; }   // up or down is the page being scrolled
    const { el, x, y } = from; if (!open(el, x, y)) { from = null; return; } from.on = quiet = true; paint(e.clientX, e.clientY);
  };
  document.addEventListener("pointermove", moved);
  /** Let go of: a scale keeps what it got to. Anything else waits a moment for the next stroke, then keeps it if it was mostly there. */
  const up = () => { if (!from) return; const on = from.on; from = null; if (!on) return; setTimeout(() => { quiet = false; }, 350); if (!box || box.over) return; box.last = null; clearTimeout(box.wait); box.wait = setTimeout(settle, box.steps && box.v ? 700 : 2600); };
  function settle() { const b = box; if (!b || b.over) return; if (b.steps ? b.v : b.got / Math.max(1, b.dots.length) > b.enough * 0.75) finish(); else shut(false); }
  document.addEventListener("pointerup", up); document.addEventListener("pointercancel", up);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && box && !box.over) shut(false); });
  document.addEventListener("touchmove", (e) => { if ((box || (from && from.on)) && e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener("click", (e) => { if (quiet || box) { quiet = false; e.preventDefault(); e.stopPropagation(); } }, true);   // the end of a swipe isn't a tap
}
