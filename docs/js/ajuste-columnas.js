// Paso 263: cómo se ven las columnas de una vista (tabla o tarjetas): su orden, cuáles se esconden y otro nombre.
// Se guarda por vista, con el orden y los grupos (tabla.columnas de la sección, paso 248):
//   { orden: [clave], ocultas: [clave], nombres: { clave: "otro nombre" } }
// Lo que no está es «como siempre». Una columna nueva (una propiedad o un resumen que aparece después) se suma al final;
// una que ya no está se salta, pero su ajuste queda por si vuelve. El nombre («_titulo») va siempre primero y no se esconde:
// es por donde se abre cada cosa. Sin DOM: se prueba en tests/ajuste-columnas.test.mjs.

export const LARGO_NOMBRE = 60;
const MAXIMO = 100;
const esClave = (x) => typeof x === "string" && x.length > 0 && x.length <= 60;
const esObjeto = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
export const FIJA = "_titulo";

// Lo guardado, revisado: claves que se entienden, sin repetir; nombres con letras. Vacío: undefined (no se guarda).
export function ajusteLimpio(a) {
  if (!esObjeto(a)) return undefined;
  const claves = (xs) => [...new Set((Array.isArray(xs) ? xs : []).filter(esClave))].slice(0, MAXIMO);
  const orden = claves(a.orden), ocultas = claves(a.ocultas).filter((c) => c !== FIJA);
  const nombres = Object.entries(esObjeto(a.nombres) ? a.nombres : {})
    .filter(([c, n]) => esClave(c) && typeof n === "string" && n.trim()).slice(0, MAXIMO)
    .map(([c, n]) => [c, n.trim().slice(0, LARGO_NOMBRE)]);
  const limpio = {};
  if (orden.length) limpio.orden = orden;
  if (ocultas.length) limpio.ocultas = ocultas;
  if (nombres.length) limpio.nombres = Object.fromEntries(nombres);
  return Object.keys(limpio).length ? limpio : undefined;
}

// Todas las columnas en el orden elegido, cada una con su nombre (el de siempre en deSiempre) y si está oculta.
// cols: [{ clave, nombre, ... }] (tabla.js). Devuelve copias: lo demás de cada columna sigue igual.
export function conAjuste(cols, a) {
  const { orden = [], ocultas = [], nombres = {} } = a ?? {};
  const lugar = (c) => (c.clave === FIJA ? -1 : orden.includes(c.clave) ? orden.indexOf(c.clave) : orden.length);
  // sort es estable: las que no tienen lugar guardado quedan al final, en su orden de siempre.
  return [...cols].sort((x, y) => lugar(x) - lugar(y)).map((c) => ({ ...c, deSiempre: c.nombre, nombre: Object.hasOwn(nombres, c.clave) ? nombres[c.clave] : c.nombre,
    oculta: c.clave !== FIJA && ocultas.includes(c.clave) }));
}
export const visibles = (cols, a) => conAjuste(cols, a).filter((c) => !c.oculta);

// Cada cambio devuelve el ajuste nuevo (sin lo vacío), listo para guardar; undefined es «como siempre».
const sinVacio = (a) => ajusteLimpio(a);

export function esconder(a, clave) {
  if (clave === FIJA) return sinVacio(a);
  return sinVacio({ ...a, ocultas: [...(a?.ocultas ?? []).filter((c) => c !== clave), clave] });
}
export const mostrar = (a, clave) => sinVacio({ ...a, ocultas: (a?.ocultas ?? []).filter((c) => c !== clave) });

// Un nombre vacío o igual al de siempre vuelve al de siempre.
export function renombrar(a, clave, nombre, deSiempre) {
  const otros = { ...a?.nombres };
  delete otros[clave];
  const limpio = typeof nombre === "string" ? nombre.trim().slice(0, LARGO_NOMBRE) : "";
  return sinVacio({ ...a, nombres: limpio && limpio !== deSiempre ? { ...otros, [clave]: limpio } : otros });
}

// Mover una columna un lugar (paso -1 a la izquierda, 1 a la derecha) entre las que se ven: salta las ocultas.
// El nombre no se mueve ni se pasa por encima. Se guarda el orden de todas (también las ocultas), sin el nombre.
export function mover(a, cols, clave, paso) {
  const todas = conAjuste(cols, a).map((c) => c.clave), ocultas = new Set(a?.ocultas ?? []);
  const i = todas.indexOf(clave);
  if (i < 0 || clave === FIJA) return sinVacio(a);
  let j = i + paso;
  while (j >= 0 && j < todas.length && ocultas.has(todas[j])) j += paso;
  if (j < 0 || j >= todas.length || todas[j] === FIJA) return sinVacio(a);
  todas.splice(i, 1);
  todas.splice(j, 0, clave);
  // Las que ya no existen (guardadas antes) se conservan al final, por si vuelven.
  const idas = (a?.orden ?? []).filter((c) => !todas.includes(c));
  return sinVacio({ ...a, orden: [...todas.filter((c) => c !== FIJA), ...idas] });
}
// ¿Se puede mover hacia ese lado? (para no ofrecer lo que no hace nada)
export const sePuedeMover = (a, cols, clave, paso) => JSON.stringify(mover(a, cols, clave, paso) ?? null) !== JSON.stringify(sinVacio(a) ?? null);

// Poner una columna en un lugar (de la lista completa del panel «Ajustar»): orden = claves en el orden nuevo.
export const ordenar = (a, claves) => sinVacio({ ...a, orden: [...claves.filter((c) => c !== FIJA), ...(a?.orden ?? []).filter((c) => !claves.includes(c))] });

// Los resúmenes de una tarjeta como columnas («_res:<clave>», las mismas de la tabla), con el ajuste puesto.
export const claveDeResumen = (clave) => "_res:" + clave;
export function resumenesConAjuste(rs, a) {
  if (!a) return rs;
  const cols = conAjuste(rs.map((r) => ({ clave: claveDeResumen(r.def.clave), nombre: r.def.nombre, r })), a);
  return cols.filter((c) => !c.oculta).map((c) => (c.nombre === c.deSiempre ? c.r : { ...c.r, def: { ...c.r.def, nombre: c.nombre } }));
}
