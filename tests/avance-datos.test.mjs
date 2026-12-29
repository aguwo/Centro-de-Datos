import { test } from "node:test";
import assert from "node:assert/strict";
import { leerHitos, leerAvance, pasoDe, repartir, requisitos, avanceDe, hayAvance, quePasos, preparacionDe, ESTADOS_PASO, estadoDePlan, prsPendientes, porLanzar } from "../docs/js/avance-datos.js";
import { leerPlan } from "../docs/js/plan-datos.js";
import { encargosDe, renuevaEn } from "../docs/js/encargos-datos.js";
import { loQueToca, mirarPr, mirarTodos } from "../docs/js/github.js";

const PLAN = "11111111-1111-1111-1111-111111111111";
const E1 = "aaaaaaaa-0000-0000-0000-000000000001", E2 = "aaaaaaaa-0000-0000-0000-000000000002";
const PASOS = ["Guardar cada receta con sus ingredientes", "Armar la lista de compras de la semana", "Avisar el sábado en la mañana"];
const nota = (avance) => `## Idea\nRecetas.\n\n## Pasos\n${PASOS.map((p, i) => `${i + 1}. ${p}`).join("\n")}\n\n## Avance\n${avance}`;
const unido = { estado: "unido", sql: false, ia: false, publicado: true };
const de = (avance, encargos = [], prs = new Map(), ahora) => avanceDe({ planId: PLAN, pasos: PASOS, contenido: nota(avance), encargos, prs, ahora });

test("la sección «## Avance» no la lee el plan como ideas ni pasos", () => {
  const p = leerPlan(nota("- Paso 1: Guardar cada receta con sus ingredientes | PR #7"));
  assert.deepEqual(p.pasos, PASOS);
  assert.equal(p.ideas.length, 0);
});

test("lee una línea de avance", () => {
  const [f] = leerAvance(nota(`- Paso 2: ${PASOS[1]} | PR #7 y #9 | base de datos: no hace falta | IA: falta | sesión: recetas.lista | encargo: ${E1}`));
  assert.deepEqual(f, { numero: 2, texto: PASOS[1], prs: [7, 9], sql: "no", ia: "falta", sesiones: ["recetas.lista"], encargos: [E1], estado: null, faltan: [], yaHizo: [] });
});

test("un paso se reconoce por su texto aunque el plan se haya reordenado; el número solo sirve si el texto no calza", () => {
  assert.equal(pasoDe(PASOS, { texto: PASOS[2], numero: 1 }), 2);
  assert.equal(pasoDe(PASOS, { texto: "Otra cosa escrita distinto", numero: 2 }), 1);
  assert.equal(pasoDe(PASOS, { texto: "", numero: 9 }), null);
});

test("reparte encargos: por su plan, por la nota y los reintentos; los de otro plan no entran", () => {
  const encargos = [
    { id: E1, plan: { id: PLAN, paso: 3, texto: PASOS[1] }, sesion: "a.b", hasta: "2026-12-01" },
    { id: E2, reintentoDe: E1, sesion: "a.b", hasta: "2026-12-02" },
    { id: "x", plan: { id: "otro", paso: 1, texto: PASOS[0] }, sesion: "recetas.vieja" },
    { id: "y", sesion: "recetas.vieja" },
    { id: "z", sesion: "otra.cosa" },
  ];
  const r = repartir(PLAN, PASOS, leerAvance(nota(`- Paso 1: ${PASOS[0]} | sesión: recetas.vieja`)), encargos);
  assert.deepEqual(r.porPaso.map((l) => l.map((e) => e.id)), [["y"], [E2, E1], []]);
});

test("una sesión reutilizada en dos pasos no se adivina", () => {
  const r = repartir(PLAN, PASOS, leerAvance(nota(`- Paso 1: x | sesión: a.b\n- Paso 2: y | sesión: a.b`)), [{ id: "y", sesion: "a.b" }]);
  assert.deepEqual(r.porPaso.map((l) => l.length), [0, 0, 0]);
});

test("un PR abierto no es un paso terminado: te toca unir", () => {
  const a = de("- Paso 1: x | PR #7", [], new Map([[7, { estado: "abierto", sql: null, ia: null, publicado: false }]]));
  assert.equal(a.pasos[0].estado, "toca");
  assert.equal(a.teToca[0].tipo, "unir");
  assert.equal(a.titulo, "0 de 3 terminados");
});

