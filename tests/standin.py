"""A stand-in for Supabase, for the browser tests: sign-in by code, and the items table with the same rules
as the real one (rows belong to one person, the newest edit wins, kinds and sizes are checked)."""
import json, os, re, threading, time, uuid
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

CODE = "123456"
SKETCHES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "sketches.json")))   # drawings in the form Claude is asked for
# The P-256 base point, as a stand-in for the server's public push key: any real point will do.
PUSH_KEY = "BGsX0fLhLEJH-Lzm5WOkQPJ3A32BLeszoPShOUXYmMKWT-NC4v4af5uO5-tKfA-eFivOM1drMV7Oy7ZAaDe_UfU"


class Store:
    def __init__(self):
        self.rows, self.lock, self.last, self.mail, self.down = {}, threading.Lock(), datetime.now(timezone.utc), [], False
        self.spot, self.mixes = "none", []   # Spotify
        self.wants, self.sketches, self.pace = [], [], 0.004   # stickers made to order
        self.shared, self.guests, self.names, self.share_asks = {}, {}, {}, []   # invitations
        self.workouts, self.nights = [], []   # the Spotter link
        self.due, self.due_asks, self.watch = [], 0, {}   # the Tally link and the watch
        self.users, self.asked, self.replies, self.pushes, self.subs, self.plans = {}, [], [], [], {}, {}   # pAIge and reminders

    def now(self):  # always later than the last one handed out
        self.last = max(datetime.now(timezone.utc), self.last + timedelta(microseconds=1))
        return self.last


def when(s):
    return datetime.fromisoformat(s.replace("Z", "+00:00"))


