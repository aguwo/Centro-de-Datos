# Registro de cambios

Qué cambia en cada versión, en palabras simples. Las versiones van así: `vMAYOR.MENOR.PARCHE`.

- **PARCHE** (v0.1.1): un arreglo o un detalle.
- **MENOR** (v0.2.0): algo nuevo.
- **MAYOR** (v1.0.0): cuando la web se abra a más gente.

Cada PR sube el número en `docs/js/version.js` (y en `VERSION` de `supabase/functions/mcp/servidor.ts`; una prueba revisa que sean iguales) y agrega aquí su versión. Al unirlo se pone la etiqueta git `vX.Y.Z` con su Release en GitHub.

Lo hecho antes de numerar versiones está, paso a paso, en [HISTORIAL.md](HISTORIAL.md).

## v0.2.0 · 6 de diciembre de 2026

- Finanzas: Gastos se ve por semana o por mes («Semana | Mes», se recuerda en cada navegador). El presupuesto del mes es el semanal × días del mes / 7, y «Últimas 8 semanas» pasa a «Últimos 8 meses».
- Finanzas: sin presupuesto, lo que te queda sale de lo que te entró. Antes los ingresos no contaban y decía «te pasaste» por todo lo gastado.

## v0.1.1 · 6 de diciembre de 2026

- Se van los programas que corrían en el PC: el lector del portal de la U (notas y asistencia) y el radar de novedades. También el importador de Notion, que solo sirvió para la mudanza. Lo que ya trajeron se queda.
- Ya no sale el aviso «La asistencia de la U: todavía no llega nada».
- Las notas que trajo el portal de la U se pueden editar como cualquier otra.

## v0.1.0 · 6 de diciembre de 2026

La primera versión con número. Junta todo lo hecho hasta el paso 162:

- Escritorio infinito, Hoy, Esta semana, calendario y revisión de la noche.
- Proyectos con galería, tablero y subproyectos, y proyectos compartidos con otras cuentas.
- Universidad, Salud y Finanzas, cada uno con su apartado.
- Archivos, mapa y vistas por carpeta; conectar cosas como una frase.
- Entrar con Google; cada cuenta conecta su propia IA por MCP.
- Martita (chat y voz) y el panel del servidor, para la cuenta dueña.
- El número de versión se ve en Ajustes (al pie de «Tu cuenta», con «Qué cambió») y en el agente.
