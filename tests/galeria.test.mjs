// Paso 343: los bloques listos de la galería. Lo que pide cada uno tiene que ser lo que usa su código, ni más ni menos.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { GALERIA, manifiestoDe, nombreLibre } from "../docs/js/galeria-datos.js";
import { revisarManifiesto, LIMITES } from "../docs/js/manifiesto.js";

const carpeta = new URL("../docs/bloques/galeria/", import.meta.url);
test("cada bloque de la galería se puede guardar y pide justo lo que usa", () => {
  assert.deepEqual(readdirSync(carpeta).sort(), GALERIA.map((b) => b.id + ".js").sort());
  for (const b of GALERIA) {
    const codigo = readFileSync(new URL(b.id + ".js", carpeta), "utf8");
    assert.ok(revisarManifiesto(manifiestoDe(b)).ok, b.id);
    assert.ok(Buffer.byteLength(codigo) <= LIMITES.codigo, b.id);
    const usa = [...codigo.matchAll(/centro\.(leer|cambiar|anotar)\("(nodos:|registros:)?(\w+)"/g)]
      .map(([, op, que, cual]) => (op === "leer" ? `leer:${que}${cual}` : `${op}:${op === "anotar" ? "registros" : "nodos"}:${cual}`));
    assert.deepEqual([...new Set(usa)].sort(), [...b.permisos].sort(), b.id);
  }
});
test("la copia no repite nombre", () => {
  assert.equal(nombreLibre("Gastos", []), "Gastos");
  assert.equal(nombreLibre("Gastos", ["Gastos", "Gastos 2"]), "Gastos 3");
});
