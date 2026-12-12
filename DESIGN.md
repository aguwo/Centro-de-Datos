# Cómo se diseña la web

La guía del sistema de diseño. Vale igual para personas y para agentes. Las variables viven al principio de
[docs/estilos.css](docs/estilos.css) (esa es la fuente: si esta guía y el CSS no coinciden, manda el CSS y se corrige
la guía) y [tests/estilos.test.mjs](tests/estilos.test.mjs) no deja que vuelvan los números sueltos: si una prueba
falla, usa la variable que corresponde o agrega una aquí y en `:root`.

Lo marcado **(meta)** todavía no está en el CSS: es adonde vamos (ver [Plan para llegar](#plan-para-llegar)). No uses
una variable marcada (meta) hasta que su paso la agregue a `:root`. Desde el paso 236 no queda nada marcado: los seis
pasos del plan están hechos y todo lo de esta guía ya está en el CSS.

## Estilo de siempre: «Lavanda» (paso 274)

Desde el paso 274 el estilo base es **Lavanda** (Decisión 2026-12-12; reemplaza a «Ventana a casa»). Vive en el `:root` de
`estilos.css`: fondo lavanda con luces celeste y rosada (un degradado, sin foto), tarjetas blancas (`--radio-xl`, 28 px),
letra Outfit, acento violeta (`#7a5cf0`), botones en píldora y lo elegido en negro (`--tinta`; en oscuro, violeta). El
resto de esta página describe el sistema que Lavanda hereda (escalas, variables, pruebas); la foto sigue disponible en
Ajustes → Fondo («Paisaje»). Las formas propias están en el bloque «Paso 274» de `estilos.css`. El escritorio infinito
no cambia. Pendiente: Plan de hoy y Tu día (pasos siguientes).

### El marco, la barra de arriba y la de íconos (paso 275)

En el computador (`.con-escritorio`, desde 900 px) y fuera de Libreta, todo vive dentro de un **marco** (`.marco`: radio
`--radio-2xl` = 40 px con `--radio` 24, fondo `--marco-fondo`, borde `--borde`, ancho máximo `--marco-max`, centrado, margen
`--marco-margen`). Dentro, tres piezas, todas armadas por `carcasa.js` con las mismas fuentes que el dock
(`entradasDeLaBarra()`: respetan «Botones» y el orden de Ajustes):

- **Barra de arriba** (`.arriba`, alto `--alto-arriba`): el logo (cuadro negro), las secciones en pestañas en píldora
  (`.bandeja`; la elegida, negro `--tinta`) y las herramientas (buscar, el asistente, avisos y tu foto). Pestañas: Escritorio,
  Proyectos, Universidad, Salud, Finanzas; todo lo demás (Wiki, Mapa, Archivos, Servidor y tus páginas) va en «Más ▾», un menú de
  `menu.js`. Las insignias de pendientes van en la pestaña (la de Escritorio suma las de sus páginas).
- **Barra de íconos** (`.rail`, ancho `--ancho-rail`): las cinco páginas del escritorio y Ajustes; abajo, claro / oscuro. Marca la
  página que miras: la misma que marca el minimapa (evento `mirando` de `escritorio.js`).
- **Píldora flotante** (`#flota`): «Nuevo» y «Revisar el día», negra, abajo al centro.

Medidas: lo que se toca mide `--toque` (44 px, igual con mouse y con dedo); los controles son círculos o píldoras sobre
`--bandeja` (el tinte del modo, translúcido), así el modo oscuro sale solo. El dock lateral se esconde (no se borra): el
teléfono y Libreta lo siguen usando. `--barra` vale lo que mide la barra de íconos para lo que la lea (la cámara, el
cajón del asistente). Con Lavanda, el estilo y el comportamiento de la barra lateral (Ajustes → Barra) no tienen efecto: valen
con Libreta.

**El minimapa** queda abajo a la izquierda del escritorio infinito, a la derecha de la barra de íconos (el escritorio empieza
donde ella termina). Hacen lo mismo con dos formas: la barra de íconos dice dónde estás por nombre; el minimapa lo dice en
el plano y es lo que se recorre con el mouse. Siguen a la misma sección.

## La idea original: «Ventana a casa»

La web es una ventana: detrás está tu foto, adelante un vidrio tranquilo y preciso. La foto pone la emoción; la
interfaz pone el orden. Se ve de alto nivel no por adornos, sino porque cada detalle repite las mismas pocas
decisiones, el texto se lee siempre y nada se mueve ni brilla sin motivo. La calma de Things con la precisión de Linear.

- **La foto manda.** Todo lo demás son paneles de vidrio (`.vidrio`) que la dejan ver. Si algo compite con la foto, sobra.
- **Pocas decisiones, repetidas.** Una escala corta de letra, esquinas que salen de un solo número, cuatro tiempos de
  animación, tres vidrios. Lo que se ve profesional es lo que se repite exacto.
- **Ajustes manda.** El acento (`--tono`), el modo, el vidrio, las esquinas (`--radio`), la letra y el tamaño los elige
  cada persona. Por eso nada lleva esos valores fijos: todo sale de las variables.
- **Se lee siempre.** Contraste suficiente sobre cualquier parte de la foto, en claro y oscuro; foco visible con
  teclado; nada depende solo del color.
- **Lo chico está terminado.** Estados de cada botón, vacíos que dicen qué hacer, números que no bailan, bordes que
  calzan. Eso es lo que separa «funciona» de «se ve hecho por profesionales».

## El otro estilo: «Libreta» (paso 240)

Se elige en Ajustes → Apariencia → Estilo (`data-estilo="libreta"` en `<html>`). Salió de una pasada con la skill unslop:

- **Producto.** Un centro de datos personal: notas, agenda, proyectos, salud y plata de una persona, con su asistente.
- **Carácter.** Ordenado, tranquilo, un poco cálido.
- **Mundo.** Una libreta de papel con tinta: neutros de papel (`#f5f4f1`) y tinta (`#1d1c1a`), y en oscuro, carbón (`#151514`).
- **Momentos.** Los títulos en serif (Newsreader) y los gráficos. El color va ahí y en lo elegido, no en el cromo.
- **Firma.** La línea al margen: el elegido en la barra lleva una línea de acento de 2px a la izquierda, como el margen
  de un cuaderno. Solo ahí.

Reglas propias de Libreta:

- Sin foto y sin vidrio: superficies opacas, `backdrop-filter: none` y una sombra de dos capas muy suave.
- La letra de la interfaz es Instrument Sans; la serif se usa solo en los títulos de página, apartado y bloque, a 400.
- Rótulos en tipo oración (sin mayúsculas ni interletra), títulos y botones principales a 500.
- El acento por defecto es tinta azul (`#2563a8`) y la letra, Instrument Sans. Si la persona eligió otro color o letra, manda lo suyo;
  Inter cuenta como «la de siempre», así que en Libreta se ve Instrument Sans (no se puede pedir Inter en Libreta).
- Todo vive en un solo bloque al final de `estilos.css`. Para sumar algo nuevo, primero se hace para «Ventana a casa»
  y solo si se ve mal en Libreta se agrega su arreglo en ese bloque.

## Cómo se mide «profesional»

Números de `diseno.sh revisar` contra lo que usan las referencias. «Hoy» medido el 7-dic-2026, con los seis pasos del plan unidos (paso 241): todo llega a su meta.

| Qué se cuenta en el CSS | Hoy | Meta | Referencias |
| --- | --- | --- | --- |
| Colores distintos | 20 de interfaz + 34 de datos y adornos, en su escala (paso 233; antes 108 juntos) | ≤ 20 de interfaz | Linear 9 de texto · Geist 4 |
| Tamaños de letra | 11 variables, ninguno suelto (la dona se ajusta con `clamp` entre dos; paso 228) | 11, ninguno suelto | Apple 7 · Geist 7 · Things 6 |
| Pesos de letra | 3 + 700 en la marca (paso 228) | 3 (400, 500, 600) | Apple 2 · Geist 3 |
| Sombras que elevan | 4 en capas + anillo de foco (paso 229; antes 10, o 32 contando anillos, `inset` y líneas, que no elevan) | 4 + anillo de foco | Things 1 · Geist ~4 |
| Desenfoques del vidrio | 2, siguiendo a Ajustes (paso 229; antes 7 distintos) | 2 | Apple 2 · Linear 1 |
| Duraciones de animación | 0 escritas a mano: las 4 variables (paso 232; antes 21) | 4 (+ las que se repiten) | Things 2 · Linear ~4 |
| Cortes de pantalla | 3: 520, 700 y 900 px (paso 232; antes 8) | 3 | — |
| `:hover` fuera de `(hover: hover)` | 0 (paso 230; antes 99) | 0 | Apple · Linear · shadcn |
| Presionado (`:active`) distintos | 1: `scale: var(--presionado)` (paso 230; antes 5) | 1 | Apple 1 · shadcn 1 |
| Opacidades de desactivado | 1: `var(--desactivado)` + 3 con opacidad 1 a propósito (paso 230; antes 4 distintas: .3, .35, .45 y .55) | 1 | shadcn 1 · Geist 1 |
| Altos de botones y campos a mano | 0: `--alto-control` y `--alto-chico`, salvo dock, cajón, minimapa, asa, casillas y «Anotar»; los botones de tamaño fijo (redondos, íconos) anulan el mínimo en una sola lista (paso 230; antes 22) | 2 variables | Apple 2 (32/44) · Linear 2 |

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
| `--letra-3xl` | 28 px | cifras grandes, el título del día |
| `--letra-4xl` | 34 px | cifra principal de una tarjeta |
| `--letra-5xl` | 44 px | el monto que escribes al anotar |

Un tamaño que se ajusta a su caja (la cifra del centro de la dona, en `cqw`) va siempre con `clamp()` entre dos de la
escala: `clamp(var(--letra-l), 12.5cqw, var(--letra-4xl))`.

**La regla de un tamaño por papel.** Jerarquía con peso y color (`--texto`, `--suave`) antes que con un tamaño nuevo.
Ninguna pantalla usa más de 4 tamaños a la vez.

**Pesos.** 400 para leer, 500 para botones y etiquetas, 600 para títulos. 700 solo en el nombre de la marca (Martita en
la barra). `b`, `strong`, `th` y los `h1–h6` ya vienen en 600. Más pesos se ven desordenados aunque nadie sepa por qué (Apple usa 2, Geist 3).

**Interletra.** Inter de fábrica queda suelta en tamaños grandes. Los buenos productos la cierran según el
tamaño (Geist: −0,04 em a 24 px; Apple: −0,02 em en el texto). Valores sacados de la fórmula de Inter
([rsms.me/inter/dynmetrics](https://rsms.me/inter/dynmetrics/)):

| Variable | Valor | Para |
| --- | --- | --- |
| `--interletra-texto` | −0.006em | 13–14 px (texto normal) |
| `--interletra-titulo` | −0.012em | 16–18 px |
| `--interletra-grande` | −0.02em | 22 px y más (títulos, cifras) |
| `--interletra-rotulo` | 0.06em | etiquetas en MAYÚSCULA |

El cuerpo lleva `--interletra-texto` y lo heredan los campos y botones; una regla que pone 16 px o más lleva la suya.
12 px y menos no llevan una propia (solo las etiquetas en MAYÚSCULA, con `--interletra-rotulo`). Los agarres (⋮⋮) usan px negativos a propósito.

**Tamaño óptico.** Inter se carga variable con su eje `opsz`
(`family=Inter:opsz,wght@14..32,400..700` en `docs/index.html`): los títulos toman solos el corte
«Display», más fino y cerrado, sin cargar otra letra. Es el detalle que hace que un título grande se vea de revista y
no de formulario.

**Interlineado.** 1.5 para texto corrido; 1.4 para filas y tarjetas; 1.25 para títulos; 1.1 para cifras grandes.

**Largo de línea.** Un párrafo no pasa de 65 caracteres (`max-width: 65ch`); las referencias están entre 440 y 530 px.
Títulos con `text-wrap: balance`, párrafos con `text-wrap: pretty` (no deja una palabra sola en la última línea).

**Números.** Siempre `tabular-nums` cuando cambian o se comparan (montos, horas, tablas). La unidad (`$`, `kg`, `%`)
va en `--suave` y un tamaño menor que la cifra.

## Color

- **Texto en tres niveles, no más:** `--texto` (lo principal), `--suave` (secundario, `.meta`) y `--tenue` (lo que
  no se lee de corrido: ejes, el borde de una casilla; pide 3:1, no 4.5). Los ejemplos dentro de campos (`::placeholder`)
  van en `--suave`: se leen. Linear usa exactamente tres grises de texto.
- **Interfaz:** `--linea` (divisiones), `--borde` (borde del vidrio), `--luz` (borde de luz), `--vidrio`, `--vidrio-fuerte`, `--acento` (texto
  y bordes del color elegido: en claro, el tono oscurecido al 80 % para que se lea; en oscuro, aclarado y nunca bajo
  oklch l .76), `--acento-fondo` + `--sobre-acento` (botón principal). Estados: `--bien`, `--alerta` /
  `--alerta-suave`, `--aviso` / `--aviso-suave`. Todas cambian solas en oscuro.
- **Sobre la foto:** `--blanco`, `--negro` y sus transparencias `--blanco-12 … -90`, `--negro-08 … -60`. Texto directo
  sobre la foto lleva `.sobre-foto` (blanco con sombra suave).
- **Tonos de un color:** `color-mix(in srgb, var(--acento) 16%, transparent)` en vez de inventar uno nuevo, con
  **5, 8, 16, 30 o 55 %** y nada más: 5 y 8 para el fondo al pasar o elegido, 16 para lo marcado, 30 para bordes
  suaves y 55 para bordes fuertes. Sobre transparent o un vidrio, nunca sobre `--linea`. La interfaz usa así 20
  colores distintos (meta ≤ 20, la mide `diseno.sh revisar`); los tonos del color de cada tipo (`--c`) usan la misma
  escala pero no cuentan.
- **No son de la interfaz:** marcas (`--marca-*`), dibujos de muestra (`--muestra-*`), el arcoíris del selector de color,
  el oro del asistente. Tienen nombre para que nadie los use en otra cosa.
- El color de cada tipo llega desde el JavaScript como `--c`.

**La regla de la voz única.** El acento ocupa poco (menos de una décima parte de la pantalla): el botón principal, lo
seleccionado, el foco, lo de ahora. Si todo es verde, nada destaca.

**La regla del estado con palabra.** `--bien`, `--alerta` y `--aviso` solo dicen un estado, y siempre van con un ícono
o una palabra: el color solo no basta.

**Contraste.** Texto normal ≥ 4.5:1 y texto grande o íconos ≥ 3:1 (WCAG AA), medido sobre la parte **más clara y
la más oscura** de la foto, no sobre un fondo liso. Para decidir entre dos grises sobre vidrio, APCA
([apcacontrast.com](https://apcacontrast.com)): Lc 60 o más para texto normal. `diseno.sh contraste` lo mide en claro y oscuro, sobre `--vidrio` y
`--vidrio-fuerte`, con los ocho tonos de Ajustes; en el paso 233 todo llega (el peor caso: el acento Naranja en
claro, 4.89:1).

## El vidrio

El material de la web. Las referencias que mejor lo hacen (Apple, Raycast) siguen tres reglas: pocos niveles, un borde
de luz arriba y nunca vidrio desenfocado sobre otro vidrio desenfocado.

| Vidrio | Para qué | Cómo |
| --- | --- | --- |
| **Fino** (`.vidrio-fino`, o sumar el selector al grupo de la regla) | pastillas y botones que flotan sobre la foto | `--vidrio-fino`, `blur(var(--desenfoque-s)) saturate(170%)`, `--sombra-s` |
| **Normal** (`.vidrio`) | ventanas, la barra | `--vidrio`, `blur(var(--desenfoque)) saturate(170%)`, `--sombra` |
| **Grueso** (`.vidrio-grueso`; `.menu`, `.menu-contextual` y `.dialogo` con `.vidrio` ya lo son) | menús, diálogos, lo que va encima de otro vidrio | `--vidrio-fuerte`, sin desenfoque propio, `--sombra-l` |

`--desenfoque` lo elige Ajustes (0–48 px, 28 por defecto) y `--desenfoque-s` sale de él (`× 3/7`: 12 px con 28; en 0
apaga los dos). `--vidrio-fuerte` es el tinte del tema con al menos `--opaco-fuerte` (.92 claro, .82 oscuro) y `--vidrio-fino` con al
menos `--opaco-fino` (.6), así que siguen al modo y no bajan de legibles aunque Ajustes deje el vidrio muy transparente. Nada de esto va a mano: lo revisa
`tests/estilos.test.mjs`.

- **Borde de luz.** Además del borde de 1 px, una línea de luz por dentro arriba: `var(--borde-luz)`, que es
  `inset 0 1px 0 var(--luz)` (blanco 50 % en claro, 8 % en oscuro). Va primero en el `box-shadow` de todo vidrio que
  desenfoca. Es lo que hace que el vidrio parezca vidrio y no
  un rectángulo transparente (Raycast, macOS).
- **Nada de vidrio sobre vidrio.** Lo que va dentro de una ventana se separa con `--linea` o un tinte
  (`color-mix`), no con otro `backdrop-filter`: se ve turbio y pone lenta la página.
- **El desenfoque no se anima.** Se anima la opacidad del panel, no su `blur`.
- Solo dos desenfoques, siempre con `saturate(170%)` y su `-webkit-backdrop-filter` igual (Safari). Excepciones a
  propósito: el fondo de los diálogos (`::backdrop`, fino) no lleva borde de luz porque no es una superficie, y la
  cabecera fija de la agenda (fino) es el único desenfoque dentro de una ventana: el texto pasa por debajo al bajar.

## Espacios y diseño

`--espacio-1` 4 · `-2` 8 · `-3` 12 · `-4` 16 · `-5` 20 · `-6` 24 · `-7` 32 · `-8` 48 (px). Todo lo nuevo los usa;
los paddings viejos se pasan de a poco (todavía no los revisa la prueba).

- **Más cerca es más junto.** Dentro de un bloque, menos espacio que entre bloques (8–12 dentro, 20–24 entre ventanas).
- **Relleno de una ventana:** 16 arriba y abajo, 20 a los lados (`--espacio-4` / `--espacio-5`).
- **Lo vacío no ocupa como lo lleno.** Una ventana sin contenido no empuja hacia abajo lo que viene después: se encoge
  a su mensaje de vacío y lo de abajo sube. Una ventana que crece (`crece: true` en `widgets.js`) marca su vacío de toda
  la ventana con `.vacio.entero` y `.columna > .crece:not(:last-child):has(.vacio.entero)` deja de estirarse. Si es la
  última de su columna sigue llenándola: encogida solo deja un hueco y las columnas dejan de terminar parejas.
- **Cortes de pantalla: tres.** **520** (celular), **700** (tablet angosta, el más usado) y **900** (pantalla ancha),
  también en el `matchMedia` del JavaScript. Los `@media` no aceptan variables: usa esos números. Para «más ancho que»
  escribe `(width > 700px)`, no `min-width: 701px`; para «más angosto que la pantalla ancha», `(width < 900px)`, así no se pisa con el `min-width: 900px` del escritorio. Desde el paso 232 (antes eran 8) lo revisa `tests/estilos.test.mjs`.
- **Dedo y mouse.** Con `(pointer: coarse)` todo lo que se toca mide ≥ 44 px de alto; con mouse, ≥ 32 px. Los efectos
  al pasar el mouse van dentro de `@media (hover: hover)` para que en el celular no queden «pegados».

## Esquinas

Todas salen de `--radio` (Ajustes → Esquinas, 16 px de fábrica), así «Rectas» endereza toda la web y «Redondas» la redondea pareja.

| Variable | Con 16 px | Para qué |
| --- | --- | --- |
| `--radio-2xs` | 3 px | marcas chicas, barras de gráficos |
| `--radio-xs` | 6 px | etiquetas, chips, ítems de menú contextual |
| `--radio-s` | 10 px | **botones y campos** |
| `--radio-m` | 12 px | tarjetas dentro de una ventana, menús, filas destacadas |
| `--radio` | 16 px | **ventanas** y diálogos |
| `--radio-l` | 22 px | paneles grandes que van sueltos |
| `--pildora` | 999 px | pastillas y botones redondeados de punta a punta |

**La regla de las esquinas concéntricas.** Una esquina que envuelve a otra es la de adentro más el margen:
`calc(var(--radio-s) + 4px)`. Si no, el borde de adentro y el de afuera no van paralelos y se nota. Un círculo es `50%`.

## Profundidad

| Variable | Para qué |
| --- | --- |
| `--sombra` | ventanas (cambia en oscuro) |
| `--sombra-s` | puntos, chips y botones que flotan sobre la foto |
| `--sombra-m` | tarjetas que se levantan al pasar o arrastrar |
| `--sombra-l` | menús, ventanas emergentes, lo que se arrastra |

**Sombras en capas.** Una sombra de verdad tiene dos partes: una de contacto chica y oscura, y una ambiental
grande y suave (Linear y Raycast las arman así). Por ejemplo, `--sombra-m` es
`0 1px 2px var(--negro-08), 0 6px 16px var(--negro-12)`. Son las únicas cuatro sombras que elevan (paso 229): nada de
brillos de color ni sombras a mano.

**Anillo de foco.** `--anillo` (`0 0 0 3px` del acento al 18 %) es el único anillo de foco; sigue a `--tono`.

**Plano por defecto.** Lo que está quieto dentro de una ventana no lleva sombra; la sombra aparece cuando algo flota
o se levanta (pasar el mouse, arrastrar, un menú).

Los anillos de estado o selección (`0 0 0 Npx …`), los bordes por dentro (`inset`) y las líneas sin desenfoque no son
elevación: van a mano. `tests/estilos.test.mjs` no deja pasar otra sombra con desenfoque.

## Capas

De abajo hacia arriba: `--capa-fondo` · `--capa-flotante` (minimapa, costado) · `--capa-botones` (+ Nuevo, pastillas)
· `--capa-cajon` · `--capa-panel` · `--capa-orilla` · `--capa-dock` · `--capa-menu` · `--capa-aviso` (mensajes)
· `--capa-menu-contextual` · `--capa-arrastre`. Dentro de un componente, `z-index` de 0 a 4.

## Movimiento

| Variable | Tiempo | Para qué |
| --- | --- | --- |
| `--rapido` | .15 s | color y fondo al pasar el mouse, presionar |
| `--normal` | .2 s | aparecer y desaparecer cosas chicas |
| `--pausado` | .3 s | abrir y cerrar paneles, mover tarjetas |
| `--lento` | .4 s | lo grande: cajones, el escritorio |

Lo que se repite (pulsos, luces, giros: solo mientras algo carga, piensa o está vivo) usa uno de cuatro ritmos:

| Variable | Tiempo | Para qué |
| --- | --- | --- |
| `--ciclo-corto` | 1.2 s | cargando, puntos de «escribiendo», titilar |
| `--ciclo` | 2.8 s | luces de Martita, latidos, ondas, respirar |
| `--ciclo-largo` | 6 s | mecerse, pestañear, lo que casi no se nota |
| `--ciclo-giro` | 12 s | giros lentos y continuos |

El parallax del fondo tiene su propio tiempo, `--parallax` (.6 s): va detrás del mouse y no debe sentirse pegado.
Ninguna duración de `transition` o `animation` va a mano (desde el paso 232; antes había 21 distintas). Los retrasos escalonados (`animation-delay: calc(var(--i) * 45ms)`) sí, y también los milisegundos de `element.animate()` en el JavaScript.

Curvas: `--curva` (salida suave, la de siempre) y `--curva-rebote` (algo que llega con un pequeño rebote: un check, un globo).

- **Salir es más rápido que entrar.** Lo que se cierra usa el tiempo de abajo (un panel abre en `--pausado` y cierra en
  `--normal`). Nadie quiere esperar que algo se vaya.
- **Presionar se siente.** Un botón al presionarlo se achica un poco (`scale: var(--presionado)`, .97, en `--rapido`; con movimiento reducido no se achica). Desde el paso 230 es una sola
  regla para todos los botones.
- **Solo `transform` y `opacity`.** No se anima `width`, `height`, `top` ni `blur`: tironean.
- **Con propósito.** Algo se mueve para mostrar de dónde viene o adónde va, no para adornar. Nada pasa de `--lento`,
  salvo el parallax del fondo y lo que se repite (pulsos, brillos), que pueden tener su tiempo.
- Respeta `prefers-reduced-motion`: sin movimiento, solo cambios de opacidad.

## Estados

Todo lo que se puede tocar tiene estos estados, y se ven iguales en toda la web:

| Estado | Cómo se ve |
| --- | --- |
| Reposo | lo de siempre |
| Al pasar el mouse | fondo `--linea` (o un poco más claro si ya tiene fondo); **siempre dentro de `@media (hover: hover)`**, para que no se quede pegado al tocar. Lo que solo aparece al pasar el mouse tiene su versión visible en `(pointer: coarse)` o `(hover: none)` |
| Presionado | `scale: var(--presionado)` (.97), uno solo para todos los botones (la propiedad `scale` se suma a cualquier `transform` que tenga) |
| Foco con teclado | anillo de 2 px en `--acento`, separado 2 px (`:focus-visible`, ya está en todo) |
| Seleccionado | `aria-pressed` / `aria-current`: fondo `--vidrio-fuerte` y peso 600 (como `.segmento`) |
| Desactivado | `opacity: var(--desactivado)` (.45) y `cursor: not-allowed`; el botón suma `pointer-events: none` (sin efecto al pasar ni al apretar), el campo no, para que se lea su aviso (`title`) al pasar; con `disabled` o `aria-disabled="true"`, no solo con estilo. Opacidad 1 a propósito solo en la nota del portal, el título de un momento vacío y la fila de un archivo protegido (que muestra su aviso al pasar) |
| Cargando | `ocupado(boton, trabajo)` de `base.js` le pone `aria-busy="true"` y `disabled`: mantiene su ancho y su texto, late suave (`@keyframes cargando`, quieto con movimiento reducido) y no se puede volver a tocar |
| Error | borde y texto en `--alerta`, con la explicación debajo |

## Componentes

Antes de crear uno, busca si ya existe. Estos son los de la web:

**Botones** (`button`, `a.boton`). Texto 14 px peso 500, esquina `--radio-s`, borde `--borde` y fondo transparente.
- `button.principal`: fondo `--acento-fondo`, texto `--sobre-acento`, peso 600. **Uno por ventana o diálogo**: es la
  acción que se espera.
- `button.redondo`: solo ícono o símbolo, 32 × 32, sin borde. Siempre con `aria-label`.
- `button.peligro`: borrar o salir; texto `--alerta`, sin borde. Pide confirmar si no se puede deshacer.
- `.pildora`: filtros y acciones chicas dentro de una ventana («Agregar +»).
- Alto fijo: `--alto-control`, 32 px con mouse y 44 px con dedo (`@media (pointer: coarse)`); crece con el tamaño de
  Ajustes. Los compactos (`.segmento`, `.pildoras`, `.pildora`, `button.chico`, migas, filas del árbol) usan
  `--alto-chico` (24 / 32 px). Ícono a la izquierda del texto, 16 px, separado 6 px.

**Campos** (`input`, `select`, `textarea`). Heredan la letra. Alto `--alto-control`, como los botones. Meta: esquina `--radio-s`, fondo un tinte
de `--linea`, borde `--borde`; al enfocarlos, el anillo de foco. El texto de ejemplo en `--tenue`. La etiqueta va
arriba y siempre existe (el ejemplo dentro del campo no es una etiqueta). El error va debajo, en `--alerta`, diciendo
cómo arreglarlo.

**Ventana** (`.ventana` sobre `.vidrio`). El bloque básico del escritorio. Esquina `--radio`. Título `h3` de 14 px
peso 600, con su dato a la derecha en `small` (`--suave`, cifras tabulares).

**Segmento** (`.segmento`). Para elegir una de 2 a 5 opciones (semana / mes / año). La elegida, con
`aria-pressed="true"`, sobre `--vidrio-fuerte`. `.segmento.vistas` es la versión que flota sobre la foto.

**Menú** (`.menu`). Vidrio grueso (`--vidrio-fuerte`), esquina `--radio-m`, 6 px de relleno, ítems con esquina
`--radio-s` (en el menú contextual, `--radio-xs`). Lo peligroso va al final, separado por una línea.

**Diálogo** (`dialog.flotante`). Hasta 540 px de ancho. Título de 18 px, cerrar redondo de 32 px arriba a la derecha,
la acción principal abajo a la derecha. Se cierra con Esc y al tocar afuera, salvo que haya algo sin guardar.

**Avisos** (`.aviso-*`). Dentro de una ventana: fondo `--alerta-suave` o `--aviso-suave`, texto del mismo color,
esquina `--radio-m`, ícono de 18 px. Dicen qué pasó y qué hacer.

**Vacío** (`.vacio`). Dice qué falta y cómo empezar, con la acción a mano. Bien: «Nada para hoy. Toca «Agregar» para
planear algo.» Mal: «Sin datos». Si es el vacío de toda la ventana, lleva también `.entero`: así una ventana que
crece se encoge a él (la prueba lo exige en cada una que puede quedar vacía).

**Cargando** (`docs/js/carga.js`). Sin esqueletos ni «Cargando…». Al iniciar, `empezarSaludo()`: la foto de fondo
desenfocada (`html.iniciando`), «Buenas tardes, <nombre>», la fecha y tres puntos; cuando llegan los datos el saludo
sube y se va, la foto se enfoca y el escritorio aparece entero de una vez (`revelar()`: fundido, escala .975 → 1 y
desenfoque 4 px → 0, 35 ms entre ventanas). Dentro de una ventana, `cargando(texto)`: el logo del asistente elegido,
suelto (sin círculo de vidrio), que respira y brilla; quieto con movimiento reducido. Tiempos: aparece recién a los
300 ms (`--pausado` de espera), y si se vio dura al menos 500 ms (`trasLaCarga()`), pero nunca alarga la carga.

**Barra** (`.dock`). La navegación principal. El apartado actual con `aria-current`; cada ícono con su nombre (se ve al
pasar el mouse o en la barra ancha).

**Números y gráficos.** Cifras tabulares, unidad más chica en `--suave`, ejes en `--letra-2xs`. Para un gráfico nuevo,
usa la skill `dataviz` (colores, formas y leyendas).

## Íconos

Un solo estilo de trazo en toda la web, en `currentColor` (toman el color del texto). Tamaños: 16 px dentro del texto
y en botones, 18 px en avisos, 20 px en la barra. Un ícono sin texto lleva `aria-label`, o `aria-hidden="true"` si al
lado ya está la palabra.

## Textos

En español de Chile, simple y de tú. Los botones dicen lo que hacen con un verbo («Guardar», «Agregar gasto»), no
«Aceptar». Los errores dicen qué pasó y cómo seguir, sin culpar. Fechas y horas como se dicen («domingo 6 de
diciembre», «22:00»). La primera letra en mayúscula y el resto en minúscula, también en los títulos.

## Sí y no

**Sí**
- Usa las variables; si falta una, agrégala en `:root` y aquí.
- Mira cada cambio sobre una foto clara y una oscura, en claro y oscuro, en PC y celular.
- Un botón principal por ventana; lo demás, botones normales o píldoras.
- Cifras tabulares en todo lo que cambia o se compara.
- Cierra la interletra en los títulos grandes (`--interletra-grande`).

**No**
- No pongas vidrio desenfocado dentro de otro vidrio desenfocado.
- No inventes un gris, un tamaño, una sombra o un tiempo nuevo para «solo este caso».
- No uses el acento de fondo en más de una cosa por ventana.
- No pongas texto directo sobre la foto sin `.sobre-foto`.
- No animes el tamaño, la posición con `top`/`left` ni el desenfoque.
- No dejes una ventana vacía del alto de una llena.
- No uses degradados, brillos ni sombras de colores para que algo «se vea premium»: aquí el lujo es la calma.

## Antes de dar algo por terminado

1. `npm test` pasa (incluye `tests/estilos.test.mjs`).
2. `diseno.sh revisar`: ningún número sube respecto de la vez anterior.
3. Se ve bien en claro y oscuro, en PC y celular (`diseno.sh navegadores` si es visual).
4. Se puede usar entero con teclado y el foco siempre se ve.
5. Tiene sus estados: al pasar, presionado, desactivado, cargando, vacío y error, los que correspondan.
6. El texto se lee sobre la foto más clara y la más oscura.
7. Con `prefers-reduced-motion` no se mueve nada grande.

## Plan para llegar

Un paso (un PR) por línea, en este orden, porque los primeros se notan más con menos riesgo. Cada uno corre
`diseno.sh revisar` antes y después, pone su meta en `tests/estilos.test.mjs` para que no se devuelva y quita su
«(meta)» de esta guía.

1. **Letra:** Inter variable con tamaño óptico, `--interletra-*`, `text-wrap`, `--tenue` y pesos a tres. Hecho en el paso 228,
   menos `--tenue` (queda para el paso de color).
2. **Vidrio y profundidad:** los tres vidrios, el borde de luz, `--desenfoque-s` y las sombras en capas. Hecho en el
   paso 229 (sombras que elevan 10 → 4 + anillo, desenfoques 7 → 2; el 32 y el 8 de antes contaban también anillos y
   valores repetidos con otra forma).
3. **Estados:** presionado, desactivado y cargando parejos; alto de botones y campos; efectos al pasar solo con mouse.
   Hecho en el paso 230 (`:hover` fuera de `(hover: hover)` 99 → 0, `:active` 5 → 1, opacidades de desactivado 4 → 1,
   altos a mano 22 → 2 variables).
4. **Movimiento y cortes:** duraciones a las cuatro variables (21 → 4) y `@media` a 520 / 700 / 900. Hecho en el
   paso 232 (duraciones a mano 21 → 0: cuatro tiempos y cuatro ritmos de lo que se repite; cortes 8 → 3).
5. **Color:** los colores sueltos a variables (≤ 20 de interfaz) y el contraste medido sobre la foto. Hecho en el
   paso 233 (colores distintos 106 → 20 de interfaz + 34 de datos y adornos; `--tenue`; contraste que no llegaba
   19 → 0: acento, `--bien`, `--alerta` y `--aviso` más oscuros en claro y el acento oscuro con claridad mínima).
6. **Vacíos y cargando:** ventanas que se encogen cuando están vacías y esqueletos donde algo tarda. Hecho en el
   paso 236 (ventanas que crecen con su vacío entero 0 → 7 de 10, las otras 3 nunca quedan vacías; «Cargando…» en
   texto 3 → 0: el primer dibujo de las ventanas, el chat de Martita, el flujo y abrir un archivo del servidor). En el
   paso 238 los esqueletos se cambian por el saludo al iniciar y el logo del asistente dentro de las ventanas.

## Cómo agregar algo

1. Busca si ya hay una clase que lo resuelve (`.ventana`, `.vidrio`, `.pildora`, `.meta`, `.vacio`, `button.principal`…).
2. Usa las variables de arriba. Si de verdad falta un valor, agrégalo en `:root` (con su comentario) y en esta guía.
3. Una forma a propósito (una gota, el marco de un teléfono) va a `FORMAS` en `tests/estilos.test.mjs`, con su porqué.
4. Pasa la lista de [Antes de dar algo por terminado](#antes-de-dar-algo-por-terminado).

## De dónde sale

Medidas reales tomadas el 6-dic-2026 con `diseno.sh referencia` (se aprendió de cómo resuelven las cosas; no se copió
marca, textos ni imágenes):

- **Linear:** tres grises de texto y un acento; sombras en capas; animaciones de .1–.16 s.
- **Raycast:** el borde de luz por dentro del vidrio; desenfoque con saturación; pocos niveles de material.
- **Apple (macOS):** 7 tamaños y 2 pesos en toda la página; interletra cerrada; dos desenfoques.
- **Things:** una sola sombra, dos tiempos de animación, tres esquinas: la calma sale de repetir.
- **Vercel Geist:** interletra que se cierra con el tamaño; texto de 14 px con interlineado 1.43; bordes de 1 px muy suaves.

La lista completa de referencias, y para qué mirar cada una, está en el servidor: `herramientas/diseno-web/referencias.md`.

## Herramientas (en el servidor)

`/srv/servidor/herramientas/diseno-web/diseno.sh`: `revisar` (consistencia y orden del código, compara con la vez
anterior), `medir` (velocidad y accesibilidad), `navegadores` (Chrome, Firefox y Safari en 5 tamaños), `referencia <url>`
(fotos y medidas de un sitio de referencia), `imagenes` y `comparar` (antes y después, pixel a pixel). Skills para
aplicar cada parte: `better-typography`, `better-colors`, `better-ui`, `better-motion`, `better-layout`; para
revisar el resultado, `impeccable` o `better-interface`.
