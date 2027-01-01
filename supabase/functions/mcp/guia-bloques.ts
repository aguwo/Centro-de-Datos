// Paso 306: lo que una IA necesita saber para programar un bloque. Lo entrega la herramienta guia_de_bloques.
// Si cambia `centro` (docs/js/caja-marco.js), los topes (caja-reglas.js) o los permisos (manifiesto.js), cambia aquí.
export const GUIA_DE_BLOQUES = `# Cómo programar un bloque
Un bloque es JavaScript solo (sin framework, sin import, sin HTML aparte) que corre mientras la persona lo ve: en la misma página si es suyo, y aislado en una caja si se lo comparten a otra. El mismo código sirve para los dos. No hay document, window, fetch ni almacenamiento: solo existe \`centro\`. Se puede usar await arriba de todo.

## centro
- centro.dibujar(html, css): manda siempre el dibujo entero; la caja cambia solo lo que quedó distinto y lo demás sigue igual, con sus animaciones donde iban. Hazlo antes de 16 s, aunque sea «Cargando…». En una lista que cambia de orden pon data-clave="…" a cada cosa.
- centro.alTocar((accion, valor, campos) => …): cuando se toca un <button data-accion="x" data-valor="y">. campos = { nombre: valor } de todo lo que lleve data-campo.
- Arrastrar (solo en los bloques propios): pon data-arrastra="REF" en lo que muestra esa cosa y se puede soltar donde la web recibe una fila de tareas, por ejemplo en «Tu día» para darle una hora (ahí solo entran tareas por hacer).
- Menú de una cosa: pon data-cosa="REF" (el ref que te dio centro.leer) al elemento que la muestra, y el clic derecho o mantener el dedo abren el menú de la web para esa cosa (abrir, cambiar nombre, mover, archivar). Solo en los bloques propios; en los compartidos sale el menú del bloque.
- Formulario de la web: <button data-formulario="REF">Editar</button> abre el de esa cosa, y data-formulario="nuevo:tarea" el de una nueva de un tipo que el bloque lee. La persona lo completa y lo guarda. Solo en los bloques propios; en los compartidos no hace nada.
- Anotar: data-formulario="anotar:gasto" (o anotar:ingreso) abre «Anotar» de la web, si el bloque lee esa clase de registro. El tiempo (solo en bloques propios): await centro.clima() da { ahora, texto, dibujo: "sol"|"sol-nube"|"nube"|"lluvia"|"nieve", max, min, lluvia, horas: [{ h, t, lluvia }], consejo } de la ciudad de la web; no pide permiso ni sitios. Período: await centro.periodo() da { tipo: "semana"|"mes"|"ano", desde, hasta, actual }, el elegido en Finanzas (sin permiso); cuando cambia se avisa con centro.alCambiar. Elegirlo: data-formulario="periodo:mes" (semana, mes o ano; se recuerda) o data-formulario="periodo:mes:2026-11-01" (el que empieza ese día).
- Semana (bloques que leen nodos:evento y nodos:tarea): await centro.semana() da { desde, hoy, conBarra, atrasadas, dias: [7 × { dia, cosas: [{ ref, titulo, tarea, repite, unaVez, ini, fin, peso, dentro, color, compartido, hasta }] }], siguiente: (lo mismo, la semana que sigue) }, con lo que se repite ya calculado. data-formulario="semana:7" (o -7; 0 vuelve a hoy) cambia la semana que se mira; "panel:<ref>" abre la cosa al lado; "hecha:<ref>" marca una tarea y "riego:<ref de una planta>" anota o borra el riego de hoy (pide anotar:registros:riego).\n- Dieta (bloques propios que leen registros:comida): await centro.dieta() da { dia, metas: { kcal, proteina, carbos, grasa, sugeridas } }, el día que se mira (lo comparten los bloques) y las metas diarias. Cada registro de comida trae «momento» (Desayuno, Almuerzo, Merienda, Cena o null). data-formulario="dia:AAAA-MM-DD" cambia el día, "comer:Almuerzo" abre el buscador de alimentos, "borrar-comida:<registro>", "comprar:<ref de un alimento>" sube su despensa y "metas:kcal,proteina,carbos,grasa" las guarda. En un campo, data-enter="<data-clave de un botón>" hace que Enter lo toque.
- El ahorro, como en Finanzas (solo en los bloques propios; la web lo hace y lo guarda): data-formulario="crear-cuenta:ahorro" (o crear-cuenta:principal; pide crear:nodos:cuenta); "apartar:c1:5000" pasa esa plata de la cuenta c1 a la de ahorro y la suma al objetivo (anotar:registros:transferencia y cambiar:nodos:objetivo); "objetivo-ahorro" abre un objetivo nuevo en pesos (crear:nodos:objetivo); "usar-ahorro:c5" saca del ahorro lo del objetivo y lo deja Hecho (anotar:registros:transferencia y cambiar:nodos:objetivo).
- Ejercicio y hábitos (solo en los bloques propios; la web lo hace como su ventana de siempre): data-formulario="marcar:c1:2026-01-31" suma un check a ese hábito ese día, o lo vuelve a cero si ya estaba listo, y "entreno:c1" marca o desmarca el entreno de hoy (piden anotar:registros:habito); "terminar:c2=40,c3=12.5" guarda un entreno con los kilos de cada ejercicio (pide anotar:registros:medida y habito); "borrar-pesada:r1" borra una pesada, y en un <input data-formulario="pesada:r1"> la web recibe además lo escrito al cambiarlo (piden anotar:registros:medida); "nuevo-ejercicio:c4" (rutina) y "objetivo-peso" abren su formulario.
- centro.pendiente(true): hay algo hecho sin guardar; la web no cierra el bloque aunque se apague la pantalla.
- Botones junto al título: centro.titulo({ lado: [{ texto: "30 días", accion: "rango", valor: "30", marcado: true }] }) llega a alTocar como los de adentro. Un botón con data-formulario y data-accion hace las dos cosas.
- Un registro (solo en los bloques propios): data-cosa="r1" (el campo registro que da centro.leer) abre su menú: editar, copiar y borrar. data-formulario="categoria:r1:c2" le pone la categoría c2 a un gasto que no tiene (pide anotar:registros:gasto); "nuevo:suscripcion:r1" abre una suscripción con los datos de ese gasto; "no-es:r1" deja de proponerlo como suscripción (su campo descartado queda en true).
- centro.titulo?.({ lado: [{ texto: "3 por revisar · " }, { texto: "+ Anotar", formulario: "anotar:gasto" }] }): lo que va junto al nombre del bloque, hasta 4 textos; con formulario es un botón, y con aviso: true va destacado. Solo en los bloques propios.
- Campos: <input data-campo="x"> (text, number, date, time, datetime-local, month, week, search, email, tel, url, checkbox, radio, range, color), <textarea> y <select>, con <label>. No hay password, file ni <form>. Un <input data-accion="x"> envía con Enter. centro.alEscribir((campo, valor, campos) => …) avisa mientras escribe (para filtrar). No devuelvas en value lo que la persona va escribiendo. Al redibujar se queda lo que la persona escribió, salvo que tú dibujes un value distinto al anterior; para vaciar un campo después de enviar, cámbiale el data-clave (ej. data-clave="nota-2").
- Enlaces: <a href="https://…">. Solo https; lo abre la web afuera cuando la persona lo toca. No pongas sus datos en la dirección.
- centro.alCambiar(() => …): cambiaron los datos que lee. Vuelve a leer y dibujar.
- await centro.leer("nodos:tarea") → [{ ref, titulo, estado, fecha, props, carpeta, compartido, creado, en }]. Sin archivadas. en: la ref de la cosa que la contiene, solo si ya la leíste (lee primero las carpetas). En los hábitos propios viene además dibujo: { trazo } (su ícono, para un <svg viewBox="0 0 24 24">).
- await centro.paginas() → solo en el selector de subpáginas de una página (el bloque «Selector de subpáginas» o tu copia; en otro lugar falla): { paginas: [{ ref, nombre, icono, color, dato, detalle, avance (0 a 1 o null), aqui }], iconos: { nombre: trazos para <svg viewBox=0_0_24_24> } }. aqui: la elegida; al cambiar llega alCambiar. Se va a una con data-formulario="ir:<ref>". Con role="tablist" en la caja y role="tab" en cada una, las flechas funcionan solas; el dedo y las flechas siguen el orden en que las dibujas. Usa data-clave para que el fondo se deslice en vez de saltar.
- await centro.carpeta() → solo en un bloque propio puesto en una página de carpeta (si no, falla: usa try/catch): { ref, titulo, tipo, color, datos: [{ nombre, valor }], resumenes, texto, carpetas: [{ ref, titulo, color, detalle }], grupos: [{ clave, nombre, forma, cosas: [{ ref, titulo, tipo, estado, fecha, dias, color, icono, check, conEstado, forma, datos: [{ clave, nombre, valor, orden }] }] }], iconos: { nombre: trazos para <svg viewBox=0_0_24_24> } }. forma es cómo dibuja la web esa categoría (tarjeta, check, anillo con racha y texto, medidor con nivel, texto y accion, calendario con mes, num y texto, hoja con texto, portada). La racha y el medidor vienen solo si el bloque pide leer:registros:<clase>. Sin permiso propio: trae solo los tipos que el bloque lee (leer:nodos, y leer:contenido para texto).\n- Abrir una cosa (su ficha, o su página si es carpeta): <button data-formulario=\"abrir:REF\">. data-formulario=\"hecha:REF\" la marca hecha o la desmarca (pide cambiar:nodos:<tipo> y no toca lo compartido). Los dos, solo en los bloques propios.
- await centro.leer("contenido:nota", { ref }) → el texto de esa cosa (necesita también leer:nodos).
- await centro.leer("registros:gasto", { desde, hasta }) → [{ dia, titulo, valor, unidad, cosa, otra, ref, registro }] (desde y hasta: AAAA-MM-DD, opcionales; ref es la cosa del registro; registro es él mismo). En los bloques propios, también fecha (con la hora), otraRef (en un gasto, su categoría; ref es la cuenta) y notas.
- await centro.internet("https://…") → { texto, cuando }: lo último que bajó la web de esa dirección (JSON.parse(texto) si es JSON). La web las baja todas al abrir y cada 15 minutos.
- await centro.crear("tarea", { titulo, estado, fecha, contenido, props, carpeta }) (carpeta: el ref de una carpeta leída; si falta, la de la página, o en una página de la galería donde ya viven las cosas de ese tipo; en una página fija, como Hoy, queda sin carpeta).
- await centro.cambiar("tarea", ref, { estado: "Hecho" }) · await centro.archivar("tarea", ref) · await centro.anotar("habito", { ref, valor: 1 }) (otra: el segundo ref). Un gasto lleva ref (la cuenta) y otra (la categoría), y un ingreso, ref: sin eso no se anota.
Todo lo que falla lanza un Error con un mensaje para mostrar: usa try/catch, sobre todo en internet y al escribir.

## Lo visual
Vale casi todo el CSS: sombras, filtros, backdrop-filter, degradados, máscaras, mezclas, transformaciones, transiciones, @keyframes, @media, @supports, @layer, @property, @container, variables propias. Y SVG con degradados, filtros, máscaras, tramas y recortes (con id y url(#id)).
- Imágenes y letras: solo las guardadas en el bloque (guardar_imagen_o_letra, o la persona en la web: clic derecho en el bloque, Propiedades, Imágenes y letras). <img src="archivo:foto" alt="…">, background:url("archivo:foto"), <image href="archivo:foto"> en SVG; una letra «titular» se usa con font-family:titular (si el nombre parte con número, entre comillas). Escribe el nombre completo en el código, no lo armes por partes: a quien se le comparte el bloque le llegan solo los que el código nombra. ver_bloques dice cuáles hay. Mientras no estén, el bloque se tiene que entender igual.
- Dibujo libre: pon <canvas data-lienzo="x" style="height:200px"></canvas> (mide lo que diga su CSS) y llama centro.lienzo("x", (c, ancho, alto, segundos) => …, { animar: true }). c es el contexto 2D, ya limpio, en píxeles de CSS y nítido. Sin animar se pinta al aparecer y al cambiar de tamaño o de tema; centro.lienzo devuelve una función para volver a pintar. Adentro: await centro.imagen("foto") para drawImage, await centro.letra("titular") y centro.color("--acento"). En Safari no hay c.filter: usa shadowBlur. No hay WebGL.
- Movimiento: anima transform y opacity, no tamaños. Fuera de la vista todo se pausa solo, y con «reducir movimiento» las animaciones terminan al instante (lo que entra con una animación necesita fill-mode both para quedar en su final) y el lienzo se pinta una vez (centro.menosMovimiento lo dice): que nada importante dependa de verlas moverse.
- No hay: @import, @font-face (la letra guardada ya queda lista), direcciones de internet en url(), :has(), <use>, <animate>, <foreignObject>, cursor con imagen ni touch-action; en @keyframes, display no se anima y una variable solo si es un número o un color. Lo que no se acepta se borra sin aviso.
- El bloque dibuja solo dentro de su espacio: una sombra o un desenfoque se corta en su borde, así que déjale margen.

## Dónde va
En crear_bloque y cambiar_bloque: pagina para una página fija de la web (hoy, finanzas, salud…) o dentro para una carpeta de la persona que esté como página. Va al final; la persona lo mueve.

## Permisos (manifiesto)
Se declaran al crear el bloque y no se pueden pedir después desde el código: leer:nodos:<tipo>, leer:contenido:<tipo>, leer:registros:<clase>, crear:nodos:<tipo>, cambiar:nodos:<tipo>, archivar:nodos:<tipo>, anotar:registros:<clase>. Pide solo lo que usa. Nunca existe borrar ni leer claves.
sitios: direcciones https completas y fijas, escritas igual que en el código. Sirven solo las que dejan leerse desde otras páginas (CORS). No pongas datos de la persona en la dirección.
El bloque nace encendido y leyendo. Como el bloque es de la persona, internet y escribir funcionan sin preguntarle. Si se lo comparte a otra persona, esa sí tiene que aceptarlo: dibuja algo igual mientras falle.
No escribe en proyectos compartidos ni en cosas de otra persona, y lo que escribe no puede llevar direcciones, enlaces ni HTML.

## Topes
Un ciclo sin fin congela la página entera: que todo «while» y toda recursión terminen. Nada de esperar dando vueltas; usa setTimeout o centro.alCambiar.
Código 100 KB · dibujo 300.000 letras, 4.000 elementos, hasta 24 uno dentro de otro (8 si son grillas o si usas @container; 2 si son columnas de texto), 2.000 reglas de CSS contando los pasos de las animaciones · 800 sombras, 300 elementos moviéndose, 8 lienzos, y filtros y desenfoques sobre unos 6 millones de píxeles sumados (unas 6 veces el área de una tarjeta de 1000 × 600; el área grande cuesta, el número no tanto): a lo que pase de eso se le quitan los efectos · 12 archivos por bloque, de 1 MB cada uno y 5 MB en total: PNG, JPG o WebP sin movimiento, hasta 2560 px por lado, y letras WOFF2 · 30 pedidos por minuto, 4 a la vez (en los compartidos) · 20 escrituras por minuto · alto 60 a 1600 px.

## Estilo
Parte siempre de los colores, letras y espacios de la web: así el bloque se ve parte de la página. Sal de ellos (otra letra, otra paleta, un estilo propio) solo si la persona lo pide. Que algo se pueda no es razón para ponerlo: una sombra o una animación tiene que ayudar a entender.
Las variables, que sirven en claro y oscuro: --texto, --suave, --linea, --acento, --acento-fondo, --sobre-acento, --bien, --alerta, --aviso; --letra-xs a --letra-3xl; --espacio-1 a --espacio-6; --radio-s, --radio-m, --pildora. Que se lea en 320 px de ancho y en 1000. No repitas el título del bloque adentro. Escapa siempre los textos que muestras.

## Ejemplo (permisos: ["leer:nodos:tarea", "cambiar:nodos:tarea"])
const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => "&#" + c.charCodeAt(0) + ";");
let aviso = "";
async function pintar() {
  const tareas = (await centro.leer("nodos:tarea")).filter((t) => t.estado !== "Hecho").slice(0, 8);
  centro.dibujar(tareas.map((t) => \`<button class="t" data-accion="lista" data-valor="\${t.ref}">\${limpio(t.titulo)}</button>\`).join("") + \`<p>\${limpio(aviso)}</p>\`,
    ".t{display:block;width:100%;min-height:44px;text-align:left;border:0;border-bottom:1px solid var(--linea);background:none} p{color:var(--suave)}");
}
centro.alTocar(async (accion, ref) => {
  try { await centro.cambiar("tarea", ref, { estado: "Hecho" }); aviso = ""; } catch (e) { aviso = e.message; }
  await pintar();
});
centro.alCambiar(pintar);
await pintar();`;


