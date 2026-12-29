// Paso 251: la página como grilla de widgets (grilla.js): tamaños, acomodo first-fit, adónde cae lo que arrastras,
// estirar con mínimos, y que alto y la fila vieja se guarden y se lean bien (limpiarSecciones).
import test from "node:test";
import assert from "node:assert/strict";
import { anchoEn, medidaEn, acomodar, filasDe, mejorLugar, mover, estirar, cambioDeTamano, tamanoConTecla, filasPara, sinAltoIgual } from "../docs/js/grilla.js";
import { anchoDe, altoDe } from "../docs/js/resumenes.js";
import { limpiarSecciones } from "../docs/js/vista-carpeta.js";

test("el tamaño de siempre de cada forma y sus mínimos", () => {
  assert.deepEqual(["numero", "anillo", "grafico", "lista", "tarjetas", "tabla", "tablero", "calendario"].map((como) => [anchoDe({ como }), altoDe({ como })]),
    [[1, 1], [1, 1], [2, 2], [4, 2], [4, 2], [4, 3], [4, 3], [4, 3]]);
  // Tabla, tablero y calendario no bajan de 2 × 2, aunque lo guardado diga menos.
  assert.deepEqual(medidaEn(4, { como: "tabla", ancho: 1, alto: 1 }), { w: 2, h: 2 });
  assert.deepEqual(medidaEn(4, { como: "lista", ancho: 1, alto: 1 }), { w: 1, h: 1 });
});

test("en el celular (2 columnas): ancho 1–2 es la mitad, 3–4 todo, y tabla, tablero y calendario siempre todo", () => {
  assert.deepEqual([1, 2, 3, 4].map((ancho) => anchoEn(2, { como: "lista", ancho })), [1, 1, 2, 2]);
  assert.deepEqual(["tabla", "tablero", "calendario"].map((como) => anchoEn(2, { como, ancho: 2 })), [2, 2, 2]);
  assert.equal(anchoEn(4, { como: "lista", ancho: 3 }), 3);
});

test("acomodar llena de arriba a la izquierda el primer hueco donde cabe, en orden", () => {
  const lugares = acomodar([{ w: 1, h: 1 }, { w: 1, h: 1 }, { w: 2, h: 2 }, { w: 2, h: 2 }, { w: 1, h: 1 }], 4);
  assert.deepEqual(lugares, [{ x: 0, y: 0, w: 1, h: 1 }, { x: 1, y: 0, w: 1, h: 1 }, { x: 2, y: 0, w: 2, h: 2 },
    { x: 0, y: 1, w: 2, h: 2 }, { x: 2, y: 2, w: 1, h: 1 }]);
  assert.equal(filasDe(lugares), 3);
  // Más ancho que la grilla: ocupa lo que hay.
  assert.deepEqual(acomodar([{ w: 4, h: 1 }], 2), [{ x: 0, y: 0, w: 2, h: 1 }]);
});

test("arrastrar: cae en el lugar que queda más cerca del puntero", () => {
  const m = [{ w: 1, h: 1 }, { w: 1, h: 1 }, { w: 2, h: 1 }];
  assert.equal(mejorLugar(m, 0, { x: 0, y: 0 }, 4), 0); // sin moverse, queda donde estaba
  assert.equal(mejorLugar(m, 0, { x: 1.2, y: 0 }, 4), 1); // un poco a la derecha: cambia con el de al lado
  assert.equal(mejorLugar(m, 0, { x: 3, y: 0.1 }, 4), 2); // al final de la fila
  assert.equal(mejorLugar(m, 2, { x: 0, y: 0 }, 4), 0); // el ancho al principio
  assert.deepEqual(mover(["a", "b", "c"], 0, 2), ["b", "c", "a"]);
  assert.deepEqual(mover(["a", "b", "c"], 2, 0), ["c", "a", "b"]);
});

test("estirar se ajusta a la grilla y respeta los mínimos", () => {
  assert.deepEqual(estirar({ w: 1, h: 1 }, 1.4, 0.6, 4, "lista"), { w: 2, h: 2, corto: false });
  assert.deepEqual(estirar({ w: 2, h: 2 }, 9, 9, 4, "lista"), { w: 4, h: 3, corto: false });
  assert.deepEqual(estirar({ w: 2, h: 2 }, -1, -1, 4, "tabla"), { w: 2, h: 2, corto: true });
  assert.deepEqual(estirar({ w: 2, h: 2 }, -1, -1, 4, "numero"), { w: 1, h: 1, corto: false });
});

