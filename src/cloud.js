// Sign in with a code from an email, no password. The key here is the publishable one, which is meant
// to be public; privacy comes from the database's row rules.
const LS = "almanac.cloud";
const lsGet = () => { try { return JSON.parse(localStorage.getItem(LS)); } catch (e) { return null; } };
/** Text the database can't keep (half an emoji, or a zero character) is dropped from what's sent, so one odd paste can't be refused forever. */
export const tidyJson = (o) => JSON.stringify(o).replace(/\\\\|\\u0000|\\u[dD][89a-fA-F][0-9a-fA-F]{2}/g, (m) => (m === "\\\\" ? m : ""));
/** Nothing waits forever: this gives up after ms, or when stop says so. again() starts the wait over, for answers that come in pieces. */
function limit(ms, stop) {
  const c = new AbortController(), w = { signal: c.signal, late: false }, end = () => c.abort(); let t = 0;
  w.again = () => { clearTimeout(t); t = setTimeout(() => { w.late = true; c.abort(); }, ms); }; w.done = () => { clearTimeout(t); if (stop) stop.removeEventListener("abort", end); };
  if (stop) { if (stop.aborted) end(); else stop.addEventListener("abort", end); } w.again(); return w;
}
const tooLong = () => { const e = new Error("That took too long. Check your connection and try again."); e.late = true; return e; };
export const CLOUD = {
  s: lsGet(), _ref: null,
  on() { return !!(this.s && this.s.rt); },
  keep() { try { localStorage.setItem(LS, JSON.stringify(this.s)); } catch (e) { /* stays signed in until closed */ } },
  async raw(method, path, body, at, prefer, ms = 20000) {
    const h = { apikey: __KEY__, "Content-Type": "application/json" };
    if (at) h.Authorization = "Bearer " + at;
    if (prefer) h.Prefer = prefer;
    const w = limit(ms); let r, t, j = null;
    try { r = await fetch(__URL__ + path, { method, headers: h, body: body == null ? undefined : tidyJson(body), signal: w.signal }); t = await r.text(); } catch (e) { throw w.late ? tooLong() : e; } finally { w.done(); }
    try { j = t ? JSON.parse(t) : null; } catch (e) { /* not JSON */ }
    if (!r.ok) { const e = new Error((j && (j.msg || j.message || j.error_description || j.error)) || "Error " + r.status); e.status = r.status; e.code = String((j && j.code) || ""); e.told = !!(j && (j.error_code || j.msg || j.error)); throw e; }
    return j;
  },
  sendCode(email) { return this.raw("POST", "/auth/v1/otp", { email, create_user: true }); },
  async verify(email, token) { this.take(await this.raw("POST", "/auth/v1/verify", { type: "email", email, token })); },
  take(j) {
    const o = this.s || {};
    this.s = { at: j.access_token, rt: j.refresh_token, exp: Date.now() + (+j.expires_in || 3600) * 1000, email: (j.user && j.user.email) || o.email || "", uid: (j.user && j.user.id) || o.uid || "" };
    this.keep();
  },
  token() {
    if (!this.on()) return Promise.reject(new Error("Not signed in"));
    const other = lsGet();
    if (other && other.rt && other.exp > this.s.exp) this.s = other;            // another tab refreshed it
    if (this.s.exp - Date.now() > 90000) return Promise.resolve(this.s.at);
    if (!this._ref) this._ref = this.raw("POST", "/auth/v1/token?grant_type=refresh_token", { refresh_token: this.s.rt }).then(
      (j) => { this._ref = null; this.take(j); return this.s.at; },
      (e) => { this._ref = null; if ([400, 401, 403].includes(e.status) && e.told) { this.s.rt = ""; this.keep(); } throw e; });   // only the sign-in server saying no signs this phone out, never a bad connection
    return this._ref;
  },
  async api(method, path, body, prefer, ms = 45000) { return this.raw(method, "/rest/v1/" + path, body, await this.token(), prefer, ms); },
  /** Calls one of Almanac's server functions (pAIge, reminders) as the signed-in person. */
  async fn(name, body, ms) { return this.raw("POST", "/functions/v1/" + name, body, await this.token(), undefined, ms); },
  /** Calls a function that answers a line at a time, and hands over each line as it arrives. */
  async stream(name, body, line, signal, quiet = 40000) {
    const at = await this.token(), w = limit(quiet, signal), take = (t) => { if (!t.trim()) return; let j; try { j = JSON.parse(t); } catch (e) { return; } line(j); }; let rest = "";
    try {
      const r = await fetch(__URL__ + "/functions/v1/" + name, { method: "POST", signal: w.signal, headers: { apikey: __KEY__, "Content-Type": "application/json", Authorization: "Bearer " + at }, body: tidyJson(body) });
      if (!r.ok || !r.body || !r.body.getReader) { const t = await r.text(); if (!r.ok) { let j = null; try { j = JSON.parse(t); } catch (e) { /* not JSON */ } const e = new Error((j && (j.error || j.message)) || "Error " + r.status); e.status = r.status; throw e; } t.split("\n").forEach(take); return; }
      const from = r.body.getReader(), dec = new TextDecoder();
      for (;;) { const { done, value } = await from.read(); w.again(); rest += done ? dec.decode() : dec.decode(value, { stream: true }); const rows = rest.split("\n"); rest = rows.pop(); rows.forEach(take); if (done) break; }
      take(rest);
    } catch (e) { throw w.late ? tooLong() : e; } finally { w.done(); }
  },
  signOut() { if (this.s && this.s.at) this.raw("POST", "/auth/v1/logout?scope=local", {}, this.s.at).catch(() => {}); this.s = { email: this.s ? this.s.email : "" }; this.keep(); },
};
