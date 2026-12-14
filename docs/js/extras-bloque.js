// Paso 277 (B4b-3): lo de los bloques generales que la Universidad de antes tenía y las páginas no. Sin DOM (se prueba en
// tests/extras-bloque.test.mjs); los dibujos están en secciones.js y vista-tabla.js. Nada es de la Universidad:
//   agrupar «cuando»   la lista en grupos por cuándo toca (Atrasado, Hoy, Mañana, Esta semana, Más adelante, Sin fecha)
//   resaltar           las filas de una tabla que cumplen unas condiciones (una nota bajo 4, algo atrasado…)
//   probar             «¿y si en la próxima me saco…?»: un valor de prueba en la primera cosa sin valor, y cómo quedan
//                      los resúmenes de la carpeta con él, sin guardar nada
import { diaDe, cosaDe } from "./formulas.js";
import { diasEntre } from "./fechas.js";
import { cumple } from "./consulta.js";
import { OPERADORES } from "./receta.js";

const esObjeto = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const esColumna = (x) => typeof x === "string" && x.length > 0 && x.length <= 60;

// ---------- Agrupar por cuándo ----------
export const GRUPOS_DE_CUANDO = ["Atrasado", "Hoy", "Mañana", "Esta semana", "Más adelante", "Sin fecha"];
export const URGENTES = ["Atrasado", "Hoy", "Mañana"];
export function grupoDeCuando(fecha, hoy) {
  const d = diaDe(fecha);
  if (!d) return "Sin fecha";
  const k = diasEntre(hoy, d);
  return k < 0 ? "Atrasado" : k === 0 ? "Hoy" : k === 1 ? "Mañana" : k < 7 ? "Esta semana" : "Más adelante";
}
// [[grupo, cosas]] en el orden de GRUPOS_DE_CUANDO, sin los grupos vacíos; dentro de cada uno, la más cercana primero.
export function agruparPorCuando(cosas, hoy) {
  const por = new Map(GRUPOS_DE_CUANDO.map((g) => [g, []]));
  for (const x of cosas) por.get(grupoDeCuando(x.fecha, hoy)).push(x);
  for (const xs of por.values()) xs.sort((a, b) => (diaDe(a.fecha) ?? "").localeCompare(diaDe(b.fecha) ?? ""));
  return [...por].filter(([, xs]) => xs.length);
}

// ---------- Resaltar ----------
const TOPE_RESALTAR = 3;
export function resaltarLimpio(r) {
  if (!Array.isArray(r)) return undefined;
  const ok = r.filter((c) => esObjeto(c) && esColumna(c.campo) && OPERADORES.includes(c.op) && c.op !== "ultimo"
    && (["vacio", "con_valor"].includes(c.op) ? c.valor === undefined : ["string", "number", "boolean"].includes(typeof c.valor) && String(c.valor).length <= 120))
    .slice(0, TOPE_RESALTAR).map(({ campo, op, valor }) => (valor === undefined ? { campo, op } : { campo, op, valor }));
  return ok.length ? ok : undefined;
}
// Los ids de las cosas que cumplen TODAS las condiciones.
export function resaltadas(cosas, condiciones, propiedadesDe = () => []) {
  const ids = new Set();
  if (!condiciones?.length) return ids;
  for (const n of cosas) {
    const cosa = cosaDe(n, propiedadesDe(n));
    if (condiciones.every((c) => cumple(cosa, c))) ids.add(n.id);
  }
  return ids;
}

// ---------- Probar un valor ----------
export const probarLimpio = (p) => (esObjeto(p) && esColumna(p.campo) ? { campo: p.campo } : undefined);
const vacio = (v) => v === undefined || v === null || v === "";
// La primera cosa (en el orden en que se ven) a la que le falta ese valor.
export const primeraSinValor = (cosas, campo) => cosas.find((n) => vacio(n.props?.[campo]));
// La fuente de datos con ese valor puesto en esa cosa (una copia: lo guardado no se toca).
export function fuenteConValor(fuente, id, campo, valor) {
  const poner = (lista) => (Array.isArray(lista) ? lista.map((n) => (n.id === id ? { ...n, props: { ...n.props, [campo]: valor } } : n)) : lista);
  return { ...fuente, nodos: poner(fuente.nodos), todos: poner(fuente.todos) };
}
