// «Tareas» y «Áreas y proyectos» como bloques, contra las de antes con los mismos datos, lo que se hace en ellas y la página.
import { ANA, CASA, entrar, espera, resultado, rest, vale, nav } from "./comun.mjs";

const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Santiago" });
const mas = (n) => new Date(Date.parse(hoy + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const tipos = Object.fromEntries((await rest(ANA, "tipos?select=id,clave&owner_id=is.null")).map((t) => [t.clave, t.id]));
const nodo = async (tipo, titulo, o = {}) => (await rest(ANA, "nodos", { method: "POST", body: JSON.stringify({ tipo_id: tipos[tipo], titulo, ...o }) }))[0].id;
const area = await nodo("area", "Taller"), obj = await nodo("objetivo", "Terminar la casa", { padre_id: area });
const pieza = await nodo("proyecto", "Pieza <nueva>", { padre_id: area }), huerto = await nodo("proyecto", "Huerto", { padre_id: area });
const sub = await nodo("proyecto", "Estantes", { padre_id: pieza });
const tarea = (titulo, d, padre, o = {}) => nodo("tarea", titulo, { estado: "Por hacer", fecha: d && d + "T00:00:00+00:00", ...(padre && { padre_id: padre }), ...o });
const pintar = await tarea("Pintar", hoy, pieza), lijar = await tarea("Lijar", mas(-2), pieza), comprar = await tarea("Comprar tornillos", null, sub);
await tarea("Regar", mas(3)); await tarea("Barrer", null); await tarea("Ya estaba", mas(-1), pieza, { estado: "Hecho" }); await tarea("Semillas", mas(-5), huerto, { estado: "Hecho" });
const leer = async (id) => (await rest(ANA, `nodos?id=eq.${id}&select=estado,fecha,padre_id,titulo`))[0];

const abrir = async (p) => {
  await p.goto("http://127.0.0.1:8080/#productividad"); await p.reload(); await p.waitForSelector("#productividad .w-tareas .caja-bloque li", { timeout: 30_000 });
  await p.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); });
};
// Lo que se ve y dónde, en el bloque y en la de antes (dibujada a su lado con el mismo código de siempre).
const comparar = (p, ventana, funcion, que) => p.evaluate(async ([ventana, funcion, que]) => {
  const v = document.querySelector("#productividad .w-" + ventana), r = v.querySelector(".caja-bloque").shadowRoot, prod = await import("/js/productividad.js");
  const m = (x, raiz) => { const b = x.getBoundingClientRect(); return [...raiz.querySelectorAll(que)].map((e) => { const c = e.getBoundingClientRect(), s = getComputedStyle(e);
    return [(e.tagName === "INPUT" ? e.placeholder : e.textContent).replace(/\s+/g, ""), Math.round(c.top - b.top), Math.round(c.left - b.left), Math.round(c.width), Math.round(c.height), s.color, s.fontSize].join(" "); }).join("; "); };
  const A = m(v, r);
  const c = document.createElement("div"); c.className = v.className; c.style.cssText = v.style.cssText;
  const h = v.querySelector(":scope > h3")?.cloneNode(false); if (h) { h.textContent = v.querySelector(":scope > h3").firstChild.textContent; c.append(h); c.sub = document.createElement("small"); h.append(c.sub); }
  v.after(c); v.style.display = "none";
  // Lo elegido es el mismo en las dos ventanas: primero lo decide «Áreas y proyectos», como en la web.
  const ctx = { cambiar(x) { Object.assign(this, x); } }, otra = document.createElement("div"), pintarAreas = prod.areasYProyectos(otra, ctx); pintarAreas(); pintarAreas();
  const pintarEsta = prod[funcion](c, ctx); pintarEsta(); await new Promise((ok) => setTimeout(ok, 600));
  const B = m(c, c); c.remove(); v.style.display = ""; return [A, B];
}, [ventana, funcion, que]);
const igual = ([a, b]) => { const n = /-?\d+(\.\d+)?/g, x = a.match(n) ?? [], y = b.match(n) ?? []; return a.replace(n, "#") === b.replace(n, "#") && x.every((v, i) => Math.abs(v - y[i]) <= 1); };
const DIF = (x) => { const a = x[0].split("; "), b = x[1].split("; "); console.log("     difiere:", a.length, b.length, JSON.stringify(a.map((v, i) => [v, b[i]]).filter(([v, w]) => v !== w).slice(0, 5))); };

