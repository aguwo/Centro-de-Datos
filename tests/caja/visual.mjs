// Paso 318: lo visual de la caja funciona: cambia solo una parte, las animaciones y los lienzos siguen, la pausa y «menos
// movimiento» mandan, y los bloques de antes se ven igual. Con fotos de la muestra si hay /fotos.
import * as pw from "playwright";
import http from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
const cual = process.argv[2], DOCS = new URL("../../docs/", import.meta.url).pathname, FOTOS = existsSync("/fotos");
const TIPO = { ".js": "text/javascript", ".css": "text/css" };
http.createServer((q, s) => {
  const p = new URL(q.url, "http://x").pathname;
  if (p === "/") { s.setHeader("content-type", "text/html"); return s.end('<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/estilos.css"><body style="margin:0;overflow:auto;display:block"><div id="donde"></div>'); }
  try { s.setHeader("content-type", TIPO[extname(p)] ?? "application/octet-stream"); s.end(readFileSync(join(DOCS, normalize(p)))); } catch { s.statusCode = 404; s.end(); }
}).listen(9000, "127.0.0.1");
let bien = 0, mal = 0;
const ver = (ok, que, mas = "") => { ok ? bien++ : mal++; if (!ok) console.log(`✗ ${cual} · ${que} ${mas}`); };
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const nav = await pw[cual].launch();
async function pagina({ ancho = 390, oscuro = false, quieto = false } = {}) {
  const p = await nav.newPage({ viewport: { width: ancho, height: 800 }, deviceScaleFactor: 2, reducedMotion: quieto ? "reduce" : "no-preference" });
  await p.goto("http://127.0.0.1:9000/");
  await p.evaluate((o) => { if (o) document.documentElement.dataset.tema = "oscuro"; document.body.style.background = o ? "#151515" : "#fff"; }, oscuro);
  p.oscuro = oscuro;
  return p;
}
async function abre(p, codigo) {
  await p.evaluate(async ([codigo, oscuro]) => {
    const { abrirCaja } = await import("/js/caja.js");
    window.caja?.cerrar(); window.R = { dibujos: 0, falla: null };
    const c = getComputedStyle(document.documentElement), variables = {};
    for (const v of ["texto", "suave", "linea", "acento", "acento-fondo", "sobre-acento", "sans", "letra-s", "letra-m", "letra-3xl", "espacio-1", "espacio-2", "espacio-3", "espacio-4", "espacio-5", "radio-s", "radio-m", "radio-l", "pildora"]) variables["--" + v] = c.getPropertyValue("--" + v).trim();
    window.caja = abrirCaja(document.getElementById("donde"), { nombre: "x", codigo, permisos: ["leer:nodos:nota"], servicios: { "leer:nodos:nota": () => new Promise((r) => setTimeout(r, 1600, ["viejo"])) }, estilo: { variables, oscuro }, alDibujar: () => R.dibujos++, alFallar: (t) => { R.falla = t; },
      archivos: { lista: [{ nombre: "cerros", tipo: "image/webp" }, { nombre: "gloock", tipo: "font/woff2" }], leer: async (n) => (await fetch(`/bloques/muestra/${n}.${n === "gloock" ? "woff2" : "webp"}`)).arrayBuffer() } });
  }, [codigo, p.oscuro]);
  await pausa(700);
  const falla = await p.evaluate(() => R.falla);
  if (falla) ver(false, "el bloque falló", falla);
  return p.frames().find((f) => f !== p.mainFrame());
}
const MUESTRA = readFileSync(DOCS + "bloques/muestra.js", "utf8");

// 1. La muestra: todo se ve, y tocar su botón cambia una sola parte.
let p = await pagina(), f = await abre(p, MUESTRA);
const hay = await f.evaluate(() => { const e = (s) => getComputedStyle(document.querySelector(s)), v = e(".vidrio"); return {
  sombra: v.boxShadow !== "none", vidrio: (v.backdropFilter ?? v.webkitBackdropFilter).includes("blur"), filtro: e(".reloj").filter.includes("drop-shadow"), animacion: e(".aguja").animationName === "girar", imagen: document.images[0].naturalWidth > 0,
  letra: document.fonts.check("20px gloock") && [...document.fonts].some((x) => x.family.includes("gloock") && x.status === "loaded"), mascara: (e(".foto").maskImage ?? e(".foto").webkitMaskImage).includes("gradient"), degradado: getComputedStyle(document.querySelector(".aguja path")).fill.includes("#luz"), tope: !document.querySelector("[sin-efectos]") }; });
