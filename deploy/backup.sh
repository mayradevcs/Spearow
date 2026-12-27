#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

dir="${BACKUP_DIR:-./backups}"
keep="${BACKUP_KEEP:-14}"
umask 077
mkdir -p "$dir"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
out="$dir/spearow-$stamp.db.gz"
photos="$dir/spearow-$stamp.fotos.tar.gz"
trap 'rm -f "$out.tmp" "$photos.tmp"' EXIT

docker compose -f compose.yml build backup >&2
docker compose -f compose.yml run --rm -T backup sh -euc '
  test -f /data/spearow.db
  sqlite3 /data/spearow.db ".backup /tmp/copia.db"
  test "$(sqlite3 /tmp/copia.db "PRAGMA integrity_check;")" = ok
  gzip -c /tmp/copia.db
' > "$out.tmp"
gzip -t "$out.tmp"
mv "$out.tmp" "$out"

docker compose -f compose.yml run --rm -T backup sh -euc '
  mkdir -p /tmp/fotos/avatars
  if [ -d /data/media/avatars ]; then cp -a /data/media/avatars/. /tmp/fotos/avatars/; fi
  tar -C /tmp/fotos -czf - avatars
' > "$photos.tmp"
gzip -t "$photos.tmp"
mv "$photos.tmp" "$photos"

ls -1t "$dir"/spearow-*.db.gz | tail -n +"$((keep + 1))" | xargs -r rm --
ls -1t "$dir"/spearow-*.fotos.tar.gz | tail -n +"$((keep + 1))" | xargs -r rm --

if [[ -n "${BACKUP_REMOTE:-}" ]]; then
  rsync -a "$out" "$photos" "$BACKUP_REMOTE"
fi

echo "$out"
