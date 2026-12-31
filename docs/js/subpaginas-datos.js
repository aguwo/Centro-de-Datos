// Subpáginas y tipos de página: qué se guarda y las cuentas del lienzo. Sin DOM: tests/subpaginas.test.mjs.
//
// La clave de una página es el id de su carpeta o «apartado:<id>» si es de las fijas; una pestaña suya (Salud: Dieta) le suma
// «/<pestaña>». Todo va en disposiciones, en filas aparte: la vista de la página (sus bloques y su orden) no se toca.
//   subpagina:<carpeta>  [{ de: <clave de su página>, n: <cuándo se creó> }]   una fila por subpágina: crear una no pisa otra
//   modo-pagina:<clave>  [{ tipo }]                                            sin fila, normal
//   lienzo:<clave>       [{ k: <cuál>, x, y, w, h }]                           el último va encima
import { caminoDePagina } from "./vista-carpeta.js";

export const TIPOS = {
  fija: { nombre: "Fija", detalle: "Todo justo en la pantalla, sin deslizar hacia abajo", icono: "escritorio" },
  normal: { nombre: "Normal", detalle: "Se desliza hacia abajo", icono: "secciones" },
  lienzo: { nombre: "Lienzo infinito", detalle: "Un escritorio enorme: cada cosa donde quieras", icono: "red" },
};
export const llaveDeSub = (id) => "subpagina:" + id;
export const llaveDeModo = (clave) => "modo-pagina:" + clave;
export const llaveDeLienzo = (clave) => "lienzo:" + clave;
export const deFija = (id) => "apartado:" + id;
export const fijaDe = (clave) => (clave?.startsWith("apartado:") ? clave.slice(9).split("/")[0] : null);
export const conPestana = (clave, pestana) => (pestana ? `${clave}/${pestana}` : clave);
/** «Hábitos» -> «habitos»: el nombre de una pestaña en la dirección. */
/** Las columnas de un apartado con pestañas, con la de esa pestaña como viene de siempre y las demás tal como están. */
export function conPestanaDeSiempre(columnas, deSiempre, pestana) {
  const grupos = (cols) => cols.filter((c) => !c.costado).reduce((g, c) => (c.bloque || !g.length ? [...g, [c]] : [...g.slice(0, -1), [...g.at(-1), c]]), []);
  const es = (g) => !!g[0].bloque && enDireccion(g[0].bloque) === pestana, fabrica = grupos(deSiempre).find(es);
  return [...grupos(columnas).flatMap((g) => (fabrica && es(g) ? fabrica : g)), ...columnas.filter((c) => c.costado)];
}
export const enDireccion = (texto) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "pestana";

export function tipoDe(disposiciones, clave) {
  const t = disposiciones.get(llaveDeModo(clave))?.[0]?.tipo;
  return Object.hasOwn(TIPOS, t ?? "") ? t : "normal";
}
/** De qué página es subpágina esta carpeta (su clave), o null. */
export function madreDe(disposiciones, id) {
  const de = disposiciones.get(llaveDeSub(id))?.[0]?.de;
  return typeof de === "string" && de && de !== id ? de : null;
}
/** Los ids de las subpáginas de esa página, en el orden en que se crearon. */
export function subpaginasDe(disposiciones, clave) {
  return [...disposiciones].filter(([k, v]) => k.startsWith("subpagina:") && v?.[0]?.de === clave)
    .sort(([a, x], [b, y]) => (x[0].n ?? 0) - (y[0].n ?? 0) || a.localeCompare(b)).map(([k]) => k.slice(10));
}
/** El camino hasta una carpeta (vista-carpeta.js), que también sube por las subpáginas aunque su carpeta esté en otra parte. */
export function caminoCon(id, { disposiciones, padreDe, esPagina }) {
  const madre = (x) => madreDe(disposiciones, x);
  return caminoDePagina(id, { esPagina: (x) => esPagina(x) || !!fijaDe(madre(x)), padreDe: (x) => madre(x) ?? padreDe(x) });
}

/** Lo que dice la tarjeta de una página tuya: sus tareas, con su anillo, o cuántas cosas tiene. cosas: lo de adentro; bloques: cuántos. */
export function datoDe(cosas, bloques = 0) {
  const tareas = cosas.filter((x) => x.tipos.clave === "tarea"), hechas = tareas.filter((x) => x.estado === "Hecho").length, faltan = tareas.length - hechas;
  if (tareas.length) return { dato: faltan ? `${faltan} por hacer` : "Todo hecho", detalle: `${hechas} de ${tareas.length} hechas`, avance: hechas / tareas.length };
  if (cosas.length) return { dato: cosas.length === 1 ? "1 cosa" : `${cosas.length} cosas`, detalle: "Guardadas aquí" };
  return bloques ? { dato: bloques === 1 ? "1 bloque" : `${bloques} bloques`, detalle: "" } : { dato: "Vacía", detalle: "Agrega lo primero" };
}