for (const [k, v] of Object.entries(hay)) ver(v, "la muestra tiene " + k);
const nevando = async () => { const a = await p.locator("iframe").screenshot(); await pausa(250); return !a.equals(await p.locator("iframe").screenshot()); };
ver(await nevando(), "se mueve");
await f.evaluate(() => { window.antes = { aguja: document.querySelector(".aguja"), anima: document.querySelector(".aguja").getAnimations()[0], foto: document.images[0], src: document.images[0].src, lienzo: document.querySelector("canvas"), boton: document.querySelector("button"), t: document.querySelector(".aguja").getAnimations()[0].currentTime, cambios: 0 };
  new MutationObserver((xs) => { antes.cambios += xs.length; antes.que = [...antes.que ?? [], ...xs.map((x) => x.type + ":" + (x.attributeName ?? x.target.nodeName) + "@" + (x.target.className?.baseVal ?? x.target.className ?? x.target.data))]; }).observe(document.getElementById("bloque"), { subtree: true, childList: true, attributes: true, characterData: true }); });
const nota = await f.evaluate(() => document.querySelector(".nota").textContent);
await f.click("button"); await pausa(300);
let d = await f.evaluate(() => { const a = document.querySelector(".aguja").getAnimations()[0]; return { sigue: a === antes.anima && document.querySelector(".aguja") === antes.aguja && a.currentTime > antes.t, foto: document.images[0] === antes.foto && document.images[0].src === antes.src, lienzo: document.querySelector("canvas") === antes.lienzo, foco: document.querySelector("button") === antes.boton, cambios: antes.cambios, que: antes.que.filter((x) => !/(width|height)@/.test(x)), dato: document.querySelector(".dato").textContent }; });
ver(d.sigue, "la animación sigue donde iba"); ver(d.foto && d.lienzo && d.foco, "la foto, el lienzo y el botón son los mismos", JSON.stringify(d));
ver(d.dato.includes("Tarde") && (await f.evaluate(() => document.querySelector(".nota").textContent)) !== nota && d.que.length === 4, "cambia solo una parte", JSON.stringify(d));

// 2. La pausa y volver: el tiempo sigue desde donde quedó.
await p.evaluate(() => caja.ve(false)); await pausa(150);
const t1 = await f.evaluate(() => antes.anima.currentTime), quieta = !(await nevando()), t2 = await f.evaluate(() => antes.anima.currentTime);
ver(t1 === t2 && quieta, "fuera de la vista se detiene todo", `${t1} ${t2} ${quieta}`);
await p.evaluate(() => caja.ve(true)); await pausa(200);
ver(await f.evaluate((t) => antes.anima.currentTime > t, t2) && await nevando(), "al volver sigue");
await p.close();

// 3. Menos movimiento: nada se mueve, el lienzo se pinta una vez y lo que entra con animación queda visible.
p = await pagina({ quieto: true }); f = await abre(p, MUESTRA);
await pausa(800);
ver(!(await nevando()), "con menos movimiento queda quieto", JSON.stringify(await f.evaluate(() => [matchMedia("(prefers-reduced-motion: reduce)").matches, document.getAnimations().map((a) => a.animationName + a.currentTime + a.playState)])));
f = await abre(p, `centro.dibujar("<p>a</p>", "@keyframes e{from{opacity:0}to{opacity:1}} p{animation:e 3s 2s both !important;transition:all 3s !important}"); centro.dibujar(centro.menosMovimiento ? "<p>calma</p>" : "<p>no</p>", "@keyframes e{from{opacity:0}to{opacity:1}} p{animation:e 3s 2s both !important}");`);
ver(await f.evaluate(() => getComputedStyle(document.querySelector("p")).opacity === "1" && document.querySelector("p").textContent === "calma"), "lo que aparece con animación queda a la vista");
await p.close();

