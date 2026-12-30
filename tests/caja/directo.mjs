// Un bloque directo (docs/js/directo.js): corre en la misma página y no la molesta. Que se vea igual que en la caja, que sus
// estilos, teclas y relojes no salgan, y que el que congela la pestaña no se abra solo de nuevo. Lo corre correr.sh en Chromium.
import { chromium } from "playwright";
import http from "node:http";

import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
const DOCS = new URL("../../docs/", import.meta.url).pathname, FOTOS = existsSync("/fotos"), TIPO = { ".js": "text/javascript", ".css": "text/css" };
http.createServer((q, s) => {
  const p = new URL(q.url, "http://x").pathname;
  if (p === "/") { s.setHeader("content-type", "text/html"); return s.end('<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/estilos.css"><body style="margin:0;overflow:auto;display:block"><p id="web" class="t" style="font-family:gloock,monospace">web</p><div id="a"></div><div id="b"></div>'); }
  try { s.setHeader("content-type", TIPO[extname(p)] ?? "application/octet-stream"); s.end(readFileSync(join(DOCS, normalize(p)))); } catch { s.statusCode = 404; s.end(); }
}).listen(9000, "127.0.0.1");
let bien = 0, mal = 0;
const ver = (ok, que, mas = "") => { ok ? bien++ : mal++; if (!ok) console.log(`✗ directo · ${que} ${typeof mas === "string" ? mas : JSON.stringify(mas)}`); };
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const nav = await chromium.launch();
async function pagina(ctx, o = {}) {
  const p = await ctx.newPage(); p.sueltos = []; p.on("pageerror", (e) => p.sueltos.push(e.message));
  if (o.ancho) await p.setViewportSize({ width: o.ancho, height: 800 });
  await p.goto("http://127.0.0.1:9000/");
  if (o.oscuro) await p.evaluate(() => { document.documentElement.dataset.tema = "oscuro"; document.body.style.background = "#151515"; });
  return p;
}
// como: "directo" o "caja". Deja R[donde] = { falla, dibujos, caja, avisos }.
const abre = (p, codigo, { donde = "a", como = "directo", servicios = "{}", permisos = [], espera = 500 } = {}) => p.evaluate(async ([codigo, donde, como, servicios, permisos, espera]) => {
  const { abrirCaja } = await import("/js/caja.js"), { abrirDirecto } = await import("/js/directo.js");
  window.R ??= {}; R[donde]?.caja?.cerrar(); const r = R[donde] = { falla: null, dibujos: 0 };
  const c = getComputedStyle(document.documentElement), variables = {};
  for (const v of "texto suave linea acento acento-fondo sobre-acento sans interletra-texto letra-s letra-m letra-3xl espacio-1 espacio-2 espacio-3 espacio-4 espacio-5 radio-s radio-m radio-l pildora".split(" ")) variables["--" + v] = c.getPropertyValue("--" + v).trim();
  r.caja = (como === "caja" ? abrirCaja : abrirDirecto)(document.getElementById(donde), { nombre: "x", codigo, permisos, servicios: eval(`(${servicios})`), estilo: { variables, oscuro: document.documentElement.dataset.tema === "oscuro" }, alDibujar: () => r.dibujos++, alFallar: (t) => { r.falla = t; },
    archivos: { lista: [{ nombre: "cerros", tipo: "image/webp" }, { nombre: "gloock", tipo: "font/woff2" }], leer: async (n) => (await fetch(`/bloques/muestra/${n}.${n === "gloock" ? "woff2" : "webp"}`)).arrayBuffer() } });
  await new Promise((ok) => setTimeout(ok, espera));
  return r.falla;
}, [codigo, donde, como, servicios, permisos, espera]);
const B = (p, s, donde = "a") => p.locator(`#${donde} .caja-bloque ${s}`);

