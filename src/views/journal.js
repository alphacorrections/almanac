// The ways into the journal: making its lock, and opening it. What's inside is in book.js.
import { all } from "../store.js";
import { ic } from "../icons.js";
import { S, btn, esc, field, title, tools } from "../ui.js";
import { bookView, coverArt } from "./book.js";

export const locks = () => all("lock");
export const isOpen = () => Object.keys(S.jr.keys).length > 0;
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
    left: `<div class="shutbook" aria-hidden="true">${coverArt()}</div><section class="box tape"><h2>${ic("lock", 20)} Your journal is locked</h2><form data-form="unlock" class="stack">${err()}${pass("pw", "Passphrase", "current-password")}<label class="check"><input type="checkbox" name="stay"><span>Keep it open on this phone</span></label><p class="sub">Only do this if you’re the only one who can unlock your phone. You can also type your recovery code here.</p><button class="btn"${S.jr.busy ? " disabled" : ""}>${S.jr.busy ? "Opening…" : "Open it"}</button></form></section>`,
    right: "",
  };
}

export function journalView() {
  if (S.jr.code) return codeCard();
  if (!locks().length) return setup();
  if (!isOpen()) return locked();
  S.jr.other = locks().filter((l) => !S.jr.keys[l.id]).length;
  return { book: bookView() };
}
