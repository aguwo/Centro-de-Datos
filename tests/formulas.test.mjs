// Paso 243: las fórmulas (docs/js/formulas.js). Que cada caso responda lo esperado, los topes, los cálculos ya hechos y
// que no haya eval ni Function. tests/formulas.test.ts revisa que la copia del MCP responda igual.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as f from "../docs/js/formulas.js";
import { TOPES, validarReceta } from "../docs/js/receta.js";
import { CASOS, HOY } from "./formulas-casos.mjs";

const cumple = (r, e) =>
  "valor" in e ? r.ok && Object.is(r.valor, e.valor)
    : !r.ok && (e.error.startsWith("~") ? r.error.includes(e.error.slice(1)) : r.error === e.error);

test("cada caso responde lo esperado", () => {
  for (const [formula, cosa, e] of CASOS) {
    const r = f.evaluar(formula, cosa, { hoy: HOY });
    assert.ok(cumple(r, e), `${formula.slice(0, 80)} → ${JSON.stringify(r)}, esperaba ${JSON.stringify(e)}`);
    // validarFormula dice lo mismo que evaluar sobre si la fórmula se lee (los errores al calcular son de la celda).
    const v = f.validarFormula(formula);
    if (!v.ok) assert.equal(r.error, v.errores[0]);
  }
});

test("los topes son los de la receta: 500 letras y 12 niveles", () => {
  assert.deepEqual(f.TOPES_FORMULA, { largo: 500, niveles: 12 });
  assert.equal(f.TOPES_FORMULA.largo, TOPES.formula);
});

test("analizar dice qué propiedades lee la fórmula, sin repetir", () => {
  const a = f.analizar('si(prop("Kilos") > 2, prop("Nombre"), prop("Kilos") + prop("Precio"))');
  assert.equal(a.ok, true);
  assert.deepEqual(a.props, ["Kilos", "Nombre", "Precio"]);
  assert.deepEqual(f.analizar(42).errores, ["La fórmula tiene que ser texto."]);
});

test("evaluar necesita el día de hoy y acepta una fórmula ya analizada", () => {
  assert.deepEqual(f.evaluar("1", {}), { ok: false, error: "Falta el día de hoy para calcular." });
  assert.deepEqual(f.evaluar("1", {}, { hoy: "ayer" }), { ok: false, error: "Falta el día de hoy para calcular." });
  assert.deepEqual(f.evaluar(f.analizar("hoy()"), {}, { hoy: "2026-12-08T12:00:00-03:00" }), { ok: true, valor: "2026-12-08" });
  assert.deepEqual(f.evaluar('prop("a")', null, { hoy: HOY }), { ok: true, valor: null });
});

test("la receta rechaza una fórmula que no se entiende, con el mismo mensaje", () => {
  const receta = (formula) => ({ datos: { de: "cosas" }, como: "tabla", calcular: { que: "formula", formula } });
  assert.equal(validarReceta(receta('prop("Kilos") * 2')).ok, true);
  const mal = validarReceta(receta('prop("Kilos") *'));
  assert.equal(mal.ok, false);
  assert.ok(mal.errores.includes(f.validarFormula('prop("Kilos") *').errores[0]), JSON.stringify(mal.errores));
});

test("cosaDe deja leer solo lo de ese nodo: sus campos por clave y por nombre, Título, Estado y Fecha", () => {
  const nodo = { titulo: "Pan", estado: "Hecho", fecha: "2026-12-10", props: { kg: 3, otra: "x" }, owner_id: "alguien", contenido: "secreto" };
  const cosa = f.cosaDe(nodo, [{ clave: "kg", nombre: "Kilos" }, { clave: "no", nombre: "Nada" }, null]);
  assert.equal(Object.getPrototypeOf(cosa), null);
  assert.deepEqual({ ...cosa }, { kg: 3, otra: "x", Kilos: 3, "Título": "Pan", Estado: "Hecho", Fecha: "2026-12-10" });
  assert.equal(f.evaluar('prop("owner_id")', cosa, { hoy: HOY }).valor, null);
  assert.equal(f.evaluar('prop("contenido")', cosa, { hoy: HOY }).valor, null);
  assert.equal(f.evaluar('dias_entre(hoy(), prop("Fecha")) * prop("Kilos")', cosa, { hoy: HOY }).valor, 6);
  assert.deepEqual({ ...f.cosaDe(null) }, {});
  // Un campo propio llamado Fecha (o Estado, o Título) no lo pisa la columna del nodo, si está lleno.
  const propia = f.cosaDe({ titulo: "x", fecha: null, props: { f: "2026-12-20", e: null } }, [{ clave: "f", nombre: "Fecha" }, { clave: "e", nombre: "Estado" }]);
  assert.equal(propia.Fecha, "2026-12-20");
  assert.equal(f.calcular({ que: "dias_que_faltan", campo: "Fecha" }, [propia], { hoy: HOY }).junto, 12);
  assert.equal(f.cosaDe({ estado: "Hecho", props: { e: null } }, [{ clave: "e", nombre: "Estado" }]).Estado, "Hecho");
});

