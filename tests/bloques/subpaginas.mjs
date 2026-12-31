// Subpáginas y tipos de página: crear una en una página tuya y en una fija, pasar de una a otra, y que el tipo y los lugares del
// lienzo sigan al recargar y en otro aparato. Datos inventados. Ver correr.sh.
import { menuDePagina, vale, espera, ANA, CASA, rest, nav, entrar, ajeno, resultado, enPagina, editarPagina } from "./comun.mjs";

const p = await entrar(ANA, CASA), cel = await entrar(ANA, CASA, { celular: true });
const hash = (x = p) => x.evaluate(() => location.hash), foto = (x, n) => x.screenshot({ path: `/fotos/${n}.png` });
const ver = (x, sec) => x.locator(`#${sec} .con-bloque .tarjeta`);
const nombres = async (x, sec) => (await ver(x, sec).locator(".texto b").allInnerTexts()).join(",");
const ponerTipo = async (x, sec, t) => { await (sec === "pagina" ? enPagina(x, "Tipo de página") : x.locator(`#${sec} .tipo-pagina`).click()); await x.getByRole("menuitemradio", { name: t, exact: true }).click(); };
const crear = async (x, nombre, tipo) => { const d = x.locator("dialog[open]"); await d.getByLabel("Nombre", { exact: true }).fill(nombre); if (tipo) await d.getByRole("radio", { name: new RegExp("^" + tipo) }).check(); await d.getByRole("button", { name: "Crear subpágina" }).click(); await d.waitFor({ state: "detached" }); };
const sinScroll = (x, sec) => x.evaluate((s) => { const y = document.getElementById(s); y.scrollTop = 500; return y.scrollTop === 0 && document.documentElement.scrollHeight <= innerHeight + 1; }, sec);
const cajaDe = (x, sec, k) => x.locator(`#${sec} .marco-pagina [data-pieza="${k}"]`).first().boundingBox();
const filas = (como) => rest(ANA, `disposiciones?apartado=like.${como}*&select=apartado,columnas`);

console.log("Una página tuya");
vale(await p.evaluate(() => !document.querySelector(".marco-pagina") && !document.querySelector("#pagina").dataset.tipo && !document.querySelector("#pagina .bloque-selector")), "la que ya existía sigue normal, sin selector ni marco");
const antes = await p.locator("#pagina .cuerpo-pagina > .grupo-carpeta:not(.bloque-selector)").count();
await foto(p, "normal");
vale(await p.locator("#pagina .cabeza-carpeta").isHidden(), "sin título ni botones arriba");
const enElFondo = async (que) => { const m = await menuDePagina(p, "pagina"), t = await m.innerText(); vale(["Editar página", "Nuevo aquí", "Nueva subpágina…", "Tipo de página", "Más de esta página"].every((x) => t.split("\n").filter((y) => y.trim() === x).length === 1), que); await foto(p, "menu-" + que.split(" ").at(-1)); await p.keyboard.press("Escape"); };
await enElFondo("el clic derecho en lo vacío trae lo de la página, en Normal");
await enPagina(p, "Nueva subpágina…"); await foto(p, "crear"); await crear(p, "Cocina");
await espera(async () => (await nombres(p, "pagina")) === "Casa,Cocina", "«Cocina» queda como subpágina, con su selector");
vale(await p.locator("#dock [data-pagina]").count() === 1 && await p.locator("#dock [data-pagina][aria-current=page]").count() === 1, "no sale en la barra: ahí queda marcada Casa");
const cocina = (await hash()).split(":")[1];
await ver(p, "pagina").first().click(); await espera(async () => (await hash()) === "#pagina:" + CASA && (await p.locator("#pagina .cuerpo-pagina > .grupo-carpeta:not(.bloque-selector)").count()) === antes, "se vuelve a Casa, con todos sus bloques");
await p.goBack(); await espera(async () => (await hash()) === "#pagina:" + cocina, "atrás del navegador vuelve a Cocina");
await enPagina(p, "Nueva subpágina…"); await crear(p, "Estante", "Lienzo infinito");
await espera(async () => (await nombres(p, "pagina")) === "Cocina,Estante" && await p.locator("#pagina .migas-pagina").innerText().then((t) => /Casa[\s\S]*Cocina[\s\S]*Estante/.test(t)), "una subpágina también puede tener la suya");