// ---------- El lienzo ----------
export const LADO = 300, AIRE = 16; // una columna de la grilla normal, para partir como estaba
const MINIMO = { w: 160, h: 90 }, LEJOS = 50_000;
const entero = (x, a, b) => Math.round(Math.min(b, Math.max(a, x)));
export const lugarLimpio = ({ k, x, y, w, h }) => ({ k, x: entero(x, -LEJOS, LEJOS), y: entero(y, -LEJOS, LEJOS), w: entero(w, MINIMO.w, 4000), h: entero(h, MINIMO.h, 4000) });
export function limpiarLienzo(columnas) {
  const vistos = new Set();
  return (Array.isArray(columnas) ? columnas : []).filter((l) => typeof l?.k === "string" && ["x", "y", "w", "h"].every((c) => Number.isFinite(l[c])) && !vistos.has(l.k) && vistos.add(l.k)).map(lugarLimpio);
}
/**
 * Dónde va cada cosa: donde la dejaste o, si no la has puesto, en cuatro columnas como la página normal; lo nuevo, debajo de
 * lo puesto para no taparlo. cosas: [{ k, cols (1 a 4), h }], en su orden. Devuelve un lugar por cosa, en el mismo orden.
 */
export function repartir(cosas, guardado) {
  const puesto = new Map(guardado.map((l) => [l.k, l])), hay = cosas.map((c) => puesto.get(c.k)).filter(Boolean);
  const x0 = hay.length ? Math.min(...hay.map((l) => l.x)) : 0, y0 = hay.length ? Math.max(...hay.map((l) => l.y + l.h)) + AIRE : 0;
  const pisos = [y0, y0, y0, y0];
  return cosas.map((c) => {
    if (puesto.has(c.k)) return puesto.get(c.k);
    const n = Math.min(4, Math.max(1, c.cols));
    let mejor = 0, alto = Infinity;
    for (let i = 0; i + n <= 4; i++) { const y = Math.max(...pisos.slice(i, i + n)); if (y < alto) { alto = y; mejor = i; } }
    pisos.fill(alto + c.h + AIRE, mejor, mejor + n);
    return { k: c.k, x: x0 + mejor * (LADO + AIRE), y: alto, w: n * LADO + (n - 1) * AIRE, h: c.h };
  });
}
/** Lo que se guarda: los lugares de ahora (el movido, al final: queda encima) y los de cosas que hoy no se ven. */
export function conLugares(guardado, ahora, movido) {
  const van = new Set(ahora.map((l) => l.k)), z = new Map(guardado.map((l, i) => [l.k, i]));
  const orden = [...ahora].sort((a, b) => (a.k === movido) - (b.k === movido) || (z.get(a.k) ?? Infinity) - (z.get(b.k) ?? Infinity) || 0);
  return [...guardado.filter((l) => !van.has(l.k)), ...orden].map(lugarLimpio);
}
/** La cámara que deja todo a la vista, sin acercar más que lo normal. */
export function verTodo(lugares, W, H, margen = 24) {
  if (!lugares.length || !W || !H) return { x: margen, y: margen, z: 1 };
  const x = Math.min(...lugares.map((l) => l.x)), y = Math.min(...lugares.map((l) => l.y));
  const w = Math.max(...lugares.map((l) => l.x + l.w)) - x, h = Math.max(...lugares.map((l) => l.y + l.h)) - y;
  const z = Math.max(ZOOM.min, Math.min(1, (W - 2 * margen) / w, (H - 2 * margen) / h));
  return { z, x: (W - w * z) / 2 - x * z, y: Math.max(margen, (H - h * z) / 2) - y * z };
}
export const ZOOM = { min: 0.2, max: 2 };
/** Acerca o aleja dejando quieto el punto (px, py) de la pantalla. */
export function acercar(c, veces, px, py) {
  const z = Math.min(ZOOM.max, Math.max(ZOOM.min, c.z * veces));
  return { z, x: px - (px - c.x) * (z / c.z), y: py - (py - c.y) * (z / c.z) };
}
