#!/bin/bash
# Paso 306 (D2): los bloques programados de punta a punta y sin tocar la base de verdad. Postgres y PostgREST temporales con
# las migraciones del repo, el servidor MCP de verdad (una IA crea el bloque) y la web en Chromium, en PC y celular.
#   tests/bloques/correr.sh [carpeta para las fotos] [web|gastos|ahorro|salud|semana|hoyfinanzas|hoysalud|tiempo|arrastre|tareashoy|tudia|planhoy|paginahoy|productividad|carga|paginas|carpeta|barra|subpaginas|selector|libre|destello|bocetos-pc|bocetos-iphone|bocetos-resto|medir]     sin lo segundo, todas a la vez (cada una con su base)
# PLAYWRIGHT_MODULOS: una carpeta node_modules con playwright de la misma versión que la imagen. Necesita internet (npm y la CDN).
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$RAIZ"
MODULOS="${PLAYWRIGHT_MODULOS:-/srv/servidor/herramientas/capturas-web/node_modules}"
FOTOS="${1:-$(mktemp -d)}"
if [ $# -lt 2 ]; then
  mal=0; ps=(); for q in web gastos ahorro salud semana hoyfinanzas hoysalud tiempo arrastre tareashoy tudia planhoy paginahoy productividad carga paginas carpeta barra subpaginas selector libre destello bocetos-pc bocetos-iphone bocetos-resto; do mkdir -p "$FOTOS/$q"; bash "$0" "$FOTOS/$q" $q >"$FOTOS/$q.txt" 2>&1 & ps+=($!); done
  for p in "${ps[@]}"; do wait "$p" || mal=1; done; for q in web gastos ahorro salud semana hoyfinanzas hoysalud tiempo arrastre tareashoy tudia planhoy paginahoy productividad carga paginas carpeta barra subpaginas selector libre destello bocetos-pc bocetos-iphone bocetos-resto; do echo "== $q"; cat "$FOTOS/$q.txt"; done; exit $mal
fi
CUAL="${2%%-*}"; PARTE="${2#*-}"; N="bloques-$$"; CLAVE="solo-para-esta-prueba-de-un-rato-0123456789"
trap 'docker rm -f "$N-pg" "$N-rest" >/dev/null 2>&1 || true; docker network rm "$N" >/dev/null 2>&1 || true' EXIT
docker network create "$N" >/dev/null
docker run -d --name "$N-pg" --network "$N" -e POSTGRES_HOST_AUTH_METHOD=trust postgres:18-alpine >/dev/null
P() { docker exec -i "$N-pg" psql -q -v ON_ERROR_STOP=1 -h 127.0.0.1 -U postgres "$@"; }
for _ in $(seq 60); do P -c 'select 1' >/dev/null 2>&1 && break; sleep 0.5; done
for f in tests/stub_supabase.sql $(ls supabase/migrations/*.sql | grep -v 0019_eva) tests/bloques/datos.sql; do P < "$f" >/dev/null 2>"$FOTOS/sql.txt" || { cat "$FOTOS/sql.txt"; exit 1; }; done
docker run -d --name "$N-rest" --network "$N" -e PGRST_DB_URI="postgres://entrada@$N-pg/postgres" -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET="$CLAVE" postgrest/postgrest:v13.0.4 >/dev/null
docker run --rm --init --ipc=host --network "$N" -u "$(id -u):$(id -g)" -e HOME=/tmp -e BASE="http://$N-rest:3000" -e CLAVE="$CLAVE" -e PARTE="$PARTE" -v "$RAIZ:/repo:ro" -v "$MODULOS:/pw:ro" -v "$FOTOS:/fotos" -w /tmp \
  mcr.microsoft.com/playwright:v1.65.2-noble bash -c 'mkdir w && cd w && npm init -y >/dev/null && npm pkg set type=module && npm i --silent --no-audit --no-fund @supabase/supabase-js@2.118.0 >/dev/null && cp -r /pw/* node_modules/ && cp -r /repo/supabase/functions/mcp . && cp /repo/tests/bloques/*.{mjs,js} . && node '"$CUAL"'.mjs'
