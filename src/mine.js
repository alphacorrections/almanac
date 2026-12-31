// Stickers made to order. The server passes on shapes as Claude draws them. Nothing from there goes on the page as it came:
// each shape is read here, checked, and rebuilt from plain numbers and colors, so a drawing can only ever be a drawing.
import { HEX } from "./views/stickers.js";

export const MOST = 60;
const INK = "#2E2147", EDGE = 15, LINE = 4, NAMED = { ...HEX, white: "#FFFFFF", ink: INK, black: INK, grey: "#C9C4D6", gray: "#C9C4D6" };
const G = 'stroke-linejoin="round" stroke-linecap="round"', esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (v, lo, hi) => (typeof v === "number" && Number.isFinite(v) ? Math.round(Math.max(lo, Math.min(hi, v)) * 10) / 10 : null);
const nums = (a, min, max) => { if (!Array.isArray(a) || a.length < min) return null; const out = a.slice(0, max).map((v) => num(v, -400, 640)); return out.includes(null) ? null : out; };
const color = (c) => (typeof c !== "string" ? null : c === "none" ? c : Object.hasOwn(NAMED, c) ? c : /^#[0-9a-f]{6}$/i.test(c) ? c.toUpperCase() : null);
const paint = (c) => (c === "none" ? c : NAMED[c] || c);

/** The first line of a drawing: its size, its name, and whether it has a white edge. */
export function readHead(o) {
  if (!o || typeof o !== "object") return null; const v = Array.isArray(o.size) ? o.size.slice(0, 2).map((n) => num(n, 40, 240)) : []; if (v.length !== 2 || v.includes(null)) return null;
  return { v, n: String(typeof o.name === "string" ? o.name : "").trim().slice(0, 40) || "Your sticker", e: o.edge === false ? 0 : 1 };
}
/** One shape, checked. Returns a clean copy, or null if it isn't one. */
export function readShape(o) {
  if (!o || typeof o !== "object") return null; const out = {}, set = (k, v) => { if (v == null) return false; out[k] = v; return true; };
  if (typeof o.p === "string") { const d = o.p.trim(); if (d.length > 1500 || !/^[Mm][\d\s,.+\-eEMmLlHhVvCcSsQqTtAaZz]*$/.test(d) || !/\d/.test(d)) return null; out.p = d.replace(/\s+/g, " "); }
  else if (o.c) { if (!set("c", nums(o.c, 3, 3)) || out.c[2] <= 0) return null; }
  else if (o.e) { if (!set("e", nums(o.e, 4, 5)) || out.e[2] <= 0 || out.e[3] <= 0) return null; }
  else if (o.r) { if (!set("r", nums(o.r, 4, 6)) || out.r[2] <= 0 || out.r[3] <= 0) return null; }
  else if (typeof o.t === "string") { const t = o.t.trim().slice(0, 40); if (!t || !set("at", nums(o.at, 2, 2))) return null; out.t = t; out.s = num(o.s, 5, 120) || 20; if (num(o.turn, -180, 180)) out.turn = num(o.turn, -180, 180); }
  else return null;
  out.f = color(o.f) || (out.t ? "ink" : "white"); const l = num(o.l, 0, 24), line = color(o.line); if (l != null && l !== LINE) out.l = l; if (line && line !== "none" && line !== "ink") out.line = line;
  return out;
}
/** A whole drawing, wherever it came from: checked again from the start. */
export function readDrawing(d) { if (!d) return null; const head = readHead({ size: d.v, name: d.n, edge: !!d.e }), a = (Array.isArray(d.a) ? d.a : []).slice(0, MOST).map(readShape).filter(Boolean); return head && a.length ? { ...head, a } : null; }
/** The same drawing the way Claude writes it, to send back when someone wants it changed. */
export const asLines = (d) => [{ size: d.v, name: d.n, edge: !!d.e }, ...d.a];

function shape(o, wide, edge) {
  const l = o.l ?? LINE, look = edge ? (o.f === "none" ? 'fill="none"' : "") + (l > LINE ? ` stroke-width="${EDGE + l - LINE}"` : "") : `fill="${paint(o.f)}"${l === 0 ? ' stroke="none"' : l !== LINE ? ` stroke-width="${l}"` : ""}${o.line && l ? ` stroke="${paint(o.line)}"` : ""}`;
  if (o.p) return `<path d="${o.p}" ${look}/>`;
  if (o.c) return `<circle cx="${o.c[0]}" cy="${o.c[1]}" r="${o.c[2]}" ${look}/>`;
  if (o.e) return `<ellipse cx="${o.e[0]}" cy="${o.e[1]}" rx="${o.e[2]}" ry="${o.e[3]}"${o.e[4] ? ` transform="rotate(${o.e[4]} ${o.e[0]} ${o.e[1]})"` : ""} ${look}/>`;
  if (o.r) { const [x, y, w, h, q = 2, t] = o.r; return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.max(0, q)}"${t ? ` transform="rotate(${t} ${x + w / 2} ${y + h / 2})"` : ""} ${look}/>`; }
  const s = Math.round(Math.min(o.s, (wide - 14) / (o.t.length * 0.44)) * 10) / 10;   // words never run off their own sticker
  return `<text x="${o.at[0]}" y="${o.at[1]}" font-size="${s}" text-anchor="middle" dominant-baseline="central"${o.turn ? ` transform="rotate(${o.turn} ${o.at[0]} ${o.at[1]})"` : ""} ${edge ? "" : `fill="${paint(o.f)}" stroke="none"`}>${esc(o.t)}</text>`;
}
/** The drawing as a picture: its shapes over a white edge, like the stickers in the library. d = { v: [wide, tall], e: edge, a: shapes }. */
export function madeArt(d) {
  const [w, h] = d.v; return `<svg class="stkart made" viewBox="0 0 ${w} ${h}" aria-hidden="true">${d.e ? `<g fill="#fff" stroke="#fff" stroke-width="${EDGE}" ${G}>${d.a.map((o) => shape(o, w, true)).join("")}</g>` : ""}<g stroke="${INK}" stroke-width="${LINE}" ${G}>${d.a.map((o) => shape(o, w, false)).join("")}</g></svg>`;
}
/** How wide it is when it first lands on a page: about the same amount of paper whatever its shape is. */
export const madeWidth = (d) => { const [w, h] = d.v; return Math.round(w * h > 24000 ? Math.min(900, 1150 * (w / h)) : Math.max(150, Math.min(900, 280 * Math.sqrt(w / h)))); };
