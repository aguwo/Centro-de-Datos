import { enSusLugares } from "../docs/js/vista-carpeta.js";
import { conPestanaDeSiempre, datoDe } from "../docs/js/subpaginas-datos.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { tipoDe, madreDe, subpaginasDe, caminoCon, limpiarLienzo, repartir, conLugares, verTodo, acercar, enDireccion, conPestana, deFija, fijaDe, LADO, AIRE } from "../docs/js/subpaginas-datos.js";

const D = (o) => new Map(Object.entries(o));

test("una página sin nada guardado es normal, y cada pestaña lleva su propio tipo", () => {
  const d = D({ "modo-pagina:apartado:salud/dieta": [{ tipo: "lienzo" }], "modo-pagina:a": [{ tipo: "raro" }], "modo-pagina:b": [{ tipo: "fija" }] });
  assert.equal(tipoDe(d, "a"), "normal");
  assert.equal(tipoDe(d, "b"), "fija");
  assert.equal(tipoDe(d, "apartado:salud"), "normal");
  assert.equal(tipoDe(d, conPestana(deFija("salud"), enDireccion("Dieta"))), "lienzo");
  assert.equal(fijaDe("apartado:salud/dieta"), "salud");
  assert.equal(fijaDe("a"), null);
  assert.equal(enDireccion("Hábitos y más"), "habitos-y-mas");
});

test("las subpáginas: de quién son, en qué orden y su camino", () => {
  const d = D({ "subpagina:s2": [{ de: "p", n: 2 }], "subpagina:s1": [{ de: "p", n: 1 }], "subpagina:f": [{ de: "apartado:salud", n: 1 }], "subpagina:n": [{ de: "s1", n: 1 }], "subpagina:yo": [{ de: "yo" }] });
  assert.deepEqual(subpaginasDe(d, "p"), ["s1", "s2"]);
  assert.equal(madreDe(d, "yo"), null);
  const con = { disposiciones: d, padreDe: (x) => ({ s2: "otra", hija: "f", suelta: "otra" })[x] ?? null, esPagina: (x) => x === "p" };
  assert.deepEqual(caminoCon("s2", con), ["p", "s2"], "aunque su carpeta se haya movido");
  assert.deepEqual(caminoCon("n", con), ["p", "s1", "n"]);
  assert.deepEqual(caminoCon("hija", con), ["f", "hija"], "la de una página fija parte en ella");
  assert.equal(caminoCon("suelta", con), null);
});

test("el lienzo parte como la página normal, respeta lo puesto y no tapa con lo nuevo", () => {
  const cosas = [{ k: "a", cols: 2, h: 200 }, { k: "b", cols: 2, h: 100 }, { k: "c", cols: 2, h: 50 }];
  const [a, b, c] = repartir(cosas, []);
  assert.deepEqual([a.x, a.y, a.w], [0, 0, 2 * LADO + AIRE]);
  assert.equal(b.x, 2 * (LADO + AIRE));
  assert.deepEqual([c.x, c.y], [b.x, 100 + AIRE]);
  const [, nuevo] = repartir(cosas.slice(0, 2), [{ k: "a", x: 500, y: -40, w: 300, h: 300 }]);
  assert.deepEqual([nuevo.x, nuevo.y], [500, 260 + AIRE]);
});

test("lo guardado del lienzo se revisa, y lo que hoy no se ve conserva su lugar", () => {
  assert.deepEqual(limpiarLienzo([{ k: "a", x: 1.4, y: 2, w: 10, h: 9e9 }, { k: "a", x: 0, y: 0, w: 200, h: 200 }, { k: "b", x: NaN, y: 0, w: 1, h: 1 }, null]), [{ k: "a", x: 1, y: 2, w: 160, h: 4000 }]);
  assert.deepEqual(limpiarLienzo("x"), []);
  const l = (k) => ({ k, x: 0, y: 0, w: 200, h: 200 });
  assert.deepEqual(conLugares([l("ido"), l("a"), l("b")], [l("a"), l("b")], "a").map((x) => x.k), ["ido", "b", "a"]);
});

test("la cámara: ver todo cabe y acercar deja quieto el punto", () => {
  const c = verTodo([{ x: -1000, y: 0, w: 3000, h: 500 }], 1000, 800);
  assert.ok(-1000 * c.z + c.x >= 0 && 2000 * c.z + c.x <= 1000);
  const d = acercar({ x: 10, y: 20, z: 1 }, 2, 110, 120);
  assert.deepEqual(d, { z: 2, x: -90, y: -80 });
});

test("editar una parte no toca las otras", () => {
  assert.deepEqual(enSusLugares(["g1", "a1", "g2", "a2", "a3"], [4, 1, 3]), ["g1", "a3", "g2", "a1", "a2"]);
  const de = [{ bloque: "Gastos" }, { widgets: ["a"] }, { bloque: "Ahorro" }, { widgets: ["b"] }];
  const tuya = [{ bloque: "Gastos" }, { widgets: ["x"] }, { bloque: "Ahorro" }, { widgets: ["y"] }];
  assert.deepEqual(conPestanaDeSiempre(tuya, de, "ahorro"), [tuya[0], tuya[1], de[2], de[3]]);
});

test("la tarjeta de una subpágina dice lo que tiene, no de qué tipo es", () => {
  const t = (estado) => ({ tipos: { clave: "tarea" }, estado }), nota = { tipos: { clave: "nota" } };
  assert.deepEqual(datoDe([t("Hecho"), t("Por hacer"), nota]), { dato: "1 por hacer", detalle: "1 de 2 hechas", avance: 0.5 });
  assert.equal(datoDe([t("Hecho")]).dato, "Todo hecho");
  assert.equal(datoDe([nota]).dato, "1 cosa");
  assert.equal(datoDe([], 3).dato, "3 bloques");
  assert.equal(datoDe([]).dato, "Vacía");
});
