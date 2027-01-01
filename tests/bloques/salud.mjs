// Las ventanas de ejercicio y hábitos de Salud como bloques, cada una contra la de antes con los mismos datos, y lo que se
// hace en ellas (marcar, pesar, terminar un entreno). Los datos son inventados.
import { ANA, CASA, dice, entrar, espera, ia, resultado, rest, vale, nav } from "./comun.mjs";

const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Santiago" });
const mas = (n) => new Date(Date.parse(hoy + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const tipos = Object.fromEntries((await rest(ANA, "tipos?select=id,clave&owner_id=is.null")).map((t) => [t.clave, t.id]));
const nodo = async (tipo, titulo, props = {}, o = {}) => { const r = await rest(ANA, "nodos", { method: "POST", body: JSON.stringify({ tipo_id: tipos[tipo], titulo, props, ...o }) }); if (!r[0]) throw new Error(JSON.stringify(r)); return r[0].id; };
const anotar = (filas) => rest(ANA, "registros", { method: "POST", body: JSON.stringify(filas) });
const r = (clase, nodo_id, d, o = {}) => ({ owner_id: ANA, clase, titulo: "x", valor: null, unidad: null, fecha: `${d}T12:00:00-03:00`, nodo_id, props: {}, ...o });
const registros = (clase, id) => rest(ANA, `registros?clase=eq.${clase}&nodo_id=eq.${id}&select=valor,unidad,titulo,props,fecha&order=creado_en`);

const VENTANAS = [["semana-entreno", "semanaEntreno", "Esta semana", "Ejercicio"], ["constancia-entreno", "constanciaEntreno", "Constancia", "Ejercicio"], ["rutina", "rutina", "Rutina", "Ejercicio"], ["peso", "peso", "", "Ejercicio"],
  ["habitos-hoy", "habitosHoy", "Hábitos de hoy", "Hábitos"], ["cada-habito", "cadaHabito", "Cada hábito", "Hábitos"], ["por-dia", "porDiaDeSemana", "Por día de la semana", "Hábitos"],
  ["calorias-dia", "caloriasDia", "", "Dieta"], ["comidas-dia", "comidasDia", "Comidas del día", "Dieta"], ["equilibrio", "equilibrio", "Equilibrio de nutrientes", "Dieta"], ["semana-comida", "semanaComida", "Tendencia de la semana", "Dieta"], ["despensa", "despensa", "Despensa", "Dieta"]];
// Lo que se lee y lo que se dibuja: textos, puntos de los gráficos, rayas, cuadritos, casillas y campos.
const retrato = `(x) => { const t = []; const anda = (y) => { for (const z of y.childNodes) { if (z.nodeType === 3 && z.data.trim()) t.push(z.data.trim()); else if (z.nodeType === 1 && !["style", "STYLE", "svg"].includes(z.localName)) anda(z); } }; anda(x);
  const q = (s, f) => [...x.querySelectorAll(s)].map(f).join(",");
  return [t.join(" ").replace(/\\s+/g, ""), q("polyline", (e) => e.getAttribute("points")), q(".rayas i", (e) => e.className[0] ?? "-"), q(".celda", (e) => e.className), q(".barra-dia i", (e) => e.style.height), q("input", (e) => e.type === "checkbox" ? e.checked : e.value), q('[aria-pressed="true"]', (e) => e.textContent.trim()), q(".check", (e) => e.textContent), q(".barra-dieta i", (e) => e.style.width), q(".dia-barra i", (e) => e.style.height), q(".dia-barra.elegido span", (e) => e.textContent), q(".etiqueta-dieta", (e) => e.className), q(".alimento-salud", (e) => e.className), q(".momento button", (e) => e.disabled), q(".barra-dieta.pasada, b.pasada", (e) => e.className)].join("§"); }`;
const comparar = (p, w, fn, titulo, dejar = false) => p.evaluate(`(async () => {
  const f = await import("/js/salud.js"), retrato = ${retrato}, v = document.querySelector("#salud .w-${w}"), raiz = v.querySelector(".caja-bloque")?.shadowRoot.getElementById("bloque");
  if (!raiz) return ["sin bloque", ""];
  document.getElementById("fija")?.remove();
  const c = document.createElement("div"), h = v.querySelector(":scope > h3"); c.className = v.className; c.id = "fija"; c.style.width = v.getBoundingClientRect().width + "px"; c.style.flex = "none";
  if (${JSON.stringify(!!titulo)}) { const t = document.createElement("h3"); t.append(${JSON.stringify(titulo)}, c.sub = document.createElement("small")); c.append(t); }
  v.after(c); const ctx = { cambiar(x) { Object.assign(ctx, x); pintar(); } }, pintar = f.${fn}(c, ctx); pintar();
  if (c.querySelector("details")) c.querySelector("details").open = true;
  const junto = (a, b) => { const x = (a ?? "").split("§"), y = b.split("§"); return y.map((v, i) => (a ? x[i] ?? "" : "") + v).join("§"); };
  const cabeza = c.querySelector(":scope > h3"), d = c.cloneNode(true); d.querySelector(":scope > h3")?.remove(); document.body.append(d); d.style.display = "none";
  d.querySelectorAll("input").forEach((e, i) => { const o = c.querySelectorAll("input")[i]; e.value = o.value; e.checked = o.checked; });
  const res = [junto(h && retrato(h), retrato(raiz)), junto(cabeza && retrato(cabeza), retrato(d))]; d.remove();
  if (!${dejar}) c.remove();
  return res;
})()`);
const en = (p, w) => p.locator(`#salud .w-${w} .caja-bloque`);
const parte = async (p, nombre) => { await p.locator("#salud .con-bloque .tarjeta", { hasText: nombre }).first().click(); await p.waitForTimeout(800); };
const abrir = async (p) => { await p.goto("http://127.0.0.1:8080/#salud"); await p.reload(); await p.waitForSelector("#salud .con-bloque .tarjeta", { timeout: 30_000 }); await p.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); }); };
const abrirPesadas = async (p) => { const b = en(p, "peso").getByRole("button", { name: /Tus pesadas/ }); if (await b.count() && (await b.getAttribute("aria-expanded")) !== "true") await b.click(); };
const todas = async (p, que) => { await abrir(p); let parteDe = "";
  for (const [w, fn, titulo, de] of VENTANAS) {
    if (de !== parteDe) await parte(p, (parteDe = de));
    await p.locator(`#salud .w-${w}`).scrollIntoViewIfNeeded(); let x;
    await espera(async () => { if (w === "peso") await abrirPesadas(p); x = await comparar(p, w, fn, titulo); return x[0] === x[1] && x[0].length > 10; }, `${w}: igual que la de antes (${que})`, 15_000);
    if (x[0] !== x[1]) console.log("     bloque:", x[0].slice(0, 900), "\n     antes: ", x[1].slice(0, 900));
  } };
