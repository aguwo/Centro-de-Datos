## Qué cambia

<!-- En palabras simples: qué nota quien usa la web. -->

## Versión

<!-- Cada paso es una versión: el PARCHE sube en todo PR; la MENOR, solo al empezar una etapa. -->

- [ ] (`node scripts/nuevo-paso.mjs` hace esto y lo de abajo) Subí el número en `docs/js/version.js` y en `VERSION` de `supabase/functions/mcp/servidor.ts`
- [ ] Agregué la versión a `CHANGELOG.md` y la fila del paso a `HISTORIAL.md`

## Novedad

<!-- La que ve quien usa la web en «Qué hay de nuevo». Va en docs/novedades.json y se publica sola al unir. -->

- [ ] Agregué la novedad de esta versión a `docs/novedades.json` (destacada o normal)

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
