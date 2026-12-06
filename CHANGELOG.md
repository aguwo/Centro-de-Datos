# Registro de cambios

Qué cambia en cada versión, en palabras simples. Las versiones van así: `vMAYOR.MENOR.PARCHE`.

- **PARCHE** (v0.1.1): un arreglo o un detalle.
- **MENOR** (v0.2.0): algo nuevo.
- **MAYOR** (v1.0.0): cuando la web se abra a más gente.

Cada PR sube el número en `docs/js/version.js` (y en `VERSION` de `supabase/functions/mcp/servidor.ts`; una prueba revisa que sean iguales) y agrega aquí su versión. Al unirlo se pone la etiqueta git `vX.Y.Z` con su Release en GitHub.

Las versiones v0.0.1 a v0.0.11 se pusieron después (el 6-dic-2026), una por cada etapa grande, en el commit donde terminó; cada una tiene su etiqueta en git. El detalle paso a paso está en [HISTORIAL.md](HISTORIAL.md).

## v0.4.1 · 6 de diciembre de 2026 · Tu plata sin restar dos veces

- Finanzas: la plata que tienes es la suma de los saldos de tus cuentas (sin el ahorro), lo mismo que dice Cuentas. Antes restaba además los gastos sin cuenta, que el saldo ajustado con el banco ya incluía, y podía salir negativa.
- Si hay gastos o ingresos sin cuenta, un aviso dice cuántos son y cuánto suman, y «Ver» lleva al mes del más viejo. En Movimientos salen marcados «sin cuenta»: se les pone una con clic derecho → Editar.

## v0.4.0 · 6 de diciembre de 2026 · Tu plata de verdad y clic derecho en todo

- Finanzas: el número grande es **la plata que tienes** (el saldo de tus cuentas, sin el ahorro). No se reinicia con la semana, el mes o el año: lo que no gastaste un mes sigue ahí el siguiente. De un período pasado, dice con cuánto lo cerraste.
- Debajo, lo que **entró y salió** en el período y si sobró o faltó; y, si tus categorías tienen presupuesto, su barra aparte («Presupuesto: $X de $Y»). Lo que te propone gastar por día nunca pasa de la plata que tienes.
- Si nunca ajustaste el saldo de tus cuentas, te avisa que el número sale solo de lo anotado y cómo hacer que cuadre con el banco («Ajustar»).
- **Clic derecho en todo** (o dejar el dedo apretado): los gastos, ingresos y lo movido al ahorro, las comidas y las pesadas se pueden editar (cuánto, qué fue, categoría, cuenta, día) o borrar, con «Deshacer». Las cuentas, categorías, suscripciones, objetivos, hábitos, alimentos, plantas, post-its, ramos y proyectos también tienen su menú para editarlos.

## v0.3.0 · 6 de diciembre de 2026 · Finanzas para cualquiera

Finanzas para cualquiera, le entre la plata por semana, por mes o por año. **Pega el SQL `0043_finanzas_por_periodo.sql`** en Supabase: sin él todo funciona, pero el formulario de las categorías sigue pidiendo «Presupuesto semanal».

- Gastos se ve también por **año**: «Semana | Mes | Año». En un año, la barra de abajo muestra sus 12 meses (tocar uno lo abre). La tarjeta de Gastos del escritorio habla del período que dejaste.
- Las categorías tienen **«Presupuesto» y «Período»** (Semanal, Mensual o Anual). Se lleva solo al período que miras: uno mensual en un año es × 12; en una semana, la parte de esos 7 días. Las que tenían presupuesto semanal pasan solas.
- «Lo que entró y salió» habla del período elegido, suma lo que **apartaste** y dice qué parte de lo que entró te quedó.
- Una semana sin ingresos de alguien a quien le pagan por mes ya no dice que falta anotar: sugiere mirarlo por mes.
- **Anotar** funciona desde cero: sin cuentas ofrece crear una ahí mismo; sin categorías el gasto queda «por revisar»; se puede elegir **otro día** además de hoy y ayer.
- **Apartar**: montos a la medida de lo que te entra (5, 10 y 20% de un mes) y se elige desde qué cuenta. La cuenta del día a día es la que más usas (ya no depende de su nombre).
- **Objetivo de ahorro**: cuánto apartar por semana y por mes; sin fecha, te pide ponerle una.
- **Suscripciones**: también semanales; las anuales cobran una vez al año (antes salían cada mes). Con «Fecha de cobro» se ven sus días aunque no anotes el cobro. Se editan desde la lista.

## v0.2.0 · 6 de diciembre de 2026 · Finanzas por semana o por mes

- Finanzas: Gastos se ve por semana o por mes («Semana | Mes», se recuerda en cada navegador). El presupuesto del mes es el semanal × días del mes / 7, y «Últimas 8 semanas» pasa a «Últimos 8 meses».
- Finanzas: sin presupuesto, lo que te queda sale de lo que te entró. Antes los ingresos no contaban y decía «te pasaste» por todo lo gastado.

## v0.1.1 · 6 de diciembre de 2026 · Fuera lo que corría en el PC

- Se van los programas que corrían en el PC: el lector del portal de la U (notas y asistencia) y el radar de novedades. También el importador de Notion, que solo sirvió para la mudanza. Lo que ya trajeron se queda.
- Ya no sale el aviso «La asistencia de la U: todavía no llega nada».
- Las notas que trajo el portal de la U se pueden editar como cualquier otra.

