// Paso 317: cuánto cuesta cada tope de la caja, para elegirlos midiendo. No es una prueba: imprime milisegundos.
//   tests/caja/correr.sh medir     (los tres navegadores, de a uno)
import * as pw from "playwright";
import http from "node:http";
import { readFileSync } from "node:fs";
import { join, normalize } from "node:path";
const DOCS = new URL("../../docs/", import.meta.url).pathname;
http.createServer((q, s) => {
  const p = new URL(q.url, "http://x").pathname;
  if (p === "/") { s.setHeader("content-type", "text/html"); return s.end('<!doctype html><meta charset="utf-8"><div id="donde" style="width:390px"></div>'); }
  try { s.setHeader("content-type", "text/javascript"); s.end(readFileSync(join(DOCS, normalize(p)))); } catch { s.statusCode = 404; s.end(); }
}).listen(9000, "127.0.0.1");
const cual = process.argv[2], nav = await pw[cual].launch();
// Lo que tarda en dibujarse y el peor cuadro de la web en los 2 segundos que siguen.
async function mide(nombre, codigo, topes = {}) {
  const p = await nav.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await p.goto("http://127.0.0.1:9000/");
  const r = await Promise.race([p.evaluate(async ([codigo, topes]) => {
    const { TOPES } = await import("/js/caja-reglas.js"); Object.assign(TOPES, topes);
    const { abrirCaja } = await import("/js/caja.js");
    const antes = performance.now(); let falla = "";
    await new Promise((ya) => abrirCaja(document.getElementById("donde"), { nombre: "x", codigo, permisos: [], servicios: {}, estilo: { variables: {}, oscuro: false }, alDibujar: ya, alFallar: (t) => { falla = t; ya(); } }));
    const dibujo = performance.now() - antes, cuadros = [];
    let ult = performance.now();
    while (performance.now() - antes < dibujo + 2000) { await new Promise((r) => requestAnimationFrame(r)); cuadros.push(performance.now() - ult); ult = performance.now(); }
    cuadros.sort((a, b) => a - b);
    return `${Math.round(dibujo)} ms; cuadro típico ${Math.round(cuadros[cuadros.length >> 1])}, peor ${Math.round(cuadros.at(-1))} ${falla}`;
  }, [codigo, topes]), new Promise((r) => setTimeout(() => r("MÁS DE 12 s"), 12_000))]);
  console.log(`${cual.padEnd(9)} ${nombre.padEnd(46)} ${r}`);
  await Promise.race([p.close(), new Promise((r) => setTimeout(r, 1000))]);
}
const libre = { filtro: 1e15, sombras: 1e9, animados: 1e9 }, d = (h, c) => `centro.dibujar(${h}, ${JSON.stringify(c)})`;
await mide("vacío", `centro.dibujar("a")`);
for (const n of [8, 24, 32]) for (const [que, c] of [["bloques", "div{padding:1px}"], ["tablas", "div{display:inline-table}"], ["flex en fila", "div{display:inline-flex;flex-wrap:wrap;max-width:99%}"], ["columnas", "div{columns:2}"], ["absolutos", "div{position:absolute;padding:1px}"], ["flex en columna", "div{display:flex;flex-direction:column;flex-wrap:wrap}"],
  ["ancho a la medida", "div{width:fit-content;float:left}"], ["contenedores", "div{container-type:inline-size}@container (min-width:9px){div{display:grid;grid-template-columns:auto auto}}"]])
  await mide(`${que}, ${n} niveles`, d(`("<div>".repeat(${n}) + "a" + "</div>".repeat(${n})).repeat(${Math.floor(3900 / n)})`, c), { hondo: 40, grillas: 40 });
for (const n of [6, 8, 10, 12]) await mide(`grillas, ${n} niveles`, d(`("<div>".repeat(${n}) + "a" + "</div>".repeat(${n})).repeat(${Math.floor(3900 / n)})`, "div{display:grid;grid-template-columns:auto auto}"), { hondo: 40, grillas: 40 });
for (const n of [500, 2000, 6000]) await mide(`${n} reglas con 4000 elementos`, `centro.dibujar("<i class=x>a</i>".repeat(3999), Array.from({ length: ${n} }, (_, i) => ".a" + i + " .b" + i + ",.x:nth-child(" + i + "n){color:#" + String(i % 900 + 100) + "}").join(""))`, { reglas: 9999, dibujo: 9e6 });
for (const n of [16, 40, 100]) await mide(`${n} desenfoques animados de 300×100`, d(`"<div>a</div>".repeat(${n})`, "@keyframes z{to{transform:translateX(9px)}} div{width:300px;height:100px;filter:blur(20px);background:red;animation:z 1s infinite}"), libre);
for (const n of [4, 12, 30]) await mide(`${n} vidrios de 340×200`, d(`"<div>a</div>".repeat(${n})`, "div{width:340px;height:200px;margin:-150px 0 0;backdrop-filter:blur(20px);background:#f001}"), libre);
for (const n of [200, 800, 3900]) await mide(`${n} sombras`, d(`"<div>a</div>".repeat(${n})`, "div{height:20px;box-shadow:0 8px 40px red}"), libre);
for (const n of [100, 300, 1000, 3900]) await mide(`${n} moviéndose`, d(`"<i>a</i>".repeat(${n})`, "@keyframes z{to{transform:translateX(9px);opacity:.5}} i{display:inline-block;animation:z 1s infinite}"), libre);
for (const n of [1, 4, 8]) await mide(`${n} lienzos de 390×300 animados`, `centro.dibujar(Array.from({length:${n}},(_, i)=>'<canvas data-lienzo="l'+i+'" style="height:300px"></canvas>').join("")); for(let i=0;i<${n};i++) centro.lienzo("l"+i,(x,w,h,t)=>{for(let k=0;k<200;k++){x.beginPath();x.arc(w/2+Math.cos(t+k)*w/2,h/2+Math.sin(t*2+k)*h/2,6,0,7);x.fill()}},{animar:true})`);
await mide("al tope, con los topes puestos", d(`"<div>a</div>".repeat(3900)`, "@keyframes z{to{filter:blur(90px)}} div{filter:blur(60px);animation:z 1s infinite;box-shadow:0 0 90px red;backdrop-filter:blur(9px)}"));
process.exit();
