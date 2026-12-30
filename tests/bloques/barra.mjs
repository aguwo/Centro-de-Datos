// La barra y sus páginas, con mouse y dedo de verdad: ordenar, arrastrar desde la galería, cancelar, fallas y quién ve qué. Ver correr.sh.
import { vale, espera, ANA, BETO, CASA, rest, nav, entrar, resultado } from "./comun.mjs";

const p = await entrar(ANA, CASA); await p.setViewportSize({ width: 1440, height: 900 });
const [area] = await rest(ANA, "tipos?select=id&clave=eq.area&owner_id=is.null");
const nueva = async (titulo) => { const [n] = await rest(ANA, "nodos", { method: "POST", body: JSON.stringify({ tipo_id: area.id, titulo }) }); await rest(ANA, "disposiciones", { method: "POST", body: JSON.stringify({ apartado: "pagina:" + n.id, columnas: [] }) }); return n.id; };
await rest(ANA, "nodos", { method: "POST", body: JSON.stringify({ tipo_id: (await rest(ANA, "tipos?select=id&clave=eq.nota&owner_id=is.null"))[0].id, titulo: "Plan 2026-12-30: de prueba", contenido: "## Avance\n- [ ] Uno" }) });
await nueva("Lecturas"); await nueva("Viajes");
const lista = async (x) => { await x.reload(); await x.waitForSelector("#pagina .cuerpo-pagina", { timeout: 30_000 }); await x.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); }); await x.waitForTimeout(600); };
const nombres = (x) => x.locator("#dock .paginas-barra [data-lugar]").evaluateAll((bs) => bs.map((b) => b.ariaLabel));
const boton = (x, n) => x.locator("#dock .paginas-barra [data-lugar]", { hasText: n }).first();
const centro = async (l) => { const r = await l.boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
const carpetas = async () => (await rest(ANA, "nodos?select=id&archivado=is.false")).length;
const abrir = async (x) => { await x.locator("#dock").getByRole("button", { name: "Agregar página" }).click(); const d = x.locator("dialog.galeria-paginas"); await d.locator("[data-id=mi-plata]").waitFor(); await x.waitForTimeout(900); return d; };
const quieto = async (x) => { await espera(() => x.evaluate(() => !document.querySelector(".vuelo-pagina, .hueco, .arrastrando-pagina, .ida, .tomada, .aterriza")), "todo vuelve a su lugar"); };
const errores = (...xs) => { for (const x of xs) vale(!x.errores.length, "sin errores " + x.errores.join(" / ").slice(0, 300)); };

console.log("La barra");
await lista(p);
const deSiempre = await nombres(p); console.log("   ", deSiempre.join(" · "));
vale(deSiempre.slice(-3).join() === "Casa,Lecturas,Viajes", "sin ordenar nada: los apartados de siempre y después las páginas");
vale(await p.locator("#dock .arriba button").count() === 2 && await p.locator("#dock .ir-planes").count() === 1, "arriba, el chat y (dueña) los planes");
vale((await p.locator("#dock .pie button").evaluateAll((b) => b.map((x) => x.ariaLabel))).join() === "Archivos,Ajustes", "al pie, Archivos y Ajustes");
vale(await p.locator("#dock").evaluate((d) => d.offsetWidth) === 216, "mide lo del boceto");
vale(!(await rest(ANA, "disposiciones?select=apartado&apartado=eq.orden-paginas")).length, "mirar no escribe ningún orden");
await p.screenshot({ path: "/fotos/barra-pc-claro.png" });

// ---- Ordenar con el mouse ----
const arrastrar = async (x, de, a, mitad) => { const [x0, y0] = de; await x.mouse.move(x0, y0); await x.mouse.down(); await x.mouse.move(x0 + 3, y0 + 8, { steps: 3 }); await x.mouse.move(...a, { steps: 14 }); await x.waitForTimeout(260); await mitad?.(); };
const primero = async (x) => { const r = await x.locator("#dock .paginas-barra").boundingBox(); return [r.x + r.width / 2, r.y + 4]; };
await arrastrar(p, await centro(boton(p, "Viajes")), await primero(p), async () => {
  vale(await p.locator("#dock .paginas-barra > *").first().evaluate((b) => b.classList.contains("hueco")), "los demás se apartan y se abre el hueco arriba");
  const temblor = await p.evaluate(async () => { const l = document.querySelector(".paginas-barra"); let n = 0; const m = new MutationObserver((r) => { n += r.length; }); m.observe(l, { childList: true }); await new Promise((r) => setTimeout(r, 500)); return n; });
  vale(temblor === 0, "y con la mano quieta no tiembla"); await p.screenshot({ path: "/fotos/ordenar-pc.png" });
});
await p.mouse.up(); await quieto(p);
const conViajes = ["Viajes", ...deSiempre.filter((n) => n !== "Viajes")];
await espera(async () => (await nombres(p)).join() === conViajes.join(), "cae donde estaba el hueco, entre los apartados");
vale(await p.evaluate(() => location.hash) === "#pagina:" + CASA, "soltar no abre nada");
await p.waitForTimeout(500); await lista(p); vale((await nombres(p)).join() === conViajes.join(), "tras recargar, el mismo orden");
const [orden] = await rest(ANA, "disposiciones?select=columnas&apartado=eq.orden-paginas");
await arrastrar(p, await centro(boton(p, "Viajes")), [700, 500]); await p.keyboard.press("Escape"); await p.mouse.up(); await quieto(p);
await arrastrar(p, await centro(boton(p, "Viajes")), [700, 500]); await p.mouse.up(); await quieto(p);
vale((await nombres(p)).join() === conViajes.join() && JSON.stringify((await rest(ANA, "disposiciones?select=columnas&apartado=eq.orden-paginas"))[0]) === JSON.stringify(orden), "Esc y soltar lejos la devuelven, sin guardar nada");
vale(await p.evaluate(() => location.hash) === "#pagina:" + CASA, "tampoco abren nada");

// ---- Clic derecho y teclado ----
await boton(p, "Viajes").click({ button: "right" }); await p.getByText("Bajar en la barra", { exact: true }).click();
await espera(async () => (await nombres(p)).indexOf("Viajes") === 1, "clic derecho: baja un lugar");
await boton(p, "Viajes").focus(); await p.keyboard.press("Alt+ArrowUp");
await espera(async () => (await nombres(p)).indexOf("Viajes") === 0 && await p.evaluate(() => document.activeElement.ariaLabel) === "Viajes", "Alt + ↑: sube, y el teclado sigue en ella");
const uno = (await nombres(p))[1];
await boton(p, uno).click({ button: "right" }); await p.getByText("Esconder de la barra", { exact: true }).click();
await espera(async () => !(await nombres(p)).includes(uno), `un apartado de siempre (${uno}) se puede esconder`);
await p.getByRole("button", { name: "Deshacer" }).click(); await espera(async () => (await nombres(p))[1] === uno, "y con Deshacer vuelve a su lugar");

// ---- Desde la galería ----
let d = await abrir(p); await p.waitForTimeout(1500); await p.screenshot({ path: "/fotos/galeria-pc-claro.png" });
const ficha = (g) => g.locator("[data-id=mi-plata]"), hay = await carpetas(), chip = (x) => x.locator(".vuelo-pagina .chip").evaluate((c) => +c.style.opacity);
await arrastrar(p, await centro(ficha(d)), [1000, 600], async () => { vale(await chip(p) === 0, "lejos de la barra sigue siendo la tarjeta"); await p.screenshot({ path: "/fotos/vuelo-lejos.png" }); });
const [bx, by] = await centro(boton(p, "Lecturas"));
await p.mouse.move(bx, by, { steps: 12 }); await p.waitForTimeout(350);
vale(await chip(p) === 1 && await p.locator("#dock .hueco").count() === 1, "sobre la barra es el ícono, y el hueco lo espera"); await p.screenshot({ path: "/fotos/vuelo-barra.png" });
await p.mouse.move(1000, 600, { steps: 12 }); await p.waitForTimeout(400);
vale(await chip(p) === 0 && !(await p.locator("#dock .hueco").count()), "al alejarla vuelve a crecer y el hueco se cierra");
await p.mouse.up(); await quieto(p); vale(await d.isVisible() && await carpetas() === hay, "soltar lejos no crea nada y la galería sigue");
await arrastrar(p, await centro(ficha(d)), [bx, by]); await p.keyboard.press("Escape"); await quieto(p); await p.mouse.up(); await p.waitForTimeout(200);
vale(await d.isVisible() && await d.locator(".fichas-paginas").isVisible() && await carpetas() === hay, "Esc tampoco, ni cierra la galería ni abre la tarjeta");
// La red falla
await p.route("**/rpc/guardar_bloque", (r) => r.abort());
await arrastrar(p, await centro(ficha(d)), [bx, by]); await p.mouse.up();
await espera(async () => (await d.locator(".aviso-galeria").innerText({ timeout: 500 })).includes("No se pudo agregar «Mi plata»"), "si la red falla, vuelve a la galería y lo dice", 20_000);
await quieto(p); await p.screenshot({ path: "/fotos/falla-pc.png" });
vale(!(await nombres(p)).includes("Mi plata"), "sin dejarla en la barra");
await p.unroute("**/rpc/guardar_bloque");
vale(await carpetas() === hay, "ni una carpeta a medias");
// Y ahora sí, con el servidor lento: mientras una se crea, otra igual no parte
await p.route("**/rest/v1/nodos*", async (r) => { if (r.request().method() === "POST") await new Promise((z) => setTimeout(z, 1500)); await r.fallback(); });
const donde = (await nombres(p)).indexOf("Lecturas");
await arrastrar(p, await centro(ficha(d)), [bx, by - 12]); await p.mouse.up();
await p.waitForTimeout(500);
vale(await p.locator("#dock .creando").count() === 1 && !(await d.isVisible()), "al soltar cae al instante y late mientras se crea"); await p.screenshot({ path: "/fotos/late-pc.png" });
await p.evaluate(() => import("/js/galeria-paginas.js").then((m) => m.abrirGaleriaDePaginas())); vale(!(await p.locator("dialog.galeria-paginas:visible").count()), "mientras se crea no se puede empezar otra");
await espera(async () => (await p.locator("#dock .creando").count()) === 0 && (await nombres(p)).includes("Mi plata"), "y queda la página", 20_000);
await p.unroute("**/rest/v1/nodos*");
vale((await nombres(p)).filter((n) => n === "Mi plata").length === 1 && Math.abs((await nombres(p)).indexOf("Mi plata") - donde) <= 1, "una sola, donde la soltaste");
await espera(async () => (await p.locator("#pagina .cuerpo-pagina .programado").count()) === 4, "se abre completa");
const [plata] = await rest(ANA, "nodos?select=id&titulo=eq.Mi plata&archivado=is.false");
await p.waitForTimeout(600); const trasAgregar = await nombres(p); await lista(p); vale((await nombres(p)).join() === trasAgregar.join(), "y tras recargar sigue ahí");
// La que ya tienes: con un bloque quitado
const vista = async () => (await rest(ANA, "disposiciones?select=columnas&apartado=eq.carpeta:" + plata.id))[0].columnas;
await rest(ANA, "disposiciones?apartado=eq.carpeta:" + plata.id, { method: "PATCH", body: JSON.stringify({ columnas: (await vista()).slice(1) }) });
await lista(p); d = await abrir(p); const van = JSON.stringify(await vista()), son = await carpetas();
await arrastrar(p, await centro(ficha(d)), await primero(p)); await p.mouse.up(); await quieto(p);
await espera(async () => (await nombres(p))[0] === "Mi plata", "la que ya tienes solo cambia de lugar");
vale((await p.locator("#mensaje").innerText()).includes("Ya tienes «Mi plata»"), "y lo dice");
vale(await carpetas() === son && JSON.stringify(await vista()) === van && (await nombres(p)).filter((n) => n === "Mi plata").length === 1, "sin duplicarla ni reponer el bloque que le quitaste");

// ---- En blanco ----
d = await abrir(p); await d.getByRole("button", { name: "Página en blanco" }).click(); await p.screenshot({ path: "/fotos/blanco-pc.png" });
await d.getByLabel("Nombre").fill("Mi viaje"); await d.getByRole("radio", { name: "Estrella" }).check(); await d.getByRole("button", { name: "Crear página" }).click();
await espera(async () => (await nombres(p)).includes("Mi viaje"), "una página en blanco queda en la barra", 20_000);
await espera(async () => await p.locator("#pagina .crear-bloque textarea").first().isVisible(), "y se abre lista para pedir el primer bloque"); await p.waitForTimeout(500); await p.screenshot({ path: "/fotos/blanco-abierta.png" });

// ---- Movimiento reducido y web agrandada ----
await p.emulateMedia({ reducedMotion: "reduce" }); d = await abrir(p);
await arrastrar(p, await centro(d.locator("[data-id=suscripciones]")), [bx, by], async () => { vale(await p.locator("#dock .hueco").count() === 1 && await chip(p) === 1, "con «reducir movimiento» también se puede"); vale(await d.evaluate((x) => x.getBoundingClientRect().left >= 216), "y la galería deja ver la barra"); }); await p.keyboard.press("Escape"); await p.mouse.up(); await quieto(p);
await p.emulateMedia({ reducedMotion: "no-preference" }); await d.getByRole("button", { name: "Cerrar" }).click();
await p.evaluate(() => { document.documentElement.style.zoom = 1.25; }); await p.waitForTimeout(400);
const ult = (await nombres(p)).at(-1); await boton(p, ult).scrollIntoViewIfNeeded();
await arrastrar(p, await centro(boton(p, ult)), await primero(p), async () => {
  await p.waitForTimeout(900); const o = await p.locator(".vuelo-pagina .chip").boundingBox(), h = await p.locator("#dock .paginas-barra").boundingBox();
  vale(Math.abs(o.y + o.height / 2 - h.y - 4) < 8, "con la web al 125 % la copia sigue bajo la mano"); }); await p.mouse.up(); await quieto(p);
await espera(async () => (await nombres(p))[0] === ult, "y cae bien");
await p.evaluate(() => { document.documentElement.style.zoom = ""; document.documentElement.dataset.tema = "oscuro"; }); d = await abrir(p); await p.waitForTimeout(1200); await p.screenshot({ path: "/fotos/galeria-pc-oscuro.png" }); await d.getByRole("button", { name: "Cerrar" }).click(); await p.waitForTimeout(400); await p.screenshot({ path: "/fotos/barra-pc-oscuro.png" });
await p.evaluate(() => { document.documentElement.dataset.tema = "claro"; });
await p.locator("#dock .ir-planes").click(); await espera(() => p.locator("#martita.abierto.con-plan").isVisible(), "Planes abre el gestor"); await p.keyboard.press("Escape");

// ---------- El celular, con el dedo ----------
console.log("En el celular");
const c = await entrar(ANA, CASA, { celular: true }); await c.setViewportSize({ width: 360, height: 740 }); await lista(c);
const cdp = await c.context().newCDPSession(c), toque = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" || type === "touchCancel" ? [] : [{ x, y }] });
const deslizar = async (de, a, pasos = 10, ms = 16) => { for (let i = 1; i <= pasos; i++) { await toque("touchMove", de[0] + (a[0] - de[0]) * i / pasos, de[1] + (a[1] - de[1]) * i / pasos); await c.waitForTimeout(ms); } };
vale(await c.evaluate(() => { const r = document.getElementById("dock").getBoundingClientRect(); return Math.round(r.bottom) === innerHeight && r.width === innerWidth && document.documentElement.scrollWidth <= innerWidth; }), "la barra está siempre abajo, a todo el ancho");
const redondos = (x) => x.evaluate(() => { const v = document.getElementById("revisar"); v.hidden = false; v.classList.remove("oculto"); const bs = [...document.querySelectorAll("#cajones button, #revisar, #nuevo")]; const bien = bs.length > 3 && bs.every((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }); v.hidden = true; return bien; });
vale(await redondos(c), "de noche, «Revisar el día» no tapa el chat ni los planes");
vale(await c.evaluate(() => { const l = document.querySelector(".paginas-barra").getBoundingClientRect(), a = document.querySelector('.paginas-barra [aria-current="page"]').getBoundingClientRect(); return a.left >= l.left && a.right <= l.right; }), "al entrar, la página donde estás queda a la vista");
vale(await c.locator("#cajones button:visible").count() === 3, "chat, planes y calendario, en los botones redondos"); await c.screenshot({ path: "/fotos/barra-celular-claro.png" });
await c.locator("#cajones [data-cajon=martita]").click(); await c.waitForTimeout(700);
vale(await c.evaluate(() => { const t = document.querySelector("#martita textarea"), r = t.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === t; }), "la barra no tapa dónde escribirle al chat"); await c.screenshot({ path: "/fotos/chat-celular.png" });
await c.locator("#martita [data-cerrar]").first().click(); await c.waitForTimeout(500);
const cn = await nombres(c), l0 = await c.locator("#dock .paginas-barra").boundingBox();
// Deslizar la barra sin haber esperado no ordena
const [ax, ay] = await centro(boton(c, cn[2])); await toque("touchStart", ax, ay); await deslizar([ax, ay], [ax - 120, ay]); await toque("touchEnd"); await c.waitForTimeout(500);
vale((await nombres(c)).join() === cn.join() && await c.locator("#dock .paginas-barra").evaluate((x) => x.scrollLeft) > 30, "mover el dedo altiro desliza la barra");
await c.locator("#dock .paginas-barra").evaluate((x) => { x.scrollLeft = 0; });
const [mx, my] = await centro(boton(c, cn[2])); await toque("touchStart", mx, my); await c.waitForTimeout(300); await deslizar([mx, my], [l0.x + 6, my]); await c.waitForTimeout(300); await c.screenshot({ path: "/fotos/ordenar-celular.png" }); await toque("touchEnd"); await quieto(c);
await espera(async () => (await nombres(c))[0] === cn[2], "mantenerlo y moverlo, ordena"); vale(await c.locator("#dock .paginas-barra").evaluate((x) => x.scrollLeft) < 5, "y la barra no salta a otro lado");
await c.locator("#dock .paginas-barra").evaluate((x) => { x.scrollLeft = 0; }); const [nx, ny] = await centro(boton(c, cn[1])); await toque("touchStart", nx, ny); await c.waitForTimeout(700); await toque("touchEnd");
await espera(async () => (await c.locator(".menu-contextual").innerText()).includes("en la barra"), "mantenerlo sin moverlo abre su menú"); await c.keyboard.press("Escape"); await c.evaluate(() => document.querySelector(".menu-contextual")?.remove());
await rest(ANA, "nodos?id=eq." + plata.id, { method: "PATCH", body: JSON.stringify({ archivado: true }) }); await rest(ANA, "disposiciones?apartado=eq.pagina:" + plata.id, { method: "DELETE" }); await lista(c);
d = await abrir(c); await c.waitForTimeout(1200); await c.screenshot({ path: "/fotos/galeria-celular-claro.png" });
const sub = d.locator("[data-id=mi-semana]"), [fx, fy] = await centro(ficha(d));
await toque("touchStart", fx, fy); await deslizar([fx, fy], [fx, fy - 200]); await toque("touchEnd"); await c.waitForTimeout(700);
vale(await d.isVisible() && !(await c.locator(".vuelo-pagina").count()) && await d.locator(".elegir-pagina, .fichas-paginas").evaluateAll((xs) => xs.some((x) => x.scrollTop > 50)), "mover el dedo antes de 220 ms desliza la galería"); const nHay = await carpetas();
const [sx, sy] = await centro(sub); await toque("touchStart", sx, Math.min(sy, 600)); await c.waitForTimeout(300); const sy0 = Math.min(sy, 600);
await deslizar([sx, sy0], [sx + 5, sy0 - 60]); await c.waitForTimeout(500);
vale(await d.evaluate((x) => x.getBoundingClientRect().top >= innerHeight - 2), "mantenerlo y moverlo: la galería baja y se ve la barra"); await c.screenshot({ path: "/fotos/vuelo-celular.png" });
await toque("touchCancel"); await quieto(c); vale(await d.evaluate((x) => x.getBoundingClientRect().top < 5) && await carpetas() === nHay, "si se corta, vuelve y no crea nada");
const [qx, qy] = await centro(ficha(d)); const q0 = Math.max(150, qy);
await toque("touchStart", qx, q0); await c.waitForTimeout(300); await deslizar([qx, q0], [120, 705], 20); await c.waitForTimeout(400); await c.screenshot({ path: "/fotos/vuelo-celular-barra.png" });
vale(await c.locator("#dock .hueco").count() === 1, "sobre la barra se abre el hueco"); await toque("touchEnd");
await espera(async () => (await nombres(c)).filter((n) => n === "Mi plata").length === 1 && !(await c.locator("#dock .creando").count()), "soltarla ahí la agrega", 20_000);
await espera(async () => (await rest(ANA, "nodos?select=id&titulo=eq.Mi plata&archivado=is.false"))[0]?.id === plata.id && await carpetas() === nHay + 1, "la que habías quitado vuelve: es la misma carpeta");
vale((await vista()).length === JSON.parse(van).length, "como la dejaste, sin el bloque que le quitaste");
await c.evaluate(() => { document.documentElement.dataset.tema = "oscuro"; }); await c.waitForTimeout(600); await c.screenshot({ path: "/fotos/barra-celular-oscuro.png" }); d = await abrir(c); await c.waitForTimeout(1000); await c.screenshot({ path: "/fotos/galeria-celular-oscuro.png" });

await d.getByRole("button", { name: "Cerrar" }).click(); await c.evaluate(() => { document.documentElement.dataset.tema = "claro"; }); await c.locator("#pagina").getByRole("button", { name: "Editar página" }).click(); await c.waitForTimeout(700); await c.screenshot({ path: "/fotos/editar-celular.png" });
const mas = c.getByRole("button", { name: /Bloque$/ }).locator("visible=true").first(); if (await mas.count()) { await mas.click(); await c.waitForTimeout(700); await c.screenshot({ path: "/fotos/editar-celular-panel.png" }); }
const VIAJE = (await rest(BETO, "nodos?select=id&archivado=is.false&tipo_id=eq." + area.id))[0]?.id;
if (VIAJE) { const b = await entrar(BETO, VIAJE); await b.waitForTimeout(1500); vale(!(await b.locator(".ir-planes").count()), "otra cuenta no ve los planes"); await b.setViewportSize({ width: 360, height: 740 }); await b.waitForTimeout(600); vale(await redondos(b), "y en su celular los redondos tampoco se tapan"); errores(b); await b.screenshot({ path: "/fotos/beto-pc.png" }); } else console.log("   Beto sin carpeta suya");
errores(p, c);
const [bien, mal] = resultado(); console.log(`\n${bien} bien, ${mal} mal`); await nav.close(); process.exit(mal ? 1 : 0);
