# Notas de los PR

Cada PR deja aquí **un** archivo `<tema>.json` (`node scripts/armar-version.mjs --nueva "<título>"` lo crea con el nombre de la rama). Sin número de paso ni versión: se ponen solos al unir, y la nota se borra. Reglas: [CONTRIBUTING.md](../CONTRIBUTING.md#la-versión).

| Campo | Qué es |
| --- | --- |
| `titulo` | corto (hasta 120 letras) |
| `cambios` | lista de frases para el CHANGELOG |
| `novedad` | lo que cambia para quien usa la web, en simple |
| `importancia` | `normal` o `destacada` (sale en una ventana al entrar) |
| `foto` | obligatoria si es destacada: `novedades/<tema>.webp`, dentro de `docs/` |
| `historial`, `archivos` | opcionales: el detalle para HISTORIAL.md |
| `sql` | opcional: `"0059"` |
| `etapa` | solo si abre una etapa (la decide Agustín): `{"nombre": "…", "resumen": "…"}` |
