# Cómo se trabaja en este repo

Vale igual para personas y para agentes (Claude Code u otros).

## Un PR por paso

- Cada cambio es un **paso** con su número (el siguiente después del último de [HISTORIAL.md](HISTORIAL.md) o del CHANGELOG) y va en su propia rama: `paso-NNN-tema`, por ejemplo `paso-165-novedades`.
- Un PR hace una sola cosa. Si aparece otra, va en otro paso.
- `main` siempre funciona: lo que se une a la web se publica solo con GitHub Pages. El agente lo publicaría `publicar-agente.yml`, pero GitHub Actions no funciona en esta cuenta: por ahora se publica a mano (`supabase functions deploy mcp`).

## La versión

La versión vive en `docs/js/version.js`, con la forma `vMAYOR.MENOR.PARCHE`:

| Sube | Cuándo | Ejemplo |
| --- | --- | --- |
| PARCHE | un arreglo o un detalle | v0.1.1 → v0.1.2 |
| MENOR | algo nuevo | v0.1.2 → v0.2.0 |
| MAYOR | cuando la web se abra a más gente | v1.0.0 |

- Cada PR que cambia la web, el agente o la base sube la versión. Los que solo tocan documentos o la configuración del repo no la suben.
- El agente repite el número en `VERSION` de `supabase/functions/mcp/servidor.ts`. `tests/version.test.mjs` revisa que la web, el agente y el CHANGELOG digan lo mismo.
- Cuenta el cambio en [CHANGELOG.md](CHANGELOG.md), en palabras simples, bajo su versión.
- Al unir el PR se pone la etiqueta `vX.Y.Z` en ese merge de `main` y se crea su Release en GitHub con el texto del CHANGELOG.

## La base de datos

- Cada cambio de la base es un SQL nuevo en `supabase/migrations/`, con el número siguiente **sin repetir** (`0043_…`, `0044_…`).
- Se tiene que poder pegar dos veces sin error. Se pega a mano en el SQL Editor de Supabase; el PR dice cuándo (antes o después de unir).
- Toda tabla nueva lleva seguridad por fila y su prueba en `tests/probar_bd.sh`, con dos cuentas.
- Si toca un tipo, el SQL actualiza la plantilla de todas las cuentas.

## Antes de pedir el PR

- `npm test` y, si toca la base, `tests/probar_bd.sh` (cómo correrlos: [README.md](README.md#cómo-probar)). Se corren antes de abrir el PR: GitHub Actions no funciona en esta cuenta, así que `pruebas.yml` queda solo para lanzarlo a mano.
- Si cambia algo que se ve, míralo en el navegador y pon una captura **con datos de ejemplo**: el repo es público.
- Nunca subas claves, sesiones ni datos personales.

## Cómo escribir

En español y simple: qué cambia para quien usa la web, no cómo está hecho por dentro. Los comentarios del código dicen por qué, y llevan el número del paso que los puso.
