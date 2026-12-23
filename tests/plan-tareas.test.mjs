import { test } from "node:test";
import assert from "node:assert/strict";
import { componer, tareasDe, porPlan } from "../docs/js/plan-tareas.js";
import { leerPlan } from "../docs/js/plan-datos.js";
import { avanceDe, leerHitos, estadoDePlan } from "../docs/js/avance-datos.js";

const PLAN = "11111111-1111-4111-8111-111111111111", A = "aaaaaaaa-0000-4000-8000-000000000001", B = "aaaaaaaa-0000-4000-8000-000000000002", E = "eeeeeeee-0000-4000-8000-000000000001";
const nota = `## Idea\nRecetas.\n\n## Decidido\n- Partir por lo chico. Motivo: se prueba (paso: 2)\n\n## Pasos\n1. tarea ${A}\n2. tarea ${B}`;
const con = (a = {}, b = {}) => new Map([
  [A, { id: A, titulo: "Guardar cada receta", estado: "Hecho", contenido: `Mis apuntes.\n\n## Hito del plan\n- PR unido y publicado | va: cumplido\n\n## Avance del plan\n- PR #7 | base de datos: no | IA: no | estado: terminado | encargo: ${E} | hecha: sí`, ...a }],
  [B, { id: B, titulo: "Armar la lista de compras", estado: "Por hacer", contenido: "## Hito del plan\n- PR unido y publicado", ...b }]]);
const unido = { estado: "unido", sql: false, ia: false, publicado: true }, abierto = { estado: "abierto", sql: false, ia: false };
const de = (tareas, prs = new Map([[7, unido]])) => { const contenido = componer(nota, tareas), { pasos } = leerPlan(contenido); return { planId: PLAN, pasos, contenido, encargos: [], prs, aprobado: true }; };

test("la nota se arma desde las tareas: pasos, hitos y avance; las ideas quedan igual", () => {
  const c = componer(nota, con()), p = leerPlan(c);
  assert.deepEqual(p.pasos, ["Guardar cada receta", "Armar la lista de compras"]);
  assert.equal(p.ideas[0].paso, 2);
  assert.deepEqual([...leerHitos(c).keys()], [1, 2]);
  assert.deepEqual(avanceDe(de(con())).pasos.map((x) => x.estado), ["listo", "falta"]);
  assert.equal(avanceDe(de(con())).comenzar.numero, 2);
});

test("un plan que todavía es texto no cambia", () => {
  const t = "## Pasos\n1. Uno\n2. Dos\n\n## Avance\n- Paso 1: Uno | estado: terminado";
  assert.equal(componer(t, new Map()), t);
  assert.deepEqual(tareasDe(t), []);
  assert.equal(componer(null, new Map()), "");
});

test("si la marcas Hecha el plan te cree, aunque su PR siga abierto; si la reabres, vuelve a esperarte", () => {
  const mia = con({}, { estado: "Hecho", contenido: `## Hito del plan\n- PR unido y publicado\n\n## Avance del plan\n- PR #8 | estado: falta unir el PR #8 | encargo: ${E}` });
  const x = de(mia, new Map([[7, unido], [8, abierto]]));
  assert.deepEqual(avanceDe(x).pasos.map((p) => p.estado), ["listo", "listo"]);
  assert.equal(avanceDe(x).teToca.length, 0);
  assert.equal(estadoDePlan(x).estado, "terminado");
  assert.deepEqual(avanceDe(de(con({ estado: "Por hacer" }))).pasos.map((p) => p.estado), ["toca", "falta"]);
});

test("lo que marcó el sistema sin «hecha» sigue mirando el PR, como antes", () => {
  const t = con({ contenido: "## Avance del plan\n- PR #7 | estado: terminado" });
  assert.equal(avanceDe(de(t, new Map([[7, abierto]]))).pasos[0].estado, "toca");
});

test("una tarea archivada deja de ser un paso, y un paso nuevo escrito en la nota se ve mientras no sea tarea", () => {
  const sin = con(); sin.delete(A);
  assert.deepEqual(leerPlan(componer(nota, sin)).pasos, ["Armar la lista de compras"]);
  assert.deepEqual([...leerHitos(componer(nota, sin)).keys()], [1]);
  assert.deepEqual(leerPlan(componer(`${nota}\n3. Compartirla.`, con())).pasos.at(-1), "Compartirla.");
});

test("en el proyecto van bajo su plan, en el orden de los pasos y una sola vez", () => {
  const viejo = { id: "v", titulo: "Plan 2026-12-01: viejo", contenido: `## Pasos\n1. tarea ${A}` }, nuevo = { id: PLAN, titulo: "Plan 2026-12-22: recetas", contenido: nota };
  const nodo = new Map([["v", viejo], [PLAN, nuevo]]), c = (o, d, relacion = "paso_de") => ({ origen_id: o, relacion, destino_id: d });
  const [a, b] = con().values(), suelta = { id: "s" };
  const va = porPlan([b, suelta, a], [c(A, PLAN), c(A, "v"), c(B, PLAN), c("s", PLAN, "trata_sobre")], nodo);
  assert.deepEqual(va.planes.map((x) => [x.plan.id, x.tareas.map((t) => t.id)]), [[PLAN, [A, B]]]);
  assert.deepEqual(va.sueltas, [suelta]);
  assert.deepEqual(porPlan([a], [c(A, "borrado")], nodo).sueltas, [a]);
});
