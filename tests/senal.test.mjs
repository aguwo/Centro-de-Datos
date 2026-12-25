// «Trabajando» solo con prueba reciente de que el proceso vive (senal.js y estado-servidor/vivos.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { leerVivos, inicioDe, pausa } from "../estado-servidor/vivos.mjs";
import { anotarSenal, mirarSenal, olvidarSenal, senalDe, sesionViva, VENCE } from "../docs/js/senal.js";
import { encargosDe, estadoVisto, tituloDe, activo } from "../docs/js/encargos-datos.js";
import { avanceDe, porLanzar, estadoDePlan } from "../docs/js/avance-datos.js";

const A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222";
const T = Date.parse("2026-12-25T10:00:00Z"), iso = (ms) => new Date(ms).toISOString();
const fila = (ms, encargos) => ({ fecha: iso(ms), datos: { encargos } });
const mandado = (id, ms, sesion = "web.x", plan) => ({ id: `m-${id}`, texto: "Enviado.", creado: iso(ms), datos: { encargado: id, encargo_info: { texto: "haz", sesion, ...(plan && { plan }) } } });
const con = (encargos, ms, f) => { olvidarSenal(); mirarSenal(); if (encargos) anotarSenal(fila(ms, encargos), true, ms); try { return f(); } finally { olvidarSenal(); } };
const uno = (filas, ahora) => encargosDe(filas, null, ahora)[0];

test("con señal fresca y vivo dice Trabajando; callada 15 s, Sin señal con la hora", () => {
  con({ ids: [A], sesiones: [] }, T, () => {
    assert.equal(uno([mandado(A, T - 60_000)], T + 1000).estado, "curso");
    const e = uno([mandado(A, T - 60_000)], T + 15_000);
    assert.equal(e.estado, "duda");
    assert.equal(estadoVisto(e).nombre, "Sin señal");
    assert.match(e.duda.dice, /^Sin señal, último dato a las \d\d:\d\d\.$/);
    assert.ok(activo(e));
    assert.equal(tituloDe([e]), "Encargos · 1 sin confirmar");
  });
  assert.ok(VENCE < 15_000);
});

test("señal fresca sin él: ya no corre; recién mandado: partiendo", () => {
  con({ ids: [B], sesiones: [] }, T, () => {
    assert.equal(uno([mandado(A, T - 60_000)], T).duda.nombre, "Ya no corre");
    assert.equal(uno([mandado(A, T - 3000)], T).duda.nombre, "Partiendo");
  });
});

test("una sesión viva solo vale para su último encargo", () => {
  con({ ids: [], sesiones: ["web.x"] }, T, () => {
    const l = encargosDe([mandado(A, T - 90_000), mandado(B, T - 60_000)], null, T);
    assert.equal(l.find((e) => e.id === B).estado, "curso");
    assert.equal(l.find((e) => e.id === A).estado, "duda");
  });
});

test("sin el dato del servidor no hay prueba; sin nadie mirando, como antes", () => {
  con(null, T, () => {
    anotarSenal({ fecha: iso(T), datos: {} }, true, T);
    assert.equal(uno([mandado(A, T - 60_000)], T).duda.nombre, "Sin señal");
    assert.equal(sesionViva("web.x", true), false);
  });
  olvidarSenal();
  assert.equal(uno([mandado(A, T - 60_000)], T).estado, "curso");
  assert.equal(sesionViva("web.x", true), true);
});

test("un dato leído de la base que ya es viejo no prueba nada, aunque sea más nuevo que el anterior", () => {
  con({ ids: [A], sesiones: [] }, T, () => {
    anotarSenal(fila(T + 60_000, { ids: [A], sesiones: [] }), false, T + 600_000);
    assert.equal(senalDe(T + 600_000).fresca, false);
  });
});

test("el plan no dice que trabaja sin prueba, y tampoco ofrece repetirlo", () => {
  const planId = "33333333-3333-4333-8333-333333333333", plan = { id: planId, paso: 1, texto: "Uno" };
  con({ ids: [], sesiones: [] }, T, () => {
    const encargos = encargosDe([mandado(A, T - 60_000, "web.x", plan)], null, T + 20_000);
    const x = { planId, pasos: ["Uno"], contenido: "", encargos };
    const a = avanceDe(x);
    assert.equal(a.pasos[0].estado, "duda");
    assert.equal(a.comenzar, null);
    assert.equal(porLanzar({ ...a, aprobado: true }, 1), false);
    assert.doesNotMatch(a.resumen, /trabajando/);
    assert.equal(a.corriendo.length, 0);
    assert.equal(estadoDePlan(x).estado, "sinsenal");
  });
});

test("cortado: deja de estar en curso y se puede reintentar", () => {
  const listo = { id: "r", texto: "Claude Code no pudo.\n\nSe cortó.", creado: iso(T), datos: { encargo_listo: A, ok: false, cortado: true, encargo_info: { texto: "haz", sesion: "web.x" } } };
  con({ ids: [], sesiones: [] }, T, () => {
    const e = uno([mandado(A, T - 60_000), listo], T);
    assert.equal(e.estado, "fallo");
    assert.equal(estadoVisto(e).nombre, "Cortado");
    assert.equal(e.reintento, "si");
  });
});

test("vivos.mjs: nombra al que corre y deja de nombrarlo apenas muere", async () => {
  const dir = await mkdtemp(join(tmpdir(), "vivos-")), marcas = join(dir, "marcas"), sesiones = join(dir, "vivos");
  await mkdir(marcas); await mkdir(sesiones);
  const hijo = spawn("sleep", ["30"]), encargo = spawn("sh", ["-c", "sleep 30; true", "encargo"]);
  try {
    await new Promise((ok) => setTimeout(ok, 100));
    await writeFile(join(marcas, "a"), JSON.stringify({ id: A, pid: hijo.pid, inicio: await inicioDe(hijo.pid) }));
    await writeFile(join(marcas, "b"), JSON.stringify({ id: B, pid: hijo.pid, inicio: 1 })); // pid reusado
    await writeFile(join(sesiones, "web.x"), String(encargo.pid));
    const leer = () => leerVivos({ marcas, sesiones });
    const antes = await leer();
    assert.deepEqual(antes, { ids: [A], sesiones: ["web.x"] });
    const t0 = Date.now();
    setTimeout(() => hijo.kill("SIGKILL"), 200);
    await pausa(5000, antes, leer, 100);
    assert.ok(Date.now() - t0 < 1000);
    assert.deepEqual((await leer()).ids, []);
  } finally { hijo.kill(); encargo.kill(); await rm(dir, { recursive: true }); }
});

test("un aviso en vivo muy atrasado no prueba nada", () => {
  con({ ids: [A], sesiones: [] }, T, () => {
    anotarSenal(fila(T + 60_000, { ids: [A], sesiones: [] }), true, T + 600_000);
    assert.equal(senalDe(T + 600_000).fresca, false);
  });
});
