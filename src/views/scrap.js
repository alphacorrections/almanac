// A journal page's scrapbook: photos, stickers, tape, words and doodles, placed by hand.
// Places are in page units. The page is 1000 wide and 1300 tall, whatever size the screen is.
import { ic } from "../icons.js";
import { S, btn, chip, esc, round } from "../ui.js";

export const INKS = ["ink", "pink", "coral", "butter", "mint", "sky", "lilac"];
export const TAPES = ["pink", "butter", "mint", "sky", "lilac", "coral"];
/** How big each kind of thing may get, in page units. For words it's the size of the letters. */
export const SIZES = { photo: [180, 1000, 520], sticker: [70, 600, 190], tape: [140, 1000, 380], text: [30, 240, 76] };

const P = (fill, d) => `<path fill="${fill}" d="${d}"/>`, C = (fill, cx, cy, r) => `<circle fill="${fill}" cx="${cx}" cy="${cy}" r="${r}"/>`;
const [PINK, CORAL, BUTTER, MINT, SKY, LILAC, RED, WHITE] = ["#FFA9CB", "#FFB59C", "#FFDF80", "#A9E5C6", "#A8D8F9", "#CBBAFA", "#FF9C95", "#FFFFFF"];
export const STICKERS = {
  star: ["Star", P(BUTTER, "M24 5l5.600 11.600 12.800 1.700-9.300 8.900 2.300 12.600L24 33.800 12.600 39.800l2.300-12.600-9.300-8.900 12.800-1.700z")],
  heart: ["Heart", P(PINK, "M24 40S7 30 7 18.500C7 12 12 8 17 8c3 0 5.500 1.500 7 4 1.500-2.500 4-4 7-4 5 0 10 4 10 10.500C41 30 24 40 24 40z")],
  sparkle: ["Sparkle", P(BUTTER, "M24 4l4.500 13.500L42 22l-13.500 4.500L24 40l-4.500-13.500L6 22l13.500-4.500z")],
  sun: ["Sun", C(BUTTER, 24, 24, 9.5) + P("none", "M24 5v5M24 38v5M5 24h5M38 24h5M10.500 10.500l3.500 3.500M34 34l3.500 3.500M10.500 37.500L14 34M34 14l3.500-3.500")],
  moon: ["Moon", P(LILAC, "M40 28A17 17 0 0 1 19 7a17 17 0 1 0 21 21z")],
  cloud: ["Cloud", P(SKY, "M14 37a8.500 8.500 0 0 1-1-17 11.500 11.500 0 0 1 22-1.700A9.400 9.400 0 0 1 35 37z")],
  rainbow: ["Rainbow", P(PINK, "M6 37a18 18 0 0 1 36 0h-6a12 12 0 0 0-24 0z") + P(BUTTER, "M12 37a12 12 0 0 1 24 0h-6a6 6 0 0 0-12 0z") + P(MINT, "M18 37a6 6 0 0 1 12 0z")],
  flower: ["Flower", C(PINK, 24, 12.5, 7) + C(PINK, 35, 20.5, 7) + C(PINK, 31, 33.5, 7) + C(PINK, 17, 33.5, 7) + C(PINK, 13, 20.5, 7) + C(BUTTER, 24, 24, 6)],
  leaf: ["Leaf", P(MINT, "M9 39C7 19 19 8 40 8c0 21-11 33-31 31z") + P("none", "M9 39C17 29 25 22 33 16")],
  sprout: ["Sprout", P(MINT, "M24 26c-2-9-9-13-17-12 1 8 7 13 17 12z") + P(MINT, "M24 22c1-8 7-12 16-11-1 8-7 12-16 11z") + P("none", "M24 43V22")],
  cat: ["Cat", P(BUTTER, "M8.500 27C8.500 21 9 14 8 8l9.500 6.500c4.200-1.600 8.800-1.600 13 0L40 8c-1 6-.5 13-.5 19 0 8.500-6.500 14-15.500 14S8.500 35.500 8.500 27z") + P("none", "M16 26.500q2.500-3 5 0M27 26.500q2.500-3 5 0M21.500 32q1.250 2 2.500 0q1.250 2 2.500 0") + C(PINK, 13.5, 31.5, 2.2) + C(PINK, 34.5, 31.5, 2.2)],
  paw: ["Paw print", `<ellipse fill="${CORAL}" cx="24" cy="31" rx="10" ry="8"/>` + C(CORAL, 10, 20, 4.5) + C(CORAL, 19, 12, 4.5) + C(CORAL, 29, 12, 4.5) + C(CORAL, 38, 20, 4.5)],
  cup: ["Warm drink", P(CORAL, "M9 18h26v11a11 11 0 0 1-11 11h-4A11 11 0 0 1 9 29z") + P("none", "M35 21h3a4.500 4.500 0 0 1 0 9h-3M17 6c-2 2 2 4 0 6M25 6c-2 2 2 4 0 6")],
  cake: ["Cake", P(PINK, "M8 41V25a3 3 0 0 1 3-3h26a3 3 0 0 1 3 3v16z") + P(WHITE, "M8 28c4 4 6 4 8 0 2 4 6 4 8 0 2 4 6 4 8 0 2 4 4 4 8 0v-3a3 3 0 0 0-3-3H11a3 3 0 0 0-3 3z") + P(BUTTER, "M22 22v-8h4v8z") + P(CORAL, "M24 4c2 2.500 3 4 3 5.500a3 3 0 0 1-6 0c0-1.500 1-3 3-5.500z")],
  cherry: ["Cherries", C(RED, 14, 34, 8) + C(RED, 33, 32, 8) + P("none", "M14 26C16 16 22 10 32 7c-3 6-2 12 1 17") + P(MINT, "M32 7c5-3 10-2 12 2-4 3-9 2-12-2z")],
  mushroom: ["Mushroom", P(RED, "M5 25C5 13 14 6 24 6s19 7 19 19z") + P(WHITE, "M17 25h14v10a7 7 0 0 1-14 0z") + C(WHITE, 16, 16, 3) + C(WHITE, 29, 13, 3.5)],
  balloon: ["Balloon", P(SKY, "M24 5c8 0 13 6 13 13 0 8-7 15-13 15S11 26 11 18c0-7 5-13 13-13z") + P(SKY, "M21 33h6l-3 4z") + P("none", "M24 37c-3 3 3 4 0 8")],
  bow: ["Bow", P(PINK, "M24 24L8 13v22z") + P(PINK, "M24 24l16-11v22z") + C(PINK, 24, 24, 5)],
  note: ["Music", P("none", "M18 34V10l20-4v24") + `<ellipse fill="${LILAC}" cx="13" cy="35" rx="6" ry="4.500"/><ellipse fill="${LILAC}" cx="33" cy="31" rx="6" ry="4.500"/>`],
  book: ["Book", P(SKY, "M6 10c6-2 12-2 18 2v28c-6-4-12-4-18-2z") + P(WHITE, "M42 10c-6-2-12-2-18 2v28c6-4 12-4 18-2z")],
  camera: ["Camera", P(LILAC, "M6 16a3 3 0 0 1 3-3h6l3-5h12l3 5h6a3 3 0 0 1 3 3v20a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z") + C(WHITE, 24, 25, 8)],
  plane: ["Paper plane", P(WHITE, "M43 6L5 21l13 6 4 14 7-9 8 5z") + P("none", "M43 6L18 27")],
  house: ["Home", P(BUTTER, "M10 23v18h28V23z") + P(CORAL, "M4 25L24 7l20 18-4.500 3L24 14 8.500 28z") + P(WHITE, "M20 41V30h8v11z")],
  done: ["Done", C(MINT, 24, 24, 17) + P("none", "M15 24.500l6 6 12-13")],
};
const G = 'stroke-linejoin="round" stroke-linecap="round"';
/** A sticker: its drawing over a white edge, like one peeled off a sheet. */
export const stickerArt = (name) => { const inner = (STICKERS[name] || STICKERS.star)[1]; return `<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="#fff" stroke-width="8" ${G}>${inner}</g><g stroke="#2E2147" stroke-width="2.400" ${G}>${inner}</g></svg>`; };
const dot = (act, c, on) => `<button type="button" class="ink-dot" data-act="${act}" data-v="${c}" aria-pressed="${on}" aria-label="${c === "ink" ? "dark" : c}" style="--c:var(--${c})"></button>`;

