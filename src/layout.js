// Which screen are we on? One reading decides everything, and it's taken again whenever the phone folds or turns.
//   one: a phone, or the Duo closed     two: the Duo open, two pages with the fold between
//   wide: the Duo open sideways, or a computer
const E = document.documentElement;
let last = "";
export let lay = "one";
export function readLayout() {
  const w = E.clientWidth, h = innerHeight, lo = Math.min(screen.width, screen.height), hi = Math.max(screen.width, screen.height);
  const duo = lo === 466 && hi === 678, app = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
  lay = w < 640 ? "one" : w < 760 ? "two" : "wide";
  const fold = duo && app && lay === "one" && w > 440 && h > w;                         // closed and upright: the clock pill is down the right edge
  const openUp = duo && app && lay === "two" && h > 700, openSide = duo && app && lay === "wide" && h > 500;
  // Open, a band across the top takes no taps. Only the part of it that lies over the page counts.
  const band = openUp ? Math.max(0, 82 - (951 - h)) : openSide ? Math.max(0, 82 - (669 - h)) : null;
  const key = [lay, fold, band, openSide, h < 480].join();
  E.style.setProperty("--ih", h + "px"); E.toggleAttribute("data-duo", duo);
  if (key === last) return false;
  last = key;
  E.dataset.lay = lay;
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
