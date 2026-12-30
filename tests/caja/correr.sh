#!/bin/bash
# Paso 305 (D1): las pruebas de escape de la caja, en Chromium, Firefox y WebKit de verdad (Docker, sin instalar nada).
#   tests/caja/correr.sh [chromium|firefox|webkit]     sin nada, los tres a la vez
#   tests/caja/correr.sh directo                       los que corren sin caja (docs/js/directo.js)
#   tests/caja/correr.sh medir                         cuánto cuesta cada tope (paso 318)
# PLAYWRIGHT_MODULOS: una carpeta node_modules con playwright de la misma versión que la imagen.
set -uo pipefail
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"
MODULOS="${PLAYWRIGHT_MODULOS:-/srv/servidor/herramientas/capturas-web/node_modules}"
uno() { docker run --rm --init --ipc=host --network none -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$RAIZ:/w/repo:ro" -v "$MODULOS:/w/node_modules:ro" ${FOTOS:+-v "$FOTOS:/fotos"} -w /w \
  mcr.microsoft.com/playwright:v1.65.2-noble node "repo/tests/caja/${2:-escape}.mjs" "$1"; }
[ "${1:-}" = medir ] && { for n in chromium firefox webkit; do uno $n medir; done; exit; }
# Primero que no se escape; después que lo visual funcione (paso 318). FOTOS=carpeta guarda las de la muestra.
los_dos() { local mal=0; uno "$1" || mal=1; uno "$1" visual || mal=1; return $mal; }
[ "${1:-}" = directo ] && { uno chromium directo; exit; }
[ $# -gt 0 ] && { los_dos "$1"; exit; }
P=(); uno chromium directo & P+=($!); for n in chromium firefox webkit; do los_dos $n & P+=($!); done
MAL=0; for p in "${P[@]}"; do wait "$p" || MAL=1; done
exit $MAL