const fotos = async (p, nombre) => { await abrir(p); let parteDe = "";
  for (const [w, fn, titulo, de] of VENTANAS) {
    if (de !== parteDe) await parte(p, (parteDe = de));
    const v = p.locator(`#salud .w-${w}`).first(); await v.scrollIntoViewIfNeeded(); await p.waitForTimeout(900); if (w === "peso") await abrirPesadas(p); await comparar(p, w, fn, titulo, true); await p.waitForTimeout(300);
    await v.screenshot({ path: `/fotos/${w}-${nombre}-bloque.png` }); await p.locator("#fija").screenshot({ path: `/fotos/${w}-${nombre}-fija.png` }); await p.evaluate(() => document.getElementById("fija").remove());
  } };

const pc = await entrar(ANA, CASA), cel = await entrar(ANA, CASA, { celular: true });
console.log("Contra las de antes");
await todas(pc, "sin nada");

const entrenar = await nodo("habito", "Entrenar", { dias: "Lunes, miércoles, viernes y sábado", hora: "08:00" });
const manana = await nodo("rutina", "Mañana");
const agua = await nodo("habito", "Tomar agua <8>", { veces: 8 }, { padre_id: manana }), leer = await nodo("habito", "Leer", { hora: "22:00" });
await nodo("habito", "Contar calorías");
const diaA = await nodo("rutina", "Día A", { dias: "Lunes y viernes" }), diaB = await nodo("rutina", "Día B", { dias: "Miércoles y sábado" });
const sentadilla = await nodo("ejercicio", "Sentadilla", { series: 4, reps: "8", kg: 40 }, { padre_id: diaA }), press = await nodo("ejercicio", "Press", { series: 3, reps: "10", kg: 20 }, { padre_id: diaA });
await nodo("ejercicio", "Remo", { series: 3, reps: "10" }, { padre_id: diaB });
const meta = await nodo("objetivo", "Subir 10 kilos", { unidad: "kg", inicio: 55, meta: 65 }, { fecha: mas(60) + "T00:00:00+00:00" });
const filas = [];
for (let i = 1; i <= 120; i++) {
  if (i % 3) filas.push(r("habito", leer, mas(-i)));
  if (i % 2) filas.push(r("habito", entrenar, mas(-i)));
  if (i % 4 === 0) for (let k = 0; k < 8; k++) filas.push(r("habito", agua, mas(-i)));
}
for (let k = 0; k < 3; k++) filas.push(r("habito", agua, hoy));
for (const [d, kg] of [[-40, 56], [-20, 57.5], [-6, 58]]) filas.push(r("medida", meta, mas(d), { valor: kg, unidad: "kg", titulo: "Peso" }));
for (const [d, kg] of [[-9, 35], [-2, 40]]) filas.push(r("medida", sentadilla, mas(d), { valor: kg, unidad: "kg", titulo: "Sentadilla" }));
await anotar(filas);
const arroz = await nodo("alimento", "Arroz blanco — estimación casera", { kcal_100g: 130, prot_100g: 2.7, carb_100g: 28, grasa_100g: 0.3, macro: "Carbohidrato", despensa: "Agotado", cantidad_compra: "1 kg" });
const pollo = await nodo("alimento", "Pollo <cocido>", { kcal_100g: 165, prot_100g: 31, carb_100g: 0, grasa_100g: 3.6, macro: "Proteína", despensa: "Bajo" });
const huevo = await nodo("alimento", "Huevo", { kcal_100g: 155, prot_100g: 13, carb_100g: 1.1, grasa_100g: 11, porcion_g: 50, despensa: "Suficiente" });
const budin = await nodo("receta", "Budín", { comida: "Cena" }), ido = await nodo("alimento", "Borrado", { kcal_100g: 100 });
const come = (id, d, valor, momento, unidad = "g") => r("comida", id, d, { valor, unidad, props: momento ? { comida: momento } : {} });
await anotar([come(huevo, hoy, 2, "Desayuno", "porciones"), come(arroz, hoy, 300, "Almuerzo"), come(pollo, hoy, 200, "Almuerzo"), come(budin, hoy, 100, "Cena"), come(ido, hoy, 50, "Merienda"), come(pollo, hoy, 40),
  come(arroz, mas(-1), 250, "Cena"), come(arroz, mas(-3), 2400, "Almuerzo"), come(huevo, mas(-5), 120, "Desayuno")]);
