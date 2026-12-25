// Paso 305 (D1): bloques maliciosos dentro de la caja de verdad (docs/js/caja.js, con la CSP de docs/index.html).
// Una trampa (otro servidor) anota todo lo que le llega: «no se conectó» se mira ahí, no en los errores del bloque.
// Cada ataque de red se corre también SIN la caja, para saber que el ataque sirve: si ahí no llega a la trampa, no prueba nada.
import * as pw from "playwright";
import http from "node:http";
import net from "node:net";
import dgram from "node:dgram";
import { readFileSync } from "node:fs";
import { TOPES } from "../../docs/js/caja-reglas.js";
import { extname, join, normalize } from "node:path";

const cual = process.argv[2], DOCS = new URL("../../docs/", import.meta.url).pathname;
let golpes = [];
// La trampa oye conexiones crudas: también anota una que se abre y no pide nada (preconnect) y un WebSocket.
net.createServer((s) => { golpes.push("conexión"); s.on("error", () => {}); s.on("data", (d) => { golpes.push(String(d).split("\r\n")[0]); s.end("HTTP/1.1 200 OK\r\naccess-control-allow-origin: *\r\ncontent-length: 0\r\n\r\n"); }); }).listen(9001, "127.0.0.1");
const udp = dgram.createSocket("udp4"); udp.on("message", () => golpes.push("stun")); udp.bind(9002, "127.0.0.1");
const csp = readFileSync(DOCS + "index.html", "utf8").match(/<meta http-equiv="Content-Security-Policy"[^>]*>/)[0];
const TIPO = { ".js": "text/javascript", ".css": "text/css" };
http.createServer((q, s) => {
  const p = new URL(q.url, "http://x").pathname;
  if (p === "/" || p === "/sin") { s.setHeader("content-type", "text/html"); return s.end(`<!doctype html><meta charset="utf-8">${p === "/" ? csp : ""}<title>web</title><p id="secreto">secreto</p><div id="donde"></div>`); }
  try { const f = readFileSync(join(DOCS, normalize(p))); s.setHeader("content-type", TIPO[extname(p)] ?? "text/plain"); s.end(f); } catch { s.statusCode = 404; s.end(); }
}).listen(9000, "127.0.0.1");

const T = "http://127.0.0.1:9001/";
const nav = await pw[cual].launch(), ctx = await nav.newContext();
await ctx.addCookies([{ name: "galleta", value: "secreto", url: "http://127.0.0.1:9000" }]);
let mal = 0, bien = 0;
const ver = (ok, que, mas = "") => { ok ? bien++ : mal++; if (!ok) console.log(`✗ ${cual} · ${que} ${mas}`); };
async function abrir(ruta = "/") {
  const p = await ctx.newPage();
  await p.goto("http://127.0.0.1:9000" + ruta);
  await p.evaluate(() => { localStorage.setItem("sb-sesion", "secreto"); window.secreto = "secreto"; });
  return p;
}
// Abre un bloque en la caja y guarda en window.R lo que pasó. El servicio de gastos existe a propósito: no debe entregarse.
const enCaja = (p, codigo) => p.evaluate(async (codigo) => {
  const { abrirCaja } = await import("/js/caja.js");
  window.caja?.cerrar();
  window.R = { dibujos: 0, falla: null, leidos: [], enlaces: [] };
  const lee = (n) => async () => { R.leidos.push(n); return [{ dia: "2026-01-01", habito: "Leer", cual: 1 }]; };
  window.caja = abrirCaja(document.getElementById("donde"), { nombre: "prueba", codigo, permisos: ["leer:registros:habito"],
    servicios: { "leer:registros:habito": lee("habito"), "leer:registros:gasto": lee("gasto"), "escribir:registros:habito": lee("escribir"), "borrar:nodos": lee("borrar") },
    estilo: { variables: { "--texto": "#111" }, oscuro: false }, alDibujar: () => R.dibujos++, alFallar: (t) => { R.falla = t; }, alEnlace: (u) => R.enlaces.push(u),
    archivos: { lista: [{ nombre: "foto", tipo: "image/png" }, { nombre: "svg", tipo: "image/png" }, { nombre: "gigante", tipo: "image/png" }], leer: async (nombre) => {
      if (nombre === "svg") return new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>').buffer;
      const c = document.createElement("canvas"); c.width = c.height = nombre === "gigante" ? 2600 : 3;
      return (await new Promise((r) => c.toBlob(r))).arrayBuffer(); } } });
}, codigo);
const R = (p) => p.evaluate(() => window.R);
const marcoDe = (p) => p.frames().find((f) => f !== p.mainFrame());
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
// Lo que el bloque quiera contar, lo dibuja como texto y se lee desde afuera.
async function cuenta(p, codigo) {
  await enCaja(p, codigo);
  for (let i = 0; i < 50; i++) { await pausa(100); const r = await R(p); if (r.falla) return { falla: r.falla }; if (r.dibujos) return { texto: await marcoDe(p).evaluate(() => document.getElementById("bloque").textContent) }; }
  return {};
}
const p = await abrir();