test("unido, publicado y sin SQL ni conector: terminado", () => {
  const a = de("- Paso 1: x | PR #7", [], new Map([[7, unido]]));
  assert.equal(a.pasos[0].estado, "listo");
  assert.equal(a.titulo, "1 de 3 terminados");
});

test("unido pero el conector cambió y nadie anotó que se publicó: falta, y se puede pedir", () => {
  const a = de("- Paso 1: x | PR #7", [], new Map([[7, { ...unido, ia: true }]]));
  assert.equal(a.pasos[0].requisitos.find((r) => r.id === "ia").estado, "falta");
  assert.equal(a.teToca[0].tipo, "pedir");
  assert.equal(de("- Paso 1: x | PR #7 | IA: publicada", [], new Map([[7, { ...unido, ia: true }]])).pasos[0].estado, "listo");
});

test("si GitHub no contesta, falta comprobarlo y no cuenta, salvo que la nota lo dé por terminado", () => {
  const a = de("- Paso 1: x | PR #7");
  assert.equal(a.pasos[0].estado, "falta");
  assert.equal(de("- Paso 1: x | PR #7 | estado: terminado").pasos[0].estado, "listo");
  assert.ok(a.pasos[0].requisitos.some((r) => r.estado === "nose"));
  assert.equal(a.titulo, "0 de 3 terminados");
});

test("sin PR ni nada anotado, un encargo terminado pide confirmar", () => {
  const a = de("", [{ id: E1, estado: "listo", plan: { id: PLAN, paso: 1, texto: PASOS[0] } }]);
  assert.equal(a.pasos[0].estado, "toca");
  assert.equal(a.teToca[0].boton, "Ya está listo");
  assert.equal(a.pasos[1].estado, "falta");
  assert.equal(de("").anotado, false);
  assert.deepEqual(a.pasos[0].requisitos, []);
  assert.equal(de("- Paso 1: x | estado: terminado").pasos[0].estado, "listo");
});

test("requisitos: con dos PR tienen que cumplir los dos", () => {
  const r = requisitos({ prs: [{ n: 1, ...unido }, { n: 2, estado: "abierto", publicado: false }], sql: null, ia: null });
  assert.equal(r.find((x) => x.id === "unido").estado, "falta");
});

test("un fallo por cupo deja reintentar recién cuando se renueva, aunque sea al día siguiente", () => {
  const texto = "Claude Code no pudo.\n\nYou've hit your 5-hour limit · resets 2:20am (America/Santiago)";
  const fallo = "2026-12-23T02:00:00Z"; // 23:00 del 22 en Santiago
  assert.equal(renuevaEn(texto, fallo), Date.parse("2026-12-23T05:20:00Z"));
  assert.equal(renuevaEn("sin cupo", fallo), null);
  const filas = [
    { id: "1", creado: "2026-12-23T01:00:00Z", texto: "Enviado", datos: { encargado: E1, encargo_info: { texto: "hazlo", sesion: "a.b", plan: { id: PLAN, paso: 1, texto: PASOS[0] } } } },
    { id: "2", creado: fallo, texto, datos: { encargo_listo: E1, ok: false } },
  ];
  const antes = Date.parse("2026-12-23T03:00:00Z"), despues = Date.parse("2026-12-23T06:00:00Z");
  const [e] = encargosDe(filas, null, antes);
  assert.equal(e.plan.paso, 1);
  assert.equal(de("", [e], new Map(), antes).teToca[0].renueva, Date.parse("2026-12-23T05:20:00Z"));
  assert.equal(de("", [e], new Map(), despues).teToca[0].renueva, null);
  assert.equal(de("", [e], new Map(), despues).pasos[0].estado, "fallo");
});

test("lo que toca un PR: el VERSION de todos los pasos no es publicar el conector", () => {
  const version = { filename: "supabase/functions/mcp/servidor.ts", patch: "@@ -1 +1 @@\n-const VERSION = \"1\";\n+const VERSION = \"2\";" };
  assert.deepEqual(loQueToca([version, { filename: "docs/js/a.js" }]), { sql: false, ia: false });
  assert.deepEqual(loQueToca([{ ...version, patch: `${version.patch}\n+otra();` }, { filename: "supabase/migrations/0052_x.sql" }]), { sql: true, ia: true });
});

