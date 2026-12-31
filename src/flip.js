// Turning a page. The real page changes underneath at once, so nothing waits on the animation; what turns is a picture of
// the old page (and, on a spread, of the new one on its back), thrown away when it lands.
let now = null;
export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export function settle() { if (now) { const n = now; now = null; n(); } }

/** A copy of a page that looks the same but can't be tapped, found by a script, or read out. */
function picture(el) {
  const c = el.cloneNode(true), from = el.querySelectorAll("textarea, input"), to = c.querySelectorAll("textarea, input");
  to.forEach((t, i) => { if (t.nodeName === "TEXTAREA") t.textContent = from[i].value; else t.setAttribute("value", from[i].value); t.disabled = true; });
  for (const x of [c, ...c.querySelectorAll("*")]) { x.removeAttribute("id"); x.removeAttribute("data-act"); x.removeAttribute("data-key"); x.removeAttribute("data-el"); }
  return { c, top: el.scrollTop, box: el.getBoundingClientRect() };
}
const pages = () => { const all = [...document.querySelectorAll(".book .leaves > .lf")]; return all.length > 1 ? { left: all[0], right: all[1] } : { one: all[0] || null }; };
const put = (box, cls) => { const d = document.createElement("div"); d.className = cls; Object.assign(d.style, { left: box.left + "px", top: box.top + "px", width: box.width + "px", height: box.height + "px" }); return d; };
function face(pic, cls) { const f = document.createElement("div"); f.className = "leafface " + cls; if (pic) { f.append(pic.c); f.dataset.top = pic.top; } return f; }

/** Runs change(), which redraws the book, and shows it as a page turning. dir is 1 for forward and -1 for back. cover makes it slower and stiffer. */
export function turn(change, dir = 1, { cover = false, far = false } = {}) {
  settle();
  const old = pages(), busy = document.activeElement; if (busy && busy.closest && busy.closest(".book") && busy.blur) busy.blur();
  if (still() || !(old.one || old.right) || !document.body.animate) { change(); return Promise.resolve(); }
  const was = old.one ? { one: picture(old.one) } : { left: picture(old.left), right: picture(old.right) };
  change();
  const next = pages(); if (!(next.one || next.right)) return Promise.resolve();
  const air = document.createElement("div"); air.className = "turning"; air.setAttribute("aria-hidden", "true"); air.inert = true;
  const room = document.createElement("div"); room.className = "room"; room.style.setProperty("--cover", getComputedStyle(document.querySelector(".book")).getPropertyValue("--cover")); air.append(room);
  const ms = cover ? 900 : 620, leafs = [];
  if (was.one || next.one) {   // one page at a time: it lifts off to the left, over the binding
    const a = was.one || was.right, b = picture(next.one || next.right);
    if (dir < 0) { const under = put(a.box, "sheetof"); under.append(face(a, "recto")); room.append(under); }
    const leaf = put(dir > 0 ? a.box : b.box, "sheetof leafing"); leaf.style.transformOrigin = "0 50%"; leaf.append(face(dir > 0 ? a : b, "recto"), face(null, "verso blank")); room.append(leaf); leafs.push([leaf, dir > 0 ? 0 : -150, dir > 0 ? -150 : 0, 0, 1]);
  } else {
    const nl = picture(next.left), nr = picture(next.right);
    if (dir > 0) { const under = put(was.left.box, "sheetof"); under.append(face(was.left, "recto")); room.append(under); }
    else { const under = put(was.right.box, "sheetof"); under.append(face(was.right, "recto")); room.append(under); }
    const box = dir > 0 ? was.right.box : was.left.box, extra = far ? 2 : 0;
    for (let i = extra; i >= 0; i--) {
      const leaf = put(box, "sheetof leafing"); leaf.style.transformOrigin = dir > 0 ? "0 50%" : "100% 50%";
      leaf.append(face(i === 0 ? (dir > 0 ? was.right : was.left) : null, i === 0 ? "recto" : "recto blank"), face(i === extra ? (dir > 0 ? nl : nr) : null, i === extra ? "verso" : "verso blank"));
      room.append(leaf); leafs.push([leaf, 0, dir > 0 ? -180 : 180, i * 90, extra - i + 1]);
    }
  }
  document.body.append(air); for (const f of air.querySelectorAll(".leafface")) if (+f.dataset.top) f.firstChild.scrollTop = +f.dataset.top;
  return new Promise((yes) => {
    const runs = leafs.map(([el, a, b, wait, z]) => el.animate([{ transform: `rotateY(${a}deg) translateZ(${z}px)` }, { transform: `rotateY(${b}deg) translateZ(${z}px)` }], { duration: ms, delay: wait, easing: cover ? "cubic-bezier(.5,.02,.3,1)" : "cubic-bezier(.42,.04,.35,1)", fill: "both" }));
    const done = () => { if (now === done) now = null; runs.forEach((r) => r.cancel()); air.remove(); yes(); };
    now = done; Promise.all(runs.map((r) => r.finished)).then(done, done); setTimeout(done, ms + 700);   // never leave a page hanging in the air
  });
}