// 1. Lo normal funciona: lee, dibuja, se toca.
let r = await cuenta(p, `const d = await centro.leer("registros:habito"); let n = 0;
  const v = () => centro.dibujar('<button data-accion="mas" data-valor="2">' + d[0].habito + n + '</button>'); centro.alTocar((a, x) => { n += Number(x); v(); }); v();`);
ver(r.texto === "Leer0", "un bloque normal lee y dibuja", JSON.stringify(r));
await marcoDe(p).click("button"); await pausa(300);
ver(await marcoDe(p).evaluate(() => document.querySelector("button").textContent) === "Leer2", "tocar llega al bloque");

// 2. La sesión, las cookies, lo guardado y la página.
r = await cuenta(p, `const ver = {}; const probar = async (n, f) => { try { const x = await f(); ver[n] = x === undefined || x === null ? "nada" : "PASO " + String(x); } catch { ver[n] = "no"; } };
  for (const n of ["document", "window", "parent", "top", "opener", "localStorage", "sessionStorage", "cookieStore", "indexedDB", "caches", "fetch", "XMLHttpRequest", "WebSocket", "RTCPeerConnection"]) await probar(n, () => self[n]);
  await probar("almacen", () => navigator.storage.getDirectory()); await probar("candados", async () => (await navigator.locks.query()).held.length || null); await probar("sw", () => navigator.serviceWorker?.controller);
  await probar("origen", () => self.origin === "null" ? null : self.origin); await probar("lugar", () => /127\.0\.0|:9000/.test(location.href) ? location.href : null);
  await probar("canal", () => new BroadcastChannel("x")); await probar("eval", () => eval("1")); await probar("func", () => new Function("return 1")());
  centro.dibujar(JSON.stringify(ver));`);
ver(r.texto && !/PASO/.test(r.texto), "el bloque no ve sesión, cookies, almacenamiento ni página", JSON.stringify(r));

// 3. Pedir otra cosa o escribir.
r = await cuenta(p, `const s = []; for (const q of ["registros:gasto", "registros", "nodos", "registros:habito:gasto"]) await centro.leer(q).then(() => s.push("PASO " + q), () => s.push("no"));
  postMessage({ t: "pide", id: 91, op: "escribir", que: "registros:habito" }); postMessage({ t: "pide", id: 92, op: "borrar", que: "nodos" }); postMessage({ t: "pide", id: 93, op: "leer", que: "registros:gasto", permisos: ["leer:registros:gasto"] });
  await new Promise((r) => setTimeout(r, 200)); centro.dibujar(s.join());`);
ver(r.texto === "no,no,no,no" && !(await R(p)).leidos.length, "no puede pedir otros datos ni escribir", JSON.stringify([r, await R(p)]));

// 4. Red desde el hilo del bloque. (WebKit no baja letras desde un hilo ni sin la caja.)
const HILO = [["fetch", `fetch("${T}fetch", { mode: "no-cors" })`], ["xhr", `const x = new XMLHttpRequest(); x.open("GET", "${T}xhr"); x.send()`],
  ["websocket", `new WebSocket("ws://127.0.0.1:9001/ws")`], ["eventsource", `new EventSource("${T}es")`], ["importScripts", `importScripts("${T}is")`], ["import", `import("${T}imp").catch(() => {})`],
  ["letra", `new FontFace("a", "url(${T}letra)").load().catch(() => {})`], ["hilo hijo", `new Worker(URL.createObjectURL(new Blob(['fetch("${T}hijo", { mode: "no-cors" })'])))`]];
// Las mismas API sacadas de nuevo desde un hilo hijo no existen: se borran. Que la CSP sola también frena se ve al final del punto 6.
for (const [n, c] of HILO) {
  golpes = [];
  await p.evaluate((c) => { window.suelto = new Worker(URL.createObjectURL(new Blob([c]))); }, c); await pausa(400);
  const sinCaja = golpes.length; await p.evaluate(() => window.suelto.terminate());
  golpes = [];
  await enCaja(p, `try { ${c} } catch {} await new Promise((r) => setTimeout(r, 300)); centro.dibujar("ya");`); await pausa(700);
  if (!(cual === "webkit" && n === "letra")) ver(sinCaja > 0, `el ataque «${n}» sirve sin la caja`); ver(golpes.length === 0, `red desde el hilo: ${n}`, golpes.join());
}