await rest(ANA, `nodos?id=eq.${ido}`, { method: "PATCH", body: JSON.stringify({ archivado: true }) });
await todas(pc, "con datos");
await todas(cel, "celular");
await fotos(pc, "PC"); await fotos(cel, "celular");
await pc.evaluate(() => { document.documentElement.dataset.tema = "oscuro"; }); await pc.waitForTimeout(400); await fotos(pc, "oscuro");

console.log("Lo que se hace en ellas");
pc.on("console", (m) => m.type() === "error" && console.log("consola:", m.text()));
await abrir(pc); await parte(pc, "Hábitos");
const fila = en(pc, "habitos-hoy").locator(".fila-habito", { hasText: "Tomar agua" });
const hoyDe = async (id) => (await registros("habito", id)).filter((x) => x.fecha && new Date(x.fecha).toLocaleDateString("sv-SE", { timeZone: "America/Santiago" }) === hoy).length;
await espera(async () => (await fila.locator(".check").innerText()) === "3/8", "8 veces al día: lleva 3/8");
await fila.click(); await espera(async () => (await hoyDe(agua)) === 4 && (await fila.locator(".check").innerText()) === "4/8", "un toque suma uno");
for (let k = 5; k <= 8; k++) { await fila.click(); await espera(async () => (await hoyDe(agua)) === k, `va en ${k}`); }
await espera(async () => (await fila.getAttribute("aria-pressed")) === "true", "queda listo");
await fila.click(); await espera(async () => (await hoyDe(agua)) === 0, "tocar uno listo lo vuelve a cero");
await en(pc, "habitos-hoy").getByRole("button", { name: "Día anterior" }).click();
const antesDe = (await registros("habito", leer)).length;
await en(pc, "habitos-hoy").locator(".fila-habito", { hasText: "Leer" }).click(); await espera(async () => (await registros("habito", leer)).length !== antesDe, "marca en un día pasado");
await pc.locator("#salud .w-cada-habito").getByRole("button", { name: "30 días" }).click();
await espera(async () => (await en(pc, "cada-habito").locator(".tira-habito").first().locator(".rayas i").count()) === 30, "30 días, desde la cabeza de la ventana");
await parte(pc, "Ejercicio");
const marcar = en(pc, "semana-entreno").getByRole("button", { name: /Marcar el entreno|Desmarcar/ });
if (await marcar.count()) {
  const n = (await registros("habito", entrenar)).length;
  await marcar.click(); await espera(async () => (await registros("habito", entrenar)).length === n + 1, "marca el entreno de hoy");
  await en(pc, "semana-entreno").getByRole("button", { name: /Desmarcar/ }).click(); await espera(async () => (await registros("habito", entrenar)).length === n, "y lo desmarca");
}
const rut = en(pc, "rutina");
await pc.locator("#salud .w-rutina").getByRole("button", { name: "Día A" }).click();
await rut.getByRole("checkbox", { name: "Hecho: Sentadilla" }).check();
// Tecla a tecla y sin marcar antes: escribir los kilos marca el ejercicio y no borra lo escrito.
const kp = rut.getByRole("spinbutton", { name: "Kilos de Press" });
await kp.fill(""); await kp.pressSequentially("0.5", { delay: 150 }); await pc.waitForTimeout(400); vale((await kp.inputValue()) === "0.5", "se puede escribir 0.5 tecla a tecla");
await kp.fill(""); await kp.pressSequentially("22.5", { delay: 150 }); await pc.waitForTimeout(400); vale((await kp.inputValue()) === "22.5", "y 22.5");
await espera(async () => (await rut.getByRole("checkbox", { name: "Hecho: Press" }).isChecked()), "escribir los kilos marca el ejercicio");
const n0 = (await registros("habito", entrenar)).length;
await rut.getByRole("button", { name: "Terminar entreno (2)" }).click();
await espera(async () => (await registros("medida", press)).some((x) => Number(x.valor) === 22.5 && x.unidad === "kg" && x.titulo === "Press" && x.props.series === 3 && x.props.reps === "10"), "guarda los kilos con sus series y repeticiones");
vale((await registros("medida", sentadilla)).at(-1).valor == 40 && (await registros("habito", entrenar)).length === n0 + 1, "y marca el entreno");
await espera(async () => (await rut.getByRole("button", { name: "Marca lo que hiciste" }).count()) === 1, "queda sin marcas");
await rut.getByRole("button", { name: "+ Ejercicio" }).click();
await espera(async () => (await pc.locator("#panel select option:checked", { hasText: "Día A" }).count()) > 0, "+ Ejercicio abre su formulario, dentro de la rutina elegida");
await abrir(pc); await parte(pc, "Ejercicio");
const pesa = en(pc, "peso");
const antesDePesar = (await registros("medida", meta)).length;
await pesa.getByRole("spinbutton", { name: "Tu peso de hoy en kg" }).fill("800"); await pesa.getByRole("button", { name: "Anotar peso" }).click({ timeout: 8000 });
await espera(async () => (await pesa.getByText("entre 20 y 300").count()) === 1 && (await registros("medida", meta)).length === antesDePesar, "un peso imposible no se guarda");
await pesa.getByRole("spinbutton", { name: "Tu peso de hoy en kg" }).fill("59.5");
await pc.screenshot({ path: "/fotos/antes-pesar.png" });
const bot = pesa.getByRole("button", { name: "Anotar peso" });
await bot.click({ timeout: 8000 });
await espera(async () => (await registros("medida", meta)).some((x) => Number(x.valor) === 59.5 && x.unidad === "kg" && x.titulo === "Peso"), "anota el peso");
await abrirPesadas(pc);
const vieja = pesa.locator(".pesada").nth(1).getByRole("spinbutton");
await vieja.fill("58.4"); await vieja.blur(); await espera(async () => (await registros("medida", meta)).some((x) => Number(x.valor) === 58.4), "corrige una pesada");
await abrirPesadas(pc);
const cuantas = (await registros("medida", meta)).length;
await pesa.locator(".pesada").first().getByRole("button").click(); await espera(async () => (await registros("medida", meta)).length === cuantas - 1, "borra una pesada");
await todas(pc, "después de usarlas");

