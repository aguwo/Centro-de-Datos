#!/usr/bin/env node
// Paso 221: la ceremonia de versión de cada paso, de una vez. Antes se tocaba a mano en 5 lugares:
//   docs/js/version.js · VERSION de supabase/functions/mcp/servidor.ts · CHANGELOG.md · HISTORIAL.md · docs/novedades.json
//
//   node scripts/nuevo-paso.mjs <paso> "<título>" [--sql 0046] [--destacada] [--texto "<novedad en simple>"] [--etapa N]
//   node scripts/nuevo-paso.mjs --renumerar <paso-nuevo> [--de <paso-viejo>]   (otro PR se unió antes: tu paso pasa a otro número)
//
// La versión es v0.ETAPA.PARCHE: la etapa es la de la última fila de HISTORIAL.md y PARCHE = paso − paso en que empezó la etapa
// (v0.12.0 fue el paso 204, así que el 221 es v0.12.17). Con --etapa N empieza una etapa nueva (PARCHE 0).
// Lo que necesita texto humano queda como «TODO(paso): …»; tests/nuevo-paso.test.mjs falla mientras quede alguno.
// Idempotente: si el paso ya está en un archivo, ese archivo no se toca. RAIZ=<carpeta>, MAIN_DIR=<carpeta> y FECHA=AAAA-MM-DD sirven para las pruebas.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = process.env.RAIZ || join(dirname(fileURLToPath(import.meta.url)), "..");
const ruta = (r) => join(RAIZ, r);
const leer = (r) => readFileSync(ruta(r), "utf8");
const escribir = (r, t) => writeFileSync(ruta(r), t);
const ZONA = "America/Santiago";
const TODO = "TODO(paso): contar el cambio";

function fail(m) { console.error("nuevo-paso: " + m); process.exit(1); }

function hoy() {
  const iso = process.env.FECHA || new Date().toLocaleDateString("en-CA", { timeZone: ZONA });
  const [a, m, d] = iso.split("-").map(Number);
  const larga = new Date(Date.UTC(a, m - 1, d)).toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return { iso, larga };
}

// --- argumentos
function leerArgs(argv) {
  const o = { pos: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--destacada") o.destacada = true;
    else if (["--sql", "--texto", "--etapa", "--renumerar", "--de"].includes(a)) o[a.slice(2)] = argv[++i];
    else if (a.startsWith("--")) fail(`opción desconocida ${a}`);
    else o.pos.push(a);
  }
  return o;
}

// --- HISTORIAL: filas «| paso | vX.Y.Z | fecha | qué | PR | SQL | archivos | antes |»
const FILA = /^\| (\d+) \| v(\d+\.\d+\.\d+) \|/;
function filas(lineas) {
  return lineas.map((l, i) => ({ l, i, m: l.match(FILA) })).filter((x) => x.m).map((x) => ({ i: x.i, paso: +x.m[1], version: x.m[2], l: x.l }));
}

// Versión de un paso: etapa y paso de inicio salen de las filas de HISTORIAL (sin la fila que se está renumerando).
function versionDe(paso, base, etapaNueva) {
  if (etapaNueva != null) return `0.${etapaNueva}.0`;
  const ult = base.reduce((a, b) => (b.paso > a.paso ? b : a));
  const etapa = ult.version.split(".")[1];
  const ini = base.find((f) => f.version === `0.${etapa}.0`);
  if (!ini) fail(`no encuentro en HISTORIAL.md el paso que abrió la etapa v0.${etapa}`);
  return `0.${etapa}.${paso - ini.paso}`;
}

const nombreFoto = (v) => `novedades/v${v.replaceAll(".", "-")}.webp`;
const cmp = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };

// --- los archivos: cada función recibe y devuelve el texto
function ponerVersion(texto, patron, v, nombre) {
  if (!patron.test(texto)) fail(`no encuentro la versión en ${nombre}`);
  return texto.replace(patron, (_, a, b) => `${a}${v}${b}`);
}

