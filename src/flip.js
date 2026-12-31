// Turning a page. The real book changes underneath at once, so nothing waits on the animation. What turns is a picture of
// the pages, thrown away when it lands.
//
// A page bends as it goes over (curl.js works out how). It's cut into upright strips, each a flat layer showing its own part of
// the page, with the other side of the paper on a second set. A cover is a board, so it swings over in one piece.
//
// What keeps it smooth on a phone, found by filming it in Safari's engine:
//   - Drawing the pages is the slow part, not moving them. So everything is drawn first, sitting still, and the clock only
//     starts once that's done. Starting it right away used up most of the turn before the first frame showed.
//   - A strip only holds what shows in it: stickers, photos and lines that fall outside it are left out of its copy.
//   - Every layer is flat and placed on its own. No preserve-3d and no backface-visibility: Safari drops both inside anything
//     that scrolls or clips.
//   - Only transform, opacity and brightness change, so the phone can run it without this script.
import { sheet, when } from "./curl.js";
import { night } from "./theme.js";
const FAR = "perspective(2100px)", IN = "cubic-bezier(.12,0,.39,0)", OUT = "cubic-bezier(.61,1,.88,1)", BOTH = "cubic-bezier(.37,0,.63,1)", DIM = 0.14;
let now = null, touched = null;
// The page keeps whatever a finger is on, because an iPhone stops reporting a drag once the thing under it leaves the page.
for (const n of ["pointerdown", "pointerup", "pointercancel"]) document.addEventListener(n, (e) => { touched = n === "pointerdown" ? e.target : null; }, true);
export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Lands whatever is in the air, right now. */
export function settle() { if (now) { const n = now; now = null; n(); } }

const sides = () => { const all = [...document.querySelectorAll("#app .leaves > .lf")]; return all.length > 1 ? { left: all[0], right: all[1] } : { one: all[0] || null }; };
/** The part of a page that scrolls. */
const rolls = (el) => el.querySelector(".sheetbox") || el;
const shot = (el) => el && { el, box: el.getBoundingClientRect(), top: rolls(el).scrollTop, tools: tools(el) };
/** Closed, the Duo's tools lie on the page itself, so they go over with it. */
function tools(el) {
  const d = document.documentElement.hasAttribute("data-fold") && document.querySelector("#app .book .dock"); if (!d) return null;
  const r = d.getBoundingClientRect(), b = el.getBoundingClientRect(), box = document.createElement("div"), c = d.cloneNode(true); box.dataset.side = d.parentElement.dataset.side || "w"; box.className = "toolpic"; c.style.cssText = "margin:0;width:100%;height:100%"; box.append(c);
  Object.assign(box.style, { left: r.left - b.left + "px", top: r.top - b.top + (rolls(el) === el ? el.scrollTop : 0) + "px", width: r.width + "px", height: r.height + "px" }); return flat(box);
}
/** A page as a picture, with its tools if they lie on it. */
const picture = (x, el) => { flat(el); if (x.tools) el.append(x.tools.cloneNode(true)); return el; };
/** Makes a page a picture: it can't be tapped, found by a script, or read out. Text areas become plain text, which draws faster.
 *  Patterns keep their names, or crayon and glitter lines would vanish while the page turns. */
