// Paso 277: lo que no toca el DOM de la forma «Marcas» (vista-marcas.js): lo que se guarda, el porcentaje, el mínimo y
// qué hace cada toque. Aparte para que vista-carpeta.js (que también corre en las pruebas) no arrastre el DOM.
import { CLASES } from "./receta.js";

export const POR_OMISION = { clase: "asistencia", si: "Fui", no: "Falté" };
const texto = (x) => typeof x === "string" && x.trim().length > 0 && x.length <= 30;

// Lo que se guarda: solo lo que se entiende. Sin nada útil, undefined (la sección se ve «como siempre»).
export function marcasLimpias(m) {
  if (m === null || typeof m !== "object" || Array.isArray(m)) return undefined;
  const limpio = {};
  if (CLASES.includes(m.clase) && m.clase !== POR_OMISION.clase) limpio.clase = m.clase;
  if (texto(m.si) && m.si !== POR_OMISION.si) limpio.si = m.si.trim();
  if (texto(m.no) && m.no !== POR_OMISION.no) limpio.no = m.no.trim();
  if (Number.isFinite(m.minimo) && m.minimo > 0 && m.minimo <= 100) limpio.minimo = m.minimo;
  return Object.keys(limpio).length ? limpio : undefined;
}

// Cuántos fueron «sí» y el porcentaje (null si no hay ninguno). Valor 1 = sí; cualquier otro, no.
export function resumenDeMarcas(registros) {
  const si = registros.filter((r) => Number(r.valor) === 1).length, total = registros.length;
  return { si, total, porcentaje: total ? si / total : null };
}

// El mínimo como fracción (0.75), o null si no hay.
export function minimoDeMarcas(cosa, opciones = {}) {
  const propio = Number(cosa?.props?.asistencia_minima), elegido = Number(opciones.minimo);
  const pct = Number.isFinite(propio) && propio > 0 && propio <= 100 ? propio : Number.isFinite(elegido) && elegido > 0 && elegido <= 100 ? elegido : null;
  return pct === null ? null : pct / 100;
}

// ¿Está por debajo del mínimo? Sin mínimo o sin registros, no.
export const estaBajo = (resumen, minimo) => minimo !== null && resumen.porcentaje !== null && resumen.porcentaje < minimo;

// Qué hacer al tocar un botón: sin registro de hoy, anotarlo; con el mismo valor, borrarlo; con el otro, cambiarlo.
export function accionDeHoy(deHoy, valor) {
  if (!deHoy) return { hacer: "anotar" };
  return deHoy.valor === valor ? { hacer: "borrar", id: deHoy.id } : { hacer: "cambiar", id: deHoy.id };
}