function crearEnHistorial(t, d, p) {
  const ls = t.split("\n"), fs = filas(ls);
  if (fs.some((f) => f.paso === p.paso)) return t;
  const fila = `| ${p.paso} | v${p.version} | ${d.iso} | **${p.titulo}.** ${TODO} | — | ${p.sql ?? "—"} | TODO(paso): archivos | — |`;
  if (p.etapa != null) {
    ls.splice(fs[fs.length - 1].i + 1, 0, "", `## v0.${p.etapa} · TODO(paso): nombre de la etapa (pasos ${p.paso} a ${p.paso})`, "",
      "| Paso | Versión | Fecha | Qué cambió | PR | SQL | Archivos | Antes |", "| --- | --- | --- | --- | --- | --- | --- | --- |", fila);
    return ls.join("\n");
  }
  ls.splice(fs[fs.length - 1].i + 1, 0, fila);
  return ajustarRango(ls.join("\n"), p.paso);
}
// «## v0.12 · nombre (pasos 204 a 218)» de la última etapa: el final sube hasta el paso más nuevo.
function ajustarRango(t, paso) {
  const ls = t.split("\n");
  const i = ls.map((l, k) => (/^## v0\.\d+ /.test(l) ? k : -1)).filter((k) => k >= 0).pop();
  if (i != null) ls[i] = ls[i].replace(/a (\d+)\)$/, (m, n) => (paso > +n ? `a ${paso})` : m));
  return ls.join("\n");
}

function crearEnChangelog(t, d, p) {
  if (new RegExp(`^### v${p.version.replaceAll(".", "\\.")} `, "m").test(t)) return t;
  const ls = t.split("\n");
  const bloque = [`### v${p.version} · ${d.larga} · ${p.titulo}`, "", `- ${TODO}`, ""];
  if (p.etapa != null) {
    const j = ls.findIndex((l) => /^## v0\./.test(l));
    ls.splice(j, 0, `## v0.${p.etapa} · TODO(paso): nombre de la etapa`, "", `Pasos ${p.paso} a ${p.paso}, el ${d.larga}.`, "", "- TODO(paso): resumen de la etapa", "", ...bloque);
    return ls.join("\n");
  }
  const j = ls.findIndex((l) => /^### v/.test(l));
  if (j < 0) fail("no encuentro ninguna versión en CHANGELOG.md");
  ls.splice(j, 0, ...bloque);
  // «Pasos 204 a 218, el …» de la etapa de arriba
  const k = ls.findIndex((l) => /^Pasos \d+ a \d+/.test(l));
  if (k >= 0 && k < j) ls[k] = ls[k].replace(/^(Pasos \d+ a )(\d+)/, (m, a, n) => (p.paso > +n ? a + p.paso : m));
  return ls.join("\n");
}

function crearEnNovedades(t, d, p) {
  const lista = JSON.parse(t);
  if (lista.some((n) => n.version === p.version)) return t;
  const n = { version: p.version, fecha: d.iso, titulo: p.titulo, texto: p.texto || "TODO(paso): contar la novedad en simple, para quien usa la web", importancia: p.destacada ? "destacada" : "normal" };
  if (p.destacada) n.foto = nombreFoto(p.version);
  lista.unshift(n);
  return JSON.stringify(lista, null, 2) + "\n";
}

// --- renumerar: lo del paso viejo se reescribe con el número nuevo, y queda como el más nuevo de cada archivo.
// La entrada propia es la que NO está en origin/main (otro PR pudo tener el mismo paso o versión): si no se distingue, falla.
function enBase(archivo) {
  // MAIN_DIR=<carpeta con los archivos de main>: lo usan las pruebas, para no depender de git
  if (process.env.MAIN_DIR) { try { return readFileSync(join(process.env.MAIN_DIR, archivo), "utf8"); } catch { return ""; } }
  try { return execFileSync("git", ["-C", RAIZ, "show", `${process.env.BASE || "origin/main"}:${archivo}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); } catch { return ""; }
}
function propia(cands, enMain, que) {
  const mias = cands.filter((c) => !enMain(c));
  if (mias.length === 0) fail(`no encuentro tu entrada de ${que} (¿se perdió al resolver el conflicto?). No se cambió nada.`);
  if (mias.length > 1) fail(`paso duplicado en ${que}: no se distingue cuál es tuyo, resuelve a mano. No se cambió nada.`);
  return mias[0];
}
function renumerar(o) {
  const nuevo = +o.renumerar;
  if (!Number.isInteger(nuevo)) fail("--renumerar necesita el número del paso nuevo");
  let viejo = o.de ? +o.de : null;
  if (!viejo) {
    let rama = "";
    try { rama = execFileSync("git", ["-C", RAIZ, "branch", "--show-current"], { encoding: "utf8" }).trim(); } catch {}
    viejo = +(rama.match(/^paso-(\d+)/)?.[1] ?? NaN);
    if (!viejo) fail("no sé cuál es tu paso actual: la rama no se llama paso-NNN-…; usa --de <paso-viejo>");
  }
  if (viejo === nuevo) { console.log("Ya es el paso " + nuevo + ": nada que cambiar."); return; }

  // 1) Validar los tres archivos ANTES de escribir nada.
  const h = leer("HISTORIAL.md").split("\n");
  const fs = filas(h);
  if (fs.some((f) => f.paso === nuevo)) fail(`el paso ${nuevo} ya existe en HISTORIAL.md`);
  const lineasMain = new Set(enBase("HISTORIAL.md").split("\n"));
  const fv = propia(fs.filter((f) => f.paso === viejo), (f) => lineasMain.has(f.l), `el paso ${viejo} en HISTORIAL.md`);
  const vViejo = fv.version;
  if (vViejo.endsWith(".0")) fail("--renumerar no sirve para un paso que abre una etapa (v0.N.0): cámbialo a mano.");
  const resto = fs.filter((f) => f !== fv);
  const vNuevo = versionDe(nuevo, resto, null);

  const c = leer("CHANGELOG.md").split("\n");
  const titulosMain = new Set(enBase("CHANGELOG.md").split("\n"));
  const a = propia(c.map((l, i) => ({ l, i })).filter((x) => x.l.startsWith(`### v${vViejo} `)), (x) => titulosMain.has(x.l), `la v${vViejo} en CHANGELOG.md`).i;

  const lista = JSON.parse(leer("docs/novedades.json"));
  let mainNov = []; try { mainNov = JSON.parse(enBase("docs/novedades.json") || "[]"); } catch {}
  const jsonMain = new Set(mainNov.map((n) => JSON.stringify(n)));
  const ent = propia(lista.filter((n) => n.version === vViejo), (n) => jsonMain.has(JSON.stringify(n)), `la v${vViejo} en docs/novedades.json`);

  // 2) Escribir.
  h.splice(fv.i, 1);
  const ult = filas(h).pop();
  h.splice(ult.i + 1, 0, fv.l.replace(FILA, `| ${nuevo} | v${vNuevo} |`));
  escribir("HISTORIAL.md", ajustarRango(h.join("\n"), nuevo));

  let z = c.findIndex((l, i) => i > a && /^##+ /.test(l)); if (z < 0) z = c.length;
  const bloque = c.splice(a, z - a);
  bloque[0] = bloque[0].replace(`### v${vViejo} `, `### v${vNuevo} `);
  const j = c.findIndex((l) => /^### v/.test(l));
  c.splice(j, 0, ...bloque);
  const k = c.findIndex((l) => /^Pasos \d+ a \d+/.test(l));
  if (k >= 0 && k < j) c[k] = c[k].replace(/^(Pasos \d+ a )(\d+)/, (m, x, n) => (nuevo > +n ? x + nuevo : m));
  escribir("CHANGELOG.md", c.join("\n"));

  lista.splice(lista.indexOf(ent), 1);
  const fotoVieja = ent.foto;
  ent.version = vNuevo;
  if (ent.foto === nombreFoto(vViejo)) ent.foto = nombreFoto(vNuevo);
  lista.unshift(ent);
  escribir("docs/novedades.json", JSON.stringify(lista, null, 2) + "\n");
  if (fotoVieja && fotoVieja !== ent.foto) console.log(`Ojo: la foto docs/${fotoVieja} hay que renombrarla a docs/${ent.foto} (git mv).`);

  ponerEnArchivos(vNuevo);
  console.log(`Paso ${viejo} → ${nuevo}, v${vViejo} → v${vNuevo}. Falta: renombrar la rama (git branch -m paso-${nuevo}-…) y poner el número en el PR y en la nota de versiones.`);
}

function ponerEnArchivos(v) {
  escribir("docs/js/version.js", ponerVersion(leer("docs/js/version.js"), /(export const VERSION = ")[^"]*(")/, v, "docs/js/version.js"));
  const ts = "supabase/functions/mcp/servidor.ts";
  escribir(ts, ponerVersion(leer(ts), /(export const VERSION = ")[^"]*(")/, v, ts));
}

// --- principal
function main() {
  const o = leerArgs(process.argv.slice(2));
  if (o.renumerar != null) return renumerar(o);
  const [pasoTxt, titulo] = o.pos;
  const paso = +pasoTxt;
  if (!Number.isInteger(paso) || !titulo) fail('uso: node scripts/nuevo-paso.mjs <paso> "<título>" [--sql 0046] [--destacada] [--texto "…"] [--etapa N]\n       node scripts/nuevo-paso.mjs --renumerar <paso-nuevo> [--de <paso-viejo>]');
  if (o.sql && !/^\d{4}$/.test(o.sql)) fail("--sql es el número del SQL, por ejemplo 0046");
  const fs = filas(leer("HISTORIAL.md").split("\n"));
  const existente = fs.find((f) => f.paso === paso);
  const etapa = o.etapa != null ? +o.etapa : null;
  const version = existente ? existente.version : versionDe(paso, fs, etapa);
  if (!existente && paso <= Math.max(...fs.map((f) => f.paso))) fail(`el paso ${paso} no es el siguiente (el último es el ${Math.max(...fs.map((f) => f.paso))}); si otro PR se unió antes, usa --renumerar`);
  const d = hoy();
  const p = { paso, version, titulo, sql: o.sql, destacada: o.destacada, texto: o.texto, etapa: existente ? null : etapa };
  escribir("HISTORIAL.md", crearEnHistorial(leer("HISTORIAL.md"), d, p));
  escribir("CHANGELOG.md", crearEnChangelog(leer("CHANGELOG.md"), d, p));
  escribir("docs/novedades.json", crearEnNovedades(leer("docs/novedades.json"), d, p));
  ponerEnArchivos(version);
  console.log(`Paso ${paso} · v${version}${existente ? " (ya estaba: solo se completó lo que faltaba)" : ""}`);
  console.log("Falta: cambiar los «TODO(paso):» de CHANGELOG.md, HISTORIAL.md y docs/novedades.json (npm test falla hasta que no queden)" + (o.destacada ? ", y la foto docs/" + nombreFoto(version) : "") + ".");
}
main();
