// What's placed by hand in the journal: text boxes, photos, stickers, tape and doodles, anywhere on either page.
// Places are in page units: a page is 1000 wide on every screen, and as tall as it needs to be. A thing belongs to the free page, or to
// the writing page (pg: "w"). There it's measured from the part it was put next to (at: which part, ch: which letter of the writing, o:
// how far down that was then). surface.js works out where that is now. Whatever hangs over the fold is drawn on both pages.
import { ic } from "../icons.js";
import { lay } from "../layout.js";
import { madeArt } from "../mine.js";
import { sigOf } from "../morph.js";
import { S, btn, chip, esc, round } from "../ui.js";
import { HEX, STICKERS } from "./stickers.js";
import { BRUSHES, INKS, WIDTHS, boundsOf, inkArt, inkCached, inkDefs, inkOf } from "./inks.js";

export const TAPES = ["pink", "butter", "mint", "sky", "lilac", "coral"];
/** How big each kind of thing may get, in page units. For words it's the size of the letters. */
export const SIZES = { photo: [180, 1900, 520], sticker: [70, 1300, 190], tape: [140, 2000, 380], text: [30, 400, 76], box: [120, 1500, 470] };
/** The smallest and biggest it can be made. Zoomed in, things can go smaller, and one that's already smaller is never pushed up. */
export const sizeOf = (e) => { const [lo, hi, w] = e.k === "sticker" && e.s === "my" ? [70, 1900, 280] : SIZES[e.k]; return [Math.min(lo / (S.jr.z || 1), +e.w || lo), hi, w]; };
/** Text boxes: how the letters look, how big they can be, and what's behind them. */
export const HANDS = { hand: "Handwriting", brush: "Brush", type: "Typewriter", serif: "Book" };
export const LETTERS = [24, 150, 46];
export const BACKS = ["", "paper", "lines", ...TAPES];
export const PAPERS = { "": "Dots", lines: "Lines", grid: "Grid", plain: "Plain" };

