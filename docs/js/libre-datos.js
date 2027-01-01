// Los bloques libres: en una página Normal cada bloque va donde lo dejes y del tamaño que quieras, sin grilla. Aquí solo
// las cuentas, sin DOM (tests/libre.test.mjs); lo que se toca está en libre.js.
//
// Cada sección guarda, además de lo suyo:
//   lugar      { x, w: partes del ancho (0 a 1); y, h: px; z: qué bloque va encima }  El computador.
//   cel        { orden, alto }  El celular: una columna, con su propio orden y alto. No toca lo del computador, ni al revés.
//   apariencia { nombre, color, fondo, borde, titulo }  Solo lo que cambiaste.
// Una sección sin nada de eso se ve en la grilla de siempre (grilla.js): las páginas no cambian hasta que muevas algo.
import { acomodar, medidaEn } from "./grilla.js";

const esSelector = (s) => s?.programado === "selector-paginas"; // vista-carpeta.js, que lee de aquí

export const MINIMO_W = 72, MINIMO_H = 48, SEPARACION = 20, IMAN = 6, ENTRE_CELULAR = 12;
const FILA = 120, ENTRE = 12; // la grilla de siempre (--fila-bloque y su separación)
export const COLORES = { azul: "Azul", naranja: "Naranja", turquesa: "Turquesa", violeta: "Violeta", rosa: "Rosa", verde: "Verde" };
export const FONDOS = { liso: "Liso", vidrio: "Vidrio", color: "Con color", nada: "Sin fondo" };
export const entre = (v, a, b) => Math.max(a, Math.min(v, b));
const parte = (x) => Math.round(x * 1e5) / 1e5; // menos de 0,02 px de error en 1.900
const esObjeto = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const num = (x, a, b) => (typeof x === "number" && Number.isFinite(x) ? entre(x, a, b) : undefined);
const sinHuecos = (x) => { const r = Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined)); return Object.keys(r).length ? r : undefined; };

// ---------- Lo guardado ----------
export function lugarLimpio(l) {
  if (!esObjeto(l)) return undefined;
  const w = num(l.w, 0.01, 1), x = num(l.x, 0, 1), y = num(l.y, 0, 50_000), h = num(l.h, 24, 5000);
  if ([w, x, y, h].includes(undefined)) return undefined;
  return { x: parte(Math.min(x, 1 - w)), y: Math.round(y), w: parte(w), h: Math.round(h), z: Math.round(num(l.z, 1, 999) ?? 1) };
}
export function celLimpio(c) {
  if (!esObjeto(c)) return undefined;
  const orden = num(c.orden, 0, 999), alto = num(c.alto, MINIMO_H, 5000);
  return sinHuecos({ orden: orden === undefined ? undefined : Math.round(orden), alto: alto === undefined ? undefined : Math.round(alto) });
}
export function aparienciaLimpia(a) {
  if (!esObjeto(a)) return undefined;
  const nombre = typeof a.nombre === "string" ? a.nombre.trim().slice(0, 60) : "";
  return sinHuecos({ nombre: nombre || undefined, color: Object.hasOwn(COLORES, a.color) ? a.color : undefined,
    fondo: Object.hasOwn(FONDOS, a.fondo) ? a.fondo : undefined, borde: a.borde === true || undefined, titulo: a.titulo === false ? false : undefined });
}
/** El fondo de un bloque que no eligió otro: los programados van en vidrio; el selector de subpáginas y el resto, como siempre. */
export const fondoDeFabrica = (s) => (s.programado && !esSelector(s) ? "vidrio" : "liso");

/** Lo de libre de una sección guardada, revisado: lo que no se entiende se salta. */
export const libreLimpio = (s) => sinHuecos({ lugar: lugarLimpio(s.lugar), cel: celLimpio(s.cel), apariencia: aparienciaLimpia(s.apariencia) }) ?? {};

// Un bloque programado puede estar repetido: las copias (Duplicar) llevan «copia», y son el mismo bloque en otro lugar.
export const idDe = (s) => (s.programado ? s.programado + (s.copia ? "." + s.copia : "") : undefined);
export const copiaPara = (secciones, id) => Math.max(1, ...secciones.filter((s) => s.programado === id).map((s) => s.copia ?? 1)) + 1;

