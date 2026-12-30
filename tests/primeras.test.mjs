// Los planes no se veían: quedaban debajo de todas las cosas de «Te espera».
import test from "node:test";
import assert from "node:assert/strict";
import { primeras, A_LA_VISTA } from "../docs/js/pendientes-datos.js";

const lista = (n) => Array.from({ length: n }, (_, i) => ({ k: `c${i}` }));

test("en el gestor quedan a la vista solo las primeras cosas", () => {
  assert.equal(primeras(lista(15)).length, A_LA_VISTA);
  assert.equal(primeras(lista(15), true).length, 15);
  assert.equal(primeras(lista(A_LA_VISTA + 1)).length, A_LA_VISTA + 1, "por una sola de más no se recorta");
  assert.equal(primeras(lista(15), false, "c9").length, 15, "la que tiene su tarjeta abierta no se esconde");
  assert.equal(primeras(lista(15), false, "c1").length, A_LA_VISTA);
});
