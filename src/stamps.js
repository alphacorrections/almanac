// The drawings a tracker (or a month of the calendar) can be decorated with. They're the sticker drawings, shown as an
// ink outline until there's something to color in. No screen or storage in here.
import { HEX, STICKERS } from "./views/stickers.js";

/** Sets to pick from: [id, name, drawings]. A set can also be used whole, with a different drawing each day. */
export const STAMP_SETS = [
  ["botanical", "Botanical", "leaf sprout fern lavender flower daisy blossom sunflower tulip rose lotus dandelion monstera olive berries clover wreath bouquet vase succulent cactus potted mushroom tree".split(" ")],
  ["celestial", "Celestial", "moon crescent fullmoon halfmoon star sparkle sparkles shooting sun sunface eclipse constell planet saturn galaxy nightcloud cloud rainbow rocket ufo astro".split(" ")],
  ["seasonal", "Seasonal", "snow mitten snowglobe snowman sled xmas hollyb ginger cane valentine blossom egg2 seedling boots kite shell beachball sunnies popsicle melon maple acorn pumpkin candycorn ghost lantern".split(" ")],
  ["cute", "Cute", "cat kitty bunny beanie bear koala panda pig otter hedgehog axolotl frog ducky chick bee butterfly paw cloudy starry mushy toasty bow heart strawberry boba cupcake".split(" ")],
  ["minimal", "Minimalist", "sdot sring ssquare sdiamond stri shex spetal sthin sspark slove sarch shalf splus spill sbloom swave".split(" ")],
  ["everyday", "Everyday", "weights shoe bike drop cup tea bath sleep candle book books pencil palette yarn camera note headphones game phone laptop broom laundry money letter bulb clock car plane house fire".split(" ")],
];
const NAMES = new Set(STAMP_SETS.flatMap((s) => s[2])), SET = Object.fromEntries(STAMP_SETS.map(([id, name, list]) => [id, { name, list }]));
export const isStamp = (k) => typeof k === "string" && (NAMES.has(k) || (k.startsWith("mix:") && !!SET[k.slice(4)]));
/** What a picked drawing is called. */
export const stampName = (k) => (!isStamp(k) ? "" : k.startsWith("mix:") ? `${SET[k.slice(4)].name}, one of each` : STICKERS[k][0]);
/** The drawing for one place in a row or a month. A mix goes round its whole set before it repeats. */
export const stampAt = (k, i = 0) => (k.startsWith("mix:") ? SET[k.slice(4)].list[((i % SET[k.slice(4)].list.length) + SET[k.slice(4)].list.length) % SET[k.slice(4)].list.length] : k);

const INK = "#2E2147", FILLS = /fill="(#[0-9A-Fa-f]{3,6})"/g;
const main = (art) => (art.match(/#[0-9A-F]{6}/g) || []).find((h) => Object.values(HEX).includes(h));
const blankCache = new Map();
/** The outline alone: every color becomes the paper, and what's solid ink stays ink. */
function blank(k) { if (!blankCache.has(k)) blankCache.set(k, STICKERS[k][1].replace(FILLS, (_, c) => `style="fill:${c === INK ? "var(--ink)" : "var(--paper)"}"`)); return blankCache.get(k); }
/** The drawing in its colors. tint swaps its main color for another: a marker's name, or any CSS color. */
function full(k, tint) {
  let art = STICKERS[k][1]; const to = tint && (HEX[tint] || tint), was = to && main(art); if (was) art = art.split(was).join(to);
  return art.replace(/fill="([^"]+)"/g, (_, c) => (c === "none" ? 'fill="none"' : `style="fill:${c === INK ? "var(--markink)" : c}"`));
}
/**
 * One drawing. level is how much of it is colored: 0 is only the outline, 1 all of it, and in between it fills from the bottom.
 * strung hangs it on a vine that runs on into the next day, i saying which side of the vine it's on.
 */
export function stamp(k, level, { tint = "", strung = false, i = 0 } = {}) {
  const n = stampAt(k, i), L = Math.max(0, Math.min(1, +level || 0)), top = Math.round((45 - L * 42) * 10) / 10;
  const art = L >= 1 ? `<g class="st on">${full(n, tint)}</g>` : `<g class="st">${blank(n)}</g>${L > 0 ? `<svg x="0" y="${top}" width="48" height="${48 - top}" viewBox="0 ${top} 48 ${48 - top}"><g class="st on">${full(n, tint)}</g></svg>` : ""}`;
  if (!strung) return `<svg class="dr stamp${L ? " on" : ""}" viewBox="0 0 48 48" aria-hidden="true">${art}</svg>`;
  const up = i % 2 === 0;
  return `<svg class="dr stamp${L ? " on" : ""}" viewBox="0 0 48 76" aria-hidden="true"><path class="l" d="M0 38C12 31 36 45 48 38M24 38${up ? "v-4" : "v4"}"/><svg x="7" y="${up ? 0 : 42}" width="34" height="34" viewBox="0 0 48 48" overflow="visible">${art}</svg></svg>`;
}
