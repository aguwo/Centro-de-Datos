# Cómo se diseña la web

La guía del sistema de diseño (paso 218). Vale igual para personas y para agentes. Las variables viven al principio de
[docs/estilos.css](docs/estilos.css) y [tests/estilos.test.mjs](tests/estilos.test.mjs) no deja que vuelvan los números
sueltos: si una prueba falla, usa la variable que corresponde o agrega una aquí y en `:root`.

## La idea

- **Vidrio sobre una foto.** El fondo es una foto (o el color que elijas); todo lo demás son paneles de vidrio
  (`.vidrio`) que la dejan ver. La foto es la protagonista: el resto se mantiene tranquilo.
- **Pocas decisiones, repetidas.** Una escala corta de letra, esquinas que salen de un solo número, cuatro tiempos de
  animación. Lo que se ve consistente es lo que repite las mismas medidas.
- **Ajustes manda.** El color de acento (`--tono`), el modo, el vidrio, las esquinas (`--radio`), la letra y el tamaño
  los elige cada persona. Por eso nada lleva esos valores fijos: todo sale de las variables.
- **Se lee siempre.** Contraste suficiente en claro y oscuro, foco visible con teclado, y nada depende solo del color.

## Letra

Inter (o la que elijas en Ajustes, por `--sans`). Cifras alineadas con `font-variant-numeric: tabular-nums` donde hay números.

| Variable | Tamaño | Para qué |
| --- | --- | --- |
| `--letra-3xs` | 10 px | número dentro de un círculo chico (marcas de hábitos) |
| `--letra-2xs` | 11 px | etiquetas en mayúscula, ejes de gráficos |
| `--letra-xs` | 12 px | detalles, fechas, ayudas |
| `--letra-s` | 13 px | texto secundario (`.meta`, descripciones) |
| `--letra-m` | 14 px | **texto normal**, botones, títulos de ventana |
| `--letra-l` | 16 px | títulos de sección, campos grandes, íconos de texto |
| `--letra-xl` | 18 px | subtítulos destacados |
| `--letra-2xl` | 22 px | títulos de apartado, botones de símbolo (×, +) |
| `--letra-3xl` | 28 px | cifras grandes |
| `--letra-4xl` | 34 px | cifra principal de una tarjeta |
| `--letra-5xl` | 44 px | el monto que escribes al anotar |

Jerarquía con peso (400, 500, 600, 700) y color (`--texto`, `--suave`) antes que con un tamaño nuevo.
Interlineado: 1.5 para texto corrido, 1.2–1.3 para títulos y tarjetas apretadas.

## Espacios

`--espacio-1` 4 · `-2` 8 · `-3` 12 · `-4` 16 · `-5` 20 · `-6` 24 · `-7` 32 · `-8` 48 (px). Todo lo nuevo los usa;
los paddings viejos se pasan de a poco (todavía no los revisa la prueba). Dentro de un bloque, menos espacio que entre bloques.

## Esquinas

Todas salen de `--radio` (Ajustes → Esquinas, 16 px de fábrica), así «Rectas» endereza toda la web y «Redondas» la redondea pareja.

| Variable | Con 16 px | Para qué |
| --- | --- | --- |
| `--radio-2xs` | 3 px | marcas chicas, barras de gráficos |
| `--radio-xs` | 6 px | etiquetas, chips, ítems de menú contextual |
| `--radio-s` | 10 px | **botones y campos** |
| `--radio-m` | 12 px | tarjetas dentro de una ventana, filas destacadas |
| `--radio` | 16 px | **ventanas** y diálogos |
| `--radio-l` | 22 px | paneles grandes que van sueltos |
| `--pildora` | 999 px | pastillas y botones redondeados de punta a punta |

Un círculo es `50%`. Una esquina que envuelve a otra es `calc(var(--radio) + <margen>)`.

## Color

- **Interfaz:** `--texto`, `--suave` (secundario), `--linea` (divisiones), `--borde` (borde del vidrio), `--vidrio`,
  `--vidrio-fuerte`, `--acento` (texto y bordes del color elegido), `--acento-fondo` + `--sobre-acento` (botón principal).
  Estados: `--bien`, `--alerta` / `--alerta-suave`, `--aviso` / `--aviso-suave`. Todas cambian solas en oscuro.
- **Sobre la foto:** `--blanco`, `--negro` y sus transparencias `--blanco-12 … -90`, `--negro-08 … -60`.
- **Tonos de un color:** `color-mix(in srgb, var(--acento) 16%, transparent)` en vez de inventar uno nuevo.
- **No son de la interfaz:** marcas (`--marca-*`), dibujos de muestra (`--muestra-*`), el arcoíris del selector de color,
  el oro del asistente. Tienen nombre para que nadie los use en otra cosa.
- El color de cada tipo llega desde el JavaScript como `--c`.

## Profundidad

| Variable | Para qué |
| --- | --- |
| `--sombra` | ventanas (cambia en oscuro) |
| `--sombra-s` | puntos, chips y botones que flotan sobre la foto |
| `--sombra-m` | tarjetas que se levantan al pasar o arrastrar |
| `--sombra-l` | menús, ventanas emergentes, lo que se arrastra |

Los anillos de foco o selección (`0 0 0 3px …`) y los bordes por dentro (`inset`) no son elevación: van como están.

## Capas

De abajo hacia arriba: `--capa-fondo` · `--capa-flotante` (minimapa, costado) · `--capa-botones` (+ Nuevo, pastillas)
· `--capa-cajon` · `--capa-panel` · `--capa-orilla` · `--capa-dock` · `--capa-menu` · `--capa-aviso` (mensajes)
· `--capa-menu-contextual` · `--capa-arrastre`. Dentro de un componente, `z-index` de 0 a 4.

## Movimiento

| Variable | Tiempo | Para qué |
| --- | --- | --- |
| `--rapido` | .15 s | color y fondo al pasar el mouse |
| `--normal` | .2 s | aparecer y desaparecer cosas chicas |
| `--pausado` | .3 s | abrir y cerrar paneles, mover tarjetas |
| `--lento` | .4 s | lo grande: cajones, el escritorio |

Curvas: `--curva` (salida suave, la de siempre) y `--curva-rebote` (algo que llega con un pequeño rebote: un check, un globo).
Las animaciones largas que se repiten (pulsos, brillos) pueden tener su tiempo. Respeta `prefers-reduced-motion`.

## Cómo agregar algo

1. Busca si ya hay una clase que lo resuelve (`.ventana`, `.vidrio`, `.pildora`, `.meta`, `.vacio`, `button.principal`…).
2. Usa las variables de arriba. Si de verdad falta un valor, agrégalo en `:root` (con su comentario) y en esta guía.
3. Una forma a propósito (una gota, el marco de un teléfono) va a `FORMAS` en `tests/estilos.test.mjs`, con su porqué.
4. Míralo en claro y oscuro, en PC y celular.

## Herramientas (en el servidor)

`/srv/servidor/herramientas/diseno-web/diseno.sh`: `revisar` (consistencia y orden del código, compara con la vez
anterior), `medir` (velocidad y accesibilidad), `navegadores` (Chrome, Firefox y Safari en 5 tamaños), `referencia <url>`
(fotos y medidas de un sitio de referencia), `imagenes` y `comparar` (antes y después, pixel a pixel).