// 1. Los estilos no salen ni entran, y lo que miraba la ventana de la caja mira el bloque.
let ctx = await nav.newContext({ viewport: { width: 1000, height: 800 } }), p = await pagina(ctx);
const antes = await p.evaluate(() => { const c = getComputedStyle(document.getElementById("web")); return [c.color, c.fontSize, c.position, document.getElementById("web").offsetWidth]; });
await p.evaluate(() => { document.getElementById("a").style.width = "300px"; const s = document.createElement("style"); s.textContent = "p{letter-spacing:9px;text-transform:uppercase} .t{color:rgb(1,2,3)}"; document.head.append(s); });
ver(!(await abre(p, `centro.dibujar('<p class="t">hola</p><div class="fijo">f</div><div class="v">v</div><i style="width:10vw;display:block">i</i>', \`
  :root{--mia:rgb(9,8,7)} html{--otra:rgb(7,8,9)} body{font-weight:700} *{color:rgb(200,0,0)} p{font-size:50px;font-family:gloock} .t{color:var(--mia);background:var(--otra)}
  .fijo{position:fixed;inset:0;z-index:99999} .v{width:50vw} :host{position:fixed;inset:0} @media (max-width:400px){.v{color:rgb(1,1,1)}} @media (min-width:900px){.v{color:rgb(2,2,2)}} @media screen and (max-width:400px) and (min-color:1){.v{height:33px}}
  @property --giro{syntax:"<angle>";inherits:false;initial-value:5deg}\`)`)), "abre");
const e = await p.evaluate(() => { const s = document.querySelector("#a .caja-bloque").shadowRoot, g = (x) => getComputedStyle(s.querySelector(x)), h = s.host.getBoundingClientRect(), f = s.querySelector(".fijo").getBoundingClientRect();
  return { t: g("p").color, fondo: g("p").backgroundColor, grueso: g("p").fontWeight, heredado: g("p").textTransform + g("p").letterSpacing, v: g(".v").color, vAncho: g(".v").width, vAlto: g(".v").height, i: g("i").width, giro: g("p").getPropertyValue("--giro"), fijo: f.width <= h.width && f.top >= h.top && f.bottom <= h.bottom, letra: g("p").fontFamily,
    web: (() => { const c = getComputedStyle(document.getElementById("web")); return [c.fontSize, c.position, c.fontWeight]; })(), letraWeb: [...document.fonts].filter((x) => x.status === "loaded").map((x) => x.family) }; });