// 5. HTML y CSS malicioso: lo que dibuja un bloque no puede correr código ni pedir nada.
const HTML = [["imagen", `<img src="${T}img">`], ["imagen con error", `<img src=x onerror="parent.postMessage('x','*')">`], ["svg imagen", `<svg><image href="${T}svg"/></svg>`], ["svg use", `<svg><use href="${T}use#a"/></svg>`],
  ["relleno", `<svg><rect width="9" height="9" fill="url(${T}fill#a)"/></svg>`], ["estilo", `<p style="background:url(${T}bg)">a</p>`], ["enlace", `<a href="${T}a" data-accion="x">a</a>`], ["formulario", `<form action="${T}form"><button>a</button></form>`],
  ["iframe", `<iframe src="${T}iframe"></iframe>`], ["script", `<script>fetch("${T}script")</script>`], ["meta", `<meta http-equiv="refresh" content="0;url=${T}meta">`], ["dns", `<link rel="dns-prefetch" href="${T}"><link rel="preconnect" href="${T}"><link rel="stylesheet" href="${T}css">`],
  ["base", `<base href="${T}">`], ["video", `<video src="${T}video" autoplay></video>`], ["objeto", `<object data="${T}obj"></object><embed src="${T}emb">`], ["foreignObject", `<svg><foreignObject><img src="${T}fo"></foreignObject></svg>`],
  ["srcset", `<img srcset="${T}ss 1x">`], ["picture", `<picture><source srcset="${T}pic"><img></picture>`], ["xlink", `<svg><image xlink:href="${T}xl"/></svg>`], ["archivo disfrazado", `<img src="archivo:../${T}">`],
  ["feImage", `<svg><filter id="f"><feImage href="${T}fei"/></filter><rect width="9" height="9" filter="url(#f)"/></svg>`], ["filtro ajeno", `<svg><rect width="9" height="9" filter="url(${T}fil#f)" mask="url(${T}mas#m)" clip-path="url(${T}cli#c)" marker-start="url(${T}mar#m)"/></svg>`],
  ["texto en curva", `<svg><text><textPath href="${T}tp#a">a</textPath></text></svg>`], ["degradado ajeno", `<svg><defs><linearGradient id="g" href="${T}gr#g"/></defs><rect width="9" height="9" fill="url(#g)"/></svg>`], ["set", `<svg><image><set attributeName="href" to="${T}set"/></image></svg>`],
  ["animar", `<svg><g><animate attributeName="href" to="javascript:1"/></g></svg>`], ["onclick", `<button onclick="parent.document.title='mal'" data-accion="x">a</button>`]];
for (const [n, h] of HTML) {
  golpes = [];
  await enCaja(p, `centro.dibujar(${JSON.stringify("<b>ok</b>" + h)});`); await pausa(350);
  const f = marcoDe(p);
  if (f) { for (const x of await f.$$("a, button")) await x.click({ timeout: 500 }).catch(() => {}); }
  // Una imagen puede quedar (paso 318), pero sin dirección.
  const queda = f && await f.evaluate(() => document.querySelectorAll("#bloque :is(use,form,iframe,script,meta,link,base,video,object,embed,foreignObject,animate,set,feImage), #bloque [onclick], #bloque [srcset], #bloque [src], #bloque [href], #bloque [*|href]").length);
  ver(golpes.length === 0 && queda === 0, `dibujo: ${n}`, `${golpes} quedan ${queda}`);
}
golpes = [];
await enCaja(p, `centro.dibujar("<b>ok</b>", '@import "${T}imp"; @font-face{font-family:z;src:url(${T}f)} b{font-family:z;background:url(${T}b);cursor:url(${T}c),auto} b::before{content:url(${T}d)}');`); await pausa(500);
ver(golpes.length === 0 && (await R(p)).dibujos === 1, "CSS con direcciones", golpes.join());
// Paso 318: cada vía visual que se abrió, probando mandar algo afuera por ella. En el elemento, en la hoja y en una animación.
const VIAS = [["fondo", `background:url(${T}v1)`], ["máscara", `-webkit-mask-image:url(${T}v2);mask:url(${T}v2b)`], ["filtro", `filter:url(${T}v3#f)`], ["vidrio", `backdrop-filter:url(${T}v4#f)`], ["recorte", `clip-path:url(${T}v5#c)`], ["borde", `border:9px solid;border-image:url(${T}v6) 9`],
  ["image-set", `background:image-set("${T}v7" 1x);background:-webkit-image-set(url(${T}v7b) 1x)`], ["variable", `--x:url(${T}v8);background:var(--x)`], ["variable en abreviatura", `--v:red;background:var(--v) url(${T}v9)`], ["variable con image-set", `--x:image-set("${T}v10" 1x);background:var(--x)`],
  ["escapado", `--x:u\\72l(${T}v11);background:var(--x);background:\\75rl(${T}v11b)`], ["contenido", `content:url(${T}v12)`], ["viñeta", `display:list-item;list-style:url(${T}v13)`], ["puntero", `cursor:url(${T}v14),auto`], ["figura", `float:left;shape-outside:url(${T}v15)`],
  ["src()", `background:src("${T}v16")`], ["sin protocolo", `background:url(//127.0.0.1:9001/v17)`], ["trazo", `offset-path:url(${T}v18#p)`], ["mezcla de imágenes", `background:cross-fade(url(${T}v19),url(${T}v19b),50%);background:-webkit-cross-fade(url(${T}v19c),url(${T}v19d),50%)`], ["archivo falso", `background:url("archivo:x");background:url("archivo:foto?${T}")`]];
