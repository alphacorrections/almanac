#!/usr/bin/env bash
# Runs the server functions for real (in Deno) against a throwaway Postgres, with stand-ins for sign-in,
# Claude and the phones' push service. Nothing here touches the live project.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../.." && pwd)"; BIN="$(ls -d /usr/lib/postgresql/*/bin | tail -1)"; WORK="$(mktemp -d)"; chmod 755 "$WORK"
cp "$ROOT"/tests/db/supabase-shim.sql "$ROOT"/supabase/migrations/*.sql "$WORK/"; chown -R postgres "$WORK"
run() { su postgres -s /bin/bash -c "$1"; }
run "$BIN/initdb -D $WORK/pg -A trust -U postgres >/dev/null"
run "$BIN/pg_ctl -D $WORK/pg -o '-p 54332 -c listen_addresses=127.0.0.1 -k $WORK' -w -l $WORK/log start >/dev/null"
trap 'run "$BIN/pg_ctl -D $WORK/pg -m immediate stop >/dev/null" || true; rm -rf "$WORK"' EXIT
P="$BIN/psql -X -h $WORK -p 54332 -U postgres -v ON_ERROR_STOP=1 -q"
run "$P -f $WORK/supabase-shim.sql"
sed -i -E '/^create extension if not exists (pg_cron|pg_net)/d' "$WORK"/2*.sql
for m in "$WORK"/2*.sql; do run "$P -o /dev/null -f $m"; done
cd "$ROOT" && PSQL="$BIN/psql" node --test "$HERE"/*.test.mjs
