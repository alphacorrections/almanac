// The flourishes: things land with a pop, finished things send up a few stars, pop-ups rise and rows slide to make room.
// Each is short, happens because of something the person did, and only moves layers that are thrown away after.
// With reduced motion on, none of it runs.
import { still } from "./flip.js";

const BITS = {
  star: "M12 2.500l2.900 6 6.600.9-4.800 4.600 1.200 6.500L12 17.400 6.100 20.500l1.200-6.500L2.500 9.400l6.600-.9z", heart: "M12 20s-7-4.400-7-9.500A3.900 3.900 0 0 1 12 8a3.900 3.900 0 0 1 7 2.500C19 15.600 12 20 12 20z",
  dot: "M12 5.500a6.500 6.500 0 1 1-.1 0z", spark: "M12 2l2.600 7.400L22 12l-7.400 2.600L12 22l-2.600-7.400L2 12l7.400-2.600z", dash: "M5 9.500c5-2 9-2 14 0v5c-5-2-9-2-14 0z",
};
const COLORS = ["pink", "butter", "mint", "sky", "lilac", "coral"], pick = (a, i) => a[i % a.length], some = (a, b) => a + Math.random() * (b - a);
function air() { let el = document.getElementById("flair"); if (!el) { el = document.createElement("div"); el.id = "flair"; el.setAttribute("aria-hidden", "true"); document.body.append(el); } return el; }
/** Plays something and clears it away, even if the phone never says it finished. */
function play(el, frames, o, last = true) { const a = el.animate(frames, { fill: "both", ...o }), gone = () => { if (last) el.remove(); }; a.finished.then(gone, gone); if (last) setTimeout(gone, (o.duration || 0) + (o.delay || 0) + 400); return a; }
function bit(kind, color, size, x, y) {
  const d = document.createElement("i"); d.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><path d="${BITS[kind]}" fill="var(--${color})" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round"/></svg>`;
  Object.assign(d.style, { left: x - size / 2 + "px", top: y - size / 2 + "px" }); air().append(d); return d;
}
/** A handful of drawn bits thrown out from one spot. color leads, and the rest of the markers join in when there are many. */
export function burst(x, y, { n = 8, reach = 46, color = "butter", kinds = ["star", "dot", "spark", "dash"], ring = false } = {}) {
  if (still() || !document.body.animate) return;
  if (ring) { const r = document.createElement("i"); r.className = "ring"; Object.assign(r.style, { left: x - 26 + "px", top: y - 26 + "px", borderColor: `var(--${color})` }); air().append(r); play(r, [{ transform: "scale(.3)", opacity: 1 }, { transform: `scale(${reach / 24})`, opacity: 0 }], { duration: 480, easing: "cubic-bezier(.2,.7,.3,1)" }); }
  const turn = some(0, 6.28); for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * 6.283 + some(-0.25, 0.25), far = reach * some(0.65, 1.15), dx = Math.cos(a) * far, dy = Math.sin(a) * far, spin = some(-140, 140), el = bit(pick(kinds, i), i % 2 ? pick(COLORS, i * 5 + 1) : color, some(11, 18), x, y);
    play(el, [{ transform: "scale(.2)", opacity: 1 }, { transform: `translate(${dx}px,${dy - 8}px) scale(1) rotate(${spin * 0.7}deg)`, opacity: 1, offset: 0.45, easing: "ease-in" }, { transform: `translate(${dx * 1.15}px,${dy + 26}px) scale(.55) rotate(${spin}deg)`, opacity: 0 }], { duration: some(620, 860), easing: "cubic-bezier(.15,.8,.3,1)" });
  }
}
const middle = (el) => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r]; };
export const burstAt = (el, o) => { if (el) { const [x, y] = middle(el); burst(x, y, o); } };
/** Everything for the day is done: stars drift down the whole screen. */
export function shower(n = 26) {
  if (still() || !document.body.animate) return;
  for (let i = 0; i < n; i++) { const x = some(0.04, 0.96) * innerWidth, el = bit(pick(["star", "heart", "spark", "dot", "star"], i), pick(COLORS, i), some(14, 26), x, -24), sway = some(-50, 50); play(el, [{ transform: "none", opacity: 1 }, { transform: `translate(${sway}px,${innerHeight * 0.5}px) rotate(${sway * 4}deg)`, opacity: 1, offset: 0.55 }, { transform: `translate(${-sway * 0.4}px,${innerHeight * 0.92}px) rotate(${sway * 7}deg)`, opacity: 0 }], { duration: some(1500, 2300), delay: some(0, 450), easing: "cubic-bezier(.3,.2,.6,1)" }); }
}
/** Something new lands in its place. big is for events. */
export function land(el, { color = "butter", big = false, at } = {}) {
  if (still() || !el || !el.animate) return;
  el.animate([{ transform: "translateY(-18px) scale(.86)", opacity: 0 }, { transform: "translateY(3px) scale(1.03)", opacity: 1, offset: 0.55 }, { transform: "none", opacity: 1 }], { duration: big ? 460 : 340, easing: "cubic-bezier(.3,.9,.4,1)" });
  const spot = at || el; if (at) at.animate([{ transform: "scale(.2) rotate(-25deg)" }, { transform: `scale(${big ? 1.28 : 1.16}) rotate(8deg)`, offset: 0.55 }, { transform: "none" }], { duration: big ? 620 : 430, easing: "cubic-bezier(.3,.8,.4,1)" });
  setTimeout(() => burstAt(spot, { color, n: big ? 14 : 7, reach: big ? 78 : 44, ring: big }), big ? 190 : 140);
}
/** A little jump, for a day, a tab or a jar that something just happened to. */
export function hop(el, high = 7) { if (still() || !el || !el.animate) return; el.animate([{ transform: "none" }, { transform: `translateY(${-high}px) scale(1.08)`, offset: 0.35 }, { transform: "translateY(1px) scale(.97)", offset: 0.7 }, { transform: "none" }], { duration: 380, easing: "ease-out" }); }
/** Something put on a journal page is pressed down onto it. Tape is pulled across. Its own place and turn are kept. */
export function stick(el, kind) {
  if (still() || !el || !el.animate) return; const at = el.style.transform;
  if (kind === "tape") return void el.animate([{ clipPath: "inset(-20% 100% -20% 0)" }, { clipPath: "inset(-20% -2% -20% 0)" }], { duration: 340, easing: "cubic-bezier(.4,0,.2,1)" });
  el.animate([{ transform: `${at} scale(${kind === "photo" ? 1.28 : 1.55}) rotate(${kind === "photo" ? 5 : -9}deg)`, opacity: 0 }, { transform: `${at} scale(.94)`, opacity: 1, offset: 0.58 }, { transform: `${at} scale(1.02)`, offset: 0.8 }, { transform: at, opacity: 1 }], { duration: 380, easing: "cubic-bezier(.35,.7,.4,1)" });
}
/** And something taken off peels away. el is the node that was there; home is where it can be seen leaving. */
export function peel(el, home) {
  if (still() || !el || !home || !el.animate) return; const at = el.style.transform, g = el.cloneNode(true); for (const a of ["data-el", "data-key", "data-sig", "id", "role", "tabindex"]) g.removeAttribute(a); g.classList.remove("sel", "editing"); g.style.pointerEvents = "none"; home.append(g);
  play(g, [{ transform: at, opacity: 1 }, { transform: `${at} translateY(-18%) scale(1.14) rotate(7deg)`, opacity: 0.9, offset: 0.45 }, { transform: `${at} translateY(-46%) scale(.8) rotate(16deg)`, opacity: 0 }], { duration: 340, easing: "ease-in" });
}
/** A coin dropped into a jar. */
export function coinIn(art) {
  if (still() || !art) return; const [x, y, r] = middle(art), c = document.createElement("i"); c.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><circle cx="12" cy="12" r="9.500" fill="var(--butter)" stroke="var(--ink)" stroke-width="2"/><path d="M14.800 9.200c-.6-1-1.600-1.400-2.800-1.400-1.600 0-2.800.8-2.800 2.100 0 2.900 5.700 1.400 5.700 4.300 0 1.300-1.200 2.100-2.900 2.100-1.300 0-2.400-.5-2.900-1.500M12 6.300v11.400" fill="none" stroke="#2E2147" stroke-width="1.700" stroke-linecap="round"/></svg>';
  Object.assign(c.style, { left: x - 13 + "px", top: r.top - 58 + "px" }); air().append(c);
  play(c, [{ transform: "translateY(-30px) rotate(-60deg)", opacity: 0 }, { transform: "none", opacity: 1, offset: 0.25, easing: "cubic-bezier(.5,0,.9,.6)" }, { transform: `translateY(${58 + r.height * 0.55}px) rotate(140deg)`, opacity: 1, offset: 0.9 }, { transform: `translateY(${58 + r.height * 0.6}px) rotate(150deg)`, opacity: 0 }], { duration: 620 });
  setTimeout(() => { art.animate([{ transform: "none" }, { transform: "scale(1.08,.93)" }, { transform: "scale(.97,1.05)" }, { transform: "none" }], { duration: 340, easing: "ease-out" }); burst(x, r.top + 6, { n: 6, reach: 34, kinds: ["spark", "dot"] }); }, 540);
}