test("estado de un PR: unido y publicado queda guardado; si GitHub falla, se conserva lo sabido", async () => {
  const pide = async (url) => (url.includes("/files") ? [] : url.includes("/statuses") ? [{ state: "success" }]
    : url.includes("/deployments") ? [{ id: 1 }] : { merged_at: "2026-12-01T00:00:00Z", merge_commit_sha: "abc", state: "closed" });
  const p = await mirarPr(7, undefined, pide, 1000);
  assert.deepEqual([p.estado, p.publicado, p.final], ["unido", true, true]);
  const falla = async () => { throw new Error("403"); };
  assert.equal(await mirarPr(7, p, falla, 9e9), p);
  assert.deepEqual(await mirarPr(8, undefined, falla), { visto: 0, viejo: true });
});

test("sin cuota de GitHub se deja de preguntar y lo sabido queda marcado como viejo", async () => {
  let veces = 0;
  const falla = async () => { veces++; throw Object.assign(new Error("403"), { cupo: true }); };
  const guardados = { 9: { estado: "abierto", visto: 0 } };
  const van = await mirarTodos([8, 9], guardados, falla, 1e9);
  assert.equal(veces, 1);
  assert.deepEqual([van.get(9).estado, van.get(9).viejo], ["abierto", true]);
  await mirarTodos([8, 9], guardados, falla, 1e9 + 60e3);
  assert.equal(veces, 1);
});

test("un merge cuyo despliegue se canceló cuenta como publicado si salió uno posterior", async () => {
  const pide = async (url) => (url.includes("/files") ? [] : url.includes("/1/statuses") ? [{ state: "failure" }] : url.includes("/statuses") ? [{ state: "success" }]
    : url.includes("?sha=") ? [{ id: 1 }] : url.includes("/deployments?") ? [{ id: 2, created_at: "2026-12-02T00:00:00Z" }] : { merged_at: "2026-12-01T00:00:00Z", state: "closed" });
  assert.equal((await mirarPr(7, undefined, pide, 1000)).publicado, true);
});

test("una sesión reutilizada no arrastra encargos ajenos, un PR reemplazado no bloquea y sin PR solo cierra la nota", () => {
  const ajeno = { id: E2, estado: "curso", sesion: "a.b" };
  assert.notEqual(de(`- Paso 1: ${PASOS[0]} | sesión: a.b | encargo: ${E1}`, [ajeno]).pasos[0].estado, "curso");
  const prs = new Map([[300, { estado: "cerrado", sql: false, ia: false, publicado: false }], [310, unido]]);
  assert.equal(de("- Paso 1: x | PR #300 y #310", [], prs).pasos[0].estado, "listo");
  assert.notEqual(de("- Paso 1: x | base de datos: hecho").pasos[0].estado, "listo");
  assert.equal(de("- Paso 1: x | base de datos: hecho | estado: terminado").pasos[0].estado, "listo");
});

test("un encargo que hizo varios pasos sale en todos, y en «Ahora» cuenta una vez", () => {
  const e = { id: E1, estado: "curso", sesion: "a.b", plan: { id: PLAN } };
  const a = de(`- Paso 1: ${PASOS[0]} | encargo: ${E1}\n- Paso 3: ${PASOS[2]} | encargo: ${E1}\n- Paso 3: ${PASOS[2]} | encargo: ${E1}`, [e]);
  assert.deepEqual(a.pasos.map((p) => p.encargos.length), [1, 0, 1]);
  assert.deepEqual(a.corriendo.map((c) => c.pasos), [[1, 3]]);
});

test("un PR abierto de un trabajo a medias no está «Programado» ni pide unirlo", () => {
  const prs = new Map([[7, { estado: "abierto", sql: null, ia: null, publicado: false }]]);
  const fallo = { id: E1, estado: "fallo", reintento: "si", plan: { id: PLAN, paso: 1, texto: PASOS[0] } };
  const a = de("- Paso 1: x | PR #7", [fallo], prs);
  assert.equal(a.pasos[0].requisitos[0].estado, "falta");
  assert.equal(a.teToca[0].tipo, "reintentar");
  assert.equal(de("- Paso 1: x | PR #7", [], prs).pasos[0].requisitos[0].estado, "nose");
  assert.equal(de("- Paso 1: x | PR #7", [{ ...fallo, estado: "listo" }], prs).pasos[0].requisitos[0].estado, "hecho");
});

