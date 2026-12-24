# Cómo se trabaja en este repo

Vale igual para personas y para agentes (Claude Code u otros).

## Un PR por paso

- Cada PR que se une a `main` es un **paso**, con el número siguiente al último de [HISTORIAL.md](HISTORIAL.md), y va en su propia rama: `paso-NNN-tema`, por ejemplo `paso-211-novedades`. Si otro PR se une antes, el tuyo toma el número que sigue.
- Para que dos chats no tomen el mismo número: si tienes acceso al centro de datos, reserva tu paso y versión en la nota «Versiones de la web: en qué paso vamos» antes de empezar, y actualízala al abrir y al unir el PR.
- Un PR hace una sola cosa. Si aparece otra, va en otro paso.
- `main` siempre funciona: lo que se une a la web se publica solo con GitHub Pages. El agente lo publica `publicar-agente.yml` al unir un cambio en `supabase/functions/` o `tests/`.

## La versión

**Usa el script, no lo hagas a mano:** `node scripts/nuevo-paso.mjs <paso> "<título>" [--sql 0046] [--destacada] [--texto "…"]` pone la versión y la entrada en `version.js`, `servidor.ts`, CHANGELOG, HISTORIAL y novedades (completa las marcas «TODO(paso):» que deja; `npm test` falla mientras queden). Si otro PR se unió antes: `node scripts/nuevo-paso.mjs --renumerar <paso-nuevo>` **antes de renombrar la rama** (el paso viejo sale del nombre de la rama; o usa `--de <paso-viejo>`). Distingue tu entrada de la de otro PR comparando con `origin/main` (haz `git fetch` antes) y no escribe nada si falta o es dudosa. No sirve para un paso que abre etapa (v0.N.0): ese se cambia a mano.

Cada paso es una versión. Vive en `docs/js/version.js`, con la forma `vMAYOR.MENOR.PARCHE`:

| Sube | Cuándo | Ejemplo |
| --- | --- | --- |
| PARCHE | cada paso (todo PR, también los de documentos o del repo) | v0.12.6 → v0.12.7 |
| MENOR | el primer paso de una etapa nueva (un tema grande); el PARCHE vuelve a 0 | v0.12.7 → v0.13.0 |
| MAYOR | cuando la web se abra a más gente | v1.0.0 |

- La etapa nueva la decide Agustín (o el plan de la web en el centro de datos). Si no, el paso sigue en la etapa de ahora.
- El agente repite el número en `VERSION` de `supabase/functions/mcp/servidor.ts`. `tests/version.test.mjs` revisa que la web, el agente y el CHANGELOG digan lo mismo.
- **Trae su novedad** en [docs/novedades.json](docs/novedades.json), arriba de todo: lo que cambia para quien usa la web, en simple y corto (`version`, `fecha`, `titulo`, `texto`, `importancia`; `foto` opcional, un archivo dentro de `docs/`). `"destacada"` sale en una ventana al entrar y **lleva foto**: una imagen 16:9 de lo nuevo en `docs/novedades/vX-Y-Z.webp`, con datos de ejemplo (en el servidor: `RECORTE='<selector>' FOTO=vX-Y-Z.webp herramientas/capturas-web/mirar.sh pc …`, con la cuenta de prueba); `"normal"`, solo en Ajustes → Novedades. Al unir el PR se publica sola. `tests/novedades.test.mjs` revisa que esté.
- Cuenta el cambio en [CHANGELOG.md](CHANGELOG.md), en palabras simples, con un `### vX.Y.Z · fecha · título` dentro de su etapa (`## v0.N · nombre`), y agrega su fila a [HISTORIAL.md](HISTORIAL.md) con su versión, su PR y su SQL.
- Al unir el PR se pone la etiqueta `vX.Y.Z` en ese merge de `main` y se crea su Release en GitHub con el texto del CHANGELOG (en el servidor: `gh release create`).

## La Wiki

Quien cambie cómo funciona algo actualiza su página de la Wiki en el mismo trabajo (en el centro de datos: Conocimiento Personal → Wiki). La Wiki vive en la cuenta, no en el repo: el apartado de la web (`docs/js/wiki.js`) solo la dibuja.

## La base de datos

- Cada cambio de la base es un SQL nuevo en `supabase/migrations/`, con el número siguiente **sin repetir** (`0043_…`, `0044_…`).
- Se tiene que poder pegar dos veces sin error. Se pega a mano en el SQL Editor de Supabase; el PR dice cuándo (antes o después de unir).
- Toda tabla nueva lleva seguridad por fila y su prueba en `tests/probar_bd.sh`, con dos cuentas.
- Si toca un tipo, el SQL actualiza la plantilla de todas las cuentas.

## Pruebas y entrega

GitHub corre en cada PR `npm test` completo y la prueba de la base (`pruebas.yml`). Por eso, en la sesión se prueba poco y lo justo:

- **Solo las pruebas relacionadas** con lo que se tocó (un archivo: [README.md](README.md#cómo-probar)). La batería completa la corre GitHub en el PR.
- **GitHub no corre** `npm run test:caja` ni `npm run test:bloques`: si tocas la caja o los bloques programados (`docs/js/caja*`, `bloques*`, `boceto*`, `docs/bloques/`, sus herramientas en `mcp`), córrelas en la sesión.
- **Pruebas nuevas**, solo para comportamiento nuevo o fallas corregidas, y las mínimas. Si es un archivo nuevo, va en `npm test` (`package.json`) o no corre.
- **Pantallas** (capturas, navegador, teléfonos simulados): solo si el cambio se ve, y solo las pantallas afectadas. El teléfono de referencia es un Samsung Galaxy S21 (360 px de ancho); no se prueba iPhone, salvo en un arreglo propio de Safari. La captura va con **datos de ejemplo**: el repo es público.
- **Cambios delicados** (seguridad, permisos, claves, datos, base de datos): revisión completa como siempre, con `npm test`, `tests/probar_bd.sh` y una revisión independiente antes del PR.
- **El trabajo termina con GitHub en verde** en el último commit del PR; si falla, se arregla. Recién ahí va en el texto del PR `Pruebas según Claude Code: pasaron (N)`, con el N de `npm test` en GitHub.
- **Nada «de paso»**: lo que no se pidió se menciona, no se hace.

Y siempre: si toca el CSS, usa las variables del sistema de diseño ([DESIGN.md](DESIGN.md); `tests/estilos.test.mjs` lo revisa). Nunca subas claves, sesiones ni datos personales.

## Cómo escribir

En español y simple: qué cambia para quien usa la web, no cómo está hecho por dentro. Los comentarios del código dicen por qué, y llevan el número del paso que los puso.
