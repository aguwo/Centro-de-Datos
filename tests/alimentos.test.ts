// Paso 257: la marca de Open Food Facts llega con el idioma de su catálogo adelante («xx:lider»).
// Ejecutar: node --test tests/alimentos.test.ts   (Node 22.18 o superior)
import { test } from "node:test";
import assert from "node:assert/strict";

(globalThis as any).Deno = { serve() {} }; // la función se arranca al importarla; aquí no hace falta
const { marcaDe, limpio } = await import("../supabase/functions/alimentos/index.ts");

test("la marca sale sin el idioma del catálogo", () => {
  assert.equal(marcaDe(["xx:lider"]), "lider");
  assert.equal(marcaDe(["en:Nestlé", "xx:Otra"]), "Nestlé");
  assert.equal(marcaDe("Verde Valle"), "Verde Valle");
  assert.equal(marcaDe("Marca: con dos puntos"), "Marca: con dos puntos");
  assert.equal(marcaDe(undefined), null);
  assert.equal(marcaDe([]), null);
  assert.equal(limpio({ code: "1", product_name: "Arroz", brands: ["xx:Nomen"] }).marca, "Nomen");
});