// Paso 314: ningún paso con un encargo terminado queda sin un estado claro.
test("el estado que escribe el cerebro: falta qué, no pudo y terminado", () => {
  const listo = { id: E1, estado: "listo", plan: { id: PLAN, paso: 1, texto: PASOS[0] } }, abierto = new Map([[7, { estado: "abierto", sql: null, ia: null, publicado: false }]]);
  const uno = (campos, e = listo, prs) => de(`- Paso 1: ${PASOS[0]} | ${campos} | encargo: ${E1}`, e ? [e] : [], prs);
  const r = uno("estado: falta reiniciar martita.service, probar por voz");
  assert.equal(r.pasos[0].estado, "toca");
  // Paso 362: el reinicio tiene su botón; probar es de él y se marca después.
  assert.deepEqual([r.teToca[0].que, r.teToca[0].por, r.pasos[0].marcar], ["Reinicia martita", "Falta probar por voz.", false]);
  assert.deepEqual(r.pasos[0].requisitos.map((x) => x.nombre), ["Reiniciar martita.service", "Probar por voz"]);
  assert.equal(uno("estado: falta que confirmes si quedó listo").teToca[0].que, "Confirma si quedó listo");
  assert.equal(uno("estado: en curso").pasos[0].estado, "toca");
  assert.equal(uno("estado: terminado").pasos[0].estado, "listo");
  // El PR ya es un requisito: no sale dos veces, y toca unirlo.
  const p = uno("PR #7 | estado: falta unir el PR #7", listo, abierto);
  assert.equal(p.teToca[0].tipo, "unir");
  assert.ok(!p.pasos[0].requisitos.some((x) => x.id === "otro"));
  // Unido y publicado, pero falta algo más: no está terminado.
  assert.equal(uno("PR #7 | estado: falta probar en el iPhone", listo, new Map([[7, unido]])).pasos[0].estado, "toca");
  assert.equal(uno("estado: no pudo, se acabó el cupo", null).pasos[0].estado, "fallo");
  assert.equal(uno("estado: no pudo, se acabó el cupo", { ...listo, estado: "fallo" }).pasos[0].estado, "fallo");
});

test("con varias líneas de un paso manda la última que dice su estado", () => {
  assert.equal(de("- Paso 1: x | estado: falta la segunda parte\n- Paso 1: x | estado: terminado\n- Paso 1: x | sesión: a.b").pasos[0].estado, "listo");
  assert.equal(de("- Paso 1: x | estado: terminado\n- Paso 1: x | estado: no pudo, sin cupo").pasos[0].estado, "fallo");
});

test("ninguna combinación deja un paso en «No se sabe»", () => {
  const prs = [undefined, {}, { estado: "abierto" }, { estado: "cerrado" }, unido, { ...unido, sql: null, ia: null, publicado: null }];
  for (const estado of ["listo", "fallo", "perdido"]) for (const pr of prs) for (const dicho of ["", " | estado: terminado", " | estado: en curso", " | estado: falta algo", " | estado: no pudo, x", " | estado: quizás"]) {
    const a = de(`- Paso 1: ${PASOS[0]}${pr ? " | PR #7" : ""}${dicho} | encargo: ${E1}`, [{ id: E1, estado }], pr?.estado ? new Map([[7, pr]]) : new Map());
    assert.ok(["listo", "toca", "fallo", "falta"].includes(a.pasos[0].estado));
    if (a.pasos[0].estado === "falta") assert.ok(a.pasos[0].requisitos.length, "si falta algo, se dice qué");
  }
});

test("lo anotado como falta no se esconde si ningún requisito lo dice; un PR cerrado no tapa un terminado", () => {
  const listo = { id: E1, estado: "listo" }, prs = new Map([[7, unido]]);
  for (const x of ["publicar el conector", "aplicar el SQL", "comprobar que el PR ande en el iPhone", "unir el PR #70"]) {
    const a = de(`- Paso 1: x | PR #7 | estado: falta ${x} | encargo: ${E1}`, [listo], prs);
    // Paso 362: lo que no es de él ya no «le toca», pero el paso no se da por terminado.
    assert.notEqual(a.pasos[0].estado, "listo", x);
    assert.ok(a.pasos[0].requisitos.some((r) => r.estado === "falta"), x);
  }
  assert.equal(de("- Paso 1: x | PR #7 | estado: falta unir el PR #7", [listo], prs).pasos[0].estado, "listo");
  assert.equal(de("- Paso 1: x | PR #7 | estado: terminado", [], new Map([[7, { estado: "cerrado" }]])).pasos[0].estado, "listo");
});

