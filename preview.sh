#!/bin/bash
set -eu
cd "$(dirname "$0")"
mkdir -p -m 700 .localpg
root="$PWD/.localpg"
# PostgreSQL limits socket paths to about 100 bytes. Use a short private directory.
socket="/tmp/socialapp-$(id -u)"
if [ ! -e "$socket" ]; then mkdir -m 700 "$socket"; fi
[ -O "$socket" ] && [ -d "$socket" ] && [ ! -L "$socket" ] || exit 1
chmod 700 "$socket"
if [ ! -f "$root/data/PG_VERSION" ]; then
  initdb -D "$root/data" -E UTF8 --locale=C --auth-host=reject --auth-local=trust
fi
if ! pg_ctl -D "$root/data" status >/dev/null; then
  pg_ctl -D "$root/data" -l "$root/log" -o "-k $socket -p 55363 -h ''" start
fi
export PGHOST="$socket" PGPORT=55363
if ! psql -d postgres -Atc "select 1 from pg_database where datname='socialapp'" | grep -q 1; then
  createdb socialapp
fi
export DATABASE_URL=postgresql:///socialapp
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f api/schema.sql
if [ ! -f mobile/dist/index.html ]; then
 (cd mobile && EXPO_OFFLINE=1 node_modules/.bin/expo export --platform web)
fi
exec .venv/bin/uvicorn preview:app --app-dir api --host "${SOCIAL_HOST:-127.0.0.1}" --port 8000
