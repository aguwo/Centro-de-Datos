#!/usr/bin/env bash
# Prueba las migraciones y la seguridad por fila en un Postgres local (sin Supabase).
# Uso: DB=postgres://usuario@localhost/cdtest bash tests/probar_bd.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB="${DB:-postgres:///cdtest}"
# El 0019 (EV@, ya sacado en el 0032) se salta: usa pg_cron, pg_net y Vault de verdad, que un Postgres común no trae.
# El 0033, el 0035, el 0039, el 0041, el 0043, el 0044, el 0045, el 0046, el 0047, el 0049, el 0050, el 0051, el 0052, el 0053, el 0054, el 0055, el 0056, el 0057, el 0058, el 0059, el 0060, el 0061, el 0062 y el 0063 van dos veces: se tienen que poder pegar de nuevo sin error (el 0033 vuelve a quitar los permisos que da la prueba).
for f in tests/stub_supabase.sql $(ls supabase/migrations/*.sql | grep -v 0019_eva) tests/prueba_seguridad.sql \
  supabase/migrations/0035_aislamiento.sql tests/prueba_aislamiento.sql \
  supabase/migrations/0039_proyectos_compartidos.sql tests/prueba_compartidos.sql \
  supabase/migrations/0041_conexiones_compartidas.sql tests/prueba_conexiones_compartidas.sql supabase/migrations/0043_finanzas_por_periodo.sql \
  supabase/migrations/0048_martita_instagram.sql tests/prueba_martita.sql tests/prueba_martita_voz.sql supabase/migrations/0033_dueno_del_servidor.sql tests/prueba_dueno_servidor.sql \
  supabase/migrations/0044_novedades.sql tests/prueba_novedades.sql \
  supabase/migrations/0045_reportes.sql tests/prueba_reportes.sql \
  supabase/migrations/0046_servidor_flujo.sql tests/prueba_servidor_flujo.sql tests/prueba_ramo.sql \
  supabase/migrations/0049_historial.sql tests/prueba_historial.sql \
  supabase/migrations/0050_boveda.sql tests/prueba_boveda.sql supabase/migrations/0050_boveda.sql \
  supabase/migrations/0051_bloques_programados.sql tests/prueba_bloques.sql \
  supabase/migrations/0052_archivos_de_bloques.sql tests/prueba_archivos_de_bloques.sql \
  supabase/migrations/0053_conversaciones.sql tests/prueba_conversaciones.sql supabase/migrations/0053_conversaciones.sql \
  supabase/migrations/0054_escribir_sesiones.sql tests/prueba_escribir.sql supabase/migrations/0054_escribir_sesiones.sql \
  supabase/migrations/0055_adjuntos.sql tests/prueba_adjuntos.sql supabase/migrations/0055_adjuntos.sql \
  supabase/migrations/0056_archivos_fichas.sql tests/prueba_archivos_fichas.sql \
  supabase/migrations/0057_avisos_celular.sql tests/prueba_avisos.sql supabase/migrations/0057_avisos_celular.sql \
  supabase/migrations/0058_mediciones.sql tests/prueba_mediciones.sql supabase/migrations/0058_mediciones.sql \
  tests/prueba_avisos_gestor.sql supabase/migrations/0059_avisos_del_gestor.sql \
  supabase/migrations/0060_galeria.sql tests/prueba_galeria.sql supabase/migrations/0060_galeria.sql \
  supabase/migrations/0061_buscar_por_relevancia.sql tests/prueba_buscar.sql supabase/migrations/0061_buscar_por_relevancia.sql \
  supabase/migrations/0062_resumen_de_notas.sql tests/prueba_resumen.sql supabase/migrations/0062_resumen_de_notas.sql \
  supabase/migrations/0063_nutrientes_de_alimentos.sql tests/prueba_nutrientes.sql; do
  psql -q -v ON_ERROR_STOP=1 "$DB" -f "$f"
done