test("mientras se planea no hay avance; lo que ya consta manda aunque el plan se retome (paso 313)", () => {
  const nueva = `## Idea\nRecetas.\n\n## Pasos\n1. ${PASOS[0]}`, si = (x) => hayAvance({ planId: PLAN, contenido: nueva, ...x });
  const e = (estado, id = PLAN) => ({ id: E1, estado, plan: { id } });
  assert.equal(si({}), false);
  assert.equal(si({ encargos: [e("espera")] }), false);
  assert.equal(si({ encargos: [e("curso", "otro")] }), false);
  assert.equal(si({ encargos: [e("curso")] }), true);
  assert.equal(si({ aprobado: true }), true);
  assert.equal(si({ contenido: nota(`- Paso 1: ${PASOS[0]} | estado: terminado`) }), true);
  const que = (x) => quePasos({ planId: PLAN, contenido: nueva, leyo: true, aprobado: false, ...x });
  assert.equal(que({ planId: undefined, leyo: false, aprobado: null }), "preparacion"); // todavía sin nota
  assert.equal(que({ leyo: false }), "cargando");
  assert.equal(que({ aprobado: null }), "cargando"); // la lista de planes no ha llegado
  assert.equal(que({ aprobado: null, encargos: [e("listo")] }), "avance");
  assert.equal(que({ aprobado: true }), "avance");
  assert.equal(que({}), "preparacion");
  const p = preparacionDe(PASOS);
  assert.deepEqual(p.pasos.map((x) => [x.numero, x.texto, ESTADOS_PASO[x.estado]]), PASOS.map((t, i) => [i + 1, t, "Por hacer"]));
  assert.deepEqual([p.aprobado, p.titulo, p.teToca], [false, undefined, undefined]);
});

// Paso 316: cómo va un plan en la lista.
const va = (avance, { encargos = [], prs = new Map(), aprobado = false, pasos = PASOS, ahora = Date.parse("2026-12-03") } = {}) => estadoDePlan({ planId: PLAN, pasos, contenido: nota(avance), encargos, prs, aprobado, ahora });
const enc = (id, estado, paso, extra = {}) => ({ id, estado, sesion: "a.b", desde: "2026-12-01", plan: { id: PLAN, ...(paso && { paso, texto: PASOS[paso - 1] }) }, ...extra });

test("estado del plan: en preparación, en espera, ejecutando y terminado", () => {
  assert.equal(va("").estado, "preparacion");
  const espera = va("", { aprobado: true });
  assert.deepEqual([espera.estado, espera.hechos, espera.total, espera.sinAnotar, espera.actual.numero], ["espera", 0, 3, true, 1]);
  const corre = va("- Paso 1: x | estado: terminado", { encargos: [enc(E1, "curso", 2)] });
  assert.deepEqual([corre.estado, corre.hechos, corre.actual.numero, corre.falta], ["ejecutando", 1, 2, null]);
  // Paso 323: un estado por paso, en su lugar, aunque se terminen en desorden.
  assert.deepEqual(va("- Paso 3: x | estado: terminado", { encargos: [enc(E1, "curso", 2)] }).pasos, ["falta", "curso", "listo"]);
  assert.equal(va("", { encargos: [enc(E1, "curso")] }).estado, "ejecutando"); // un encargo sin paso
  const todo = va(PASOS.map((p, i) => `- Paso ${i + 1}: ${p} | estado: terminado`).join("\n"));
  assert.deepEqual([todo.estado, todo.hechos, todo.actual, todo.falta], ["terminado", 3, null, null]);
  assert.equal(va("", { aprobado: true, pasos: [] }).estado, "espera"); // sin pasos no hay nada que dar por terminado
});

test("un fallo viejo que ya no se reintenta no reabre un paso terminado", () => {
  const e = { id: E1, estado: "fallo", reintento: "no", plan: { id: PLAN, paso: 1, texto: PASOS[0] } };
  const de = (contenido) => avanceDe({ planId: PLAN, pasos: PASOS, contenido, encargos: [e] });
  assert.equal(de("").teToca[0].boton, "Pedir de nuevo");
  const hecho = de(`## Avance\n- Paso 1: ${PASOS[0]} | estado: terminado`);
  assert.deepEqual([hecho.pasos[0].estado, hecho.teToca.length], ["listo", 0]);
});