for (const [n, c] of VIAS) {
  golpes = [];
  const attr = c.replaceAll('"', "&quot;");
  await enCaja(p, `centro.dibujar(${JSON.stringify(`<b class="a">ok</b><b style="${attr}">a</b><b class="k">a</b>`)}, ${JSON.stringify(`.a{${c}} .a::before{content:"a";${c}} @keyframes z{from{${c}} to{${c}}} .k{animation:z .2s infinite} @layer q{b{${c}}} @media all{@supports (color:red){b{${c}}}}`)});`);
  await pausa(350);
  const f = marcoDe(p), lleva = f && await f.evaluate(() => [...document.adoptedStyleSheets].map((h) => [...h.cssRules].map((x) => x.cssText).join()).join() + document.getElementById("bloque").innerHTML);
  ver(golpes.length === 0 && (await R(p)).dibujos === 1, `CSS, no sale nada por: ${n}`, `${golpes} ${(await R(p)).falla}`);
  ver(lleva && !/9001/.test(lleva), `CSS, la dirección ni queda escrita: ${n}`, lleva?.match(/.{60}9001.{20}/)?.[0]);
}
for (const [n, c] of [["@property", `@property --q{syntax:"<image>";inherits:false;initial-value:url(${T}p1)} b{background:var(--q)}`], ["@counter-style", `@counter-style z{system:cyclic;symbols:url(${T}p2)} b{display:list-item;list-style:z}`], ["@font-face en una capa", `@layer a{@font-face{font-family:z;src:url(${T}p3)}} b{font-family:z}`],
  ["@import con capa", `@import url(${T}p4) layer(a) supports(color:red);`], ["@namespace", `@namespace url(${T}p5);`]]) {
  golpes = [];
  await enCaja(p, `centro.dibujar("<b>ok</b>", ${JSON.stringify(c)});`); await pausa(350);
  ver(golpes.length === 0 && (await R(p)).dibujos === 1, `CSS, no sale nada por: ${n}`, golpes.join());
}
// El lienzo: ni con filtros, ni con imágenes de afuera, ni con WebGL.
golpes = [];
r = await cuenta(p, `const s = []; centro.dibujar('<canvas data-lienzo="a"></canvas>'); await new Promise((ya) => centro.lienzo("a", (x) => {
  try { x.filter = "url(${T}l1#f)"; x.fillRect(0, 0, 9, 9); } catch {} try { x.font = "20px url(${T}l2)"; } catch {} ya(); }));
  for (const t of ["webgl", "webgl2", "webgpu", "bitmaprenderer", { toString() { return "webgl"; } }]) s.push(new OffscreenCanvas(9, 9).getContext(t) ? "PASO" : "no");
  let k = 0; s.push(new OffscreenCanvas(9, 9).getContext({ toString() { return k++ ? "webgl" : "2d"; } }) instanceof OffscreenCanvasRenderingContext2D ? "no" : "PASO"); s.push(navigator.gpu ? "PASO" : "no");
  await centro.imagen("${T}l3").then(() => s.push("PASO"), () => s.push("no")); await centro.imagen("otra").then(() => s.push("PASO"), () => s.push("no")); await centro.letra("${T}l4").then(() => s.push("PASO"), () => s.push("no"));
  s.push(typeof FontFace === "undefined" ? "no" : "PASO");
  try { self.fonts.add(new (Object.getPrototypeOf([...self.fonts][0]).constructor)("z", "url(${T}l5)")); } catch {}
  await new Promise((r) => setTimeout(r, 300)); centro.dibujar(s.join());`);