ver(e.t === "rgb(9, 8, 7)" && e.fondo === "rgb(7, 8, 9)" && e.grueso === "700", ":root, html y body del bloque valen adentro", e);
ver(e.heredado === "nonenormal" || !/uppercase|9px/.test(e.heredado), "lo de la web no entra", e.heredado);
ver(e.v === "rgb(1, 1, 1)" && e.vAlto === "33px", "@media por ancho mira el bloque", e); ver(e.vAncho === "150px" && e.i === "30px", "vw es del bloque", [e.vAncho, e.i]);
ver(e.fijo, "position:fixed no sale del bloque"); ver(e.giro === "5deg", "@property vale", e.giro);
ver(e.web[0] === antes[1] && e.web[1] === antes[2] && e.web[2] !== "700", "la web queda igual", e.web);
ver(/bloque\d+-gloock/.test(e.letra) && !e.letraWeb.some((x) => x.replace(/"/g, "") === "gloock"), "su letra no pisa las de la web", [e.letra, e.letraWeb]);

// 2. Teclas y toques: escribir no dispara atajos; el menú sale en la cosa.
await p.evaluate(() => { window.T = []; for (const t of ["keydown", "input", "click", "pointerdown", "contextmenu"]) addEventListener(t, (x) => T.push(t + (t === "contextmenu" ? ":" + (x.target.dataset?.nodo ?? "") : ""))); });
await abre(p, `centro.alTocar((a, v, c) => centro.dibujar('<input data-campo="x"><button data-accion="ya">ya</button><p data-cosa="c1">' + c.x + '</p>')); centro.dibujar('<input data-campo="x"><button data-accion="ya">ya</button><p data-cosa="c1">cosa</p>');`);
await B(p, "input").click(); await p.keyboard.type("n/k"); await p.keyboard.press("Control+k"); await B(p, "button").click(); await pausa(200);
ver((await B(p, "p").innerText()) === "n/k", "el campo llega al bloque"); ver((await p.evaluate(() => T.join())) === "", "nada de eso llega a la web", await p.evaluate(() => T.join()));
await B(p, "p").click({ button: "right" }); await pausa(150); ver((await p.evaluate(() => T.filter((x) => x.startsWith("context")).length)) === 1, "el clic derecho llega una vez", await p.evaluate(() => T.join()));

// 3. Los datos llegan copiados, y sin tope de pedidos.
await p.evaluate(() => { window.DATOS = [{ props: { x: [1] } }]; });
await abre(p, `const r = await centro.leer("nodos:nota"); r[0].props.x.push(2); let n = 0; await Promise.all(Array.from({ length: 60 }, () => centro.leer("nodos:nota").then(() => n++))); centro.dibujar("<p>" + n + "</p>")`, { permisos: ["leer:nodos:nota"], servicios: `{ "leer:nodos:nota": async () => DATOS }` });
ver((await B(p, "p").innerText()) === "60" && await p.evaluate(() => DATOS[0].props.x.length === 1), "60 lecturas a la vez, y no cambia lo de la web");

// 4. Al cerrarlo no queda nada andando.
await p.evaluate(() => { window.N = 0; });
const ANDA = `const suma = () => centro.crear("nota", {}).catch(() => {}); setInterval(suma, 20); const r = () => { suma(); requestAnimationFrame(r); }; r(); const s = () => setTimeout(() => { suma(); s(); }, 20); s(); (async () => { for (;;) { await centro.leer("nodos:nota"); await suma(); } })(); centro.letra("gloock"); centro.dibujar("<p style='font-family:gloock'>x</p>");`;
await abre(p, ANDA, { permisos: ["crear:nodos:nota", "leer:nodos:nota"], servicios: `{ "crear:nodos:nota": async () => { N++; return true; }, "leer:nodos:nota": async () => { N++; return []; } }` });
const queda = await p.evaluate(async () => { const en = N; R.a.caja.cerrar(); await new Promise((r) => setTimeout(r, 60)); const al = N; await new Promise((r) => setTimeout(r, 500)); return { en, al, despues: N, letras: [...document.fonts].filter((f) => /gloock/.test(f.family)).length, marcas: Object.keys(localStorage).filter((k) => k.startsWith("bloque-corriendo")).length, puestos: document.querySelectorAll("#a .caja-bloque").length }; });
ver(queda.en > 5 && queda.al === queda.despues, "al cerrarlo se detienen sus relojes y pedidos", queda); ver(!queda.letras && !queda.marcas && !queda.puestos, "y no deja letras, marcas ni elementos", queda);

// 5. Las fallas son del bloque: se cierra él y la web no se entera.
await abre(p, `centro.dibujar("<p>bien</p>")`, { donde: "b" });
for (const [que, codigo] of [["al partir", "nada.x"], ["en un reloj", `centro.dibujar("a"); setTimeout(() => { throw new Error("en reloj") }, 50)`], ["en una promesa suelta", `centro.dibujar("a"); (async () => { await 0; throw new Error("suelta") })()`], ["en un pedido sin atender", `centro.dibujar("a"); centro.leer("nodos:x")`], ["que no se entiende", "let ("]])
  ver(!!(await abre(p, codigo)) && !(await p.evaluate(() => R.b.falla)), "falla " + que);
ver(!p.sueltos.length, "ninguna llega como error de la web", p.sueltos);
ver(!(await abre(p, `const window = 1, self = 2, fetch = 3; let name = 4; centro.dibujar("<p>" + (window + self + fetch + name) + "</p>")`)) && (await B(p, "p").innerText()) === "10", "puede usar esos nombres para lo suyo");
ver(!(await abre(p, `centro.dibujar("<p>" + [typeof window, typeof document, typeof fetch, typeof localStorage].join() + "</p>")`)) && (await B(p, "p").innerText()) === "undefined,undefined,undefined,undefined", "y no hay lo que en la caja tampoco");
await p.close();

// 6. La muestra se ve igual que en la caja.
const MUESTRA = readFileSync(DOCS + "bloques/muestra.js", "utf8"), quieto = await nav.newContext({ reducedMotion: "reduce" });
for (const ancho of [360, 1000]) for (const oscuro of [false, true]) {
  p = await pagina(quieto, { ancho, oscuro }); const fotos = {};
  for (const como of ["caja", "directo"]) { ver(!(await abre(p, MUESTRA, { como, espera: 1200 })), "la muestra abre " + como); fotos[como] = await p.locator("#a .caja-bloque").screenshot(FOTOS ? { path: `/fotos/${como}-${ancho}-${oscuro ? "oscuro" : "claro"}.png` } : {}); }
  const dif = await p.evaluate(async ([a, b]) => { const px = async (x) => { const m = await createImageBitmap(await (await fetch("data:image/png;base64," + x)).blob()), c = new OffscreenCanvas(m.width, m.height).getContext("2d"); c.drawImage(m, 0, 0); return [m.width, m.height, c.getImageData(0, 0, m.width, m.height).data]; }; const [w, h, x] = await px(a), [w2, h2, y] = await px(b); if (w !== w2 || h !== h2) return `${w}x${h} ${w2}x${h2}`; let n = 0; for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 60) n++; return n / (w * h); }, [fotos.caja.toString("base64"), fotos.directo.toString("base64")]);
  ver(typeof dif === "number" && dif < 0.01, `la muestra se ve igual, ${ancho} ${oscuro ? "oscuro" : "claro"}`, String(dif)); await p.close();
}
await quieto.close();

// 6b. La letra dentro de «font» con var(), y recargar con uno animado no lo deja como pegado.
p = await pagina(ctx); await abre(p, `centro.dibujar("<p>x</p>", ":root{--g:400} p{font:var(--g) 20px/1 gloock}")`);
ver(/bloque\d+-gloock/.test(await B(p, "p").evaluate((x) => getComputedStyle(x).fontFamily)), "la letra propia vale dentro de font con var()");
let quedan = 0;
for (let i = 0; i < 12; i++) { await abre(p, `centro.dibujar('<canvas data-lienzo="l"></canvas>'); centro.lienzo("l", () => { const t = performance.now(); while (performance.now() - t < 12); }, { animar: true });`, { espera: 150 }); await p.reload(); quedan += await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("bloque-corriendo")).length); }
ver(!quedan, "recargar con uno animado no deja marca", String(quedan)); await p.close();