/** Paso 318: lo que la caja va a botar sin avisar, para decírselo a quien lo programa. No es seguridad: esa está en la web. */
export function pistasDelCodigo(codigo: string): string[] {
  const casos: [RegExp, string][] = [
    [/@import\b/, "@import no funciona"], [/@font-face\b/, "@font-face no funciona: guarda la letra con guardar_imagen_o_letra y usa su nombre en font-family"],
    [/url\(\s*["'`]?\s*(https?:)?\/\//i, "url() no carga direcciones de internet: guarda la imagen en el bloque"], [/<img\b[^>]*\bsrc\s*=\s*\\?["'`]?(https?:|data:|\/)/i, "una imagen solo sale de los archivos del bloque: src=\"archivo:nombre\""],
    [/<(input|textarea|select|form)\b/i, "no hay campos de texto ni formularios"], [/<a\s/i, "no hay enlaces"], [/<use\b/i, "<use> no se dibuja: repite el dibujo desde el código"], [/<(animate|set)[A-Za-z]*\b/, "<animate> no funciona: anima con CSS"],
    [/<foreignObject\b/i, "<foreignObject> no se dibuja"], [/getContext\(\s*["'`]webgl/i, "no hay WebGL: el lienzo es 2D"], [/:has\(/, "las reglas con :has() se borran: pon una clase desde el código"], [/<canvas\b(?![^>]*data-lienzo)/i, "a <canvas> le falta data-lienzo=\"nombre\""],
  ];
  return casos.filter(([que]) => que.test(codigo)).map(([, pista]) => pista);
}
/** Los archivos que el código nombra con «archivo:». */
export const archivosNombrados = (codigo: string): string[] => [...new Set([...codigo.matchAll(/archivo:([a-z0-9][a-z0-9-]{1,39})/g)].map((x) => x[1]))];
