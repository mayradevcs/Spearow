#!/usr/bin/env bash
# deploy/restore.sh ARQUIVO.db.gz --verify   testa a cópia sem tocar no banco
# deploy/restore.sh ARQUIVO.db.gz --apply    substitui o banco de produção
# Se houver o ARQUIVO.fotos.tar.gz ao lado, o --apply devolve as fotos de perfil também.
set -euo pipefail

usage() { echo "uso: $0 ARQUIVO.db.gz --verify|--apply" >&2; exit 2; }
[[ $# -eq 2 && -f "$1" && ( "$2" == --verify || "$2" == --apply ) ]] || usage

file="$(realpath "$1")"
cd "$(dirname "$0")/.."
compose=(docker compose -f compose.yml)
gzip -t "$file"
photos="${file%.db.gz}.fotos.tar.gz"
"${compose[@]}" build backup >&2

"${compose[@]}" run --rm -T backup sh -euc '
  gunzip -c > /tmp/teste.db
  test "$(sqlite3 /tmp/teste.db "PRAGMA integrity_check;")" = ok
  echo "migrations: $(sqlite3 /tmp/teste.db "SELECT COUNT(*) FROM __EFMigrationsHistory;")"
  echo "usuários: $(sqlite3 /tmp/teste.db "SELECT COUNT(*) FROM Users;")"
' < "$file"

[[ "$2" == --apply ]] || exit 0

echo "Guardando o banco atual antes de substituir..."
deploy/backup.sh
"${compose[@]}" stop api
"${compose[@]}" run --rm -T backup sh -euc '
  gunzip -c > /data/spearow.db.novo
  rm -f /data/spearow.db-wal /data/spearow.db-shm
  mv /data/spearow.db.novo /data/spearow.db
' < "$file"
if [[ -f "$photos" ]]; then
  "${compose[@]}" run --rm -T backup sh -euc 'mkdir -p /data/media && tar -C /data/media -xzf -' < "$photos"
fi
"${compose[@]}" up -d api
