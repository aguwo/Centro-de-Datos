// Paso 335: las conversaciones en el gestor.
import { test } from "node:test";
import assert from "node:assert/strict";
import { sumarConversaciones, resumenDeHizo, juntarMensajes, nombreDeModelo } from "../docs/js/conversacion-datos.js";

test("suma las conversaciones sin encargo, de los últimos días y una por sesión", () => {
  const ahora = Date.parse("2026-12-24T12:00:00Z");
  const van = sumarConversaciones([{ clave: "web.uno" }], [
    { id: "a", sesion: "web.uno", hasta: "2026-12-24T11:00:00Z" },
    { id: "b", sesion: null, titulo: "Suelta", modelo: "claude-opus-5-6", hasta: "2026-12-23T11:00:00Z" },
    { id: "c", sesion: "web.dos", hasta: "2026-12-22T11:00:00Z" },
    { id: "d", sesion: "web.dos", hasta: "2026-12-23T12:00:00Z" },
    { id: "e", sesion: null, hasta: "2026-12-01T11:00:00Z" },
  ], ahora);
  assert.deepEqual(van.map((s) => s.clave), ["web.uno", "web.dos", "b"]);
  assert.equal(van[2].titulo, "Suelta");
});
test("lo que hizo, en una línea", () => {
  assert.equal(resumenDeHizo(["Leyó a"]), "Leyó a");
  assert.equal(resumenDeHizo(["Leyó a", "b"]), "Leyó a, y otra acción");
  assert.equal(resumenDeHizo(["Leyó a", "b", "c"]), "Leyó a, y 2 acciones más");
  assert.equal(nombreDeModelo("claude-sonnet-5-6"), "Sonnet");
  assert.equal(nombreDeModelo(undefined), "");
});
test("un mensaje a medias se reemplaza y quedan en orden", () => {
  const m = (id, orden, texto, hora = "2026-12-24T10:00:00Z") => ({ conversacion: "c", id, orden, texto, hora });
  const van = juntarMensajes([m("a", 0, "hola"), m("b", 5, "")], [m("b", 5, "listo"), m("c", 9, "más")]);
  assert.deepEqual(van.map((x) => x.texto), ["hola", "listo", "más"]);
});

test("paso 336: el último movimiento, en pocas palabras", async () => {
  const { diceDe } = await import("../docs/js/conversacion-datos.js");
  assert.equal(diceDe({ quien: "claude", texto: "Listo.", hizo: ["Leyó a.js", "Probó el buscador"] }), "probó el buscador");
  assert.equal(diceDe({ quien: "claude", texto: "**Ahora** pruebo el `buscador`", hizo: [] }), "ahora pruebo el buscador");
  assert.equal(diceDe({ quien: "yo", texto: "hazlo", hizo: null }), "");
});