// 4. Cambiar solo lo distinto, en casos difíciles.
p = await pagina();
const pasos = async (css, ...dibujos) => { f = await abre(p, `const D = ${JSON.stringify(dibujos)}; let i = 0; const v = () => { const [h, c] = Array.isArray(D[i]) ? D[i] : [D[i], ${JSON.stringify(css)}]; centro.dibujar(h, c); }; centro.alTocar(() => { i++; v(); }); v();`); await f.evaluate(() => { window.els = [...document.querySelectorAll("#bloque *")]; for (const x of els) x.marca = x.textContent; }); };
const toca = async () => { await f.evaluate(() => (document.querySelector("[data-accion]")).click()); await pausa(250); return f.evaluate(() => [...document.querySelectorAll("#bloque *")].map((x) => `${x.localName}${x.className ? "." + x.className : ""}:${x.textContent}${x.marca === undefined ? "(nuevo)" : ""}`).join(" ")); };
await pasos("", "<button data-accion=x>x</button><i>1</i><i class=b>2</i><i>3</i>", "<button data-accion=x>x</button><i class=b>1</i><i>2</i><i>3</i>");
ver(await toca() === "button:x i.b:1 i:2 i:3", "cambiar de clase no cambia el elemento");
await pasos("", "<button data-accion=x data-valor=1>x</button><ul><li data-clave=a>a</li><li data-clave=b>b</li><li data-clave=c>c</li></ul>", "<button data-accion=x data-valor=2>y</button><ul><li data-clave=c>c</li><li data-clave=n>n</li><li data-clave=a>a</li></ul>");
ver(await toca() === "button:y ul:cna li:c li:n(nuevo) li:a", "una lista con claves se ordena sin rehacerse", await f.evaluate(() => document.getElementById("bloque").innerHTML));
await pasos("", "<button data-accion=x>x</button> <p>uno</p> dos <b>tres</b>", "<h3>arriba</h3><button data-accion=x>x</button> <p>uno</p> <b>tres!</b><svg viewBox='0 0 9 9'><linearGradient id=g><stop offset=1></stop></linearGradient><path fill='url(#g)' d='M0 0'/></svg>");
d = await toca();
ver(/^h3:arriba\(nuevo\) button:x p:uno b:tres!/.test(d) && await f.evaluate(() => document.getElementById("bloque").innerHTML.includes("linearGradient") && !document.getElementById("bloque").textContent.includes("dos")), "se agrega y se quita en medio", d);
const GIRA = "@keyframes g{to{rotate:1turn}} b{display:block;animation:g 9s infinite}";
await pasos("", ["<button data-accion=x>x</button><b>a</b>", GIRA], ["<button data-accion=x>x</button><b>a</b>", GIRA + " button{color:red}"]);
await f.evaluate(() => { window.a = document.querySelector("b").getAnimations()[0]; }); const t0 = await f.evaluate(() => a.currentTime); await toca();
ver(await f.evaluate((t) => document.querySelector("b").getAnimations()[0]?.currentTime > t && getComputedStyle(document.querySelector("button")).color === "rgb(255, 0, 0)", t0), "cambiar el CSS no reinicia la animación");
// El lienzo: mide según su espacio, se repinta al cambiar de ancho y puede usar imágenes y letras propias.
f = await abre(p, `centro.dibujar('<canvas data-lienzo="a" style="height:100px"></canvas><p></p>'); const foto = await centro.imagen("cerros"); await centro.letra("gloock"); let n = 0;
  centro.lienzo("a", (x, w, h) => { n++; x.drawImage(foto, 0, 0, w, h); x.font = "20px gloock"; x.fillStyle = centro.color("--acento"); x.fillText("Hola", 9, 30); centro.dibujar('<canvas data-lienzo="a" style="height:100px"></canvas><p>' + [Math.round(w), h, foto.width, x.canvas.width, n].join() + "</p>"); });`);
const dice = () => f.evaluate(() => document.querySelector("p").textContent);
ver(await dice() === "390,100,1400,780,1", "el lienzo mide lo suyo y dibuja con la imagen y la letra", await dice());
await p.setViewportSize({ width: 320, height: 800 }); await pausa(500);
ver((await dice()).startsWith("320,100,1400,640,"), "y se repinta al cambiar de ancho", await dice());
f = await abre(p, `let v = "a"; const d = () => centro.dibujar('<canvas data-lienzo="' + v + '"></canvas><button data-accion="x">x</button><p></p>'); const visto = []; for (const n of ["a", "b"]) centro.lienzo(n, () => { visto.push(n); });
  centro.alTocar(() => { if (v === "a") { v = "b"; d(); } else centro.dibujar("<button data-accion=x>x</button><p>" + visto.join("") + "</p>"); }); d();`);
await f.click("button"); await pausa(300); await f.click("button"); await pausa(300);
ver(await dice() === "ab", "un lienzo que cambia de nombre pasa a su pintor", await dice());
await p.close();

// Paso 321. Otro código en la misma caja: cambia solo lo distinto, y lo atrasado del hilo viejo no llega al nuevo.
p = await pagina(); f = await abre(p, `centro.alTocar((a) => centro.dibujar("<b>tocaste " + a + "</b>"));
  centro.lienzo("l", (x, w, h) => { x.fillStyle = "red"; x.fillRect(0, 0, w, h); });
  centro.dibujar('<h2 class="t">Uno</h2><div class="g">quieto</div><canvas data-lienzo="l" style="height:20px"></canvas><button data-accion="uno">tocar</button>', "@keyframes g{to{transform:rotate(360deg)}}.g{animation:g 60s linear infinite}"); centro.leer("nodos:nota");`);
