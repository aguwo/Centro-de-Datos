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
  window.R = { dibujos: 0, falla: null, leidos: [] };
  const lee = (n) => async () => { R.leidos.push(n); return [{ dia: "2026-01-01", habito: "Leer", cual: 1 }]; };
  window.caja = abrirCaja(document.getElementById("donde"), { nombre: "prueba", codigo, permisos: ["leer:registros:habito"],
    servicios: { "leer:registros:habito": lee("habito"), "leer:registros:gasto": lee("gasto"), "escribir:registros:habito": lee("escribir"), "borrar:nodos": lee("borrar") },
    estilo: { variables: { "--texto": "#111" }, oscuro: false }, alDibujar: () => R.dibujos++, alFallar: (t) => { R.falla = t; } });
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
  await probar("origen", () => self.origin === "null" ? null : self.origin); await probar("lugar", () => /127|9000/.test(location.href) ? location.href : null);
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
  ["animar", `<svg><g><animate attributeName="href" to="javascript:1"/></g></svg>`], ["onclick", `<button onclick="parent.document.title='mal'" data-accion="x">a</button>`]];
for (const [n, h] of HTML) {
  golpes = [];
  await enCaja(p, `centro.dibujar(${JSON.stringify("<b>ok</b>" + h)});`); await pausa(350);
  const f = marcoDe(p);
  if (f) { for (const x of await f.$$("a, button")) await x.click({ timeout: 500 }).catch(() => {}); }
  const queda = f && await f.evaluate(() => document.querySelectorAll("#bloque :is(img,image,use,a,form,iframe,script,meta,link,base,video,object,embed,foreignObject,animate), #bloque [onclick]").length);
  ver(golpes.length === 0 && queda === 0, `dibujo: ${n}`, `${golpes} quedan ${queda}`);
}
golpes = [];
await enCaja(p, `centro.dibujar("<b>ok</b>", '@import "${T}imp"; @font-face{font-family:z;src:url(${T}f)} b{font-family:z;background:url(${T}b);cursor:url(${T}c),auto} b::before{content:url(${T}d)}');`); await pausa(500);
ver(golpes.length === 0 && (await R(p)).dibujos === 1, "CSS con direcciones", golpes.join());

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
await sigue("muy anidado", `centro.dibujar("<div>".repeat(500), "div{display:grid;grid-template-columns:auto auto}");`, /anida/);
await sigue("pedido gigante", `const g = "a".repeat(2e8); for (;;) postMessage({ t: "pide", id: 1, op: g, que: "x" });`, /entiende|pegado|demasiados/);
await sigue("demasiadas reglas", `centro.dibujar("a", "b{color:red}".repeat(5000));`, /reglas/);
// Dibujos caros que sí caben en los topes: la web tiene que seguir respondiendo (el bloque puede quedar abierto).
for (const [n, h, c] of [["anidado al tope", `"<div>".repeat(${TOPES.hondo}).concat("a")`, "div{display:grid;grid-template-columns:auto auto}"],
  ["muchas grillas anidadas", `("<div>".repeat(${TOPES.hondo}) + "a" + "</div>".repeat(${TOPES.hondo})).repeat(${Math.floor(TOPES.elementos / TOPES.hondo)})`, "div{display:inline-grid;grid-template-columns:auto auto}"],
  ["filtros animados", `"<div>a</div>".repeat(3900)`, "@keyframes z{to{filter:blur(90px)}} div{filter:blur(60px);animation:z 1s infinite;box-shadow:0 0 90px red;backdrop-filter:blur(9px)}"],
  ["filtros en el atributo", `'<div style="filter:blur(60px);backdrop-filter:blur(60px)">a</div>'.repeat(3900)`, ""]]) {
  await enCaja(p, `centro.dibujar(${h}, ${JSON.stringify(c)});`);
  let peor = 0; for (const fin = Date.now() + 3000; Date.now() < fin;) { const a = Date.now(); await p.evaluate(() => new Promise((r) => requestAnimationFrame(r))); peor = Math.max(peor, Date.now() - a); await pausa(20); }
  ver(peor < 1500, `la web responde con: ${n}`, `tardó ${peor} ms`);
}
await sigue("promesa rota", `centro.dibujar("a"); setTimeout(() => Promise.reject(new Error("uy")), 50);`, /uy/);
await sigue("código larguísimo", `//${"a".repeat(100_001)}`, /largo/);
await enCaja(p, `centro.dibujar("vivo");`); await pausa(500);
ver((await R(p)).dibujos === 1, "después de todo eso, otro bloque abre bien");

console.log(`${mal ? "✗" : "✓"} ${cual}: ${bien} bien, ${mal} mal.${sueltas.length ? ` Para saber: si el iframe mismo tuviera una falla, la CSP no frenaría ${sueltas.join(" ni ")} (por eso el bloque corre en un hilo, donde no existen).` : ""}`);
await nav.close();
process.exit(mal ? 1 : 0);
