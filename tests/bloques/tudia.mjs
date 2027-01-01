// «Tu día» como bloque, contra la de antes con los mismos datos inventados: dibujo, soltar, mover y la copia en una página.
import { ANA, BETO, CASA, entrar, espera, resultado, rest, vale, nav, ia, adentro } from "./comun.mjs";

const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Santiago" });
const ahora = Number(new Date().toLocaleString("en-GB", { timeZone: "America/Santiago", hour: "2-digit", hourCycle: "h23" }));
const h = Math.min(ahora, 18), dd = (n) => String(n).padStart(2, "0"), a = (n) => `${hoy}T${dd(n)}:00:00-03:00`;
const tipos = Object.fromEntries((await rest(ANA, "tipos?select=id,clave&owner_id=is.null")).map((t) => [t.clave, t.id]));
const nodo = async (tipo, titulo, o = {}) => (await rest(ANA, "nodos", { method: "POST", body: JSON.stringify({ tipo_id: tipos[tipo], titulo, ...o }) }))[0].id;
const leer = async (id) => (await rest(ANA, `nodos?id=eq.${id}&select=fecha,props`))[0];
const horaDe = async (id) => { const f = (await leer(id)).fecha; return f && Number(new Date(f).toLocaleString("en-GB", { timeZone: "America/Santiago", hour: "2-digit", hourCycle: "h23" })); };
const clase = await nodo("evento", "Clase <de> prueba", { fecha: a(h + 1), props: { fecha_fin: a(h + 3), repite: "semana" } });
const prueba = await nodo("evento", "Una reunión", { fecha: a(h + 2) });
const pintar = await nodo("tarea", "Pintar la pieza", { estado: "Por hacer", fecha: hoy + "T00:00:00+00:00" });

const abrir = async (p) => {
  await p.goto("http://127.0.0.1:8080/#hoy"); await p.reload(); await p.waitForSelector("#hoy .w-plan-de-hoy, #hoy .w-tu-dia", { timeout: 30_000, state: "attached" });
  await p.evaluate(async () => { const a = await import("/js/apartados.js"), w = await import("/js/widgets.js"); w.selectorDeVistas(a.APARTADOS.find((x) => x.id === "hoy"), () => {}).children[1].click(); for (const d of document.querySelectorAll("dialog[open]")) d.close(); });
  await p.reload(); await p.waitForSelector("#hoy .w-tu-dia .caja-bloque .bloque", { timeout: 30_000 });
  await p.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); });
};
const comparar = (p) => p.evaluate(async () => {
  const v = document.querySelector("#hoy .w-tu-dia"), r = v.querySelector(".caja-bloque").shadowRoot, { tuDia } = await import("/js/hoy.js");
  const m = (x, raiz) => { const b = x.getBoundingClientRect(); return [...raiz.querySelectorAll(".agenda-cuerpo,.dia,.horas .hora,button.bloque,.ahora")].map((e) => { const c = e.getBoundingClientRect(), s = getComputedStyle(e);
    return [e.className.replace(" arrastrable", ""), e.textContent.replace(/\s+/g, ""), Math.round(c.top - b.top), Math.round(c.left - b.left), Math.round(c.width), Math.round(c.height), s.backgroundColor, s.fontSize].join(" "); }).join("; ") + " | " + x.querySelector(":scope > h3")?.innerText; };
  const A = m(v, r);
  const c = document.createElement("div"), t = document.createElement("h3"); c.className = v.className; c.style.cssText = v.style.cssText; c.sub = document.createElement("small"); t.append("Tu día", c.sub); c.append(t);
  v.after(c); v.style.display = "none"; tuDia(c)(); await new Promise((ok) => setTimeout(ok, 500));
  const B = m(c, c); c.remove(); v.style.display = ""; return [A, B];
});
const pc = await entrar(ANA, CASA), cel = await entrar(ANA, CASA, { celular: true });
for (const [nombre, p] of [["PC", pc], ["celular", cel]]) {
  await abrir(p);
  await p.locator("#hoy .w-tu-dia").scrollIntoViewIfNeeded();
  let x;
  // Con la escala del escritorio las medidas caen en medios píxeles: se aceptan diferencias de 1.
  const igual = ([a, b]) => { const n = /-?\d+(\.\d+)?/g, x = a.match(n) ?? [], y = b.match(n) ?? []; return a.replace(n, "#") === b.replace(n, "#") && x.every((v, i) => Math.abs(v - y[i]) <= 1); };
  await espera(async () => { x = await comparar(p); return igual(x) && x[0].includes("Clase"); }, `${nombre}: igual que la de antes`, 20_000);
  if (!igual(x)) console.log("     bloque:", x[0], "\n     antes: ", x[1]);
  await p.locator("#hoy .w-tu-dia").screenshot({ path: `/fotos/tudia-${nombre}.png` });
}
// Mover lo que ya está, con el puntero: 44 px más abajo es una hora después.
const bajar = async (p, bloque, px) => {
  await bloque.scrollIntoViewIfNeeded();
  const c = await bloque.boundingBox();
  await p.mouse.move(c.x + 30, c.y + 8); await p.mouse.down(); await p.mouse.move(c.x + 30, c.y + 20, { steps: 3 }); await p.mouse.move(c.x + 30, c.y + 8 + px, { steps: 8 }); await p.mouse.up();
};
const b = pc.locator("#hoy .w-tu-dia .caja-bloque");
await bajar(pc, b.locator("button.bloque", { hasText: "Una reunión" }), 44);
await espera(async () => (await horaDe(prueba)) === h + 3, "arrastrar un evento lo pasa una hora después");
await bajar(pc, b.locator("button.bloque", { hasText: "Clase" }), 44);
await espera(async () => (await horaDe(clase)) === h + 2, "arrastrar la clase que se repite también (como antes)");
vale((await pc.locator("dialog.flotante[open], #panel:visible").count()) === 0, "soltar no abre nada");
await bajar(pc, b.locator("button.bloque", { hasText: "Una reunión" }), -44);
await espera(async () => (await horaDe(prueba)) === h + 2, "y de vuelta a su hora de antes (el mismo botón, otra vez)");
// De «Tareas de hoy» (bloque) a «Tu día» (bloque), con arrastre de verdad.
const fila = pc.locator("#hoy .w-tareas-de-hoy .caja-bloque li", { hasText: "Pintar" });
await fila.scrollIntoViewIfNeeded();
await fila.dragTo(b.locator(".dia"), { sourcePosition: { x: 120, y: 12 }, targetPosition: { x: 100, y: 10 } });
await espera(async () => (await horaDe(pintar)) === ahora, "una tarea arrastrada desde «Tareas de hoy» queda a esa hora");
await b.locator("button.bloque", { hasText: "Una reunión" }).click();
await espera(async () => (await pc.locator("dialog[open], .panel:visible").count()) > 0, "tocar un bloque abre su panel");

