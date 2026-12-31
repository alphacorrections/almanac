// Which screen are we on? One reading decides everything, and it's taken again whenever the phone folds or turns.
//   one: a phone, or the Duo closed     two: the Duo open, two pages with the fold between
//   wide: the Duo open sideways, or a computer
const E = document.documentElement;
// How far the clock, the camera and the home bar reach in from each side.
const edge = document.createElement("i"); edge.setAttribute("aria-hidden", "true"); edge.style.cssText = "position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)"; E.append(edge);
/** How tall the whole screen is, for a Home Screen app on an iPhone. 0 means it can't be told. */
function screenTall(w, h, duo, lo, hi) {
  if (navigator.standalone !== true) return 0;
  const f = duo ? { 466: 678, 469: 669, 669: 951, 951: 669, 678: 466, 594: 466 }[w] || 0 : w > h ? lo : hi;
  return f >= h && f - h < 100 ? f : 0;   // anything else is a size on its way to being another one
}
let last = "";
export let lay = "one";
export function readLayout() {
  const w = E.clientWidth, h = innerHeight, lo = Math.min(screen.width, screen.height), hi = Math.max(screen.width, screen.height);
  const duo = lo === 466 && hi === 678, app = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
  lay = w < 640 ? "one" : w < 760 ? "two" : "wide";
  const fold = duo && app && lay === "one" && w > 440 && h > w;                         // closed and upright: the clock pill is down the right edge
  const openUp = duo && app && lay === "two" && h > 700, openSide = duo && app && lay === "wide" && h > 500;
  const pad = getComputedStyle(edge), inset = (s) => parseFloat(pad["padding" + s]) || 0, turned = w > h && h < 480;
  // Open, a band across the top takes no taps. The page always runs under it. (It was once worked out from the height, but iOS
  // reports a short height at times, and then everything slid up under the clock.)
  const band = openUp || openSide ? Math.max(82, inset("Top")) : null;
  // Other iPhones on their side keep both ends clear, though the camera is only at one. The other end can be used.
  const way = typeof window.orientation === "number" ? (window.orientation + 360) % 360 : (screen.orientation || {}).angle, eye = !duo && app && turned && inset("Left") > 20 && inset("Right") > 20 ? (way === 90 ? "left" : way === 270 ? "right" : "") : "";
  const key = [lay, fold, band, openSide, h < 480, eye].join();
  E.style.setProperty("--full", app ? screenTall(w, h, duo, lo, hi) + "px" : "0px");
  E.style.setProperty("--ih", h + "px"); E.toggleAttribute("data-duo", duo); E.toggleAttribute("data-app", app);
  if (key === last) return false;
  last = key;
  E.dataset.lay = lay; if (eye) E.dataset.eye = eye; else delete E.dataset.eye;
  E.toggleAttribute("data-fold", fold); E.toggleAttribute("data-duoside", openSide); E.toggleAttribute("data-short", h < 480);
  if (band == null) E.style.removeProperty("--top"); else E.style.setProperty("--top", band + "px");
  if (fold) E.style.setProperty("--top", "0px");
  return true;
}
/** iOS can report the old size when it folds and fix it later without saying so, so look again a few times. */
export function watchLayout(changed) {
  const busy = () => { const a = document.activeElement; return a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };
  const look = () => { if (busy()) return; if (readLayout()) { changed(); scrollTo(scrollX, scrollY + 1); scrollTo(scrollX, scrollY - 1); } };
  const burst = () => [0, 60, 350, 900, 1800, 3500].forEach((t) => setTimeout(look, t));
  ["resize", "orientationchange", "pageshow"].forEach((n) => addEventListener(n, burst));
  if (window.visualViewport) visualViewport.addEventListener("resize", burst);
  document.addEventListener("visibilitychange", burst); document.addEventListener("focusout", burst);
  setInterval(look, 1000);
}
