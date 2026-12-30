// The song of the day. A day's value is plain words, and when it came from Spotify the link sits at the end of them.
// Spotify's terms don't allow its content to reach an AI model, so a day with a link is never part of what pAIge gets.
const LINK = /https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist|episode)\/([A-Za-z0-9]{10,40})[^\s]*/;
export const ANY = /(?:https:\/\/(?:open\.spotify\.com|spotify\.link|spotify\.app\.link)\/[^\s]+|spotify:(?:track|album|playlist|episode):[A-Za-z0-9]{10,40})/;
export const isSong = (L) => L.id === "leaf.song";

/** { title, kind, id, url } — id is empty when there's no Spotify link. */
export function songOf(v) {
  const s = String(v ?? ""), m = LINK.exec(s); if (!m) return { title: s.trim(), kind: "", id: "", url: "" };
  return { title: s.replace(m[0], "").replace(/\s+/g, " ").trim() || "A song on Spotify", kind: m[1], id: m[2], url: `https://open.spotify.com/${m[1]}/${m[2]}` };
}
export const songText = (title, kind, id) => `${String(title || "").replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim()} https://open.spotify.com/${kind}/${id}`.trim();
/** The songs in a run of days, oldest first: those a playlist can hold, and how many it can't. */
export function songsIn(logs, days) {
  const all = days.filter((d) => logs[d]).map((d) => ({ day: d, ...songOf(logs[d]) })), can = all.filter((s) => s.kind === "track" || s.kind === "episode");
  return { all, can, ids: [...new Set(can.map((s) => `${s.kind}:${s.id}`))], left: all.length - can.length };
}
export const withoutLinks = (logs) => Object.fromEntries(Object.entries(logs).filter(([, v]) => !ANY.test(String(v))));
