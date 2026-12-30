## Qué cambia

<!-- Llena las tres líneas de abajo, cada una en una sola línea y en palabras simples: la web las muestra al revisar el PR
     y la tarjeta de «Unir» las lee. La primera es lo principal; la segunda, qué gana quien usa la web; la tercera, qué tocar
     en la web ya publicada y qué se debe ver, separado con «;» (si nada se ve, dilo). Lo demás va más abajo. -->

Qué cambia:
Para qué sirve:
Qué probar:

## Nota

<!-- Una por PR, sin número ni versión: se ponen solos al unir. Ver cambios/LEEME.md. No edites a mano VERSION, CHANGELOG, HISTORIAL ni novedades. -->

- [ ] Trae `cambios/<tema>.json` (`node scripts/armar-version.mjs --nueva "título"`)

## Base de datos

<!-- ¿Trae un SQL nuevo? Su número (sin repetir) y qué hay que hacer en Supabase. Si no, «No». -->

## Cómo lo probé

- [ ] Pruebas relacionadas con el cambio: <!-- cuáles (la batería completa la corre GitHub) -->
- [ ] `npm run test:caja` / `test:bloques` (solo si toca la caja o los bloques: GitHub no las corre)
- [ ] Cambio delicado: `npm test`, `tests/probar_bd.sh` y revisión independiente
- [ ] Cambio visual: miré las pantallas afectadas: <!-- cuáles -->
- [ ] GitHub en verde en el último commit

## Capturas

<!-- Solo si cambia algo que se ve, y de las pantallas afectadas. Con datos de ejemplo: el repo es público. -->
