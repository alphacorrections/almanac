#!/usr/bin/env bash
# Loads the migrations into a throwaway Postgres and checks that each person's rows stay private.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; BIN="$(ls -d /usr/lib/postgresql/*/bin | tail -1)"; WORK="$(mktemp -d)"; chmod 755 "$WORK"
cp "$HERE"/*.sql "$HERE"/../../supabase/migrations/*.sql "$WORK/"; chown -R postgres "$WORK"
run() { su postgres -s /bin/bash -c "$1"; }
run "$BIN/initdb -D $WORK/pg -A trust -U postgres >/dev/null"
run "$BIN/pg_ctl -D $WORK/pg -o '-p 54331 -c listen_addresses= -k $WORK' -w -l $WORK/log start >/dev/null"
trap 'run "$BIN/pg_ctl -D $WORK/pg -m immediate stop >/dev/null" || true; rm -rf "$WORK"' EXIT
P="$BIN/psql -X -h $WORK -p 54331 -U postgres -v ON_ERROR_STOP=1 -q"
run "$P -f $WORK/supabase-shim.sql"
for m in "$WORK"/2*.sql; do run "$P -f $m"; done
run "$P -o /dev/null -f $WORK/items.test.sql" 2>&1 | sed -E 's/^psql:[^ ]+ NOTICE:  //'