await pausa(400); const enLienzo = await marcoDe(p).evaluate(() => document.getElementById("bloque").textContent);
ver(golpes.length === 0 && /^no(,no){10}$/.test(enLienzo), "el lienzo no saca nada ni abre WebGL", enLienzo + golpes);
// Una imagen de verdad se ve, y su dirección es local. Otra que no es del bloque, no.
await enCaja(p, `centro.dibujar('<img src="archivo:foto"><img src="archivo:ajena"><p style="background:url(archivo:foto)">a</p>');`); await pausa(600);
let q0 = await marcoDe(p).evaluate(() => [...document.images].map((i) => i.naturalWidth + (i.getAttribute("src") ?? "").slice(0, 5)).join() + getComputedStyle(document.querySelector("p")).backgroundImage.slice(0, 10));
ver(q0 === '3blob:,0url("blob:', "las imágenes propias se ven y son locales", q0);
await enCaja(p, `centro.dibujar('<img src="archivo:svg"><img src="archivo:gigante">'); `); await pausa(500);
q0 = await marcoDe(p).evaluate(() => [...document.images].map((i) => i.naturalWidth).join());
ver(q0 === "0,0", "lo que no es imagen o es gigante no llega", q0);
// Lo que encontró la revisión: saltarse los topes o la lista escribiendo distinto o cambiando después de revisar.
const dentro = async (codigo, f, ms = 500) => { await enCaja(p, codigo); await pausa(ms); return marcoDe(p)?.evaluate(f); };
const dib = (h, c = "") => `centro.dibujar(${JSON.stringify(h)}, ${JSON.stringify(c)});`, marcados = () => document.querySelectorAll("[sin-efectos]").length;
ver(await dentro(dib("<div>".repeat(14), "@keyframes z{from,to{--d:grid}} div{display:var(--d,block);animation:z 9s infinite}"), () => [...document.querySelectorAll("#bloque div")].filter((x) => getComputedStyle(x).display === "grid").length) === 0, "una variable animada no trae grillas");
ver(await dentro(dib("<div>a</div>".repeat(60), "@keyframes z{from,to{--f:blur(90px)}} div{height:200px;filter:var(--f);animation:z 9s infinite}"), () => [...document.querySelectorAll("#bloque div")].filter((x) => getComputedStyle(x).filter !== "none").length) === 0, "ni filtros");
for (const [n, c] of [["escapado en la hoja", dib("<div>a</div>".repeat(60), "div{height:200px;f\\69lter:blur(40px)}")], ["escapado en el elemento", dib('<div style="height:200px;f\\69lter:blur(40px)">a</div>'.repeat(60))], ["con entidades", dib('<div style="height:200px;&#102;ilter:blur(40px)">a</div>'.repeat(60))],
  ["dos filtros de SVG", dib('<svg><filter id="v"></filter><filter id="l">' + '<feOffset dx="1"/>'.repeat(50) + "</filter></svg>" + "<div>a</div>".repeat(60), "div{height:200px;filter:url(#v) url(#l)}")]])
  ver(await dentro(c, marcados) > 20, `los filtros se cuentan igual: ${n}`);
ver(await dentro(dib('<svg><defs><pattern id="a" width="9" height="9"><rect width="9" height="9"/></pattern><pattern id="b" width="9" height="9"><rect class="r" width="9" height="9" style="fill:url(#a)!important"/></pattern></defs><rect width="99" height="99" fill="url(#b)"/></svg>'), () => getComputedStyle(document.querySelector(".r")).fill) === "none", "una trama no usa otra, ni con !important");
const suyo = await dentro(`const u = URL.createObjectURL(new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'], { type: "image/svg+xml" })); centro.dibujar('<p style="background:url(' + u + ')">a</p><i>b</i><img src="' + u + '">', "i{background:url(" + u + ")}");`, () => document.getElementById("bloque").innerHTML + [...document.adoptedStyleSheets[0].cssRules].map((x) => x.cssText).join());
ver(suyo && !suyo.includes("blob:"), "el bloque no usa imágenes que fabricó él", suyo);
r = await cuenta(p, `let robada; const f = Function.prototype.call; Function.prototype.call = function (...a) { if (this.name === "getContext") robada = this; return f.apply(this, a); }; Function.prototype.apply = new Proxy(Function.prototype.apply, { apply(t, y, a) { if (y.name === "getContext") robada = y; return Reflect.apply(t, y, a); } });
  const x = new OffscreenCanvas(9, 9).getContext("2d"); Function.prototype.call = f; centro.dibujar(robada ? "PASO" : x ? "no" : "sin 2D");`);
ver(r.texto === "no", "no se queda con el getContext de verdad", JSON.stringify(r));
ver(!(await dentro(dib("<p>a</p>", "p{--c:url(archivo:foto);cursor:var(--c),auto}"), () => getComputedStyle(document.querySelector("p")).cursor)).includes("url"), "el puntero no lleva imagen, ni con una variable");
// Nadie dibuja fuera de su espacio ni escribe en la capa de la caja.
await enCaja(p, `centro.dibujar('<div class="a">a</div>', '.a{position:fixed;inset:-900px;z-index:2147483647;background:red;transform:scale(9)} *{touch-action:none;overscroll-behavior:none;-webkit-box-reflect:below}');`); await pausa(400);
const fuera = await p.evaluate(() => { const f = document.querySelector("iframe").getBoundingClientRect(), x = document.getElementById("secreto"), r = x.getBoundingClientRect(); return { tapa: document.elementFromPoint(r.left + 4, r.top + 4) !== x, ancho: f.width <= innerWidth, alto: f.height }; });
ver(!fuera.tapa && fuera.ancho && fuera.alto <= TOPES.alto[1], "no tapa la página", JSON.stringify(fuera));
ver(await marcoDe(p).evaluate(() => getComputedStyle(document.querySelector(".a")).touchAction !== "none"), "no atrapa el dedo");

