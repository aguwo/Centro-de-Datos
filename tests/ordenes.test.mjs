// Paso 337: lo que se escribe en la web a una sesión (estado-servidor/ordenes.mjs), con una base falsa.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { unaVuelta, estadoNuevo, preguntaParaLaWeb, respuestasPara } from "../estado-servidor/ordenes.mjs";

const AHORA = Date.parse("2026-12-24T12:00:00Z");
const id = (n) => `00000000-0000-0000-0000-00000000000${n}`;
async function montar(ordenes, { viva = false, pregunta = null, aMano = false } = {}) {
  const carpeta = await mkdtemp(join(tmpdir(), "ordenes-"));
  const rutaSesiones = join(carpeta, "sesiones.json");
  await writeFile(rutaSesiones, JSON.stringify({ "web.a": { id: "uuid-a" } }));
  if (pregunta) { await mkdir(join(carpeta, "preguntas")); await writeFile(join(carpeta, "preguntas/web.a.json"), JSON.stringify(pregunta)); }
  const filas = ordenes.map((o, i) => ({ id: id(i + 1), sesion: "web.a", tipo: "mensaje", cuando: "despues", texto: "hola", datos: {}, estado: "pendiente", creado: new Date(AHORA - 1000).toISOString(), ...o }));
  const cambios = [], subidas = [], lanzados = [];
  const pedir = async (ruta, { method = "GET", body } = {}) => {
    if (method === "GET") return filas.filter((f) => ["pendiente", "entregada"].includes(f.estado)).map((f) => ({ ...f }));
    const f = ruta.startsWith("conversacion_ordenes?id=eq.") && filas.find((x) => ruta.includes(x.id));
    if (f && !(ruta.includes("estado=eq.pendiente") && f.estado !== "pendiente")) { Object.assign(f, body); cambios.push([f.id, body.estado]); return [f]; }
    if (ruta.startsWith("conversacion_sesiones?on_conflict")) subidas.push(...body);
    return [];
  };
  const estado = estadoNuevo();
  const vuelta = (ahora = AHORA) => unaVuelta({ pedir, estado, carpeta, rutaSesiones, ahora, lanzar: async (p) => lanzados.push(p), aMano: async () => aMano, vivo: async () => viva });
  const dejadas = () => readdir(join(carpeta, "ordenes/web.a")).catch(() => []);
  return { carpeta, filas, subidas, lanzados, vuelta, dejadas };
}

test("a una sesión terminada la retoma, un mensaje a la vez", async () => {
  const m = await montar([{}, { texto: "otro" }]);
  await m.vuelta();
  await m.vuelta(AHORA + 2000);
  assert.deepEqual(m.lanzados, [{ sesion: "web.a" }]);
  assert.deepEqual(m.filas.map((f) => f.estado), ["entregada", "pendiente"]);
  assert.deepEqual(await m.dejadas(), [`${id(1)}.json`]);
});

test("trabajando: «al terminar» espera (se puede quitar) y «ahora» pasa", async () => {
  const m = await montar([{}, { cuando: "ahora" }], { viva: true });
  await m.vuelta();
  assert.deepEqual(m.filas.map((f) => f.estado), ["pendiente", "entregada"]);
  assert.equal(m.lanzados.length, 0);
});

test("a una sesión que no es un encargo no se le escribe", async () => {
  const m = await montar([{ sesion: "web.otra" }]);
  await m.vuelta();
  assert.equal(m.filas[0].estado, "fallo");
  assert.equal(m.lanzados.length, 0);
});

test("abierta a mano: no se abre dos veces", async () => {
  const m = await montar([{}], { aMano: true });
  await m.vuelta();
  assert.equal(m.filas[0].estado, "fallo");
  assert.equal(m.lanzados.length, 0);
});

test("la respuesta va a su pregunta, por posición; a otra, no", async () => {
  const pregunta = { clave: "t1", preguntas: [{ question: "¿Color?", options: [{ label: "Azul" }] }] };
  const m = await montar([{ tipo: "responder", datos: { clave: "t1", respuestas: ["Azul"] } }, { tipo: "responder", datos: { clave: "vieja", respuestas: ["x"] } }, { cuando: "ahora" }], { viva: true, pregunta });
  await m.vuelta();
  assert.deepEqual(m.filas.map((f) => f.estado), ["entregada", "fallo", "pendiente"]);
  const dejado = JSON.parse(await readFile(join(m.carpeta, "ordenes/web.a", `${id(1)}.json`)));
  assert.deepEqual(dejado.respuestas, { "¿Color?": "Azul" });
  assert.equal(m.subidas[0].pregunta.preguntas[0].opciones[0].nombre, "Azul");
});

test("lo que dejó el servidor pasa a la web sin claves", async () => {
  const m = await montar([{ tipo: "margen" }]);
  await m.vuelta();
  assert.deepEqual(m.lanzados, [{ sesion: "web.a", margen: id(1) }]);
  await mkdir(join(m.carpeta, "hechas"));
  await writeFile(join(m.carpeta, "hechas", `${id(1)}.json`), JSON.stringify({ ok: true, texto: "la clave es: Abc12345xyz" }));
  await m.vuelta(AHORA + 2000);
  assert.equal(m.filas[0].estado, "hecha");
  assert.ok(!m.filas[0].respuesta.includes("Abc12345xyz"));
});

test("las preguntas se tapan", () => {
  const p = preguntaParaLaWeb({ clave: "c", preguntas: [{ question: "¿Uso la clave: Abc12345xyz?" }] }, []);
  assert.ok(!p.preguntas[0].texto.includes("Abc12345xyz"));
  assert.deepEqual(respuestasPara({ preguntas: [{ question: "a" }, { question: "b" }] }, ["", "sí"]), { b: "sí" });
});
