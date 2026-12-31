// El selector de pestañas y subpáginas como bloque programado: igual al de siempre, con subpáginas que se portan como las
// pestañas, el dedo, las flechas, muchas tarjetas, y un cambio pedido a la IA. Datos inventados. Ver correr.sh.
import { vale, espera, ANA, CASA, rest, nav, entrar, resultado } from "./comun.mjs";

const p = await entrar(ANA, CASA), hash = (x = p) => x.evaluate(() => location.hash), foto = (x, n) => x.screenshot({ path: `/fotos/${n}.png` });
const ir = async (x, h) => { await x.evaluate((y) => { location.hash = y; }, h); await x.waitForTimeout(900); };
const sec = (x) => x.locator(".apartado:not(.oculto) .hueco-selector.con-bloque"), tab = (x, n) => sec(x).locator(".tarjeta", { hasText: n });
const elegida = async (x = p) => (await sec(x).locator('.tarjeta[aria-selected="true"] b').first().innerText()), nombres = (x = p) => sec(x).locator(".texto b").allInnerTexts().then((t) => t.join(","));
const crear = async (x, nombre) => { await x.locator(".apartado:not(.oculto) .controles-pagina button").first().click(); const d = x.locator("dialog[open]"); await d.getByLabel("Nombre", { exact: true }).fill(nombre); await d.getByRole("button", { name: "Crear subpágina" }).click(); await espera(async () => (await elegida(x).catch(() => "")) === nombre, `«${nombre}» creada y elegida`); await x.waitForTimeout(700); };
// Cada tarjeta y el fondo del bloque contra los de siempre, en la misma página: lugar, tamaño y estilos.
const comparar = (x) => x.evaluate(async () => {
  const h = document.querySelector(".apartado:not(.oculto) .hueco-selector"), sombra = h.querySelector(".caja-bloque").shadowRoot;
  const PARES = [[".fondo-bloque", ".fondo"], [".tarjeta-bloque", ".tarjeta"], [".insignia", ".insignia"], [".marca-agua", ".agua"], [".texto-bloque b", ".texto b"], [".dato-bloque", ".dato"], [".texto-bloque small", ".texto small"], [".anillo-avance", ".anillo"], [".anillo-avance .lleno", ".anillo .lleno"], [".insignia .icono", ".insignia .icono"]];
  const ESTILOS = ["color", "backgroundColor", "borderTopColor", "borderTopWidth", "borderTopLeftRadius", "boxShadow", "opacity", "fontSize", "fontWeight", "fontFamily", "lineHeight", "letterSpacing", "stroke", "strokeWidth", "display", "backdropFilter", "transitionDuration", "transitionTimingFunction", "transitionProperty"];
  const una = (raiz, s) => [...raiz.querySelectorAll(s)].map((y) => { const r = y.getBoundingClientRect(), c = getComputedStyle(y); return { r: c.display === "none" ? [] : [r.x, r.y, r.width, r.height], c: Object.fromEntries(ESTILOS.map((e) => [e, c[e]])), t: y.matches("b, .dato, .dato-bloque, small") ? y.textContent : "" }; });
  const nuevos = PARES.map(([, s]) => una(sombra, s)); h.classList.remove("con-bloque"); await new Promise((ok) => setTimeout(ok, 700)); const viejos = PARES.map(([s]) => una(h.querySelector(".selector-bloques"), s)); h.classList.add("con-bloque");
  const mal = [];
  PARES.forEach(([s], i) => { if (nuevos[i].length !== viejos[i].length) mal.push(`${s}: ${viejos[i].length} y ${nuevos[i].length}`); viejos[i].forEach((v, k) => { const n = nuevos[i][k]; if (!n) return;
    if (v.r.some((a, j) => Math.abs(a - n.r[j]) > 1)) mal.push(`${s} ${k} lugar ${v.r.map(Math.round)} / ${n.r.map(Math.round)}`); if (v.t !== n.t) mal.push(`${s} ${k} dice ${v.t} / ${n.t}`);
    for (const e of ESTILOS) if (v.c[e] !== n.c[e]) mal.push(`${s} ${k} ${e}: ${v.c[e]} / ${n.c[e]}`); }); });
  return mal;
});
// Por dónde va pasando el fondo después de un toque.
const viaje = async (x, tocar) => {
  await x.evaluate(() => { const n = self.nodo = document.querySelector(".apartado:not(.oculto) .caja-bloque"), t = performance.now(); self.viaje = []; self.parte = 0; self.corta?.abort(); self.corta = new AbortController();
    n.shadowRoot.addEventListener("transitionrun", (e) => { if (e.target.className === "fondo" && e.propertyName === "transform") self.parte++; }, { signal: self.corta.signal });
    (function mira() { const f = n.shadowRoot?.querySelector(".fondo"); if (f && n.isConnected) { const r = f.getBoundingClientRect(); self.viaje.push(Math.round(r.x) + "," + Math.round(r.y)); } if (performance.now() - t < 1500) requestAnimationFrame(mira); })(); });
  await tocar(); await x.waitForTimeout(1700);
  return x.evaluate(() => { const pasos = new Set(self.viaje).size; return { bien: self.parte === 1 && pasos > 2 && self.nodo === document.querySelector(".apartado:not(.oculto) .hueco-selector .caja-bloque"), n: `${self.parte} viaje, ${pasos} lugares, ${self.viaje.length} cuadros` }; });
};

