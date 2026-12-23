// Paso 306: lo que una IA necesita saber para programar un bloque. Lo entrega la herramienta guia_de_bloques.
// Si cambia `centro` (docs/js/caja-marco.js), los topes (caja-reglas.js) o los permisos (manifiesto.js), cambia aquí.
export const GUIA_DE_BLOQUES = `# Cómo programar un bloque
Un bloque es JavaScript solo (sin framework, sin import, sin HTML aparte) que corre aislado mientras la persona lo ve. No hay document, window, fetch ni almacenamiento: solo existe \`centro\`. Se puede usar await arriba de todo.

## centro
- centro.dibujar(html, css): dibuja el bloque entero cada vez. Hazlo antes de 16 s, aunque sea «Cargando…».
- centro.alTocar((accion, valor) => …): cuando se toca un <button data-accion="x" data-valor="y">. No hay campos de texto, enlaces, imágenes ni canvas; los gráficos van en SVG o con cajas.
- centro.alCambiar(() => …): cambiaron los datos que lee. Vuelve a leer y dibujar.
- await centro.leer("nodos:tarea") → [{ ref, titulo, estado, fecha, props, carpeta, compartido }]. Sin archivadas.
- await centro.leer("contenido:nota", { ref }) → el texto de esa cosa (necesita también leer:nodos).
- await centro.leer("registros:gasto", { desde, hasta }) → [{ dia, titulo, valor, unidad, cosa, otra, ref }] (desde y hasta: AAAA-MM-DD, opcionales; ref es la cosa del registro).
- await centro.internet("https://…") → { texto, cuando }: lo último que bajó la web de esa dirección (JSON.parse(texto) si es JSON). La web las baja todas al abrir y cada 15 minutos.
- await centro.crear("tarea", { titulo, estado, fecha, contenido, props, carpeta }) (carpeta: el ref de una carpeta leída; si falta, la de la página; en una página fija, como Hoy, queda sin carpeta).
- await centro.cambiar("tarea", ref, { estado: "Hecho" }) · await centro.archivar("tarea", ref) · await centro.anotar("habito", { ref, valor: 1 }) (otra: el segundo ref).
Todo lo que falla lanza un Error con un mensaje para mostrar: usa try/catch, sobre todo en internet y al escribir.

## Dónde va
En crear_bloque y cambiar_bloque: pagina para una página fija de la web (hoy, finanzas, salud…) o dentro para una carpeta de la persona que esté como página. Va al final; la persona lo mueve.

## Permisos (manifiesto)
Se declaran al crear el bloque y no se pueden pedir después desde el código: leer:nodos:<tipo>, leer:contenido:<tipo>, leer:registros:<clase>, crear:nodos:<tipo>, cambiar:nodos:<tipo>, archivar:nodos:<tipo>, anotar:registros:<clase>. Pide solo lo que usa. Nunca existe borrar ni leer claves.
sitios: direcciones https completas y fijas, escritas igual que en el código. Sirven solo las que dejan leerse desde otras páginas (CORS). No pongas datos de la persona en la dirección.
El bloque nace encendido y leyendo. Internet y la primera escritura los acepta la persona en la web: hasta entonces fallan, así que dibuja algo igual.
No escribe en proyectos compartidos ni en cosas de otra persona, y lo que escribe no puede llevar direcciones, enlaces ni HTML.

## Topes
Código 100 KB · dibujo 300.000 letras, 4.000 elementos, hasta 8 uno dentro de otro, 500 reglas de CSS · 30 pedidos por minuto, 4 a la vez · 20 escrituras por minuto · alto 60 a 1600 px. Sin animaciones, sombras ni filtros.

## Estilo
Usa las variables de la web, así sirve en claro y oscuro: --texto, --suave, --linea, --acento, --acento-fondo, --sobre-acento, --bien, --alerta, --aviso; --letra-xs a --letra-3xl; --espacio-1 a --espacio-6; --radio-s, --radio-m, --pildora. Que se lea en 320 px de ancho y en 1000. No repitas el título del bloque adentro. Escapa siempre los textos que muestras.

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