test("los cálculos ya hechos son fórmulas con nombre", () => {
  assert.deepEqual(Object.keys(f.CALCULOS_HECHOS), ["total", "promedio", "cuantos", "porcentaje", "dias_que_faltan", "proxima", "promedio_ponderado"]);
  assert.deepEqual(f.formulaDe({ que: "total", campo: "Kilos" }), { formula: 'prop("Kilos")', juntar: "suma" });
  assert.deepEqual(f.formulaDe({ que: "cuantos" }), { formula: "1", juntar: "cuantos" });
  assert.deepEqual(f.formulaDe({ que: "dias_que_faltan", campo: "Fecha" }), { formula: 'dias_entre(hoy(), prop("Fecha"))', juntar: "proximo" });
  assert.deepEqual(f.formulaDe({ que: "total", campo: 'a"b\\' }), { formula: 'prop("a\\"b\\\\")', juntar: "suma" });
  assert.equal(f.evaluar(f.formulaDe({ que: "total", campo: 'a"b\\' }).formula, { 'a"b\\': 4 }, { hoy: HOY }).valor, 4);
  assert.deepEqual(f.formulaDe({ que: "formula", formula: "1+1" }), { formula: "1+1", juntar: null });
  assert.deepEqual(f.formulaDe({ que: "promedio_ponderado", campo: "nota", peso: "peso" }), { formula: 'prop("nota")', juntar: "ponderado" });
  assert.equal(f.formulaDe({ que: "promedio_ponderado", campo: "nota" }), null); // sin peso no hay con qué ponderar
  for (const mal of [null, "total", {}, { que: "total" }, { que: "toString", campo: "x" }, { que: "cuantos", campo: 3 }, { que: "formula" }])
    assert.equal(f.formulaDe(mal), null, JSON.stringify(mal));
  // Cada cálculo ya hecho, con todos los campos posibles, es una fórmula que se lee.
  for (const que of Object.keys(f.CALCULOS_HECHOS)) assert.equal(f.validarFormula(f.formulaDe({ que, campo: "Kilos", peso: "Kilos" }).formula).ok, true, que);
});

test("calcular: una celda por cosa, el número junto y el error en su celda", () => {
  const cosas = [{ Kilos: 10, Fecha: "2026-12-10", Listo: true }, { Kilos: "20", Fecha: "2026-12-01", Listo: false }, { Kilos: null, Fecha: null, Listo: "sí" }];
  const c = (calc) => f.calcular(calc, cosas, { hoy: HOY });
  assert.equal(c({ que: "total", campo: "Kilos" }).junto, 30);
  assert.equal(c({ que: "promedio", campo: "Kilos" }).junto, 15);
  assert.equal(c({ que: "cuantos" }).junto, 3);
  assert.equal(c({ que: "cuantos", campo: "Kilos" }).junto, 2);
  assert.equal(c({ que: "porcentaje", campo: "Listo" }).junto, 200 / 3);
  assert.equal(c({ que: "dias_que_faltan", campo: "Fecha" }).junto, 2);
  assert.deepEqual(c({ que: "dias_que_faltan", campo: "Fecha" }).celdas.map((x) => x.valor), [2, -7, null]);
  const div = c({ que: "formula", formula: '100 / prop("Kilos")' });
  assert.deepEqual(div.celdas, [{ ok: true, valor: 10 }, { ok: true, valor: 5 }, { ok: true, valor: null }]);
  assert.equal(div.junto, null);
  const cero = f.calcular({ que: "formula", formula: '1 / prop("n")' }, [{ n: 0 }, { n: 2 }], { hoy: HOY });
  assert.deepEqual(cero.celdas, [{ ok: false, error: "No se puede dividir por cero." }, { ok: true, valor: 0.5 }]);
  assert.deepEqual(c({ que: "formula", formula: "1 +" }), { celdas: [], junto: null, errores: ["La fórmula termina antes de tiempo: falta algo al final."] });
  assert.deepEqual(c({ que: "nada" }).errores, ["No se entiende qué calcular."]);
  assert.equal(f.calcular({ que: "promedio", campo: "x" }, [], { hoy: HOY }).junto, null);
  assert.equal(f.calcular({ que: "dias_que_faltan", campo: "Fecha" }, [{ Fecha: "2020-01-01" }], { hoy: HOY }).junto, null);
});

