// Dos PR sin relación se unen en cualquier orden sin tocarlos, y después GitHub arma sus versiones. Se prueba con git de
// verdad, sobre una copia de los archivos de este repo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, cpSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { pendientes, leerNota } from "../scripts/armar-version.mjs";

const SCRIPT = new URL("../scripts/armar-version.mjs", import.meta.url).pathname;
const REPO = new URL("../", import.meta.url).pathname;
const GENERADOS = ["docs/js/version.js", "supabase/functions/mcp/servidor.ts", "CHANGELOG.md", "HISTORIAL.md", "docs/novedades.json"];
const sinGit = spawnSync("git", ["--version"]).status !== 0 && "no hay git";

function repo() {
  const r = mkdtempSync(join(tmpdir(), "armar-"));
  for (const f of GENERADOS) { mkdirSync(join(r, f, ".."), { recursive: true }); cpSync(join(REPO, f), join(r, f)); }
  const git = (...a) => {
    const s = spawnSync("git", ["-C", r, "-c", "user.name=p", "-c", "user.email=p@p", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...a], { encoding: "utf8" });
    return { ok: s.status === 0, sale: s.stdout.trim(), error: s.stderr + s.stdout };
  };
  const hacer = (...a) => { const s = git(...a); assert.ok(s.ok, `git ${a.join(" ")}: ${s.error}`); return s.sale; };
  hacer("init", "-q", "-b", "main"); hacer("config", "user.name", "p"); hacer("config", "user.email", "p@p");
  hacer("add", "-A"); hacer("commit", "-q", "-m", "base");
  const poner = (f, t) => { mkdirSync(join(r, f, ".."), { recursive: true }); writeFileSync(join(r, f), t); };
  const leer = (f) => readFileSync(join(r, f), "utf8");
  const script = (...a) => spawnSync("node", [SCRIPT, ...a], { env: { ...process.env, RAIZ: r, GH_TOKEN: "" }, encoding: "utf8" });
  return { r, git, hacer, poner, leer, script };
}
const nota = (nombre, extra = {}) => JSON.stringify({ titulo: `Cambio ${nombre}`, cambios: [`Frase de ${nombre}.`], novedad: `Novedad de ${nombre}.`, ...extra }, null, 2);
// Una rama como la de un PR: código propio, su prueba y su nota. Sale de main tal como está ahora.
function rama(x, nombre, extra) {
  x.hacer("checkout", "-q", "-b", nombre, "main");
  x.poner(`docs/js/${nombre}.js`, `export const ${nombre} = 1;\n`);
  x.poner(`tests/${nombre}.test.mjs`, "// prueba\n");
  x.poner(`cambios/${nombre}.json`, nota(nombre, extra));
  x.hacer("add", "-A"); x.hacer("commit", "-q", "-m", nombre);
  x.hacer("checkout", "-q", "main");
}
const unir = (x, nombre, pr) => x.git("merge", "--no-ff", "-q", "-m", `Merge pull request #${pr} from aguwo/${nombre}`, nombre);
const versiones = (x) => [...x.leer("CHANGELOG.md").matchAll(/^### v(\d+\.\d+\.\d+)/gm)].map((m) => m[1]);
const pasos = (x) => [...x.leer("HISTORIAL.md").matchAll(/^\| (\d+) \|/gm)].map((m) => +m[1]);
const armar = (x) => { const s = x.script("--commit"); assert.equal(s.status, 0, s.stderr); return s.stdout; };

function comprobar(x, orden) {
  const [v2, v1] = versiones(x), novedades = JSON.parse(x.leer("docs/novedades.json"));
  const p = v1.split(".");
  assert.equal(v2, `${p[0]}.${p[1]}.${+p[2] + 1}`, "consecutivas");
  assert.equal(new Set(versiones(x)).size, versiones(x).length, "sin versiones repetidas");
  const [a, b] = pasos(x).slice(-2);
  assert.equal(b, a + 1);
  assert.deepEqual(novedades.slice(0, 2).map((n) => [n.version, n.titulo]), [[v2, `Cambio ${orden[1]}`], [v1, `Cambio ${orden[0]}`]]);
  for (const f of GENERADOS.slice(0, 2)) assert.match(x.leer(f), new RegExp(`VERSION = "${v2.replaceAll(".", "\\.")}"`));
  assert.ok(!existsSync(join(x.r, "cambios/uno.json")) && !existsSync(join(x.r, "cambios/dos.json")), "las notas se gastan");
  assert.equal(x.hacer("status", "--porcelain"), "", "todo quedó en commits");
}

for (const orden of [["uno", "dos"], ["dos", "uno"]]) {
  test(`dos PR sin relación se unen sin chocar (${orden.join(" y después ")}), armando entre medio o al final`, { skip: sinGit }, () => {
    for (const entreMedio of [true, false]) {
      const x = repo();
      rama(x, "uno"); rama(x, "dos"); // las dos salen del mismo main
      orden.forEach((nombre, i) => {
        const s = unir(x, nombre, 900 + i);
        assert.ok(s.ok, `${nombre} chocó: ${s.error}`);
        if (entreMedio) armar(x);
      });
      if (!entreMedio) armar(x);
      comprobar(x, orden);
      assert.match(x.leer("HISTORIAL.md"), new RegExp(`Cambio ${orden[1]}\\.\\*\\* Frase de ${orden[1]}\\. \\| #901 \\|`));
      const antes = x.hacer("rev-parse", "HEAD");
      assert.match(armar(x), /No hay notas/);
      assert.equal(x.hacer("rev-parse", "HEAD"), antes, "correrlo de nuevo no cambia nada");
    }
  });
}

test("control: con la forma antigua (cada PR escribe su versión) el segundo sí choca", { skip: sinGit }, () => {
  const x = repo();
  for (const nombre of ["uno", "dos"]) {
    x.hacer("checkout", "-q", "-b", nombre, "main");
    x.poner("docs/js/version.js", x.leer("docs/js/version.js").replace(/VERSION = "[^"]*"/, `VERSION = "9.9.${nombre.length}${nombre === "uno" ? 1 : 2}"`));
    x.hacer("add", "-A"); x.hacer("commit", "-q", "-m", nombre); x.hacer("checkout", "-q", "main");
  }
  assert.ok(unir(x, "uno", 1).ok);
  assert.ok(!unir(x, "dos", 2).ok);
});

test("una etapa nueva sube la MENOR y vuelve el parche a 0; «|» no rompe la tabla", { skip: sinGit }, () => {
  const x = repo();
  rama(x, "uno", { etapa: { nombre: "Otra etapa", resumen: "Resumen." }, historial: "a | b" });
  assert.ok(unir(x, "uno", 5).ok);
  armar(x);
  assert.match(versiones(x)[0], /^\d+\.\d+\.0$/);
  assert.match(x.leer("CHANGELOG.md"), /## v\d+\.\d+ · Otra etapa\n\nPasos (\d+) a \1, /);
  assert.ok(x.leer("HISTORIAL.md").includes("a \\| b"));
  assert.match(x.script("--notas", versiones(x)[0]).stdout, /^- Frase de uno\.\n$/);
});

test("la revisión del PR exige la nota y no deja escribir la versión a mano", { skip: sinGit }, () => {
  const x = repo();
  const revisar = () => { x.hacer("add", "-A"); x.hacer("commit", "-q", "--allow-empty", "-m", "c"); return x.script("--revisar-pr", "main"); };
  x.hacer("checkout", "-q", "-b", "tema");
  assert.match(revisar().stderr, /falta la nota/);
  assert.equal(x.script("--nueva", "Algo").status, 0);
  assert.match(revisar().stderr, /TODO\(paso\)/);
  x.poner("cambios/tema.json", nota("tema", { version: "0.1.0" }));
  assert.match(revisar().stderr, /campo desconocido/);
  x.poner("cambios/tema.json", nota("tema"));
  const bien = revisar();
  assert.equal(bien.status, 0, bien.stderr);
  x.poner("docs/js/version.js", x.leer("docs/js/version.js").replace(/VERSION = "[^"]*"/, 'VERSION = "9.9.9"'));
  assert.match(revisar().stderr, /no cambies VERSION/);
});

test("una nota mala no frena a las demás, y un PR no puede traer dos notas", { skip: sinGit }, () => {
  const x = repo();
  rama(x, "uno"); rama(x, "dos");
  x.hacer("checkout", "-q", "uno"); x.poner("cambios/uno.json", "{"); x.hacer("commit", "-qam", "rota"); x.hacer("checkout", "-q", "main");
  assert.ok(unir(x, "uno", 1).ok && unir(x, "dos", 2).ok);
  const s = x.script("--commit");
  assert.equal(s.status, 1);
  assert.match(s.stderr, /cambios\/uno\.json/);
  assert.equal(JSON.parse(x.leer("docs/novedades.json"))[0].titulo, "Cambio dos");
  x.hacer("checkout", "-q", "-b", "tres");
  x.poner("cambios/a.json", nota("a")); x.poner("cambios/b.json", nota("b"));
  x.hacer("add", "-A"); x.hacer("commit", "-q", "-m", "dos notas");
  assert.match(x.script("--revisar-pr", "main").stderr, /una sola nota/);
});

// El cerco en este repo: una nota mal escrita se ataja antes de unir.
test("las notas pendientes de cambios/ están en orden", () => {
  for (const f of pendientes()) leerNota(f);
});
