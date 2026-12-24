// Paso 328: el gestor de planes y sesiones (docs/js/gestor-datos.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { idsEnOrden, sesionesDe, lugaresDe, lugarDeSesion, prPorUnir, buscarEn, sumarEnSeccion } from "../docs/js/gestor-datos.js";

const e = (id, sesion, estado, hasta, mas = {}) => ({ id, sesion, estado, hasta, desde: hasta, ...mas });
const plan = { id: "p1", titulo: "Plan 2026-12-20: la Bóveda", pasos: ["Hacer la puerta", "Poner la cerradura"], contenido: "## Pasos\n1. Hacer la puerta\n2. Poner la cerradura" };

test("una sesión junta sus encargos; lo que pasa ahora manda sobre lo último que terminó", () => {
  const s = sesionesDe([e("a", "web.x", "listo", "2026-12-20T10:00"), e("b", "web.x", "curso", "2026-12-20T09:00"), e("c", "", "listo", "2026-12-20T11:00")]);
  assert.deepEqual(s.map((x) => [x.clave, x.estado, x.encargos.length]), [["web.x", "curso", 2], ["c", "listo", 1]]);
  assert.equal(idsEnOrden(s[0]), "b, a"); // el más nuevo, al final
});

test("cada sesión sabe en qué paso está; la suelta, en ninguno", () => {
  const encargos = [e("a", "web.x", "curso", "2026-12-20T10:00", { plan: { id: "p1", paso: 2, texto: "Poner la cerradura" } }),
    e("b", "web.y", "espera", "2026-12-20T11:00"), e("c", "web.z", "listo", "2026-12-20T09:00", { prs: [7] })];
  const sesiones = sesionesDe(encargos), lugares = lugaresDe([plan], encargos);
  assert.deepEqual(lugarDeSesion(sesiones.find((s) => s.clave === "web.x"), lugares), { plan: "p1", paso: 2 });
  assert.equal(lugarDeSesion(sesiones.find((s) => s.clave === "web.y"), lugares), null);
  const z = sesiones.find((s) => s.clave === "web.z"), ahora = Date.parse("2026-12-20T12:00");
  assert.equal(prPorUnir(z, lugares, new Set(), ahora), 7);
  assert.equal(prPorUnir(z, lugares, new Set([7]), ahora), null);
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

test("paso 336: el área va aparte del título y los códigos de un plan no se muestran", async () => {
  const { partesDeSesion } = await import("../docs/js/gestor-datos.js");
  assert.deepEqual(partesDeSesion("voz.que-un-si", "Voz - que un sí mande"), { area: "Voz", tema: "Que un sí mande" });
  assert.deepEqual(partesDeSesion("web.menu", "Menú nuevo"), { area: "Web", tema: "Menú nuevo" });
  assert.deepEqual(partesDeSesion("plan-ec9ef846.paso-3", "Guardar conversaciones"), { area: "", tema: "Guardar conversaciones" });
  assert.deepEqual(partesDeSesion("11111111-1111-1111-1111-111111111111", "Sin nombre"), { area: "", tema: "Sin nombre" });
});

test("paso 336: el estado de un plan con los nombres de siempre", async () => {
  const { estadoVisibleDePlan } = await import("../docs/js/estados.js");
  const va = (estado, x = {}) => ({ estado, pasos: ["listo", "falta"], comenzar: null, ...x });
  assert.equal(estadoVisibleDePlan(va("espera", { comenzar: { numero: 2 } })), "sigue");
  assert.equal(estadoVisibleDePlan(va("espera")), "quieto");
  assert.equal(estadoVisibleDePlan(va("ejecutando")), "curso");
  assert.equal(estadoVisibleDePlan(va("toca", { pasos: ["fallo"] })), "fallo");
  assert.equal(estadoVisibleDePlan(null), null);
});
