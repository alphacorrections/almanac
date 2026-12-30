// Day themes, and the starry night look after sunset. Sunset is worked out on the phone; nothing is sent anywhere.
import { getTimes, getMoonIllumination } from "suncalc";
import { prefs, ui } from "./store.js";
export const THEMES = { lilac: ["Lilac", "#F3EDFF", "#FFA9CB"], peach: ["Peach", "#FFF1E8", "#FFB59C"], mint: ["Mint", "#E6F7EF", "#FFDF80"], sky: ["Sky", "#E7F3FF", "#FFB8A8"] };
const MOONS = ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"];
export const moon = (d = new Date()) => MOONS[Math.round(getMoonIllumination(d).phase * 8) % 8];
// With no location shared, a guess from the time zone: close enough for a color change, usually within half an hour.
function where() {
  if (ui.loc) return ui.loc;
  const y = new Date().getFullYear(), std = Math.max(new Date(y, 0, 1).getTimezoneOffset(), new Date(y, 6, 1).getTimezoneOffset());
  return [41, -std / 4];
}
export function sun(d = new Date()) {
  const noon = new Date(d); noon.setHours(12, 0, 0, 0);
  const t = getTimes(noon, ...where()), good = (x) => x && !isNaN(x);
  return good(t.sunset) && good(t.sunrise) ? t : { sunrise: new Date(noon.getTime() - 5 * 36e5), sunset: new Date(noon.getTime() + 7 * 36e5) };
}
export let night = false;
export function applyTheme() {
  const p = prefs(), now = new Date(), t = sun(now);
  night = p.night === "always" || (p.night === "sunset" && (now < t.sunrise || now >= t.sunset));
  const id = night ? "night" : THEMES[p.theme] ? p.theme : "lilac", el = document.documentElement;
  if (el.dataset.theme === id) return false;
  el.dataset.theme = id;
  try { localStorage.setItem("almanac.theme", id); } catch (e) { /* only saves a flash of the wrong colors */ }
  document.querySelector('meta[name="theme-color"]').content = night ? "#171A3A" : THEMES[id][1];
  return true;
}
