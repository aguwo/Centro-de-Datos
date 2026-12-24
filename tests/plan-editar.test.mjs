import test from "node:test";
import assert from "node:assert/strict";
import { borradorDe, guardarPasos, marcarEnNota } from "../docs/js/plan-editar.js";
import { componer } from "../docs/js/plan-tareas.js";
import { leerPlan } from "../docs/js/plan-datos.js";
import { leerAvance, leerHitos, avanceDe, estadoDePlan, sinSesiones, quePasos } from "../docs/js/avance-datos.js";

const P = "plan-1", A = "aaaaaaaa-0000-4000-8000-000000000001", B = "bbbbbbbb-0000-4000-8000-000000000002";
const E = "eeeeeeee-0000-4000-8000-000000000003";
const nota = `## Idea
Algo.

## Decidido
- Una cosa. Motivo: sí (tema: forma; paso: 2)
- Otra (paso: 1)

## Pasos
1. Primero
2. Segundo
3. Tercero

## Hitos
- Paso 1: PR unido y publicado | va: cumplido
- Paso 3: lo confirma Agustín

## Avance
- Paso 1: Primero | PR #3 | estado: terminado
- Paso 2: Segundo | estado: falta probar`;
const guardar = (texto, cambiar, extra = {}) => {
  const tareas = extra.tareas ?? new Map(), borrador = borradorDe(texto, tareas);
  cambiar(borrador.pasos);
  return guardarPasos({ planId: P, nota: texto, tareas, borrador, ...extra });
};

test("sin cambios, el plan se lee igual", () => {
  const r = guardar(nota, () => {});
  assert.deepEqual(leerPlan(r.nota), leerPlan(nota));
  assert.deepEqual(leerAvance(r.nota), leerAvance(nota));
});

test("subir un paso: hitos, avance e ideas lo siguen", () => {
  const r = guardar(nota, (p) => p.splice(0, 2, p[1], p[0]));
  assert.deepEqual(leerPlan(r.nota).pasos, ["Segundo", "Primero", "Tercero"]);
  assert.deepEqual(leerPlan(r.nota).ideas.map((i) => i.paso), [1, 2]);
  assert.equal(leerHitos(r.nota).get(2).hitos[0].texto, "PR unido y publicado");
  assert.deepEqual(leerAvance(r.nota).map((f) => [f.numero, f.texto]), [[2, "Primero"], [1, "Segundo"]]);
});

test("quitar y cambiar el texto", () => {
  const r = guardar(nota, (p) => { p.splice(0, 1); p[0].texto = "Segundo, mejor"; });
  assert.deepEqual(leerPlan(r.nota).pasos, ["Segundo, mejor", "Tercero"]);
  assert.deepEqual(leerPlan(r.nota).ideas.map((i) => i.paso), [1, null]);
  assert.deepEqual([...leerHitos(r.nota).keys()], [2]);
  const a = avanceDe({ planId: P, pasos: leerPlan(r.nota).pasos, contenido: r.nota, encargos: [] });
  assert.deepEqual(a.pasos[0].faltan, ["probar"]);
  assert.equal(a.pasos[1].dicho, null, "lo del paso quitado no pasa a otro");
});

test("sumar: en un plan a mano trae su hito; vacío o repetido no se guarda", () => {
  const sumar = (texto) => (p) => p.push({ de: null, texto });
  assert.equal(leerHitos(guardar(nota, sumar("Cuarto"), { aMano: true }).nota).get(4).tuyo, true);
  assert.equal(leerHitos(guardar(nota, sumar("Cuarto")).nota).get(4), undefined);
  assert.deepEqual(leerPlan(guardar(nota, sumar("  ")).nota).pasos.length, 3);
  assert.match(guardar(nota, sumar("primero")).error, /mismo texto/);
  assert.match(guardar(nota, (p) => { p[0].texto = " "; }).error, /sin texto/);
});

test("pasos que son tareas: el texto va a la tarea, sus encargos no cambian de paso y quitar la nombra", () => {
  const tareas = new Map([[A, { id: A, titulo: "Uno", estado: "Por hacer", contenido: "" }], [B, { id: B, titulo: "Dos", estado: "Por hacer", contenido: "apunte" }]]);
  const texto = `## Pasos\n1. tarea ${A}\n2. tarea ${B}`;
  const encargos = [{ id: E, estado: "listo", sesion: "a.b", hasta: "2026-12-24T01:00:00Z", plan: { id: P, paso: 2, texto: "Dos" } }];
  const r = guardar(texto, (p) => { p.reverse(); p[0].texto = "Dos nuevo"; }, { tareas, encargos });
  assert.deepEqual(r.tareas.map((t) => [t.id, t.titulo]), [[B, "Dos nuevo"]]);
  assert.match(r.tareas[0].contenido, new RegExp(`apunte[\\s\\S]*encargo: ${E}`));
  assert.ok(r.nota.includes(`1. tarea ${B}\n2. tarea ${A}`));
  const nuevas = new Map(tareas).set(B, { ...tareas.get(B), titulo: "Dos nuevo", contenido: r.tareas[0].contenido });
  const c = componer(r.nota, nuevas);
  assert.equal(avanceDe({ planId: P, pasos: leerPlan(c).pasos, contenido: c, encargos }).pasos[0].encargos[0].id, E);
  assert.deepEqual(guardar(texto, (p) => p.splice(0, 1), { tareas }).quitadas, [A]);
});

