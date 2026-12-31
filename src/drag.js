// Hold a block on the timeline, then slide it to another time, or onto a day in the week above.
// The timeline isn't drawn to one scale (a long gap takes no more room than a short one), so the time under a block
// is worked out from the blocks and gaps around it.
import { fmtTime } from "./dates.js";

export const DRAG = { on: false, again: false };
const HOLD = 350, QUARTER = 15;

/** The time at height y, from points [{ y, m }] going down the page. Past either end, one pixel is one minute. */
export function timeAt(points, y) {
  const p = [...points].sort((a, b) => a.y - b.y || a.m - b.m); if (!p.length) return null;
  let top = -1; for (const x of p) { x.m = Math.max(x.m, top); top = x.m; }
  let m; const z = p[p.length - 1];
  if (y <= p[0].y) m = p[0].m - (p[0].y - y); else if (y >= z.y) m = z.m + (y - z.y);
  else { const i = p.findIndex((x) => x.y > y), a = p[i - 1], b = p[i]; m = a.m + (b.m - a.m) * (y - a.y) / (b.y - a.y || 1); }
  return Math.max(0, Math.min(1440 - QUARTER, Math.round(m / QUARTER) * QUARTER));
}

/** drop({ id, day, date, time }) is called when a block lands somewhere new. time is undefined when only the day changed. */
export function watchDrag({ drop, redraw, start }) {
  let d = null, quiet = false;
  const page = (el) => { const r = el.getBoundingClientRect(); return { top: r.top + scrollY, bottom: r.bottom + scrollY }; };
  const stop = () => { if (!d) return; clearTimeout(d.timer); cancelAnimationFrame(d.raf); };
  function lift() {
    if (!d || !d.el.isConnected) { d = null; return; }
    const flow = d.el.closest(".flow"), me = d.el.querySelector(".shape").getBoundingClientRect(), split = flow.querySelector(".split");
    d.live = DRAG.on = true; d.day = flow.dataset.day; d.top = me.top + scrollY; d.y0 = d.y + scrollY;
    d.points = [...flow.querySelectorAll("[data-at]")].filter((x) => x !== d.el).flatMap((x) => { const b = page(x.querySelector(".shape") || x), at = +x.dataset.at, end = x.dataset.end ? +x.dataset.end : at; return x.dataset.end ? [{ y: b.top, m: at }, { y: b.bottom, m: end }] : [{ y: b.top, m: at }]; });
    if (d.el.dataset.at) d.points.push({ y: d.top, m: +d.el.dataset.at });
    if (!d.points.length) d.points.push({ y: page(flow).bottom, m: start(d.day) });
    d.free = split && page(split).top;   // above this, a block has no time
    d.tag = document.createElement("div"); d.tag.id = "dragtag"; d.tag.setAttribute("role", "status"); document.body.append(d.tag);
    d.el.classList.add("lift"); document.body.classList.add("dragging");
    if (navigator.vibrate) navigator.vibrate(12);
    follow(); d.raf = requestAnimationFrame(roll);
  }
  function roll() {   // near the top or bottom of the screen, the page moves along
    if (!d || !d.live) return;
    const by = d.y < 70 ? -7 : d.y > innerHeight - 120 ? 7 : 0; if (by) { scrollBy(0, by); follow(); }
    d.raf = requestAnimationFrame(roll);
  }
  function follow() {
    const dy = d.y + scrollY - d.y0, top = d.top + dy, only = d.el.dataset.drag === "day"; d.el.style.transform = `translateY(${dy}px)`;
    const hit = document.elementFromPoint(d.x, d.y), cell = hit && hit.closest('[data-act="day"][data-day]'); if (d.cell && d.cell !== cell) d.cell.classList.remove("hit"); d.cell = cell; if (cell) cell.classList.add("hit"); d.el.classList.toggle("small", !!cell);
    d.to = null; let say = "";
    if (cell) { if (cell.dataset.day !== d.day) d.to = { date: cell.dataset.day }; say = new Date(cell.dataset.day + "T12:00").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }); }
    else if (only) say = "Slide it to a day above";
    else if (Math.abs(dy) < 10) say = d.el.dataset.at ? fmtTime(+d.el.dataset.at) : "Slide it to a time or a day";
    else if (d.free != null && top + 24 < d.free) { say = "Any time"; if (d.el.dataset.at) d.to = { date: d.day, time: null }; }
    else { const m = timeAt(d.points.map((p) => ({ ...p })), top); say = fmtTime(m); if (String(m) !== d.el.dataset.at) d.to = { date: d.day, time: m }; }
    d.tag.textContent = say; d.tag.style.top = `${Math.max(8, d.y - 74)}px`;
  }
  function end(land) {
    if (!d) return; stop(); const was = d; d = null; if (!was.live) return;
    quiet = true; setTimeout(() => { quiet = false; }, 350); DRAG.on = false; was.tag.remove(); if (was.cell) was.cell.classList.remove("hit"); was.el.classList.remove("lift", "small"); if (!(land && was.to)) was.el.style.transform = ""; document.body.classList.remove("dragging");
    if (land && was.to) drop({ id: was.id, day: was.day, ...was.to }); else if (DRAG.again) redraw(); DRAG.again = false;
  }
  document.addEventListener("pointerdown", (e) => {
    if (d) return end(false); if (e.button || !e.isPrimary) return;
    const el = e.target.closest(".flow .blk[data-drag]"); if (!el || e.target.closest(".tick, .steplist") || document.body.classList.contains("held")) return;
    d = { el, id: el.dataset.id, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, touch: e.pointerType !== "mouse", live: false };
    if (d.touch) d.timer = setTimeout(lift, HOLD);
  });
  document.addEventListener("pointermove", (e) => {
    if (!d || !e.isPrimary) return; d.x = e.clientX; d.y = e.clientY;
    if (d.live) return follow();
    if (Math.hypot(d.x - d.sx, d.y - d.sy) > 8) { if (d.touch) { stop(); d = null; } else { d.y = d.sy; lift(); d && (d.y = e.clientY, follow()); } }
  });
  document.addEventListener("pointerup", () => end(true)); document.addEventListener("pointercancel", () => end(false));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && d && d.live) end(false); });
  // While a block is held, the page stays put. This has to be ready before the finger moves, so it's always here.
  document.addEventListener("touchmove", (e) => { if (d && d.live && e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener("contextmenu", (e) => { if (d && (d.live || d.touch)) e.preventDefault(); });
  document.addEventListener("click", (e) => { if (quiet) { e.preventDefault(); e.stopPropagation(); } }, true);   // letting go isn't a tap
}
