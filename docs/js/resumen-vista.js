// Paso 261: el puente entre las propiedades de resumen (resumen.js, sin DOM) y lo que la web tiene cargado. Aquí se saben
// los datos (base.js), el día de hoy y dónde se guardan las definiciones de cada cuenta: la fila resumenes:<categoría>
// de disposiciones. Los dibujos (ficha, tarjetas, tabla, cabecera) piden todo desde aquí.
import { el, datos, db, escribir } from "./base.js";
import { hoyTexto } from "./fechas.js";
import { resumenesDe, valoresDe, valorDe } from "./resumen.js";
import { usarResumenes } from "./tabla.js";

export const llaveDeResumenes = (clave) => "resumenes:" + clave;
// Las definiciones de una categoría: las de la cuenta o, sin fila, las de fábrica.
export const resumenesDeCategoria = (clave) => resumenesDe(clave, datos.disposiciones.get(llaveDeResumenes(clave)));
export const hayFilaPropia = (clave) => datos.disposiciones.has(llaveDeResumenes(clave));
const ctx = () => ({ fuente: datos, hoy: hoyTexto() });

// Todos los resúmenes de una cosa ({ def, valor, texto, sub, tono, cual }); sin ninguno, [].
export function resumenesDeCosa(n) {
  const defs = resumenesDeCategoria(n.tipos.clave);
  return defs.length ? valoresDe(defs, n, ctx()) : [];
}
// Uno solo, para la tabla y los números (por la clave del resumen).
export const resumenDeCosa = (n, clave) => {
  const def = resumenesDeCategoria(n.tipos.clave).find((d) => d.clave === clave);
  return def ? valorDe(def, n, ctx()) : null;
};
// tabla.js ordena, agrupa y mide por «_res:<clave>» como por cualquier columna: aquí se le dice cómo se calcula.
usarResumenes({ defs: resumenesDeCategoria, resultado: resumenDeCosa });

// Guarda las definiciones de la cuenta para esa categoría. lista = null: vuelve a las de fábrica (se borra la fila).
export function guardarResumenes(clave, lista) {
  const llave = llaveDeResumenes(clave);
  if (lista === null) {
    return !datos.disposiciones.has(llave) || escribir(db.from("disposiciones").delete().eq("apartado", llave), () => datos.disposiciones.delete(llave));
  }
  return escribir(db.from("disposiciones").upsert({ apartado: llave, columnas: lista }, { onConflict: "owner_id,apartado" }), () => datos.disposiciones.set(llave, lista));
}

// ---------- El dibujo ----------
// El valor de un resumen con su frase de apoyo; en alerta se pinta de alerta (con el texto, no solo con el color).
// conSub: false en un lugar chico (una tarjeta): la frase queda como ayuda al pasar encima, y solo se ve sola si hay alerta.
export function valorDibujado(r, { conSub = true } = {}) {
  const t = el("span", { className: "resumen-valor" + (r.tono ? " " + r.tono : ""), title: r.sub ?? "" }, el("b", { textContent: r.texto }),
    r.sub && (conSub || r.tono) ? el("small", { textContent: r.sub }) : "");
  return t;
}
// Las filas de un resumen para una lista de datos (dt, dd), como las propiedades de la ficha.
export const filasDeResumenes = (n) => resumenesDeCosa(n).flatMap((r) => [el("dt", { textContent: r.def.nombre }), el("dd", {}, valorDibujado(r))]);