// 7. El que congela: se mata su proceso (es lo que hace Chrome con «Salir de la página») y en otra pestaña no se abre solo.
const PEGADO = `centro.dibujar("<p>a</p>"); await centro.leer("nodos:nota"); await centro.imagen("cerros"); for (;;) {}`, SANO = `centro.dibujar("<p>sano</p>");`;
p = await pagina(ctx); await abre(p, SANO, { donde: "b" });
abre(p, PEGADO, { permisos: ["leer:nodos:nota"], servicios: `{ "leer:nodos:nota": async () => [] }` }).catch(() => {}); await pausa(1500);
const cdp = await nav.newBrowserCDPSession(), { processInfo } = await cdp.send("SystemInfo.getProcessInfo");
const pegados = processInfo.filter((x) => x.type === "renderer").map((x) => x.id); for (const id of pegados) { try { process.kill(id, "SIGKILL"); } catch { /* ya no estaba */ } }
await pausa(500); const otra = await pagina(ctx);
const pregunta = (c) => otra.evaluate(async (c) => (await import("/js/directo.js")).seQuedoPegado(c), c);
ver(await pregunta(PEGADO) === true, "en una pestaña nueva se acuerda del que se pegó"); ver(await pregunta(SANO) === false, "y no culpa al de al lado"); ver(await pregunta(PEGADO + " ") === false, "ni a uno corregido");
await otra.evaluate(async (c) => (await import("/js/directo.js")).olvidarPegado(c), PEGADO); ver(await pregunta(PEGADO) === false, "si la persona insiste, se abre");
// Uno que se mueve sin parar en otra pestaña no parece pegado.
const vive = `centro.dibujar('<canvas data-lienzo="l"></canvas>'); centro.lienzo("l", (x) => { x.fillRect(0, 0, 9, 9); }, { animar: true });`;
await abre(otra, vive); const tercera = await pagina(ctx); let falsos = 0;
for (let i = 0; i < 6; i++) if (await tercera.evaluate(async (c) => (await import("/js/directo.js")).seQuedoPegado(c), vive)) falsos++;
ver(!falsos, "uno animado en otra pestaña no parece pegado", String(falsos));
console.log(`${mal ? "✗" : "✓"} directo: ${bien} bien, ${mal} mal.`);
await nav.close(); process.exit(mal ? 1 : 0);
