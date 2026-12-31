// The scrapbook's brushes. A line is kept as the points the finger went through, plus a brush, a color and a size;
// everything else is worked out here when it's drawn, so a page stays small and any line can be drawn again sharper.
export const BRUSHES = {
  pen: "Pen", brush: "Brush pen", marker: "Marker", high: "Highlighter", pencil: "Pencil", crayon: "Crayon", gel: "Outlined", rainbow: "Rainbow", glitter: "Glitter",
  dots: "Dots", dash: "Dashes", stars: "Stars", hearts: "Hearts", flowers: "Flowers", leaves: "Leaves", paws: "Paw prints", notes: "Music notes", bubbles: "Bubbles",
};
export const INKS = ["ink", "white", "pink", "berry", "red", "tomato", "coral", "sunny", "butter", "mint", "forest", "teal", "sky", "ocean", "lilac", "grape", "sand", "cocoa"];
export const WIDTHS = [[4, "Fine"], [9, "Thin"], [18, "Thick"], [34, "Extra thick"]];
export const inkOf = (c) => (INKS.includes(c) ? c : "ink");

export const pointsOf = (d) => { const n = (String(d).match(/-?\d+(\.\d+)?/g) || []).map(Number), out = []; for (let i = 0; i + 1 < n.length; i += 2) out.push([n[i], n[i + 1]]); return out; };
const r1 = (n) => Math.round(n * 10) / 10;
/** The points joined with curves instead of corners. */
export function smooth(p) {
  if (p.length < 3) return "M" + p.map((q) => q.join(" ")).join("L");
  let d = `M${p[0].join(" ")}`; for (let i = 1; i < p.length - 1; i++) d += `Q${p[i].join(" ")} ${r1((p[i][0] + p[i + 1][0]) / 2)} ${r1((p[i][1] + p[i + 1][1]) / 2)}`;
  return d + `L${p[p.length - 1].join(" ")}`;
}
/** Every so many units along the line, with the way it's heading. */
export function along(p, gap, most = 90) {
  const out = [[...p[0], 0]]; let left = gap;
  for (let i = 1; i < p.length && out.length < most; i++) {
    const [ax, ay] = p[i - 1], [bx, by] = p[i], len = Math.hypot(bx - ax, by - ay), turn = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI; let at = left;
    while (at <= len && out.length < most) { out.push([r1(ax + ((bx - ax) * at) / len), r1(ay + ((by - ay) * at) / len), Math.round(turn)]); at += gap; }
    left = at - len;
  }
  return out;
}
const STAMP = {   // each about 20 across, around 0,0
  stars: ["M0-10l2.900 6 6.600.9-4.800 4.600 1.200 6.500L0 5l-5.900 3 1.200-6.500-4.800-4.600 6.600-.9z", 0], hearts: ["M0 9S-9 3-9-3.500C-9-7-6.500-9-4-9-2.200-9-.8-8 0-6.700.800-8 2.200-9 4-9c2.500 0 5 2 5 5.500C9 3 0 9 0 9z", 0],
  flowers: ["M0-3.500a3.700 3.700 0 1 1 3.300 2.400 3.700 3.700 0 1 1-1.300 3.900 3.700 3.700 0 1 1-4 0 3.700 3.700 0 1 1-1.300-3.900A3.700 3.700 0 1 1 0-3.500z", 0], leaves: ["M-9 6C-9-4-2-9 9-8 9 3 2 9-9 6zM-9 6L3-3", 1],
  paws: ["M0 0c-3.500 0-6 3-6 5.500S-4 9 0 9s6-1 6-3.500S3.500 0 0 0zM-8-2.500a2 2.600 0 1 0 .1 0zM-3-8a2 2.600 0 1 0 .1 0zM3-8a2 2.600 0 1 0 .1 0zM8-2.500a2 2.600 0 1 0 .1 0z", 90], notes: ["M-2.500 6.500V-9L8-10.500V4M-2.500 6.500a3.200 2.600 0 1 1-3.200-2.600 3.200 2.600 0 0 1 3.200 2.600zM8 4a3.200 2.600 0 1 1-3.200-2.600A3.200 2.600 0 0 1 8 4z", 0],
  bubbles: ["M8 0a8 8 0 1 1-16 0 8 8 0 0 1 16 0zM-4-1.500A4 4 0 0 1-1.500-4.500", 0],
};
const spot = (i, k) => { const x = Math.sin(i * 91.7 + k * 47.3) * 43758.5453; return x - Math.floor(x); };   // the same "random" each time
const tiles = new Map();
/** Paper showing through: a square of color with little holes in it, used as the color of a crayon or pencil line. */
function holes(kind) {
  if (!tiles.has(kind)) { const s = kind === "pencil" ? 26 : 44, n = kind === "pencil" ? 60 : 70; let d = `M0 0H${s}V${s}H0z`; for (let i = 0; i < n; i++) { const r = (kind === "pencil" ? 0.7 : 0.9) + spot(i, 3) * (kind === "pencil" ? 1 : 1.9), x = r1(r + spot(i, 1) * (s - 2 * r)), y = r1(r + spot(i, 2) * (s - 2 * r)); d += `M${r1(x - r)} ${y}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0z`; } tiles.set(kind, [s, d]); }
  return tiles.get(kind);
}
/** The patterns that the lines on a page need, once each. */
export function inkDefs(list) {
  const want = new Set(list.filter((e) => ["pencil", "crayon", "glitter"].includes(e.b)).map((e) => `${e.b}-${inkOf(e.c)}`)); let out = "";
  for (const k of want) {
    const [kind, c] = k.split("-");
    if (kind === "glitter") out += `<pattern id="tx-${k}" width="46" height="46" patternUnits="userSpaceOnUse"><rect width="46" height="46" fill="var(--${c})"/>${Array.from({ length: 26 }, (_, i) => { const x = r1(3 + spot(i, 5) * 40), y = r1(3 + spot(i, 6) * 40), s = r1(1.2 + spot(i, 7) * 2.6); return `<path fill="${["#fff", "#FFF3B8", "#FFD45E", "#fff"][i % 4]}" d="M${x} ${r1(y - s)}L${r1(x + s * 0.5)} ${y}L${x} ${r1(y + s)}L${r1(x - s * 0.5)} ${y}z"/>`; }).join("")}</pattern>`;
    else { const [s, d] = holes(kind); out += `<pattern id="tx-${k}" width="${s}" height="${s}" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><path fill="var(--${c})" fill-rule="evenodd" d="${d}"/></pattern>`; }
  }
  if (list.some((e) => e.b === "rainbow")) out += `<linearGradient id="tx-rainbow" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="260" y2="180" spreadMethod="repeat">${["pink", "coral", "butter", "mint", "sky", "lilac", "pink"].map((c, i) => `<stop offset="${r1((i / 6) * 100)}%" stop-color="var(--${c})"/>`).join("")}</linearGradient>`;
  return out;
}
/** One line, drawn with its brush. */
export function inkArt(e) {
  const c = `var(--${inkOf(e.c)})`, w = +e.sw || 6, p = pointsOf(e.d); if (!p.length) return ""; const b = Object.hasOwn(BRUSHES, e.b) ? e.b : "pen", d = smooth(p), line = (stroke, width, more = "") => `<path d="${d}" stroke="${stroke}" stroke-width="${r1(width)}"${more}/>`;
  if (b === "marker") return line(c, w * 1.7, ' opacity=".72"');
  if (b === "high") return line(c, w * 2.6 + 10, ' opacity=".5" stroke-linecap="butt"');
  if (b === "pencil") return line(`url(#tx-pencil-${inkOf(e.c)})`, Math.max(4, w * 0.75));
  if (b === "crayon") return line(`url(#tx-crayon-${inkOf(e.c)})`, w * 1.6 + 5);
  if (b === "glitter") return line(`url(#tx-glitter-${inkOf(e.c)})`, w * 1.3 + 5);
  if (b === "rainbow") return line("url(#tx-rainbow)", w * 1.3 + 3);
  if (b === "gel") return line(inkOf(e.c) === "ink" ? "var(--markink)" : "var(--ink)", w * 1.2 + 11) + line(inkOf(e.c) === "ink" ? "#fff" : c, w * 1.2 + 3);
  if (b === "dots") return line(c, w * 1.2 + 2, ` stroke-dasharray="0 ${r1(w * 2.3 + 7)}"`);
  if (b === "dash") return line(c, w, ` stroke-dasharray="${r1(w * 2.4 + 6)} ${r1(w * 2 + 9)}"`);
  if (b === "brush") {   // a flat nib held at an angle: thin one way, thick the other
    const n = w * 0.95 + 2, nx = r1(n * 0.72), ny = r1(-n * 0.55), side = (s) => p.map(([x, y]) => [r1(x + nx * s), r1(y + ny * s)]), a = side(1), z = side(-1).reverse();
    return `<path class="nib" d="M${a.map((q) => q.join(" ")).join("L")}L${z.map((q) => q.join(" ")).join("L")}z" fill="${c}" stroke="${c}" stroke-width="${r1(w * 0.35 + 1.5)}"/>`;
  }
  if (STAMP[b]) { const s = r1((w * 1.5 + 14) / 20), [art, turn] = STAMP[b]; return along(p, w * 1.9 + 26).map(([x, y, t], i) => `<path class="stamp" transform="translate(${x} ${y}) rotate(${turn ? t + turn : Math.round(spot(i, 9) * 40 - 20)}) scale(${r1(s * (b === "bubbles" ? 0.6 + spot(i, 4) * 0.8 : 1))})" d="${art}" fill="${c}"/>`).join(""); }
  return line(c, w);
}
const art = new Map();   // drawing a full page again shouldn't mean working every line out again
export function inkCached(e) { const k = `${e.b || ""}|${e.c}|${e.sw}|${e.d}`; if (!art.has(k)) { if (art.size > 600) art.clear(); art.set(k, inkArt(e)); } return art.get(k); }
const read = new WeakMap();   // each line's points, and the box they fit in, worked out once. Rubbing out asks about every line on the page many times a second.
const lineOf = (e) => { let l = read.get(e); if (!l || l.d !== e.d) { const p = pointsOf(e.d), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); read.set(e, (l = { d: e.d, p, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] })); } return l; };
/** The box a line fits in: left, top, right, bottom. */
export const boundsOf = (e) => lineOf(e).box;
/** Does a finger at x, y touch this line? */
export function touches(e, x, y, reach) {
  const { p, box } = lineOf(e), far = reach + (+e.sw || 6) * (STAMP[e.b] ? 1.4 : 0.8);
  if (!p.length || x < box[0] - far || y < box[1] - far || x > box[2] + far || y > box[3] + far) return false;
  if (p.length === 1) return Math.hypot(p[0][0] - x, p[0][1] - y) <= far;
  for (let i = 1; i < p.length; i++) { const [ax, ay] = p[i - 1], [bx, by] = p[i], l = (bx - ax) ** 2 + (by - ay) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)); if (Math.hypot(ax + t * (bx - ax) - x, ay + t * (by - ay) - y) <= far) return true; }
  return false;
}
