// Paso 339: archivos y menciones con @ en el gestor de planes. Aquí solo lo que se puede probar sin pantalla.
export const TOPE_ARCHIVO = 20 * 1024 * 1024, TOPE_POR_MENSAJE = 10;
export const SERVIDOR_CALLADO = 3 * 60_000;

export const nombreDeArchivo = (n) => String(n ?? "").replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029/\\]+/g, "_").replace(/^\.+/, "_").trim().slice(-120) || "imagen pegada.png";
export const pesoDicho = (b) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} kB` : `${(b / 1024 / 1024).toFixed(1).replace(".", ",")} MB`);
export const esImagen = (f) => /^image\//.test(f.tipo ?? "") || /\.(png|jpe?g|gif|webp)$/i.test(f.nombre ?? "");

// ¿Se está escribiendo una mención? El @ va al comienzo o después de un espacio; lo que sigue (hasta el cursor) es lo buscado.
export function mencionEn(texto, cursor) {
  const m = /(^|[\s(])@([^@\n]{0,40})$/.exec(texto.slice(0, cursor));
  if (!m || /^\s/.test(m[2])) return null;
  return { desde: cursor - m[2].length - 1, busca: m[2] };
}
const simple = (t) => String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const TIPOS = ["nota", "tarea"];
// Las notas y tareas que calzan: primero las que empiezan así y las que no están hechas.
export function paraMencionar(nodos, busca, tope = 6) {
  const q = simple(busca).trim(), palabras = q.split(/\s+/).filter(Boolean);
  return nodos.filter((n) => TIPOS.includes(n.tipos?.clave) && palabras.every((p) => simple(n.titulo).includes(p)))
    .sort((a, b) => simple(b.titulo).startsWith(q) - simple(a.titulo).startsWith(q) || (a.estado === "Hecho") - (b.estado === "Hecho") || a.titulo.length - b.titulo.length)
    .slice(0, tope);
}
// Lo que queda escrito: sin @ (en Claude Code abriría su propio menú) y con el id, para que la sesión lea la correcta.
const entreComillas = (t) => `«${String(t).replace(/[«»@\s]+/g, " ").trim().slice(0, 120)}»`;
const escrito = (texto, m, cursor, dicho) => ({ texto: texto.slice(0, m.desde) + dicho + texto.slice(cursor), cursor: m.desde + dicho.length });
export const ponerMencion = (texto, m, cursor, nodo) => escrito(texto, m, cursor, `${entreComillas(nodo.titulo)} (${nodo.tipos.clave} ${nodo.id.slice(0, 8)}) `);
// Paso 364: un archivo del centro va con el id entero (leer_archivo no acepta el corto) y, si calzó por lo que dice, la página.
export function ponerArchivo(texto, m, cursor, a) {
  const pagina = a.paginas > 1 && a.partes?.[0]?.pagina;
  return escrito(texto, m, cursor, `${entreComillas(a.nombre)} (archivo ${a.id}${pagina ? `, pág. ${pagina}` : ""}) `);
}
// Los archivos de un plan: los que subiste a él y los que dejaron sus sesiones, del más nuevo al más viejo.
export function archivosDelPlan(filas, plan, sesiones) {
  const van = new Set(sesiones);
  return filas.filter((f) => (f.origen === "subido" ? f.plan === plan : f.plan === plan || van.has(f.sesion)))
    .sort((a, b) => String(b.creado).localeCompare(String(a.creado)));
}
// Cuáles entran: ni vacíos de más ni muy grandes, y no más de los que caben en un mensaje.
export function revisarArchivos(archivos, yaHay = 0) {
  const van = [], no = [];
  for (const a of archivos) {
    if (a.size > TOPE_ARCHIVO) no.push(`«${nombreDeArchivo(a.name)}» pesa más de 20 MB.`);
    else if (yaHay + van.length >= TOPE_POR_MENSAJE) { no.push(`Van hasta ${TOPE_POR_MENSAJE} archivos por mensaje.`); break; }
    else van.push(a);
  }
  return { van, no };
}
