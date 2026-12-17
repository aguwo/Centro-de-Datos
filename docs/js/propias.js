// Paso 283 (C2-5): las propiedades propias de cada nodo, iguales para todas las categorías y que la base llena sola
// (SQL 0049): cuándo y quién lo creó, por dónde llegó, la última edición, cuántas veces cambió, la última vez que se
// abrió, el largo de las notas y cuántas conexiones tiene. Se ven en la ficha («Datos») y como columnas de la Tabla
// (ocultas hasta que se elijan en «Ajustar»), para ordenar, agrupar y filtrar. Sin DOM ni base: los nombres y las
// conexiones llegan en el contexto (base.js lo arma con lo cargado).
//
// Las claves llevan «_pp:» para no chocar con una propiedad de la persona (alguien puede tener una «ediciones»).
import { nombreDeQuien } from "./historial-datos.js";

export const PREFIJO = "_pp:";
export const esPropia = (clave) => typeof clave === "string" && clave.startsWith(PREFIJO);
export const GRUPO = "De cada cosa"; // su grupo en «Ajustar»
export const SIN_DATO = "sin dato (antes del historial)";
// Lo que dice la ficha cuando no hay valor. Una cosa que nació con el historial (tiene creado_quien) no es «de antes»:
// es que todavía no pasó.
export function sinDato(n, clave, lector = false) {
  if (n.creado_quien && clave === "_pp:editado_por" && !n.ediciones) return "nadie todavía";
  if (n.creado_quien && clave === "_pp:abierto" && !lector) return "ahora, por primera vez";
  return SIN_DATO;
}

export const PROPIAS = [
  { clave: "_pp:creado", nombre: "Creado", tipo: "fecha_hora" },
  { clave: "_pp:creado_por", nombre: "Creado por", tipo: "texto" },
  { clave: "_pp:origen", nombre: "Llegó por", tipo: "texto" },
  { clave: "_pp:editado", nombre: "Última edición", tipo: "fecha_hora" },
  { clave: "_pp:editado_por", nombre: "Editado por", tipo: "texto" },
  { clave: "_pp:ediciones", nombre: "Veces cambiado", tipo: "numero" },
  { clave: "_pp:abierto", nombre: "Última vez abierto", tipo: "fecha_hora" },
  { clave: "_pp:largo", nombre: "Largo de las notas", tipo: "numero" },
  { clave: "_pp:conexiones", nombre: "Conexiones", tipo: "numero" },
];
export const propiaDe = (clave) => PROPIAS.find((p) => p.clave === clave);

// Por dónde llegó (creado_canal): lo que manda la web, el MCP o nada (antes del paso 280, o la base misma).
const CANALES = { web: "Web", mcp: "IA por el conector", "sin canal": "Sin canal", sistema: "Sistema" };
export const nombreDeCanal = (c) => (c ? CANALES[c] ?? c : null);

// El contexto: { nombres (historial_nombres), miSesion, yo, nombreDe(id), conexiones: [{ origen_id, destino_id }] }.
// La cuenta de conexiones se arma una vez por lista (base.js la reemplaza al recargar).
let contadas = { de: null, cuenta: new Map() };
function conexionesDe(id, conexiones) {
  if (!Array.isArray(conexiones)) return null;
  if (contadas.de !== conexiones) {
    const cuenta = new Map();
    for (const c of conexiones) for (const x of new Set([c.origen_id, c.destino_id])) cuenta.set(x, (cuenta.get(x) ?? 0) + 1);
    contadas = { de: conexiones, cuenta };
  }
  return contadas.cuenta.get(id) ?? 0;
}

// Quién lo creó: con su canal (así se distingue «Web · abc» de «IA por el conector · abc»). Quién lo editó: la base no
// guarda el canal de la edición; si fue la misma sesión que lo creó, es el mismo canal; si no, «Sesión · abc».
function quien(q, autor, canal, ctx) {
  if (!q) return null;
  return nombreDeQuien({ quien: q, autor_id: autor ?? null, canal }, ctx);
}

// El valor de una propiedad propia de una cosa (para ordenar, agrupar, filtrar y mostrar). null = sin dato.
export function valorPropio(n, clave, ctx = {}) {
  switch (clave) {
    case "_pp:creado": return n.creado_en ?? null;
    case "_pp:creado_por": return quien(n.creado_quien, n.creado_por, n.creado_canal, ctx);
    case "_pp:origen": return nombreDeCanal(n.creado_canal);
    case "_pp:editado": return n.actualizado_en ?? null; // ya existía antes del historial (abrir no la cambia)
    case "_pp:editado_por": return n.ediciones
      ? quien(n.editado_quien, n.editado_por, n.editado_quien === n.creado_quien ? n.creado_canal : undefined, ctx) : null;
    case "_pp:ediciones": return n.creado_quien || n.ediciones ? n.ediciones ?? 0 : null; // de antes del historial: sin dato
    case "_pp:abierto": return n.abierto_en ?? null;
    case "_pp:largo": return (n.contenido ?? "").length;
    case "_pp:conexiones": return conexionesDe(n.id, ctx.conexiones);
    default: return null;
  }
}

// Todas, como { clave: valor } (lo que lee un filtro de un bloque: consulta.js).
export const valoresPropios = (n, ctx) => Object.fromEntries(PROPIAS.map((p) => [p.clave, valorPropio(n, p.clave, ctx)]));

// ¿Hace falta marcarla como abierta? Solo si nunca se abrió o pasó un rato (cada marca escribe en la base, avisa por
// realtime y recarga todo: no en cada vistazo).
export const MINUTOS_ENTRE_ABIERTOS = 10;
export function hayQueMarcar(abierto_en, ahora = Date.now()) {
  const t = Date.parse(abierto_en ?? "");
  return !Number.isFinite(t) || ahora - t > MINUTOS_ENTRE_ABIERTOS * 60e3;
}
