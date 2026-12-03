#!/usr/bin/env bash
# Deja el panel del servidor corriendo solo, siempre (paso 137). Se corre una vez, en el servidor:
#   1. sudo -u claude node estado-servidor/conectar.mjs     (te pide el correo y el enlace)
#   2. sudo bash estado-servidor/instalar.sh
# Para dejar de hacerlo: sudo systemctl disable --now estado-servidor
set -euo pipefail
RUTA="$(cd "$(dirname "$0")/.." && pwd)"
USUARIO="${USUARIO:-claude}"
CASA="$(getent passwd "$USUARIO" | cut -d: -f6)"
command -v node >/dev/null || { echo "Falta Node.js (22 o más nuevo)."; exit 1; }
[ -f "$CASA/.config/centro-de-datos/sesion" ] || { echo "Primero corre: sudo -u $USUARIO node $RUTA/estado-servidor/conectar.mjs"; exit 1; }
sed -e "s#RUTA#$RUTA#g" -e "s#User=claude#User=$USUARIO#" -e "s#Group=claude#Group=$USUARIO#" \
    -e "s#/home/claude#$CASA#" "$RUTA/estado-servidor/estado-servidor.service" > /etc/systemd/system/estado-servidor.service
systemctl daemon-reload
systemctl enable --now estado-servidor
sleep 6
systemctl --no-pager --lines=5 status estado-servidor || true
echo "Listo: abre «Servidor» en la web. Lo que hace queda en: journalctl -u estado-servidor -f"