console.log("Fija");
await p.evaluate((c) => { location.hash = "pagina:" + c; }, CASA); await p.waitForTimeout(500);
await ponerTipo(p, "pagina", "Fija"); await p.waitForTimeout(1500); await foto(p, "fija"); await enElFondo("y también en Fija");
vale(await sinScroll(p, "pagina"), "no se desliza hacia abajo");
vale(await p.evaluate(() => { const m = document.querySelector("#pagina .marco-pagina").getBoundingClientRect(); return [...document.querySelectorAll("#pagina .marco-pagina .grupo-carpeta")].every((x) => { const r = x.getBoundingClientRect(); return r.height > 50 && r.bottom <= m.bottom + 2 && r.top >= m.top - 2; }); }), "todos sus bloques quedan a la vista");
vale((await p.locator("#pagina .cuerpo-pagina > .grupo-carpeta:not(.bloque-selector)").count()) === antes, "y son los mismos");
await p.reload(); await espera(async () => (await p.locator("#pagina[data-tipo=fija] .marco-pagina .grupo-carpeta").count()) === antes, "sigue fija al recargar", 20_000);
await editarPagina(p); vale(await p.locator("#pagina .marco-pagina").count() === 0, "editando se ordena en la grilla de siempre");
await p.getByRole("button", { name: "Volver a como estaba" }).click(); await espera(async () => (await p.locator("#pagina[data-tipo=fija]").count()) === 1, "y al salir vuelve a ser fija");