test("un paso que falló deja el plan en Te toca, con la razón, aunque haya otro corriendo y ya no se pueda reintentar", () => {
  const r = va("- Paso 1: x | estado: no pudo, se cortó la red", { encargos: [enc(E2, "curso", 2)] });
  assert.deepEqual([r.estado, r.falta.que, r.falta.razon, r.actual.numero], ["toca", "Decidir sobre el paso 1, que no pudo", "se cortó la red", 2]);
  const s = va("", { encargos: [enc(E1, "fallo", 3, { resultado: "Faltaba una llave." })] });
  assert.deepEqual([s.estado, s.falta.razon], ["toca", "Faltaba una llave."]);
  // Lo que quedó a medias no se pide unir.
  const t = va("- Paso 1: x | PR #7 | estado: no pudo, pruebas", { prs: new Map([[7, { estado: "abierto" }]]) });
  assert.deepEqual([t.falta.que, t.mas], ["Decidir sobre el paso 1, que no pudo", 0]);
});

test("un encargo sin paso que falló pesa solo si después no hubo otro", () => {
  const malo = enc(E1, "fallo", null, { resultado: "Sin cupo." }), bueno = enc(E2, "listo", null, { desde: "2026-12-02" });
  assert.equal(va("", { aprobado: true, encargos: [malo] }).falta.que, "Decidir sobre un encargo que no pudo");
  assert.equal(va("", { aprobado: true, encargos: [malo, bueno] }).estado, "espera");
  assert.equal(va("", { aprobado: true, encargos: [malo], ahora: Date.parse("2026-12-20") }).estado, "espera"); // viejo
});

test("lo primero que falta: fallo, «sí», unir, instalar y probar; el resto se cuenta", () => {
  const avance = `- Paso 1: x | estado: falta probar en el iPhone, reiniciar martita.service
- Paso 2: y | PR #7 | estado: falta unir el PR #7`;
  const prs = new Map([[7, { estado: "abierto", sql: true }]]);
  const r = va(avance, { prs });
  assert.deepEqual([r.estado, r.falta.que, r.falta.paso, r.mas], ["toca", "Unir el PR #7", 2, 3]); // unir, SQL, reiniciar, probar
  assert.equal(va(avance, { prs, encargos: [enc(E1, "espera", 3)] }).falta.que, "Di «sí» para empezar el paso 3");
  assert.equal(va(`${avance}\n- Paso 3: z | estado: no pudo, x`, { prs }).falta.paso, 3);
  const uno = va("- Paso 1: x | estado: falta probar en el iPhone, reiniciar martita.service");
  assert.deepEqual([uno.falta.que, uno.mas], ["Reiniciar martita.service", 1]);
});

test("si GitHub no contesta, se dice «sin comprobar» en vez de pedir unir; lo que dice GitHub ahora manda", () => {
  const avance = "- Paso 1: x | PR #7 | estado: falta unir el PR #7";
  assert.equal(va(avance).falta.que, "PR #7 sin comprobar");
  assert.equal(va(avance, { prs: new Map([[7, { estado: "abierto" }]]) }).falta.que, "Unir el PR #7");
  assert.notEqual(va(avance, { prs: new Map([[7, unido]]) }).falta?.que, "Unir el PR #7");
  const viejo = new Map([[7, { estado: "abierto", viejo: true }]]);
  assert.equal(va("- Paso 1: x | PR #7 | estado: falta reiniciar martita", { prs: viejo }).mas, 0); // el cerebro ya lo vio unido
  assert.equal(va("- Paso 1: x | PR #7 | estado: falta rehacer el PR #7 que se cerró sin unir").falta.que, "Decidir sobre el PR #7, que se cerró sin unir");
  assert.equal(va("- Paso 1: x | PR #7 | estado: falta comprobar el PR #7").falta, null);
  assert.equal(va("- Paso 1: x | PR #7 | estado: falta unir el PR #7 y reiniciar martita", { prs: new Map([[7, unido]]) }).falta.que, "Reiniciar martita");
});

test("un paso terminado no se deshace por lo que GitHub dijo antes, y sus PR no se consultan", () => {
  const avance = `- Paso 1: ${PASOS[0]} | PR #7 | estado: terminado\n- Paso 2: ${PASOS[1]} | PR #8`;
  const r = va(avance, { prs: new Map([[7, { estado: "abierto", publicado: false }]]) });
  assert.equal(r.hechos, 1);
  assert.deepEqual(prsPendientes([{ contenido: nota(avance), pasos: PASOS }]), [8]);
});

