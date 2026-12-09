// Paso 250 (Fase 1, B2): el dibujo de los bloques número, anillo y gráfico. Las cuentas están en resumenes.js.
// Los textos que vienen de tus datos van siempre con textContent.
import { el, datos } from "./base.js";
import { hoyTexto } from "./fechas.js";
import { anillo as aro } from "./dibujos.js";
import { columnasDe, numeroLegible } from "./tabla.js";
import "./resumen-vista.js"; // paso 261: así los resúmenes de la categoría (columnas «_res:») se saben calcular
import { cifraDe, medir, cifraLegible, nombreDeCifra, hechas, graficoDe, porColumna, enElTiempo, TRAMOS } from "./resumenes.js";

const tipoDe = (clave) => datos.tipo.get(clave);
const nota = (textContent) => el("p", { className: "nada-seccion", textContent });

function cifra(cosas, { s, todas }) {
  const cols = columnasDe(todas, tipoDe), c = cifraDe(s, todas, cols, tipoDe);
  return { cols, c, valor: c && medir(c, cosas, tipoDe, hoyTexto()) };
}

export function numero(cosas, extra) {
  const { cols, c, valor } = cifra(cosas, extra);
  return el("div", { className: "numero-bloque" }, el("b", { textContent: cifraLegible(c.que, valor) }), el("small", { textContent: nombreDeCifra(c, cols) }));
}

export function anillo(cosas, extra) {
  const { cols, c, valor } = cifra(cosas, extra);
  if (!c) return nota("Aquí no hay Estado ni nada de sí o no que medir.");
  const r = c.que === "hecho" && hechas(cosas, tipoDe);
  const texto = r ? `${r.hechas} de ${r.de} hechas` : nombreDeCifra(c, cols);
  return el("div", { className: "anillo-bloque", role: "img", ariaLabel: `${texto}: ${cifraLegible(c.que, valor)}` },
    aro(valor === null ? 0 : valor / 100, cifraLegible(c.que, valor)), el("small", { textContent: texto }));
}

// Barras acostadas: el nombre, la barra y su número. Un solo color: es una sola medida.
function barras(filas) {
  const tope = Math.max(0, ...filas.map((f) => f.valor)) || 1;
  return el("div", { className: "barras-bloque", role: "list" }, ...filas.map((f) => {
    const barra = el("i");
    barra.style.width = Math.max(0, (100 * f.valor) / tope) + "%";
    return el("div", { role: "listitem", title: `${f.nombre}: ${numeroLegible(f.valor)}` }, el("span", { textContent: f.nombre }),
      el("span", { className: "carril" }, barra), el("b", { textContent: numeroLegible(f.valor) }));
  }));
}

// Barras paradas, una por mes o semana.
function columnas({ barras: filas, sinFecha, antes }, por) {
  const tope = Math.max(0, ...filas.map((f) => f.valor)) || 1;
  const avisos = [antes && `${antes} de antes: se ven ${por === "mes" ? `los últimos ${TRAMOS} meses` : `las últimas ${TRAMOS} semanas`}`, sinFecha && `${sinFecha} sin fecha`].filter(Boolean);
  return el("div", {}, !filas.length ? nota("Nada tiene fecha.") : el("div", { className: "tiempo-bloque", role: "list" }, ...filas.map((f) => {
    const barra = el("i");
    barra.style.height = Math.max(0, (100 * f.valor) / tope) + "%";
    return el("div", { role: "listitem", title: `${f.nombre}: ${numeroLegible(f.valor)}`, ariaLabel: `${f.nombre}: ${numeroLegible(f.valor)}` },
      el("b", { textContent: f.valor ? numeroLegible(f.valor) : "" }), el("span", { className: "carril" }, barra), el("small", { textContent: f.nombre }));
  })), ...avisos.map(nota));
}

// La dona: hasta 8 colores en orden fijo (--dona-1…8); lo que sobra se junta en «Otros». La leyenda lleva el número.
const COLORES = 8;
function dona(filas) {
  const positivas = filas.filter((f) => f.valor > 0);
  const caben = (f) => f.lugar < (positivas.some((x) => x.lugar >= COLORES) ? COLORES - 1 : COLORES);
  const resto = positivas.filter((f) => !caben(f)).reduce((n, f) => n + f.valor, 0);
  const partes = [...positivas.filter(caben).map((f) => ({ ...f, color: `var(--dona-${f.lugar + 1})` })),
    ...(resto ? [{ nombre: "Otros", valor: resto, color: "var(--tenue)" }] : [])];
  const total = partes.reduce((n, p) => n + p.valor, 0);
  const negativas = filas.filter((f) => f.valor < 0).length;
  const aviso = negativas ? nota(`${negativas === 1 ? "1 grupo negativo no se muestra" : `${negativas} grupos negativos no se muestran`} en la dona.`) : "";
  if (!total) return aviso || nota("No hay nada que repartir.");
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 44 44");
  svg.setAttribute("aria-hidden", "true");
  let desde = 0;
  for (const p of partes) {
    const largo = (100 * p.valor) / total, c = document.createElementNS(NS, "circle");
    for (const [k, v] of [["cx", 22], ["cy", 22], ["r", 17], ["pathLength", 100], ["stroke-dasharray", `${Math.max(0.5, largo - (partes.length > 1 ? 1.2 : 0))} 100`], ["stroke-dashoffset", -desde]]) c.setAttribute(k, v);
    c.style.stroke = p.color;
    const t = document.createElementNS(NS, "title");
    t.textContent = `${p.nombre}: ${numeroLegible(p.valor)}`;
    c.append(t);
    svg.append(c);
    desde += largo;
  }
  return el("div", { className: "dona-bloque" }, aviso, el("div", { className: "aro-dona" }, svg, el("b", { textContent: numeroLegible(total) })),
    el("ul", {}, ...partes.map((p) => {
      const punto = el("i");
      punto.style.background = p.color;
      return el("li", {}, punto, el("span", { textContent: p.nombre }), el("b", { textContent: numeroLegible(p.valor) }));
    })));
}

export function grafico(cosas, { s, todas }) {
  const g = graficoDe(s, columnasDe(todas, tipoDe));
  if (g.tipo === "tiempo") return columnas(enElTiempo(cosas, g), g.por);
  const filas = porColumna(cosas, todas, g);
  return g.tipo === "dona" ? dona(filas) : barras(filas);
}
