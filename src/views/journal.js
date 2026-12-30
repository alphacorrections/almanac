import { addDays, dayName, fmtDay, today } from "../dates.js";
import { all, logsOf } from "../store.js";
import { cat } from "../draw.js";
import { ic, sticker } from "../icons.js";
import { lay } from "../layout.js";
import { S, btn, empty, esc, field, round, title, tools } from "../ui.js";
import { dayFacts, doneOn, leaves } from "./parts.js";
import { scrapView } from "./scrap.js";
import { askFor } from "../prompts.js";

export const locks = () => all("lock");
export const isOpen = () => Object.keys(S.jr.keys).length > 0;
/** Pages this phone can read right now, newest day first. */
export const readable = () => [...S.jr.pages.entries()].map(([id, p]) => ({ ...p, id })).sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : (b.made || 0) - (a.made || 0)));
/** The day's mood as a drawing, or nothing. */
const moodOn = (day) => { const L = leaves("tracker").find((x) => x.type === "mood"), v = L && logsOf(L.id)[day]; return v ? cat(v, L.who) : ""; };
const err = () => (S.jr.err ? `<p class="err" role="alert">${esc(S.jr.err)}</p>` : "");
const pass = (id, label, auto) => field(id, label, `<input id="${id}" name="${id}" type="password" autocomplete="${auto}" required>`);

function setup() {
  return {
    head: `<header class="top">${title("Journal")}${tools()}</header>`,
    left: `<section class="box tape"><h2>A journal only you can open</h2><p>Pick a passphrase. Your pages get scrambled on this phone before they’re saved, so nobody else can read them. Not pAIge, and not whoever looks after the database.</p>
      <form data-form="lock-new" class="stack">${err()}${pass("p1", "Passphrase", "new-password")}${pass("p2", "Type it again", "new-password")}<p class="sub">Use at least 8 characters. A few words you’ll remember works well.</p><button class="btn"${S.jr.busy ? " disabled" : ""}>${S.jr.busy ? "Making your lock…" : "Make my journal"}</button></form></section>`,
    right: "",
  };
}
function codeCard() {
  return {
    head: `<header class="top">${title("Journal")}${tools()}</header>`,
    left: `<section class="box tape"><h2>Save your recovery code</h2><p>If you ever forget your passphrase, this code is the only other way in. Nobody can reset it for you. Keep it somewhere outside this app, like your password manager or a piece of paper.</p><p class="code">${S.jr.code}</p><div class="btns">${btn("code-copy", `${ic("copy", 18)} Copy it`, "line")}${btn("code-done", "I saved it")}</div></section>`,
    right: "",
  };
}
function locked() {
  return {
    head: `<header class="top">${title("Journal")}${tools()}</header>`,
    left: `<section class="box tape"><h2>${ic("lock", 20)} Your journal is locked</h2><form data-form="unlock" class="stack">${err()}${pass("pw", "Passphrase", "current-password")}<label class="check"><input type="checkbox" name="stay"><span>Keep it open on this phone</span></label><p class="sub">Only do this if you’re the only one who can unlock your phone. You can also type your recovery code here.</p><button class="btn"${S.jr.busy ? " disabled" : ""}>${S.jr.busy ? "Opening…" : "Open it"}</button></form></section>`,
    right: "",
  };
}

