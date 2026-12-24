// Paso 335: lo que sale del servidor de una conversación. Sobre todo: que no se vaya ninguna clave.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, appendFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { tapar, valoresDe, accion, leerTrozo, paraSubir, unaVuelta } from "../estado-servidor/conversaciones.mjs";

// Claves de mentira, armadas aquí para que no parezcan claves de verdad en el repositorio.
const falsa = (antes, largo = 36) => antes + "Ab3".repeat(largo).slice(0, largo);

test("tapa cada forma de clave", () => {
  for (const clave of [falsa("sk-"), falsa("ghp_"), falsa("github_pat_"), falsa("sb_secret_"), falsa("AKIA", 0) + "A".repeat(16),
    `eyJ${"a1B".repeat(6)}.${"c2D".repeat(6)}.${"e3F".repeat(6)}`, "0123456789abcdef".repeat(2), falsa("", 44), "Zx9_kQ2mBv7tLp4wRn8sHd3f-Jc6y"]) {
    assert.ok(!tapar(`mira: ${clave} fin`).includes(clave), `no tapó ${clave.slice(0, 6)}…`);
  }
  for (const [frase, valor] of [["la contraseña es Perro22!", "Perro22!"], ["PASSWORD=hola1234", "hola1234"], ["token: `abc123xy`", "abc123xy"],
    ["SUPABASE_SECRET_KEY=corta99", "corta99"], ["postgres://u:s3creta@host/db", "s3creta"], ["Authorization: Bearer abc123def456", "abc123def456"],
    ["la contraseña es: Perro22!", "Perro22!"], ["**Contraseña:** Perro22!", "Perro22!"], ["Contraseña:\nPerro22!", "Perro22!"], ["Contraseña:\n```\nPerro22!\n```", "Perro22!"],
    ["contraseña del wifi: Perro22!", "Perro22!"], ["| clave | Perro22! |", "Perro22!"], ["sshpass -p Perro22! ssh x", "Perro22!"], ["curl -u agustin:Perro22! x", "Perro22!"],
    [`llave ${"aB3dE5fG7hJ9/kL2mN4pQ6rS8".repeat(2)}`, "kL2mN4pQ6rS8"]]) {
    assert.ok(!tapar(frase).includes(valor), frase);
  }
});
test("tapa los valores reales del servidor, parezcan claves o no", () => {
  const secretos = valoresDe('# comentario\nADMIN=palabraSimple\n{"a":1}\n').concat(valoresDe('{"x":{"refresh":"otrapalabrasimple"}}'));
  assert.ok(!tapar("dice palabraSimple y otrapalabrasimple", secretos).match(/palabraSimple|otrapalabrasimple/));
});
test("no tapa lo corriente", () => {
  for (const t of ["la clave es entender el problema", "rama paso-335-conversaciones, commit 7844661", "/srv/datos/diseno-web/gestor-planes-2026-12-23/app.js",
    "claude-sonnet-5-6", "ec9ef846-1aee-4434-9f39-b61a5fc58668"]) assert.equal(tapar(t), t);
});

const linea = (x) => JSON.stringify(x) + "\n";
const yo = (uuid, content, extra = {}) => linea({ type: "user", uuid, timestamp: "2026-12-24T01:00:00Z", message: { role: "user", content }, ...extra });
const claude = (uuid, bloque) => linea({ type: "assistant", uuid, timestamp: "2026-12-24T01:01:00Z", message: { model: "claude-x", content: [bloque] } });
const uso = (name, input) => ({ type: "tool_use", name, input });

