// Paso 251 (Fase 1, B2b, «Decisión 2026-12-08: elegir la forma con dibujos y grilla tipo widgets»): la forma de un
// bloque se elige mirando, no leyendo pestañas. Primero «Cada cosa» o «Un resumen»; después un dibujo de cada forma
// con una frase de para qué sirve. Hay dos tamaños:
// - galeriaNueva (al sumar un bloque): las dos preguntas y, al lado, cómo se vería con tus cosas (vista previa en vivo).
// - elegirForma (el botón de forma de cada bloque, editando): la galería en chico, agrupada por familia; en el PC sale
//   junto al botón y en el celular como hoja desde abajo.
// Los dibujos se arman con el DOM (sin innerHTML) y toman el color del texto (currentColor).
import { el, enLaWeb, flotante } from "./base.js";

export const FAMILIAS = { cosas: "Cada cosa", resumen: "Un resumen", ficha: "La carpeta misma" };
export const FORMAS = {
  lista: { nombre: "Lista", frase: "Para revisar una por una", familia: "cosas" },
  tarjetas: { nombre: "Tarjetas", frase: "Para verlas grandes y a la vista", familia: "cosas" },
  tabla: { nombre: "Tabla", frase: "Para comparar, ordenar y editar", familia: "cosas" },
  tablero: { nombre: "Por etapa", frase: "Para ver en qué va cada una", familia: "cosas" },
  calendario: { nombre: "Calendario", frase: "Para ver qué viene y cuándo", familia: "cosas" },
  numero: { nombre: "Número", frase: "Cuánto o cuántos, en grande", familia: "resumen" },
  anillo: { nombre: "Avance", frase: "Cómo vas hacia una meta", familia: "resumen" },
  grafico: { nombre: "Gráfico", frase: "En qué se reparte o cómo cambia", familia: "resumen" },
  // Paso 259: muestran la carpeta de la página (o la primera cosa de lo que muestran).
  cabecera: { nombre: "Cabecera", frase: "Su portada y sus datos", familia: "ficha" },
  notas: { nombre: "Notas", frase: "Su texto: el syllabus, la descripción", familia: "ficha" },
  // Paso 277: lo que se marca con sí o no (la asistencia, un hábito) y cómo vas.
  marcas: { nombre: "Marcas", frase: "Sus sí y no: asistencia, hábitos", familia: "ficha" },
};
export const familiaDe = (como) => FORMAS[como]?.familia ?? "cosas";
const deFamilia = (f) => Object.keys(FORMAS).filter((k) => FORMAS[k].familia === f);

// ---------- Los dibujos (80 × 50) ----------
const NS = "http://www.w3.org/2000/svg";
function svg(tag, atributos = {}, ...hijos) {
  const x = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(atributos)) x.setAttribute(k, v);
  x.append(...hijos);
  return x;
}
const caja = (x, y, width, height, extra = {}) => svg("rect", { x, y, width, height, rx: 2.5, ...extra });
const suave = { class: "suave" }, borde = { fill: "none", stroke: "currentColor", "stroke-width": 1.5, class: "suave" };
const DIBUJOS = {
  lista: () => [0, 1, 2].flatMap((k) => [svg("circle", { cx: 10, cy: 12 + 13 * k, r: 3 }), caja(18, 10 + 13 * k, [52, 40, 46][k], 4, suave)]),
  tarjetas: () => [[4, 6], [29, 6], [54, 6], [4, 27], [29, 27]].map(([x, y], k) => caja(x, y, 22, 17, k ? suave : {})),
  tabla: () => [caja(4, 6, 72, 38, borde), caja(4, 6, 72, 9), ...[25, 34].map((y) => svg("line", { x1: 4, x2: 76, y1: y, y2: y, ...borde })),
    ...[30, 54].map((x) => svg("line", { x1: x, x2: x, y1: 15, y2: 44, ...borde }))],
  tablero: () => [[4, 2], [29, 3], [54, 1]].flatMap(([x, n]) => [caja(x, 6, 22, 38, { ...borde, class: "tenue" }),
    ...Array.from({ length: n }, (_, k) => caja(x + 3, 10 + 11 * k, 16, 8, k ? suave : {}))]),
  calendario: () => [caja(4, 6, 72, 38, borde), ...Array.from({ length: 18 }, (_, k) =>
    caja(8 + (k % 6) * 11.2, 11 + Math.floor(k / 6) * 11, 8, 7, [8, 15].includes(k) ? {} : { class: "tenue" }))],
  numero: () => [svg("text", { x: 40, y: 31, "text-anchor": "middle", "font-size": 21, "font-weight": 700 }, "412"), caja(26, 37, 28, 3, suave)],
  anillo: () => [svg("circle", { cx: 40, cy: 25, r: 16, fill: "none", stroke: "currentColor", "stroke-width": 6, class: "tenue" }),
    svg("circle", { cx: 40, cy: 25, r: 16, fill: "none", stroke: "currentColor", "stroke-width": 6, "stroke-dasharray": "72 101", "stroke-linecap": "round", transform: "rotate(-90 40 25)" })],
  grafico: () => [...[14, 26, 18, 32].map((h, k) => caja(14 + 14 * k, 43 - h, 10, h, k === 3 ? {} : suave)),
    svg("line", { x1: 8, x2: 72, y1: 43.5, y2: 43.5, ...borde })],
  cabecera: () => [caja(4, 6, 30, 38), ...[0, 1, 2].flatMap((k) => [caja(40, 9 + 12 * k, 14, 3, { class: "tenue" }), caja(40, 14 + 12 * k, [30, 22, 26][k], 4, suave)])],
  marcas: () => [caja(4, 8, 72, 4, suave), caja(4, 8, 52, 4), ...Array.from({ length: 10 }, (_, k) => caja(4 + k * 7.4, 20, 6, 6, k === 3 || k === 7 ? { class: "tenue" } : {})),
    caja(4, 34, 26, 10), caja(34, 34, 26, 10, borde)],
  notas: () => [caja(4, 6, 72, 38, borde), ...[0, 1, 2, 3].map((k) => caja(10, 13 + 7 * k, [58, 52, 60, 34][k], 3, suave))],
};
export const dibujoDe = (como) => svg("svg", { viewBox: "0 0 80 50", class: "dibujo-forma", "aria-hidden": "true", fill: "currentColor" }, ...(DIBUJOS[como]?.() ?? []));