function editor(p) {
  const day = p.day, got = doneOn(day), mood = moodOn(day), facts = dayFacts(day), good = p.good || ["", "", ""], ask = p.ask || (day === today() ? askFor(day) : "");
  return `<article class="leafpage" data-key="p${esc(p.id)}">
    <header class="between"><h2>${fmtDay(day, { weekday: "long", month: "long", day: "numeric" })}</h2><span class="sub" id="jr-state" role="status">${esc(S.jr.state)}</span></header>
    ${got.length || mood ? `<div class="deco" aria-hidden="true">${mood}${got.slice(0, 8).map((t) => sticker(t.id + day, 34, false)).join("")}</div>` : ""}
    <fieldset class="good"><legend>${esc(p.top || "Three good things")}</legend>${[0, 1, 2].map((i) => `<label><span class="sr">${esc(p.top || "Good thing")}, ${i + 1}</span><b aria-hidden="true">${i + 1}</b><input id="g${i}-${esc(p.id)}" data-jr="good" data-i="${i}" value="${esc(good[i] || "")}" maxlength="300" autocomplete="off"></label>`).join("")}</fieldset>
    ${ask ? `<section class="asked"><div class="between"><p id="q-${esc(p.id)}">${esc(ask)}</p>${p.said ? "" : round("jr-ask", "turn", "Ask me something else")}</div><textarea class="words" id="sd-${esc(p.id)}" data-jr="said" aria-labelledby="q-${esc(p.id)}" maxlength="5000" placeholder="A line is plenty">${esc(p.said || "")}</textarea></section>` : ""}
    <textarea class="write" id="jr-${esc(p.id)}" data-jr="text" aria-label="Journal page" placeholder="How was today?">${esc(p.text || "")}</textarea>
    ${p.art ? scrapView(p) : ""}
    <div class="btns">${p.art ? "" : btn("scrap-add", `${ic("image", 18)} Make it a scrapbook page`, "line")}${facts.length ? btn("jr-facts", "Bring in my day", "line") : ""}${lay === "one" ? btn("jr-close", "Done") : ""}${btn("jr-delete", "Delete page", "quiet")}</div></article>`;
}

function list() {
  const pages = readable(), t = today(), mine = pages.find((p) => p.day === t), more = locks().filter((l) => !S.jr.keys[l.id]).length;
  const row = (p) => {
    const first = (p.text || "").trim().split("\n")[0] || (p.good || []).filter(Boolean)[0] || (p.said || "").trim().split("\n")[0] || (p.art && p.art.length ? "A scrapbook page" : "Empty page"), mood = moodOn(p.day);
    return `<li data-key="r${esc(p.id)}"><button type="button" data-act="jr-open" data-id="${esc(p.id)}"${S.jr.open === p.id ? ' aria-current="true"' : ""}>${mood ? `<span class="who" aria-hidden="true">${mood}</span>` : ""}<span class="txt"><b>${dayName(p.day)}</b><small class="clip">${esc(first)}</small></span></button></li>`;
  };
  return `${mine && lay !== "one" ? "" : btn("jr-today", mine ? "Open today’s page" : "Write today’s page", "big")}
    ${pages.some((p) => p.day === addDays(t, -1)) || !pages.length ? "" : btn("jr-yesterday", "Write yesterday’s page", "quiet")}
    ${more ? `<p class="err">Some pages use a different passphrase. ${btn("jr-lock", "Lock and open those", "quiet")}</p>` : ""}
    ${pages.length ? `<ul class="diary">${pages.map(row).join("")}</ul>` : empty("Your first page is waiting. Write as much or as little as you like.")}`;
}

export function journalView() {
  if (S.jr.code) return codeCard();
  if (!locks().length) return setup();
  if (!isOpen()) return locked();
  const open = S.jr.open && S.jr.pages.get(S.jr.open), bar = `<header class="top">${title("Journal", "Only you can read this.")}<div class="row tools">${round("jr-lock", "lock", "Lock the journal")}${round("settings", "cog", "Settings")}</div></header>`;
  if (lay === "one") return open ? { head: `<header class="top"><div class="row back">${round("jr-close", "prev", "Back to all pages")}${title(dayName(open.day))}</div><div class="row tools">${round("jr-lock", "lock", "Lock the journal")}</div></header>`, left: editor({ ...open, id: S.jr.open }), right: "" } : { head: bar, left: list(), right: "" };
  return { head: bar, left: list(), right: open ? editor({ ...open, id: S.jr.open }) : `<div class="blankpage" aria-hidden="true"></div>` };
}