// ---------- En el computador ----------
export const enPx = (l, ancho) => ({ x: l.x * ancho, y: l.y, w: l.w * ancho, h: l.h });
export const aLugar = (r, ancho, z = 1) => lugarLimpio({ x: r.x / ancho, y: r.y, w: r.w / ancho, h: r.h, z });
export const finDe = (lugares) => Math.max(0, ...lugares.map((l) => l.y + l.h));
/**
 * Los lugares de esas secciones, en su orden. Las que no tienen van como en la grilla: debajo de las que sí (lo recién
 * llegado) o, si están antes que todas en la lista, arriba (lo que va en todas las partes de una página).
 */
// filas: cuántas ocupa de verdad cada una por su contenido (si no se sabe, su alto guardado).
export function lugaresDe(secciones, filas = []) {
  const deFilas = new Map(secciones.map((s, i) => [s, filas[i]]));
  // Solo tiene lugar el selector (lo moviste en otra subpágina): lo demás va en la grilla y le hace espacio.
  const elegido = secciones.findIndex((s) => s.lugar && esSelector(s));
  if (elegido >= 0 && secciones.every((s, i) => i === elegido || !s.lugar) && secciones.length > 1) {
    const sel = secciones[elegido].lugar, resto = secciones.filter((_, i) => i !== elegido), van = hacerLugar(lugaresDe(resto, resto.map((s) => deFilas.get(s))), sel);
    return secciones.map((s, i) => (i === elegido ? sel : { ...van.shift() }));
  }
  const primera = secciones.findIndex((s) => s.lugar && !esSelector(s)), con = secciones.map((s) => s.lugar).filter(Boolean);
  let z = Math.max(0, ...con.map((l) => l.z));
  const enGrilla = (sin, y) => acomodar(sin.map((s) => { const m = medidaEn(4, s); return { w: m.w, h: deFilas.get(s) ?? m.h }; }), 4).map((c) => ({ x: c.x / 4, y: y + c.y * (FILA + ENTRE), w: parte(c.w / 4 - (c.x + c.w < 4 ? 0.01 : 0)), h: c.h * FILA + (c.h - 1) * ENTRE, z: ++z }));
  // Si el selector va sobre todo lo que tiene lugar, lo de todas las partes queda entre él y lo demás.
  const sel = secciones.find((s) => s.lugar && esSelector(s))?.lugar, encabeza = sel && secciones.every((s) => !s.lugar || esSelector(s) || s.lugar.y >= sel.y + sel.h);
  const parten = encabeza ? sel.y + sel.h + ENTRE : 0, sinLugar = (s, i) => !s.lugar && i < primera;
  const arriba = primera > 0 ? enGrilla(secciones.filter(sinLugar), parten) : [], baja = arriba.length ? finDe(arriba) + ENTRE - parten : 0;
  const abajo = enGrilla(secciones.filter((s, i) => !s.lugar && i >= primera), con.length ? baja + finDe(con) + SEPARACION : 0);
  return secciones.map((s, i) => (s.lugar ? (baja && !(encabeza && esSelector(s)) ? { ...s.lugar, y: s.lugar.y + baja } : s.lugar) : sinLugar(s, i) ? arriba.shift() : abajo.shift()));
}
/** Esos lugares sin quedar debajo del selector: si alguno lo topa, baja todo lo que está a su altura o más abajo. */
export function hacerLugar(lugares, sel) {
  if (!lugares.some((l) => tapado(l, sel) > 0)) return lugares;
  const baja = (l) => l.y + l.h > sel.y, cuanto = sel.y + sel.h + SEPARACION - Math.min(...lugares.filter(baja).map((l) => l.y));
  return cuanto > 0 ? lugares.map((l) => (baja(l) ? { ...l, y: l.y + cuanto } : l)) : lugares;
}
/**
 * El selector es uno para todas las subpáginas de la página, y cada una guarda sus propios lugares. Al moverlo o estirarlo en una
 * (editada), las demás le hacen espacio, o suben si se achicó, para que nunca quede encima de otro bloque.
 */
