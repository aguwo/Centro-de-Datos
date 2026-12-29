// Paso 251 (Fase 1, B2b, «Decisión 2026-12-08: elegir la forma con dibujos y grilla tipo widgets»): la página es una
// grilla de bloques que fluye, como los widgets del celular. Sin DOM: se prueba en tests/grilla.test.mjs.
//
// No se guardan posiciones: cada bloque tiene ancho (1–4) y alto (1–3), y su lugar sale del orden de la lista,
// llenando de arriba a la izquierda el primer hueco donde cabe (first-fit). Es lo mismo que hace el CSS con
// grid-auto-flow: row dense (.cuerpo-pagina), así que aquí solo se calcula para arrastrar: adónde caería un bloque.
// En el celular la grilla tiene 2 columnas y el orden es el mismo: lo que está arriba en el PC sigue arriba.
import { anchoDe, altoDe, MINIMO } from "./resumenes.js";

export const ALTO_MAXIMO = 3;

// Cuántas columnas ocupa un bloque en una grilla de `cols` columnas. En la de 2 (celular), ancho 1–2 es la mitad y
// 3–4 todo; tabla, tablero y calendario van siempre a todo el ancho (a la mitad no se leen). Un bloque programado, desde 2:
// a la mitad de un teléfono quedan unos 110 px y se corta; el de ancho 1 (un número) sí va a la mitad.
export function anchoEn(cols, s) {
  const w = anchoDe(s);
  if (cols >= 4) return Math.min(w, cols);
  if (s.programado && w >= 2) return cols;
  return Math.min(cols, Math.max(Math.ceil(w / 2), MINIMO[s.como] ?? 1));
}
export const medidaEn = (cols, s) => ({ w: anchoEn(cols, s), h: altoDe(s) });

// [{ w, h }] → [{ x, y, w, h }] en celdas, en el mismo orden.
export function acomodar(medidas, cols) {
  const ocupado = [];
  const libre = (x, y, w, h) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (ocupado[j]?.[i]) return false;
    return true;
  };
  return medidas.map(({ w: ancho, h }) => {
    const w = Math.min(ancho, cols);
    for (let y = 0; ; y++) for (let x = 0; x <= cols - w; x++) {
      if (!libre(x, y, w, h)) continue;
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) (ocupado[j] ||= [])[i] = true;
      return { x, y, w, h };
    }
  });
}
export const filasDe = (lugares) => Math.max(0, ...lugares.map((p) => p.y + p.h));

// Arrastrando el bloque i: prueba cada lugar posible en la lista y elige el que deja su esquina de arriba a la
// izquierda más cerca de donde está ahora (punto, en celdas; puede tener decimales). Devuelve el índice nuevo.
export function mejorLugar(medidas, i, punto, cols) {
  const yo = medidas[i], resto = medidas.filter((_, k) => k !== i);
  let mejor = { d: Infinity, j: i };
  for (let j = 0; j <= resto.length; j++) {
    const p = acomodar([...resto.slice(0, j), yo, ...resto.slice(j)], cols)[j];
    const d = Math.hypot(p.x - punto.x, p.y - punto.y);
    if (d < mejor.d - 1e-9) mejor = { d, j };
  }
  return mejor.j;
}

export const mover = (lista, i, j) => {
  const nueva = [...lista];
  nueva.splice(j, 0, ...nueva.splice(i, 1));
  return nueva;
};

// Estirar desde la esquina: el tamaño de antes más lo que se corrió el puntero (en celdas), ajustado a la grilla y a
// los mínimos de su forma. corto: quiso achicarlo más que su mínimo de ancho (para avisarlo).
export function estirar({ w, h }, dx, dy, cols, como) {
  const minimo = Math.min(MINIMO[como] ?? 1, cols);
  const quiere = Math.round(w + dx), alto = Math.round(h + dy);
  return {
    w: Math.min(cols, Math.max(minimo, quiere)),
    h: Math.min(ALTO_MAXIMO, Math.max(MINIMO[como] ?? 1, alto)),
    corto: quiere < minimo,
  };
}

// El cambio que se guarda después de estirar en una grilla de `cols`. En la del celular (2), el ancho se traduce
// a los 4 del PC solo si cambió: si no, el del PC queda como estaba.
export function cambioDeTamano(s, { w, h }, cols) {
  const cambio = { alto: h };
  if (cols >= 4) cambio.ancho = w;
  else if (w !== anchoEn(cols, s)) cambio.ancho = w === cols ? 4 : s.programado ? 1 : 2; // uno programado va a la mitad solo con ancho 1
  return cambio;
}

// El alto de un bloque programado sale de su contenido y el guardado es solo un mínimo: si cambió nada más que el ancho, no se guarda.
export function sinAltoIgual(s, { alto, ...resto }, igual) { return s.programado && igual ? resto : { alto, ...resto }; }

// Cuántas filas ocupa un bloque programado para que su contenido (px, con título y bordes) se vea entero. Lo que no cabe en
// ENTERO filas es una lista larga (muchas transacciones): esa ocupa LARGA y se desliza por dentro.
export const ENTERO = 10, LARGA = 6;
export function filasPara(px, { fila, gap, minimo = 1 }) {
  const n = Math.ceil((px + gap) / (fila + gap));
  return Math.max(minimo, n > ENTERO ? LARGA : n);
}

// Con el teclado: Mayús + flechas cambian el tamaño de a una celda.
export function tamanoConTecla(s, tecla, cols) {
  const { w, h } = medidaEn(cols, s);
  const dx = { ArrowRight: 1, ArrowLeft: -1 }[tecla] ?? 0, dy = { ArrowDown: 1, ArrowUp: -1 }[tecla] ?? 0;
  const nuevo = estirar({ w, h }, dx, dy, cols, s.como);
  if (nuevo.w === w && nuevo.h === h) return null;
  return sinAltoIgual(s, cambioDeTamano(s, nuevo, cols), nuevo.h === h);
}