console.log("Igual al de siempre");
await ir(p, "finanzas:gastos"); await espera(async () => (await nombres()) === "Gastos,Ahorro,Suscripciones", "Finanzas: el selector es el bloque", 20_000); await p.waitForTimeout(800);
let mal = await comparar(p); vale(!mal.length, "mismo lugar, tamaño y estilos que el original" + (mal.length ? ":\n   " + mal.slice(0, 14).join("\n   ") : "")); await foto(p, "bloque-pc");
let v = await viaje(p, () => tab(p, "Ahorro").click()); vale(v.bien && (await hash()) === "#finanzas:ahorro" && (await elegida()) === "Ahorro", `el fondo viaja a Ahorro (${v.n})`);
await p.keyboard.press("ArrowRight"); await p.waitForTimeout(700); vale((await hash()) === "#finanzas:suscripciones", "con la flecha pasa a Suscripciones");
await p.goBack(); await p.waitForTimeout(800); vale((await elegida()) === "Ahorro", "atrás vuelve a Ahorro");

console.log("Una subpágina nueva es una más");
await crear(p, "Viaje"); vale((await nombres()) === "Gastos,Ahorro,Suscripciones,Viaje" && !/Normal|Área|Carpeta/i.test(await sec(p).innerText()) && !/Área/i.test(await p.locator("#pagina .cabeza-carpeta").innerText()), "va con las demás y no dice de qué tipo es"); await foto(p, "sub-pc");
v = await viaje(p, () => tab(p, "Gastos").click()); vale(v.bien && (await hash()) === "#finanzas:gastos", `de Viaje a Gastos el fondo viaja igual, en el mismo selector (${v.n})`);
v = await viaje(p, () => tab(p, "Viaje").click()); vale(v.bien && /^#pagina:/.test(await hash()), `y de vuelta (${v.n})`);
await p.keyboard.press("ArrowLeft"); await p.waitForTimeout(1000); vale((await hash()) === "#finanzas:suscripciones", "la flecha va de Viaje a Suscripciones"); await p.keyboard.press("ArrowRight"); await p.waitForTimeout(1000); vale(/^#pagina:/.test(await hash()) && (await elegida()) === "Viaje", "y otra vez a Viaje, sin perder el teclado");
await p.goBack(); await p.waitForTimeout(900); vale((await elegida()) === "Suscripciones", "atrás del navegador también");
await p.locator('#dock [data-apartado="finanzas"]').click(); await p.waitForTimeout(900); vale(await sec(p).count() === 1, "y desde la barra el selector está en su lugar");

console.log("En una página tuya, con varias");
await ir(p, "pagina:" + CASA); for (const n of ["Cocina", "Jardín", "Arreglos de la casa", "Cuentas", "Mascotas"]) { await ir(p, "pagina:" + CASA); await crear(p, n); }
await ir(p, "pagina:" + CASA); const anchos = (x) => sec(x).locator(".tarjeta").evaluateAll((ts) => ts.map((t) => Math.round(t.getBoundingClientRect().width)));
let a = await anchos(p); vale(a.length === 6 && Math.min(...a) >= 220, "seis tarjetas en filas, sin apretarse: " + a.join(",")); await foto(p, "varias-pc");
v = await viaje(p, () => tab(p, "Mascotas").click()); vale(v.bien && (await elegida()) === "Mascotas", `el fondo llega a la otra fila (${v.n})`); await foto(p, "varias-elegida-pc");

console.log("En el celular");
const c = await entrar(ANA, CASA, { celular: true });
const dedo = async (dx) => { const s = await c.context().newCDPSession(c), y = 560, x0 = dx < 0 ? 300 : 60; await s.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x0, y }] }); for (let i = 1; i <= 6; i++) await s.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x0 + dx * i / 6, y }] }); await s.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await c.waitForTimeout(1200); };
await ir(c, "finanzas:suscripciones"); await espera(async () => (await nombres(c)) === "Gastos,Ahorro,Suscripciones,Viaje", "las mismas en otro aparato", 20_000); await c.waitForTimeout(700); await foto(c, "cel");
await dedo(-200); vale((await elegida(c)) === "Viaje", "deslizar el dedo llega a la subpágina"); await foto(c, "cel-sub"); await dedo(200); vale((await elegida(c)) === "Suscripciones", "y vuelve");
await ir(c, "pagina:" + CASA); a = await anchos(c); vale(a.length === 6 && Math.min(...a) >= 95 && await c.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "seis en el celular, sin salirse: " + a.join(",")); await foto(c, "varias-cel");