console.log("La Dieta");
const afuera = [{ codigo: "780", nombre: "Galletas de prueba", marca: "Marca", kcal_100g: 450, prot_100g: 7, carb_100g: 70, grasa_100g: 16, porcion_g: 30, nutrientes: { azucares_100g: 24.5, sodio_mg_100g: 310, fibra_100g: 0 } }];
await pc.context().route("**/functions/v1/alimentos", (x) => x.request().method() === "OPTIONS" ? x.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }) : x.fulfill({ json: afuera, headers: { "access-control-allow-origin": "*" } }));
await abrir(pc); await parte(pc, "Dieta");
const comidas = () => rest(ANA, "registros?clase=eq.comida&select=id,nodo_id,valor,props,fecha&order=creado_en");
const metasGuardadas = async () => (await rest(ANA, "preferencias?clave=eq.salud&select=valor"))[0]?.valor;
const cal = en(pc, "calorias-dia"), com = en(pc, "comidas-dia"), sem = en(pc, "semana-comida");
await cal.getByRole("button", { name: "Cambiar metas" }).click();
const campo = cal.getByRole("spinbutton").first(); await campo.fill(""); await campo.pressSequentially("2500", { delay: 100 }); await pc.waitForTimeout(400);
vale((await campo.inputValue()) === "2500", "la meta se escribe tecla a tecla");
await campo.fill("2400"); await pc.waitForTimeout(400); await campo.fill("2500"); await campo.press("Enter"); // sin esperar: Enter justo al escribir guarda lo nuevo
await espera(async () => (await metasGuardadas())?.kcal === 2500 && (await cal.locator("#bloque").innerText()).includes("2.500 kcal") && (await cal.getByRole("spinbutton").count()) === 0, "Enter guarda las metas");
await cal.getByRole("button", { name: "Cambiar metas" }).click(); await cal.getByRole("spinbutton").nth(1).fill("140"); await cal.getByRole("button", { name: "Guardar" }).click();
await espera(async () => (await metasGuardadas())?.proteina === 140 && (await metasGuardadas())?.kcal === 2500, "y el botón también");
await todas(pc, "con metas guardadas");
await abrir(pc); await parte(pc, "Dieta");
await cal.getByRole("button", { name: "Día anterior" }).click();
await espera(async () => (await cal.locator("#bloque").innerText()).includes("Ayer") && (await com.locator(".momento", { hasText: "Cena" }).innerText()).includes("1 alimento") && (await com.locator(".momento", { hasText: "Desayuno" }).innerText()).includes("sin registro") && (await sem.locator(".dia-barra.elegido span").innerText()).includes(String(Number(mas(-1).slice(8)))), "cambiar el día en Calorías lo siguen Comidas y la semana");
await sem.locator(`.dia-barra[data-clave="${mas(-3)}"]`).click();
await espera(async () => (await cal.locator("#bloque").innerText()).includes("Te pasaste por") && (await com.locator(".momento", { hasText: "Almuerzo" }).innerText()).includes("3.120 kcal"), "tocar una barra de la semana cambia el día en los demás");
await sem.locator(`.dia-barra`).last().click().catch(() => {});
await abrir(pc); await parte(pc, "Dieta");
await espera(async () => (await cal.locator("#bloque").innerText()).includes("Hoy"), "al recargar se mira hoy");
const n1 = (await comidas()).length, h1 = (await registros("habito", (await rest(ANA, "nodos?titulo=eq.Contar%20calor%C3%ADas&select=id"))[0].id));
await com.getByRole("button", { name: "Agregar a la merienda" }).click();
const d = pc.locator("dialog.flotante"); await d.getByRole("searchbox", { name: "Buscar alimento" }).fill("pol");
await d.getByRole("button", { name: "Agregar Pollo <cocido>" }).click();
await espera(async () => (await comidas()).length === n1 + 1 && (await comidas()).at(-1).props.comida === "Merienda" && (await comidas()).at(-1).nodo_id === pollo, "el + abre el buscador de siempre y anota en esa comida");
await d.getByRole("searchbox", { name: "Buscar alimento" }).fill("gall"); await d.getByRole("button", { name: "Agregar Galletas de prueba" }).click();
await espera(async () => (await comidas()).length === n1 + 2 && (await rest(ANA, "nodos?titulo=eq.Galletas%20de%20prueba%20(Marca)&select=props"))[0]?.props.off === "780", "uno de Open Food Facts se guarda como tuyo y queda anotado");
const calorias = (await rest(ANA, "nodos?titulo=eq.Contar%20calor%C3%ADas&select=id"))[0].id;
vale((await registros("habito", calorias)).length === h1.length + 1, "cumple el hábito de calorías una sola vez");
await d.getByRole("button", { name: "Cerrar" }).click();
await espera(async () => (await com.locator(".momento.abierta", { hasText: "Merienda" }).count()) === 1 && (await com.locator(".momento.abierta li").count()) === 3, "la comida queda abierta con lo agregado");
const n2 = (await comidas()).length;
await com.locator(".momento.abierta li", { hasText: "Galletas" }).hover(); await com.locator(".momento.abierta li", { hasText: "Galletas" }).getByRole("button").click();
await espera(async () => (await comidas()).length === n2 - 1, "× borra esa comida");
const des = en(pc, "despensa");
await des.locator(".alimento-salud", { hasText: "Pollo" }).click(); await pc.waitForTimeout(3000);
await espera(async () => (await rest(ANA, `nodos?id=eq.${pollo}&select=props`))[0].props.despensa === "Suficiente" && (await des.locator(".alimento-salud").count()) === 1, "tocar en la despensa sube su nivel");
await todas(pc, "tras usar la Dieta");

