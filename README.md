# Centro de datos

[![Pruebas](https://github.com/aguwo/Centro-de-Datos/actions/workflows/pruebas.yml/badge.svg?branch=main)](https://github.com/aguwo/Centro-de-Datos/actions/workflows/pruebas.yml)

Tu vida ordenada en un solo lugar (tareas, proyectos, ramos, salud, plata), guardada como un grafo y con una IA que la usa para ayudarte.

**Web:** https://aguwo.github.io/Centro-de-Datos/ · **Versión:** v0.12.6 ([qué cambió](CHANGELOG.md)) · **Cómo se hizo:** [HISTORIAL.md](HISTORIAL.md), 210 pasos

![El escritorio de la web, con datos de ejemplo](.github/captura.png)

## Qué hace

- **Escritorio infinito:** Hoy, Esta semana y lo clave de cada apartado en un lienzo que se recorre con el mouse o deslizando.
- **Hoy y calendario:** una sola lista con tareas, hábitos, eventos y clases; calendario de día, semana y mes con eventos que se repiten; revisión de la noche.
- **Proyectos:** galería con avance y plazo, tablero de tareas, subproyectos y proyectos compartidos con otras cuentas (editor o lector).
- **Universidad:** ramos con notas, ponderaciones, «¿cuánto necesito?» y asistencia.
- **Salud:** dieta con macros, ejercicio, peso y hábitos (también de varios checks al día).
- **Finanzas:** gastos de la semana contra el presupuesto, cuentas y suscripciones.
- **Archivos y mapa:** todo tu árbol como carpetas, vistas por carpeta y el grafo de lo conectado.
- **Tu IA:** cada cuenta conecta su propia IA (Claude, ChatGPT u otra) por MCP y le pide cosas en palabras: «anota que gasté 5.000 en almuerzo».
- **Martita y el servidor** (solo la cuenta dueña): chat con voz con Martita y el panel en vivo del servidor de la casa.

## Cómo está armado

```mermaid
flowchart LR
  web["Web<br/>(docs/, GitHub Pages)"] -->|sesión con Google| sb[("Supabase<br/>Postgres + seguridad por fila<br/>+ tiempo real")]
  ia["Tu IA<br/>(Claude, ChatGPT…)"] -->|MCP con OAuth| mcp["Agente MCP<br/>(supabase/functions/mcp)"]
  mcp --> sb
  srv["Servidor de la casa<br/>(estado-servidor/)"] -->|mide cada 5 s| sb
  sb <-->|buzón martita_mensajes| martita["Martita<br/>(en el servidor, repo aparte)"]
```

- **La web** es HTML, CSS y JavaScript sin compilar: lo que está en `docs/` es lo que se publica.
- **Supabase** guarda todo: tipos, nodos, conexiones y registros. Cada cuenta ve y toca solo lo suyo; eso lo decide la base, no la web.
- **El agente MCP** es la puerta para las IA. Corre en Supabase. `publicar-agente.yml` publica las funciones al unir a `main` un cambio en `supabase/functions/` o `tests/`, si pasa `npm test`; como cada paso sube la versión del agente (`armar-version.yml`, al unir), en la práctica es en cada PR. El SQL no se aplica solo: si un cambio lo necesita, aplícalo apenas unas el PR.
- **El servidor de la casa** no se abre a internet: deja sus datos en Supabase y la web los lee desde ahí.

## Carpetas

```
docs/                 la web (GitHub Pages): index.html, estilos.css, js/ y la página de permiso de MCP (oauth/)
supabase/migrations/  la estructura de la base, un SQL por cambio, numerados (se pegan a mano en el SQL Editor)
supabase/functions/   funciones de Supabase: mcp (el agente) y alimentos (busca en Open Food Facts)
tests/                pruebas del agente, de la web y de la base
DESIGN.md             cómo se diseña la web: las variables de letra, esquinas, color, sombras, capas y movimiento
estado-servidor/      corre en el servidor: mide cada 5 s y lo sube (panel «Servidor»); sube las conversaciones de Claude Code sin claves apenas se escriben (conversaciones.mjs); pasa a las sesiones lo que escribes en la web (ordenes.mjs, SQL 0054) y escucha los avisos de la base en vez de preguntar (tiempo-real.mjs, SQL 0059); baja los archivos que subes y sube los que dejan (adjuntos.mjs, SQL 0055)
.github/              pruebas en cada PR, publicar el agente al unir a main, plantillas de PR e issues
```

<details>
<summary>Qué hace cada archivo de la web (<code>docs/js/</code>)</summary>

```
main.js          punto de partida: la sesión y qué se dibuja al llegar los datos
base.js          conexión a Supabase, atajos, los datos cargados y el tiempo real
datos-vivos.js   traer y redibujar solo lo que cambió: juntar filas y qué ventana usa qué (una ventana que no está ahí se redibuja siempre)
carcasa.js       la barra (páginas y apartados en una sola lista) y el cambio de apartado
mover-paginas.js arrastrar en la barra: ordenarla, traer una página de la galería y dejar una carpeta de Archivos
apartados.js     la lista de apartados: agregar uno = sumarlo ahí y poner su <section>
escritorio.js    el lienzo movible con los apartados que tienen lugar, y su minimapa
widgets.js       las ventanas como piezas y cómo se arma un apartado con sus columnas
bloques.js       los bloques de un apartado: se ve uno a la vez, con un selector de tarjetas
editar.js        editar un apartado: mover, quitar y agregar piezas; se guarda en tu cuenta
secciones.js     las vistas por carpeta, armadas por secciones
caja.js          la caja aislada donde corre un bloque programado de otra persona o un boceto (con caja-marco.js y caja-reglas.js)
directo.js       los bloques propios y los de la web, en la misma página: mismo dibujante y mismo `centro`, en un shadow DOM
archivos-bloque.js  qué imágenes y letras acepta un bloque programado (el MCP usa una copia idéntica)
manifiesto.js    qué puede pedir un bloque programado (el MCP usa una copia idéntica)
programados.js   el marco de un bloque programado: abrirlo, cerrarlo y preguntar permisos
franja.js        los bloques programados de una página fija, al final (paginas-fijas.js: cuáles, igual en el MCP)
crear-bloque.js  «Crear bloque», con clic derecho en la página: el cuadro para pedirlo y abrir tu IA (pedido-bloque.js arma el texto y los enlaces)
galeria-bloques.js  la galería de bloques listos (lista en galeria-datos.js, código en docs/bloques/galeria/): vista previa de solo lectura y copia propia
galeria-paginas.js  «Agregar página»: arrastrar, elegir bloques o partir en blanco (lista en galeria-paginas-datos.js): carpeta nueva con copias de esos bloques, en la barra
bloques-datos.js, bloques-servicios.js, bloques-panel.js   sus permisos y versiones, lo que la web hace por él y sus ventanas
formas.js        cómo se ve cada categoría (la «apariencia» de su tipo)
ficha.js         la ficha de cualquier cosa: la ventana grande con sus datos y conexiones
panel.js         el formulario para crear o editar, y las propiedades de los tipos
nuevo.js         el botón «+ Nuevo»: qué se crea según el apartado
conectar.js      conectar dos cosas como una frase («está bloqueada por»)
compartir.js     compartir un proyecto con otras cuentas por su @usuario
acciones.js      lo que la web le cambia a tus datos (completar, posponer, archivar, agendar…)
menu.js          el menú del clic derecho (o del dedo apretado)
clic-derecho.js  qué ofrece ese menú sobre cada cosa
buscador.js      el buscador que se abre con la barra espaciadora
hoy.js           el apartado Hoy: todo lo de hoy, el tiempo y tu día
semana.js        Esta semana: tus 7 días de un vistazo
agenda.js        la agenda por horas (un día o varios); la usan Hoy y el calendario
calendario.js    el cajón del calendario (día, semana, mes) y su editor de eventos
revision.js      la revisión de la noche, paso a paso (agregar un paso = un objeto en PASOS)
tareas.js        la lista de tareas (✓, ☆, Hoy/Mañana/Archivar) que comparten Hoy y Proyectos
productividad.js tus proyectos y sus tareas
proyectos.js     la galería de Proyectos, la cabecera, el tablero y lo de adentro
objetivos.js     cómo se mide cada objetivo (cuánto llevas, si vas atrasado)
universidad.js   el apartado Universidad: ramos, la página de un ramo y lo que viene
notas.js         las cuentas de un ramo: nota, cuánto necesitas, asistencia
salud.js         el apartado Salud: peso, comidas, ejercicio, hábitos y despensa
finanzas.js      el apartado Finanzas: gastos de la semana, categorías, cuentas y suscripciones
dona.js          la dona de gastos (un total repartido en partes)
plantas.js       las plantas con sed
archivos.js      Archivos: todo tu árbol como carpetas
mapa.js          el mapa de cajas, la leyenda y los filtros
mapa-datos.js    qué cosas y conexiones entran al mapa
postits.js       lo del Inbox como post-its alrededor del escritorio
servidor.js      el apartado Servidor: medidores, gráficos y servicios en vivo
martita.js       Martita en la barra: sus avisos y el chat
texto.js         el Markdown corto y seguro de los mensajes de Martita
asistente.js     tu asistente: su nombre y su logo
bienvenida.js    lo primero que ve una cuenta nueva
ajustes.js       el apartado Ajustes: apariencia, tu cuenta y tu IA (el conector MCP)
apariencia.js    cómo se ve la web (modo, color, fondo, vidrio, letra)
frescura.js      los avisos de datos viejos de cada fuente automática
clima.js         el tiempo de Open-Meteo y el consejo del día
fechas.js        ayudas de fechas (hoy, sumar días, entender «mañana 10:00»)
dibujos.js       íconos, portadas ilustradas y el resorte de las animaciones
movimiento.js    lo que se mueve solo en cualquier parte de la web
version.js       el número de versión de la web (se ve en Ajustes)
```

`docs/sw.js` hace que la versión nueva llegue sola al publicar.
</details>

## Cómo probar

```
npm test                                                   # agente MCP, web y panel del servidor, con datos falsos
DB=postgres:///mi_base_de_prueba bash tests/probar_bd.sh   # la base: cada cuenta ve y toca solo lo suyo
npm run test:caja   # los bloques programados no se escapan de su caja y lo visual funciona (tres navegadores, con Docker)
bash tests/caja/correr.sh medir # cuánto cuesta cada tope de la caja, en milisegundos (no es una prueba)
bash tests/caja/correr.sh directo # los bloques directos: nada suyo sale a la web y el que la congela no se abre solo
bash tests/bloques/correr.sh <carpeta> medir # memoria y velocidad, directo contra caja (no es una prueba)
npm run test:bloques # de punta a punta: una IA crea un bloque por MCP y la web lo muestra (Docker, base temporal)
```

- **En la sesión** se corren solo las pruebas relacionadas, por ejemplo `node --test tests/version.test.mjs`; GitHub corre `npm test` y la de la base en cada PR (no `test:caja` ni `test:bloques`). Reglas: [CONTRIBUTING.md](CONTRIBUTING.md#pruebas-y-entrega).
- **`npm test`** necesita Node 22.18 o más nuevo, que entienda TypeScript. En el servidor se corre con la imagen oficial: `docker run --rm -v "$PWD":/app:ro -w /app node:22.22-alpine npm test`.
- **La prueba de la base** arma en un Postgres vacío algo que imita a Supabase, pega todos los SQL en orden y prueba la seguridad con varias cuentas. Sirve un Postgres de Docker: `docker run -d --rm --name cdtest -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_DB=cdtest -p 127.0.0.1:54329:5432 postgres:18.7-alpine` y `DB=postgres://postgres@127.0.0.1:54329/cdtest`.
- **La web** no se compila: se sirve `docs/` con cualquier servidor de archivos. Usa el Supabase de verdad, así que hay que entrar con Google.

## Enlaces

- [CHANGELOG.md](CHANGELOG.md): qué cambió en cada versión (también en [Releases](https://github.com/aguwo/Centro-de-Datos/releases)).
- [CONTRIBUTING.md](CONTRIBUTING.md): cómo se trabaja (un PR por paso, su nota en `cambios/`, los SQL).
- [SECURITY.md](SECURITY.md): cómo avisar una falla de seguridad.
- [LICENSE](LICENSE): todos los derechos reservados.
- [HISTORIAL.md](HISTORIAL.md): los 210 pasos con los que se construyó, con su versión, su PR y su SQL.
