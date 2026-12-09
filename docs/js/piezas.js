// Paso 245 (Fase 1, B1a): cómo se ve cada cosa (su tarjeta o su fila) y las reglas del árbol que eso necesita.
// Estaban dentro de archivos.js. Salieron aquí para que un bloque (secciones.js) las dibuje donde sea, no solo en Archivos.
//   carpeta  lo que puede contener cosas (su tipo tiene "contiene") o cualquier nodo al que ya le metiste algo.
//   archivo  todo lo demás.
import { el, datos, colorDe, colorDeProyecto, porOrden } from "./base.js";
import { icono, portada } from "./dibujos.js";
import { formaDe, iconoDe } from "./formas.js";
import { botonMas } from "./menu.js";
import { resumenesDeCosa, valorDibujado } from "./resumen-vista.js";
import { resumenesConAjuste, claveDeResumen } from "./ajuste-columnas.js";

// ---------- El árbol ----------
// Lo que hay directo dentro de cada carpeta (null = la raíz: lo que no está dentro de nada).
// Se calcula una vez por cada carga de datos.
let cache = { de: null, hijos: new Map() };
export function hijosDe(id = null) {
  if (cache.de !== datos.nodos) {
    const hijos = new Map();
    for (const n of datos.nodos) {
      const p = datos.padre.get(n.id) ?? null;
      if (!hijos.has(p)) hijos.set(p, []);
      hijos.get(p).push(n);
    }
    for (const lista of hijos.values()) lista.sort(enOrden);
    cache = { de: datos.nodos, hijos };
  }
  return cache.hijos.get(id) ?? [];
}
export const tipoDe = (n) => datos.tipo.get(n.tipos.clave);
export const esCarpeta = (n) => !!tipoDe(n)?.contiene || hijosDe(n.id).length > 0;
// La Bandeja (el área donde cae lo que no tiene lugar, paso 130) va primero: es lo que hay que ordenar.
const esBandeja = (n) => n.tipos.clave === "area" && n.titulo === "Bandeja" && !datos.padre.has(n.id);
// Primero la Bandeja, después lo más general (áreas, luego tópicos...), el orden que elegiste (nodos.orden) y el nombre.
export const enOrden = (a, b) => esBandeja(b) - esBandeja(a) || (tipoDe(a)?.orden ?? 999) - (tipoDe(b)?.orden ?? 999) || porOrden(a, b);
export const carpetasDe = (id) => hijosDe(id).filter(esCarpeta);
const archivosDe = (id) => hijosDe(id).filter((n) => !esCarpeta(n));
// Todo lo que hay dentro, a cualquier profundidad (para buscar).
export const todoDentro = (id) => hijosDe(id).flatMap((n) => [n, ...todoDentro(n.id)]);

// ---------- Cómo se ve cada cosa ----------
// Una carpeta usa el color de su proyecto o ramo (el que le elegiste, o uno suyo). Los archivos se ven con la forma
// de su categoría (formas.js, paso 102), con el ícono y el color de su categoría.
export const colorDeCarpeta = (n) => (n ? colorDeProyecto(n.id) : "var(--acento)");
export const colorDeCosa = (n) => (esCarpeta(n) ? colorDeCarpeta(n) : colorDe(n.tipos.clave));
// «2 carpetas · 14 cosas»
export const cuantas = (k, uno, varios) => k && `${k} ${k === 1 ? uno : varios}`;
export const resumen = (id) => [cuantas(carpetasDe(id).length, "carpeta", "carpetas"), cuantas(archivosDe(id).length, "cosa", "cosas")].filter(Boolean).join(" · ") || "Vacía";

// Buscando, cada cosa dice dónde está (su caja), porque puede venir de más adentro.
export const donde = (x, buscando) => (buscando ? datos.nodo.get(datos.padre.get(x.id))?.titulo : null);

// Paso 261: lo que su categoría resume (nota, asistencia, % hecho…), hasta 3, bajo el nombre. Sin resúmenes, nada.
// Paso 263: con el ajuste de la vista (ajuste-columnas.js): los escondidos no van, y van en su orden y con su nombre.
const EN_TARJETA = 3;
function resumenesDeTarjeta(x, ajuste) {
  const rs = resumenesConAjuste(resumenesDeCosa(x), ajuste).slice(0, EN_TARJETA);
  // Spans, no una lista: la tarjeta es un botón y ahí solo cabe texto corrido.
  const uno = (r) => {
    const s = el("span", { className: "resumen" + (r.tono ? " alerta" : "") + (r.cual ? " larga" : "") }, el("small", { textContent: r.def.nombre }), valorDibujado(r, { conSub: false }));
    s.dataset.col = claveDeResumen(r.def.clave); // su clic derecho es el de esa columna (paso 263)
    return s;
  };
  return rs.length ? el("span", { className: "resumenes-tarjeta" }, ...rs.map(uno)) : null;
}
// Con resúmenes la carpeta lleva portada: su ícono (el suyo o el de su categoría) con el color de su carpeta, y su foto si tiene.
export function tarjetaCarpeta(x, buscando, ajuste) {
  const resumenes = resumenesDeTarjeta(x, ajuste);
  const cabeza = resumenes ? portada(iconoDe(x), colorDeCarpeta(x), "lisa", x.props?.portada) : icono(iconoDe(x));
  const nombre = el("b", { textContent: x.titulo }), detalle = el("small", { textContent: [donde(x, buscando) ?? x.tipos.nombre, resumen(x.id)].join(" · ") });
  const t = el("button", { className: "tarjeta-carpeta" + (resumenes ? " con-resumenes" : ""), tabIndex: -1 }, cabeza,
    ...(resumenes ? [el("span", { className: "cuerpo-tarjeta" }, nombre, detalle, resumenes)] : [nombre, detalle]), botonMas());
  t.dataset.id = x.id;
  t.style.setProperty("--c", colorDeCarpeta(x));
  t.classList.toggle("bandeja", esBandeja(x) && hijosDe(x.id).length > 0); // tiene cosas por ordenar: se nota
  return t;
}
// La forma de su categoría; tocarla elige (abrir es con doble clic). Buscando, va con dónde está arriba.
export function tarjetaArchivo(x, buscando) {
  const forma = formaDe(x, { tocar: null }), lugar = donde(x, buscando);
  const t = lugar ? el("div", { className: "con-lugar" }, el("small", { textContent: "En " + lugar }), forma) : forma;
  t.dataset.id = x.id;
  t.append(botonMas());
  return t;
}
export function filaLista(x, buscando) {
  const f = el("button", { className: "fila-lista", tabIndex: -1, title: donde(x, buscando) ? "En " + donde(x, buscando) : "" }, icono(iconoDe(x)), el("span", { textContent: x.titulo }), botonMas());
  f.dataset.id = x.id;
  f.classList.toggle("es-carpeta", esCarpeta(x));
  f.style.setProperty("--c", colorDeCosa(x));
  return f;
}
// La pieza que usa un bloque: su tarjeta (o su forma), o con "lista" su fila. ajuste: el de las columnas de la vista (paso 263).
export const pieza = (x, estilo, ajuste) => (estilo === "lista" ? filaLista(x) : esCarpeta(x) ? tarjetaCarpeta(x, false, ajuste) : tarjetaArchivo(x));
