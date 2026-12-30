// Las secciones de una nota (secciones.ts): el índice y cómo se pide una.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buscarSeccion, indiceDe, secciones, textoDe } from "../supabase/functions/mcp/secciones.ts";

const NOTA = "Antes.\n## Revisión técnica\na\n```\n## no es título\n```\n### Costos ##\nb\n## Otra\nc\n## Otra\n";

test("secciones: lo de antes, subsecciones adentro, código aparte y texto tal cual", () => {
  assert.deepEqual(secciones(NOTA).map((s) => [s.numero, s.titulo]), [[0, "(comienzo)"], [1, "Revisión técnica"], [2, "Costos"], [3, "Otra"], [4, "Otra"]]);
  const t = textoDe(NOTA, secciones(NOTA)[1]);
  assert.ok(NOTA.includes(t) && t.endsWith("b") && t.includes("## no es título"));
  assert.match(indiceDe(NOTA)[2], /^ {2}2\. Costos \(\d+ letras\)$/);
  assert.deepEqual(secciones(""), []);
});

test("se pide por número o por título, sin tildes y con el comienzo cortado", () => {
  const una = (q: string) => buscarSeccion(NOTA, q).map((s) => s.numero);
  assert.deepEqual(una("revision tecnica"), [1]);
  assert.deepEqual(una("«Revisión téc…»"), [1]);
  assert.deepEqual(una("2"), [2]);
  assert.deepEqual(una("Otra"), [3, 4]);
  assert.deepEqual(una("nada"), []);
});
