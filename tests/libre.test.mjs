// Los bloques libres (docs/js/libre-datos.js): lo que se guarda, los lugares, las guías y la columna del celular.
import { test } from "node:test";
import assert from "node:assert/strict";
import { limpiarSecciones, conCambio } from "../docs/js/vista-carpeta.js";
import { correrPartes, lugaresDe, movido, estirado, conCapa, encimaDe, hueco, ordenCelular, ordenAlSoltar, vaLibre, aLugar, enPx, idDe, copiaPara, fondoDeFabrica } from "../docs/js/libre-datos.js";

const L = (x, y, w, h, z = 1) => ({ x, y, w, h, z });

test("lo de antes no cambia, y lo libre se guarda en un programado y en una receta", () => {
  const vieja = [{ programado: "a", ancho: 2, alto: 1 }, { muestra: "todo", como: "lista", ancho: 4 }];
  assert.deepEqual(limpiarSecciones(vieja), vieja);
  assert.equal(vaLibre(vieja, false) || vaLibre(vieja, true), false);
  const mas = { lugar: L(0.25, 40, 0.5, 200, 3), cel: { orden: 2, alto: 180 }, apariencia: { nombre: "Mío", color: "azul", fondo: "vidrio", borde: true, titulo: false } };
  const nueva = [{ programado: "a", ancho: 2, copia: 2, ...mas }, { muestra: "todo", como: "lista", ...mas }];
  assert.deepEqual(limpiarSecciones(JSON.parse(JSON.stringify(nueva))), nueva);
});

test("lo libre que no se entiende se salta, sin perder el bloque", () => {
  const [a, b, c] = limpiarSecciones([{ programado: "a", copia: 1, lugar: { x: "0", y: 0, w: 1, h: 100 }, cel: { orden: "x" }, apariencia: { color: "red", fondo: "humo", borde: 1, nombre: "  " } },
    { programado: "b", lugar: { x: 0.9, y: -5, w: 0.4, h: 1e9, z: -3 } }, { programado: "c", lugar: { x: NaN, y: 0, w: 1, h: 100 }, cel: 3, apariencia: [] }]);
  assert.deepEqual([a, c], [{ programado: "a" }, { programado: "c" }]);
  assert.deepEqual(b.lugar, L(0.6, 0, 0.4, 5000, 1)); // nunca se sale de la página
});

test("un bloque sin lugar en una página libre queda debajo de todo, sin tapar", () => {
  const s = [{ programado: "a", lugar: L(0, 0, 1, 300) }, { programado: "b", ancho: 2, alto: 1 }, { programado: "c", ancho: 2, alto: 1 }, { programado: "d", lugar: L(0, 320, 0.5, 100) }];
  const l = lugaresDe(s);
  assert.deepEqual([l[0], l[3]], [s[0].lugar, s[3].lugar]);
  assert.ok(l[1].y === 440 && l[2].y === 440 && l[2].x === 0.5);
  for (let i = 0; i < 4; i++) assert.equal(encimaDe(l, i), null);
});

test("lo que va en todas las partes, si está antes, sigue arriba y baja a los demás", () => {
  const l = lugaresDe([{ muestra: "todo", como: "lista", ancho: 4, alto: 1 }, { programado: "a", lugar: L(0, 0, 1, 200) }, { programado: "b", ancho: 4, alto: 1 }]);
  assert.deepEqual(l.map((x) => x.y), [0, 132, 352]);
});

test("mover: no se sale, se pega a 6 px y sin guías queda justo ahí", () => {
  const r = { x: 100, y: 100, w: 200, h: 100 }, otro = { x: 500, y: 0, w: 300, h: 260 };
  assert.deepEqual(movido(r, -999, -999, { ancho: 1000 }).r, { x: 0, y: 0, w: 200, h: 100 });
  assert.equal(movido(r, 9999, 0, { ancho: 1000 }).r.x, 800);
  assert.equal(movido(r, 0, 5000, { ancho: 1000 }).r.y, 5100);
  assert.equal(movido(r, 176, 0, { ancho: 1000, otros: [otro], iman: 6 }).r.x, 280); // a 20 px del de al lado
  assert.equal(movido(r, 176, 0, { ancho: 1000, otros: [otro] }).r.x, 276);
});

test("estirar: el lado contrario no se mueve, y no baja del mínimo ni sale de la página", () => {
  const r = { x: 100, y: 100, w: 200, h: 100 };
  assert.deepEqual(estirado(r, "nw", -50, -20, { ancho: 1000 }).r, { x: 50, y: 80, w: 250, h: 120 });
  assert.deepEqual(estirado(r, "w", 900, 0, { ancho: 1000 }).r, { x: 228, y: 100, w: 72, h: 100 });
  assert.deepEqual(estirado(r, "se", -900, -900, { ancho: 1000 }).r, { x: 100, y: 100, w: 72, h: 48 });
  assert.equal(estirado(r, "e", 5000, 0, { ancho: 1000 }).r.w, 900);
});

