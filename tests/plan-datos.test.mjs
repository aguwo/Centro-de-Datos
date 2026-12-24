import { test } from "node:test";
import assert from "node:assert/strict";
import { leerPlan, cambios, planDe, listaDePlanes, seguir, SIN_NOTA, respuestaSobre, recordarVista, clave } from "../docs/js/plan-datos.js";

const NOTA = `## Idea
Guardar recetas y que la lista de compras se arme sola.

## Propuestas
- Aviso el sábado. Motivo: antes de comprar (tema: Aviso; paso: 2)

## Decidido
- Cada receta es una **ficha** (tema: Recetas; paso: 1)

## En duda
- Foto del refrigerador — Motivo: no ve lo tapado (paso: 2; tema: Compras)

## Descartado (con el motivo)
- App aparte. Motivo: ya existe
## Para después
- Ninguna por ahora
## Preguntas abiertas
- ¿Alguien más ve la lista?
## Pasos
1. Guardar cada receta
2. Armar la lista
`;

test("lee ideas, estado, motivo, tema y paso", () => {
  const p = leerPlan(NOTA);
  assert.equal(p.idea, "Guardar recetas y que la lista de compras se arme sola.");
  assert.deepEqual(p.ideas.map((i) => i.estado), ["propuesta", "decidida", "duda", "descartada", "pregunta"]);
  assert.deepEqual(p.ideas[0], { texto: "Aviso el sábado.", motivo: "antes de comprar", tema: "Aviso", paso: 2, estado: "propuesta" });
  assert.equal(p.ideas[1].texto, "Cada receta es una ficha");
  assert.equal(p.ideas[2].texto, "Foto del refrigerador");
  assert.equal(p.ideas[2].paso, 2);
  assert.deepEqual(p.pasos, ["Guardar cada receta", "Armar la lista"]);
});

test("tolera notas sin formato fijo", () => {
  const p = leerPlan("Idea: algo nuevo\nsigue aquí\n\nDecidido:\nUna cosa sin viñeta\n* Otra\n  que sigue\n\n**Pasos**\n1) Uno\n\n## Otra sección\n- no es parte\n");
  assert.equal(p.idea, "algo nuevo sigue aquí");
  assert.deepEqual(p.ideas.map((i) => i.texto), ["Una cosa sin viñeta", "Otra que sigue"]);
  assert.deepEqual(p.pasos, ["Uno"]);
  assert.deepEqual(leerPlan(null), { idea: "", ideas: [], pasos: [] });
  assert.equal(leerPlan("## Decidido\n- <img src=x onerror=alert(1)>").ideas[0].texto, "<img src=x onerror=alert(1)>"); // texto, no HTML
});

test("lo que cambió: nuevas, movidas de título y pasos nuevos", () => {
  const a = leerPlan("## Propuestas\n- A\n- B\n## Pasos\n1. uno"), b = leerPlan("## Decidido\n- A\n## Propuestas\n- B\n- C\n## Pasos\n1. uno\n2. dos");
  assert.deepEqual([...cambios(a, b)].sort(), ["a", "c", "paso dos"]);
  assert.equal(cambios(b, b).size, 0);
});

test("seguir: primera lectura sin destacar; dentro de un turno se acumula; turno nuevo reinicia", () => {
  const l = (s, contenido, turno) => seguir(s, { nota: "n", contenido, turno });
  let s = l(null, "## Decidido\n- A", "t1");
  assert.equal(s.nuevas.size, 0);
  assert.equal(l(s, "## Decidido\n- A", "t2"), s); // repetida: igual
  s = l(s, "## Decidido\n- A\n- B", "t2");
  s = l(s, "## Decidido\n- A\n- B\n- C", "t2");
  assert.deepEqual([...s.nuevas], ["b", "c"]);
  s = l(s, "## Decidido\n- A\n- B\n- C\n- D", "t3");
  assert.deepEqual([...s.nuevas], ["d"]);
  assert.equal(l(s, "## Decidido\n- A\n- B\n- C\n- D", "t9").nuevas.size, 0); // respuesta sin tocar la nota
  assert.deepEqual([...seguir(SIN_NOTA, { nota: "n", contenido: "## Decidido\n- A", turno: "t" }).nuevas], ["a"]);
  assert.equal(seguir(s, { nota: "otra", contenido: "## Decidido\n- Z", turno: "t4" }).nuevas.size, 0);
});

test("qué plan se muestra", () => {
  const f = (plan, nota) => ({ autor: "martita", datos: { plan, ...(nota && { plan_nota: { id: nota } }) } });
  assert.equal(planDe([]), null);
  assert.deepEqual(planDe([f(true, "n1"), f(true)]), { activo: true, nota: { id: "n1" } });
  assert.equal(planDe([f(true, "n1"), { autor: "martita", datos: {} }, f(false)]), null); // cerrado: va en la lista
  assert.deepEqual(planDe([f(true, "n1"), f(false), f(true)]), { activo: true, nota: null }); // plan nuevo: no el anterior
  assert.equal(planDe([f(true), f(false)]), null);
});