// Paso 261: el promedio ponderado. Las mismas reglas de notas.js (la Universidad de antes), una por una.
test("ponderar: peso 0 es formativa, las notas que faltan no entran y sin peso no se pondera", () => {
  const p = (notas, pesos, o = { escala: [1, 7], meta: 4 }) => f.ponderar(notas, pesos, o);
  // Todo con peso: promedio de lo que tiene nota, y lo que necesitas en lo que falta (4 × 100 − 6 × 40) / 60 = 2,67.
  const a = p([6, null, 5], [40, 60, 0]);
  assert.equal(a.junto, 6);
  assert.deepEqual(a.detalle, { con_nota: 1, sin_nota: 1, formativas: 1, sin_peso: 0, fuera_de_escala: 0, peso_total: 100, peso_evaluado: 40, falta: 60, necesitas: (4 * 100 - 6 * 40) / 60 });
  assert.equal(p([5, 3], [50, 50]).junto, 4);
  assert.equal(p([5, 3], [50, 50]).detalle.necesitas, null); // ya no falta nada
  assert.equal(p([6, 4], [75, 25]).junto, 5.5);
  // Ni con la nota máxima en lo que falta se llega a la meta: necesitas pasa de 7.
  assert.equal(p([1, null], [80, 20]).detalle.necesitas, 16);
  // Una evaluación sin peso: promedio simple de las notas, sin «necesitas».
  const b = p([6, 4, null], [50, null, 50]);
  assert.equal(b.junto, 5);
  assert.equal(b.detalle.sin_peso, 1);
  assert.equal(b.detalle.necesitas, null);
  assert.equal(p([6], ["x"]).detalle.sin_peso, 1); // un texto que no es número tampoco es peso
  assert.equal(p([6], [-10]).detalle.sin_peso, 1); // ni uno negativo
  // Pesos y notas escritos con coma (llegan de una IA): también son números.
  assert.equal(p(["6,0", "4,0"], ["50", "50"]).junto, 5);
  // Nada con nota (o todo formativo): no hay promedio.
  assert.equal(p([null, null], [50, 50]).junto, null);
  assert.equal(p([7, 7], [0, 0]).junto, null);
  assert.equal(p([], []).junto, null);
  // Una nota fuera de la escala (un 70 por un 7,0) no entra y se cuenta aparte; sin escala, todo cuenta.
  const c = p([70, 5], [50, 50]);
  assert.equal(c.junto, 5);
  assert.equal(c.detalle.fuera_de_escala, 1);
  assert.equal(p([70, 5], [50, 50], {}).junto, 37.5);
  assert.equal(p([5], [100], { escala: [7, 1] }).junto, 5); // una escala al revés no se usa
  // Sin meta no hay «necesitas».
  assert.equal(p([6, null], [50, 50], { escala: [1, 7] }).detalle.necesitas, null);
});

test("calcular: promedio ponderado y la más próxima traen su detalle y cuál es", () => {
  const ev = [{ nota: 6, peso: 40, Fecha: "2026-11-01" }, { nota: null, peso: 60, Fecha: "2026-12-20" }, { nota: null, peso: 0, Fecha: "2026-12-10" }, { nota: 5, peso: 0, Fecha: null }];
  const r = f.calcular({ que: "promedio_ponderado", campo: "nota", peso: "peso", escala: [1, 7], meta: 4 }, ev, { hoy: HOY });
  assert.equal(r.junto, 6);
  assert.equal(r.detalle.formativas, 2);
  assert.equal(r.detalle.falta, 60);
  // El peso se busca por nombre o por clave, como cualquier prop().
  assert.equal(f.calcular({ que: "promedio_ponderado", campo: "Nota", peso: "Peso" }, [{ Nota: 4, Peso: 1 }, { Nota: 6, Peso: 3 }], { hoy: HOY }).junto, 5.5);
  // La más próxima: de hoy en adelante, la primera si dos caen el mismo día; lo pasado no cuenta.
  const prox = f.calcular({ que: "proxima", campo: "Fecha" }, ev, { hoy: HOY });
  assert.deepEqual([prox.junto, prox.cual], [2, 2]);
  assert.deepEqual(f.calcular({ que: "proxima", campo: "Fecha" }, [{ Fecha: "2026-12-10" }, { Fecha: "2026-12-10" }], { hoy: HOY }).cual, 0);
  const pasada = f.calcular({ que: "proxima", campo: "Fecha" }, [{ Fecha: "2020-01-01" }, {}], { hoy: HOY });
  assert.deepEqual([pasada.junto, pasada.cual], [null, null]);
});

test("nunca eval ni Function: el código no los usa", () => {
  for (const archivo of ["docs/js/formulas.js", "supabase/functions/mcp/formulas.ts"]) {
    const codigo = readFileSync(new URL(`../${archivo}`, import.meta.url), "utf8").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
    for (const prohibido of [/\beval\s*\(/, /\bFunction\s*\(/, /new\s+Function\b/, /\bimport\s*\(/, /setTimeout|setInterval/])
      assert.doesNotMatch(codigo, prohibido, `${archivo}: ${prohibido}`);
  }
});

test("una fórmula muy anidada o muy larga no revienta: responde con un mensaje", () => {
  for (const t of ["(".repeat(400), "-".repeat(500), "si(".repeat(100), '"' + "\\".repeat(499)]) {
    const r = f.evaluar(t, {}, { hoy: HOY });
    assert.equal(r.ok, false, t.slice(0, 20));
    assert.equal(typeof r.error, "string");
  }
});
