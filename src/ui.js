// Small building blocks every screen shares, and what the screen is showing right now.
import { today } from "./dates.js";
import { ic, paige } from "./icons.js";

export const $ = (s, r = document) => r.querySelector(s);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const S = {
  tab: "today", day: today(), seen: today(), month: today().slice(0, 7), mode: "month", span: "week",
  leaf: null, pick: today(), pmonth: today().slice(0, 7), show: "all",
  sheet: null, drafts: {}, popped: "", steps: {}, song: "", songNeed: new Set(), update: "",
  jr: { keys: {}, pages: new Map(), at: "index", open: null, side: "w", big: false, z: 1, month: "", other: 0, code: "", err: "", busy: false, state: "",   // at: cover, index or page; side: writing or free
    art: { tool: null, pens: true, side: "f", sel: null, edit: false, pane: "font", ink: "ink", sw: 9, b: "pen", past: [], recent: [] }, pics: new Map(), need: new Set(), mine: new Map() },   // the scrapbook: what's picked, and photos opened so far
  pg: { msgs: [], busy: false, err: "", left: null },
};
const data = (d) => (d ? Object.entries(d).map(([k, v]) => (v == null ? "" : ` data-${k}="${esc(v)}"`)).join("") : "");
export const btn = (act, label, cls = "", d) => `<button type="button" class="btn ${cls}" data-act="${act}"${data(d)}>${label}</button>`;
export const round = (act, icon, label, d) => `<button type="button" class="round" data-act="${act}" aria-label="${esc(label)}"${data(d)}>${ic(icon, 22)}</button>`;
export const chip = (act, label, on, d, cls = "") => `<button type="button" class="chip ${cls}" data-act="${act}" aria-pressed="${!!on}"${data(d)}>${label}</button>`;
export const title = (text, sub) => `<div class="ttl"><h1><span class="hl">${text}</span></h1>${sub ? `<p class="sub">${sub}</p>` : ""}</div>`;
export const tools = () => `<div class="row tools">${round("settings", "cog", "Settings")}<button type="button" class="round" data-act="paige" aria-label="pAIge">${paige(30)}</button></div>`;
export const bubble = (text, btns, label = "pAIge") => `<section class="bubble" aria-label="${label}"><span class="face" aria-hidden="true">${paige(38)}</span><div class="talk"><p>${text}</p>${btns ? `<div class="btns">${btns}</div>` : ""}</div></section>`;
export const empty = (text) => `<p class="empty">${text}</p>`;
const BULLET = /^\s*(?:[-•*]|\d+[.)])\s+/;
/** Someone else's words (pAIge's), made safe first, then given paragraphs, lists and bold. */
export const rich = (text) => esc(text).split(/\n{2,}/).map((part) => {
  const lines = part.split("\n").filter((l) => l.trim());
  return !lines.length ? "" : lines.every((l) => BULLET.test(l)) ? `<ul>${lines.map((l) => `<li>${l.replace(BULLET, "")}</li>`).join("")}</ul>` : `<p>${lines.join("<br>")}</p>`;
}).join("").replace(/\*\*([^*<]+)\*\*/g, "<b>$1</b>");
/** The one-line add box. What's typed is kept per screen, so leaving and coming back doesn't lose it. */
export function quick(kind, hint, label) {
  return `<form class="quick" data-form="quick" data-kind="${kind}" data-key="quick-${kind}"><label class="sr" for="q-${kind}">${label}</label><input id="q-${kind}" name="q" data-draft="${kind}" value="${esc(S.drafts[kind] || "")}" placeholder="${esc(hint)}" autocomplete="off" enterkeyhint="done" maxlength="300"><button aria-label="Add it">${ic("plus", 22, 3)}</button></form>`;
}
export const field = (id, label, input) => `<div class="field"><label for="${id}">${label}</label>${input}</div>`;
export const seg = (act, list, on) => `<div class="seg">${list.map(([k, l]) => `<button type="button" data-act="${act}" data-v="${k}" aria-pressed="${String(on) === String(k)}">${l}</button>`).join("")}</div>`;
export const and = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
export const money = (n) => "$" + (Math.round(n * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
