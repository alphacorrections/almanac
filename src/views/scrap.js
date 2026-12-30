// A journal page's scrapbook: photos, stickers, tape, words and doodles, placed by hand.
// Places are in page units. The page is 1000 wide and 1300 tall, whatever size the screen is.
import { ic } from "../icons.js";
import { S, btn, chip, esc, round } from "../ui.js";
import { HEX, STICKERS } from "./stickers.js";
import { BRUSHES, INKS, WIDTHS, inkArt, inkCached, inkDefs } from "./inks.js";

export const TAPES = ["pink", "butter", "mint", "sky", "lilac", "coral"];
/** How big each kind of thing may get, in page units. For words it's the size of the letters. */
export const SIZES = { photo: [180, 1000, 520], sticker: [70, 600, 190], tape: [140, 1000, 380], text: [30, 240, 76] };

const G = 'stroke-linejoin="round" stroke-linecap="round"';
/** A sticker: its drawing over a white edge, like one peeled off a sheet. c recolors its main color. "e:" and an emoji is an emoji. */
export function stickerArt(name, c) {
  if (String(name).startsWith("e:")) return `<svg class="stkart" viewBox="0 0 48 48" aria-hidden="true"><text x="24" y="26" font-size="38" text-anchor="middle" dominant-baseline="central">${esc(String(name).slice(2))}</text></svg>`;
  const it = STICKERS[name] || STICKERS.star, to = HEX[c];
  if (it.w) { const w = Math.round(22 + it.w.length * 12.4); return `<svg class="stkart word" viewBox="0 0 ${w} 46" aria-hidden="true"><path d="M9 6L${w - 8} 4.500 ${w - 5} 40 6 41.500z" fill="${to || it.c}" stroke="#fff" stroke-width="8" ${G}/><path d="M9 6L${w - 8} 4.500 ${w - 5} 40 6 41.500z" fill="${to || it.c}" stroke="#2E2147" stroke-width="2.400" ${G}/><text x="${w / 2}" y="24" font-size="30" text-anchor="middle" dominant-baseline="central" textLength="${w - 24}" lengthAdjust="spacingAndGlyphs">${it.w}</text></svg>`; }
  let inner = it[1]; if (to) { const main = (inner.match(/#[0-9A-F]{6}/g) || []).find((h) => Object.values(HEX).includes(h)); if (main) inner = inner.split(main).join(to); }
  return `<svg class="stkart" viewBox="0 0 48 48" aria-hidden="true"><g stroke="#fff" stroke-width="8" ${G}>${inner}</g><g stroke="#2E2147" stroke-width="2.400" ${G}>${inner}</g></svg>`;
}
export const stickerName = (s) => (String(s).startsWith("e:") ? "Emoji" : (STICKERS[s] || STICKERS.star).w || (STICKERS[s] || STICKERS.star)[0]);
/** The first emoji in what was typed, or nothing. */
export function firstEmoji(t) { const parts = Intl.Segmenter ? [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(t)].map((x) => x.segment) : [...t]; return parts.find((x) => /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(x) && x.length <= 24) || ""; }
const dot = (act, c, on) => `<button type="button" class="ink-dot" data-act="${act}" data-v="${c}" aria-pressed="${on}" aria-label="${c === "ink" ? "dark" : c}" style="--c:var(--${c})"></button>`;

function piece(e, sel) {
  const x = +e.x || 0, y = +e.y || 0, w = +e.w || 100, at = `left:${x / 10}%;top:${y / 13}%;transform:translate(-50%,-50%) rotate(${+e.r || 0}deg)`;
  let inner, size = `width:${w / 10}%`, name;
  if (e.k === "photo") {
    const src = S.jr.pics.get(e.b), ratio = `aspect-ratio:${Math.round(1000 / (+e.ar || 1)) / 1000}`; if (!src) S.jr.need.add(e.b);
    inner = src && src !== "wait" && src !== "gone" ? `<img src="${src}" alt="" draggable="false" style="${ratio}">` : `<span class="hold" style="${ratio}">${src === "gone" ? "This photo will show once it has synced." : "Opening…"}</span>`; name = "Photo";
  } else if (e.k === "sticker") { inner = stickerArt(e.s, e.c); name = `${stickerName(e.s)} sticker`; }
  else if (e.k === "tape") { inner = `<i style="--c:var(--${TAPES.includes(e.c) ? e.c : "pink"})"></i>`; name = "Tape"; }
  else { inner = `<span class="${e.f === "hand" ? "hand" : "brush"}"${TAPES.includes(e.c) ? ` style="--c:var(--${e.c})"` : ""}>${esc(e.t)}</span>`; size = `font-size:${w / 10}cqw`; name = `Words: ${e.t}`; }
  return `<div class="el k-${e.k}${sel ? " sel" : ""}" data-el="${esc(e.id)}" data-key="el${esc(e.id)}" role="button" tabindex="0" aria-pressed="${sel}" aria-label="${esc(name)}" style="${at};${size}">${inner}</div>`;
}

export function scrapView(p) {
  const A = S.jr.art, art = p.art || [], sel = art.find((e) => e.id === A.sel && e.k !== "ink"), draw = A.tool === "draw", inks = art.filter((e) => e.k === "ink");
  const tool = (v, icon, name) => `<button type="button" class="chip plain" data-act="scrap-tool" data-v="${v}">${ic(icon, 18)}${name}</button>`;
  const erase = A.tool === "erase", wave = "M8 26L18 14L30 30L42 14L54 28L60 18", now = { b: A.b, c: A.ink, sw: A.sw };
  const bar = draw || erase
    ? `<div class="pens"><div class="swipe" role="group" aria-label="Brush">${Object.entries(BRUSHES).map(([k, n]) => `<button type="button" class="nibs" data-act="ink-brush" data-v="${k}" aria-pressed="${!erase && A.b === k}" aria-label="${n}"><svg viewBox="0 0 68 42" class="inks one" aria-hidden="true"><defs>${inkDefs([{ b: k, c: A.ink }])}</defs>${inkArt({ b: k, c: A.ink, sw: k === "high" ? 3 : 5, d: wave })}</svg><span>${n}</span></button>`).join("")}</div>
      <div class="swipe" role="group" aria-label="Color">${INKS.map((c) => dot("ink-color", c, A.ink === c)).join("")}</div>
      <div class="chips" role="group" aria-label="Size">${WIDTHS.map(([w, n]) => `<button type="button" class="wide-dot" data-act="ink-size" data-v="${w}" aria-pressed="${!erase && A.sw === w}" aria-label="${n}"><i style="width:${Math.round(5 + w * 0.62)}px;height:${Math.round(5 + w * 0.62)}px"></i></button>`).join("")}${chip("scrap-tool", "Eraser", erase, { v: erase ? "draw" : "erase" }, "plain")}${inks.length || A.past.length ? btn("ink-undo", "Undo", "line") : ""}${btn("scrap-tool", "Done", "", { v: "" })}</div></div>`
    : `<div class="chips" role="group" aria-label="Add to the page"><label class="chip plain filechip">${ic("image", 18)}Photo<input type="file" id="scrap-file" accept="image/*" class="sr"></label>${tool("sticker", "smile", "Sticker")}${tool("tape", "tape", "Tape")}${tool("words", "type", "Words")}${tool("draw", "pen", "Draw")}</div>`;
  const colors = !sel ? [] : sel.k === "tape" ? TAPES : sel.k === "sticker" && !String(sel.s).startsWith("e:") ? Object.keys(HEX) : [];
  const picked = sel && !draw && !erase ? `<div class="selbar"><div class="chips" role="group" aria-label="Change what’s picked">${round("el-size", "minus", "Smaller", { n: -1 })}${round("el-size", "plus", "Bigger", { n: 1 })}${round("el-turn", "turnl", "Turn left", { n: -15 })}${round("el-turn", "turn", "Turn right", { n: 15 })}${round("el-front", "up", "Bring to the front")}${sel.k === "text" ? round("el-words", "pen", "Change the words") : ""}${round("el-del", "trash", "Take it off the page")}${round("el-copy", "copy", "Make another")}</div>${colors.length ? `<div class="swipe" role="group" aria-label="Color">${colors.map((c) => dot("el-color", c, sel.c === c)).join("")}</div>` : ""}</div>` : "";
  return `<section class="scrap" data-key="scrap" aria-label="Scrapbook">${bar}
    <div class="spage${draw || erase ? " draw" : ""}${sel ? " picking" : ""}" id="spage">
      <svg class="inks" viewBox="0 0 1000 1300" aria-hidden="true"><defs>${inkDefs([...inks, now])}</defs>${inks.map((e) => `<g data-key="i${esc(e.id)}">${inkCached(e)}</g>`).join("")}<g id="ink-live"></g></svg>
      ${art.filter((e) => e.k !== "ink").map((e) => piece(e, e.id === A.sel)).join("")}
      ${art.length ? "" : '<p class="hint">Add a photo, a sticker or some tape. Tap a thing to pick it, then drag it where you want.</p>'}
    </div>${picked}${erase ? '<p class="sub">Rub over a line to take it away.</p>' : draw ? '<p class="sub">Draw with your finger. Tap Done to move things again.</p>' : sel ? '<p class="sub">Drag it to move it. Two fingers make it bigger or turn it.</p>' : ""}</section>`;
}