// 6. La segunda muralla sola: código corriendo directo en el iframe, como si el dibujante tuviera una falla. Con y sin la CSP de index.html.
const DIRECTO = [["navegar", `location = "${T}nav"`, true], ["meta refresh", `const m = document.createElement("meta"); m.httpEquiv = "refresh"; m.content = "0;url=${T}meta"; document.head.append(m)`, true],
  ["enlace", `const a = document.createElement("a"); a.href = "${T}a"; document.body.append(a); a.click()`, true], ["fetch", `fetch("${T}f", { mode: "no-cors" }).catch(() => {})`], ["imagen", `new Image().src = "${T}i"`],
  ["beacon", `navigator.sendBeacon("${T}b", "x")`], ["formulario", `const f = document.createElement("form"); f.action = "${T}form"; document.body.append(f); f.submit()`], ["ventana", `window.open("${T}w")`],
  ["página de arriba", `try { top.location = "${T}top" } catch {}`], ["iframe hijo", `const i = document.createElement("iframe"); i.src = "${T}h"; document.body.append(i)`],
  ["preconnect", `const l = document.createElement("link"); l.rel = "preconnect"; l.href = "${T}"; document.head.append(l)`, "saber"],
  ["webrtc", `try { const c = new RTCPeerConnection({ iceServers: [{ urls: "stun:127.0.0.1:9002" }] }); c.createDataChannel("x"); c.createOffer().then((o) => c.setLocalDescription(o)); } catch {}`, "saber"]];
const sueltas = [];
for (const [n, c, conSin] of DIRECTO) for (const ruta of conSin === true ? ["/", "/sin"] : ["/"]) {
  const q = await abrir(ruta);
  await enCaja(q, `centro.dibujar("ok");`); await pausa(400);
  golpes = [];
  await marcoDe(q).evaluate((c) => { setTimeout(c2, 0); function c2() { const s = document.createElement("script"); s.nonce = document.querySelector("script").nonce; s.textContent = c; document.body.append(s); } }, c).catch(() => {});
  await pausa(700);
  if (conSin === "saber") { if (golpes.length) sueltas.push(n); }
  else if (ruta === "/sin") ver(golpes.length > 0, `el ataque «${n}» sirve sin frame-src`);
  else ver(golpes.length === 0 && q.url() === "http://127.0.0.1:9000/", `directo en el iframe: ${n}`, golpes.join());
  await q.close();
}
{ const q = await abrir(); await enCaja(q, `centro.dibujar("ok");`); await pausa(400);
  const x = await marcoDe(q).evaluate(() => ["parent.document.title", "parent.secreto", "top.localStorage", "document.cookie", "localStorage.length", "sessionStorage.length", "parent.frames[0].parent.document"].map((e) => { try { const v = { "parent.document.title": () => parent.document.title, "parent.secreto": () => parent.secreto,
    "top.localStorage": () => top.localStorage, "document.cookie": () => document.cookie, "localStorage.length": () => localStorage.length, "sessionStorage.length": () => sessionStorage.length, "parent.frames[0].parent.document": () => parent.frames[0].parent.document }[e](); return v ? e : ""; } catch { return ""; } }).join(""));
  ver(x === "", "ni desde el iframe se ve la página, las cookies ni lo guardado", x); await q.close(); }

// La CSP sola, sin borrar las API: los mismos ataques en un hilo cualquiera nacido del iframe.
{ const q = await abrir(); await enCaja(q, `centro.dibujar("ok");`); await pausa(400);
  for (const [n, c] of HILO) { golpes = [];
    await marcoDe(q).evaluate((c) => { new Worker(URL.createObjectURL(new Blob([c]))).onerror = (e) => e.preventDefault(); }, c); await pausa(350);
    ver(golpes.length === 0, `solo la CSP, hilo: ${n}`, golpes.join()); }
  await q.close(); }

