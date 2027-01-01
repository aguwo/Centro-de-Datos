// Las ventanas de Finanzas hoy como bloques, cada una contra la de antes con los mismos datos. Los datos son inventados.
import { ANA, CASA, entrar, espera, resultado, rest, vale, nav } from "./comun.mjs";

const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Santiago" });
const mas = (n) => new Date(Date.parse(hoy + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const tipos = Object.fromEntries((await rest(ANA, "tipos?select=id,clave&owner_id=is.null")).map((t) => [t.clave, t.id]));
const nodo = async (tipo, titulo, props = {}, o = {}) => (await rest(ANA, "nodos", { method: "POST", body: JSON.stringify({ tipo_id: tipos[tipo], titulo, props, ...o }) }))[0].id;
const debito = await nodo("cuenta", "Débito", { saldo_inicial: 350000 });
const comida = await nodo("categoria", "Comida", { presupuesto: 30000, periodo: "Semanal" }), micro = await nodo("categoria", "Micro <b>", { presupuesto: 40000, periodo: "Mensual" });
await nodo("suscripcion", "Musicón & co", { precio: 4500, periodo: "Mensual", activa: true, fecha_cobro: mas(3) });
const r = (clase, titulo, valor, d, nodo_id) => ({ owner_id: ANA, clase, titulo, valor, unidad: "CLP", fecha: `${d}T12:00:00-03:00`, nodo_id: debito, otro_id: nodo_id ?? null, props: {} });
const puestos = await rest(ANA, "registros", { method: "POST", body: JSON.stringify([r("gasto", "Almuerzo", 5200, hoy, comida), r("gasto", "Tarde", 2500, mas(-1), micro), r("gasto", "Sin categoría", 900, hoy), r("ingreso", "Mesada", 60000, mas(-2))]) });
vale(puestos.length === 4, "los movimientos inventados quedaron guardados " + JSON.stringify(puestos).slice(0, 200));

const VENTANAS = [["finanzas-semana", "finanzasSemana", "Gastos"], ["por-categoria", "porCategoria", "Presupuesto por categoría"], ["proximo-cobro", "proximoCobro", "Próximo cobro"], ["meta-ahorro", "metaAhorro", "Ahorro"]];
const ver = (p, w) => p.locator(`#finanzas-hoy .w-${w}:not(#fija)`);
const dentro = (p, w) => ver(p, w).locator(".caja-bloque body");
// La de antes, dibujada aparte al lado. Devuelve [texto del bloque, texto de la de antes, título, título de antes].
const comparar = (p, w, fn, titulo) => p.evaluate(`(async () => {
  const f = await import("/js/finanzas.js"), v = document.querySelector("#finanzas-hoy .w-${w}:not(#fija)"), raiz = v.querySelector(".caja-bloque")?.shadowRoot.getElementById("bloque");
  if (!raiz) return ["sin bloque", ""];
  document.getElementById("fija")?.remove();
  const c = document.createElement("div"), t = document.createElement("h3"); c.className = v.className; c.id = "fija"; c.style.cssText = v.style.cssText + ";box-sizing:border-box;width:" + v.offsetWidth + "px;height:" + v.offsetHeight + "px;flex:none";
  t.append(${JSON.stringify(titulo)}, c.sub = document.createElement("small")); c.append(t); v.after(c); f.${fn}(c, { cambiar() {} })();
  await new Promise((ok) => setTimeout(ok, 2000));
  const texto = (x) => { const s = []; const anda = (y) => { for (const z of y.childNodes) { if (z.nodeType === 3 && z.data.trim()) s.push(z.data); else if (z.nodeType === 1 && !["STYLE", "H3"].includes(z.tagName)) anda(z); } }; anda(x); return s.join("").replace(/\\s+/g, ""); };
  return [texto(raiz), texto(c), v.querySelector(":scope > h3").textContent, t.textContent];
})()`);
const abrir = async (p) => { await p.goto("http://127.0.0.1:8080/#finanzas-hoy"); await p.reload(); await p.waitForSelector("#finanzas-hoy .w-meta-ahorro .caja-bloque", { timeout: 30_000 }); await p.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); }); await p.waitForTimeout(2500); };
const todas = async (p, que) => { for (const [w, fn, titulo] of VENTANAS) {
  await ver(p, w).scrollIntoViewIfNeeded(); let x;
  await espera(async () => { x = await comparar(p, w, fn, titulo); return x[0] === x[1] && x[2] === x[3] && x[0].length > 5; }, `${w}: igual que la de antes (${que})`, 20_000);
  if (x[0] !== x[1] || x[2] !== x[3]) console.log("     bloque:", x[0], x[2], "\n     antes: ", x[1], x[3]);
  vale((await p.evaluate((w) => { const uno = (x) => x && getComputedStyle(x).color; const v = document.querySelector(`#finanzas-hoy .w-${w}:not(#fija)`), a = v.querySelector(".caja-bloque").shadowRoot, b = document.getElementById("fija"); const s = ".insignia, .monto-color, .enlace, .barra-dieta i"; const de = (r) => [...r.querySelectorAll(s)].map((x) => x.matches("i") ? getComputedStyle(x).backgroundColor : uno(x)).join(); return [de(a), de(b)]; }, w)).reduce((a, b) => a === b), `${w}: mismos colores (${que})`);
  await ver(p, w).screenshot({ path: `/fotos/${w}-${que}-bloque.png` }); await p.locator("#fija").screenshot({ path: `/fotos/${w}-${que}-antes.png` }); await p.evaluate(() => document.getElementById("fija").remove());
} };

const pc = await entrar(ANA, CASA);
const cel = await entrar(ANA, CASA, { celular: true });
console.log("Contra las de antes");
await abrir(pc); await todas(pc, "PC");
await abrir(cel); await todas(cel, "celular");
vale(!(await pc.getByText("Algo falló en la web").count()), "sin el aviso de que algo falló");

console.log("Lo que se hace en ellas");
await ver(pc, "finanzas-semana").scrollIntoViewIfNeeded();
await dentro(pc, "finanzas-semana").getByRole("button", { name: "+ Anotar" }).click();
await espera(async () => (await pc.locator("dialog[open]").count()) === 1, "«+ Anotar» abre el formulario de gasto");
await pc.keyboard.press("Escape");
await ver(pc, "meta-ahorro").scrollIntoViewIfNeeded();
await dentro(pc, "meta-ahorro").getByRole("button", { name: "Crear uno" }).click();
await espera(async () => (await pc.locator("dialog[open], #panel:not([hidden])").locator("input:visible").count()) > 0, "«Crear uno» abre el objetivo de ahorro");
await pc.screenshot({ path: "/fotos/crear-uno.png" });
await pc.keyboard.press("Escape");
await nodo("objetivo", "Viaje <al sur>", { meta: 500000, actual: 120000, unidad: "CLP" }, { fecha: mas(90) + "T00:00:00+00:00" });
await abrir(pc); await todas(pc, "con-objetivo");
await pc.screenshot({ path: "/fotos/finanzas-hoy-PC.png" });
for (const [n, p] of [["PC", pc], ["celular", cel]]) vale(!p.errores.length, `sin errores en ${n} ${p.errores.join(" | ")}`);
const [bien, mal] = resultado(); console.log(`${bien} bien, ${mal} mal`); await nav.close(); process.exit(mal ? 1 : 0);
