// Paso 366: los resúmenes de las mediciones, las metas, «faltan datos» y que nunca se guarde un texto.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MEDIDAS, sumar, juntar, resumir, resumirVidrio, aLaPrimera, demoras, empezar, seguir } from "../docs/js/medir-datos.js";

const fila = (metrica, version, valores, extra = {}) => ({ dia: "2026-12-28", version, aparato: "pc", metrica,
  ...valores.reduce((c, valor) => sumar(c, metrica, { valor }), null), ...extra });
const de = (r, id) => r.tarjetas.find((t) => t.id === id);
const muchos = (n, v) => Array(n).fill(v);

test("la celda solo lleva números, aunque le pasen otra cosa; una medida fuera de la lista no entra", () => {
  let c = sumar(null, "clic", { valor: 150, texto: "mi nota", titulo: "secreto" });
  c = juntar(c, sumar(null, "clic", { valor: "texto" }));
  assert.deepEqual(Object.keys(c), ["n", "suma", "tramos"]);
  assert.ok([c.n, c.suma, ...c.tramos].every(Number.isFinite));
  assert.equal(sumar(null, "mi nota", { valor: 1 }), null);
});
test("la lista de medidas es la misma del SQL 0058", () => {
  const sql = readFileSync(new URL("../supabase/migrations/0058_mediciones.sql", import.meta.url), "utf8");
  const lista = /metrica in \(([^)]*)\)/.exec(sql)[1].match(/[a-z_]+/g);
  assert.deepEqual(lista.sort(), Object.keys(MEDIDAS).sort());
});
test("metas: 3 de cada 4, compara con la versión anterior y pone primero lo que está fuera", () => {
  const r = resumir([fila("clic", "0.13.9", muchos(20, 600)), fila("clic", "0.13.10", [...muchos(15, 200), ...muchos(5, 900)]),
    fila("mensaje", "0.13.10", muchos(20, 9000))], "pc");
  assert.equal(r.version, "0.13.10");
  assert.equal(r.antesDe, "0.13.9");
  assert.deepEqual([de(r, "clic").estado, de(r, "clic").cambio], ["bien", "mejor"]);
  assert.equal(de(r, "mensaje").estado, "mal");
  assert.equal(r.tarjetas[0].id, "mensaje");
});
test("con pocas muestras dice que faltan datos, y el celular va aparte", () => {
  const r = resumir([fila("clic", "1.0.0", muchos(19, 50))], "pc");
  assert.deepEqual([de(r, "clic").estado, de(r, "clic").texto, de(r, "clic").cambio], ["faltan", "Faltan datos", "faltan"]);
  assert.equal(resumir([fila("clic", "1.0.0", muchos(30, 50))], "celular").version, null);
});
test("en reposo la meta es no gastar más que la primera medición", () => {
  const horas = (v, n) => [{ ...fila("reposo", v, []), n: 1, suma: 7200 }, { ...fila("consulta_reposo", v, []), n, suma: n * 1000 }];
  assert.equal(de(resumir(horas("1.0.0", 100), "pc"), "reposo").estado, "bien");
  assert.equal(de(resumir([...horas("1.0.0", 100), ...horas("1.0.1", 300)], "pc"), "reposo").estado, "mal");
});
test("botones: cero es la meta", () => {
  const boton = (fallas) => [{ ...fila("boton", "1.0.0", []), n: 30, suma: fallas }];
  assert.equal(de(resumir(boton(0), "pc"), "boton").estado, "bien");
  assert.equal(de(resumir(boton(1), "pc"), "boton").estado, "mal");
});
test("vidrio: cuadros por segundo con y sin", () => {
  assert.equal(resumirVidrio([], "pc"), null);
  assert.deepEqual(resumirVidrio([fila("vidrio_con", "1.0.0", muchos(10, 40)), fila("vidrio_sin", "1.0.0", muchos(10, 20))], "pc"), { version: "1.0.0", con: 25, sin: 50, pesa: true });
});
test("a la primera: sin contar los reintentos", () => {
  const f = (datos) => ({ datos, creado: "2026-12-28T12:00:00Z" });
  const filas = [f({ encargo_listo: "a", ok: true }), f({ encargo_listo: "b", ok: false }), f({ encargo_fallo: "c" }), f({ encargo_listo: "d", ok: true, reintento_de: "b" })];
  assert.deepEqual(aLaPrimera(filas, 0, Infinity), { bien: 1, total: 3 });
});
test("mensajes: solo los nuevos de Claude escritos con la conversación a la vista", () => {
  const h = (s) => new Date(1_000_000 + s * 1000).toISOString();
  const previos = [{ id: 1, quien: "claude", texto: "ya estaba", hora: h(1) }, { id: 2, quien: "claude", texto: "", hora: h(20) }];
  const filas = [...previos.slice(0, 1), { id: 2, quien: "claude", texto: "llegó", hora: h(20) }, { id: 3, quien: "yo", texto: "x", hora: h(20) },
    { id: 4, quien: "claude", texto: "viejo", hora: h(2) }, { id: 5, quien: "claude", texto: "futuro", hora: h(99) }];
  assert.deepEqual(demoras(previos, filas, 1_010_000, 1_030_000), [10_000]);
});
test("un pendiente: toques y cambios de pantalla hasta que sale de la lista", () => {
  const e = empezar(null, "unir:1", "a", 0);
  e.toques++;
  assert.ok(seguir(e, ["unir:1"], "b", 1000).sigue);
  e.toques++;
  assert.ok(seguir(e, [], "b", 2000).sigue, "recién salió: se espera");
  assert.ok(seguir(e, [], "b", 90_000, true).sigue, "Martita todavía contesta");
  assert.deepEqual(seguir(e, [], "c", 90_000).resuelto, { toques: 2, pantallas: 1 });
  assert.deepEqual(seguir(empezar(null, "x", "a", 0), [], "a", 11 * 60e3), { sigue: null });
  const c = empezar(null, "p:n:4:comenzar", "a", 0);
  c.toques++;
  assert.ok(seguir(c, [], "a", 1000).sigue);
  assert.ok(seguir(c, ["p:n:4:si:z"], "a", 3000).sigue, "volvió con la tarjeta");
  c.toques++;
  seguir(c, [], "a", 4000);
  assert.equal(seguir(c, [], "a", 60_000).resuelto.toques, 2);
  assert.ok(seguir(empezar(null, "p:n:3:comenzar", "a", 0), ["p:n:3:si:z"], "a", 1000).sigue, "falta el «sí»: no está resuelto");
});
