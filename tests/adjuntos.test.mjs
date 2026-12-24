// Paso 339: estado-servidor/adjuntos.mjs, con una base falsa y carpetas de mentira.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readdir, symlink, utimes, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { unaVueltaDeAdjuntos, taparSalvoIncrustado, nombreLimpio } from "../estado-servidor/adjuntos.mjs";

const PLAN = "abcdef12-0000-0000-0000-000000000000";
async function montar(filas = []) {
  const carpeta = await mkdtemp(join(tmpdir(), "adjuntos-")), subidos = [], nuevas = [];
  const vuelta = () => unaVueltaDeAdjuntos({ carpeta, secretos: ["clave-secreta-1"], usuario: async () => "yo", bajar: async () => Buffer.from("abc"),
    quitar: async () => {}, subir: async (ruta, datos) => subidos.push([ruta, datos.toString()]),
    pedir: async (ruta, { method = "GET", body } = {}) => { if (ruta === "adjuntos" && method === "POST") nuevas.push(body); return ruta.startsWith("adjuntos?") && !ruta.includes("creado=lt") ? filas : []; } });
  return { carpeta, subidos, nuevas, vuelta };
}
const viejo = async (ruta, texto) => { await writeFile(ruta, texto); await utimes(ruta, new Date(Date.now() - 60_000), new Date(Date.now() - 60_000)); };

test("los archivos de un plan bajan a su carpeta y se quitan si los quitas", async () => {
  const filas = [{ id: "11111111-2222-3333-4444-555555555555", plan: PLAN, nombre: "a.txt", tamano: 3, origen: "subido" }];
  const m = await montar(filas);
  await m.vuelta();
  assert.deepEqual(await readdir(join(m.carpeta, "archivos/plan-abcdef12")), ["11111111-a.txt"]);
  filas.length = 0;
  await m.vuelta();
  assert.deepEqual(await readdir(join(m.carpeta, "archivos")), []);
});

test("sube lo que deja una sesión, sin claves ni enlaces, y lo quita de la carpeta", async () => {
  const m = await montar(), dir = join(m.carpeta, "dejados/web.prueba");
  await mkdir(dir, { recursive: true });
  await viejo(join(dir, "nota.md"), "la clave-secreta-1 va aquí");
  await symlink("/etc/passwd", join(dir, "enlace.txt"));
  await m.vuelta();
  assert.deepEqual(m.nuevas.map((f) => [f.origen, f.sesion, f.nombre]), [["sesion", "web.prueba", "nota.md"]]);
  assert.ok(m.subidos[0][0].startsWith("yo/sesion/") && !m.subidos[0][1].includes("clave-secreta-1"));
  assert.deepEqual(await readdir(dir), ["enlace.txt"]);
});

test("lo incrustado en base64 no se toca y un archivo que falla no frena a los demás", async () => {
  const incrustado = `<img src="data:image/png;base64,${"aB3".repeat(60)}">`;
  assert.equal(taparSalvoIncrustado(incrustado, []), incrustado);
  assert.ok(Buffer.byteLength(nombreLimpio(`${"あ".repeat(120)}.png`)) <= 160 && nombreLimpio(" ..") === "_");
  assert.ok(nombreLimpio(`${"a".repeat(200)}.png`).length === 120);
  const m = await montar(), dir = join(m.carpeta, "dejados/web.prueba");
  await mkdir(dir, { recursive: true });
  await viejo(join(dir, "a.md"), "uno");
  await viejo(join(dir, "b.md"), "dos");
  const quitados = [];
  const fallas = await unaVueltaDeAdjuntos({ carpeta: m.carpeta, usuario: async () => "yo", bajar: async () => Buffer.from(""), subir: async () => {}, quitar: async (r) => quitados.push(r),
    pedir: async (ruta, { method = "GET", body } = {}) => { if (method === "POST" && body.nombre === "a.md") throw new Error("no"); return []; } });
  assert.equal(fallas.length, 1);
  assert.equal(quitados.length, 1);
  assert.deepEqual(await readdir(dir), ["a.md"]);
});