## v0.1.0 · 6 de diciembre de 2026 · La versión se ve en la web

La primera versión que la web muestra con número (pasos 161 y 162).

- README nuevo y corto, con una captura y un dibujo de cómo está armado; la historia paso a paso pasa a `HISTORIAL.md`.
- Los SQL repetidos se renombran (0040, 0041 y 0042), sin cambiar lo que hacen.
- El número de versión se ve en Ajustes (al pie de «Tu cuenta», con «Qué cambió») y en el agente.

## v0.0.11 · 5 de diciembre de 2026 · Hábitos con hora, actualizaciones solas y proyectos compartidos

Pasos 148 a 160.

- Los hábitos tienen días (con botones), hora, «hasta» y varios checks al día (ej. 8 vasos de agua), y salen en el calendario.
- Al publicar una versión nueva, todos la ven: la web se pone al día sola al volver a la pestaña.
- Proyectos compartidos con otras cuentas por @usuario, como editor o lector, y tu perfil.
- Conectar dos cosas como una frase («está bloqueada por»), también dentro de un proyecto compartido.
- Los hábitos y todos los tipos se ven igual en todas las cuentas.

## v0.0.10 · 5 de diciembre de 2026 · Martita en la web y varias cuentas

Pasos 139 a 147.

- El buzón de Martita y su chat en la web, con su voz («Escuchar»).
- Varias cuentas: cada una conecta su propia IA por MCP (Ajustes → «Tu IA»); Martita y el Servidor quedan para la cuenta dueña.
- Entrar con Google en vez del enlace por correo, y una bienvenida para crear tu asistente.
- Cada cuenta queda aislada también al escribir.
- Fuera EV@ y BancoEstado, para rehacerlos desde cero.

## v0.0.9 · 3 de diciembre de 2026 · El árbol, el radar y el panel del servidor

Pasos 129 a 138.

- Cada cosa guarda su carpeta (`padre_id`): el árbol deja de adivinarse.
- El radar de Martita busca novedades de tus temas.
- Todos los chats leen la misma guía del agente.
- El apartado Servidor: el servidor de la casa en vivo (CPU, memoria, disco, servicios), sin abrirlo a internet, y su explorador de archivos.
- Subproyectos dentro de su proyecto.

## v0.0.8 · 16 de noviembre de 2026 · Archivos, la ficha y el editor de apartados

Pasos 101 a 128.

- Archivos: todo tu árbol como carpetas, con vistas por carpeta y arrastrar para ordenar.
- La ficha nueva de cualquier cosa, con su grafo de conexiones.
- Editar los apartados: arrastrar piezas, agrandarlas, deshacer y vista celular.
- El buscador con la barra espaciadora, el clic derecho en todas partes y Martita en la barra con sus avisos.
- Hora en las tareas y arrastrar tareas y eventos en el calendario.

## v0.0.7 · 14 de noviembre de 2026 · Movimiento, Hoy y la revisión de la noche

Pasos 91 a 100.

- El escritorio infinito y la barra se mueven con un resorte suave.
- La dona de gastos.
- Hoy es una sola lista con todo lo de hoy: tareas, hábitos, eventos y clases.
- La revisión de la noche, paso a paso.
- El escritorio muestra lo de ahora; cada apartado guarda todo.

## v0.0.6 · 10 de noviembre de 2026 · Finanzas

Pasos 83 a 90.

- El apartado Finanzas: gastos de la semana contra el presupuesto, ahorro y suscripciones.

## v0.0.5 · 7 de noviembre de 2026 · Salud

Pasos 63 a 82.

- El apartado Salud: peso, hábitos, ejercicio con rutinas y kilos, y dieta con calorías y macros.
- Buscar alimentos en Open Food Facts.
- Salud en el escritorio infinito, con lo clave de cada bloque.

## v0.0.4 · 6 de noviembre de 2026 · Proyectos y Esta semana

Pasos 57 a 62.

- La galería de proyectos, con portadas, avance, ritmo y plazo.
- Esta semana: tus 7 días de un vistazo.

## v0.0.3 · 5 de noviembre de 2026 · Universidad, Ajustes y la barra lateral

Pasos 37 a 56.

- Objetivos con sus números y el semestre que avanza por ramos aprobados.
- El apartado Universidad: notas, ponderaciones, «¿cuánto necesito?» y asistencia.
- Ajustes con la apariencia de la web, y la barra lateral personalizable.

## v0.0.2 · 2 de noviembre de 2026 · El escritorio

Pasos 26 a 38.

- La carcasa: el escritorio infinito, la barra lateral y el dock.
- Hoy, el calendario en un cajón y los post-its del Inbox.
- Productividad y la página Proyectos.
- Las ventanas como piezas, y cada apartado guarda cómo lo ordenaste.

## v0.0.1 · 1 de noviembre de 2026 · La base y el agente

Pasos 1 a 25.

- La base en forma de grafo: tipos, nodos, conexiones y registros, con seguridad por usuario.
- El agente MCP para que Claude use tus datos, con su pantalla de permiso.
- La primera web: el mapa del grafo, crear y editar.
- El importador de Notion.