test("las capas: al frente, atrás y a quién tapa", () => {
  const l = [L(0, 0, 0.5, 100, 1), L(0.1, 10, 0.5, 100, 2), L(0.2, 20, 0.5, 100, 7)];
  assert.deepEqual(conCapa(l, 0, true).map((x) => x.z), [3, 1, 2]);
  assert.deepEqual(conCapa(l, 2, false).map((x) => x.z), [2, 3, 1]);
  assert.equal(encimaDe(l, 0).i, 1);
  assert.equal(encimaDe(l, 2), null);
});

test("el primer hueco donde cabe", () => {
  assert.deepEqual(hueco([{ x: 0, y: 0, w: 400, h: 200 }], 300, 100, 1000), { x: 420, y: 0 });
  assert.deepEqual(hueco([{ x: 0, y: 0, w: 1000, h: 200 }], 300, 100, 1000), { x: 0, y: 220 });
});

test("el celular: por filas mientras no lo ordenes; después, tu orden y lo nuevo al final", () => {
  const s = [{ lugar: L(0.5, 10, 0.4, 100) }, { lugar: L(0, 30, 0.4, 100) }, { lugar: L(0, 200, 1, 100) }];
  assert.deepEqual(ordenCelular(s), [1, 0, 2]);
  assert.deepEqual(ordenCelular([{ ...s[0], cel: { orden: 1 } }, s[1], { ...s[2], cel: { orden: 0 } }]), [2, 0, 1]);
  assert.deepEqual(ordenCelular([{ ancho: 4 }, { ancho: 1 }]), [0, 1]);
  assert.deepEqual(ordenAlSoltar([0, 1, 2], [100, 100, 100], 0, 80), [1, 0, 2]);
});

test("guardar en partes del ancho no corre el bloque, y duplicar da otra copia", () => {
  const r = { x: 333, y: 41, w: 217, h: 99 }, q = enPx(aLugar(r, 1163), 1163);
  for (const k of ["x", "y", "w", "h"]) assert.ok(Math.abs(q[k] - r[k]) < 0.05);
  const s = [{ programado: "a" }, { programado: "a", copia: 2 }];
  assert.equal(copiaPara(s, "a"), 3);
  assert.notEqual(idDe(s[0]), idDe(s[1]));
  assert.deepEqual(conCambio([{ programado: "a", apariencia: {} }], 0, { apariencia: null }), [{ programado: "a" }]);
});

test("el selector es uno para todas las subpáginas: donde lo dejes, las demás le hacen espacio", () => {
  const sel = { programado: "selector-paginas", ancho: 4, alto: 1 }, l = (x, y, w, h) => ({ x, y, w, h, z: 1 });
  const viejas = [sel, { programado: "a", parte: "gastos", lugar: l(0, 0, 1, 200) }, { programado: "b", parte: "ahorro", lugar: l(0, 0, 1, 200) }];
  const con = (lugar) => correrPartes([{ ...sel, lugar }, ...viejas.slice(1)], viejas, "gastos", 1)[2].lugar.y;
  assert.equal(con(l(0, 0, 1, 120)), 132); // como se veía
  assert.equal(con(l(0, 0, 1, 300)), 320); // más alto: baja
  assert.equal(con(l(0, 0, 1, 60)), 72); // más bajo: sube
  assert.equal(con(l(0, 900, 1, 120)), 132); // abajo de todo: no lo topa
  // Solo el selector tiene lugar: los demás van en la grilla, sin quedar debajo.
  const [s, x] = lugaresDe([{ ...sel, lugar: l(0, 0, 1, 300) }, { programado: "c", ancho: 2, alto: 1 }]);
  assert.equal(s.y, 0); assert.equal(x.y, 320);
});

test("con el selector movido, lo que va en todas las partes sigue arriba", () => {
  const sel = { programado: "selector-paginas", lugar: { x: 0, y: 0, w: 1, h: 120, z: 1 } };
  const l = lugaresDe([sel, { programado: "comun", ancho: 4, alto: 1 }, { programado: "a", parte: "gastos", lugar: { x: 0, y: 132, w: 1, h: 200, z: 2 } }]);
  assert.deepEqual(l.map((x) => x.y), [0, 132, 264]);
});

test("de fábrica los programados van en vidrio, y «Liso» elegido se guarda", () => {
  assert.equal(fondoDeFabrica({ programado: "a" }), "vidrio");
  assert.equal(fondoDeFabrica({ programado: "selector-paginas" }), "liso");
  assert.equal(fondoDeFabrica({ muestra: "todo", como: "lista" }), "liso");
  const [a] = limpiarSecciones([{ programado: "a", apariencia: { fondo: "liso" } }]);
  assert.deepEqual(a.apariencia, { fondo: "liso" });
});