export function correrPartes(nuevas, viejas, editada, filas) {
  const ahora = nuevas.find(esSelector)?.lugar;
  if (!ahora || !editada) return nuevas;
  const partes = new Set(nuevas.filter((s) => s.parte && s.parte !== editada && s.lugar).map((s) => s.parte)), cambios = new Map();
  for (const parte of partes) {
    const suyas = nuevas.filter((s) => s.parte === parte && s.lugar), viejo = viejas.find(esSelector);
    // Como se veían: sin lugar propio, el selector iba arriba y las bajaba.
    const antes = viejo ? lugaresDe([viejo, ...suyas], [filas]) : [null, ...suyas.map((s) => s.lugar)], sel = antes.shift(), fin = sel && sel.y + sel.h, sube = sel && sel.y === ahora.y ? fin - ahora.y - ahora.h : 0;
    const lugares = hacerLugar(sube > 0 ? antes.map((l) => (l.y >= fin ? { ...l, y: l.y - sube } : l)) : antes, ahora);
    suyas.forEach((s, i) => cambios.set(s, { ...s, lugar: { ...lugares[i], z: s.lugar.z } }));
  }
  return nuevas.map((s) => cambios.get(s) ?? s);
}
/** Qué parte de «a» queda debajo de «b» (0 a 1). */
export function tapado(a, b) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? (w * h) / (a.w * a.h) : 0;
}
/** El que más tapa al bloque i: { cuanto, i }, o null. */
export function encimaDe(lugares, i) {
  const l = lugares[i];
  return lugares.flatMap((o, k) => (k !== i && (o.z > l.z || (o.z === l.z && k > i)) && tapado(l, o) > 0 ? [{ cuanto: tapado(l, o), i: k }] : [])).sort((a, b) => b.cuanto - a.cuanto)[0] ?? null;
}
/** Las capas con el bloque i adelante de todos, o atrás. Se numeran de 1 en adelante, sin huecos. */
export function conCapa(lugares, i, adelante) {
  const orden = lugares.map((l, k) => k).filter((k) => k !== i).sort((a, b) => lugares[a].z - lugares[b].z || a - b);
  adelante ? orden.push(i) : orden.unshift(i);
  return lugares.map((l, k) => ({ ...l, z: orden.indexOf(k) + 1 }));
}
/** El primer lugar donde cabe uno de w × h (px), desde «desde» hacia abajo. */
export function hueco(rects, w, h, ancho, desde = 0) {
  const fin = Math.max(0, ...rects.map((r) => r.y + r.h)), aire = SEPARACION - 1;
  for (let y = Math.round(desde / 20) * 20; y < fin; y += 20) for (let x = 0; x + w <= ancho + 0.5; x += 20)
    if (!rects.some((r) => x < r.x + r.w + aire && x + w > r.x - aire && y < r.y + r.h + aire && y + h > r.y - aire)) return { x, y };
  return { x: 0, y: fin ? fin + SEPARACION : 0 };
}

