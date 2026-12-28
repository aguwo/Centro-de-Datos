#!/usr/bin/env node
// Cada PR deja UNA nota en cambios/<tema>.json, sin número. El número, la versión y los textos se escriben solos después de
// unir (.github/workflows/armar-version.yml). Antes cada PR editaba los mismos cinco archivos y, al unir uno, los demás chocaban.
//
//   node scripts/armar-version.mjs --nueva ["<título>"] [--tema <nombre>]   crea la nota de tu rama, para completarla
//   node scripts/armar-version.mjs --revisar-pr <base>                     lo que revisa GitHub en cada PR
//   node scripts/armar-version.mjs [--commit]                              arma las notas pendientes (lo corre GitHub en main)
//   node scripts/armar-version.mjs --notas <versión>                       el texto de esa versión, para su Release
//
// RAIZ=<carpeta> sirve para las pruebas.
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = process.env.RAIZ || join(dirname(fileURLToPath(import.meta.url)), "..");
const ruta = (r) => join(RAIZ, r);
const leer = (r) => readFileSync(ruta(r), "utf8");
const escribir = (r, t) => writeFileSync(ruta(r), t);
const git = (...a) => execFileSync("git", ["-C", RAIZ, ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 }).trim();

const NOTAS = "cambios";
const VERSIONES = ["docs/js/version.js", "supabase/functions/mcp/servidor.ts"];
const PATRON = /(export const VERSION = ")([^"]*)(")/;
const CAMPOS = ["titulo", "cambios", "novedad", "importancia", "foto", "historial", "archivos", "sql", "etapa"];
const ZONA = "America/Santiago";

class Falla extends Error {}
const fail = (m) => { throw new Falla(m); };

// --- las notas
export const pendientes = () => (existsSync(ruta(NOTAS)) ? readdirSync(ruta(NOTAS)).filter((f) => f.endsWith(".json")).sort().map((f) => `${NOTAS}/${f}`) : []);

export function leerNota(archivo) {
  let n;
  try { n = JSON.parse(leer(archivo)); } catch (e) { fail(`${archivo}: no es JSON válido (${e.message})`); }
  const mal = (m) => fail(`${archivo}: ${m}`);
  const texto = (x, max) => typeof x === "string" && x.trim().length > 0 && x.length <= max;
  if (!n || typeof n !== "object" || Array.isArray(n)) mal("tiene que ser un objeto");
  const raras = Object.keys(n).filter((k) => !CAMPOS.includes(k));
  if (raras.length) mal(`campo desconocido: ${raras.join(", ")} (no lleva número ni versión)`);
  if (!texto(n.titulo, 120)) mal("falta «titulo» (hasta 120 letras)");
  if (!Array.isArray(n.cambios) || !n.cambios.length || !n.cambios.every((c) => texto(c, 2000))) mal("falta «cambios»: una lista de frases para el CHANGELOG");
  if (!texto(n.novedad, 4000)) mal("falta «novedad»: lo que cambia para quien usa la web, en simple");
  if (!["normal", "destacada"].includes(n.importancia ?? "normal")) mal("«importancia» es normal o destacada");
  if (n.importancia === "destacada" && !n.foto) mal("una destacada lleva «foto» (novedades/<tema>.webp)");
  if (n.foto != null && !(/^novedades\/[a-z0-9_.-]+\.(png|jpe?g|webp)$/.test(n.foto) && !n.foto.includes(".."))) mal("«foto» es novedades/<nombre>.webp (dentro de docs/)");
  if (n.foto && !existsSync(ruta("docs/" + n.foto))) mal(`la foto docs/${n.foto} no existe`);
  for (const k of ["historial", "archivos"]) if (n[k] != null && !texto(n[k], 4000)) mal(`«${k}» es un texto`);
  if (n.sql != null && !/^\d{4}$/.test(n.sql)) mal("«sql» es el número del SQL, por ejemplo \"0059\"");
  if (n.etapa != null && !(texto(n.etapa.nombre, 120) && texto(n.etapa.resumen, 2000))) mal("«etapa» (solo si abre una etapa) lleva «nombre» y «resumen»");
  if (JSON.stringify(n).includes("TODO(paso):")) mal("quedan «TODO(paso):» sin completar");
  return n;
}

// --- el número: el paso y la versión que siguen. No salen uno del otro (ya se desfasaron).
const FILA = /^\| (\d+) \| v(\d+\.\d+\.\d+) \|/;
const cmp = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
function siguiente(historial, versionActual, etapaNueva) {
  const filas = historial.split("\n").map((l) => l.match(FILA)).filter(Boolean);
  if (!filas.length) fail("HISTORIAL.md no tiene filas");
  const paso = Math.max(...filas.map((m) => +m[1])) + 1;
  const [mayor, menor, parche] = [versionActual, ...filas.map((m) => m[2])].sort(cmp).pop().split(".").map(Number);
  return { paso, version: etapaNueva ? `${mayor}.${menor + 1}.0` : `${mayor}.${menor}.${parche + 1}` };
}

// --- los archivos: cada función recibe y devuelve el texto
const unaLinea = (t) => t.replace(/\s*\n\s*/g, " ").trim();
const celda = (t) => unaLinea(t).replaceAll("|", "\\|");

function enHistorial(t, p) {
  const ls = t.split("\n");
  const ultima = ls.map((l, i) => (FILA.test(l) ? i : -1)).filter((i) => i >= 0).pop();
  const fila = `| ${p.paso} | v${p.version} | ${p.iso} | **${celda(p.titulo).replace(/\.$/, "")}.** ${celda(p.historial ?? p.cambios.join(" "))} | ${p.pr ? "#" + p.pr : "—"} | ${p.sql ?? "—"} | ${p.archivos ? celda(p.archivos) : "—"} | — |`;
  if (p.etapa) {
    const [mayor, menor] = p.version.split(".");
    ls.splice(ultima + 1, 0, "", `## v${mayor}.${menor} · ${unaLinea(p.etapa.nombre)} (pasos ${p.paso} a ${p.paso})`, "",
      "| Paso | Versión | Fecha | Qué cambió | PR | SQL | Archivos | Antes |", "| --- | --- | --- | --- | --- | --- | --- | --- |", fila);
    return ls.join("\n");
  }
  ls.splice(ultima + 1, 0, fila);
  const i = ls.map((l, k) => (/^## v\d+\.\d+ /.test(l) ? k : -1)).filter((k) => k >= 0).pop();
  if (i != null) ls[i] = ls[i].replace(/a (\d+)\)$/, (m, n) => (p.paso > +n ? `a ${p.paso})` : m));
  return ls.join("\n");
}

function enChangelog(t, p) {
  const ls = t.split("\n");
  const bloque = [`### v${p.version} · ${p.larga} · ${unaLinea(p.titulo)}`, "", ...p.cambios.map((c) => `- ${unaLinea(c)}`), ""];
  if (p.etapa) {
    const j = ls.findIndex((l) => /^## v\d/.test(l));
    const [mayor, menor] = p.version.split(".");
    ls.splice(j, 0, `## v${mayor}.${menor} · ${unaLinea(p.etapa.nombre)}`, "", `Pasos ${p.paso} a ${p.paso}, desde el ${p.larga}.`, "", `- ${unaLinea(p.etapa.resumen)}`, "", ...bloque);
    return ls.join("\n");
  }
  const j = ls.findIndex((l) => /^### v/.test(l));
  if (j < 0) fail("no encuentro ninguna versión en CHANGELOG.md");
  ls.splice(j, 0, ...bloque);
  const k = ls.findIndex((l) => /^Pasos \d+ a \d+/.test(l));
  if (k >= 0 && k < j) ls[k] = ls[k].replace(/^(Pasos \d+ a )(\d+)/, (m, a, n) => (p.paso > +n ? a + p.paso : m));
  return ls.join("\n");
}

function enNovedades(t, p) {
  const n = { version: p.version, fecha: p.iso, titulo: unaLinea(p.titulo), texto: p.novedad, importancia: p.importancia ?? "normal", ...(p.foto && { foto: p.foto }) };
  return JSON.stringify([n, ...JSON.parse(t)], null, 2) + "\n";
}

function fechas(cuando) {
  const iso = new Date(cuando).toLocaleDateString("en-CA", { timeZone: ZONA });
  const [a, m, d] = iso.split("-").map(Number);
  return { iso, larga: new Date(Date.UTC(a, m - 1, d)).toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) };
}

// De qué PR salió la nota, mirando cómo llegó a main: «Merge pull request #N», «… (#N)» (squash) o, si fue rebase, a GitHub.
function prDe(sha, asunto) {
  const n = asunto.match(/^Merge pull request #(\d+) /)?.[1] ?? asunto.match(/\(#(\d+)\)$/)?.[1];
  if (n) return +n;
  if (!process.env.GH_TOKEN || !process.env.GITHUB_REPOSITORY) return null;
  try { return +execFileSync("gh", ["api", `repos/${process.env.GITHUB_REPOSITORY}/commits/${sha}/pulls`, "--jq", ".[0].number // empty"], { encoding: "utf8" }).trim() || null; } catch { return null; }
}

// Las notas pendientes, en el orden en que llegaron a main.
function porOrdenDeUnion() {
  if (!pendientes().length) return [];
  const orden = git("rev-list", "--first-parent", "--reverse", "HEAD").split("\n");
  return pendientes().map((archivo) => {
    const [sha, cuando, asunto] = git("log", "--first-parent", "--diff-filter=A", "-1", "--format=%H%x00%cI%x00%s", "--", archivo).split("\0");
    if (!sha) fail(`${archivo} todavía no está en ningún commit`);
    return { archivo, sha, cuando, asunto, puesto: orden.indexOf(sha) };
  }).sort((a, b) => a.puesto - b.puesto || a.archivo.localeCompare(b.archivo));
}

export function armar({ commit = false } = {}) {
  const hechas = [], malas = [];
  for (const u of porOrdenDeUnion()) {
    let nota;
    // Una nota mala no frena a las demás: se deja donde está y se avisa al final.
    try { nota = leerNota(u.archivo); } catch (e) { if (!(e instanceof Falla)) throw e; malas.push(e.message); continue; }
    const actual = leer(VERSIONES[0]).match(PATRON)?.[2] ?? fail(`no encuentro la versión en ${VERSIONES[0]}`);
    const p = { ...nota, ...siguiente(leer("HISTORIAL.md"), actual, nota.etapa), ...fechas(u.cuando), pr: prDe(u.sha, u.asunto) };
    // Todo en memoria primero: si algo falla, no queda una versión a medias.
    const nuevos = {
      "HISTORIAL.md": enHistorial(leer("HISTORIAL.md"), p),
      "CHANGELOG.md": enChangelog(leer("CHANGELOG.md"), p),
      "docs/novedades.json": enNovedades(leer("docs/novedades.json"), p),
    };
    for (const f of VERSIONES) {
      const t = leer(f);
      if (!PATRON.test(t)) fail(`no encuentro la versión en ${f}`);
      nuevos[f] = t.replace(PATRON, (_, a, v, b) => a + p.version + b);
    }
    for (const [f, t] of Object.entries(nuevos)) escribir(f, t);
    rmSync(ruta(u.archivo));
    if (commit) {
      git("add", "-A", "--", u.archivo, ...Object.keys(nuevos));
      git("commit", "-q", "-m", `Versión v${p.version} · paso ${p.paso}: ${unaLinea(p.titulo)}`);
    }
    hechas.push({ version: p.version, paso: p.paso, pr: p.pr, titulo: p.titulo });
  }
  return Object.assign(hechas, { malas });
}

export function notasDe(version) {
  const ls = leer("CHANGELOG.md").split("\n");
  const i = ls.findIndex((l) => l.startsWith(`### v${version} `));
  if (i < 0) fail(`la v${version} no está en CHANGELOG.md`);
  let j = ls.findIndex((l, k) => k > i && /^##+ /.test(l));
  if (j < 0) j = ls.length;
  return ls.slice(i + 1, j).join("\n").trim() + "\n";
}

// --- la revisión de cada PR: trae su nota y no toca lo que se escribe solo.
export function revisarPr(base) {
  const nuevas = git("diff", "--name-only", "--no-renames", "--diff-filter=A", base, "HEAD", "--", NOTAS).split("\n").filter((f) => f.endsWith(".json"));
  const antes = (f) => git("show", `${base}:${f}`);
  const problemas = [];
  if (nuevas.length > 1) problemas.push(`un PR lleva una sola nota y este agrega ${nuevas.length}: ${nuevas.join(", ")}`);
  if (!nuevas.length) problemas.push("falta la nota de este PR: node scripts/armar-version.mjs --nueva \"<título>\"");
  for (const f of nuevas) { try { leerNota(f); } catch (e) { problemas.push(e.message); } }
  for (const f of VERSIONES) if (antes(f).match(PATRON)?.[2] !== leer(f).match(PATRON)?.[2]) problemas.push(`${f}: no cambies VERSION, se pone sola al unir`);
  for (const [f, sacar] of [
    ["CHANGELOG.md", (t) => [...t.matchAll(/^### v(\d+\.\d+\.\d+)/gm)].map((m) => m[1])],
    ["HISTORIAL.md", (t) => t.split("\n").map((l) => l.match(FILA)?.[1]).filter(Boolean)],
    ["docs/novedades.json", (t) => JSON.parse(t).map((n) => n.version)],
  ]) {
    const habia = new Set(sacar(antes(f)));
    if (sacar(leer(f)).some((x) => !habia.has(x))) problemas.push(`${f}: no agregues versiones a mano, salen de la nota`);
  }
  if (problemas.length) fail("este PR no está listo:\n  - " + problemas.join("\n  - "));
  return nuevas;
}

function nueva(titulo, tema) {
  let rama = "";
  try { rama = git("branch", "--show-current"); } catch { /* sin git */ }
  const nombre = (tema || rama).toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  if (!nombre || nombre === "main") fail("dime el nombre de la nota con --tema <nombre> (o trabaja en una rama)");
  const archivo = `${NOTAS}/${nombre}.json`;
  if (existsSync(ruta(archivo))) fail(`${archivo} ya existe: edítala`);
  mkdirSync(ruta(NOTAS), { recursive: true });
  const t = (x) => `TODO(paso): ${x}`;
  escribir(archivo, JSON.stringify({ titulo: titulo || t("título"), cambios: [t("qué cambió, para el CHANGELOG")], novedad: t("la novedad en simple, para quien usa la web"), importancia: "normal" }, null, 2) + "\n");
  return archivo;
}

function main(argv) {
  const valor = (op) => argv[argv.indexOf(op) + 1] ?? fail(`falta el valor de ${op}`);
  if (argv[0] === "--nueva") {
    const titulo = argv[1]?.startsWith("--") ? null : argv[1];
    console.log(`Creada ${nueva(titulo, argv.includes("--tema") ? valor("--tema") : null)}: completa los «TODO(paso):». No pongas número ni versión.`);
  } else if (argv[0] === "--revisar-pr") console.log("Nota en orden: " + revisarPr(valor("--revisar-pr")).join(", "));
  else if (argv[0] === "--notas") process.stdout.write(notasDe(valor("--notas")));
  else if (argv.every((a) => a === "--commit")) {
    const hechas = armar({ commit: argv.includes("--commit") });
    console.log(hechas.length ? hechas.map((h) => `v${h.version} (paso ${h.paso}${h.pr ? `, PR #${h.pr}` : ""}): ${h.titulo}`).join("\n") : "No hay notas pendientes.");
    if (hechas.malas.length) fail("notas sin armar:\n  - " + hechas.malas.join("\n  - "));
  } else fail("opción desconocida: " + argv.join(" "));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try { main(process.argv.slice(2)); } catch (e) {
    if (!(e instanceof Falla)) throw e;
    console.error("armar-version: " + e.message);
    process.exit(1);
  }
}
