// Paso 277: la forma Marcas (vista-marcas.js): lo que se guarda, el porcentaje, el mínimo y qué hace cada toque.
import test from "node:test";
import assert from "node:assert/strict";
import { marcasLimpias, resumenDeMarcas, minimoDeMarcas, estaBajo, accionDeHoy } from "../docs/js/marcas-datos.js";

test("lo que se guarda: solo lo que se entiende, y lo de siempre no se guarda", () => {
  assert.equal(marcasLimpias(undefined), undefined);
  assert.equal(marcasLimpias([]), undefined);
  assert.equal(marcasLimpias({ clase: "asistencia", si: "Fui", no: "Falté" }), undefined);
  assert.deepEqual(marcasLimpias({ clase: "habito", si: " Hecho ", no: "Salté", minimo: 80 }), { clase: "habito", si: "Hecho", no: "Salté", minimo: 80 });
  assert.deepEqual(marcasLimpias({ clase: "inventada", si: "", no: "x".repeat(31), minimo: 0 }), undefined);
  assert.deepEqual(marcasLimpias({ minimo: 101 }), undefined);
  assert.deepEqual(marcasLimpias({ minimo: 75 }), { minimo: 75 });
});

test("el porcentaje cuenta los 1; sin registros no hay porcentaje", () => {
  assert.deepEqual(resumenDeMarcas([]), { si: 0, total: 0, porcentaje: null });
  assert.deepEqual(resumenDeMarcas([{ valor: 1 }, { valor: "1" }, { valor: 0 }, { valor: 1 }]), { si: 3, total: 4, porcentaje: 0.75 });
});

test("el mínimo: gana la propiedad de la cosa, después lo elegido; sin ninguno, nada", () => {
  assert.equal(minimoDeMarcas({ props: { asistencia_minima: 60 } }, { minimo: 75 }), 0.6);
  assert.equal(minimoDeMarcas({ props: {} }, { minimo: 75 }), 0.75);
  assert.equal(minimoDeMarcas({ props: { asistencia_minima: 0 } }, { minimo: 75 }), 0.75);
  assert.equal(minimoDeMarcas({}, {}), null);
  assert.equal(minimoDeMarcas(undefined, undefined), null);
});

test("bajo el mínimo solo si hay mínimo y registros", () => {
  assert.equal(estaBajo({ porcentaje: 0.7 }, 0.75), true);
  assert.equal(estaBajo({ porcentaje: 0.75 }, 0.75), false);
  assert.equal(estaBajo({ porcentaje: null }, 0.75), false);
  assert.equal(estaBajo({ porcentaje: 0.1 }, null), false);
});

test("tocar un botón: anota, borra si es el mismo o cambia si es el otro", () => {
  assert.deepEqual(accionDeHoy(undefined, 1), { hacer: "anotar" });
  assert.deepEqual(accionDeHoy({ id: 7, valor: 1 }, 1), { hacer: "borrar", id: 7 });
  assert.deepEqual(accionDeHoy({ id: 7, valor: 1 }, 0), { hacer: "cambiar", id: 7 });
  assert.deepEqual(accionDeHoy({ id: 8, valor: 0 }, 0), { hacer: "borrar", id: 8 });
});