function flat(el) {
  for (const t of el.querySelectorAll("textarea")) {
    if (t === touched) continue; const d = document.createElement("div"); d.className = t.className; d.textContent = t.value || t.placeholder; if (!t.value) d.style.color = "var(--sub)";
    d.style.cssText += `;white-space:pre-wrap;height:${t.style.height || "auto"}`; t.replaceWith(d);
  }
  for (const x of [el, ...el.querySelectorAll("*:not(pattern)")]) for (const a of ["id", "data-act", "data-key", "data-el", "data-twin", "data-grip", "for"]) x.removeAttribute(a);
  return el;
}
const copy = (el) => { const c = el.cloneNode(true), from = el.querySelectorAll("textarea, input"); c.querySelectorAll("textarea, input").forEach((t, i) => { if (t.nodeName === "TEXTAREA") t.value = from[i].value; else t.setAttribute("value", from[i].value); }); return c; };
const rectOf = (b) => ({ left: b.left, top: b.top, right: b.right, width: b.width, height: b.height });
function at(box, cls, inner) {
  const d = document.createElement("div"); d.className = cls; Object.assign(d.style, { left: box.left + "px", top: box.top + "px", width: box.width + "px", height: box.height + "px" });
  d.append(inner); return d;
}
const PLACED = ".el, .inks > g";
/** Where everything placed by hand sits across the page, so each strip can leave out what it wouldn't show. Asked while the page is still in the book. */
const spots = (x) => { if (x) x.spots = [...x.el.querySelectorAll(PLACED)].map((n) => { const b = n.getBoundingClientRect(); return [b.left - x.box.left - 8, b.right - x.box.left + 8]; }); return x; };
const paper = (cls) => { const e = document.createElement("section"); e.className = `lf ${cls}`; return e; };
/** One side of a sheet of paper, as n upright strips. The first is the one at the spine, and all of them start there: they're carried out to their places. x is the page to show, or nothing for blank paper. */
function strips(x, box, n, right, z) {
  const w = box.width / n, base = x ? picture(x, copy(x.el)) : null, out = [];
  for (let i = 0; i < n; i++) {
    const from = right ? i * w : box.width - (i + 1) * w, page = base ? base.cloneNode(true) : paper(right ? "right" : "left blank"), s = document.createElement("div"), wide = w + (i < n - 1 ? 1.5 : 0);
    if (base && x.spots) [...page.querySelectorAll(PLACED)].forEach((q, k) => { const b = x.spots[k]; if (b && (b[1] < from - 2 || b[0] > from + w + 2)) q.remove(); });
    s.className = `strip${i === n - 1 ? (right ? " edge" : " edge other") : ""}`; Object.assign(s.style, { left: (right ? box.left : box.right - wide) + "px", top: box.top + "px", width: wide + "px", height: box.height + "px", zIndex: z(i), transformOrigin: `${right ? 0 : 100}% 50%` });
    s.append(at({ left: right ? -from : -from + (wide - w), top: 0, width: box.width, height: box.height }, "sheetof", page)); if (x && x.top) s.top = [rolls(page), x.top]; out.push(s);
  }
  return out;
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
 * leap is how many sheets go over: more than one for a jump, and the ones between are blank.
 */
export function turn(change, dir = 1, { cover = false, held = false, undo, leap = 1 } = {}) {
  settle();
  const a = sides(), busy = document.activeElement; if (busy && busy.closest && busy.closest(".book") && busy.blur) busy.blur();
  if (still() || !(a.one || a.right) || !document.body.animate) { if (held) return null; change(); return Promise.resolve(); }
  const old = { left: shot(a.left), right: shot(a.right), one: shot(a.one) }, frameOf = () => document.querySelector("#app .leaves"), oldFrame = cover && frameOf().cloneNode(false), frameBox = frameOf().getBoundingClientRect();
  if (!cover) spots(old.one || (dir > 0 ? old.right : old.left));
  change();
  const b = sides(), next = { left: shot(b.left), right: shot(b.right), one: shot(b.one) }, was = [old.left, old.right, old.one].filter(Boolean);
  // The old pages themselves are the picture. That saves copying them, and a finger that's down on one stays on it.
  if (!(b.one || b.right) || was.some((x) => x.el.isConnected)) return held ? { seek() {}, end(go) { if (!go && undo) undo(); return Promise.resolve(go); } } : Promise.resolve();
  const air = document.createElement("div"), one = !!(old.one || next.one), leafs = []; air.className = "turning"; air.setAttribute("aria-hidden", "true"); air.inert = true;
  air.style.setProperty("--cover", getComputedStyle(document.querySelector(".book")).getPropertyValue("--cover"));
  const rest = (el) => { el.classList.add("resting"); air.append(el); }, casts = {}; let bendy = null;
  /** The page itself, out of sight. A finger that's down on it stays on it: an iPhone stops reporting a drag once the thing under it leaves the page. */
  const keep = (x) => { const d = at(x.box, "keeping", x.el); air.append(d); };
  /** One side of the sheet that turns. from and to are its angles; part is which part of the turn it moves in. */
  const leaf = (el, edge, from, to, part) => {
    const dim = document.createElement("i"); dim.className = "dim"; el.classList.add("leafing"); el.style.transformOrigin = `${edge} 50%`; if (part !== "first" && from) el.style.opacity = 0.01; el.append(dim); air.append(el);
    const R = (d) => ({ transform: `${FAR} rotateY(${d}deg)` }), O = (o) => ({ opacity: o });
    leafs.push([el, part === "all" ? [{ ...R(from), easing: BOTH }, R(to)] : part === "first" ? [{ ...R(from), easing: IN }, { ...R(to), offset: 0.5 }, R(to)] : [R(from), { ...R(from), offset: 0.5, easing: OUT }, R(to)]],
      [dim, part === "all" ? [O(from ? DIM : 0), O(to ? DIM : 0)] : part === "first" ? [O(0), { ...O(DIM), offset: 0.5 }, O(DIM)] : [O(DIM), { ...O(DIM), offset: 0.5 }, O(0)]]);
  };
  const lay1 = old.one || old.right, turnTo = next.one || next.right, spread = !!(old.left || next.left), fade = !cover && !old.one !== !next.one, box = frameOf().getBoundingClientRect(), twin = old.one && spread ? copy(old.one.el) : null;
  for (const x of was) picture(x, x.el); if (twin) picture(old.one, twin);
  if (fade) for (const x of was) rest(at(x.box, "sheetof", x.el));   // between one big page and a pair there's nothing to turn, so the old ones melt away
  else if (cover && spread) {
    if (dir > 0) { leaf(at(old.right.box, "sheetof", old.right.el), "0%", 0, -90, "first"); leaf(half(frameOf(), box, picture(next.one || next.left, copy((next.one || next.left).el)), "left", next.one), "100%", 90, 0, "last"); }
    else { rest(half(oldFrame, frameBox, lay1.el, "right", old.one)); leaf(half(oldFrame, frameBox, twin || old.left.el, "left", old.one), "100%", 0, 90, "first"); leaf(at(next.right.box, "sheetof", picture(next.right, copy(next.right.el))), "0%", -90, 0, "last"); }
  } else if (one && cover) {
    if (dir > 0) leaf(at(lay1.box, "sheetof", lay1.el), "0%", 0, -90, "all");
    else { const f = oldFrame; f.className = "leaves"; f.append(lay1.el); Object.assign(f.style, { margin: 0, width: "100%", height: "100%" }); rest(at(frameBox, "sheetof", f)); leaf(at(turnTo.box, "sheetof", picture(turnTo, copy(turnTo.el))), "0%", -90, 0, "all"); }
  } else {
    // front is the right-hand side of the sheet, back the left-hand side. Going back is the same turn played the other way.
    const go = dir > 0, front = go ? old.one || old.right : spots(next.one || next.right), back = one ? null : go ? spots(next.left) : old.left, flatOne = go ? old.left : old.one || old.right, turned = go ? front : back, boxR = front.box, boxL = back ? back.box : boxR;
    if (flatOne) rest(at(flatOne.box, "sheetof", flatOne.el)); if (turned) keep(turned);
    const heavy = Math.max(...[front, back].filter(Boolean).map((x) => x.el.querySelectorAll("*").length - x.el.querySelectorAll(".things *, .inks *").length)), n = Math.max(7, Math.min(10, Math.round(2400 / heavy))), many = held ? 1 : leap, gap = many > 1 ? 0.52 / (many + 1) : 0; bendy = { n, w: boxR.width, dir, one, dark: night };
    for (const [side, box] of [["right", boxR], ...(one ? [] : [["left", boxL]])]) { const c = document.createElement("div"), i = document.createElement("i"); c.className = `cast ${side}`; c.append(i); Object.assign(c.style, { left: box.left + "px", top: box.top + "px", width: box.width + "px", height: box.height + "px" }); air.append(c); casts[side] = i; }
    for (let k = 0; k < many; k++) {
      const first = k === 0, last = k === many - 1, showR = go ? first : last, showL = go ? last : first, part = { from: k * gap, to: 1 - (many - 1 - k) * gap }, turns = sheet({ ...bendy, ...part }), m = many === 1 ? n : n - 2, blank = many > 1 && !(showR && showL) ? sheet({ ...bendy, ...part, n: m }) : null;
      const zR = (i) => (go ? 60 - k * 14 : 4 + k * 14) + i, zL = (i) => 100 + (go ? k * 14 : (many - k) * 14) + i;
      const R = strips(showR ? front : null, boxR, showR ? n : m, true, zR), L = one ? strips(null, { ...rectOf(boxR), left: boxR.left - boxR.width, right: boxR.left }, m === n ? n : m, false, zL) : strips(showL ? back : null, boxL, showL ? n : m, false, zL);
      const put = (el, [f, o]) => { air.append(el); leafs.push([el, f], [el, o]); Object.assign(el.style, { transform: f[0].transform, filter: f[0].filter, opacity: o[0].opacity || 0.01 }); };   // where it starts, so it's drawn there before anything moves
      R.forEach((el, i) => put(el, (showR ? turns : blank).front[i])); L.forEach((el, i) => put(el, ((one ? m === n : showL) ? turns : blank).back[i]));
      if (k === (many >> 1)) { leafs.push([casts.right, turns.right]); if (casts.left) leafs.push([casts.left, turns.left]); }
    }
  }
  if (fade) for (const el of air.children) leafs.push([el, [{ opacity: 1 }, { opacity: 0 }]]);
  if (cover && spread && dir > 0) document.body.dataset.opening = "";   // the left half of the book isn't there until the cover lands on it
  if (cover && dir < 0) document.body.dataset.closing = "";   // and the closed book isn't, until it's shut
  document.body.append(air);
  for (const x of was) if (x.top) { rolls(x.el).scrollTop = x.top; if (twin) rolls(twin).scrollTop = x.top; }
  for (const x of air.querySelectorAll(".strip")) if (x.top) x.top[0].scrollTop = x.top[1];

  const ms = fade ? 260 : cover ? 780 : (one ? 620 : 820) + (held ? 0 : (leap - 1) * 110); let runs = null, gone = false, at0 = 0, kept = true, land;
  const over = new Promise((yes) => { land = yes; });
  const done = () => {
    if (gone) return; gone = true; if (now === done) now = null; if (!kept && undo) { undo(); const s = sides(); for (const k of ["left", "right", "one"]) if (s[k] && old[k]) rolls(s[k]).scrollTop = old[k].top; }
    (runs || []).forEach((r) => r.cancel()); delete document.body.dataset.opening; delete document.body.dataset.closing; air.remove(); land(kept);
  };
  now = done;
  const begin = () => { air.dataset.moving = "";
    runs = leafs.map(([el, frames]) => el.animate(frames, { duration: ms, fill: "both" })); for (const [el] of leafs) el.style.opacity = "";
    if (held) for (const r of runs) { r.pause(); r.currentTime = at0; }
  };
  const run = () => { Promise.all(runs.map((r) => r.finished)).then(done, done); setTimeout(done, ms + 900); };   // never leave a page hanging in the air
  const pics = [...air.querySelectorAll("img")].map((i) => (i.decode ? i.decode().catch(() => {}) : null)), ready = Promise.race([Promise.all(pics), new Promise((r) => setTimeout(r, 300))]).then(drawn).then(() => { if (!gone) begin(); });
  if (!held) { ready.then(() => { if (!gone) run(); }); return over; }
  return {
    /** p is how far across the finger has carried the page's edge, 0 to 1. */
    seek(p) {
      p = Math.max(0, Math.min(1, p)); const t = fade || !bendy ? p : when(p, bendy);
      at0 = Math.max(0, Math.min(ms - 1, t * ms)); if (runs) for (const r of runs) r.currentTime = at0;
    },
    /** Lets go: the page carries on over, or falls back. */
    end(go) {
      kept = go; ready.then(() => { if (gone) return; if (!go && at0 < 4) return done(); for (const r of runs) { r.playbackRate = go ? 1.25 : -1.25; r.play(); } run(); }); return over;
    },
  };
}