test("no se toca un paso con un encargo en marcha ni un plan que cambió", () => {
  const encargos = [{ id: E, estado: "curso", sesion: "a.b", desde: "2026-12-24T01:00:00Z", plan: { id: P, paso: 3, texto: "Tercero" } }];
  assert.match(guardar(nota, (p) => p.pop(), { encargos }).error, /en marcha/);
  assert.match(guardar(nota, (p) => p.reverse(), { encargos }).error, /en marcha/, "tampoco moverlo");
  const borrador = borradorDe(nota, new Map());
  assert.match(guardarPasos({ planId: P, nota: nota.replace("2. Segundo", "2. Otro"), tareas: new Map(), borrador }).error, /cambió/);
});

test("plan sin sesiones: se ve como plan en marcha y «hecho» se anota en la nota", () => {
  const texto = "## Pasos\n1. Uno\n2. Dos\n\n## Hitos\n- Paso 1: lo confirmas tú\n- Paso 2: lo confirmas tú";
  const pasos = ["Uno", "Dos"];
  assert.equal(sinSesiones({ planId: P, pasos, contenido: texto }), true);
  assert.equal(sinSesiones({ planId: P, pasos: ["Primero", "Segundo", "Tercero"], contenido: nota }), false);
  assert.equal(estadoDePlan({ planId: P, pasos, contenido: texto }).estado, "toca");
  assert.equal(quePasos({ planId: P, leyo: true, contenido: texto, pasos, aprobado: false }), "avance");
  assert.equal(quePasos({ planId: P, leyo: true, contenido: texto, pasos, aprobado: false, activo: true }), "preparacion", "mientras se planea, no");
  const antes = avanceDe({ planId: P, pasos, contenido: texto, encargos: [] });
  assert.deepEqual(antes.pasos.map((p) => [p.marcar, p.espera]), [[true, null], [true, null]]);
  const hecho = marcarEnNota(texto, 1, "Uno");
  assert.equal(avanceDe({ planId: P, pasos, contenido: hecho, encargos: [] }).pasos[0].estado, "listo");
});

test("cada paso dice a cuál espera: al anterior sin terminar", () => {
  const texto = "## Pasos\n1. Uno\n2. Dos\n3. Tres\n\n## Avance\n- Paso 1: Uno | estado: terminado";
  const a = avanceDe({ planId: P, pasos: ["Uno", "Dos", "Tres"], contenido: texto, encargos: [] });
  assert.deepEqual(a.pasos.map((p) => p.espera), [null, null, 2]);
  assert.equal(a.pasos[1].marcar, false, "sin hito a mano, lo cierra Martita");
});

test("guardar no borra lo escrito bajo «Pasos» ni reabre un paso terminado", () => {
  const texto = "## Pasos\n1. Uno\n   - detalle de uno\n2. Dos\n\nUna aclaración.\n\n## Avance\n- Paso 1: Uno | estado: terminado";
  const encargos = [{ id: E, estado: "fallo", sesion: "a.b", hasta: "2026-12-24T01:00:00Z", plan: { id: P, paso: 1, texto: "Uno" } }];
  const r = guardar(texto, (p) => p.reverse(), { encargos });
  assert.ok(r.nota.includes("1. Dos\n2. Uno\n   - detalle de uno\n\nUna aclaración."), r.nota);
  assert.equal(avanceDe({ planId: P, pasos: leerPlan(r.nota).pasos, contenido: r.nota, encargos }).pasos[1].dicho, "terminado");
});

test("quitar un paso no le pasa sus encargos al que sube; mover uno terminado tampoco", () => {
  const C = "cccccccc-0000-4000-8000-000000000004";
  const t = (id, titulo, contenido = "") => [id, { id, titulo, estado: "Por hacer", contenido }];
  const tareas = new Map([t(A, "Uno"), t(B, "Dos"), t(C, "Tres")]), texto = `## Pasos\n1. tarea ${A}\n2. tarea ${B}\n3. tarea ${C}`;
  const encargos = [{ id: E, estado: "fallo", sesion: "a.b", hasta: "2026-12-24T01:00:00Z", reintento: "si", plan: { id: P, paso: 2, texto: "Dos" } }];
  const r = guardar(texto, (p) => p.splice(1, 1), { tareas, encargos });
  const c = componer(r.nota, new Map([...tareas].filter(([id]) => id !== B)));
  const a = avanceDe({ planId: P, pasos: leerPlan(c).pasos, contenido: c, encargos });
  assert.deepEqual(a.pasos.map((p) => [p.encargos.length, p.toca]), [[0, null], [0, null]]);
  assert.deepEqual(estadoDePlan({ planId: P, pasos: leerPlan(c).pasos, contenido: c, encargos, ahora: Date.parse("2026-12-24T02:00:00Z") }).faltan, []);

  const hecho = "## Pasos\n1. Uno\n2. Dos\n\n## Avance\n- Paso 1: Uno | estado: terminado";
  const viejo = [{ ...encargos[0], plan: { id: P, paso: 1, texto: "Uno" } }];
  const m = guardar(hecho, (p) => { p.reverse(); p[1].texto = "Uno nuevo"; }, { encargos: viejo });
  const van = avanceDe({ planId: P, pasos: leerPlan(m.nota).pasos, contenido: m.nota, encargos: viejo });
  assert.deepEqual(van.pasos.map((p) => [p.encargos.length, p.dicho]), [[0, null], [1, "terminado"]]);
});
