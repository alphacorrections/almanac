// Invitations on screen: the card that asks, the news when something moves, and who's coming.
import { fmtDay, fmtDur, fmtTime, midSentence } from "../dates.js";
import { REPEATS, dayTasks, durOf } from "../plan.js";
import { get, prefs, ui } from "../store.js";
import { CLOUD } from "../cloud.js";
import { ic } from "../icons.js";
import { remindOf, LEADS } from "../nudges.js";
import { SHARE, asked, declined, guestsOf, hostOf, inviteOf, keyOf } from "../share.js";
import { S, and, btn, bubble, esc, field, round } from "../ui.js";
import { tasks } from "./parts.js";

export const whenOf = (d) => `${d.repeat ? `${REPEATS[d.repeat]}, from ` : ""}${fmtDay(d.date, { weekday: "long", month: "long", day: "numeric" })}${d.time != null ? ` at ${fmtTime(d.time)}` : ""}${d.dur ? `, for ${fmtDur(d.dur)}` : ""}`;
/** Something of mine at the same time, so a yes isn't a surprise. */
const clash = (d) => (d.time == null ? null : dayTasks(tasks(), d.date).find((t) => t.time != null && t.time < d.time + durOf(d) && t.time + durOf(t) > d.time));

export function inviteCards() {
  const cards = asked().map((g) => { const hit = clash(g.data), busy = S.rsvp === keyOf(g);
    return `<section class="box tape invite" data-key="${esc(keyOf(g))}" aria-label="Invitation"><p class="sub">${esc(hostOf(g))} invited you</p><h2>${esc(g.data.title)}</h2><p>${esc(whenOf(g.data))}</p>${hit ? `<p class="sub">You have ${esc(hit.title)} at ${fmtTime(hit.time)} that day.</p>` : ""}<div class="btns"><button type="button" class="btn" data-act="rsvp" data-k="${esc(keyOf(g))}" data-v="1"${busy ? " disabled" : ""}>I’ll be there</button><button type="button" class="btn line" data-act="rsvp" data-k="${esc(keyOf(g))}" data-v=""${busy ? " disabled" : ""}>Can’t make it</button></div></section>`; });
  const news = (ui.news || []).map((n) => bubble(n.how === "off" ? `${esc(n.who)} called off <b>${esc(n.title)}</b>. It’s off your calendar.` : `${esc(n.who)} moved <b>${esc(n.title)}</b> to ${esc(midSentence(n.date))}${n.time != null ? ` at ${fmtTime(n.time)}` : ""}.`, btn("news", "Got it", "", { k: n.id }), "News"));
  return cards.join("") + news.join("");
}
/** "With Kevin", or who hasn't answered yet, for the line under one of my events. */
export function withLine(t) {
  if (t.host) return `With ${esc(t.host)}`; if (!t.guests || !t.guests.length) return "";
  const g = guestsOf(t), yes = g.filter((x) => x.status === "yes").map((x) => esc(x.name)), wait = g.filter((x) => ["asked", "new"].includes(x.status)).map((x) => esc(x.name)), no = g.filter((x) => x.status === "no").map((x) => esc(x.name));
  return [yes.length ? `With ${and(yes)}` : "", wait.length ? `Waiting on ${and(wait)}` : "", !yes.length && !wait.length && no.length ? `${and(no)} can’t make it` : ""].filter(Boolean).join(", ");
}
const SAYS = { asked: "asked", new: "not sent yet", yes: "coming", no: "can’t make it" };
/** The part of an event's card where people get invited. */
export function invitePart(x) {
  const v = x.f, on = v.guests || [];
  if (!CLOUD.on()) return `<div class="field"><p class="lab">Invite someone</p><p class="sub">Sign in from Settings, and you can invite someone else on Almanac to this.</p></div>`;
  const people = [...(prefs().people || [])]; for (const e of on) if (!people.some((p) => p.e === e)) people.push({ e, n: "" });
  const known = x.id ? guestsOf({ id: x.id, guests: on }) : [], was = (x.id && get(x.id) && get(x.id).guests) || [];
  const say = (e) => { const g = known.find((k) => k.email === e); return g && was.includes(e) ? ` <small>${SAYS[g.status]}</small>` : ""; };
  return `<div class="field"><p class="lab">Invite someone</p>
    <div class="chips" role="group" aria-label="Who’s invited">${people.map((p) => `<button type="button" class="chip plain" data-key="p${esc(p.e)}" data-act="guest" data-e="${esc(p.e)}" aria-pressed="${on.includes(p.e)}">${on.includes(p.e) ? ic("check", 16, 3) : ""}${esc(p.n || p.e)}${on.includes(p.e) ? say(p.e) : ""}</button>`).join("")}${x.adding ? "" : `<button type="button" class="chip plain" data-act="guest-add">${ic("plus", 16, 3)}${people.length ? "Someone else" : "Add someone"}</button>`}</div>
    ${x.adding ? `<div class="steprow"><input id="f-guest" data-guest="1" type="email" inputmode="email" autocomplete="off" autocapitalize="none" value="${esc(x.mail || "")}" placeholder="Their Almanac email" aria-label="Their Almanac email" enterkeyhint="done"><button type="button" class="btn" data-act="guest-find"${x.finding ? " disabled" : ""}>${x.finding ? "Looking…" : "Add"}</button></div>` : ""}
    ${x.gerr ? `<p class="err" role="alert">${esc(x.gerr)}</p>` : ""}
    ${on.length && !prefs().name ? field("f-me", "Your name, so they know who’s asking", `<input id="f-me" data-me="1" value="${esc(x.me || "")}" maxlength="40" autocomplete="given-name" placeholder="Your first name">`) : ""}
    <p class="sub">${on.length ? "They’ll see the name, day, time and how long it takes. Not your notes or steps, and nothing else on your calendar. If you move it or delete it, theirs changes too." : "It shows up on their calendar once they say yes."}</p></div>`;
}
/** An event someone else set up, opened from my calendar. */
export function guestSheet(x, bar) {
  const g = inviteOf(x.id); if (!g || !g.data || g.cancelled || g.status !== "yes") return `${bar("Event", true)}<p>This isn’t on your calendar anymore.</p>`;
  const d = g.data, mine = get(x.id) || {}, r = remindOf(prefs());
  return `${bar(esc(d.title), true)}<p>${esc(whenOf(d))}</p><p class="sub">${esc(hostOf(g))} invited you. If it moves or gets called off, it changes here too.</p>
    ${d.time != null && r.on ? field("f-wr", "Remind me", `<select id="f-wr" data-withremind="${esc(x.id)}">${[["", `The usual (${LEADS.find((l) => l[0] === r.lead)[1].toLowerCase()})`], ...LEADS, ["off", "Don’t remind me"]].map(([k, n]) => `<option value="${k}"${String(mine.remind ?? "") === String(k) ? " selected" : ""}>${n}</option>`).join("")}</select>`) : ""}
    <div class="btns">${d.repeat && x.day ? btn("with-skip", `Skip ${midSentence(x.day)}`, "line") : ""}<button type="button" class="btn quiet" data-act="rsvp" data-k="${esc(x.id)}" data-v=""${S.rsvp ? " disabled" : ""}>Can’t make it after all</button></div>`;
}
/** In Settings: the name others see, and a way back from a no. */
export function inviteSettings() {
  const p = prefs(), no = declined(), people = p.people || [];
  return `<hr><h3>Invitations</h3><p class="sub">Invite someone from any event. They need Almanac too. Nobody sees anything on your calendar that you didn’t invite them to.</p>
    <form data-form="myname" class="stack">${field("f-name2", "Your name on invitations", `<div class="steprow"><input id="f-name2" name="myname" value="${esc(p.name || "")}" maxlength="40" autocomplete="given-name"><button class="btn line">Save</button></div>`)}</form>
    ${people.length ? `<ul class="hist">${people.map((q) => `<li data-key="q${esc(q.e)}"><b>${esc(q.n || q.e)}</b>${q.n ? `<span class="sub mail">${esc(q.e)}</span>` : ""}${round("person-del", "x", `Forget ${q.n || q.e}`, { e: q.e })}</li>`).join("")}</ul>` : ""}
    ${no.length ? `<p class="lab">You said no to</p><ul class="hist">${no.map((g) => `<li data-key="no${esc(keyOf(g))}"><b>${esc(g.data.title)}</b><span class="sub">${fmtDay(g.data.date, { month: "short", day: "numeric" })}</span>${btn("rsvp", "I can go", "line", { k: keyOf(g), v: 1 })}</li>`).join("")}</ul>` : ""}
    ${SHARE.err ? `<p class="err" role="alert">${esc(SHARE.err)}</p>` : ""}`;
}