console.log("Lienzo");
await ponerTipo(p, "pagina", "Lienzo infinito"); await p.waitForTimeout(1500); await foto(p, "lienzo");
const k = await p.locator("#pagina .marco-pagina .grupo-carpeta").first().getAttribute("data-pieza"), a = await cajaDe(p, "pagina", k);
const encimados = () => p.evaluate(() => { const r = [...document.querySelectorAll("#pagina .marco-pagina .grupo-carpeta")].map((x) => x.getBoundingClientRect()); return r.some((a, i) => r.some((b, j) => i < j && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)); });
vale(!(await encimados()), "parte ordenado, sin nada encima de otro"); vale(!(await filas("lienzo:")).length, "y sin guardar nada hasta que muevas algo");
await p.mouse.move(a.x + a.width / 2, a.y + 40); const asa = await p.locator(`#pagina [data-k="${k}"] .asa-mover`).boundingBox();
await p.mouse.move(asa.x + asa.width / 2, asa.y + 6); await p.mouse.down(); await p.mouse.move(asa.x - 100, asa.y + 200, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(600);
const b = await cajaDe(p, "pagina", k); vale(Math.abs(b.x - a.x + 100 + asa.width / 2) < 4 && Math.abs(b.y - a.y - 194) < 4, `se arrastra adonde quieras (${Math.round(b.x - a.x)}, ${Math.round(b.y - a.y)})`);
const guardado = JSON.stringify(await filas("lienzo:")); vale(guardado.includes(k), "y queda guardado");
const tam = p.locator(`#pagina [data-k="${k}"] .asa-tamano`); await tam.focus(); await p.keyboard.press("Shift+ArrowRight"); await p.waitForTimeout(500);
vale((await cajaDe(p, "pagina", k)).width > b.width + 20, "con el teclado se cambia el tamaño");
const m = await p.locator("#pagina .marco-pagina").boundingBox(), c = await cajaDe(p, "pagina", k);
await p.mouse.move(m.x + m.width - 12, m.y + 12); await p.mouse.down(); await p.mouse.move(m.x + m.width - 212, m.y + 62, { steps: 5 }); await p.mouse.up();
let d = await cajaDe(p, "pagina", k); vale(Math.abs(d.x - c.x + 200) < 3 && Math.abs(d.y - c.y - 50) < 3, "arrastrar el fondo mueve el lienzo");
await p.keyboard.down("Control"); await p.mouse.wheel(0, 300); await p.keyboard.up("Control"); await p.waitForTimeout(200); vale((await cajaDe(p, "pagina", k)).width < d.width * 0.8, "Ctrl y la rueda alejan");
await p.getByRole("button", { name: "Ver todo" }).click(); d = await cajaDe(p, "pagina", k); vale(d.x >= m.x && d.y >= m.y && d.x + d.width <= m.x + m.width + 1, "«Ver todo» lo trae de vuelta"); await foto(p, "lienzo-movido");
await p.reload(); await p.waitForSelector("#pagina[data-tipo=lienzo] .grupo-carpeta", { timeout: 20_000 }); await p.waitForTimeout(1500); let e = await cajaDe(p, "pagina", k);
vale(Math.abs(e.x - d.x) < 3 && Math.abs(e.y - d.y) < 3, "al recargar, cada cosa sigue en su lugar");
await ponerTipo(p, "pagina", "Normal"); await p.waitForTimeout(500);
vale(await p.evaluate(() => !document.querySelector(".marco-pagina, #pagina .asas-lienzo") && [...document.querySelectorAll("#pagina .cuerpo-pagina > .grupo-carpeta:not(.bloque-selector)")].every((x) => !x.style.left && !x.style.width && !x.style.zIndex)) && (await p.locator("#pagina .cuerpo-pagina > .grupo-carpeta:not(.bloque-selector)").count()) === antes, "de vuelta a normal, igual que antes");
await ponerTipo(p, "pagina", "Lienzo infinito"); await espera(async () => JSON.stringify((await filas("lienzo:"))[0].columnas.map((l) => l.k)).includes(k), "y los lugares del lienzo no se pierden");

console.log("Las fijas: Salud y sus pestañas");
await p.evaluate(() => { location.hash = "salud"; }); await espera(async () => (await nombres(p, "salud")) === "Ejercicio,Hábitos,Dieta" && (await hash()) === "#salud:ejercicio", "sus pestañas tienen dirección propia"); await foto(p, "salud");
await ver(p, "salud").nth(1).click(); await espera(async () => (await hash()) === "#salud:habitos", "Hábitos es #salud:habitos");
await p.goBack(); await espera(async () => (await hash()) === "#salud:ejercicio" && (await ver(p, "salud").first().getAttribute("aria-selected")) === "true", "y atrás vuelve a Ejercicio"); await p.waitForTimeout(700);
await ponerTipo(p, "salud", "Fija"); await p.waitForTimeout(1500); await foto(p, "salud-fija"); vale(await sinScroll(p, "salud") && await p.locator("#salud .marco-pagina.fija .ventana:visible").count() === 4, "Ejercicio fija, con sus cuatro ventanas y sin deslizar");
await p.evaluate(() => { location.hash = "salud:dieta"; }); await p.waitForTimeout(900); vale(!(await p.locator("#salud .marco-pagina").count()), "Dieta sigue normal: el tipo es de cada pestaña");
await ponerTipo(p, "salud", "Lienzo infinito"); await p.waitForTimeout(1500); await foto(p, "salud-lienzo"); vale(await p.locator("#salud .marco-pagina.lienzo .ventana:visible").count() === 5, "y puede ser un lienzo, con sus cinco ventanas");
await p.locator("#salud .controles-pagina button").first().click(); await crear(p, "Mis metas", "Fija");
await espera(async () => (await nombres(p, "pagina")) === "Ejercicio,Hábitos,Dieta,Mis metas", "una subpágina de Salud, junto a sus pestañas");
vale(await p.locator('#dock [data-apartado="salud"][aria-current=page]').count() === 1, "en la barra sigue marcada Salud"); await foto(p, "sub-de-salud");
await p.reload(); await espera(async () => (await p.locator("#pagina[data-tipo=fija]").count()) === 1 && /Mis metas/.test(await nombres(p, "pagina")), "al recargar sigue ahí, fija", 20_000);
await ver(p, "pagina").nth(2).click(); await espera(async () => (await hash()) === "#salud:dieta" && (await p.locator("#salud .marco-pagina.lienzo").count()) === 1 && /Mis metas/.test(await nombres(p, "salud")), "y se vuelve a Dieta, que sigue lienzo");

await ver(p, "salud").nth(2).focus(); await p.keyboard.press("ArrowRight"); await p.waitForTimeout(1000); vale(/^#pagina:/.test(await hash()), "con las flechas se pasa a una subpágina igual que a una pestaña"); await p.keyboard.press("ArrowLeft"); await espera(async () => (await hash()) === "#salud:dieta", "y se vuelve a Dieta"); await p.waitForTimeout(700);
{ // lo que llega mientras arrastras el fondo se dibuja al soltar
  const r = await p.locator("#salud .marco-pagina").boundingBox(), dice = () => p.locator("#salud .cabeza-apartado > h2").innerText();
  await p.mouse.move(r.x + r.width - 6, r.y + 6); await p.mouse.down(); await p.mouse.move(r.x + r.width - 60, r.y + 30);
  await p.evaluate(() => { document.querySelector("#salud .cabeza-apartado > h2").textContent = "viejo"; }); await ajeno(p); await p.waitForTimeout(300);
  const durante = await dice(); await p.mouse.up(); await p.waitForTimeout(300); vale(durante === "Viejo" && (await dice()) === "Salud", "lo que llega mientras arrastras el fondo se dibuja al soltar");
}
await ver(p, "salud").first().click(); await p.waitForTimeout(700); await p.goBack(); await espera(async () => (await hash()) === "#salud:dieta", "atrás vuelve a Dieta"); await p.waitForTimeout(700);
await ver(p, "salud").nth(1).click(); await p.waitForTimeout(700); await p.locator("#salud .editar-apartado").click(); await p.waitForTimeout(500);
vale((await ver(p, "salud").nth(1).getAttribute("aria-selected")) === "true", "«Editar apartado» no te cambia de pestaña"); await p.locator("#salud .editar-apartado").click(); await p.waitForTimeout(400);

console.log("Editar una pestaña de una fija");
{
  const fila = async () => (await rest(ANA, "disposiciones?select=columnas&apartado=eq.apartado:finanzas"))[0]?.columnas;
  const sec = p.locator("#finanzas"), editar = () => sec.locator(".editar-apartado").click(), angosta = () => sec.getByRole("button", { name: "Más ancha" }).locator("visible=true").first().click();
  await p.evaluate(() => { location.hash = "finanzas:ahorro"; }); await p.reload(); await espera(async () => (await ver(p, "finanzas").nth(1).getAttribute("aria-selected")) === "true", "en Finanzas › Ahorro", 20_000); await p.waitForTimeout(800);
  await editar(); await p.waitForTimeout(600);
  vale((await ver(p, "finanzas").nth(1).getAttribute("aria-selected")) === "true" && (await sec.locator(".columnas:visible").count()) === 1, "al editar sigue en Ahorro, y solo ella");
  await angosta(); await ver(p, "finanzas").first().click(); await p.waitForTimeout(700); await angosta(); await sec.getByRole("button", { name: "Guardar" }).click(); await espera(async () => !!(await fila()), "se guarda");
  const antes = await fila(), tramo = (c, de, hasta) => JSON.stringify(c.slice(c.findIndex((x) => x.bloque === de), hasta ? c.findIndex((x) => x.bloque === hasta) : c.length));
  await ver(p, "finanzas").nth(1).click(); await p.waitForTimeout(700); await editar(); await sec.getByRole("button", { name: /Volver a la de siempre/ }).click(); await p.waitForTimeout(900);
  const c = await fila();
  vale(!!c && tramo(c, "Gastos", "Ahorro") === tramo(antes, "Gastos", "Ahorro") && tramo(c, "Ahorro", "Suscripciones") !== tramo(antes, "Ahorro", "Suscripciones"), "«Volver a la de siempre» repone solo Ahorro: Gastos sigue como lo dejaste");
}

console.log("Las demás fijas");
for (const [id, n] of [["proyectos", "Proyectos"], ["universidad", "Universidad"], ["finanzas", null], ["historial", "Historial"]]) {
  await p.evaluate((x) => { location.hash = x; }, id); await p.waitForTimeout(700);
  const hay = await p.locator(`#${id} .ventana:visible`).count(); await ponerTipo(p, id, "Fija"); await p.waitForTimeout(900);
  vale(await sinScroll(p, id) && await p.locator(`#${id} .marco-pagina .ventana:visible`).count() === hay, `${id}: fija`); await foto(p, id + "-fija");
  await ponerTipo(p, id, "Lienzo infinito"); await p.waitForTimeout(700); vale(await p.locator(`#${id} .marco-pagina.lienzo .ventana:visible`).count() === hay, `${id}: lienzo`);
  await ponerTipo(p, id, "Normal"); await p.waitForTimeout(400); vale(await p.locator(`#${id} .marco-pagina`).count() === 0 && await p.locator(`#${id} .ventana:visible`).count() === hay, `${id}: y normal de nuevo`);
}
await p.evaluate(() => { location.hash = "hoy"; }); await p.waitForTimeout(800);
await p.locator("#dock [data-escritorio]").click({ button: "right" }); await p.getByRole("menuitem", { name: "Nueva subpágina…" }).click(); await crear(p, "Mi inicio", "Fija");
await espera(async () => (await nombres(p, "pagina")) === "Escritorio,Mi inicio", "también el Escritorio"); await ver(p, "pagina").first().click();
await espera(async () => (await p.locator("#pastillas [data-subpagina]").count()) === 1 && await p.locator("#pastillas [data-subpagina]").isVisible(), "y desde el Escritorio se llega a ella"); await foto(p, "escritorio");

console.log("En otro aparato: el celular");
const ir = async (x) => { await cel.goto("http://127.0.0.1:8080/#" + x); await cel.reload(); await cel.waitForTimeout(3000); await cel.evaluate(() => { for (const y of document.querySelectorAll("dialog[open]")) y.close(); }); };
await ir("pagina:" + CASA); vale(!(await cel.locator(".marco-pagina").count()) && (await cel.locator("#pagina .cuerpo-pagina > .grupo-carpeta:not(.bloque-selector)").count()) === antes && await (async () => { await enPagina(cel, "Tipo de página"); const x = await cel.getByRole("menuitemradio", { name: "Lienzo infinito" }).getAttribute("aria-checked"); await cel.keyboard.press("Escape"); await cel.keyboard.press("Escape"); return x === "true"; })(), "el lienzo se ve como lista, con todo"); await foto(cel, "cel-lienzo");
// Con el dedo de verdad, en una página vacía: apretar el texto abre su menú (no hay botones arriba).
const apretar = async (x, y) => { const s = await cel.context().newCDPSession(cel); await s.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }); await cel.waitForTimeout(900); await s.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await cel.waitForTimeout(300); };
for (const [titulo, tipo] of [["Estante", "Lienzo"], ["Mi inicio", "Fija"]]) {
  const [{ id }] = await rest(ANA, `nodos?titulo=eq.${encodeURIComponent(titulo)}&select=id`); await rest(ANA, `disposiciones?apartado=eq.carpeta:${id}`, { method: "PATCH", body: JSON.stringify({ columnas: [{ vacia: true }] }) }); await ir("pagina:" + id);
  const r = await cel.locator("#pagina .cuerpo-pagina > .vacio.entero").boundingBox(), donde = { "el texto": [r.x + r.width / 2, r.y + r.height / 2], "lo de abajo": [180, 620] };
  for (const [que, punto] of Object.entries(donde)) { await apretar(...punto); vale(/Editar página[\s\S]*Nuevo aquí/.test(await cel.locator(".menu-contextual").innerText({ timeout: 2000 }).catch(() => "")), `vacía (${tipo}), el dedo apretado en ${que} abre su menú`); await foto(cel, "cel-menu-" + tipo); await cel.keyboard.press("Escape"); }
}
await ir("salud:ejercicio"); vale(await sinScroll(cel, "salud") && (await nombres(cel, "salud")) === "Ejercicio,Hábitos,Dieta,Mis metas", "la fija no se desliza hacia abajo, y están las mismas subpáginas"); await foto(cel, "cel-fija");
const lado = await cel.evaluate(() => { const y = document.querySelector("#salud .mundo-pagina"), v = [...y.querySelectorAll(".ventana")].filter((x) => x.checkVisibility()); y.scrollLeft = 1e5; return { n: v.length, corre: y.scrollLeft > 300, alto: v.every((x) => x.getBoundingClientRect().height <= y.clientHeight + 1) }; });
vale(lado.n === 4 && lado.corre && lado.alto, "sus ventanas van de a una, deslizando de lado " + JSON.stringify(lado));
vale(await cel.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "sin salirse de ancho");
vale(JSON.stringify(await filas("lienzo:" + CASA)).includes(k), "mirarla en el celular no cambia los lugares del lienzo");
for (const x of [p, cel]) vale(!x.errores.length, "sin errores en la página" + (x.errores.length ? ": " + x.errores.join(" / ") : ""));
await nav.close(); const [bien, mal] = resultado(); console.log(`${bien} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