await ir(c, "proyectos"); await crear(c, "Ideas"); await dedo(200); vale((await hash(c)) === "#proyectos", "en una página fija sin pestañas también se vuelve con el dedo"); await dedo(-200); vale((await elegida(c)) === "Ideas", "y se va con el dedo"); await dedo(200);
vale(await c.evaluate(() => { const g = document.querySelector("#proyectos > :is(.columnas, .grupos-widgets)"), r = g.getBoundingClientRect(); return g.contains(document.elementFromPoint(r.x + r.width / 2, r.y + 8)) || !g.offsetHeight; }), "lo de abajo se puede tocar hasta el borde");

console.log("Se cambia pidiéndoselo a la IA");
await ir(p, "finanzas:gastos"); await tab(p, "Ahorro").click({ button: "right" }); const menu = await p.getByRole("menu").innerText(); vale(/Pedir un cambio/.test(menu) && !/Quitar|Mover/.test(menu), "clic derecho: Pedir un cambio, sin quitar ni mover"); await p.keyboard.press("Escape");
const copia = await p.evaluate(async () => {
  const { db } = await import("/js/base.js"), { copiaDeLaWeb } = await import("/js/programados.js"), { cambiarEnPagina } = await import("/js/menu-bloque.js"), { recargarBloques, permitir } = await import("/js/bloques-datos.js");
  const x = await copiaDeLaWeb("selector-paginas", null), codigo = x.codigo.replace("const { paginas, iconos } = await centro.paginas(),", "let { paginas, iconos } = await centro.paginas(); paginas = paginas.filter((p) => p.nombre !== 'Ahorro').reverse(); const");
  const r = await db.rpc("guardar_bloque", { p_bloque: null, p_nombre: "Mi selector", p_para_que: "", p_codigo: codigo, p_manifiesto: { permisos: x.permisos, sitios: x.sitios }, p_pagina: null });
  if (r.error) return r.error.message; await recargarBloques(); const id = r.data?.id ?? r.data?.[0]?.id ?? r.data; await permitir(id, 1, { encendido: true, visto: true }); await recargarBloques();
  await cambiarEnPagina("finanzas", "selector-paginas", { programado: id, de: "selector-paginas" }); return id;
});
await espera(async () => (await nombres()) === "Viaje,Suscripciones,Gastos", "el cambio (otro orden y sin Ahorro) queda en Finanzas " + JSON.stringify(copia), 10_000);
await p.waitForTimeout(500); await tab(p, "Suscripciones").click(); await p.waitForTimeout(700); await p.keyboard.press("ArrowLeft"); await p.waitForTimeout(1000); vale((await elegida()) === "Viaje" && (await nombres()) === "Viaje,Suscripciones,Gastos", "las flechas siguen el orden nuevo, también en su subpágina");
vale((await rest(ANA, "disposiciones?apartado=like.selector:*&select=apartado"))[0]?.apartado === "selector:apartado:finanzas", "se guarda una vez, para toda la familia");
await c.reload(); await c.waitForTimeout(3000); await ir(c, "finanzas:gastos"); await espera(async () => (await nombres(c)) === "Viaje,Suscripciones,Gastos", "también en el celular", 20_000); await dedo(200); vale((await elegida(c)) === "Suscripciones", "y el dedo sigue ese orden");
await tab(p, "Gastos").click({ button: "right" }); await p.getByRole("menuitem", { name: "Volver al original" }).click(); await espera(async () => (await nombres()) === "Gastos,Ahorro,Suscripciones,Viaje", "«Volver al original» lo repone");

console.log("Si los bloques están apagados");
await p.evaluate(async () => { const { bloques } = await import("/js/bloques-datos.js"); bloques.apagados = new Set(["todos"]); document.dispatchEvent(new Event("bloques")); });
await ir(p, "finanzas:gastos"); vale(await p.locator("#finanzas .selector-bloques .tarjeta-bloque:visible").count() === 4, "queda el selector de siempre, con todas"); await p.locator("#finanzas .selector-bloques .tarjeta-bloque").nth(3).click(); await p.waitForTimeout(900); vale(/^#pagina:/.test(await hash()), "y funciona");
for (const x of [p, c]) vale(!x.errores.length, "sin errores en la página" + (x.errores.length ? ": " + x.errores.join(" / ") : ""));
await nav.close(); const [bien, malos] = resultado(); console.log(`${bien} bien, ${malos} mal`); process.exit(malos ? 1 : 0);