// Un botón por forma: su dibujo, su nombre y para qué sirve. marcada: la que tiene ahora.
function opcion(como, { marcada, alMirar, alElegir }) {
  const f = FORMAS[como];
  const b = el("button", { type: "button", className: "opcion-forma", ariaPressed: String(marcada), onclick: () => alElegir(como) },
    dibujoDe(como), el("span", {}, el("b", { textContent: f.nombre }), el("small", { textContent: f.frase })));
  b.dataset.como = como;
  if (alMirar) { b.onpointerenter = () => alMirar(como); b.onfocus = () => alMirar(como); }
  return b;
}

// ---------- En chico: el botón de forma de un bloque ----------
// Sale junto al botón (en el celular, como hoja desde abajo). Se cierra al elegir, con Esc o tocando fuera; el foco
// vuelve al botón. elegir(como) hace el cambio.
let abierta = null;
export function elegirForma(boton, { actual, elegir }) {
  abierta?.cerrar();
  const hoja = matchMedia("(max-width: 700px)").matches || !!boton.closest(".vista-celular");
  const cerrar = (volver = true) => {
    g.remove();
    removeEventListener("pointerdown", fuera, true);
    abierta = null;
    // Si la página se redibujó con la galería abierta, el botón es otro: se busca por su lugar (data-celda).
    const de = boton.dataset.celda, ahora = boton.isConnected ? boton : de && [...document.querySelectorAll("[data-celda]")].find((x) => x.dataset.celda === de);
    if (volver && ahora) ahora.focus();
  };
  const alElegir = (como) => { cerrar(); if (como !== actual) elegir(como); };
  const g = el("div", { className: "galeria-chica vidrio" + (hoja ? " hoja" : ""), role: "dialog", ariaLabel: "Cambiar la forma del bloque" },
    hoja ? el("header", {}, el("h3", { textContent: "Forma del bloque" }), el("button", { type: "button", className: "cerrar", textContent: "×", ariaLabel: "Cerrar", onclick: () => cerrar() })) : "",
    ...Object.entries(FAMILIAS).map(([f, nombre]) => el("section", {}, el("h4", { textContent: nombre }),
      el("div", { className: "opciones-forma" }, ...deFamilia(f).map((como) => opcion(como, { marcada: como === actual, alElegir }))))));
  g.onkeydown = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cerrar(); } };
  document.body.append(g);
  if (!hoja) {
    // Debajo del botón (o arriba si no cabe), sin salirse de la pantalla. Con zoom, se mide en pantalla y se escribe en la web.
    const r = boton.getBoundingClientRect(), { width, height } = g.getBoundingClientRect();
    const arriba = r.bottom + 6 + height > innerHeight - 8 && r.top - 6 - height > 8;
    g.style.left = enLaWeb(Math.max(8, Math.min(r.left, innerWidth - width - 8))) + "px";
    g.style.top = enLaWeb(arriba ? r.top - 6 - height : Math.max(8, Math.min(r.bottom + 6, innerHeight - height - 8))) + "px";
  }
  (g.querySelector('[aria-pressed="true"]') ?? g.querySelector(".opcion-forma"))?.focus();
  const fuera = (e) => { if (!g.contains(e.target) && !boton.contains(e.target)) cerrar(false); };
  setTimeout(() => addEventListener("pointerdown", fuera, true));
  abierta = { cerrar };
}

