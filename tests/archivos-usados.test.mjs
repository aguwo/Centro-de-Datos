// Paso 289: las pestañitas con los archivos que usó Martita.
import { test } from "node:test";
import assert from "node:assert/strict";
import { archivosDe, repartir } from "../docs/js/archivos-usados.js";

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

test("paso 291: lo abierto a la vista y lo que solo encontró, plegado; si no abrió nada, se ven tres", () => {
  const de = (n, visto) => archivosDe({ archivos: Array.from({ length: n }, (_, i) => ({ id: `${visto}${i}`, titulo: "a", visto })) });
  assert.equal(de(1, true)[0].detalle, "Encontró: a");
  const r = repartir([...de(2, false), ...de(4, true)]);
  assert.deepEqual([r.aLaVista.length, r.plegados.length], [2, 4]);
  const s = repartir(de(5, true));
  assert.deepEqual([s.aLaVista.length, s.plegados.length], [3, 2]);
  assert.deepEqual(repartir([]), { aLaVista: [], plegados: [] });
});
