# Cómo se trabaja en este repo

Vale igual para personas y para agentes (Claude Code u otros).

## Un PR por paso

- Cada PR que se une a `main` es un **paso** y una versión, y va en su propia rama, `tema-corto` (sin número).
- **El número no se elige ni se reserva**: lo pone GitHub al unir, en el orden en que se unen. Así dos PR sin relación se unen en cualquier orden, sin tocarlos.
- Un PR hace una sola cosa. Si aparece otra, va en otro PR.
- `main` siempre funciona: lo que se une a la web se publica solo con GitHub Pages. El agente lo publica `publicar-agente.yml`.
- El texto del PR **parte en simple**, con tres líneas: `Qué cambia:` (lo principal), `Para qué sirve:` y `Qué probar:` (en la web ya publicada, separado con «;»; si nada se ve, dilo). La web las muestra primero y deja plegado el resto.

## La versión

Cada PR trae **una nota** en `cambios/`, y nada más:

```
node scripts/armar-version.mjs --nueva "Título corto"    # crea cambios/<tu-rama>.json; completa los «TODO(paso):»
```

Los campos están en [cambios/LEEME.md](cambios/LEEME.md). Escríbela en simple: `novedad` es lo que cambia para quien usa la web; `"destacada"` sale en una ventana al entrar y **lleva foto** 16:9 en `docs/novedades/<tema>.webp`, con datos de ejemplo (en el servidor: `RECORTE='<selector>' FOTO=<tema>.webp herramientas/capturas-web/mirar.sh pc …`, con la cuenta de prueba).

**No edites** a mano `VERSION` (`docs/js/version.js`, `supabase/functions/mcp/servidor.ts`) ni agregues versiones a `CHANGELOG.md`, `HISTORIAL.md` o `docs/novedades.json`: GitHub lo revisa en el PR y lo rechaza. Corregir el texto de una versión ya publicada sí se puede.

Al unir el PR (desde GitHub o con la tarjeta de Martita), `armar-version.yml` toma la nota, sube el PARCHE (v0.13.6 → v0.13.7), escribe esos cinco archivos, borra la nota en un commit «Versión vX.Y.Z · …» a `main`, publica la web y el agente, y crea la etiqueta y el Release. Tarda uno o dos minutos: en ese rato la web ya tiene el código nuevo con el número anterior. La MENOR sube solo si la nota trae `etapa` (la decide Agustín); la MAYOR, cuando la web se abra a más gente.

Si la versión no aparece: Actions → **Armar versión** → Run workflow (hace solo lo que falte).

Los comentarios del código dicen por qué; no lleven número de paso (todavía no existe).

## La Wiki

Quien cambie cómo funciona algo actualiza su página de la Wiki en el mismo trabajo (en el centro de datos: Conocimiento Personal → Wiki). La Wiki vive en la cuenta, no en el repo: el apartado de la web (`docs/js/wiki.js`) solo la dibuja.

## La base de datos

- Cada cambio de la base es un SQL nuevo en `supabase/migrations/`, con el número siguiente **sin repetir** (`0043_…`, `0044_…`).
- Se tiene que poder pegar dos veces sin error. Se pega a mano en el SQL Editor de Supabase; el PR dice cuándo (antes o después de unir).
- Toda tabla nueva lleva seguridad por fila y su prueba en `tests/probar_bd.sh`, con dos cuentas.
- Si toca un tipo, el SQL actualiza la plantilla de todas las cuentas.

## Pruebas y entrega

GitHub corre en cada PR `npm test` completo, la nota del PR y la prueba de la base (`pruebas.yml`). Por eso, en la sesión se prueba poco y lo justo:

- **Solo las pruebas relacionadas** con lo que se tocó (un archivo: [README.md](README.md#cómo-probar)). La batería completa la corre GitHub en el PR.
- **GitHub no corre** `npm run test:caja` ni `npm run test:bloques`: si tocas la caja o los bloques programados (`docs/js/caja*`, `bloques*`, `boceto*`, `docs/bloques/`, sus herramientas en `mcp`), córrelas en la sesión.
- **Pruebas nuevas**, solo para comportamiento nuevo o fallas corregidas, y las mínimas. `npm test` corre solo todo `tests/*.test.mjs` y `tests/*.test.ts`.
- **Pantallas** (capturas, navegador, teléfonos simulados): solo si el cambio se ve, y solo las pantallas afectadas. El teléfono de referencia es un Samsung Galaxy S21 (360 px de ancho); no se prueba iPhone, salvo en un arreglo propio de Safari. La captura va con **datos de ejemplo**: el repo es público.
- **Cambios delicados** (seguridad, permisos, claves, datos, base de datos): revisión completa como siempre, con `npm test`, `tests/probar_bd.sh` y una revisión independiente antes del PR.
- **El trabajo termina con GitHub en verde** en el último commit del PR; si falla, se arregla. Recién ahí va en el texto del PR `Pruebas según Claude Code: pasaron (N)`, con el N de `npm test` en GitHub.
- **Nada «de paso»**: lo que no se pidió se menciona, no se hace.

Y siempre: si toca el CSS, usa las variables del sistema de diseño ([DESIGN.md](DESIGN.md); `tests/estilos.test.mjs` lo revisa). Nunca subas claves, sesiones ni datos personales.

## Cómo escribir

En español y simple: qué cambia para quien usa la web, no cómo está hecho por dentro.
