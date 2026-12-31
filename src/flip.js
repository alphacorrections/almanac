// Turning a page. The real book changes underneath at once, so nothing waits on the animation. What turns is a picture of
// the pages, thrown away when it lands.
//
// What keeps it smooth on a phone, found by filming it in Safari's engine:
//   - Drawing the pages is the slow part, not moving them. So everything is drawn first, sitting still, and the clock only
//     starts once that's done. Starting it right away used up most of the turn before the first frame showed.
//   - Each side is a flat layer of its own. The front of the page folds up to edge-on, then the back folds down from there.
//     No preserve-3d and no backface-visibility: Safari drops both inside anything that scrolls or clips.
//   - Only transform and opacity move, so the phone can run it without this script.
const FAR = "perspective(2100px)", IN = "cubic-bezier(.12,0,.39,0)", OUT = "cubic-bezier(.61,1,.88,1)", BOTH = "cubic-bezier(.37,0,.63,1)", DIM = 0.14;
let now = null, touched = null;
// The page keeps whatever a finger is on, because an iPhone stops reporting a drag once the thing under it leaves the page.
for (const n of ["pointerdown", "pointerup", "pointercancel"]) document.addEventListener(n, (e) => { touched = n === "pointerdown" ? e.target : null; }, true);
export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Lands whatever is in the air, right now. */
export function settle() { if (now) { const n = now; now = null; n(); } }

const sides = () => { const all = [...document.querySelectorAll("#app .leaves > .lf")]; return all.length > 1 ? { left: all[0], right: all[1] } : { one: all[0] || null }; };
const shot = (el) => el && { el, box: el.getBoundingClientRect(), top: el.scrollTop };
/** Makes a page a picture: it can't be tapped, found by a script, or read out. Text areas become plain text, which draws faster.
 *  Patterns keep their names, or crayon and glitter lines would vanish while the page turns. */
function flat(el) {
  for (const t of el.querySelectorAll("textarea")) {
    if (t === touched) continue; const d = document.createElement("div"); d.className = t.className; d.textContent = t.value || t.placeholder; if (!t.value) d.style.color = "var(--sub)";
    d.style.cssText += `;white-space:pre-wrap;height:${t.style.height || "auto"}`; t.replaceWith(d);
  }
  for (const x of el.querySelectorAll(".frame, .tray")) if (!x.contains(touched)) x.remove();
  for (const x of [el, ...el.querySelectorAll("*:not(pattern)")]) for (const a of ["id", "data-act", "data-key", "data-el", "data-grip", "for"]) x.removeAttribute(a);
  return el;
}
const copy = (el) => { const c = el.cloneNode(true), from = el.querySelectorAll("textarea, input"); c.querySelectorAll("textarea, input").forEach((t, i) => { if (t.nodeName === "TEXTAREA") t.value = from[i].value; else t.setAttribute("value", from[i].value); }); return c; };
function at(box, cls, inner) {
  const d = document.createElement("div"); d.className = cls; Object.assign(d.style, { left: box.left + "px", top: box.top + "px", width: box.width + "px", height: box.height + "px" });
  d.append(inner); return d;
}
/** Half of the open book, with the cover showing round the edge, for when the cover itself is what turns. wide is a page that fills both halves. */
function half(frame, box, page, side, wide) {
  const f = frame.cloneNode(false), blank = document.createElement("section"), mid = box.width / 2; blank.className = `lf ${side === "left" ? "right" : "left"}`; f.className = "leaves"; f.append(...(wide ? [page] : side === "left" ? [page, blank] : [blank, page]));
  Object.assign(f.style, { position: "absolute", margin: 0, top: 0, left: side === "left" ? 0 : -mid + "px", width: box.width + "px", height: box.height + "px" });
  return at({ left: box.left + (side === "left" ? 0 : mid), top: box.top, width: mid, height: box.height }, "halfbook", f);
}
/** Waits until what was just added has been drawn: until two frames in a row come at their usual pace. */
const drawn = () => new Promise((yes) => {
  let n = 0, good = 0, last = performance.now(); const t0 = last, f = () => { const p = performance.now(), gap = p - last; last = p; good = n++ && gap < 40 ? good + 1 : 0; if (good >= 2 || n > 14 || p - t0 > 900) yes(); else requestAnimationFrame(f); };
  requestAnimationFrame(f); setTimeout(yes, 1400);   // a page that isn't showing never gets a frame
});

