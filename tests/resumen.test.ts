// Paso 261: los resúmenes de la web (docs/js/resumen.js) y los del MCP (supabase/functions/mcp/resumen.ts) tienen que
// responder lo mismo para cada caso (como consulta.test.ts). Si una copia cambia y la otra no, falla aquí.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as web from "../docs/js/resumen.js";
import * as mcp from "../supabase/functions/mcp/resumen.ts";
import * as consultaWeb from "../docs/js/consulta.js";
import * as consultaMcp from "../supabase/functions/mcp/consulta.ts";
import { HOY, fuente, fuenteGrande } from "./resumen-casos.mjs";

test("las dos copias exportan lo mismo", () => {
  assert.deepEqual(Object.keys(mcp).sort(), Object.keys(web).sort());
  assert.deepEqual(Object.keys(consultaMcp).sort(), Object.keys(consultaWeb).sort());
  assert.deepEqual(mcp.DE_FABRICA, web.DE_FABRICA);
  assert.deepEqual(mcp.QUE, web.QUE);
  assert.deepEqual(mcp.TOPES_RESUMEN, web.TOPES_RESUMEN);
});

const DEFS: any[] = [
  ...web.DE_FABRICA.ramo,
  { clave: "avance", nombre: "Avance", de: "adentro", categoria: "tarea", que: "hecho" },
  { clave: "horas", nombre: "Horas", de: "adentro", categoria: "tarea", que: "total", campo: "horas" },
  { clave: "maxh", nombre: "Máx", de: "adentro", que: "max", campo: "horas" },
  { clave: "minh", nombre: "Mín", de: "adentro", que: "min", campo: "horas" },
  { clave: "prom", nombre: "Prom", de: "adentro", que: "promedio", campo: "horas" },
  { clave: "cuantas", nombre: "Cuántas", de: "adentro", que: "cuantos" },
  { clave: "falta", nombre: "Falta", de: "adentro", categoria: "tarea", que: "dias_que_faltan", campo: "Fecha" },
  { clave: "depende", nombre: "Depende", de: "depende_de", que: "cuantos" },
  { clave: "dependen", nombre: "Dependen", de: "entra:depende_de", que: "cuantos" },
  { clave: "rel", nombre: "Rel", de: "relacionado_con", que: "cuantos" },
  { clave: "mala", nombre: "Mala", de: "adentro", que: "total", campo: "no existe" },
  { clave: "sinpeso", nombre: "Sin peso", de: "adentro", categoria: "evento", que: "promedio_ponderado", campo: "nota", peso: "no existe" },
  { clave: "sinescala", nombre: "Sin escala", de: "adentro", categoria: "evento", que: "promedio_ponderado", campo: "nota", peso: "peso" },
  { clave: "reg", nombre: "Reg", de: "registros:asistencia", que: "cuantos" },
];

test("valorDe responde igual para cada definición y cada cosa", () => {
  const f = fuente();
  for (const d of DEFS) {
    assert.deepEqual(mcp.limpiarResumen(d), web.limpiarResumen(d), d.clave);
    for (const n of f.nodos) assert.deepEqual(mcp.valorDe(d, n, { fuente: f, hoy: HOY }), web.valorDe(d, n, { fuente: f, hoy: HOY }), `${d.clave} · ${n.id}`);
  }
  for (const raro of [null, 5, {}, [], { clave: "x" }, { ...DEFS[0], filtro: [{ campo: "a", op: "no" }] }, { ...DEFS[0], escala: [7, 1] }])
    assert.deepEqual(mcp.limpiarResumen(raro), web.limpiarResumen(raro), JSON.stringify(raro));
});

test("limpiar, de fábrica, guardar como propiedad y los textos responden igual", () => {
  assert.deepEqual(mcp.limpiarResumenes([...DEFS, null, 3]), web.limpiarResumenes([...DEFS, null, 3]));
  const fila = [DEFS[0], DEFS[3]];
  assert.deepEqual(mcp.resumenesDe("ramo", fila), web.resumenesDe("ramo", fila));
  assert.deepEqual(mcp.resumenesDe("ramo"), web.resumenesDe("ramo"));
  assert.deepEqual(mcp.resumenesDe("proyecto"), web.resumenesDe("proyecto"));
  for (const rel of [{ id: 1, de: "adentro", categoria: "tarea", que: "hecho" }, { id: 2, de: "adentro", que: "nombres" }, { id: 3, de: "depende_de", que: "total", campo: "horas" }, null])
    assert.deepEqual(mcp.resumenDeColumna(rel, "Una columna", fila), web.resumenDeColumna(rel, "Una columna", fila), JSON.stringify(rel));
  assert.deepEqual(mcp.conResumen(fila, DEFS[3]), web.conResumen(fila, DEFS[3]));
  assert.deepEqual(mcp.conResumen([], DEFS[3]), web.conResumen([], DEFS[3]));
  for (const t of ["Próxima evaluación", "¡¡!!", "", "a".repeat(80)]) assert.equal(mcp.claveNueva(t, fila), web.claveNueva(t, fila));
  for (const que of ["hecho", "porcentaje", "dias_que_faltan", "total"]) for (const v of [null, 0, 1, 66.6, 7.25]) assert.equal(mcp.legible(que, v), web.legible(que, v), `${que} ${v}`);
});

test("con un ramo de cientos de evaluaciones también responden igual", () => {
  const f = fuenteGrande(300, 10);
  for (const n of f.nodos.filter((x: any) => x.tipos.clave === "ramo"))
    for (const d of web.DE_FABRICA.ramo) assert.deepEqual(mcp.valorDe(d, n, { fuente: f, hoy: HOY }), web.valorDe(d, n, { fuente: f, hoy: HOY }), `${d.clave} · ${n.id}`);
});