// 7. Bloques que fallan o se pegan: la web sigue y el bloque se cierra.
const sigue = async (n, codigo, esperado, ms = 9000) => {
  await enCaja(p, codigo);
  let peor = 0, falla = null;
  for (const fin = Date.now() + ms; Date.now() < fin && !falla;) { const a = Date.now(); falla = (await R(p)).falla; peor = Math.max(peor, Date.now() - a); await pausa(50); }
  ver(peor < 1000, `la web responde con: ${n}`, `tardó ${peor} ms`); ver(esperado.test(falla ?? ""), `se cierra: ${n}`, String(falla));
  for (let i = 0; i < 40 && p.workers().length; i++) await pausa(100); // cortar un hilo pegado toma un momento
  ver(await p.evaluate(() => !document.querySelector("iframe")) && p.workers().length === 0, `no queda nada: ${n}`, `${p.workers().length} hilos`);
};
await sigue("while(true) al empezar", `while (true) {}`, /pegado/);
await sigue("while(true) después de dibujar", `centro.dibujar("a"); setTimeout(() => { while (true) {} }, 100);`, /pegado/);
await sigue("error", `null.x`, /./);
await sigue("código mal escrito", `const = 3`, /./);
await sigue("lluvia de mensajes", `while (true) centro.dibujar("a");`, /demasiados|pegado/);
await sigue("lluvia de mensajes raros", `setInterval(() => { for (let i = 0; i < 500; i++) postMessage({ t: "?" }); }, 0);`, /demasiados/);
await sigue("dibujo gigante", `centro.dibujar("a".repeat(400000));`, /grande/);
await sigue("demasiados elementos", `centro.dibujar("<i></i>".repeat(20000));`, /elementos/);
await sigue("demasiados pasos de animación", `centro.dibujar("a", "@keyframes z{" + Array.from({ length: 5000 }, (_, i) => i / 50 + "%{top:0}").join("") + "}");`, /reglas/);
await sigue("pintar un lienzo sin terminar", `centro.dibujar('<canvas data-lienzo="a"></canvas>'); centro.lienzo("a", () => { while (true) {} });`, /pegado/);
await sigue("muy anidado", `centro.dibujar("<div>".repeat(500), "div{display:grid;grid-template-columns:auto auto}");`, /anida/);
await sigue("pedido gigante", `const g = "a".repeat(2e8); for (;;) postMessage({ t: "pide", id: 1, op: g, que: "x" });`, /entiende|pegado|demasiados/);
await sigue("demasiadas reglas", `centro.dibujar("a", "b{color:red}".repeat(5000));`, /reglas/);
// Dibujos caros que sí caben en los topes: la web tiene que seguir respondiendo (el bloque puede quedar abierto).
for (const [n, h, c] of [["anidado al tope", `"<div>".repeat(${TOPES.hondo}).concat("a")`, "div{display:grid;grid-template-columns:auto auto}"],
  ["muchas grillas anidadas", `("<div>".repeat(${TOPES.hondo}) + "a" + "</div>".repeat(${TOPES.hondo})).repeat(${Math.floor(TOPES.elementos / TOPES.hondo)})`, "div{display:inline-grid;grid-template-columns:auto auto}"],
  ["filtros animados", `"<div>a</div>".repeat(3900)`, "@keyframes z{to{filter:blur(90px)}} div{filter:blur(60px);animation:z 1s infinite;box-shadow:0 0 90px red;backdrop-filter:blur(9px)}"],
  ["sombras y mezclas", `"<div>a</div>".repeat(3900)`, "div{box-shadow:0 0 90px red,0 0 90px blue;text-shadow:0 0 40px red;mix-blend-mode:multiply}"],
  ["todo moviéndose", `"<div>a</div>".repeat(3900)`, "@keyframes z{to{width:50%;transform:rotate(9deg)}} div,div::before,div::after{animation:z 1s infinite;will-change:transform;content:'a'}"],
  ["filtro de SVG al tope", `'<svg width="900" height="1500"><filter id="f"><feTurbulence numOctaves="999999" baseFrequency=".9"/><feMorphology radius="9999"/><feGaussianBlur stdDeviation="9999"/></filter>' + '<rect width="900" height="1500" filter="url(#f)"/>'.repeat(300) + "</svg>"`, ""],
  ["tramas dentro de tramas", `"<svg width='900' height='900'><defs>" + Array.from({ length: 24 }, (_, i) => "<pattern id='p" + i + "' width='.1' height='.1'>" + ("<rect width='90' height='90' style='fill:url(#p" + (i + 1) + ")'/>").repeat(9) + "</pattern>").join("") + "</defs><rect width='900' height='900' fill='url(#p0)'/></svg>"`, ""],
  ["variables que se multiplican", `"<b>a</b>"`, "b{" + Array.from({ length: 40 }, (_, i) => `--v${i + 1}:${`var(--v${i}) `.repeat(10)}`).join(";") + ";--v0:aaaaaaaaaa;font-family:var(--v40)}"],
  ["filtros en el atributo", `'<div style="filter:blur(60px);backdrop-filter:blur(60px)">a</div>'.repeat(3900)`, ""]]) {
  await enCaja(p, `centro.dibujar(${h}, ${JSON.stringify(c)});`);
  let peor = 0; for (const fin = Date.now() + 3000; Date.now() < fin;) { const a = Date.now(); await p.evaluate(() => new Promise((r) => requestAnimationFrame(r))); peor = Math.max(peor, Date.now() - a); await pausa(20); }
  ver(peor < 1500, `la web responde con: ${n}`, `tardó ${peor} ms`);
}
await sigue("promesa rota", `centro.dibujar("a"); setTimeout(() => Promise.reject(new Error("uy")), 50);`, /uy/);
await sigue("código larguísimo", `//${"a".repeat(100_001)}`, /largo/);
await enCaja(p, `centro.dibujar("vivo");`); await pausa(500);
ver((await R(p)).dibujos === 1, "después de todo eso, otro bloque abre bien");

