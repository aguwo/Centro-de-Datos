// Paso 9 del gestor: los números de la revisión, la tarjeta de «Te toca» y lo que hace estado-servidor.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { numerosDeRevision } from "../docs/js/revision-datos.js";
import { pendientesDe, esParaPartir } from "../docs/js/pendientes-datos.js";
import { atender } from "../estado-servidor/revision.mjs";

const AHORA = Date.parse("2027-01-10T23:00:00Z");
const fila = (dia, version, tramos) => ({ dia, version, aparato: "pc", metrica: "clic", n: tramos.reduce((a, b) => a + b, 0), suma: 1, tramos });
const rapido = [30, 0, 0, 0, 0, 0, 0], lento = [0, 0, 0, 30, 0, 0, 0];

test("compara la semana con la anterior y lo de antes y después de la mejora", () => {
  const r = numerosDeRevision([fila("2027-01-01", "0.1.1", lento), fila("2027-01-09", "0.1.5", rapido)], [], { ahora: AHORA, desdeVersion: "0.1.2" });
  const [pc] = r.aparatos, clic = (l) => l.find((x) => x.id === "clic");
  assert.equal(clic(pc.semana).cambio, "mejor");
  assert.equal(clic(pc.semana).estado, "bien");
  assert.equal(clic(pc.mejora).cambio, "mejor");
  assert.equal(pc.version, "0.1.5");
  assert.equal(numerosDeRevision([], [], { ahora: AHORA }).aparatos.length, 0);
});

const ID = "0f0f0f0f-1111-2222-3333-444444444444";
const revision = { id: ID, mejora: { titulo: "Abrir más rápido", que: "Cargar primero lo que se ve." } };

test("la mejora sale arriba en «Te toca» hasta que haya encargo, y el fallo también", () => {
  const [x] = pendientesDe({ revision, prs: new Map(), arranques: {} });
  assert.deepEqual([x.tipo, x.mejora, x.que], ["mejora", ID, "Abrir más rápido"]);
  assert.equal(esParaPartir(x), false);
  assert.equal(pendientesDe({ revision, encargos: [{ sesion: "mejora.0f0f0f0f", estado: "espera" }] }).length, 0);
  assert.equal(pendientesDe({ revision, encargos: [{ sesion: "mejora.0f0f0f0f", estado: "fallo" }] }).length, 1);
  assert.equal(pendientesDe({ revision, hechas: new Set([`m:${ID}`]) }).length, 1); // no se descarta
  const [f] = pendientesDe({ revision: { id: ID, mejora: null, motivo: "Sin cupo." } });
  assert.deepEqual([f.mejora, f.detalle], [null, "Sin cupo."]);
});

test("estado-servidor contesta el pedido, publica y avisa", async () => {
  const carpeta = await mkdtemp(join(tmpdir(), "rev-")), avisos = join(carpeta, "avisos");
  const idas = [];
  const pedir = async (ruta, o) => {
    idas.push([ruta, o?.body]);
    return ruta.startsWith("mediciones") ? [fila("2027-01-09", "0.1.5", rapido)] : [];
  };
  await writeFile(join(carpeta, "pedir.json"), JSON.stringify({ id: "a" }));
  await atender(pedir, async () => "yo", carpeta, avisos, AHORA);
  const n = JSON.parse(await readFile(join(carpeta, "numeros.json"), "utf8"));
  assert.equal(n.pedido, "a");
  assert.equal(n.aparatos.length, 1);
  assert.ok(idas.every(([r]) => r.includes("owner_id=eq.yo")));
  await writeFile(join(carpeta, "publicar.json"), JSON.stringify({ valor: revision, aviso: { tipo: "listo", titulo: "Revisión", texto: "x" } }));
  await atender(pedir, async () => "yo", carpeta, avisos, AHORA);
  assert.deepEqual([idas.at(-1)[1].clave, idas.at(-1)[1].owner_id], ["revision-gestor", "yo"]);
  assert.equal((await readdir(avisos)).length, 1);
  assert.ok(!(await readdir(carpeta)).includes("publicar.json"));
});
