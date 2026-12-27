#!/usr/bin/env bash
# Cópia consistente do SQLite, validada e compactada. Rode antes de cada deploy.
#   BACKUP_DIR (padrão ./backups), BACKUP_KEEP (padrão 14),
#   BACKUP_REMOTE (opcional, destino rsync fora do servidor).
set -euo pipefail
cd "$(dirname "$0")/.."

dir="${BACKUP_DIR:-./backups}"
keep="${BACKUP_KEEP:-14}"
umask 077
mkdir -p "$dir"
out="$dir/spearow-$(date -u +%Y%m%dT%H%M%SZ).db.gz"
trap 'rm -f "$out.tmp"' EXIT

# O `run` construiria a imagem escrevendo no stdout, ou seja, dentro do backup.
docker compose -f compose.yml build backup >&2
docker compose -f compose.yml run --rm -T backup sh -euc '
  test -f /data/spearow.db
  sqlite3 /data/spearow.db ".backup /tmp/copia.db"
  test "$(sqlite3 /tmp/copia.db "PRAGMA integrity_check;")" = ok
  gzip -c /tmp/copia.db
' > "$out.tmp"
gzip -t "$out.tmp"
mv "$out.tmp" "$out"

ls -1t "$dir"/spearow-*.db.gz | tail -n +"$((keep + 1))" | xargs -r rm --

if [[ -n "${BACKUP_REMOTE:-}" ]]; then
  rsync -a "$out" "$BACKUP_REMOTE"
fi

echo "$out"
