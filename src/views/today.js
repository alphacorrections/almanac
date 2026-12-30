import { addDays, dayName, fmtDay, midSentence, monday, nowMin, toDate, today } from "../dates.js";
import { colorOf, comingUp, dayTasks, isDone, lateToday, leftOver } from "../plan.js";
import { all, ui } from "../store.js";
import { moon, night } from "../theme.js";
import { S, btn, bubble, empty, esc, money, quick, title, tools } from "../ui.js";
import { iconOf, pickFew } from "../flow.js";
import { lay } from "../layout.js";
import { finished } from "../lookback.js";
import { ic } from "../icons.js";
import { inviteCards } from "./invites.js";
import { canWait, dayFlow, dayOf, ideaRow, leaves, lines, roughDay, spotterDay, tasks, trackRow } from "./parts.js";

function catchup(list) {
  const t = today(); if (S.day !== t) return "";
  const hid = ui.hide && ui.hide.day === t ? ui.hide : {}, old = leftOver(list, t), late = lateToday(list, t, nowMin());
  // A rough day by their own word comes before anything about being behind.
  if (roughDay() && !hid.hard) {
    const mine = lines(), l = mine.length && mine[new Date().getDate() % mine.length], go = canWait().length ? btn("hard", "Make today lighter") : btn("hard", l ? "See more" : "Open it");
    return l ? `<section class="box tape fromme" aria-label="From you"><blockquote>${esc(l.text)}</blockquote><p class="sub">You wrote this ${dayOf(l.made) === t ? "today" : `on ${fmtDay(dayOf(l.made), { month: "long", day: "numeric" })}`}.</p><div class="btns">${go}${btn("hide", "Not now", "line", { k: "hard" })}</div></section>`
      : canWait().length ? bubble("Sounds like a heavier one. Want to make today lighter?", go + btn("hide", "Not now", "line", { k: "hard" }), "A hard day") : "";
  }
  if (old.length && !hid.old) return bubble(old.length === 1 ? `<b>${esc(old[0].title)}</b> is left over from ${midSentence(old[0].date)}. Bring it to today?` : `${old.length} things are left over from earlier. Bring them to today?`, btn("bring", old.length === 1 ? "Bring it" : "Bring them") + btn("hide", "Not now", "line", { k: "old" }), "Catch up");
  if (late.length && !hid.late) return bubble(late.length === 1 ? `<b>${esc(late[0].title)}</b> slipped past. Want me to fit it in from now?` : `${late.length} things slipped past. Want me to fit them in from now?`, btn("shift", "Shift it") + btn("hide", "Not now", "line", { k: "late" }), "Catch up");
  // Sunday evening or Monday: the week that just finished, if there's anything in it.
  const sun = (toDate(t).getDay() === 0 && nowMin() >= 1020) || toDate(t).getDay() === 1, mon = monday(addDays(t, -1));
  if (sun && !hid.back) { const n = finished(list, Array.from({ length: 7 }, (_, i) => addDays(mon, i))).length; if (n) return bubble(`You finished ${n} ${n === 1 ? "thing" : "things"} ${toDate(t).getDay() === 1 ? "last" : "this"} week. Want to look back at it?`, btn("back-to", "Look back", "", { day: mon }) + btn("hide", "Not now", "line", { k: "back" }), "Look back"); }
  return "";
}

export function week(day, list = tasks()) {
  const mon = monday(day);
  return `<nav class="week" aria-label="Week">${Array.from({ length: 7 }, (_, i) => {
    const x = addDays(mon, i), mine = dayTasks(list, x), left = mine.filter((t) => !isDone(t, x)).length;
    return `<button type="button" class="day${x === today() ? " today" : ""}" data-act="day" data-day="${x}" aria-pressed="${x === day}" aria-label="${fmtDay(x, { weekday: "long", month: "long", day: "numeric" })}${mine.length ? `, ${mine.length - left} of ${mine.length} done` : ""}"><span>${fmtDay(x, { weekday: "narrow" })}</span><b>${toDate(x).getDate()}</b><span class="minis" aria-hidden="true">${pickFew(mine, lay === "two" ? 3 : 4).map((t) => `<i class="${isDone(t, x) ? "done" : ""}" style="--c:var(--${colorOf(t)})">${ic(iconOf(t), 11, 2.6)}</i>`).join("")}</span></button>`;
  }).join("")}</nav>`;
}

export function comingUpList(list) {
  const up = comingUp(list, today());
  return up.length ? `<section class="group"><h2>Coming up</h2><ul class="soon">${up.map(({ t, day }) => `<li data-key="u${esc(t.id)}${day}"><button type="button" class="open" data-act="edit" data-id="${esc(t.id)}" data-day="${day}"><span class="when" style="--c:var(--${colorOf(t)})">${day < today() ? "was " : ""}${dayName(day)}</span><span class="txt"><b>${esc(t.title)}</b></span>${t.amount ? `<span class="amt">${money(t.amount)}</span>` : ""}</button></li>`).join("")}</ul></section>` : "";
}

export function todayView() {
  const list = tasks(), d = S.day, t = today(), mine = dayTasks(list, d), done = mine.filter((x) => isDone(x, d)).length;
  const ideas = [...all("idea")].reverse(), fresh = !ui.welcomed && !leaves().length && !list.length;
  const welcome = fresh ? bubble("Hi, I’m pAIge. Add something for today, or pick the pages you want in here: trackers, lists, bills and more.", btn("gallery", "Pick your pages") + btn("welcomed", "Later", "line"), "Welcome") : "";
  return {
    head: `<header class="top">${title(dayName(d), `${fmtDay(d, { weekday: "long", month: "long", day: "numeric" })}${night && d === t ? `<span class="moon">, ${moon().toLowerCase()}</span>` : ""}`)}${tools()}</header>${week(d, list)}${quick("task", `Add something for ${midSentence(d)}`, "Add a to-do")}`,
    left: `${welcome}${d === t ? inviteCards() : ""}${catchup(list)}<section class="group">${mine.length ? `${dayFlow(list, d)}<p class="sub count">${done === mine.length ? `All ${done > 1 ? done + " " : ""}done.` : done ? `${done} done, ${mine.length - done} to go.` : `${mine.length} planned.`}</p>${d === t ? `<div class="btns end">${btn("hard", "Hard day?", "quiet")}</div>` : ""}` : fresh ? "" : empty("Nothing planned. Try typing “Laundry tomorrow at 4pm”.") + dayFlow(list, d)}</section>`,
    right: `${trackRow(d)}${spotterDay(d)}${d === t ? comingUpList(list) : ""}${ideas.length ? `<section class="group"><h2>On my mind</h2><div class="todos">${ideas.slice(0, 4).map(ideaRow).join("")}</div>${ideas.length > 4 ? btn("leaf", `See all ${ideas.length}`, "quiet", { id: "ideas" }) : ""}</section>` : ""}`,
  };
}
