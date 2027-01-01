// Lo que centro.carpeta() entrega a un bloque: la carpeta de su página y lo que tiene adentro, ya ordenado como en la web.
// Solo van los tipos que el bloque puede leer, con los mismos nombres cortos (ref) que centro.leer. Nunca claves.
import { seUsa } from "./opcionales.js";
import { datos, dia } from "./base.js";
import { aparienciaDe, iconoDe, rachaDe, medidaDe, calendarioDe, tapaDe } from "./formas.js";
import { icono } from "./dibujos.js";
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
  // El texto: el de la carpeta y el de las tarjetas que muestran sus primeras líneas.
  const conTexto = new Set([...(n && !VEDADOS.includes(n.tipos.clave) ? [n.tipos.clave] : []), ...delaCarpeta(id).filter((x) => tipos.includes(x.tipos.clave) && aparienciaDe(x).forma === "hoja").map((x) => x.tipos.clave)]);
  const clases = new Set(delaCarpeta(id).filter((x) => tipos.includes(x.tipos.clave)).map((x) => aparienciaDe(x)).filter((a) => ["anillo", "medidor"].includes(a.forma) && a.registro).map((a) => a.registro));
  return [...tipos.map((t) => "leer:nodos:" + t), ...[...conTexto].map((t) => "leer:contenido:" + t), ...[...clases].map((c) => "leer:registros:" + c)];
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
// La foto que la web ya mostraría de esa cosa (su portada o su imagen). El bloque no recibe la dirección: la pide por su ref.
export const fotoDe = (id) => { const n = datos.nodo.get(id), u = n && (/^https?:\/\//.test(n.props?.portada ?? "") ? n.props.portada : tapaDe(n)); return u ?? null; };
// Lo que su categoría dibuja en la tarjeta (formas.js), en datos.
function formaEn(x, conTexto, permisos) {
  const ap = aparienciaDe(x);
  let forma = ap.forma ?? "tarjeta";
  // Rachas y «toca en 3 días» salen de los registros: sin ese permiso, la tarjeta simple.
  if ((forma === "anillo" || forma === "medidor") && !permisos.includes("leer:registros:" + ap.registro)) forma = "tarjeta";
  const mas = forma === "anillo" ? rachaDe(x) : forma === "medidor" ? medidaDe(x) : forma === "calendario" ? calendarioDe(x) : null;
  if (mas) { const { clase, deHoy, ...resto } = mas; return { forma, ...resto, ...(clase && { hoy: !!deHoy }) }; }
  if (forma === "hoja") return { forma, texto: conTexto ? String(x.contenido ?? "").slice(0, 160) : "" };
  return { forma: forma === "portada" || forma === "check" ? forma : "tarjeta" };
}
// Las opcionales que no usas no salen aquí: el bloque las lee con centro.leer.
const propsDe = (clave, cosas) => { const todas = datos.tipo.get(clave)?.propiedades ?? []; return todas.filter((p) => p.clave !== "estado" && p.clave !== "fecha" && !p.oculta && p.tipo !== "imagen" && seUsa(p, todas, cosas, datos.disposiciones)); };

// Con qué se ordena su columna: un número o una fecha como son, una selección en el orden de sus opciones.
function paraOrdenar(p, v) {
  if (v === undefined || v === null || v === "") return null;
  if (p.tipo === "numero") return Number(v);
  if (p.tipo === "seleccion") return (p.opciones ?? []).indexOf(v);
  return typeof v === "object" ? null : String(v);
}

export function verCarpeta(id, permisos, refDe, { deLaWeb = false } = {}) {
  const n = datos.nodo.get(id), lee = (t) => permisos.includes("leer:nodos:" + t);
  if (!n) return null;
  // Cada ícono va una vez, por su nombre.
  const iconos = {}, dibujo = (x) => { const i = iconoDe(x); iconos[i] ??= icono(i).innerHTML; return i; };
  const props = new Map(), propsDeUna = (clave) => { if (!props.has(clave)) props.set(clave, propsDe(clave, datos.nodos.filter((x) => x.tipos.clave === clave))); return props.get(clave); };
  const una = (x) => ({ ref: refDe(x.id), titulo: x.titulo, estado: x.estado ?? null, fecha: x.fecha ? dia(x.fecha) : null, dias: diasQueCae(x), color: colorDeCosa(x), icono: dibujo(x), tipo: x.tipos.nombre, check: aparienciaDe(x).forma === "check", ...formaEn(x, permisos.includes("leer:contenido:" + x.tipos.clave), permisos),
    foto: !!fotoDe(x.id),
    conEstado: !!x.estado || !!datos.tipo.get(x.tipos.clave)?.propiedades?.some((p) => p.clave === "estado" && !p.oculta),
    datos: propsDeUna(x.tipos.clave).map((p) => ({ clave: p.clave, nombre: p.nombre, valor: x.props?.[p.clave] === undefined ? "" : String(legible(p, x.props[p.clave]) ?? ""), orden: paraOrdenar(p, x.props?.[p.clave]) })) });
  const cosas = todoDentro(id).filter((x) => !esCarpeta(x) && lee(x.tipos.clave)).sort(enOrden);
  const grupos = [...Map.groupBy(cosas, (x) => x.tipos.clave)].map(([clave, xs]) => ({ clave, nombre: datos.tipo.get(clave)?.nombre ?? xs[0].tipos.nombre,
    forma: Object.hasOwn(DE_FABRICA, clave) ? DE_FABRICA[clave] : "lista", cosas: xs.map(una) }));
  return {
    ...(lee(n.tipos.clave) && { ref: refDe(n.id), titulo: n.titulo, tipo: n.tipos.nombre, color: colorDeCarpeta(n), icono: dibujo(n), foto: !!fotoDe(n.id),
      datos: camposDe(n).map((d) => ({ nombre: d.nombre, valor: String(d.valor) })),
      resumenes: resumenesDeCosa(n).map((r) => ({ nombre: r.def.nombre, valor: r.texto ?? "" })) }),
    texto: permisos.includes("leer:contenido:" + n.tipos.clave) ? String(n.contenido ?? "") : "",
    carpetas: carpetasDe(id).filter((x) => lee(x.tipos.clave)).sort(enOrden).map((x) => ({ ref: refDe(x.id), titulo: x.titulo, color: colorDeCarpeta(x), icono: dibujo(x), foto: !!fotoDe(x.id),
      detalle: resumen(x.id), resumenes: (deLaWeb ? resumenesDeCosa(x) : []).slice(0, 3).map((r) => ({ nombre: r.def.nombre, valor: r.texto ?? "" })) })),
    iconos,
    grupos,
  };
}
