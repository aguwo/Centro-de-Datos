// Paso 243: las fórmulas de la web (docs/js/formulas.js) y las del MCP (supabase/functions/mcp/formulas.ts) tienen que
// responder lo mismo para cada caso (como receta.test.ts). Si una copia cambia y la otra no, falla aquí.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as web from "../docs/js/formulas.js";
import * as mcp from "../supabase/functions/mcp/formulas.ts";
import { CASOS, HOY } from "./formulas-casos.mjs";

test("las dos copias exportan lo mismo, con los mismos topes y funciones", () => {
  assert.deepEqual(Object.keys(mcp).sort(), Object.keys(web).sort());
  for (const k of ["TOPES_FORMULA", "FUNCIONES", "ZONA"]) assert.deepEqual((mcp as any)[k], (web as any)[k], k);
  assert.deepEqual(Object.keys(mcp.CALCULOS_HECHOS), Object.keys(web.CALCULOS_HECHOS));
});

test("analizar, validarFormula y evaluar responden igual, caso por caso", () => {
  for (const [formula, cosa] of CASOS) {
    assert.deepEqual(mcp.analizar(formula), web.analizar(formula), formula.slice(0, 80));
    assert.deepEqual(mcp.validarFormula(formula), web.validarFormula(formula), formula.slice(0, 80));
    assert.deepEqual(mcp.evaluar(formula, cosa, { hoy: HOY }), web.evaluar(formula, cosa, { hoy: HOY }), formula.slice(0, 80));
  }
  for (const raro of [null, 42, {}, ["1"], undefined]) assert.deepEqual(mcp.validarFormula(raro), web.validarFormula(raro));
});

test("cosaDe, formulaDe y calcular responden igual", () => {
  const nodos = [{ titulo: "Pan", estado: "Hecho", fecha: "2026-12-10", props: { kg: 3 } }, { props: { kg: "x" } }, null, {},
    { titulo: "x", fecha: null, props: { f: "2026-12-20", kg: 1 } }];
  const tipo = [{ clave: "kg", nombre: "Kilos" }, { clave: "f", nombre: "Fecha" }];
  for (const n of nodos) assert.deepEqual({ ...mcp.cosaDe(n, tipo) }, { ...web.cosaDe(n, tipo) });
  const cosas = nodos.map((n) => web.cosaDe(n, tipo));
  const calcs = [
    ...Object.keys(web.CALCULOS_HECHOS).flatMap((que) => [{ que, campo: "Kilos" }, { que, campo: "Fecha" }, { que }]),
    { que: "promedio_ponderado", campo: "Kilos", peso: "Kilos", escala: [1, 7], meta: 4 }, { que: "promedio_ponderado", campo: "Kilos", peso: "Fecha" },
    { que: "promedio_ponderado", campo: "Kilos" }, { que: "promedio_ponderado", campo: "Kilos", peso: "Kilos", escala: "x", meta: "4" },
    { que: "formula", formula: '100 / prop("Kilos")' }, { que: "formula", formula: "1 +" }, { que: "nada" }, null,
  ];
  for (const c of calcs) {
    assert.deepEqual(mcp.formulaDe(c), web.formulaDe(c), JSON.stringify(c));
    assert.deepEqual(mcp.calcular(c, cosas, { hoy: HOY }), web.calcular(c, cosas, { hoy: HOY }), JSON.stringify(c));
  }
});

test("ponderar responde igual en las dos copias, con las notas que faltan, las formativas y sin peso", () => {
  const notas = [[6, null, 5], [5, 3], [70, 5], [null, null], [], ["6,0", "4,0"], [6, 4, null], [2, null]];
  const pesos = [[40, 60, 0], [50, 50], [50, 50], [50, 50], [], ["50", "50"], [50, null, 50], [20, 80]];
  for (const opciones of [{ escala: [1, 7], meta: 4 }, {}, { escala: [7, 1], meta: "4" }, { meta: 5.5 }]) {
    notas.forEach((n, i) => assert.deepEqual(mcp.ponderar(n, pesos[i], opciones), web.ponderar(n, pesos[i], opciones), JSON.stringify([n, pesos[i], opciones])));
  }
});
