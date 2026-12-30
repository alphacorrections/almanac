// Reminders on this phone: asks permission, signs the phone up with the server, and keeps the server's
// list of upcoming reminders matching the plan.
import { CLOUD } from "./cloud.js";
import { hash } from "./draw.js";
import { planNudges, remindOf } from "./nudges.js";
import { all, logsOf, prefs, saveUi, ui } from "./store.js";
import { tallyTasks } from "./tally.js";
import { sharedTasks } from "./share.js";

export const PUSH = {
  reg: null, sub: null, busy: false, err: "", timer: 0,
  can() { return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window; },
  ios() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); },
  standalone() { return navigator.standalone === true || matchMedia("(display-mode: standalone)").matches; },
  here() { return !!this.sub && Notification.permission === "granted"; },
  tell() { return CLOUD.fn("push", { action: "sub", endpoint: this.sub.endpoint, ua: navigator.userAgent.slice(0, 150) }); },
  async init(reg) {
    this.reg = reg;
    try { this.sub = reg.pushManager ? await reg.pushManager.getSubscription() : null; } catch (e) { this.sub = null; }
    if (this.sub && CLOUD.on()) this.tell().catch(() => {});   // the address can change; the server keeps the latest
  },
  async enable() {
    // The permission question has to be the first thing that happens after the tap.
    const p = await Notification.requestPermission();
    if (p !== "granted") throw new Error(p === "denied" ? "Notifications are blocked for Almanac. Allow them in your phone’s Settings, under Notifications, then try again." : "You didn’t allow notifications. Tap the button again when you’re ready.");
    const reg = this.reg || (await navigator.serviceWorker.ready), j = await CLOUD.fn("push", { action: "key" });
    if (!j || !j.ok) throw new Error((j && j.error) || "Couldn’t reach the server.");
    this.sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(j.key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)) });
    const s = await this.tell(); if (s && s.ok === false) throw new Error(s.error || "Couldn’t save this phone.");
  },
  async disable() {
    const s = this.sub; if (!s) return;
    try { if (CLOUD.on()) await CLOUD.fn("push", { action: "unsub", endpoint: s.endpoint }); } catch (e) { /* the server drops it on its own once pushes fail */ }
    try { await s.unsubscribe(); } catch (e) { /* already gone */ }
    this.sub = null;
  },
  test() { return CLOUD.fn("push", { action: "test" }); },
  soon() { clearTimeout(this.timer); this.timer = setTimeout(() => this.plan().catch(() => {}), 4000); },
  /** Sends the server the next few days of reminders, if they've changed since the last time this phone sent them. */
  async plan(force) {
    const r = remindOf(prefs()); if (!CLOUD.on() || (!r.on && !ui.nudged)) return;
    const items = planNudges({ tasks: [...all("task"), ...tallyTasks(), ...sharedTasks()], trackers: all("leaf").filter((l) => l.what === "tracker" && !l.away), logsOf }, r, Date.now());
    const doc = JSON.stringify(items), mark = `${CLOUD.s.uid}:${items.length}:${hash(doc)}`;
    if (!force && mark === ui.nudged) return;
    const j = await CLOUD.fn("push", { action: "plan", items });
    if (j && j.ok) { ui.nudged = r.on ? mark : ""; saveUi(); }
  },
};
