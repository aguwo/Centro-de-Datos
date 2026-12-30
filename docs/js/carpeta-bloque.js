// Lo que centro.carpeta() entrega a un bloque: la carpeta de su página y lo que tiene adentro, ya ordenado como en la web.
// Solo van los tipos que el bloque puede leer, con los mismos nombres cortos (ref) que centro.leer. Nunca claves.
import { datos, dia } from "./base.js";
import { aparienciaDe } from "./formas.js";
import { ocurre } from "./agenda.js";
import { camposDe, legible } from "./panel.js";
import { todoDentro, carpetasDe, esCarpeta, enOrden, colorDeCosa, colorDeCarpeta, resumen } from "./piezas.js";
import { resumenesDeCosa } from "./resumen-vista.js";
import { DE_FABRICA } from "./vista-carpeta.js";

const VEDADOS = ["clave", "claves", "boveda"];
const delaCarpeta = (id) => [datos.nodo.get(id), ...todoDentro(id)].filter(Boolean);

/** Los permisos de lectura de los bloques de la web que muestran una carpeta: según lo que hay en ella ahora. */
export function permisosDeCarpeta(id) {
  const n = datos.nodo.get(id), tipos = [...new Set(delaCarpeta(id).map((x) => x.tipos.clave))].filter((t) => !VEDADOS.includes(t)).sort();
  return [...tipos.map((t) => "leer:nodos:" + t), ...(n && !VEDADOS.includes(n.tipos.clave) ? ["leer:contenido:" + n.tipos.clave] : [])];
}
// Con el día (pasada la medianoche, «hoy» es otro) y el valor de los registros, que entran en los resúmenes de la cabecera.
export function firmaDeCarpeta(id) {
  const cosas = delaCarpeta(id), ids = new Set(cosas.map((n) => n.id));
  return JSON.stringify([new Date().toDateString(), ...cosas.map((n) => [n.id, n.actualizado_en, n.titulo, n.estado, n.fecha, datos.padre.get(n.id)]),
    datos.registros.filter((r) => ids.has(r.nodo_id) || ids.has(r.otro_id)).map((r) => [r.id, r.fecha, r.valor, r.titulo]), datos.conexiones.length]);
}

// Lo que se repite: los días en que cae dentro de las 4 semanas del calendario (desde el lunes de esta).
function diasQueCae(n) {
  if (!n.fecha || !n.props?.repite) return null;
  const d = new Date(); d.setHours(12); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return Array.from({ length: 28 }, () => { const s = d.toLocaleDateString("sv-SE"); d.setDate(d.getDate() + 1); return s; }).filter((s) => ocurre(n, s));
}
const propsDe = (clave) => (datos.tipo.get(clave)?.propiedades ?? []).filter((p) => p.clave !== "estado" && p.clave !== "fecha" && !p.oculta && !["imagen", "enlace"].includes(p.tipo));

export function verCarpeta(id, permisos, refDe) {
  const n = datos.nodo.get(id), lee = (t) => permisos.includes("leer:nodos:" + t);
  if (!n) return null;
  const una = (x) => ({ ref: refDe(x.id), titulo: x.titulo, estado: x.estado ?? null, fecha: x.fecha ? dia(x.fecha) : null, dias: diasQueCae(x), color: colorDeCosa(x), check: aparienciaDe(x).forma === "check",
    conEstado: !!x.estado || !!datos.tipo.get(x.tipos.clave)?.propiedades?.some((p) => p.clave === "estado" && !p.oculta),
    datos: propsDe(x.tipos.clave).map((p) => ({ nombre: p.nombre, valor: x.props?.[p.clave] === undefined ? "" : String(legible(p, x.props[p.clave]) ?? "") })) });
  const cosas = todoDentro(id).filter((x) => !esCarpeta(x) && lee(x.tipos.clave)).sort(enOrden);
  const grupos = [...Map.groupBy(cosas, (x) => x.tipos.clave)].map(([clave, xs]) => ({ clave, nombre: datos.tipo.get(clave)?.nombre ?? xs[0].tipos.nombre,
    forma: Object.hasOwn(DE_FABRICA, clave) ? DE_FABRICA[clave] : "lista", cosas: xs.map(una) }));
  return {
    ...(lee(n.tipos.clave) && { ref: refDe(n.id), titulo: n.titulo, tipo: n.tipos.nombre, color: colorDeCarpeta(n),
      datos: camposDe(n).map((d) => ({ nombre: d.nombre, valor: String(d.valor) })),
      resumenes: resumenesDeCosa(n).map((r) => ({ nombre: r.def.nombre, valor: r.texto ?? "" })) }),
    texto: permisos.includes("leer:contenido:" + n.tipos.clave) ? String(n.contenido ?? "") : "",
    carpetas: carpetasDe(id).filter((x) => lee(x.tipos.clave)).sort(enOrden).map((x) => ({ ref: refDe(x.id), titulo: x.titulo, color: colorDeCarpeta(x), detalle: resumen(x.id) })),
    grupos,
  };
}