function piece(e, sel) {
  const x = +e.x || 0, y = +e.y || 0, w = +e.w || 100, at = `left:${x / 10}%;top:${y / 13}%;transform:translate(-50%,-50%) rotate(${+e.r || 0}deg)`;
  let inner, size = `width:${w / 10}%`, name;
  if (e.k === "photo") {
    const src = S.jr.pics.get(e.b), ratio = `aspect-ratio:${Math.round(1000 / (+e.ar || 1)) / 1000}`; if (!src) S.jr.need.add(e.b);
    inner = src && src !== "wait" && src !== "gone" ? `<img src="${src}" alt="" draggable="false" style="${ratio}">` : `<span class="hold" style="${ratio}">${src === "gone" ? "This photo will show once it has synced." : "Opening…"}</span>`; name = "Photo";
  } else if (e.k === "sticker") { inner = stickerArt(e.s); name = `${(STICKERS[e.s] || STICKERS.star)[0]} sticker`; }
  else if (e.k === "tape") { inner = `<i style="--c:var(--${TAPES.includes(e.c) ? e.c : "pink"})"></i>`; name = "Tape"; }
  else { inner = `<span class="${e.f === "hand" ? "hand" : "brush"}"${TAPES.includes(e.c) ? ` style="--c:var(--${e.c})"` : ""}>${esc(e.t)}</span>`; size = `font-size:${w / 10}cqw`; name = `Words: ${e.t}`; }
  return `<div class="el k-${e.k}${sel ? " sel" : ""}" data-el="${esc(e.id)}" data-key="el${esc(e.id)}" role="button" tabindex="0" aria-pressed="${sel}" aria-label="${esc(name)}" style="${at};${size}">${inner}</div>`;
}