console.log("La página Salud");
const q = pc; await abrir(q); await q.locator("#dock").getByRole("button", { name: "Agregar página" }).click();
const gp = q.locator("dialog.galeria-paginas");
vale((await gp.locator("[data-id=salud] .subpaginas-ficha").innerText()) === "Subpáginas: Ejercicio · Hábitos · Dieta", "la ficha dice qué subpáginas trae");
await gp.locator("[data-id=salud]").click();
const parteDe = (n) => gp.locator(".previa-parte[aria-label='" + n + "']");
await espera(async () => (await parteDe("Ejercicio").locator("section.programado").count()) === 4 && (await parteDe("Hábitos").locator("section.programado").count()) === 3 && (await parteDe("Dieta").locator("section.programado").count()) === 5, "vista grande: cada subpágina con sus bloques");
vale((await gp.locator(".lado-pagina [role=group][aria-label=Dieta] input").count()) === 5, "y las casillas van por subpágina");
await gp.getByRole("checkbox", { name: "Despensa" }).uncheck(); vale((await parteDe("Dieta").locator("h3 small").innerText()) === "4 bloques", "al desmarcar uno, la subpágina cuenta 4");
await gp.getByRole("checkbox", { name: "Despensa" }).check();
await gp.screenshot({ path: "/fotos/previa-arriba.png" });