await f.evaluate(() => { window.antes = document.querySelector(".g"); window.lienzo = document.querySelector("canvas"); });
await pausa(600);
await p.evaluate(() => caja.codigo({ codigo: `centro.lienzo("l", (x, w, h) => { x.fillStyle = "blue"; x.fillRect(0, 0, w, h); });
  const [r] = await centro.leer("nodos:nota");
  centro.dibujar('<h2 class="t">Dos ' + r + '</h2><div class="g">quieto</div><canvas data-lienzo="l" style="height:20px"></canvas><button data-accion="uno">tocar</button>', "@keyframes g{to{transform:rotate(360deg)}}.g{animation:g 60s linear infinite}");
  centro.alTocar((a) => { throw new Error("no debía llegar"); });`,
  permisos: ["leer:nodos:nota"], servicios: { "leer:nodos:nota": () => new Promise((r) => setTimeout(r, 700, ["nuevo"])) } }));
await pausa(1300);
let v = await f.evaluate(() => { const c = document.querySelector("canvas"), x = document.createElement("canvas").getContext("2d"); x.drawImage(c, 0, 0); return { titulo: document.querySelector("h2").textContent, mismo: document.querySelector(".g") === antes, lienzo: c === lienzo, color: [...x.getImageData(2, 2, 1, 1).data].join(), lleva: antes.getAnimations()[0]?.currentTime }; });
ver(v.titulo === "Dos nuevo", "corre el código nuevo, con sus permisos", JSON.stringify(v));
ver(v.mismo && v.lienzo && v.lleva > 1200, "lo que no cambió es el mismo elemento y su animación sigue", JSON.stringify(v));
ver(v.color === "0,0,255,255", "el lienzo lo pinta el hilo nuevo", v.color);
// Señalar: el toque no llega al bloque; la segunda vez, lo que lo rodea.
await p.evaluate(() => { window.P = []; });
await p.evaluate(async () => { const { abrirCaja } = await import("/js/caja.js"); caja.cerrar(); R.falla = null; window.caja = abrirCaja(document.getElementById("donde"), { nombre: "x", codigo: `centro.alTocar((a) => centro.dibujar("llegó " + a)); centro.dibujar('<section class="fila"><button data-accion="uno">tocar <b>aquí</b></button></section>');`, permisos: [], servicios: {}, estilo: { variables: { "--acento": "red" }, oscuro: false }, alFallar: (t) => { R.falla = t; }, alSenalar: (x) => P.push(x) }); });
await pausa(600); f = p.frames().find((x) => x !== p.mainFrame());
await p.evaluate(() => caja.senalar(true)); await pausa(100);
await f.locator("b").click(); await f.locator("b").click(); await pausa(200);
v = await p.evaluate(() => P);
ver(v.length === 2 && v[0].texto === "aquí" && v[0].camino === "section.fila > button > b" && v[1].texto === "tocar aquí" && !v[1].html.includes("senalado"), "señalar dice qué se tocó, y otra vez lo que lo rodea", JSON.stringify(v));
ver(await f.locator("button[senalado]").count() === 1 && !(await f.locator("body").innerText()).includes("llegó"), "queda marcado y el bloque no se entera");
await p.evaluate(() => caja.senalar(false)); await pausa(100); await f.locator("b").click(); await pausa(300);
ver((await f.locator("body").innerText()).includes("llegó uno"), "al dejar de señalar, el toque vuelve a ser del bloque");
await p.waitForTimeout(9000); ver(!(await p.evaluate(() => R.falla)), "el vigía no lo da por pegado");
await p.close();

// 5. Las fotos de la muestra y que nada se desborde.
for (const ancho of [320, 1000]) for (const oscuro of [false, true]) {
  p = await pagina({ ancho, oscuro }); f = await abre(p, MUESTRA); await pausa(900);
  ver(await f.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `la muestra cabe en ${ancho}`);
  if (FOTOS) await p.locator("iframe").screenshot({ path: `/fotos/muestra-${cual}-${ancho}-${oscuro ? "oscuro" : "claro"}.png` });
  await p.close();
}
console.log(`${mal ? "✗" : "✓"} ${cual}, lo visual: ${bien} bien, ${mal} mal.`);
await nav.close();
process.exit(mal ? 1 : 0);