export function scrapView(p) {
  const A = S.jr.art, art = p.art || [], sel = art.find((e) => e.id === A.sel && e.k !== "ink"), draw = A.tool === "draw", inks = art.filter((e) => e.k === "ink");
  const tool = (v, icon, name) => `<button type="button" class="chip plain" data-act="scrap-tool" data-v="${v}">${ic(icon, 18)}${name}</button>`;
  const bar = draw
    ? `<div class="chips" role="group" aria-label="Pen">${INKS.map((c) => dot("ink-color", c, A.ink === c)).join("")}${chip("ink-size", "Thin", A.sw === 6, { v: 6 }, "plain")}${chip("ink-size", "Thick", A.sw === 16, { v: 16 }, "plain")}${inks.length ? btn("ink-undo", "Undo", "line") : ""}${btn("scrap-tool", "Done drawing", "", { v: "" })}</div>`
    : `<div class="chips" role="group" aria-label="Add to the page"><label class="chip plain filechip">${ic("image", 18)}Photo<input type="file" id="scrap-file" accept="image/*" class="sr"></label>${tool("sticker", "smile", "Sticker")}${tool("tape", "tape", "Tape")}${tool("words", "type", "Words")}${tool("draw", "pen", "Draw")}</div>`;
  const picked = sel && !draw ? `<div class="chips selbar" role="group" aria-label="Change what’s picked">${round("el-size", "minus", "Smaller", { n: -1 })}${round("el-size", "plus", "Bigger", { n: 1 })}${round("el-turn", "turnl", "Turn left", { n: -15 })}${round("el-turn", "turn", "Turn right", { n: 15 })}${round("el-front", "up", "Bring to the front")}${sel.k === "text" ? round("el-words", "pen", "Change the words") : ""}${round("el-del", "trash", "Take it off the page")}${sel.k === "tape" ? TAPES.map((c) => dot("el-color", c, sel.c === c)).join("") : ""}</div>` : "";
  return `<section class="scrap" data-key="scrap" aria-label="Scrapbook">${bar}
    <div class="spage${draw ? " draw" : ""}${sel ? " picking" : ""}" id="spage">
      <svg class="inks" viewBox="0 0 1000 1300" aria-hidden="true">${inks.map((e) => `<path data-key="i${esc(e.id)}" d="${esc(e.d)}" stroke-width="${+e.sw || 6}" style="--c:var(--${INKS.includes(e.c) ? e.c : "ink"})"/>`).join("")}<path id="ink-live" d="" stroke-width="${A.sw}" style="--c:var(--${A.ink})"/></svg>
      ${art.filter((e) => e.k !== "ink").map((e) => piece(e, e.id === A.sel)).join("")}
      ${art.length ? "" : '<p class="hint">Add a photo, a sticker or some tape. Tap a thing to pick it, then drag it where you want.</p>'}
    </div>${picked}${draw ? '<p class="sub">Draw with your finger. Tap Done drawing to move things again.</p>' : sel ? '<p class="sub">Drag it to move it. Two fingers make it bigger or turn it.</p>' : ""}</section>`;
}