await q.waitForTimeout(4000); await gp.getByText("Despensa", { exact: true }).last().scrollIntoViewIfNeeded(); for (let i = 0; i < 6; i++) { await q.mouse.move(500, 500); await q.mouse.wheel(0, 900); await q.waitForTimeout(400); } await q.waitForTimeout(4000); await q.screenshot({ path: "/fotos/previa.png" });
await gp.getByRole("button", { name: "Agregar a mi web" }).click();
const tarjetas = q.locator("#pagina .con-bloque .tarjeta");
await espera(async () => (await tarjetas.count()) === 3, "tiene Ejercicio, Hábitos y Dieta", 30_000);
const puestos = q.locator(".cuerpo-pagina:visible > section.programado:not(.bloque-selector):visible");
await q.locator("#pagina .con-bloque .tarjeta", { hasText: "Dieta" }).click();
await espera(async () => (await puestos.count()) === 5, "Dieta: cinco bloques");
const pg = (t) => q.locator(".cuerpo-pagina section.programado", { hasText: t }).first().locator(".caja-bloque");
const pcal = q.locator(".cuerpo-pagina section.programado[aria-label='Calorías del día'] .caja-bloque"), pcom = q.locator(".cuerpo-pagina section.programado[aria-label='Comidas del día'] .caja-bloque");
await espera(async () => (await pcal.locator("#bloque").innerText()).includes("2.500 kcal"), "usa tus metas");
await pcal.getByRole("button", { name: "Día anterior" }).click();
await espera(async () => (await pcom.locator(".momento", { hasText: "Cena" }).innerText()).includes("1 alimento") && (await pcom.locator(".momento", { hasText: "Desayuno" }).innerText()).includes("sin registro"), "en la página los bloques también comparten el día");
await pcal.getByRole("button", { name: "Día siguiente" }).click();
await espera(async () => (await pcom.locator(".momento", { hasText: "Desayuno" }).innerText()).includes("1 alimento"), "y vuelven a hoy");
const n3 = (await comidas()).length;
await pcom.getByRole("button", { name: "Agregar al desayuno" }).click(); await d.getByRole("searchbox", { name: "Buscar alimento" }).fill("huevo"); await d.getByRole("button", { name: "Agregar Huevo" }).click();
await espera(async () => (await comidas()).length === n3 + 1, "anota desde la página"); await d.getByRole("button", { name: "Cerrar" }).click();
await espera(async () => (await pcom.locator(".momento", { hasText: "Desayuno" }).innerText()).includes("2 alimentos"), "y el bloque lo muestra");
await q.screenshot({ path: "/fotos/pagina-salud-dieta.png", fullPage: true });
vale(!q.errores.length, "sin errores en la página: " + q.errores.slice(0, 3).join(" | "));

