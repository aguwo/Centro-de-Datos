// Paso 221: scripts/nuevo-paso.mjs (crear y renumerar) sobre una copia temporal, y que no quede ningún «TODO:» sin contar.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const SCRIPT = new URL("../scripts/nuevo-paso.mjs", import.meta.url).pathname;
const raiz = new URL("../", import.meta.url);

function copia() {
  const r = mkdtempSync(join(tmpdir(), "nuevo-paso-"));
  mkdirSync(join(r, "docs/js"), { recursive: true });
  mkdirSync(join(r, "supabase/functions/mcp"), { recursive: true });
  const v = (x) => `export const VERSION = "${x}";\n`;
  writeFileSync(join(r, "docs/js/version.js"), "// c\n" + v("0.12.14") + "export const CAMBIOS = 1;\n");
  writeFileSync(join(r, "supabase/functions/mcp/servidor.ts"), "const A = 1;\n" + v("0.12.14"));
  writeFileSync(join(r, "docs/novedades.json"), JSON.stringify([{ version: "0.12.14", fecha: "2026-12-06", titulo: "Antes", texto: "x", importancia: "normal" }], null, 2) + "\n");
  writeFileSync(join(r, "CHANGELOG.md"), "# Registro\n\n## v0.12 · Finanzas\n\nPasos 204 a 218, el 6 de diciembre de 2026.\n\n- resumen\n\n### v0.12.14 · 6 de diciembre de 2026 · Antes\n\n- algo\n\n### v0.12.0 · 1 de diciembre de 2026 · Inicio\n\n- inicio\n\n## v0.11 · Vieja\n\n### v0.11.3 · 1 de diciembre de 2026 · Vieja\n\n- vieja\n");
  const cab = "| Paso | Versión | Fecha | Qué cambió | PR | SQL | Archivos | Antes |\n| --- | --- | --- | --- | --- | --- | --- | --- |\n";
  writeFileSync(join(r, "HISTORIAL.md"), "# Historial\n\n## v0.11 · Vieja (pasos 200 a 203)\n\n" + cab +
    "| 203 | v0.11.3 | 2026-12-01 | **Vieja.** x | #1 | — | `a` | — |\n\n## v0.12 · Finanzas (pasos 204 a 218)\n\n" + cab +
    "| 204 | v0.12.0 | 2026-12-01 | **Inicio.** x | #2 | — | `a` | — |\n| 218 | v0.12.14 | 2026-12-06 | **Antes.** x | #199 | — | `a` | — |\n");
  return r;
}
const correr = (r, ...args) => spawnSync("node", [SCRIPT, ...args], { env: { ...process.env, RAIZ: r, FECHA: "2026-12-07" }, encoding: "utf8" });
const leer = (r, f) => readFileSync(join(r, f), "utf8");
const versionJs = (r) => leer(r, "docs/js/version.js").match(/VERSION = "([^"]+)"/)[1];