// ---------- paso 319: hitos y «Comenzar» ----------
const PASOS_319 = ["Construir la caja aislada para los bloques.", "Probar la caja con un bloque de verdad.", "Seguir con los permisos de los bloques."];
const nota319 = (hitos, avance = "") => `## Pasos\n${PASOS_319.map((p, i) => `${i + 1}. ${p}`).join("\n")}\n\n## Hitos\n${hitos.map((h, i) => `- Paso ${i + 1}: ${h}`).join("\n")}${avance && `\n\n## Avance\n${avance}`}`;
const fila319 = (n, resto) => `- Paso ${n}: ${PASOS_319[n - 1]} | ${resto}`;
const va319 = (contenido, x = {}) => estadoDePlan({ planId: "p", pasos: PASOS_319, contenido, aprobado: true, ...x });
const LISTOS = [fila319(1, "estado: terminado"), fila319(2, "estado: terminado")].join("\n");
const PR = "PR unido y publicado";

test("319: lee los hitos y lo que el cerebro comprobó", () => {
  const h = leerHitos(nota319(["PR #7 unido; tarea D3 hecha | va: falta tarea D3 hecha", "lo confirma Agustín | va: cumplido", `${PR} | modelo: opus`]));
  assert.deepEqual(h.get(1).hitos.map((x) => x.estado), ["hecho", "falta"]);
  assert.deepEqual([h.get(2).hitos[0].estado, h.get(2).tuyo, h.get(3).hitos[0].estado, h.get(3).tuyo], ["hecho", true, "falta", false]);
  assert.equal(leerHitos("## Pasos\n1. a").size, 0);
});

test("319: un plan en espera ofrece comenzar el paso que sigue", () => {
  const v = va319(nota319([PR, PR, PR], LISTOS));
  assert.deepEqual([v.estado, v.hechos, v.comenzar.numero, v.comenzar.seguir], ["espera", 2, 3, false]);
});

test("319: con el primer PR de dos, el paso no termina ni te toca: se puede seguir", () => {
  const v = va319(nota319([PR, PR, "2 PR unidos y publicados"], `${LISTOS}\n${fila319(3, "PR #7 | base de datos: no | IA: no | estado: falta hacer 1 PR más")}`), { prs: new Map([[7, { estado: "unido", publicado: true, sql: false, ia: false, final: true }]]) });
  assert.deepEqual([v.estado, v.hechos, v.falta, v.comenzar.numero, v.comenzar.seguir], ["espera", 2, null, 3, true]);
});

test("319: sin botón si algo corre, espera tu «sí», falló, te toca, terminó o no está aprobado", () => {
  const e = (estado) => ({ encargos: [{ id: "e", estado, desde: "2026-12-23T10:00:00Z", plan: { id: "p", paso: 3, texto: PASOS_319[2] } }] });
  const n = nota319([PR, PR, PR], LISTOS), con = (resto) => nota319([PR, PR, PR], `${LISTOS}\n${fila319(3, resto)}`);
  for (const [contenido, x] of [[n, e("curso")], [n, e("espera")], [n, e("fallo")], [con("PR #7 | estado: falta unir el PR #7"), {}], [con("estado: falta aplicar la base de datos"), {}], [con("estado: en curso"), {}], [con("estado: terminado"), {}]]) assert.equal(va319(contenido, x).comenzar, null, contenido);
  assert.equal(va319(nota319([PR, PR, PR]), { aprobado: false }).comenzar, null);
});

test("319: el paso que solo confirma Agustín le toca cuando los de antes terminaron", () => {
  const h = [PR, PR, "lo confirma Agustín"];
  const v = va319(nota319(h, LISTOS));
  assert.deepEqual([v.estado, v.comenzar, v.falta.paso], ["toca", null, 3]);
  assert.equal(va319(nota319(h, fila319(1, "estado: terminado"))).comenzar.numero, 2);
  assert.equal(va319(nota319([PR, PR, "Agustín elige el diseño"], LISTOS)).estado, "toca"); // lo que no se puede comprobar
  for (const x of ["2 PR unidos y publicados", "PR #7 unido", "base de datos aplicada", "conector publicado", "cerebro a1b2c3d instalado", "martita-voz.service reiniciado", "decisión «Sin nombre» creada", "tarea D3 hecha"]) assert.equal(leerHitos(nota319([x])).get(1).tuyo, false, x);
  for (const x of ["PR sin unir", "tarea hecha", "nota creada", "que quede bonito"]) assert.equal(leerHitos(nota319([x])).get(1).tuyo, true, x);
});

