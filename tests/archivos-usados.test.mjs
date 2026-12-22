// Paso 289: las pestañitas con los archivos que usó Martita.
import { test } from "node:test";
import assert from "node:assert/strict";
import { archivosDe } from "../docs/js/archivos-usados.js";

test("notas con su título, y archivos del servidor con solo el nombre", () => {
  const [a, b, c] = archivosDe({ archivos: [{ id: "1", titulo: "Wiki 4", tipo: "nota" }, { id: "2", titulo: "Plan", cambio: true }, { ruta: "/srv/servidor/README.md" }] });
  assert.deepEqual([a.id, a.nombre, a.detalle], ["1", "Wiki 4", "Leyó: Wiki 4"]);
  assert.deepEqual([b.cambio, b.detalle], [true, "Cambió: Plan"]);
  assert.deepEqual([c.ruta, c.nombre, c.id], ["/srv/servidor/README.md", "README.md", undefined]);
});

test("sin archivos (los mensajes de antes) o con datos raros no se cae, y hay tope", () => {
  for (const d of [undefined, null, {}, { archivos: null }, { archivos: "x" }, { archivos: [null, {}, { id: 3, titulo: "a" }, { ruta: "x" }] }]) assert.deepEqual(archivosDe(d), []);
  assert.equal(archivosDe({ archivos: Array.from({ length: 20 }, (_, i) => ({ id: `${i}`, titulo: "a" })) }).length, 8);
});