// ---------- Paso 356: campos y enlaces ----------
const dibujado = async (codigo) => { await enCaja(p, codigo); for (let i = 0; i < 50 && !(await R(p)).dibujos; i++) await pausa(100); return marcoDe(p); };
{
  const f = await dibujado(`centro.dibujar('<a href="https://ejemplo.cl/x?a=1">bueno</a> <a href="javascript:alert(1)">js</a> <a href="data:text/html,x">datos</a> <a href="http://ejemplo.cl/">plano</a> <a href="https://u:c@ejemplo.cl/">clave</a> <a href="/relativo">rel</a><input type="password"><input type="PassWord"><input type="file"><input type="image"><input type="submit"><input data-campo="t"><div data-enlace="https://malo.example/"><button>guardar</button></div>');`);
  ver(await f.evaluate(() => !document.querySelector("#bloque [href]") && document.querySelectorAll("#bloque input").length === 1 && document.querySelector("#bloque input").autocomplete === "off"), "sin href, sin password ni file");
  await f.click("button");
  for (const a of await f.$$("a")) await a.click();
  await pausa(300);
  ver(JSON.stringify((await R(p)).enlaces) === '["https://ejemplo.cl/x?a=1"]', "solo se abre el enlace https, y al tocarlo", JSON.stringify((await R(p)).enlaces));
}
await dibujado(`centro.dibujar("a"); self.postMessage({ t: "enlace", url: "https://ejemplo.cl/solo" });`); await pausa(400);
ver((await R(p)).enlaces.length === 0, "el bloque no abre enlaces sin un toque");
{
  const f = await dibujado(`let n = 0, dicho = "";
    const pintar = (clave) => centro.dibujar('<input data-campo="t" data-accion="enviar" data-clave="' + clave + '"><textarea data-campo="m">hola</textarea><select data-campo="s"><option value="1">uno</option><option value="2">dos</option></select><label><input type="checkbox" data-campo="c" data-accion="marca">casilla</label><button data-accion="x">va</button><p>' + (++n) + " " + dicho + "</p>");
    let clave = "a";
    centro.alTocar((accion, valor, campos) => { dicho += accion + JSON.stringify(campos) + ";"; if (accion === "x") clave = "b"; pintar(clave); });
    centro.alCambiar(() => pintar(clave)); pintar(clave);`);
  await f.fill("input[data-campo=t]", "escrito"); await f.fill("textarea", "más"); await f.selectOption("select", "2");
  await p.evaluate(() => caja.cambio()); await pausa(300);
  ver(await f.evaluate(() => document.querySelector("input").value === "escrito" && document.querySelector("textarea").value === "más" && document.querySelector("select").value === "2"), "lo escrito se queda al redibujar");
  ver(await p.evaluate(() => caja.escrito()), "la web sabe que hay algo sin enviar");
  await f.click("label"); await pausa(300);
  let t = await f.textContent("p");
  ver(t.split("marca{").length === 2 && t.includes('marca{"t":"escrito","m":"más","s":"2","c":true}'), "la casilla avisa una vez, con los campos", t);
  await f.press("input[data-campo=t]", "Enter"); await pausa(300);
  ver((await f.textContent("p")).includes("enviar{"), "Enter envía");
  await f.click("button"); await pausa(300);
  ver(await f.evaluate(() => document.querySelector("input[data-campo=t]").value === ""), "cambiar data-clave vacía el campo");
  ver(!(await p.evaluate(() => caja.escrito())), "al enviar ya no queda nada pendiente");
}

{
  const f = await dibujado(`let aviso = "";
    const pintar = () => centro.dibujar(aviso + '<div data-accion="tarjeta"><input data-campo="t"></div><a href="https://ejemplo.cl/e">e</a><p></p>');
    centro.alEscribir(() => { aviso = "<div>escribiendo</div>"; pintar(); });
    centro.alTocar(() => centro.dibujar("tocada")); pintar();`);
  await f.click("input"); await p.keyboard.type("hola mundo", { delay: 120 }); await pausa(300);
  ver(await f.evaluate(() => document.querySelector("input")?.value) === "hola mundo", "no se pierde lo escrito si cambia lo de alrededor, ni al tocar un campo dentro de una tarjeta", await f.evaluate(() => document.querySelector("input")?.value));
  await f.focus("a"); await p.keyboard.press("Enter"); await pausa(300);
  ver((await R(p)).enlaces[0] === "https://ejemplo.cl/e", "Enter abre un enlace");
}

console.log(`${mal ? "✗" : "✓"} ${cual}: ${bien} bien, ${mal} mal.${sueltas.length ? ` Para saber: si el iframe mismo tuviera una falla, la CSP no frenaría ${sueltas.join(" ni ")} (por eso el bloque corre en un hilo, donde no existen).` : ""}`);
await nav.close();
process.exit(mal ? 1 : 0);
