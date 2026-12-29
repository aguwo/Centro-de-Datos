// Paso 5 del gestor: cinco estados a la vista y «Listo para partir» aparte de «Te toca».
import { test } from "node:test";
import assert from "node:assert/strict";
import { ESTADO, aCinco } from "../docs/js/estados.js";
import { esParaPartir } from "../docs/js/pendientes-datos.js";

test("a primera vista hay cinco estados", () => {
  const vistos = new Set(Object.keys(ESTADO).map((k) => ESTADO[aCinco(k)].nombre));
  assert.deepEqual([...vistos].sort(), ["Falló", "Por hacer", "Te toca", "Terminado", "Trabajando"].sort());
  assert.equal(aCinco("duda"), "toca");
  assert.equal(aCinco("duda", true), "curso");
});

test("comenzar o seguir un paso va en «Listo para partir»; lo que espera respuesta, en «Te toca»", () => {
  assert.ok(esParaPartir({ tipo: "comenzar" }));
  assert.ok(esParaPartir({ tipo: "pedir", toca: { comenzar: true } }));
  for (const tipo of ["si", "unir", "decidir", "mano", "reintentar", "retomar", "vencida"]) assert.ok(!esParaPartir({ tipo }), tipo);
  assert.ok(!esParaPartir({ tipo: "pedir", toca: {} }));
});
