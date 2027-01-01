// «Plan de hoy» como bloque, contra la de antes con los mismos datos inventados, y marcar, desmarcar, agregar y la copia.
import { readFileSync } from "node:fs";
import { ANA, CASA, entrar, espera, resultado, rest, vale, nav, ia, adentro } from "./comun.mjs";

const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Santiago" });
const mas = (n) => new Date(Date.parse(hoy + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const tipos = Object.fromEntries((await rest(ANA, "tipos?select=id,clave&owner_id=is.null")).map((t) => [t.clave, t.id]));
const nodo = async (tipo, titulo, o = {}) => (await rest(ANA, "nodos", { method: "POST", body: JSON.stringify({ tipo_id: tipos[tipo], titulo, ...o }) }))[0].id;
const tarea = (titulo, d, o = {}) => nodo("tarea", titulo, { estado: "Por hacer", fecha: d && d + "T00:00:00+00:00", ...o });
const pintar = await tarea("Pintar <la> pieza", hoy), llamar = await tarea("Llamar", mas(-2)), regar = await tarea("Sacar la basura", hoy, { props: { repeticion: "Semanal" } });
await tarea("Lo principal", hoy, { props: { prioridad_dia: hoy } }); await tarea("De ayer hecha", mas(-1), { estado: "Hecho" });
const habito = await nodo("habito", "Tomar agua", { props: { veces: 2 } });
await nodo("evento", "Clase de prueba", { fecha: hoy + "T23:30:00-03:00" });
const leer = async (id) => (await rest(ANA, `nodos?id=eq.${id}&select=estado,fecha`))[0];
const marcas = async () => (await rest(ANA, `registros?nodo_id=eq.${habito}&select=id`)).length;

const abrir = async (p) => {
  await p.goto("http://127.0.0.1:8080/#hoy"); await p.reload(); await p.waitForSelector("#hoy .w-plan-de-hoy .caja-bloque li", { timeout: 30_000 });
  await p.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); });
};
const comparar = (p) => p.evaluate(async () => {
  const v = document.querySelector("#hoy .w-plan-de-hoy"), r = v.querySelector(".caja-bloque").shadowRoot, { planDeHoy } = await import("/js/hoy.js");
  const m = (x, raiz) => { const b = x.getBoundingClientRect(); return [...raiz.querySelectorAll(".semana-anillos,.dia-anillo,.anillo-avance,.plan-cabeza h4,.plan-cabeza button,.plan li,.plan .insignia,.plan .que,.plan .caja,.plan .casilla,.en-curso")].map((e) => { const c = e.getBoundingClientRect(), s = getComputedStyle(e);
    return [e.textContent.replace(/\s+/g, ""), Math.round(c.top - b.top), Math.round(c.left - b.left), Math.round(c.width), Math.round(c.height), s.opacity, s.backgroundColor].join(" "); }).join("; "); };
  const A = m(v, r);
  const c = document.createElement("div"); c.className = v.className; c.style.cssText = v.style.cssText; v.after(c); v.style.display = "none"; planDeHoy(c)(); await new Promise((ok) => setTimeout(ok, 600));
  const B = m(c, c); c.remove(); v.style.display = ""; return [A, B];
});
const igual = ([a, b]) => { const n = /-?\d+(\.\d+)?/g, x = a.match(n) ?? [], y = b.match(n) ?? []; return a.replace(n, "#") === b.replace(n, "#") && x.every((v, i) => Math.abs(v - y[i]) <= 1); };
const pc = await entrar(ANA, CASA), cel = await entrar(ANA, CASA, { celular: true });
for (const [nombre, p] of [["PC", pc], ["celular", cel]]) {
  await abrir(p);
  await p.locator("#hoy .w-plan-de-hoy").scrollIntoViewIfNeeded();
  let x;
  await espera(async () => { x = await comparar(p); return igual(x) && x[0].includes("Llamar"); }, `${nombre}: igual que la de antes`, 20_000);
  if (!igual(x)) { const a = x[0].split("; "), b = x[1].split("; "); console.log("     difiere:", a.length, b.length, JSON.stringify(a.map((v, i) => [v, b[i]]).filter(([v, w]) => v !== w).slice(0, 5))); }
  await p.locator("#hoy .w-plan-de-hoy").screenshot({ path: `/fotos/plan-${nombre}.png` });
}
const b = pc.locator("#hoy .w-plan-de-hoy .caja-bloque body"), fila = (t) => b.locator("li", { hasText: t });
await fila("Pintar").getByRole("checkbox").click();
vale(await fila("Pintar").locator('[aria-checked="true"]').waitFor({ timeout: 270 }).then(() => true, () => false), "el ✓ se ve antes de guardar");
await espera(async () => (await leer(pintar)).estado === "Hecho", "la casilla la marca hecha");
await espera(async () => (await fila("Pintar").getAttribute("class")).includes("hecha"), "y se apaga");
vale((await b.locator("li").last().innerText()).length > 0 && (await b.locator("li.hecha").count()) >= 1, "queda entre las hechas, al final");
await fila("Pintar").getByRole("checkbox").click();
await espera(async () => (await leer(pintar)).estado !== "Hecho", "desmarcarla la devuelve");
await fila("basura").getByRole("checkbox").click();
await espera(async () => (await leer(regar)).fecha?.startsWith(mas(7)), "una que se repite salta a la semana que sigue");
await espera(async () => (await fila("basura").getByRole("checkbox").getAttribute("aria-checked")) === "true", "y aquí sigue a la vista, marcada");
await fila("Tomar agua").getByRole("checkbox").click();
await espera(async () => (await marcas()) === 1, "un hábito de dos veces anota una");
await espera(async () => (await fila("Tomar agua").getByRole("checkbox").getAttribute("aria-checked")) === "false", "y todavía no queda hecho");
await new Promise((ok) => setTimeout(ok, 1500));
vale(!(await fila("Tomar agua").getAttribute("class")).includes("hecha"), "y su tarjeta no se ve hecha a medias");
await b.getByRole("button", { name: "Agregar +" }).click();
await espera(async () => (await pc.locator("form:visible select:visible, form:visible input[type=\"date\"]:visible").count()) > 0, "«Agregar +» abre el formulario");
await pc.keyboard.press("Escape");
await fila("Llamar").hover(); await fila("Llamar").locator(".mas-cosa").click();
await espera(async () => (await pc.locator('[role="menu"]:visible').count()) > 0, "⋯ abre el menú");
await pc.keyboard.press("Escape");
const creado = await ia(ANA, "crear_bloque", { nombre: "Copia del plan", codigo: readFileSync("/repo/docs/bloques/galeria/mi-plan-de-hoy.js", "utf8"), permisos: ["leer:nodos:evento", "leer:nodos:tarea", "leer:nodos:habito", "leer:registros:habito", "cambiar:nodos:tarea", "anotar:registros:habito"], dentro: "Casa" });
vale(!!creado.bloque, `la copia se crea ${creado.error ?? ""}`);
const q = await entrar(ANA, CASA), c = adentro(q, "Copia del plan");
await c.locator("li", { hasText: "Llamar" }).getByRole("checkbox").click();
await espera(async () => (await leer(llamar)).estado === "Hecho", "copia: marca una tarea");
await c.locator("li", { hasText: "Tomar agua" }).getByRole("checkbox").click();
await espera(async () => (await marcas()) === 2, "copia: anota el hábito");
await new Promise((ok) => setTimeout(ok, 1500));
await c.locator("li", { hasText: "Tomar agua" }).getByRole("checkbox").click();
await new Promise((ok) => setTimeout(ok, 1500));
vale((await marcas()) === 2, "copia: desmarcar un hábito no borra nada");
for (const [n, p] of [["PC", pc], ["celular", cel], ["la copia", q]]) vale(!p.errores.length, `sin errores en ${n} ${p.errores.join(" | ")}`);
const [bien, mal] = resultado(); console.log(`${bien} bien, ${mal} mal`); await nav.close(); process.exit(mal ? 1 : 0);