const G = 'stroke-linejoin="round" stroke-linecap="round"';
const made = (name) => S.jr.mine.get(String(name).slice(3));
/** A sticker: its drawing over a white edge, like one peeled off a sheet. c recolors its main color. "e:" and an emoji is an emoji, and "my:" one they had made. */
export function stickerArt(name, c) {
  if (String(name).startsWith("my:")) { const d = made(name); return d ? madeArt(d) : ""; }
  if (String(name).startsWith("e:")) return `<svg class="stkart" viewBox="0 0 48 48" aria-hidden="true"><text x="24" y="26" font-size="38" text-anchor="middle" dominant-baseline="central">${esc(String(name).slice(2))}</text></svg>`;
  const it = STICKERS[name] || STICKERS.star, to = HEX[c];
  if (it.w) { const w = Math.round(22 + it.w.length * 12.4); return `<svg class="stkart word" viewBox="0 0 ${w} 46" aria-hidden="true"><path d="M9 6L${w - 8} 4.500 ${w - 5} 40 6 41.500z" fill="${to || it.c}" stroke="#fff" stroke-width="8" ${G}/><path d="M9 6L${w - 8} 4.500 ${w - 5} 40 6 41.500z" fill="${to || it.c}" stroke="#2E2147" stroke-width="2.400" ${G}/><text x="${w / 2}" y="24" font-size="30" text-anchor="middle" dominant-baseline="central" textLength="${w - 24}" lengthAdjust="spacingAndGlyphs">${it.w}</text></svg>`; }
  let inner = it[1]; if (to) { const main = (inner.match(/#[0-9A-F]{6}/g) || []).find((h) => Object.values(HEX).includes(h)); if (main) inner = inner.split(main).join(to); }
  return `<svg class="stkart" viewBox="0 0 48 48" aria-hidden="true"><g stroke="#fff" stroke-width="8" ${G}>${inner}</g><g stroke="#2E2147" stroke-width="2.400" ${G}>${inner}</g></svg>`;
}
export const stickerName = (s) => (String(s).startsWith("my:") ? (made(s) || {}).n || "Your sticker" : String(s).startsWith("e:") ? "Emoji" : (STICKERS[s] || STICKERS.star).w || (STICKERS[s] || STICKERS.star)[0]);
/** The first emoji in what was typed, or nothing. */
export function firstEmoji(t) { const parts = Intl.Segmenter ? [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(t)].map((x) => x.segment) : [...t]; return parts.find((x) => /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(x) && x.length <= 24) || ""; }
const dot = (act, c, on) => `<button type="button" class="ink-dot" data-act="${act}" data-v="${c}" aria-pressed="${on}" aria-label="${c === "ink" ? "dark" : c}" style="--c:var(--${c})"></button>`;

export const pageOf = (e) => (e.pg === "w" ? "w" : "f");
const PARTS = ["head", "good", "ask", "text"];
export const partOf = (e) => (pageOf(e) === "w" && PARTS.includes(e.at) ? e.at : "");
/** Where a thing sits, as styles. over is the other page, when it hangs across the fold onto it. */
export function seatOf(e, over = "") {
  const x = (+e.x || 0) + (over ? (pageOf(e) === "w" ? -1000 : 1000) : 0), parts = [`${(+e.y || 0) / 10}cqw`]; if (partOf(e)) parts.unshift(`var(--p, ${(+e.o || 0) / 10}cqw)`); if (over) parts.push("var(--gap, 0px)");
  return { left: `${x / 10}%`, top: parts.length > 1 ? `calc(${parts.join(" + ")})` : parts[0], transform: `translate(-50%,-50%) rotate(${+e.r || 0}deg)` };
}
/** Does it hang over the fold? half is how far it reaches to either side, turned or not. */
const crosses = (e) => { const w = e.k === "text" ? String(e.t || "").length * (+e.w || 76) * 0.5 : +e.w || 100, h = e.k === "box" ? +e.h || 100 : e.k === "photo" ? w * (+e.ar || 1) + 40 : e.k === "tape" ? 60 : e.v ? (w * e.v[1]) / e.v[0] : w, t = ((+e.r || 0) * Math.PI) / 180, half = (Math.abs(Math.cos(t)) * w + Math.abs(Math.sin(t)) * h) / 2; return pageOf(e) === "w" ? +e.x + half > 1004 : +e.x - half < -4; };
function piece(e, sel, edit, sig, over = "") {
  const w = +e.w || 100, seat = seatOf(e, over), tiny = { photo: 180, tape: 140 }[e.k], at = `left:${seat.left};top:${seat.top};transform:${seat.transform}${tiny && w < tiny ? `;--k:${Math.round((w / tiny) * 1000) / 1000}` : ""}`;
  let inner, size = `width:${w / 10}%`, name;
  if (e.k === "photo") {
    const src = S.jr.pics.get(e.b), ratio = `aspect-ratio:${Math.round(1000 / (+e.ar || 1)) / 1000}`; if (!src) S.jr.need.add(e.b);
    inner = src && src !== "wait" && src !== "gone" ? `<img src="${src}" alt="" draggable="false" style="${ratio}">` : `<span class="hold" style="${ratio}">${src === "gone" ? "This photo will show once it has synced." : "Opening…"}</span>`; name = "Photo";
  } else if (e.k === "sticker") { const my = e.s === "my" && e.a && e.v; inner = my ? madeArt(e) : stickerArt(e.s, e.c); name = `${my ? e.n : stickerName(e.s)} sticker`; }
  else if (e.k === "tape") { inner = `<i style="--c:var(--${TAPES.includes(e.c) ? e.c : "pink"})"></i>`; name = "Tape"; }
  else if (e.k === "box") {
    const look = `tx f-${Object.hasOwn(HANDS, e.f) ? e.f : "hand"} b-${BACKS.includes(e.bg) ? (TAPES.includes(e.bg) ? "note" : e.bg || "none") : "none"} al-${["c", "r"].includes(e.a) ? e.a : "l"}`, css = `font-size:${(+e.s || LETTERS[2]) / 10}cqw;--t:var(--${inkOf(e.c)})${TAPES.includes(e.bg) ? `;--c:var(--${e.bg})` : ""}`;
    size = `width:${w / 10}%;min-height:${(+e.h || 80) / 10}cqw`; name = `Text: ${(e.t || "empty").slice(0, 60)}`;
    inner = `<div class="${look}" style="${css}">${edit ? `<textarea id="box-edit" data-box="${esc(e.id)}" aria-label="Text" maxlength="2000" rows="1">${esc(e.t || "")}</textarea>` : e.t ? esc(e.t) : '<span class="sub">Tap to write</span>'}</div>`;
  } else { inner = `<span class="${e.f === "hand" ? "hand" : "brush"}"${TAPES.includes(e.c) ? ` style="--c:var(--${e.c})"` : ""}>${esc(e.t)}</span>`; size = `font-size:${w / 10}cqw`; name = `Words: ${e.t}`; }
  if (over) return `<div class="el twin k-${e.k}" data-twin="${esc(e.id)}" data-key="tw${esc(e.id)}"${sig ? ` data-sig="${sig}"` : ""} aria-hidden="true" style="${at};${size}">${inner}</div>`;
  return `<div class="el k-${e.k}${sel ? " sel" : ""}${edit ? " editing" : ""}" data-el="${esc(e.id)}" data-key="el${esc(e.id)}"${sig ? ` data-sig="${sig}"` : ""} role="button" tabindex="0" aria-pressed="${sel}" aria-label="${esc(name)}" style="${at};${size}">${inner}</div>`;
}

/** The tools, for both pages. They sit under the book, or down the side when the screen is short. */
function kit(A, inks, big) {
  const tool = (v, icon, name) => `<button type="button" class="tool" data-act="scrap-tool" data-v="${v}">${ic(icon, 22)}<span>${name}</span></button>`, undo = A.past.length || inks ? `<button type="button" class="tool" data-act="ink-undo">${ic("undo", 22)}<span>Undo</span></button>` : "";
  const fit = S.jr.z > 1 ? `<button type="button" class="tool fit" data-act="jr-fit" aria-label="Fit the page to the screen">${ic("shrink", 22)}<span>Fit page</span></button>` : "";
  if (A.tool === "text") return `<div class="kit aiming" role="group" aria-label="Writing"><p>Tap where you want to write</p>${fit}<button type="button" class="tool strong" data-act="scrap-tool" data-v="">${ic("x", 22, 3)}<span>Cancel</span></button></div>`;
  if (A.tool) { const erase = A.tool === "erase"; return `<div class="kit drawing" role="group" aria-label="Drawing"><button type="button" class="tool" data-act="pens" aria-pressed="${!!A.pens}">${ic("pen", 22)}<span>Pens</span></button><button type="button" class="tool" data-act="scrap-tool" data-v="${erase ? "draw" : "erase"}" aria-pressed="${erase}">${ic("rub", 22)}<span>Eraser</span></button>${undo}${fit}<button type="button" class="tool strong" data-act="scrap-tool" data-v="">${ic("check", 22, 3)}<span>Done</span></button></div>`; }
  const bigger = !fit && lay === "two" && !big && !document.documentElement.hasAttribute("data-short");
  return `<div class="kit" role="group" aria-label="Add to the page">${tool("text", "type", "Text")}${tool("sticker", "smile", "Stickers")}<label class="tool filechip">${ic("image", 22)}<span>Photo</span><input type="file" id="scrap-file" accept="image/*" class="sr"></label>${tool("tape", "tape", "Tape")}${tool("draw", "pen", "Draw")}<button type="button" class="tool" data-act="jr-more" aria-label="Add two more pages to this day">${ic("pages", 22)}<span>More pages</span></button>${fit}${bigger ? `<button type="button" class="tool" data-act="jr-big" aria-label="Make the free page bigger">${ic("expand", 22)}<span>Bigger</span></button>` : ""}</div>`;
}
function pens(A) {
  const wave = "M8 26L18 14L30 30L42 14L54 28L60 18", erase = A.tool === "erase";
  return `<div class="tray pens"><div class="swipe" role="group" aria-label="Brush">${Object.entries(BRUSHES).map(([k, n]) => `<button type="button" class="nibs" data-act="ink-brush" data-v="${k}" aria-pressed="${!erase && A.b === k}" aria-label="${n}"><svg viewBox="0 0 68 42" class="inks one" aria-hidden="true"><defs>${inkDefs([{ b: k, c: A.ink }])}</defs>${inkArt({ b: k, c: A.ink, sw: k === "high" ? 3 : 5, d: wave })}</svg><span>${n}</span></button>`).join("")}</div>
    <div class="swipe" role="group" aria-label="Size and color">${WIDTHS.map(([w, n]) => `<button type="button" class="wide-dot" data-act="ink-size" data-v="${w}" aria-pressed="${!erase && A.sw === w}" aria-label="${n}"><i style="width:${Math.round(5 + w * 0.62)}px;height:${Math.round(5 + w * 0.62)}px"></i></button>`).join("")}<i class="bar1"></i>${INKS.map((c) => dot("ink-color", c, A.ink === c)).join("")}</div></div>`;
}
/** For a text box: which of its choices show in the tray. */
const panes = (A) => `<div class="panes" role="group" aria-label="Change">${[["font", "type", "Letters"], ["ink", "drop", "Color"], ["back", "paper", "Behind"]].map(([v, icon, name]) => `<button type="button" class="tool" data-act="box-pane" data-v="${v}" aria-pressed="${A.pane === v}">${ic(icon, 20)}<span>${name}</span></button>`).join("")}<button type="button" class="tool strong" data-act="el-drop">${ic("check", 20, 3)}<span>Done</span></button></div>`;
/** What can be done with the thing that's picked. */
function picks(e, A) {
  const box = e.k === "box", colors = e.k === "tape" ? TAPES : e.k === "sticker" && e.s !== "my" && !String(e.s).startsWith("e:") ? Object.keys(HEX) : [];
  const more = !box ? (colors.length ? `<div class="swipe" role="group" aria-label="Color">${colors.map((c) => dot("el-color", c, e.c === c)).join("")}</div>` : "")
    : `<div class="swipe" role="group" aria-label="${{ font: "Letters", ink: "Color", back: "Behind the words" }[A.pane]}">${A.pane === "ink" ? INKS.map((c) => dot("box-ink", c, inkOf(e.c) === c)).join("")
      : A.pane === "back" ? BACKS.map((b) => (TAPES.includes(b) ? dot("box-back", b, e.bg === b) : chip("box-back", { "": "Nothing", paper: "Paper", lines: "Lined" }[b], (e.bg || "") === b, { v: b }, "plain"))).join("")
      : `${round("box-size", "minus", "Smaller letters", { n: -1 })}${round("box-size", "plus", "Bigger letters", { n: 1 })}${Object.entries(HANDS).map(([k, n]) => `<button type="button" class="chip plain f-${k}" data-act="box-font" data-v="${k}" aria-pressed="${(e.f || "hand") === k}">${n}</button>`).join("")}${[["l", "Left"], ["c", "Middle"], ["r", "Right"]].map(([k, n]) => chip("box-align", n, (e.a || "l") === k, { v: k }, "plain")).join("")}`}</div>`;
  return `<div class="tray selbar"><div class="swipe" role="group" aria-label="Change what’s picked">${box ? round("el-words", A.edit ? "check" : "pen", A.edit ? "Done writing" : "Write in it") : e.k === "text" ? round("el-words", "pen", "Change the words") : e.s === "my" ? round("el-redraw", "pen", "Change this drawing") : ""}${round("el-size", "minus", "Smaller", { n: -1 })}${round("el-size", "plus", "Bigger", { n: 1 })}${round("el-turn", "turnl", "Turn left", { n: -15 })}${round("el-turn", "turn", "Turn right", { n: 15 })}${round("el-front", "up", "Bring to the front")}${round("el-copy", "copy", "Make another")}${round("el-del", "trash", "Take it off the page")}</div>${more}</div>`;
}
/** What's on the page already and hasn't changed since is only named, not drawn and compared again. A full page has thousands of parts. */
const onPage = (id, page) => document.querySelector(`#app .book [data-key="lf-${page}-${CSS.escape(id)}"] .spage`);
function drawnAlready(id, page) {
  const now = new Map(), box = onPage(id, page); if (box) for (const n of box.querySelectorAll("[data-sig]")) now.set(n.dataset.key, n.dataset.sig);
  return (tag, key, from, make) => { const sig = sigOf(from); return now.get(key) === sig ? `<${tag} data-key="${key}" data-same></${tag}>` : make(sig); };
}
/** Everything placed by hand on one page: page is "w" for the writing page, "f" for the free one. */
export function placed(p, page) {
  const A = S.jr.art, art = p.art || [], same = drawnAlready(p.id, page), now = { b: A.b, c: A.ink, sw: A.sw }, inks = [], things = [], lines = [];
  for (const e of art) {
    const home = pageOf(e) === page, over = home ? "" : page;
    if (e.k === "ink") {
      const z = +e.z || 1, [l, , r] = boundsOf(e); if (!home && (pageOf(e) === "w" ? r / z < 1000 : l > 0)) continue; inks.push(e);
      const down = [partOf(e) ? `var(--t, ${+e.o || 0})` : "", +e.y || "", over ? "var(--ugap, 0)" : ""].filter(Boolean).join(" + "), side = over ? (pageOf(e) === "w" ? -1000 : 1000) : 0, key = `${over ? "t" : ""}i${esc(e.id)}`;
      const move = down || side || z > 1 ? ` style="transform:translate(${side}px,calc((${down || 0}) * 1px))${z > 1 ? ` scale(${Math.round(1e5 / z) / 1e5})` : ""}"` : ""; lines.push(same("g", key, `${e.b}|${e.c}|${e.sw}|${e.d}${move}`, (sig) => `<g data-key="${key}" data-sig="${sig}"${move}>${inkCached(e)}</g>`)); continue;
    }
    if (!home && !crosses(e)) continue; const on = home && e.id === A.sel, edit = on && A.edit; if (edit) { things.push(piece(e, on, edit)); continue; }
    const pic = e.k === "photo" ? S.jr.pics.get(e.b) : ""; if (e.k === "photo" && !pic) S.jr.need.add(e.b);
    things.push(same("div", `${over ? "tw" : "el"}${esc(e.id)}`, `${JSON.stringify(e)}${on}${pic}`, (sig) => piece(e, on, false, sig, over)));
  }
  const was = onPage(p.id, page), long = was && was.getAttribute("style"), paper = Object.hasOwn(PAPERS, p.paper || "") ? p.paper || "dots" : "dots", sel = art.some((e) => e.id === A.sel && e.k !== "ink");
  return `<div class="spage${page === "f" ? ` pp-${paper}` : " onwrite"}${A.tool ? (A.tool === "text" ? " aim" : " draw") : ""}${sel ? " picking" : ""}" id="${page === "f" ? "spage" : "wpage"}" data-key="${page}page"${long ? ` style="${esc(long)}"` : ""}>
      <svg class="inks" viewBox="0 0 1000 1000" aria-hidden="true"><defs>${inkDefs([...inks, ...(A.tool === "draw" ? [now] : [])])}</defs>${lines.join("")}</svg>
      <div class="things" data-key="things">${things.join("")}</div>
      ${page === "f" && !art.length && !A.tool ? `<p class="hint">This page is all yours, and you can add to the one beside it too. Double-tap to write anywhere. Add stickers, photos and tape, and drag them where you want. Pinch to zoom in for tiny writing.</p>` : ""}</div>`;
}
export const freePage = (p, big = false) => `<section class="lf right fpage${big ? " big" : ""}" data-key="lf-f-${esc(p.id)}" aria-label="Free page"><div class="sheetbox">${placed(p, "f")}</div></section>`;
/** The handles of whatever is picked. They're over the book, not in it, so they can be reached even when it's at the edge of a page. */
export const handles = (p) => { const A = S.jr.art, sel = (p.art || []).find((e) => e.id === A.sel && e.k !== "ink"); return sel && !A.edit && !A.tool ? `<div class="frame" id="frame" data-for="${esc(sel.id)}" data-key="frame" aria-hidden="true"><i class="edge"></i><i class="grip spin" data-grip="spin">${ic("turn", 15, 2.6)}</i><i class="grip size" data-grip="size">${ic("expand", 15, 2.6)}</i></div>` : ""; };
/** What's under the book: the tools, and above them the choices for what's picked or for the pen, floating over the page that isn't being used. */
export function dock(p, big, spread) {
  const A = S.jr.art, art = p.art || [], sel = art.find((e) => e.id === A.sel && e.k !== "ink"), used = sel ? pageOf(sel) : A.side, over = spread ? (used === "w" ? "right" : "left") : "whole", inner = A.tool === "draw" || A.tool === "erase" ? (A.pens ? pens(A) : "") : sel ? picks(sel, A) : "";
  return `${inner ? `<div class="panel over-${over}" data-key="panel">${inner}</div>` : ""}<div class="dock" data-key="dock">${sel && !A.tool && sel.k === "box" ? panes(A) : kit(A, art.some((e) => e.k === "ink"), big)}</div>`;
}