console.log("Los nutrientes");
const gall = (await rest(ANA, "nodos?titulo=eq.Galletas%20de%20prueba%20(Marca)&select=id,props"))[0];
vale(gall.props.azucares_100g === 24.5 && gall.props.sodio_mg_100g === 310 && gall.props.fibra_100g === 0 && !("sal_100g" in gall.props), "guarda el azúcar y el sodio que trae; lo que falta no queda en cero");
const azucar = await ia(ANA, "crear_bloque", { nombre: "Azúcar", permisos: ["leer:nodos:alimento"], sitios: [], dentro: "Casa",
  codigo: 'const a = (await centro.leer("nodos:alimento")).filter((x) => x.titulo.startsWith("Galletas") || x.titulo === "Huevo"); centro.dibujar(a.map((x) => `<p>${x.titulo}: ${x.props.azucares_100g ?? "sin dato"}</p>`).join(""));' });
vale(azucar.encendido, "un bloque que lee alimentos, sin otro permiso");
await rest(ANA, "disposiciones", { method: "POST", body: JSON.stringify({ apartado: "pagina:" + CASA, columnas: [] }), headers: { prefer: "resolution=ignore-duplicates" } });
const z = await entrar(ANA, "pagina:" + CASA);
await dice(z, "Azúcar", ": 24.5"); await dice(z, "Azúcar", "Huevo: sin dato");
const ficha = async (p, id) => { await p.evaluate((x) => document.dispatchEvent(new CustomEvent("abrir-cosa", { detail: x })), id); return p.locator("dialog[open] .datos-ficha, dialog[open]").first(); };
let fi = await ficha(z, gall.id);
await espera(async () => { const t = await fi.innerText(); return t.includes("Azúcares/100g (g)") && !t.includes("Potasio") && t.includes("Agregar otro dato"); }, "la ficha muestra los que tiene y guarda el resto en «Agregar otro dato»");
await z.screenshot({ path: "/fotos/ficha-alimento.png" });
await z.getByRole("button", { name: "+ Agregar otro dato" }).click(); await z.getByRole("button", { name: /^Potasio/ }).click();
await z.keyboard.type("150"); await z.keyboard.press("Enter");
await espera(async () => (await rest(ANA, `nodos?id=eq.${gall.id}&select=props`))[0].props.potasio_mg_100g === 150, "y se agrega a mano");
const ce = await entrar(ANA, "pagina:" + CASA, { celular: true }); await ficha(ce, gall.id); await ce.waitForTimeout(1500); await ce.screenshot({ path: "/fotos/ficha-alimento-cel.png" });
vale(!z.errores.length && !ce.errores.length, "sin errores: " + [...z.errores, ...ce.errores].slice(0, 3).join(" | "));

await nav.close();
const [bien, mal] = resultado();
console.log(`${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