def make(store):
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def send(self, code, body=None):
            data = b"" if body is None else json.dumps(body).encode()
            self.send_response(code)
            for k, v in (("Access-Control-Allow-Origin", "*"), ("Access-Control-Allow-Headers", "*"), ("Access-Control-Allow-Methods", "*"),
                         ("Content-Type", "application/json"), ("Content-Length", str(len(data)))):
                self.send_header(k, v)
            self.end_headers()
            self.wfile.write(data)

        def body(self):
            n = int(self.headers.get("Content-Length") or 0)
            return json.loads(self.rfile.read(n) or b"null")

        def who(self):
            m = re.match(r"Bearer at:([0-9a-f-]+):", self.headers.get("Authorization") or "")
            return m.group(1) if m else None

        def do_OPTIONS(self):
            self.send(204)

        def session(self, email):
            uid = str(uuid.uuid5(uuid.NAMESPACE_DNS, email.lower()))
            store.users[uid] = email
            return {"access_token": f"at:{uid}:{uuid.uuid4()}", "refresh_token": f"rt:{email}", "expires_in": 3600, "user": {"id": uid, "email": email}}

        def share(self, me, b):
            """The same answers as supabase/functions/share, which has its own tests against a real database."""
            by_mail = {m.lower(): u for u, m in store.users.items()}
            data = lambda x: {"title": x["title"], "date": x["date"], "time": x.get("time"), "dur": x.get("dur"), "repeat": x.get("repeat", ""), "skip": x.get("skip", []), "icon": x.get("icon", ""), "color": x.get("color", "")}

            def mine():
                sent = [{"id": i, "data": e["data"], "cancelled": e["cancelled"], "guests": [{"email": store.users[g].lower(), "name": store.names.get(g, ""), "status": s} for (o2, i2, g), s in store.guests.items() if (o2, i2) == (o, i) and s != "off"]} for (o, i), e in store.shared.items() if o == me]
                got = [{"owner": o, "id": i, "data": store.shared[(o, i)]["data"], "cancelled": store.shared[(o, i)]["cancelled"] or s == "off", "status": s, "email": store.users[o].lower(), "name": store.names.get(o, "")} for (o, i, g), s in store.guests.items() if g == me]
                return {"ok": True, "sent": sent, "got": got}
            if b.get("name") is not None:
                store.names[me] = b["name"]
            if b["action"] == "find":
                m = b["email"].strip().lower()
                return {"ok": True, "email": m, "name": store.names.get(by_mail[m], "")} if m in by_mail and by_mail[m] != me else {"ok": False, "error": "Nobody on Almanac uses that email. Check which one they sign in with."}
            if b["action"] == "sync":
                unknown = []
                for x in b["events"]:
                    k = (me, x["id"])
                    who = [by_mail[g] for g in x["guests"] if g in by_mail]
                    unknown += [g for g in x["guests"] if g not in by_mail]
                    if k not in store.shared and not who:
                        continue
                    old = store.shared.get(k)
                    d = data(x)
                    moved = old and (old["data"]["date"], old["data"]["time"]) != (d["date"], d["time"])
                    store.shared[k] = {"data": d, "cancelled": False}
                    for g in who:
                        s = store.guests.get((*k, g))
                        if s in (None, "off"):
                            store.guests[(*k, g)] = "yes" if x.get("origin") and store.guests.get((me, x["origin"], g)) == "yes" else "asked"
                        elif s == "no" and moved:
                            store.guests[(*k, g)] = "asked"
                    for (o, i, g) in list(store.guests):
                        if (o, i) == k and g not in who:
                            store.guests[(o, i, g)] = "off"
                for i in b["cancel"]:
                    if (me, i) in store.shared:
                        store.shared[(me, i)]["cancelled"] = True
                return {**mine(), "unknown": unknown}
            k = (b["owner"], b["id"], me)
            if k not in store.guests or store.shared[k[:2]]["cancelled"]:
                return {**mine(), "ok": False, "error": "That invitation isn’t there anymore."}
            store.guests[k] = "yes" if b["yes"] else "no"
            return mine()

        def do_POST(self):
            u, q, b = urlparse(self.path), parse_qs(urlparse(self.path).query), self.body()
            if store.down:
                return self.send(503, {"message": "down"})
            if u.path == "/spotter/functions/v1/almanac":   # Spotter's side of the link
                if b.get("code") != "GOOD-SPOT":
                    return self.send(200, {"ok": False, "gone": True, "error": "That code doesn’t work. Make a new one in Spotter’s Settings."})
                return self.send(200, {"ok": True, "workouts": store.workouts, "nights": store.nights})
            if u.path == "/functions/v1/almanac":   # Tally's side of the link
                store.due_asks += 1
                return self.send(200, {"ok": True, "items": store.due} if b.get("code") == "GOOD-CODE" else {"ok": False, "gone": True, "error": "That code doesn’t work. Make a new one in Tally’s Settings."})
            if not self.headers.get("apikey"):
                return self.send(401, {"message": "No API key found in request"})
            if u.path == "/auth/v1/otp":
                store.mail.append(b["email"])
                return self.send(200, {})
            if u.path == "/auth/v1/verify":
                return self.send(200, self.session(b["email"])) if b.get("token") == CODE and b.get("type") == "email" else self.send(403, {"error_code": "otp_expired", "msg": "Token has expired or is invalid"})
            if u.path == "/auth/v1/token":
                return self.send(200, self.session(b["refresh_token"][3:])) if str(b.get("refresh_token", "")).startswith("rt:") else self.send(400, {"msg": "Invalid Refresh Token"})
            if u.path == "/auth/v1/logout":
                return self.send(204)
            if u.path == "/functions/v1/sleep":
                uid = self.who()
                act = b.get("action")
                if act == "new":
                    store.watch[uid] = {"on": True, "used": None, "said": ""}
                    return self.send(200, {"ok": True, "key": "ABCD-EFGH-JKMN-PQRS-TVWX"})
                if act == "off":
                    store.watch.pop(uid, None)
                return self.send(200, {"ok": True, **store.watch.get(uid, {"on": False, "used": None, "said": ""})})
            if u.path.startswith("/functions/v1/"):
                uid = self.who()
                if not uid:
                    return self.send(401, {"ok": False, "error": "Sign in again."})
                if u.path == "/functions/v1/share":
                    store.share_asks.append((uid, b))
                    return self.send(200, self.share(uid, b))
                if u.path == "/functions/v1/spotify":
                    act = b.get("action")
                    m = re.search(r"(?:open\.spotify\.com/|spotify:)(track|album)[/:]([A-Za-z0-9]{10,40})", b.get("url") or "")
                    if act == "song":
                        return self.send(200, {"ok": True, "kind": m.group(1), "id": m.group(2), "title": "Song " + m.group(2)[-1], "image": "https://i.scdn.co/image/" + m.group(2)} if m else {"ok": False, "error": "That doesn’t look like a Spotify link."})
                    if act == "status":
                        return self.send(200, {"ok": True, "ready": store.spot != "none", "on": store.spot == "on", "name": "Kev"})
                    if act == "start":
                        return self.send(200, {"ok": True, "url": "http://127.0.0.1:4777/#spotify=ok"})
                    if act == "off":
                        store.spot = "off"
                        return self.send(200, {"ok": True})
                    store.mixes.append(b)
                    return self.send(200, {"ok": True, "n": len(b["ids"]), "url": "https://open.spotify.com/playlist/PL1"})
                if u.path.endswith("/sticker"):   # answers a line at a time, like the real one
                    store.wants.append(b)
                    r = store.sketches.pop(0) if store.sketches else "corgi"
                    if isinstance(r, dict):
                        return self.send(200, r)
                    rows = [{"start": True}] + (SKETCHES[r] if isinstance(r, str) else r)
                    rows = rows if any("end" in x for x in rows) else rows + [{"end": True, "left": 40 - len(store.wants)}]
                    self.send_response(200)
                    for k, v in (("Access-Control-Allow-Origin", "*"), ("Content-Type", "application/x-ndjson")):
                        self.send_header(k, v)
                    self.end_headers()
                    try:
                        for x in rows:
                            self.wfile.write((json.dumps(x) + "\n").encode())
                            self.wfile.flush()
                            time.sleep(store.pace)
                    except OSError:
                        store.hungup = True
                    return
                if u.path.endswith("/paige"):
                    store.asked.append(b)
                    r = store.replies.pop(0) if store.replies else {"ok": True, "text": "You have a couple of things left today.", "left": 39}
                    return self.send(200, r if isinstance(r, dict) else {"ok": True, "text": r, "left": 39 - len(store.asked)})
                store.pushes.append((uid, b))
                act, mine = b.get("action"), store.subs.setdefault(uid, set())
                if act == "key":
                    return self.send(200, {"ok": True, "key": PUSH_KEY})
                if act == "sub":
                    mine.add(b["endpoint"])
                elif act == "unsub":
                    mine.discard(b["endpoint"])
                elif act == "plan":
                    store.plans[uid] = b["items"]
                    return self.send(200, {"ok": True, "saved": len(b["items"]), "devices": len(mine)})
                elif act == "test" and not mine:
                    return self.send(200, {"ok": False, "error": "No device could be reached."})
                return self.send(200, {"ok": True, "devices": len(mine), "here": b.get("endpoint") in mine})
            if u.path == "/rest/v1/items":
                uid = self.who()
                if not uid:
                    return self.send(401, {"message": "JWT expired"})
                if q.get("on_conflict") != ["user_id,id"]:
                    return self.send(400, {"message": "bad on_conflict"})
                with store.lock:
                    mine = store.rows.setdefault(uid, {})
                    for r in b:
                        if set(r) - {"id", "kind", "data", "deleted", "edited_at"} or not re.fullmatch(r"[a-z]{1,24}", r["kind"]) or not 1 <= len(r["id"]) <= 80 or len(json.dumps(r["data"])) >= 500000:
                            return self.send(400, {"code": "23514", "message": f"new row for relation \"items\" violates check constraint ({r['id']}, {r['kind']})"})
                    for r in b:
                        edited, old = when(r["edited_at"]), mine.get(r["id"])
                        if edited > store.now() + timedelta(minutes=5):
                            edited = store.now()
                        if old and edited < old["edited_at"]:
                            continue
                        mine[r["id"]] = {"id": r["id"], "kind": r["kind"], "data": r["data"], "deleted": bool(r.get("deleted")), "edited_at": edited, "synced_at": store.now()}
                return self.send(201)
            self.send(404, {"message": "no such path " + u.path})

        def do_GET(self):
            u, q = urlparse(self.path), parse_qs(urlparse(self.path).query)
            if store.down:
                return self.send(503, {"message": "down"})
            if u.path != "/rest/v1/items":
                return self.send(404, {"message": "no such path"})
            uid = self.who()
            if not uid:
                return self.send(401, {"message": "JWT expired"})
            since = when(q["synced_at"][0][4:]) if "synced_at" in q else None
            kind, like = q.get("kind", [""])[0], q.get("id", [""])[0]

            def fits(r):   # the few filters the app uses: kind=eq.x, kind=neq.x, id=like.prefix*
                if kind.startswith("eq.") and r["kind"] != kind[3:] or kind.startswith("neq.") and r["kind"] == kind[4:]:
                    return False
                if like.startswith("like.") and not (like.endswith("*") and r["id"].startswith(like[5:-1])):
                    return False
                return since is None or r["synced_at"] >= since
            with store.lock:
                rows = sorted((r for r in store.rows.get(uid, {}).values() if fits(r)), key=lambda r: (r["synced_at"], r["id"]))
            off, lim = int(q.get("offset", ["0"])[0]), int(q.get("limit", ["500"])[0])
            self.send(200, [{**r, "edited_at": r["edited_at"].isoformat(), "synced_at": r["synced_at"].isoformat()} for r in rows[off:off + lim]])

    return H


def start(api_port, app_port, app_dir):
    store = Store()
    api = ThreadingHTTPServer(("127.0.0.1", api_port), make(store))

    class Static(SimpleHTTPRequestHandler):
        def __init__(self, *a, **k):
            super().__init__(*a, directory=app_dir, **k)

        def log_message(self, *a):
            pass

    app = ThreadingHTTPServer(("127.0.0.1", app_port), Static)
    for s in (api, app):
        threading.Thread(target=s.serve_forever, daemon=True).start()
    return store, lambda: (api.shutdown(), app.shutdown())
