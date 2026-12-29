// Paso 6 del gestor: la tarjeta en la misma fila de «Te toca».
import test from "node:test";
import assert from "node:assert/strict";
import { confirmacion, conFijada } from "../docs/js/confirmar-fila.js";

const AHORA = Date.parse("2026-12-29T12:00:00Z");
const hace = (min) => new Date(AHORA - min * 60e3).toISOString();
const mio = (id, texto, extra = {}) => ({ id, autor: "agustin", texto, creado: hace(1), estado: "listo", ...extra });
const suyo = (id, responde_a, datos = {}, texto = "Te propongo esto.") => ({ id, autor: "martita", responde_a, datos, texto, creado: hace(1) });
const plan = { id: "p1", paso: 2 };
const encargo = { id: "e1", titulo: "Web - algo", resumen: "Hará algo.", encargo: "haz", sesion: "web.algo", plan };
const fila = { k: "p:p1:2:comenzar", tipo: "comenzar", plan: "p1", paso: 2 };
const ver = (c, filas) => confirmacion({ c, filas, ahora: AHORA });
const tocado = () => ({ x: fila, mio: "u1", desde: AHORA - 5e3 });

test("espera hasta que contesta, y ahí va la misma tarjeta del chat con su «sí» y su «no»", () => {
  const viejo = mio("u0", "hola");
  assert.equal(ver(tocado(), [viejo]).fase, "espera");
  assert.equal(ver(tocado(), [viejo, mio("u1", "Comenzar", { estado: "pendiente" })]).fase, "espera");
  const v = ver(tocado(), [viejo, mio("u1", "Comenzar"), suyo("m1", "u1", { encargo })]);
  assert.equal(v.fase, "tarjeta");
  assert.equal(v.t.estado, "espera");
  assert.deepEqual(v.t.botones.map((b) => b.manda), ["Sí", "No"]);
  assert.equal(v.t.propuesta, "m1");
  assert.equal(v.propuesta.id, "e1");
});

test("una fila que ya esperaba tu «sí» abre la tarjeta de su propuesta", () => {
  const c = { x: { k: "e:m1:si", tipo: "si", encargo: { id: "m1" } }, propuesta: true }; // el id de uno que espera es el de su mensaje
  assert.equal(ver(c, [suyo("m1", "u1", { encargo })]).t.estado, "espera");
  assert.equal(ver(c, []).fase, "nada");
  // La repitió: la fila apunta al segundo mensaje y la tarjeta es la del primero, con el «sí» al último.
  const repetida = ver({ ...c, x: { ...c.x, encargo: { id: "m2" } } }, [suyo("m1", "u1", { encargo }), suyo("m2", "u2", { encargo })]);
  assert.equal(repetida.t.propuesta, "m2");
  // Una fila de un paso sin encargo a mano la busca por plan y paso.
  assert.equal(ver({ x: { ...fila, tipo: "si" }, propuesta: true }, [suyo("m1", "u1", { encargo })]).fase, "tarjeta");
});

test("contestada, la fila se suelta; lo que falló se queda", () => {
  const no = [mio("u1", "Comenzar"), suyo("m1", "u1", { encargo }), mio("u2", "No"), suyo("m2", "u2", { encargo_cancelado: "e1" })];
  assert.equal(ver(tocado(), no).fase, "hecho");
  const comando = { comando: "systemctl restart x" };
  const fallo = [mio("u1", "Corre"), suyo("m1", "u1", { comando }), mio("u2", "Sí"), suyo("m2", "u2", { ejecutado: comando.comando }, "Falló.\n```\nmal\n```")];
  const v = ver(tocado(), fallo);
  assert.deepEqual([v.fase, v.t.estado], ["tarjeta", "fallo"]);
});

test("lo que no trae tarjeta se dice en la fila", () => {
  assert.deepEqual(ver(tocado(), [mio("u1", "Unir"), suyo("m1", "u1", {}, "Ese PR ya no está abierto.")]).fase, "texto");
  assert.equal(ver(tocado(), [mio("u1", "Reintentar"), suyo("m1", "u1", { encargado: "e2" })]).fase, "hecho");
  assert.equal(ver(tocado(), [mio("u1", "Comenzar", { estado: "error", error: "No se envió: red" })]).texto, "No se envió: red");
  const sinSi = [mio("u1", "Comenzar"), suyo("m1", "u1", { encargo }), mio("u2", "Sí", { estado: "error" })];
  assert.equal(ver(tocado(), sinSi).fase, "texto");
});

test("si no sale o nunca contesta, se suelta", () => {
  assert.equal(ver({ ...tocado(), desde: AHORA - 2 * 60e3 }, []).fase, "nada");
  assert.equal(ver({ ...tocado(), desde: AHORA - 11 * 60e3 }, [mio("u1", "Comenzar", { estado: "pendiente" })]).fase, "nada");
});

test("solo cuenta el mensaje que mandó ese toque: ni un error viejo ni otro que escribiste entremedio", () => {
  const otros = [mio("e", "hola", { estado: "error", error: "No pude responder" }), mio("u9", "reinicia martita"), suyo("m9", "u9", { comando: { comando: "systemctl restart martita" } })];
  assert.equal(ver(tocado(), otros).fase, "espera");
  assert.equal(ver({ ...tocado(), mio: undefined }, otros).fase, "espera");
  assert.equal(ver(tocado(), [...otros, mio("u1", "Comenzar"), suyo("m1", "u1", { encargo })]).t.propuesta, "m1");
});

test("la fila se queda donde estaba y la de «espera tu sí» no la repite", () => {
  const otra = { k: "otra", tipo: "comenzar", plan: "p9", paso: 1 }, si = { k: "p:p1:2:si:x", tipo: "si", plan: "p1", paso: 2 }, unir = { k: "pr:3", tipo: "unir" };
  const suelta = { k: "e:m1:si", tipo: "si", encargo: { id: "m1" } };
  const r = conFijada([si, suelta, unir], [otra], { x: fila, partir: true, pos: 0 }, { propuesta: { id: "e1", plan }, mensaje: "m1" });
  assert.deepEqual([r.tocan.map((x) => x.k), r.parten.map((x) => x.k)], [["pr:3"], [fila.k, "otra"]]);
  const sin = conFijada([unir], [otra], null);
  assert.deepEqual([sin.tocan, sin.parten], [[unir], [otra]]);
});