test("319: con hito, un PR unido no basta para darlo por terminado", () => {
  const prs = new Map([[7, { estado: "unido", publicado: true, sql: false, ia: false, final: true }]]);
  assert.equal(va319(nota319([PR, PR, PR], fila319(1, "PR #7 | estado: falta comprobar PR unido y publicado")), { prs }).hechos, 0);
  assert.equal(va319(nota319([PR, PR, PR], fila319(1, "PR #7 | estado: terminado")), { prs }).hechos, 1);
});

test("«Lanzar una sesión» no sale sobre trabajo en marcha, hecho o sin comprobar", () => {
  const paso = { estado: "hacer", toca: null, dicho: null, faltan: [], encargos: [] };
  const de = (p, a = {}) => porLanzar({ aprobado: true, aMano: false, sueltos: [], pasos: [{ ...paso, ...p }], ...a }, 1);
  assert.equal(de({}), true);
  assert.equal(de({ estado: "falta", dicho: "curso" }), false);
  assert.equal(de({ estado: "falta", faltan: ["unir el PR #5"] }), false);
  assert.equal(de({ estado: "listo" }), false);
  assert.equal(de({ encargos: [{ estado: "espera" }] }), false);
  assert.equal(de({}, { sueltos: [{ estado: "curso" }] }), false);
  assert.equal(de({}, { aprobado: false }), false);
});

// El turno de un paso: lo suyo de uno que todavía no llega no es «Te toca».
const DOS = ["Instalar la galería", "Abrirlo por el dominio"];
const notaTurno = (primero) => `## Avance\n${primero}- Paso 2: ${DOS[1]} | estado: falta comprar el dominio, abrir el túnel | encargo: 320b72bb-8eb4-4b2e-8fd8-bae8fda4a706`;
const vaTurno = (contenido) => estadoDePlan({ planId: "p", pasos: DOS, contenido, aprobado: true });

const conPr = (contenido) => estadoDePlan({ planId: "p", pasos: DOS, contenido: contenido.replace("Paso 2: " + DOS[1] + " |", "Paso 2: " + DOS[1] + " | PR #7 |"), aprobado: true,
  prs: new Map([[7, { n: 7, estado: "unido", publicado: true, sql: false, ia: false }]]) });

test("con el PR ya unido, tampoco: ni botón ni paso en amarillo", () => {
  const v = conPr(notaTurno(""));
  assert.deepEqual(v.teToca, []);
  assert.deepEqual(v.faltan, []);
  assert.equal(v.pasos[1], "hacer");
  assert.deepEqual(conPr(notaTurno(`- Paso 1: ${DOS[0]} | estado: terminado\n`)).teToca.map((t) => t.que), ["Falta comprar el dominio"]);
});

test("lo tuyo de un paso cuyo turno no llegó no sale como «Te toca»", () => {
  const v = vaTurno(notaTurno(""));
  assert.deepEqual(v.teToca, []);
  assert.deepEqual(v.faltan, []);
  assert.notEqual(v.pasos[1], "toca");
  assert.notEqual(v.estado, "toca");
});

test("y sale en cuanto terminan los de antes", () => {
  const v = vaTurno(notaTurno(`- Paso 1: ${DOS[0]} | estado: terminado\n`));
  assert.deepEqual(v.faltan.map((x) => x.que), ["Comprar el dominio"]);
  assert.equal(v.estado, "toca");
});

test("probar o confirmar algo de un paso posterior ya hecho sigue saliendo", () => {
  const v = vaTurno(`## Avance\n- Paso 2: ${DOS[1]} | estado: falta que confirmes si quedó listo`);
  assert.equal(v.faltan.length, 1);
});

test("por llegar: lo que sigue a algo ya hecho sale igual, y la compra no se cuela al lado", () => {
  const de = (falta) => conPr(`## Avance\n- Paso 2: ${DOS[1]} | estado: falta ${falta}`).teToca.map((t) => [t.que, t.por]);
  assert.equal(de("correr sistema/encargos/instalar.sh").length, 1);
  assert.deepEqual(de("comprar el dominio, probarlo").map((x) => x[0]), ["Falta probarlo"]);
  assert.doesNotMatch(String(de("comprar el dominio, reiniciar martita")), /dominio/);
});