test("la lista de planes: del más nuevo al más antiguo, y cuáles se aprobaron", () => {
  const n = (id, titulo, creado_en) => ({ id, titulo, creado_en });
  const notas = [n("a", "Plan 2026-12-20: uno", "2026-12-20T10:00:00Z"), n("b", "Plan 2026-12-22: dos", "2026-12-22T10:00:00Z"),
    n("c", "plan 2026-12-22 tres", "2026-12-22T12:00:00+00:00"), n("d", "Plan 2026-12-21: cuatro", "2026-12-21T10:00:00Z"), n("x", "Plan semanal", "2026-12-23T10:00:00Z")];
  const plan = (nota, creado) => ({ plan: true, nota, creado }), envio = (texto, creado, info = "") => ({ plan: false, encargado: "e", texto, creado, info });
  const filas = [ // llegan del más nuevo al más antiguo
    envio("Enviado. Te aviso cuando Claude Code termine.", "2026-12-23T09:00:00Z"), // otro encargo, ya fuera del modo: no aprueba a «c»
    plan("c", "2026-12-22T12:00:00Z"),
    envio("Enviado. Salimos del modo plan.", "2026-12-22T11:30:00Z"), plan(null, "2026-12-22T11:20:00Z"), // un plan que no alcanzó a tener nota: tampoco a «b»
    plan("b", "2026-12-22T11:00:00Z"),
    envio("Enviado.", "2026-12-21T13:00:00Z", "Revisa las notas b y c."), // solo las cita
    envio("Enviado.", "2026-12-21T12:00:00Z", "Ver la nota d."), plan("nota d", "2026-12-21T11:00:00Z"), // salió del modo y después lo mandó
    envio("Enviado. Salimos del modo plan.", "2026-12-20T12:00:00Z"), plan("a", "2026-12-20T11:00:00Z"),
  ];
  assert.deepEqual(listaDePlanes(notas.map((x) => (x.id === "d" ? { ...x, id: "nota d" } : x)), filas).map((p) => [p.id, p.fecha, p.aprobado]),
    [["c", "2026-12-22", false], ["b", "2026-12-22", false], ["nota d", "2026-12-21", true], ["a", "2026-12-20", true]]);
  assert.deepEqual(listaDePlanes([], filas), []);
});

test("la respuesta de un toque", () => {
  const r = respuestaSobre("Sí. Luego: salgamos del modo plan, ¿ya?", false);
  assert.equal(r, "No me convence esta idea «Sí Luego salgamos del modo plan ya»");
  assert.ok(respuestaSobre("x ".repeat(200), true).length < 160);
  assert.equal(clave("¡Árbol, ya!"), "arbol ya");
});

test("un subtítulo no cierra la sección y una línea hostil no congela", () => {
  assert.equal(leerPlan("## Propuestas\n### Compras\n- a").ideas.length, 1);
  const t = Date.now();
  leerPlan(`## Decidido\n- x (${"tema:paso:".repeat(5000)}`);
  assert.ok(Date.now() - t < 500);
});

test("cada plan recuerda su vista sin tocar la de los demás, y se guardan los 50 últimos", () => {
  let v = recordarVista({}, "a", "tablero");
  v = recordarVista(v, "b", "foco");
  assert.deepEqual(v, { a: "tablero", b: "foco" });
  v = recordarVista(v, "a", "pasos");
  assert.deepEqual(v, { b: "foco", a: "pasos" });
  for (let i = 0; i < 49; i++) v = recordarVista(v, `n${i}`, "arbol");
  assert.equal(Object.keys(v).length, 50);
  assert.equal(v.a, "pasos");
  assert.equal(v.b, undefined); // el que llevaba más sin usarse
});

test("paso 336: título corto solo si el paso dice «Detalle:»", async () => {
  const { partirPaso } = await import("../docs/js/plan-datos.js");
  assert.deepEqual(partirPaso("Guardar y buscar conversaciones. Detalle: poder leerlas desde la web"), { titulo: "Guardar y buscar conversaciones", detalle: "Poder leerlas desde la web" });
  assert.deepEqual(partirPaso("Avisar al celular — Detalle: cuando te toque"), { titulo: "Avisar al celular", detalle: "Cuando te toque" });
  for (const viejo of ["Revisar: qué ramos puedo tomar", "Ver el detalle: cuánto pesa", "Armar la galería. Con ejemplos.", "Anotar el Detalle: de cada gasto en la planilla que usamos en la casa todos los meses del año, que es larguísima y no cabe"]) {
    assert.equal(partirPaso(viejo).detalle, "", viejo);
    assert.equal(partirPaso(viejo).titulo, viejo);
  }
});
