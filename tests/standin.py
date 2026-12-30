"""A stand-in for Supabase, for the browser tests: sign-in by code, and the items table with the same rules
as the real one (rows belong to one person, the newest edit wins, kinds and sizes are checked)."""
import json, re, threading, uuid
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

CODE = "123456"


class Store:
    def __init__(self):
        self.rows, self.lock, self.last, self.mail, self.down = {}, threading.Lock(), datetime.now(timezone.utc), [], False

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
            return {"access_token": f"at:{uid}:{uuid.uuid4()}", "refresh_token": f"rt:{email}", "expires_in": 3600, "user": {"id": uid, "email": email}}

        def do_POST(self):
            u, q, b = urlparse(self.path), parse_qs(urlparse(self.path).query), self.body()
            if store.down:
                return self.send(503, {"message": "down"})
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
            if u.path == "/rest/v1/items":
                uid = self.who()
                if not uid:
                    return self.send(401, {"message": "JWT expired"})
                if q.get("on_conflict") != ["user_id,id"]:
                    return self.send(400, {"message": "bad on_conflict"})
                with store.lock:
                    mine = store.rows.setdefault(uid, {})
                    for r in b:
                        if set(r) - {"id", "kind", "data", "deleted", "edited_at"} or not re.fullmatch(r"[a-z]{1,24}", r["kind"]) or not 1 <= len(r["id"]) <= 80 or len(json.dumps(r["data"])) >= 200000:
                            return self.send(400, {"message": f"new row for relation \"items\" violates check constraint ({r['id']}, {r['kind']})"})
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
            since = when(q["synced_at"][0][4:])
            with store.lock:
                rows = sorted((r for r in store.rows.get(uid, {}).values() if r["synced_at"] >= since), key=lambda r: (r["synced_at"], r["id"]))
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