/* ---------- moving between things ---------- */
/** A new screen comes in from the side its tab is on. Sideways only: things are measured by how far down they are, right after they're drawn. */
export function enter(el, way = 1) { if (still() || !el || !el.animate) return; el.animate([{ transform: `translateX(${way * 22}px)`, opacity: 0.2 }, { transform: "none", opacity: 1 }], { duration: 230, easing: "cubic-bezier(.2,.8,.3,1)" }); }
/** Another month, week or day of the same screen. */
export function slide(els, way) { if (still()) return; for (const el of els) if (el && el.animate) el.animate([{ transform: `translateX(${way * 34}px)`, opacity: 0.25 }, { transform: "none", opacity: 1 }], { duration: 250, easing: "cubic-bezier(.2,.8,.3,1)" }); }
const across = () => innerWidth >= 640;
/** A pop-up comes up from the bottom, or in from the side when it sits beside the page. One that opens ready to type in only fades:
 *  an iPhone looks at where the box is right then to decide how far to push the screen up for the keyboard. */
export function rise(box, shade, typing) {
  if (still() || !box || !box.animate) return; if (shade) shade.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
  box.animate(typing ? [{ opacity: 0 }, { opacity: 1 }] : across() ? [{ transform: "translateX(46px)", opacity: 0 }, { transform: "none", opacity: 1 }] : [{ transform: "translateY(70%)" }, { transform: "none" }], { duration: typing ? 170 : 300, easing: "cubic-bezier(.16,1,.3,1)" });
}
/** The pop-up that's closing, moved out of the way of the real one and let go of. */
export function sink(root) {
  const box = root.querySelector(".sheet"), shade = root.querySelector(".shade"); if (still() || !box || !box.animate || box.querySelectorAll("*").length > 2500) return;
  const top = box.scrollTop, g = document.createElement("div"); g.className = "leaving"; g.setAttribute("aria-hidden", "true"); g.inert = true; g.append(shade, box);
  for (const x of g.querySelectorAll("*")) for (const a of ["id", "data-act", "data-key", "for", "name"]) x.removeAttribute(a);
  document.body.append(g); box.scrollTop = top; shade.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, fill: "both" });
  const a = box.animate(across() ? [{ transform: "none", opacity: 1 }, { transform: "translateX(46px)", opacity: 0 }] : [{ transform: "none" }, { transform: "translateY(102%)" }], { duration: 190, easing: "cubic-bezier(.5,0,.8,.4)", fill: "both" }), gone = () => g.remove(); a.finished.then(gone, gone); setTimeout(gone, 600);
}
/** Rows make room: whatever is still on the page after a redraw slides from where it was. */
const ROWS = ".flow > [data-key], .todos:not(.flow) > [data-key], .soon > [data-key]"; let runs = [];
export const rows = {
  look(where) { runs.forEach((a) => a.finish()); runs = []; if (still()) return null; const at = new Map(); for (const el of document.querySelectorAll(ROWS)) { if (at.size > 60) break; at.set(el.dataset.key + (el.closest("[data-day]") || { dataset: {} }).dataset.day, el.getBoundingClientRect().top); } return { where, at, y: scrollY, w: innerWidth }; },
  go(was, where) {
    if (!was || was.where !== where || !was.at.size || was.w !== innerWidth || Math.abs(was.y - scrollY) > 2) return;
    for (const el of document.querySelectorAll(ROWS)) { const old = was.at.get(el.dataset.key + (el.closest("[data-day]") || { dataset: {} }).dataset.day); if (old == null) continue; const by = old - el.getBoundingClientRect().top; if (Math.abs(by) < 2 || Math.abs(by) > 900) continue; runs.push(el.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], { duration: 280, easing: "cubic-bezier(.2,.9,.3,1)" })); }
  },
};
