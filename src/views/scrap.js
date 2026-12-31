// The free side of a journal entry: text boxes, photos, stickers, tape and doodles, placed by hand.
// Places are in page units. The page is 1000 wide and 1300 tall, whatever size the screen is.
import { ic } from "../icons.js";
import { lay } from "../layout.js";
import { madeArt } from "../mine.js";
import { sigOf } from "../morph.js";
import { S, btn, chip, esc, round } from "../ui.js";
import { HEX, STICKERS } from "./stickers.js";
import { BRUSHES, INKS, WIDTHS, inkArt, inkCached, inkDefs, inkOf } from "./inks.js";

export const TAPES = ["pink", "butter", "mint", "sky", "lilac", "coral"];
/** How big each kind of thing may get, in page units. For words it's the size of the letters. */
export const SIZES = { photo: [180, 1000, 520], sticker: [70, 600, 190], tape: [140, 1000, 380], text: [30, 240, 76], box: [120, 980, 470] };
export const sizeOf = (e) => (e.k === "sticker" && e.s === "my" ? [70, 1000, 280] : SIZES[e.k]);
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

function piece(e, sel, edit, sig) {
  const x = +e.x || 0, y = +e.y || 0, w = +e.w || 100, at = `left:${x / 10}%;top:${y / 13}%;transform:translate(-50%,-50%) rotate(${+e.r || 0}deg)`;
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
  return `<div class="el k-${e.k}${sel ? " sel" : ""}${edit ? " editing" : ""}" data-el="${esc(e.id)}" data-key="el${esc(e.id)}"${sig ? ` data-sig="${sig}"` : ""} role="button" tabindex="0" aria-pressed="${sel}" aria-label="${esc(name)}" style="${at};${size}">${inner}</div>`;
}

/** The tools for the free page. They sit under it, or down its side where the screen is short. */
function kit(A, inks, big) {
  const tool = (v, icon, name) => `<button type="button" class="tool" data-act="scrap-tool" data-v="${v}">${ic(icon, 22)}<span>${name}</span></button>`, undo = A.past.length || inks ? `<button type="button" class="tool" data-act="ink-undo">${ic("undo", 22)}<span>Undo</span></button>` : "";
  if (A.tool) { const erase = A.tool === "erase"; return `<div class="kit drawing" role="group" aria-label="Drawing"><button type="button" class="tool" data-act="scrap-tool" data-v="${erase ? "draw" : "erase"}" aria-pressed="${erase}">${ic("rub", 22)}<span>Eraser</span></button>${undo}<button type="button" class="tool strong" data-act="scrap-tool" data-v="">${ic("check", 22, 3)}<span>Done</span></button></div>`; }
  return `<div class="kit" role="group" aria-label="Add to the page">${tool("text", "type", "Text")}${tool("sticker", "smile", "Stickers")}<label class="tool filechip">${ic("image", 22)}<span>Photo</span><input type="file" id="scrap-file" accept="image/*" class="sr"></label>${tool("tape", "tape", "Tape")}${tool("draw", "pen", "Draw")}${lay === "two" && !big && !document.documentElement.hasAttribute("data-short") ? `<button type="button" class="tool" data-act="jr-big" aria-label="Make the free page bigger">${ic("expand", 22)}<span>Bigger</span></button>` : ""}</div>`;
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
function drawnAlready(id) {
  const now = new Map(), box = document.querySelector(`#app .book [data-key="lf-f-${CSS.escape(id)}"] #spage`); if (box) for (const n of box.querySelectorAll("[data-sig]")) now.set(n.dataset.key, n.dataset.sig);
  return (tag, key, from, make) => { const sig = sigOf(from); return now.get(key) === sig ? `<${tag} data-key="${key}" data-same></${tag}>` : make(sig); };
}
export function freePage(p, big = false) {
  const A = S.jr.art, art = p.art || [], sel = art.find((e) => e.id === A.sel && e.k !== "ink"), inks = art.filter((e) => e.k === "ink"), now = { b: A.b, c: A.ink, sw: A.sw }, paper = Object.hasOwn(PAPERS, p.paper || "") ? p.paper || "dots" : "dots";
  const same = drawnAlready(p.id), thing = (e) => { const on = e === sel, edit = on && A.edit; if (edit) return piece(e, on, edit); if (e.k === "photo" && !S.jr.pics.get(e.b)) S.jr.need.add(e.b); return same("div", `el${esc(e.id)}`, `${JSON.stringify(e)}${on}${e.k === "photo" ? S.jr.pics.get(e.b) : ""}`, (sig) => piece(e, on, false, sig)); };
  return `<section class="lf right fpage${big ? " big" : ""}" data-key="lf-f-${esc(p.id)}" aria-label="Free page">
    <div class="stagebox"><div class="fit"><div class="spage pp-${paper}${A.tool ? " draw" : ""}${sel ? " picking" : ""}" id="spage">
      <svg class="inks" viewBox="0 0 1000 1300" aria-hidden="true"><defs>${inkDefs([...inks, now])}</defs>${inks.map((e) => same("g", `i${esc(e.id)}`, e.id, (sig) => `<g data-key="i${esc(e.id)}" data-sig="${sig}">${inkCached(e)}</g>`)).join("")}</svg>
      <svg class="inks live" viewBox="0 0 1000 1300" aria-hidden="true"><g id="ink-live"></g></svg>
      <div class="things" data-key="things">${art.filter((e) => e.k !== "ink").map(thing).join("")}</div>
      ${art.length || A.tool ? "" : `<p class="hint">This page is all yours. Tap Text to write anywhere, or add stickers, photos and tape. Then drag them where you want.</p>`}
    </div>${sel && !A.edit ? `<div class="frame" id="frame" data-for="${esc(sel.id)}" aria-hidden="true"><i class="grip spin" data-grip="spin">${ic("turn", 15, 2.6)}</i><i class="grip size" data-grip="size">${ic("expand", 15, 2.6)}</i></div>` : ""}</div></div>
    ${sel && !A.tool && sel.k === "box" ? panes(A) : kit(A, inks.length, big)}${A.tool ? pens(A) : sel ? picks(sel, A) : ""}</section>`;
}
