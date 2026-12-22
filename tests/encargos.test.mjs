// Paso 287: los encargos a Claude Code, armados con los mensajes del buzón.
import { test } from "node:test";
import assert from "node:assert/strict";
import { encargosDe, tituloDe, cuando } from "../docs/js/encargos-datos.js";

const ahora = Date.parse("2026-12-22T12:00:00Z");
const hace = (min) => new Date(ahora - min * 60e3).toISOString();
const msg = (id, datos, min, texto = "x") => ({ id, autor: "martita", texto, datos, creado: hace(min) });
const info = { texto: "Arregla el menú", sesion: "web.menu" };

test("mandado sin resultado: en curso; con resultado: terminado, con la sesión y el texto limpio", () => {
  const envio = msg("1", { encargado: "a", encargo_info: info }, 20);
  const [e] = encargosDe([envio], null, ahora);
  assert.deepEqual([e.estado, e.sesion, e.texto], ["curso", "web.menu", "Arregla el menú"]);
  const fin = msg("2", { encargo_listo: "a", ok: true, encargo_info: info }, 5, "Claude Code terminó.\n\n[Sesión «web.menu»; abrirla a mano: martita-sesion web.menu]\nListo el menú.");
  const lista = encargosDe([fin, envio], null, ahora);
  assert.equal(lista.length, 1);
  assert.deepEqual([lista[0].estado, lista[0].resultado], ["listo", "Listo el menú."]);
});

test("si falló se dice, también en los de antes (sin ok ni info) y aunque falte el envío", () => {
  assert.equal(encargosDe([msg("2", { encargo_listo: "a", ok: false }, 5, "No supe más del encargo.")], null, ahora)[0].estado, "fallo");
  assert.equal(encargosDe([msg("2", { encargo_listo: "a" }, 5, "Claude Code no pudo.\n\nSe cortó")], null, ahora)[0].estado, "fallo");
  const [viejo] = encargosDe([msg("2", { encargo_listo: "a" }, 5, "Claude Code terminó.\n\nHecho")], null, ahora);
  assert.deepEqual([viejo.estado, viejo.resultado, viejo.texto], ["listo", "Hecho", ""]);
});

test("mucho rato sin resultado: sin noticias, no «en curso» para siempre", () => {
  assert.equal(encargosDe([msg("1", { encargado: "a" }, 81)], null, ahora)[0].estado, "perdido");
});

test("espera tu «sí» solo si es el último mensaje y sigue vigente", () => {
  const chat = (min) => msg("p", { encargo: { encargo: "Arregla el menú", sesion: "web.menu" } }, min);
  assert.equal(encargosDe([], chat(9), ahora)[0].estado, "espera");
  assert.equal(encargosDe([], chat(11), ahora).length, 0);
  const voz = (vence) => msg("v", { encargo_voz: { ...info, vence } }, 0);
  assert.equal(encargosDe([], voz(ahora + 30e3), ahora)[0].voz, true);
  assert.equal(encargosDe([], voz(ahora - 1), ahora).length, 0);
  assert.equal(encargosDe([], msg("c", { comando: { nivel: "web" } }, 1), ahora).length, 0);
});

test("primero lo que espera, después lo que corre y al final lo terminado, lo más nuevo arriba", () => {
  const filas = [msg("1", { encargo_listo: "viejo", ok: true }, 300), msg("2", { encargo_listo: "nuevo", ok: true }, 1), msg("3", { encargado: "corre" }, 30)];
  const lista = encargosDe(filas, msg("p", { encargo: { encargo: "otro" } }, 1), ahora);
  assert.deepEqual(lista.map((e) => e.id), ["p", "corre", "nuevo", "viejo"]);
  assert.equal(tituloDe(lista), "Encargos · 1 espera tu «sí» · 1 en curso");
  assert.equal(tituloDe([]), "Encargos");
});

test("cuándo: minutos cerca, después la hora", () => {
  assert.equal(cuando(hace(0), ahora), "recién");
  assert.equal(cuando(hace(12), ahora), "hace 12 min");
  assert.doesNotMatch(cuando(hace(90), ahora), /hace/);
});
