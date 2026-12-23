// Paso 271: los botones bajo una pregunta de Martita.
import { test } from "node:test";
import assert from "node:assert/strict";
import { botonesDe } from "../docs/js/aprobar.js";

const ahora = Date.parse("2026-12-10T12:00:00Z");
const msg = (datos, minutos = 1, autor = "martita") => ({ autor, datos, creado: new Date(ahora - minutos * 60e3).toISOString() });
const manda = (f) => botonesDe(f, ahora)?.botones.map((b) => b.manda) ?? null;

test("un comando y un encargo traen sí y no, con el texto que el cerebro entiende", () => {
  assert.deepEqual(manda(msg({ comando: { nivel: "web", comando: "systemctl restart martita", paso: 1 } })), ["Sí", "No"]);
  assert.deepEqual(manda(msg({ comando: { nivel: "instalar", paso: 1 } })), ["Sí", "No"]);
  assert.deepEqual(manda(msg({ encargo: { encargo: "arregla algo" } })), ["Sí", "No"]);
});

test("la segunda confirmación de una instalación no tiene botón de sí", () => {
  assert.deepEqual(manda(msg({ comando: { nivel: "instalar", paso: 2 } })), ["No"]);
});

test("borrar sigue igual y vale 30 minutos; comandos y encargos, 10", () => {
  assert.deepEqual(manda(msg({ por_confirmar: [{}] }, 29)), ["Sí, bórralo.", "No, déjalo."]);
  assert.equal(manda(msg({ por_confirmar: [{}] }, 31)), null);
  assert.equal(manda(msg({ comando: { nivel: "web" } }, 11)), null);
  assert.equal(manda(msg({ encargo: {} }, 11)), null);
});

test("sin propuesta, o si el último mensaje es tuyo, no hay botones", () => {
  assert.equal(manda(msg({})), null);
  assert.equal(manda(msg({ comando: { nivel: "web" } }, 1, "agustin")), null);
  assert.equal(manda(undefined), null);
});

test("unir un PR (paso 320): «Sí» o «No» a secas, y vale 10 minutos", () => {
  assert.deepEqual(manda(msg({ unir: { pr: 325 } })), ["Sí", "No"]);
  assert.equal(manda(msg({ unir: { pr: 325 } }, 11)), null);
  assert.equal(manda(msg({ unir_voz: { pr: 325 } })), null); // hablado: sin botones
});
