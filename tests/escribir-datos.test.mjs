// Paso 337: el cuadro para escribirles a las sesiones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { puedeEscribir, ordenNueva, partirOrdenes, queHaceElBoton, CALMA, tipoDeEnvio } from "../docs/js/escribir-datos.js";

test("solo se ofrece si el servidor confirmó hace poco", () => {
  const ahora = Date.parse("2026-12-24T12:00:00Z");
  assert.equal(puedeEscribir(null, ahora), false);
  assert.equal(puedeEscribir({ visto: "2026-12-24T11:59:30Z" }, ahora), true);
  assert.equal(puedeEscribir({ visto: "2026-12-24T11:50:00Z" }, ahora), false);
});

test("«ahora» solo vale si está trabajando; vacío no se manda", () => {
  assert.equal(ordenNueva("web.a", "mensaje", { texto: "  " }), null);
  assert.equal(ordenNueva("web.a", "mensaje", { texto: "x", cuando: "ahora", estado: { trabajando: false } }).cuando, "despues");
  assert.equal(ordenNueva("web.a", "mensaje", { texto: "x", cuando: "ahora", estado: { trabajando: true } }).cuando, "ahora");
  assert.equal(ordenNueva("web.a", "detener").texto, "");
});

test("la respuesta lleva la clave de su pregunta y todas contestadas", () => {
  const estado = { pregunta: { clave: "t1" } };
  assert.deepEqual(ordenNueva("web.a", "responder", { estado, respuestas: ["Azul"] }).datos, { clave: "t1", respuestas: ["Azul"] });
  assert.equal(ordenNueva("web.a", "responder", { estado, respuestas: ["Azul", ""] }), null);
  assert.equal(ordenNueva("web.a", "responder", { respuestas: ["Azul"] }), null);
});

test("la cola, los fallos y lo del margen se muestran aparte", () => {
  const p = partirOrdenes([{ tipo: "mensaje", estado: "pendiente" }, { tipo: "mensaje", estado: "hecha" }, { tipo: "detener", estado: "fallo" }, { tipo: "margen", estado: "hecha" }]);
  assert.deepEqual([p.cola.length, p.fallos.length, p.margen.length], [1, 1, 1]);
});

test("un solo botón: envía con texto, detiene vacío, y recién enviado o con una pregunta no hace nada", () => {
  const b = (x) => queHaceElBoton({ texto: "", trabajando: true, pregunta: null, enviado: 0, ...x }, 100_000);
  assert.equal(b({ texto: "hola" }), "enviar");
  assert.equal(b({}), "detener");
  assert.equal(b({ texto: "  ", trabajando: false }), "nada");
  assert.equal(b({ enviado: 100_000 - CALMA + 1 }), "nada");
  assert.equal(b({ enviado: 100_000 - CALMA }), "detener");
  assert.equal(b({ pregunta: { clave: "t1" } }), "nada");
});

test("mientras trabaja pregunta al margen, salvo que lleve archivos", () => {
  assert.equal(tipoDeEnvio({ trabajando: true }), "margen");
  assert.equal(tipoDeEnvio({ trabajando: true, adjuntos: ["x"] }), "mensaje");
  assert.equal(tipoDeEnvio({ trabajando: false }), "mensaje");
});
