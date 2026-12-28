## Qué cambia

<!-- En palabras simples: qué nota quien usa la web. -->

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
