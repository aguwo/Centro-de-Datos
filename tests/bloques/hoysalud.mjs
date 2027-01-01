// Las ventanas de Salud hoy (Dieta y Peso) como bloques, cada una contra la de antes con los mismos datos. Los datos son inventados.
import { ANA, CASA, entrar, espera, resultado, rest, vale, nav } from "./comun.mjs";

const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Santiago" });
const mas = (n) => new Date(Date.parse(hoy + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const tipos = Object.fromEntries((await rest(ANA, "tipos?select=id,clave&owner_id=is.null")).map((t) => [t.clave, t.id]));
const nodo = async (tipo, titulo, props = {}, o = {}) => (await rest(ANA, "nodos", { method: "POST", body: JSON.stringify({ tipo_id: tipos[tipo], titulo, props, ...o }) }))[0].id;
const pollo = await nodo("alimento", "Pollo <asado> & co", { kcal_100g: 165, prot_100g: 31, carb_100g: 0, grasa_100g: 4, porcion_g: 150 });
const arroz = await nodo("alimento", "Arroz", { kcal_100g: 130, prot_100g: 3, carb_100g: 28, grasa_100g: 0, porcion_g: 180 });
const peso = await nodo("objetivo", "Subir <10> kilos", { meta: 70, inicio: 60, unidad: "kg" });
const r = (clase, nodo_id, valor, unidad, d, momento = null) => ({ owner_id: ANA, clase, nodo_id, valor, unidad, fecha: `${d}T12:00:00-03:00`, props: momento ? { comida: momento } : {} });
const puestos = await rest(ANA, "registros", { method: "POST", body: JSON.stringify([r("comida", pollo, 2, "porción", hoy, "Almuerzo"), r("comida", arroz, 200, "g", hoy, "Cena"), r("comida", arroz, 100, "g", mas(-1), "Cena"), r("medida", peso, 62.5, "kg", mas(-3))]) });
const habito = (titulo, props = {}, o = {}) => nodo("habito", titulo, props, o);
const manana = await nodo("rutina", "Mañana", { dias: "lunes, martes, miercoles, jueves, viernes, sabado, domingo" }), piernas = await nodo("rutina", "Piernas <a>", { dias: "lunes, martes, miercoles, jueves, viernes, sabado, domingo" });
const agua = await habito("Agua <2> litros", { veces: 3 }, { padre_id: manana }), leer = await habito("Leer", { hora: "22:00" }), entrenar = await habito("Entrenar", { hora: "08:00" });
const marca = (id, d) => ({ owner_id: ANA, clase: "habito", nodo_id: id, valor: 1, fecha: `${d}T12:00:00-03:00` });
await rest(ANA, "registros", { method: "POST", body: JSON.stringify([marca(agua, hoy), marca(entrenar, mas(-1)), marca(entrenar, mas(-2))]) });
vale(puestos.length === 4, "los registros inventados quedaron guardados " + JSON.stringify(puestos).slice(0, 200));
const VENTANAS = [["dieta-hoy", "dietaHoy", "Dieta"], ["medidor-peso", "medidorPeso", "Peso"], ["entreno-hoy", "entrenoHoy", "Ejercicio"], ["habitos-rapidos", "habitosRapidos", "Hábitos de hoy"]];
const ANILLOS = [["anillos-salud", "anillosSalud", ""], ["macros-hoy", "macrosHoy", "Macros"]];
const ver = (p, w) => p.locator(`#salud-hoy .w-${w}:not(#fija)`);
const dentro = (p, w) => ver(p, w).locator(".caja-bloque body");
// La de antes, dibujada aparte al lado. Devuelve [texto del bloque, texto de la de antes, título, título de antes].
const comparar = (p, w, fn, titulo) => p.evaluate(`(async () => {
  const f = await import("/js/salud.js"), v = document.querySelector("#salud-hoy .w-${w}:not(#fija)"), raiz = v.querySelector(".caja-bloque")?.shadowRoot.getElementById("bloque");
  if (!raiz) return ["sin bloque", ""];
  document.getElementById("fija")?.remove();
  const c = document.createElement("div"), t = document.createElement("h3"); c.className = v.className; c.id = "fija"; c.style.cssText = v.style.cssText + ";box-sizing:border-box;width:" + v.offsetWidth + "px;height:" + v.offsetHeight + "px;flex:none";
  c.sub = document.createElement("small"); if (v.querySelector(":scope > h3")) { t.append(${JSON.stringify(titulo)}, c.sub); c.append(t); } v.after(c); f.${fn}(c, { cambiar() {} })();
  await new Promise((ok) => setTimeout(ok, 2000));
  const texto = (x) => { const s = []; const anda = (y) => { for (const z of y.childNodes) { if (z.nodeType === 3 && z.data.trim()) s.push(z.data); else if (z.nodeType === 1 && !["STYLE", "H3"].includes(z.tagName)) anda(z); } }; anda(x); return s.join("").replace(/\\s+/g, ""); };
  return [texto(raiz), texto(c), v.querySelector(":scope > h3")?.innerText ?? "", v.querySelector(":scope > h3") ? t.innerText : ""];
})()`);
const abrir = async (p) => { await p.goto("http://127.0.0.1:8080/#salud-hoy"); await p.reload(); await p.waitForSelector("#salud-hoy .w-medidor-peso .caja-bloque", { timeout: 30_000 }); await p.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); }); await p.waitForTimeout(2500); };
const todas = async (p, que, lista = VENTANAS) => { for (const [w, fn, titulo] of lista) {
  await ver(p, w).scrollIntoViewIfNeeded(); let x;
  await espera(async () => { x = await comparar(p, w, fn, titulo); return x[0] === x[1] && x[2] === x[3] && x[0].length > 5; }, `${w}: igual que la de antes (${que})`, 20_000);
  if (x[0] !== x[1] || x[2] !== x[3]) console.log("     bloque:", x[0], x[2], "\n     antes: ", x[1], x[3]);
  vale((await p.evaluate((w) => { const uno = (x) => x && getComputedStyle(x).color; const v = document.querySelector(`#salud-hoy .w-${w}:not(#fija)`), a = v.querySelector(".caja-bloque").shadowRoot, b = document.getElementById("fija"); const s = ".barra-dieta i, .momento-hoy.lleno, .pista-peso i, .peso-ahora small"; const de = (r) => [...r.querySelectorAll(s)].map((x) => x.matches("i, .momento-hoy") ? getComputedStyle(x).backgroundColor : uno(x)).join(); return [de(a), de(b)]; }, w)).reduce((a, b) => a === b), `${w}: mismos colores (${que})`);
  await ver(p, w).screenshot({ path: `/fotos/${w}-${que}-bloque.png` }); await p.locator("#fija").screenshot({ path: `/fotos/${w}-${que}-antes.png` }); await p.evaluate(() => document.getElementById("fija").remove());
} };