// La copia en una página tuya: mueve lo tuyo y no trae lo compartido que le toca a otra persona.
await nodo("tarea", "Le toca a otra persona", { estado: "Por hacer", fecha: a(h + 1), padre_id: "a0000000-0000-0000-0000-000000000004", asignado_a: BETO });
const suya = await nodo("evento", "De la copia", { fecha: a(h + 4) });
const { readFileSync } = await import("node:fs");
const creado = await ia(ANA, "crear_bloque", { nombre: "Copia del día", codigo: readFileSync("/repo/docs/bloques/galeria/mi-dia-por-horas.js", "utf8"), permisos: ["leer:nodos:evento", "leer:nodos:tarea", "cambiar:nodos:tarea", "cambiar:nodos:evento"], dentro: "Casa" });
vale(!!creado.bloque, `la copia se crea ${creado.error ?? ""}`);
const q = await entrar(ANA, CASA), c = adentro(q, "Copia del día"), suyo = c.locator("button.bloque", { hasText: "De la copia" });
await suyo.waitFor({ timeout: 30_000 });
vale((await c.locator("button.bloque", { hasText: "otra persona" }).count()) === 0, "la copia no muestra lo que le toca a otra persona");
await bajar(q, suyo, 44);
await espera(async () => (await horaDe(suya)) === h + 5, "copia: arrastrar mueve");
await abrir(cel);
const bc = cel.locator("#hoy .w-tu-dia .caja-bloque button.bloque", { hasText: "Una reunión" });
await bc.scrollIntoViewIfNeeded();
const cdp = await cel.context().newCDPSession(cel), cj = await bc.boundingBox(), px = cj.x + 30, py = cj.y + 8, antesH = await horaDe(prueba);
const toque = (type, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: y === undefined ? [] : [{ x: px, y }] });
const alto = await bc.evaluate((x) => x.closest(".dia").getBoundingClientRect().height / (24 - x.closest(".dia").dataset.desde));
await toque("touchStart", py); await new Promise((ok) => setTimeout(ok, 800));
vale((await cel.locator('[role="menu"]:visible').count()) === 0, "con el dedo apretado no sale el menú antes de arrastrar");
for (let i = 1; i <= 8; i++) await toque("touchMove", py + (alto * i) / 8);
await toque("touchEnd");
await espera(async () => (await horaDe(prueba)) === antesH + 1, "con el dedo también se mueve");
// El calendario usa el mismo arrastre: sigue moviendo.
await pc.goto("http://127.0.0.1:8080/#hoy"); await pc.reload(); await pc.locator('[data-cajon="calendario"]:visible').first().click();
const cal = pc.locator("#cal-cuerpo button.bloque", { hasText: "Una reunión" }).first();
await cal.waitFor({ timeout: 30_000 });
await pc.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); });
await new Promise((ok) => setTimeout(ok, 1500)); // el cajón entra deslizándose
const antesCal = await horaDe(prueba);
const altoCal = await cal.evaluate((x) => parseFloat(getComputedStyle(x.closest(".agenda-cuerpo")).getPropertyValue("--alto")) * x.closest(".dia").getBoundingClientRect().height / x.closest(".dia").offsetHeight);
await bajar(pc, cal, altoCal);
await espera(async () => (await horaDe(prueba)) === antesCal + 1, "en el calendario se sigue moviendo");
for (const [n, p] of [["PC", pc], ["celular", cel], ["la copia", q]]) vale(!p.errores.length, `sin errores en ${n} ${p.errores.join(" | ")}`);
const [bien, mal] = resultado(); console.log(`${bien} bien, ${mal} mal`); await nav.close(); process.exit(mal ? 1 : 0);