test("solo lo dicho: sin pensamientos, resultados, avisos del sistema ni subagentes", () => {
  const todo = yo("u1", "Hola<system-reminder>secreto del sistema</system-reminder>")
    + claude("a1", { type: "thinking", thinking: "pienso" }) + claude("a2", uso("Bash", { command: "cat .env", description: "Mirar el archivo" }))
    + yo("u2", [{ type: "tool_result", content: "CLAVE=abc" }]) + claude("a3", uso("Read", { file_path: "/a/b/README.md" }))
    + claude("a4", { type: "text", text: "Listo" }) + yo("u3", "resumen", { isCompactSummary: true }) + yo("u4", "de un subagente", { isSidechain: true })
    + yo("u5", "<task-notification>x</task-notification>");
  const { mensajes, meta, leido } = leerTrozo(Buffer.from(todo));
  assert.deepEqual(mensajes.map((m) => [m.id, m.quien, m.texto, m.hizo]), [["u1", "yo", "Hola", []], ["a2", "claude", "Listo", ["Mirar el archivo", "Leyó README.md"]]]);
  assert.equal(meta.modelo, "claude-x");
  assert.equal(leido, Buffer.byteLength(todo));
  assert.ok(!JSON.stringify(mensajes).includes("cat .env"), "el comando no sale");
});
test("lo que está a medias se muestra y se vuelve a leer con el mismo id", () => {
  const a = yo("u1", "haz algo"), b = claude("a1", uso("Grep", {}));
  const primero = leerTrozo(Buffer.from(a + b + '{"type":"assis'), 100);
  assert.equal(primero.leido, 100 + Buffer.byteLength(a));
  assert.deepEqual(primero.mensajes.at(-1), { id: "a1", orden: primero.leido, quien: "claude", texto: "", hizo: ["Buscó en los archivos"], hora: "2026-12-24T01:01:00Z" });
  const despues = leerTrozo(Buffer.from(b + claude("a2", { type: "text", text: "Ya" })), primero.leido);
  assert.deepEqual([despues.mensajes[0].id, despues.mensajes[0].orden, despues.mensajes[0].texto], ["a1", primero.leido, "Ya"]);
});
test("se tapa antes de cortar y también en lo que hizo", () => {
  const clave = falsa("sk-");
  const m = paraSubir({ texto: `${"a ".repeat(11990)}${clave}\0`, hizo: [accion("Bash", { description: `Usar ${clave}` })] }, []);
  assert.ok(!JSON.stringify(m).includes(clave.slice(0, 12)) && !m.texto.includes("\0"));
});
test("una vuelta sube solo lo nuevo y no avanza si falla", async () => {
  const carpeta = mkdtempSync(join(tmpdir(), "conv-")), id = "11111111-2222-3333-4444-555555555555", ruta = join(carpeta, `${id}.jsonl`);
  writeFileSync(ruta, yo("u1", "Primera pregunta"));
  writeFileSync(join(carpeta, "otra-cosa.txt"), "no");
  const subidas = [], vistas = new Map();
  let falla = true;
  const subir = async (c, m, leido) => { if (falla) throw new Error("sin internet"); subidas.push({ c, m, leido }); };
  assert.equal((await unaVuelta({ vistas, subir, secretos: [], carpeta, pausa: 0 })).length, 1);
  falla = false;
  await unaVuelta({ vistas, subir, secretos: [], carpeta, pausa: 0 });
  await unaVuelta({ vistas, subir, secretos: [], carpeta, pausa: 0 });
  assert.equal(subidas.length, 1);
  assert.equal(subidas[0].c.titulo, "Primera pregunta");
  appendFileSync(ruta, claude("a1", { type: "text", text: "Respuesta" }));
  await unaVuelta({ vistas, subir, secretos: [], carpeta, pausa: 0 });
  assert.deepEqual(subidas[1].m.map((x) => x.texto), ["Respuesta"]);
});
test("los valores con nota, con espacios o en una dirección también cuentan", () => {
  const s = valoresDe('A=frase con espacios\nB=valorsecreto1 # la de prod\nC=https://x.com/hook/abcdefghijklmnopqrst\nD=https://x.com\nE=/srv/datos/cosas\n');
  for (const v of ["frase con espacios", "valorsecreto1", "https://x.com/hook/abcdefghijklmnopqrst"]) assert.ok(s.includes(v), v);
  assert.ok(!s.includes("https://x.com") && !s.includes("/srv/datos/cosas"));
  assert.ok(valoresDe("abcdefGHIJ1234==\n").includes("abcdefGHIJ1234=="));
});
test("acciones que llenan más de un trozo no dejan la subida pegada", async () => {
  const carpeta = mkdtempSync(join(tmpdir(), "conv-")), ruta = join(carpeta, "11111111-2222-3333-4444-555555555555.jsonl");
  const gorda = yo("r", [{ type: "tool_result", content: "x".repeat(900_000) }]);
  writeFileSync(ruta, yo("u1", "haz algo") + [1, 2, 3, 4].map((n) => claude(`a${n}`, uso("Read", { file_path: "f" })) + gorda).join("") + claude("a9", { type: "text", text: "Listo" }));
  const textos = [];
  await unaVuelta({ vistas: new Map(), subir: async (c, m) => textos.push(...m.map((x) => x.texto)), secretos: [], carpeta, pausa: 0 });
  assert.ok(textos.includes("Listo"));
});
test("los comandos del modo ! no salen y el corte no parte un emoji", () => {
  assert.equal(leerTrozo(Buffer.from(yo("u1", "<bash-input>cat x</bash-input>") + yo("u2", "<bash-stdout>abc</bash-stdout>"))).mensajes.length, 0);
  assert.ok(paraSubir({ texto: "", hizo: ["x".repeat(159) + "😀"] }, []).hizo[0].isWellFormed());
  const t0 = Date.now();
  tapar('a='.repeat(40_000)); tapar('"token"'.repeat(12_000));
  assert.ok(Date.now() - t0 < 1500, "no se demora con texto raro");
});
test("texto y herramienta en la misma línea son un solo mensaje, sin perder ninguno", () => {
  const una = linea({ type: "assistant", uuid: "a1", message: { content: [{ type: "text", text: "Voy a mirar" }, uso("Grep", {}), { type: "text", text: "y sigo" }] } });
  assert.deepEqual(leerTrozo(Buffer.from(una)).mensajes.map((m) => [m.id, m.texto, m.hizo]), [["a1", "Voy a mirar\n\ny sigo", ["Buscó en los archivos"]]]);
});