test("crea el paso en los 5 lugares, con la versión de su etapa y TODO donde falta texto", () => {
  const r = copia();
  const s = correr(r, "221", "Un paso nuevo", "--sql", "0046");
  assert.equal(s.status, 0, s.stderr);
  assert.equal(versionJs(r), "0.12.17"); // 221 − 204
  assert.match(leer(r, "supabase/functions/mcp/servidor.ts"), /VERSION = "0.12.17"/);
  assert.match(leer(r, "CHANGELOG.md"), /Pasos 204 a 221, el/);
  assert.match(leer(r, "CHANGELOG.md"), /\n### v0\.12\.17 · 7 de diciembre de 2026 · Un paso nuevo\n\n- TODO: contar el cambio\n\n### v0\.12\.14/);
  const h = leer(r, "HISTORIAL.md");
  assert.match(h, /## v0\.12 · Finanzas \(pasos 204 a 221\)/);
  assert.match(h, /\| 221 \| v0\.12\.17 \| 2026-12-07 \| \*\*Un paso nuevo\.\*\* TODO: contar el cambio \| — \| 0046 \|/);
  const nov = JSON.parse(leer(r, "docs/novedades.json"));
  assert.equal(nov[0].version, "0.12.17");
  assert.equal(nov[0].importancia, "normal");
  assert.match(nov[0].texto, /^TODO:/);
});

test("--destacada pone la foto esperada y --texto la novedad", () => {
  const r = copia();
  assert.equal(correr(r, "219", "Con foto", "--destacada", "--texto", "Ahora se ve mejor.").status, 0);
  const n = JSON.parse(leer(r, "docs/novedades.json"))[0];
  assert.deepEqual([n.version, n.importancia, n.foto, n.texto], ["0.12.15", "destacada", "novedades/v0-12-15.webp", "Ahora se ve mejor."]);
});

test("es idempotente: correrlo dos veces no duplica nada", () => {
  const r = copia();
  correr(r, "221", "Un paso nuevo");
  const antes = ["HISTORIAL.md", "CHANGELOG.md", "docs/novedades.json", "docs/js/version.js"].map((f) => leer(r, f));
  const s = correr(r, "221", "Un paso nuevo");
  assert.equal(s.status, 0, s.stderr);
  assert.deepEqual(["HISTORIAL.md", "CHANGELOG.md", "docs/novedades.json", "docs/js/version.js"].map((f) => leer(r, f)), antes);
});

test("rechaza un paso que no es el siguiente y una etapa nueva empieza en 0", () => {
  const r = copia();
  assert.notEqual(correr(r, "210", "Viejo").status, 0);
  assert.equal(correr(r, "219", "Etapa nueva", "--etapa", "13").status, 0);
  assert.equal(versionJs(r), "0.13.0");
  assert.match(leer(r, "CHANGELOG.md"), /## v0\.13 · TODO: nombre de la etapa[\s\S]*### v0\.13\.0 · /);
  assert.match(leer(r, "HISTORIAL.md"), /## v0\.13 · TODO: nombre de la etapa \(pasos 219 a 219\)/);
});

test("--renumerar cambia el paso y la versión en todos lados, conserva el texto y queda como lo más nuevo", () => {
  const r = copia();
  correr(r, "219", "Mi paso", "--texto", "Texto mío.");
  // otro PR se unió antes: aparece el 219 de otro, y el mío tiene que pasar al 220
  const h = leer(r, "HISTORIAL.md").replace(/\n$/, "") + "\n| 220 | v0.12.16 | 2026-12-07 | **Del otro.** x | #3 | — | `a` | — |\n";
  writeFileSync(join(r, "HISTORIAL.md"), h.replace("| 219 | v0.12.15 |", "| 219 | v0.12.15 |"));
  const s = correr(r, "--renumerar", "221", "--de", "219");
  assert.equal(s.status, 0, s.stderr);
  assert.equal(versionJs(r), "0.12.17");
  assert.match(leer(r, "supabase/functions/mcp/servidor.ts"), /VERSION = "0.12.17"/);
  const hh = leer(r, "HISTORIAL.md");
  assert.doesNotMatch(hh, /\| 219 \|/);
  assert.ok(hh.indexOf("| 221 | v0.12.17 |") > hh.indexOf("| 220 | v0.12.16 |"), "va al final de la tabla");
  assert.match(hh, /\(pasos 204 a 221\)/);
  const c = leer(r, "CHANGELOG.md");
  assert.equal([...c.matchAll(/^### v(\S+)/gm)][0][1], "0.12.17");
  assert.doesNotMatch(c, /v0\.12\.15/);
  const nov = JSON.parse(leer(r, "docs/novedades.json"));
  assert.deepEqual([nov[0].version, nov[0].texto, nov.length], ["0.12.17", "Texto mío.", 2]);
  // y correrlo otra vez no hace nada
  const otra = correr(r, "--renumerar", "221", "--de", "221");
  assert.equal(otra.status, 0);
  assert.equal(leer(r, "HISTORIAL.md"), hh);
});

// El cerco: ningún paso se une con texto sin contar.
test("no queda ningún «TODO:» en CHANGELOG, HISTORIAL ni novedades", () => {
  for (const f of ["CHANGELOG.md", "HISTORIAL.md", "docs/novedades.json"]) {
    const t = readFileSync(new URL(f, raiz), "utf8");
    const i = t.indexOf("TODO:");
    assert.equal(i, -1, `${f} tiene un «TODO:» sin completar: ${t.slice(Math.max(0, i - 40), i + 50).replace(/\n/g, " ")}`);
  }
});
