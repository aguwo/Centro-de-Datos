// Paso 328: el gestor de planes y sesiones (docs/js/gestor-datos.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { idsEnOrden, sesionesDe, lugaresDe, lugarDeSesion, bandejaDe, buscarEn, sumarEnSeccion } from "../docs/js/gestor-datos.js";

const e = (id, sesion, estado, hasta, mas = {}) => ({ id, sesion, estado, hasta, desde: hasta, ...mas });
const plan = { id: "p1", titulo: "Plan 2026-12-20: la Bóveda", pasos: ["Hacer la puerta", "Poner la cerradura"], contenido: "## Pasos\n1. Hacer la puerta\n2. Poner la cerradura" };

test("una sesión junta sus encargos; lo que pasa ahora manda sobre lo último que terminó", () => {
  const s = sesionesDe([e("a", "web.x", "listo", "2026-12-20T10:00"), e("b", "web.x", "curso", "2026-12-20T09:00"), e("c", "", "listo", "2026-12-20T11:00")]);
  assert.deepEqual(s.map((x) => [x.clave, x.estado, x.encargos.length]), [["web.x", "curso", 2], ["c", "listo", 1]]);
  assert.equal(idsEnOrden(s[0]), "b, a"); // el más nuevo, al final
});

test("cada sesión sabe en qué paso está y las sueltas van a la bandeja con lo de los planes", () => {
  const encargos = [e("a", "web.x", "curso", "2026-12-20T10:00", { plan: { id: "p1", paso: 2, texto: "Poner la cerradura" } }),
    e("b", "web.y", "espera", "2026-12-20T11:00"), e("c", "web.z", "listo", "2026-12-20T09:00", { prs: [7] })];
  const sesiones = sesionesDe(encargos), lugares = lugaresDe([plan], encargos);
  assert.deepEqual(lugarDeSesion(sesiones.find((s) => s.clave === "web.x"), lugares), { plan: "p1", paso: 2 });
  const va = [{ faltan: [{ que: "Unir el PR #3", paso: 1, orden: 2, clave: "Unir el PR #3" }] }];
  const items = bandejaDe({ planes: [plan], va, sesiones, lugares, ahora: Date.parse("2026-12-20T12:00") });
  assert.deepEqual(items.map((x) => [x.que, x.paso, x.sesion]), [["Unir el PR #3", 1, null], ["Di «sí» para empezar", null, "web.y"], ["Unir el PR #7", null, "web.z"]]);
  assert.equal(bandejaDe({ planes: [], va: [], sesiones, lugares: new Map(), unidos: new Set([7]), ahora: Date.parse("2026-12-20T12:00") }).some((x) => x.sesion === "web.z"), false);
});

test("Ctrl K busca planes, pasos y sesiones sin fijarse en tildes", () => {
  const van = buscarEn("boveda", { planes: [plan], sesiones: [], titulo: () => "" });
  assert.deepEqual(van.map((x) => x.tipo), ["plan", "paso", "paso"]);
  assert.equal(buscarEn("cerradura", { planes: [plan], sesiones: [], titulo: () => "" })[0].paso, 2);
});

test("anotar en una sección no toca lo demás", () => {
  assert.equal(sumarEnSeccion("## Avance\n- uno\n\n## Otra\nx", "Avance", "- dos"), "## Avance\n- uno\n- dos\n\n## Otra\nx");
  assert.equal(sumarEnSeccion("texto", "Avance", "- dos"), "texto\n\n## Avance\n- dos");
});
