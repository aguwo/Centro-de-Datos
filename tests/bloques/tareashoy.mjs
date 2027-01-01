// «Tareas de hoy» como bloque, contra la de antes con los mismos datos inventados, y sus botones.
import { readFileSync } from "node:fs";
import { ANA, BETO, CASA, entrar, espera, resultado, rest, vale, nav, ia, adentro } from "./comun.mjs";

const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Santiago" });
const mas = (n) => new Date(Date.parse(hoy + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const tipos = Object.fromEntries((await rest(ANA, "tipos?select=id,clave&owner_id=is.null")).map((t) => [t.clave, t.id]));
const nodo = async (tipo, titulo, o = {}) => (await rest(ANA, "nodos", { method: "POST", body: JSON.stringify({ tipo_id: tipos[tipo], titulo, ...o }) }))[0].id;
const ramo = await nodo("proyecto", "Casa <nueva>");
const tarea = (titulo, d, o = {}) => nodo("tarea", titulo, { estado: "Por hacer", fecha: d && d + "T00:00:00+00:00", ...o });
const pintar = await tarea("Pintar <la> pieza", hoy, { padre_id: ramo }), llamar = await tarea("Llamar", mas(-2)), pagar = await tarea("Pagar la luz", mas(-1));
await tarea("Lo principal", hoy, { props: { prioridad_dia: hoy } }); await tarea("Sin fecha", null);
const leer = async (id) => (await rest(ANA, `nodos?id=eq.${id}&select=estado,fecha,props,archivado`))[0];

const abrir = async (p) => {
  await p.goto("http://127.0.0.1:8080/#hoy"); await p.reload(); await p.waitForSelector("#hoy .w-plan-de-hoy, #hoy .w-tareas-de-hoy", { timeout: 30_000, state: "attached" });
  await p.evaluate(async () => { const a = await import("/js/apartados.js"), w = await import("/js/widgets.js"); w.selectorDeVistas(a.APARTADOS.find((x) => x.id === "hoy"), () => {}).children[1].click(); for (const d of document.querySelectorAll("dialog[open]")) d.close(); });
  await p.reload(); await p.waitForSelector("#hoy .w-tareas-de-hoy .caja-bloque", { timeout: 30_000 });
  await p.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); });
};
const comparar = (p) => p.evaluate(async () => {
  const v = document.querySelector("#hoy .w-tareas-de-hoy"), r = v.querySelector(".caja-bloque").shadowRoot, { tareasDeHoy } = await import("/js/hoy.js");
  const m = (x, raiz) => { const b = x.getBoundingClientRect(); return [...raiz.querySelectorAll(".prioridades,h4,li,.pista")].map((e) => { const c = e.getBoundingClientRect(); return [e.tagName, e.textContent.replace(/\s+/g, ""), Math.round(c.top - b.top), Math.round(c.left - b.left), Math.round(c.width), Math.round(c.height)].join(" "); }).join("; ") + " | " + (x.querySelector(":scope > h3")?.innerText ?? ""); };
  const A = m(v, r);
  const c = document.createElement("div"), t = document.createElement("h3"); c.className = v.className; c.style.cssText = v.style.cssText; c.sub = document.createElement("small"); t.append("Tareas de hoy", c.sub); c.append(t);
  v.after(c); v.style.display = "none"; tareasDeHoy(c)(); await new Promise((ok) => setTimeout(ok, 500));
  const B = m(c, c); c.remove(); v.style.display = ""; return [A, B];
});
const pc = await entrar(ANA, CASA), cel = await entrar(ANA, CASA, { celular: true });
for (const [nombre, p] of [["PC", pc], ["celular", cel]]) {
  await abrir(p);
  await p.locator("#hoy .w-tareas-de-hoy").scrollIntoViewIfNeeded();
  let x;
  await espera(async () => { x = await comparar(p); return x[0] === x[1] && x[0].includes("Llamar"); }, `${nombre}: igual que la de antes`, 20_000);
  if (x[0] !== x[1]) console.log("     bloque:", x[0], "\n     antes: ", x[1]);
  await p.locator("#hoy .w-tareas-de-hoy").screenshot({ path: `/fotos/tareas-${nombre}.png` });
}
const b = pc.locator("#hoy .w-tareas-de-hoy .caja-bloque body"), fila = (t) => b.locator("li", { hasText: t });
await fila("Pintar").getByRole("checkbox").click();
await espera(async () => (await leer(pintar)).estado === "Hecho", "la casilla la marca hecha");
await fila("Llamar").locator(".estrella").click();
await espera(async () => (await leer(llamar)).props?.prioridad_dia === hoy, "la ☆ la hace prioridad");
await fila("Pagar").hover(); await fila("Pagar").getByRole("button", { name: "Mañana" }).click();
await espera(async () => (await leer(pagar)).fecha?.startsWith(mas(1)), "«Mañana» la mueve");
await fila("Llamar").hover(); await fila("Llamar").locator(".mas-cosa").click();
await espera(async () => (await pc.locator('[role="menu"]:visible').count()) > 0, "⋯ abre el menú de la tarea");
await pc.keyboard.press("Escape");
await fila("Lo principal").locator(".nombre").click();
await espera(async () => (await pc.locator("dialog[open], .panel:visible").count()) > 0, "tocar el nombre abre su panel");
for (const [n, p] of [["PC", pc], ["celular", cel]]) vale(!p.errores.length, `sin errores en ${n} ${p.errores.join(" | ")}`);
// La copia en una página tuya: sus botones también valen, y no trae lo compartido que le toca a otra persona.
const ajena = await tarea("Le toca a otra persona", hoy, { padre_id: "a0000000-0000-0000-0000-000000000004", asignado_a: BETO });
vale(!!ajena, "hay una tarea compartida asignada a otra persona");
const uno = await tarea("De la copia", mas(-1));
const creado = await ia(ANA, "crear_bloque", { nombre: "Copia de tareas", codigo: readFileSync("/repo/docs/bloques/galeria/mis-tareas-de-hoy.js", "utf8"), permisos: ["leer:nodos:tarea", "cambiar:nodos:tarea"], dentro: "Casa" });
vale(!!creado.bloque, `la copia se crea ${creado.error ?? ""}`);
const q = await entrar(ANA, CASA), c = adentro(q, "Copia de tareas"), de = (t) => c.locator("li", { hasText: t });
await de("De la copia").waitFor({ timeout: 30_000 });
vale((await de("Le toca a otra persona").count()) === 0, "la copia no muestra lo que le toca a otra persona");
await de("De la copia").locator(".estrella").click();
await espera(async () => (await leer(uno)).props?.prioridad_dia === hoy, "copia: la ☆ funciona");
await de("De la copia").locator(".estrella").click();
await espera(async () => !(await leer(uno)).props?.prioridad_dia, "copia: y se quita");
await de("De la copia").hover(); await de("De la copia").getByRole("button", { name: "Hoy", exact: true }).click();
await espera(async () => (await leer(uno)).fecha?.startsWith(hoy), "copia: «Hoy» la mueve");
vale(!q.errores.length, `sin errores en la copia ${q.errores.join(" | ")}`);
const [bien, mal] = resultado(); console.log(`${bien} bien, ${mal} mal`); await nav.close(); process.exit(mal ? 1 : 0);