const pc = await entrar(ANA, CASA), cel = await entrar(ANA, CASA, { celular: true });
for (const [nombre, p] of [["PC", pc], ["celular", cel]]) {
  await abrir(p);
  for (const [ventana, funcion, que] of [["tareas", "tareasDelFiltro", "input:not([type=checkbox]),.agregar button,h4,.tareas li,.tareas .nombre,.tareas .meta,.estrella"],
    ["proyectos", "areasYProyectos", ".pildoras button,.orden,.barra-orden button,.filtro,.nombre,.meta,.barra-p,.proxima,.sueltos,.cerrar"]]) {
    await p.locator("#productividad .w-" + ventana).scrollIntoViewIfNeeded();
    let x;
    await espera(async () => { x = await comparar(p, ventana, funcion, que); return igual(x) && x[0].length > 40; }, `${nombre}: ${ventana} igual que la de antes`, 20_000);
    if (!igual(x)) DIF(x);
    await p.locator("#productividad .w-" + ventana).screenshot({ path: `/fotos/${ventana}-${nombre}.png` });
  }
}
const t = pc.locator("#productividad .w-tareas"), a = pc.locator("#productividad .w-proyectos"), filaT = (x) => t.locator(".caja-bloque li", { hasText: x });
const cuantas = () => t.locator(".caja-bloque .tareas li").count();
// elegir filtra las tareas
await a.getByRole("button", { name: "Taller", exact: true }).click();
await a.getByRole("button", { name: /Huerto/ }).click();
await espera(async () => (await cuantas()) === 0 && (await t.locator("h3").innerText()).includes("Huerto"), "elegir un proyecto filtra las tareas");
await a.getByRole("button", { name: "✓ Cerrar proyecto" }).first().waitFor({ timeout: 5000 });
await a.getByRole("button", { name: /Huerto/ }).click();
await espera(async () => (await t.locator("h3").innerText()).includes("Taller"), "tocarlo de nuevo vuelve al área");
await a.getByRole("button", { name: "✓ Cerrar proyecto" }).click();
await espera(async () => (await leer(huerto)).estado === "Hecho", "cerrar el proyecto sin pendientes");
await a.getByRole("button", { name: /Pieza/ }).first().click();
await espera(async () => (await t.locator("h3 button", { hasText: "Abrir" }).count()) === 1, "un proyecto elegido se puede abrir");
// agregar con fecha escrita
const campo = t.getByRole("textbox", { name: "Nueva tarea" });
await campo.click(); await campo.pressSequentially("Medir la puerta mañana 10:00", { delay: 30 });
await espera(async () => (await t.locator(".cuando").innerText()).startsWith("Fecha:"), "muestra la fecha que entendió");
await campo.press("Enter");
await espera(async () => (await rest(ANA, `nodos?titulo=eq.Medir la puerta&select=padre_id,fecha`))[0]?.padre_id === pieza, "Enter la crea dentro del proyecto");
await espera(async () => (await campo.inputValue()) === "" && (await filaT("Medir la puerta").count()) === 1, "el campo queda vacío y aparece en la lista");
// sin volver a tocar el campo: el foco sigue ahí
await pc.keyboard.type("Con el botón", { delay: 30 });
await t.getByRole("button", { name: "Agregar", exact: true }).click();
await espera(async () => (await rest(ANA, `nodos?titulo=eq.Con el botón&select=id`)).length === 1, "y con el botón también");
// filas
await filaT("Pintar").getByRole("checkbox").click();
await espera(async () => (await leer(pintar)).estado === "Hecho", "la casilla la marca hecha");
await t.getByRole("button", { name: /Hechas \(/ }).click();
await espera(async () => (await filaT("Ya estaba").count()) === 1, "las hechas se despliegan");
await filaT("Lijar").hover(); await filaT("Lijar").getByRole("button", { name: "Hoy", exact: true }).click();
await espera(async () => (await leer(lijar)).fecha?.startsWith(hoy), "una atrasada pasa a hoy");
// orden a mano
await t.locator("h3 button", { hasText: "▾" }).click();
await pc.getByRole("menuitemradio", { name: /mi manera/i }).click();
await espera(async () => (await t.locator("h3 button", { hasText: "▾" }).innerText()).toLowerCase().includes("mi manera"), "se elige «a mi manera»");
const titulos = () => t.locator(".caja-bloque .tareas .nombre").allInnerTexts();
await filaT("Con el botón").dragTo(filaT("Comprar tornillos"));
await espera(async () => { const x = await titulos(); return x.indexOf("Con el botón") >= 0 && x.indexOf("Con el botón") < x.indexOf("Comprar tornillos"); }, "arrastrar una tarea sobre otra la ordena");
// soltar una tarea sobre un proyecto la mueve
await a.locator(".caja-bloque .objetivo, .caja-bloque .proyecto").first().waitFor();
await filaT("Con el botón").dragTo(a.locator(".caja-bloque li.proyecto", { hasText: "Estantes" }).last().locator(".filtro"));
await espera(async () => (await rest(ANA, `nodos?titulo=eq.Con el botón&select=padre_id`))[0].padre_id === sub, "soltarla sobre un proyecto la mueve ahí");

// lista larga: se desliza la lista y el campo no se mueve
for (let i = 0; i < 25; i++) await tarea("Relleno " + i, null, sub);
await abrir(pc); await a.getByRole("button", { name: "Taller", exact: true }).click();
await espera(async () => (await filaT("Relleno 24").count()) === 1, "aparecen las muchas");
const medida = await pc.evaluate(() => { const v = document.querySelector("#productividad .w-tareas"), l = v.querySelector(".caja-bloque").shadowRoot.querySelector(".grupos"); return [l.scrollHeight > l.clientHeight + 50, v.scrollHeight <= v.clientHeight + 2]; });
vale(medida[0] && medida[1], `con lista larga se desliza la lista y no la ventana ${medida}`);
await pc.locator("#productividad .w-proyectos").screenshot({ path: "/fotos/proyectos-elegido.png" });
console.log("La página de la galería");
const p2 = await entrar(ANA, CASA);
await p2.locator("#dock").getByRole("button", { name: "Agregar página" }).click();
const gp = p2.locator("dialog.galeria-paginas"), boton = gp.getByRole("button", { name: "Agregar a mi web" });
await gp.getByRole("button", { name: /^Productividad/ }).first().click();
await espera(async () => !(await boton.isDisabled()), "se puede agregar");
await boton.click(); await gp.waitFor({ state: "hidden" });
const tarjetas = p2.locator("#pagina .cuerpo-pagina > .programado");
await espera(async () => (await tarjetas.count()) === 2 && (await tarjetas.nth(0).locator(".caja-bloque body").innerText({ timeout: 1000 })).includes("Comprar pan"), "la página trae sus dos bloques", 30_000);
await tarjetas.nth(1).getByRole("button", { name: "Taller", exact: true }).click();
await tarjetas.nth(1).getByRole("button", { name: /Pieza/ }).first().click();
await espera(async () => !(await tarjetas.nth(0).locator(".caja-bloque body").innerText({ timeout: 1000 })).includes("Comprar pan"), "en la copia, elegir un proyecto filtra las tareas");
await tarjetas.nth(0).locator(".caja-bloque li", { hasText: "Lijar" }).getByRole("checkbox").click();
await espera(async () => (await leer(lijar)).estado === "Hecho", "en la copia se marca");
const campo2 = tarjetas.nth(0).getByRole("textbox", { name: "Nueva tarea" });
await campo2.click(); await campo2.pressSequentially("Desde la copia", { delay: 30 });
await campo2.press("Enter");
await espera(async () => (await rest(ANA, `nodos?titulo=eq.Desde la copia&select=padre_id`))[0]?.padre_id === pieza, "en la copia se agrega una tarea dentro del proyecto");
await espera(async () => (await tarjetas.nth(0).locator(".caja-bloque li", { hasText: "Desde la copia" }).count()) === 1, "y aparece");
await tarjetas.nth(0).locator(".caja-bloque li", { hasText: "Desde la copia" }).dragTo(tarjetas.nth(1).locator(".caja-bloque li.proyecto", { hasText: "Estantes" }).last().locator(".filtro"));
await espera(async () => (await rest(ANA, `nodos?titulo=eq.Desde la copia&select=padre_id`))[0].padre_id === sub, "en la copia, soltarla sobre un proyecto la mueve");
await new Promise((ok) => setTimeout(ok, 1500));
await p2.screenshot({ path: "/fotos/pagina-productividad.png" });
vale(!pc.errores.length && !cel.errores.length && !p2.errores.length, `sin errores ${[...pc.errores, ...cel.errores, ...p2.errores].join(" | ")}`);
const [bien, mal] = resultado(); console.log(`${bien} bien, ${mal} mal`); await nav.close(); process.exit(mal ? 1 : 0);