const pc = await entrar(ANA, CASA), cel = await entrar(ANA, CASA, { celular: true });
console.log("Contra las de antes");
await abrir(pc); await todas(pc, "PC");
await abrir(cel); await todas(cel, "celular");
console.log("La vista Anillos");
for (const [p, que] of [[pc, "anillos-PC"], [cel, "anillos-celular"]]) {
  await p.evaluate(async () => { const a = await import("/js/apartados.js"), s = await import("/js/widgets.js"); s.selectorDeVistas(a.APARTADOS.find((x) => x.id === "salud-hoy"), () => {}).children[1].click(); });
  await p.reload(); await p.waitForSelector("#salud-hoy .w-anillos-salud .caja-bloque", { timeout: 30_000 });
  await todas(p, que, ANILLOS);
  await p.evaluate(async () => { const a = await import("/js/apartados.js"), s = await import("/js/widgets.js"); s.selectorDeVistas(a.APARTADOS.find((x) => x.id === "salud-hoy"), () => {}).children[0].click(); });
}
console.log("Lo que se hace en ellas");
await abrir(pc);
const peso1 = dentro(pc, "medidor-peso");
await ver(pc, "medidor-peso").scrollIntoViewIfNeeded();
await peso1.getByLabel("Tu peso de hoy en kg").fill("634");
await peso1.getByLabel("Tu peso de hoy en kg").press("Enter");
await espera(async () => (await peso1.innerText()).includes("entre 20 y 300"), "un peso imposible avisa");
vale((await rest(ANA, "registros?clase=eq.medida&valor=eq.634")).length === 0, "y no se guarda");
await peso1.getByLabel("Tu peso de hoy en kg").fill("63.4");
await peso1.getByLabel("Tu peso de hoy en kg").press("Enter");
await espera(async () => (await rest(ANA, "registros?clase=eq.medida&valor=eq.63.4")).length === 1, "Enter anota la pesada");
await espera(async () => (await peso1.innerText()).includes("Te pesaste hoy") && (await peso1.innerText()).includes("63,4"), "y la ventana se actualiza");
await ver(pc, "habitos-rapidos").scrollIntoViewIfNeeded();
const habitos = dentro(pc, "habitos-rapidos"), marcas = (id) => rest(ANA, `registros?clase=eq.habito&nodo_id=eq.${id}`);
await habitos.getByRole("button", { name: /Leer/ }).click();
await espera(async () => (await marcas(leer)).length === 1 && (await habitos.getByRole("button", { name: /Leer/ }).getAttribute("aria-pressed")) === "true", "tocar un hábito lo marca");
await habitos.getByRole("button", { name: /Leer/ }).click();
await espera(async () => (await marcas(leer)).length === 0, "y volver a tocarlo lo desmarca");
vale(!(await pc.getByText("Algo falló en la web").count()), "sin el aviso de que algo falló");
for (const [n, p] of [["PC", pc], ["celular", cel]]) vale(!p.errores.length, `sin errores en ${n} ${p.errores.join(" | ")}`);
const [bien, mal] = resultado(); console.log(`${bien} bien, ${mal} mal`); await nav.close(); process.exit(mal ? 1 : 0);