test("lo que se guarda al cambiar el tamaño, en el PC, en el celular y con el teclado", () => {
  assert.deepEqual(cambioDeTamano({ como: "lista", ancho: 3 }, { w: 2, h: 1 }, 4), { alto: 1, ancho: 2 });
  // En el celular, si el ancho no cambió, el del PC queda igual.
  assert.deepEqual(cambioDeTamano({ como: "lista", ancho: 3 }, { w: 2, h: 3 }, 2), { alto: 3 });
  assert.deepEqual(cambioDeTamano({ como: "lista", ancho: 3 }, { w: 1, h: 2 }, 2), { alto: 2, ancho: 2 });
  assert.deepEqual(cambioDeTamano({ como: "lista", ancho: 1 }, { w: 2, h: 2 }, 2), { alto: 2, ancho: 4 });
  assert.deepEqual(tamanoConTecla({ como: "lista", ancho: 2, alto: 2 }, "ArrowRight", 4), { alto: 2, ancho: 3 });
  assert.deepEqual(tamanoConTecla({ como: "lista", ancho: 2, alto: 2 }, "ArrowDown", 4), { alto: 3, ancho: 2 });
  assert.equal(tamanoConTecla({ como: "tabla", ancho: 2, alto: 2 }, "ArrowLeft", 4), null); // ya está en su mínimo
  assert.equal(tamanoConTecla({ como: "lista", ancho: 4, alto: 3 }, "ArrowRight", 4), null);
});

test("alto se guarda y se lee; la fila que se desliza pasa a ser tarjetas de alto 1", () => {
  assert.deepEqual(limpiarSecciones([{ muestra: "todo", como: "lista", ancho: 2, alto: 3 }]), [{ muestra: "todo", como: "lista", ancho: 2, alto: 3 }]);
  assert.deepEqual(limpiarSecciones([{ muestra: "todo", como: "lista", alto: 4 }, { muestra: "todo", como: "lista", alto: "2" }]),
    [{ muestra: "todo", como: "lista" }, { muestra: "todo", como: "lista" }]);
  assert.deepEqual(limpiarSecciones([{ muestra: "archivos", como: "fila" }]), [{ muestra: "archivos", como: "tarjetas", alto: 1 }]);
  assert.deepEqual(limpiarSecciones([{ muestra: "archivos", como: "fila", alto: 2 }]), [{ muestra: "archivos", como: "tarjetas", alto: 2 }]);
});

test("en el celular, un bloque programado va entero desde ancho 2 y a la mitad con ancho 1", () => {
  assert.deepEqual([1, 2, 3, 4].map((ancho) => anchoEn(2, { programado: "x", ancho })), [1, 2, 2, 2]);
  assert.equal(anchoEn(4, { programado: "x", ancho: 2 }), 2);
  const s = { programado: "x", ancho: 4, alto: 2 }, chico = { ...s, ...cambioDeTamano(s, { w: 1, h: 2 }, 2) };
  assert.equal(anchoEn(2, chico), 1); // achicarlo en el celular se nota
  assert.equal(anchoEn(2, { ...chico, ...cambioDeTamano(chico, { w: 2, h: 2 }, 2) }), 2);
});

test("un bloque programado ocupa lo que su contenido, y una lista larga se desliza", () => {
  const g = { fila: 120, gap: 12 };
  assert.deepEqual([100, 120, 121, 252, 1308, 1309, 8000].map((px) => filasPara(px, g)), [1, 1, 2, 2, 10, 6, 6]);
  assert.equal(filasPara(100, { ...g, minimo: 3 }), 3); // el tamaño que le dio la persona es el mínimo
  assert.deepEqual(sinAltoIgual({ programado: "x" }, { ancho: 2, alto: 2 }, true), { ancho: 2 }); // solo cambió el ancho
  assert.deepEqual(tamanoConTecla({ programado: "x", ancho: 2 }, "ArrowRight", 4), { ancho: 3 });
});
