// Las ventanas de ejercicio y hábitos de Salud como bloques, cada una contra la de antes con los mismos datos, y lo que se
// hace en ellas (marcar, pesar, terminar un entreno). Los datos son inventados.
import { ANA, CASA, entrar, espera, resultado, rest, vale, nav } from "./comun.mjs";

const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Santiago" });
const mas = (n) => new Date(Date.parse(hoy + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const tipos = Object.fromEntries((await rest(ANA, "tipos?select=id,clave&owner_id=is.null")).map((t) => [t.clave, t.id]));
const nodo = async (tipo, titulo, props = {}, o = {}) => { const r = await rest(ANA, "nodos", { method: "POST", body: JSON.stringify({ tipo_id: tipos[tipo], titulo, props, ...o }) }); if (!r[0]) throw new Error(JSON.stringify(r)); return r[0].id; };
const anotar = (filas) => rest(ANA, "registros", { method: "POST", body: JSON.stringify(filas) });
const r = (clase, nodo_id, d, o = {}) => ({ owner_id: ANA, clase, titulo: "x", valor: null, unidad: null, fecha: `${d}T12:00:00-03:00`, nodo_id, props: {}, ...o });
const registros = (clase, id) => rest(ANA, `registros?clase=eq.${clase}&nodo_id=eq.${id}&select=valor,unidad,titulo,props,fecha&order=creado_en`);

const VENTANAS = [["semana-entreno", "semanaEntreno", "Esta semana", "Ejercicio"], ["constancia-entreno", "constanciaEntreno", "Constancia", "Ejercicio"], ["rutina", "rutina", "Rutina", "Ejercicio"], ["peso", "peso", "", "Ejercicio"],
  ["habitos-hoy", "habitosHoy", "Hábitos de hoy", "Hábitos"], ["cada-habito", "cadaHabito", "Cada hábito", "Hábitos"], ["por-dia", "porDiaDeSemana", "Por día de la semana", "Hábitos"]];
// Lo que se lee y lo que se dibuja: textos, puntos de los gráficos, rayas, cuadritos, casillas y campos.
const retrato = `(x) => { const t = []; const anda = (y) => { for (const z of y.childNodes) { if (z.nodeType === 3 && z.data.trim()) t.push(z.data.trim()); else if (z.nodeType === 1 && !["style", "STYLE", "svg"].includes(z.localName)) anda(z); } }; anda(x);
  const q = (s, f) => [...x.querySelectorAll(s)].map(f).join(",");
  return [t.join(" ").replace(/\\s+/g, ""), q("polyline", (e) => e.getAttribute("points")), q(".rayas i", (e) => e.className[0] ?? "-"), q(".celda", (e) => e.className), q(".barra-dia i", (e) => e.style.height), q("input", (e) => e.type === "checkbox" ? e.checked : e.value), q('[aria-pressed="true"]', (e) => e.textContent.trim()), q(".check", (e) => e.textContent)].join("§"); }`;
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

await nav.close();
const [bien, mal] = resultado();
console.log(`${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
