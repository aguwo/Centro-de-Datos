// Paso 244: la consulta de la web (docs/js/consulta.js) y la del MCP (supabase/functions/mcp/consulta.ts) tienen que
// responder lo mismo para cada caso (como receta.test.ts y formulas.test.ts). Si una copia cambia y la otra no, falla aquí.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as web from "../docs/js/consulta.js";
import * as mcp from "../supabase/functions/mcp/consulta.ts";
import * as formulasWeb from "../docs/js/formulas.js";
import * as formulasMcp from "../supabase/functions/mcp/formulas.ts";
import { CASOS, fuente } from "./consulta-casos.mjs";

// Las cosas se arman sin prototipo (Object.create(null)): para compararlas se copian a objetos comunes.
const plano = (r: any) => ({ ...r, filas: r.filas.map((f: any) => ({ ...f, cosa: { ...f.cosa } })) });

test("las dos copias exportan lo mismo", () => {
  assert.deepEqual(Object.keys(mcp).sort(), Object.keys(web).sort());
});

test("consultar responde igual, caso por caso", () => {
  for (const [que, datos, opciones] of CASOS as [string, unknown, any][]) {
    assert.deepEqual(plano(mcp.consultar(datos, fuente(), opciones)), plano(web.consultar(datos, fuente(), opciones)), que);
  }
  for (const raro of [null, undefined, 42, {}]) assert.deepEqual(plano(mcp.consultar({}, raro)), plano(web.consultar({}, raro)));
  const conPadre = { ...fuente(), padre: new Map([["t3", "r1"], ["r1", "a1"]]) };
  assert.deepEqual(plano(mcp.consultar({ carpeta: "a1" }, conPadre)), plano(web.consultar({ carpeta: "a1" }, conPadre)));
});

test("diaDe e igual, que ahora exporta formulas, dicen lo mismo en las dos copias", () => {
  for (const x of ["2026-12-08", "2026-12-08T03:30:00Z", "2026-12-08T02:59:00Z", "hola", 5, null, undefined, true]) {
    assert.equal(formulasMcp.diaDe(x), formulasWeb.diaDe(x), String(x));
  }
  for (const [a, b] of [["Árbol", "arbol"], [5, "5"], ["1,5", 1.5], [true, "true"], [null, null], ["a", "b"]] as const) {
    assert.equal(formulasMcp.igual(a, b), formulasWeb.igual(a, b), `${a} ${b}`);
  }
});
