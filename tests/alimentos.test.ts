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
test("los nutrientes: lo que falta no es cero, un cero sí se guarda, y el sodio va en miligramos", () => {
  const de = (n: any) => limpio({ code: "1", product_name: "X", nutriments: n }).nutrientes;
  assert.deepEqual(de({ carbohydrates_100g: 12.2, sugars_100g: 12, fiber_100g: 0, sodium_100g: 0.0392, salt_100g: 0.098, "vitamin-b12_100g": 0.00000038 }),
    { azucares_100g: 12, fibra_100g: 0, sal_100g: 0.098, sodio_mg_100g: 39.2, vitamina_b12_ug_100g: 0.38 });
  assert.deepEqual(de({}), {});
  assert.deepEqual(de({ carbohydrates_100g: 5, sugars_100g: 50, fiber_100g: -1, salt_100g: 400, sodium_100g: null }), {}, "lo imposible no entra");
});