// ---------- Mover y estirar ----------
// Las guías: un borde, un centro o la separación de siempre, a 6 px. «lados»: con qué se pega (i: inicio, f: fin, c: centro).
export function pegar(r, eje, lados, otros, ancho, iman = IMAN) {
  const v = eje === "x", [a, t, oa, ot] = v ? ["x", "w", "y", "h"] : ["y", "h", "x", "w"], c = v ? [[0, "i"], [ancho, "f"], [ancho / 2, "c"]] : [[0, "i"]];
  for (const o of otros) {
    c.push([o[a], "if", o], [o[a] + o[t], "if", o], [o[a] + o[t] / 2, "c", o]);
    if (o[oa] < r[oa] + r[ot] && o[oa] + o[ot] > r[oa]) c.push([o[a] + o[t] + SEPARACION, "i", o], [o[a] - SEPARACION, "f", o]); // al lado
  }
  let mejor = null;
  for (const l of lados) {
    const p = l === "i" ? r[a] : l === "f" ? r[a] + r[t] : r[a] + r[t] / 2;
    for (const [q, tipo, con] of c) if (tipo.includes(l) && Math.abs(q - p) <= iman && (!mejor || Math.abs(q - p) < Math.abs(mejor.d) - 0.01)) mejor = { d: q - p, q, con };
  }
  return mejor;
}
/** El bloque r movido dx, dy: no sale por la izquierda, la derecha ni arriba; hacia abajo la página crece. */
export function movido(r, dx, dy, { otros = [], ancho, iman = 0 }) {
  const X = Math.max(0, ancho - r.w), q = { ...r, x: entre(r.x + dx, 0, X), y: Math.max(0, r.y + dy) };
  let mx = null, my = null;
  if (iman) {
    mx = pegar(q, "x", "ifc", otros, ancho, iman);
    if (mx && (q.x + mx.d < -0.01 || q.x + mx.d > X + 0.01)) mx = null;
    if (mx) q.x += mx.d;
    my = pegar(q, "y", "ifc", otros, ancho, iman);
    if (my && q.y + my.d < -0.01) my = null;
    if (my) q.y += my.d;
  }
  return { r: q, mx, my };
}
/** El bloque r estirado desde esos lados (n, s, e, w o dos): el lado contrario no se mueve. */
export function estirado(r, lados, dx, dy, { otros = [], ancho, iman = 0 }) {
  const mw = Math.min(MINIMO_W, r.w), mh = Math.min(MINIMO_H, r.h);
  let i = r.x, a = r.y, d = r.x + r.w, b = r.y + r.h, mx = null, my = null;
  if (lados.includes("w")) i = entre(i + dx, 0, d - mw);
  if (lados.includes("e")) d = entre(d + dx, i + mw, Math.max(ancho, i + mw));
  if (lados.includes("n")) a = entre(a + dy, 0, b - mh);
  if (lados.includes("s")) b = Math.max(b + dy, a + mh);
  const ahora = () => ({ x: i, y: a, w: d - i, h: b - a });
  if (iman && /[we]/.test(lados)) {
    const izq = lados.includes("w");
    mx = pegar(ahora(), "x", izq ? "i" : "f", otros, ancho, iman);
    if (mx && (izq ? d - i - mx.d < mw || i + mx.d < 0 : d - i + mx.d < mw || d + mx.d > ancho + 0.01)) mx = null;
    if (mx) izq ? (i += mx.d) : (d += mx.d);
  }
  if (iman && /[ns]/.test(lados)) {
    const arr = lados.includes("n");
    my = pegar(ahora(), "y", arr ? "i" : "f", otros, ancho, iman);
    if (my && (arr ? b - a - my.d < mh || a + my.d < 0 : b - a + my.d < mh)) my = null;
    if (my) arr ? (a += my.d) : (b += my.d);
  }
  return { r: ahora(), mx, my };
}

// ---------- En el celular ----------
/** El orden (índices) de la columna: el que tú pusiste; lo demás, leyendo la página del computador por filas. */
export function ordenCelular(secciones) {
  const algunLugar = secciones.some((s) => s.lugar), l = lugaresDe(secciones);
  let orden = secciones.map((_, i) => i);
  if (algunLugar) {
    const filas = [];
    for (const i of orden.sort((a, b) => l[a].y - l[b].y || l[a].x - l[b].x)) {
      const f = filas.at(-1);
      f && l[i].y - l[f[0]].y < 60 ? f.push(i) : filas.push([i]);
    }
    orden = filas.flatMap((f) => f.sort((a, b) => l[a].x - l[b].x));
  }
  const tiene = (i) => secciones[i].cel?.orden !== undefined;
  return [...orden.filter(tiene).sort((a, b) => secciones[a].cel.orden - secciones[b].cel.orden), ...orden.filter((i) => !tiene(i))];
}
/** El puesto donde cae el bloque i arrastrado hasta y, con los altos de cada uno. */
export function ordenAlSoltar(orden, altos, i, y) {
  const otros = orden.filter((k) => k !== i), centro = y + altos[i] / 2;
  let arriba = 0, puesto = 0;
  for (const k of otros) { if (centro > arriba + altos[k] / 2) puesto++; arriba += altos[k] + ENTRE_CELULAR; }
  otros.splice(puesto, 0, i);
  return otros;
}
/** Si esas secciones se ven libres (en el celular, en su columna) o todavía en la grilla. */
export const vaLibre = (secciones, celular) => secciones.some((s) => s.lugar || (celular && s.cel));