// ---------- En grande: un bloque nuevo ----------
// muestras: [[valor, nombre]] lo que puede mostrar. previa({ muestra, como }) arma el bloque tal como se vería.
// agregar({ muestra, como }) lo suma a la página.
// programados: los bloques programados que se pueden poner (paso 306): [{ id, nombre, detalle }].
export function galeriaNueva({ muestras, previa, agregar, programados = [] }) {
  let muestra = muestras[0][0], familia = "cosas", como = "tarjetas";
  const mostrar = (c = como) => familia !== "programado" && vista.replaceChildren(previa({ muestra, como: c }));
  const vista = el("div", { className: "previa-forma", ariaLabel: "Así se vería", role: "region" });
  const opciones = el("div", { className: "opciones-forma" });
  let programado = null; // el elegido, en la familia «Programado»
  const agregarle = el("button", { type: "button", className: "principal", textContent: "Agregar a la página", onclick: () => { d.close(); agregar(familia === "programado" ? { programado } : { muestra, como }); } });
  const pintarProgramados = () => {
    opciones.replaceChildren(...programados.map((b) => el("button", { type: "button", className: "opcion-forma", ariaPressed: String(b.id === programado), onclick: () => { programado = b.id; pintarProgramados(); [...opciones.children].find((x) => x.ariaPressed === "true")?.focus(); } },
      el("span", {}, el("b", { textContent: b.nombre }), el("small", { textContent: b.detalle })))));
    if (!programados.length) opciones.append(el("p", { className: "nada-seccion", textContent: "Ya están todos en esta página." }));
    vista.replaceChildren(el("p", { className: "nada-seccion", textContent: "Los programa tu IA: pídele uno nuevo diciendo qué quieres ver y en qué página. Aquí pones en esta página uno que ya existe." }));
    agregarle.disabled = !programado;
  };
  const pintarOpciones = () => opciones.replaceChildren(...deFamilia(familia).map((c) => opcion(c, { marcada: c === como,
    alMirar: mostrar, alElegir: (c2) => { como = c2; pintarOpciones(); mostrar(); opciones.querySelector(`[data-como="${c2}"]`)?.focus(); } })));
  // Al salir el puntero o el foco de las formas, la vista previa vuelve a la marcada (es la que se agrega).
  opciones.onpointerleave = () => mostrar();
  opciones.addEventListener("focusout", (e) => { if (!opciones.contains(e.relatedTarget)) mostrar(); });
  const segmento = el("div", { className: "segmento-forma", role: "group", ariaLabel: "Qué quieres ver" }, ...[...Object.entries(FAMILIAS), ["programado", "Programado"]].map(([f, texto]) =>
    el("button", { type: "button", textContent: texto, ariaPressed: String(f === familia), onclick: (e) => {
      if (f === familia) return;
      familia = f;
      for (const b of segmento.children) b.ariaPressed = String(b === e.currentTarget);
      d.querySelector(".muestra-forma").hidden = f === "programado";
      if (f === "programado") return pintarProgramados();
      agregarle.disabled = false;
      como = deFamilia(f)[0];
      // Paso 259: las de la carpeta misma muestran «esta carpeta».
      if (f === "ficha" && muestras.some(([v]) => v === "esta")) muestra = elegirMuestra.value = "esta";
      pintarOpciones(); mostrar();
    } })));
  const elegirMuestra = el("select", { onchange: (e) => { muestra = e.target.value; mostrar(); } },
    ...muestras.map(([v, t]) => el("option", { value: v, textContent: t })));
  const d = flotante("Bloque nuevo",
    el("div", { className: "galeria-nueva" },
      el("div", { className: "preguntas-forma" },
        el("label", { className: "muestra-forma" }, el("span", { textContent: "Qué muestra" }), elegirMuestra),
        el("span", { className: "rotulo-forma", textContent: "Cómo quieres verlo" }), segmento, opciones),
      vista),
    el("footer", { className: "pie-forma" },
      el("button", { type: "button", textContent: "Cancelar", onclick: () => d.close() }),
      agregarle));
  d.classList.add("dialogo-forma");
  pintarOpciones();
  mostrar();
  return d;
}
