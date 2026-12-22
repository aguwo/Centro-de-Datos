// Paso 289: las pestañitas con los archivos que usó Martita.
import { test } from "node:test";
import assert from "node:assert/strict";
import { archivosDe, repartir, agrupar } from "../docs/js/archivos-usados.js";

test("notas con su título, y archivos del servidor con solo el nombre", () => {
  const [a, b, c] = archivosDe({ archivos: [{ id: "1", titulo: "Wiki 4", tipo: "nota" }, { id: "2", titulo: "Plan", cambio: true }, { ruta: "/srv/servidor/README.md" }] });
  assert.deepEqual([a.id, a.nombre, a.detalle], ["1", "Wiki 4", "Leyó: Wiki 4"]);
  assert.deepEqual([b.cambio, b.detalle], [true, "Cambió: Plan"]);
  assert.deepEqual([c.ruta, c.nombre, c.id], ["/srv/servidor/README.md", "README.md", undefined]);
});

test("sin archivos (los mensajes de antes) o con datos raros no se cae, y hay tope", () => {
  for (const d of [undefined, null, {}, { archivos: null }, { archivos: "x" }, { archivos: [null, {}, { id: 3, titulo: "a" }, { ruta: "x" }] }]) assert.deepEqual(archivosDe(d), []);
  assert.equal(archivosDe({ archivos: Array.from({ length: 20 }, (_, i) => ({ id: `${i}`, titulo: "a" })) }).length, 20);
});

const de = (n, extra) => archivosDe({ archivos: Array.from({ length: n }, (_, i) => ({ id: `${JSON.stringify(extra)}${i}`, titulo: "a", ...extra })) });
test("paso 292: hasta tres a la vista; lo que solo encontró, plegado salvo que no haya abierto nada", () => {
  assert.equal(de(1, { visto: true })[0].detalle, "Encontró: a");
  const cuantos = (u) => { const r = repartir(u); return [r.aLaVista.length, r.plegados.length]; };
  assert.deepEqual(cuantos([...de(2), ...de(4, { visto: true })]), [2, 4]);
  assert.deepEqual(cuantos(de(8, { cambio: true })), [3, 5]);
  assert.deepEqual(cuantos(de(5, { visto: true })), [3, 2]);
  assert.deepEqual(repartir([]), { aLaVista: [], plegados: [] });
});

test("paso 292: la lista completa va por grupos, cada nota en uno solo y sin grupos vacíos", () => {
  const g = agrupar([...de(2, { visto: true }), ...de(1), ...de(3, { cambio: true })]);
  assert.deepEqual(g.map(([n, x]) => [n, x.length]), [["Guardó", 3], ["Leyó", 1], ["Encontró al buscar", 2]]);
  assert.deepEqual(agrupar(de(1)).map(([n]) => n), ["Leyó"]);
});