/**
 * Runs change(), which redraws the book, and shows it as a page turning. dir is 1 for forward and -1 for back.
 * With held, the page follows a finger instead: it returns { seek(p), end(go) }, and undo() is run if the page falls back.
 */
export function turn(change, dir = 1, { cover = false, held = false, undo } = {}) {
  settle();
  const a = sides(), busy = document.activeElement; if (busy && busy.closest && busy.closest(".book") && busy.blur) busy.blur();
  if (still() || !(a.one || a.right) || !document.body.animate) { if (held) return null; change(); return Promise.resolve(); }
  const old = { left: shot(a.left), right: shot(a.right), one: shot(a.one) }, frameOf = () => document.querySelector("#app .leaves"), oldFrame = cover && frameOf().cloneNode(false), frameBox = frameOf().getBoundingClientRect();
  change();
  const b = sides(), next = { left: shot(b.left), right: shot(b.right), one: shot(b.one) }, was = [old.left, old.right, old.one].filter(Boolean);
  // The old pages themselves are the picture. That saves copying them, and a finger that's down on one stays on it.
  if (!(b.one || b.right) || was.some((x) => x.el.isConnected)) return held ? { seek() {}, end(go) { if (!go && undo) undo(); return Promise.resolve(go); } } : Promise.resolve();
  const air = document.createElement("div"), one = !!(old.one || next.one), leafs = []; air.className = "turning"; air.setAttribute("aria-hidden", "true"); air.inert = true;
  air.style.setProperty("--cover", getComputedStyle(document.querySelector(".book")).getPropertyValue("--cover"));
  const rest = (el) => { el.classList.add("resting"); air.append(el); };
  /** One side of the sheet that turns. from and to are its angles; part is which part of the turn it moves in. */
  const leaf = (el, edge, from, to, part) => {
    const dim = document.createElement("i"); dim.className = "dim"; el.classList.add("leafing"); el.style.transformOrigin = `${edge} 50%`; if (part !== "first" && from) el.style.opacity = 0.01; el.append(dim); air.append(el);
    const R = (d) => ({ transform: `${FAR} rotateY(${d}deg)` }), O = (o) => ({ opacity: o });
    leafs.push([el, part === "all" ? [{ ...R(from), easing: BOTH }, R(to)] : part === "first" ? [{ ...R(from), easing: IN }, { ...R(to), offset: 0.5 }, R(to)] : [R(from), { ...R(from), offset: 0.5, easing: OUT }, R(to)]],
      [dim, part === "all" ? [O(from ? DIM : 0), O(to ? DIM : 0)] : part === "first" ? [O(0), { ...O(DIM), offset: 0.5 }, O(DIM)] : [O(DIM), { ...O(DIM), offset: 0.5 }, O(0)]]);
  };
  const lay1 = old.one || old.right, turnTo = next.one || next.right, spread = !!(old.left || next.left), fade = !cover && !old.one !== !next.one, box = frameOf().getBoundingClientRect(), twin = old.one && spread ? copy(old.one.el) : null;
  for (const x of was) flat(x.el); if (twin) flat(twin);
  if (fade) for (const x of was) rest(at(x.box, "sheetof", x.el));   // between one big page and a pair there's nothing to turn, so the old ones melt away
  else if (cover && spread) {
    if (dir > 0) { leaf(at(old.right.box, "sheetof", old.right.el), "0%", 0, -90, "first"); leaf(half(frameOf(), box, flat(copy((next.one || next.left).el)), "left", next.one), "100%", 90, 0, "last"); }
    else { rest(half(oldFrame, frameBox, lay1.el, "right", old.one)); leaf(half(oldFrame, frameBox, twin || old.left.el, "left", old.one), "100%", 0, 90, "first"); leaf(at(next.right.box, "sheetof", flat(copy(next.right.el))), "0%", -90, 0, "last"); }
  } else if (one) {
    if (dir > 0) leaf(at(lay1.box, "sheetof", lay1.el), "0%", 0, -90, "all");
    else { let under = lay1.el; if (cover) { const f = oldFrame; f.className = "leaves"; f.append(lay1.el); Object.assign(f.style, { margin: 0, width: "100%", height: "100%" }); under = f; } rest(at(cover ? frameBox : lay1.box, "sheetof", under)); leaf(at(turnTo.box, "sheetof", flat(copy(turnTo.el))), "0%", -90, 0, "all"); }
  } else if (dir > 0) {
    rest(at(old.left.box, "sheetof", old.left.el)); leaf(at(old.right.box, "sheetof", old.right.el), "0%", 0, -90, "first"); leaf(at(next.left.box, "sheetof", flat(copy(next.left.el))), "100%", 90, 0, "last");
  } else {
    rest(at(old.right.box, "sheetof", old.right.el)); leaf(at(old.left.box, "sheetof", old.left.el), "100%", 0, 90, "first"); leaf(at(next.right.box, "sheetof", flat(copy(next.right.el))), "0%", -90, 0, "last");
  }
  if (fade) for (const el of air.children) leafs.push([el, [{ opacity: 1 }, { opacity: 0 }]]);
  if (cover && spread && dir > 0) document.body.dataset.opening = "";   // the left half of the book isn't there until the cover lands on it
  if (cover && dir < 0) document.body.dataset.closing = "";   // and the closed book isn't, until it's shut
  document.body.append(air);
  for (const x of was) if (x.top) { x.el.scrollTop = x.top; if (twin) twin.scrollTop = x.top; }

  const ms = fade ? 260 : cover ? 780 : one ? 430 : 600; let runs = null, gone = false, at0 = 0, kept = true, land;
  const over = new Promise((yes) => { land = yes; });
  const done = () => {
    if (gone) return; gone = true; if (now === done) now = null; if (!kept && undo) { undo(); const s = sides(); for (const k of ["left", "right", "one"]) if (s[k] && old[k]) s[k].scrollTop = old[k].top; }
    (runs || []).forEach((r) => r.cancel()); delete document.body.dataset.opening; delete document.body.dataset.closing; air.remove(); land(kept);
  };
  now = done;
  const begin = () => {
    runs = leafs.map(([el, frames]) => el.animate(frames, { duration: ms, fill: "both" })); for (const [el] of leafs) el.style.opacity = "";
    if (held) for (const r of runs) { r.pause(); r.currentTime = at0; }
  };
  const run = () => { Promise.all(runs.map((r) => r.finished)).then(done, done); setTimeout(done, ms + 900); };   // never leave a page hanging in the air
  const pics = [...air.querySelectorAll("img")].map((i) => (i.decode ? i.decode().catch(() => {}) : null)), ready = Promise.race([Promise.all(pics), new Promise((r) => setTimeout(r, 300))]).then(drawn).then(() => { if (!gone) begin(); });
  if (!held) { ready.then(() => { if (!gone) run(); }); return over; }
  return {
    /** p is how far across the finger has carried the page's edge, 0 to 1. */
    seek(p) {
      const H = Math.PI / 2; let t; p = Math.max(0, Math.min(1, p));
      if (fade) t = p; else if (one) { const bent = dir > 0 ? Math.acos(1 - p) / H : 1 - Math.acos(p) / H; t = Math.acos(1 - 2 * bent) / Math.PI; }
      else { const bent = Math.acos(1 - 2 * p) / H; t = bent <= 1 ? Math.acos(1 - bent) / Math.PI : 0.5 + Math.asin(bent - 1) / Math.PI; }
      at0 = Math.max(0, Math.min(ms - 1, t * ms)); if (runs) for (const r of runs) r.currentTime = at0;
    },
    /** Lets go: the page carries on over, or falls back. */
    end(go) {
      kept = go; ready.then(() => { if (gone) return; if (!go && at0 < 4) return done(); for (const r of runs) { r.playbackRate = go ? 1.25 : -1.25; r.play(); } run(); }); return over;
    },
  };
}
