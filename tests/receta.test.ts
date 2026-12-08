// Paso 242: la receta de la web (docs/js/receta.js) y la del MCP (supabase/functions/mcp/receta.ts) tienen que
// responder lo mismo para cada caso (como dias.test.ts con fechas.js). Si una copia cambia y la otra no, falla aquí.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as web from "../docs/js/receta.js";
import * as mcp from "../supabase/functions/mcp/receta.ts";
import { CASOS, recetaDe } from "./receta-casos.mjs";

test("las dos copias exportan lo mismo, con las mismas listas y topes", () => {
  assert.deepEqual(Object.keys(mcp).sort(), Object.keys(web).sort());
  for (const k of ["TOPES", "COMOS", "CALCULOS", "AUTORES", "CONECTORES", "TIPOS_DE_ENTRADA", "CLASES", "OPERADORES", "PERIODOS"])
    assert.deepEqual((mcp as any)[k], (web as any)[k], k);
});

test("validarReceta responde igual en la web y en el MCP, mensaje por mensaje", () => {
  const casos = [...CASOS.map(([, r]) => r), recetaDe(8192), recetaDe(8193)];
  for (const r of casos) assert.deepEqual(mcp.validarReceta(r), web.validarReceta(r), JSON.stringify(r)?.slice(0, 200));
});

test("validarPagina responde igual", () => {
  const recetas = CASOS.map(([, r]) => r);
  const paginas = [[], recetas.slice(0, 5), recetas, Array.from({ length: 31 }, () => recetas[0]), "x", null];
  for (const p of paginas) assert.deepEqual(mcp.validarPagina(p), web.validarPagina(p));
});

test("deVistaVieja y deVistasViejas responden igual", () => {
  const secciones = ["carpetas", "archivos", "todo", "tipo:tarea", "carpeta:abc", "carpeta:", "tipo:", "nada", "toString"]
    .flatMap((muestra) => ["tarjetas", "fila", "lista", "tablero", "calendario", "tabla", "mosaico"].map((como) => ({ muestra, como })));
  for (const s of [...secciones, null, {}, "todo"]) assert.deepEqual(mcp.deVistaVieja(s), web.deVistaVieja(s), JSON.stringify(s));
  assert.deepEqual(mcp.deVistasViejas(secciones), web.deVistasViejas(secciones));
});
