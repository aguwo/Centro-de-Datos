// Las ventanas de Esta semana como bloques, cada una contra la de antes con los mismos datos, lo que se hace en ellas y la
// página de la galería. Los datos son inventados.
import { ANA, CASA, entrar, espera, resultado, rest, vale, nav } from "./comun.mjs";

const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Santiago" });
const mas = (n) => new Date(Date.parse(hoy + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const lunes = mas(-((new Date(hoy + "T12:00:00Z").getUTCDay() + 6) % 7));
const dia = (n) => new Date(Date.parse(lunes + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const tipos = Object.fromEntries((await rest(ANA, "tipos?select=id,clave&owner_id=is.null")).map((t) => [t.clave, t.id]));
const nodo = async (tipo, titulo, o = {}) => { const r = await rest(ANA, "nodos", { method: "POST", body: JSON.stringify({ tipo_id: tipos[tipo], titulo, ...o }) }); if (!r[0]) throw new Error(JSON.stringify(r)); return r[0].id; };
const leer = async (id) => (await rest(ANA, `nodos?id=eq.${id}&select=estado,fecha`))[0];
const hora = (d, h) => `${d}T${h}:00:00-03:00`, sinHora = (d) => d + "T00:00:00+00:00";

const VENTANAS = [["lo-importante", "loImportante", "semana"], ["dias", "diasDeLaSemana", "semana"], ["plantas", "plantasConSed", "plantas", "Plantas con sed"]];
// Textos (sin los dibujos), colores puestos, anchos de la barra de carga y clases.
const retrato = `(x) => { const t = []; const anda = (y) => { for (const z of y.childNodes) { if (z.nodeType === 3 && z.data.trim()) t.push(z.data.trim()); else if (z.nodeType === 1 && !["style", "STYLE", "svg"].includes(z.localName)) anda(z); } }; anda(x);
  const q = (s, f) => [...x.querySelectorAll(s)].map(f).join(",");
  return [t.join(" ").replace(/\\s+/g, ""), q(".carga > i", (e) => e.style.width), q('[style*="--c"]', (e) => e.style.getPropertyValue("--c")), q(".carga", (e) => e.className), q(".dia-semana", (e) => e.className.replace("dia-semana", "").trim()), q(".tarjeta-semana", (e) => e.className), q(".habito-rapido, .planta", (e) => e.getAttribute("aria-pressed"))].join("§"); }`;
const comparar = (p, w, fn, modulo, titulo, dejar = false) => p.evaluate(`(async () => {
  const f = await import("/js/${modulo}.js"), retrato = ${retrato}, v = document.querySelector("#semana .w-${w}"), raiz = v.querySelector(".caja-bloque")?.shadowRoot.getElementById("bloque");
  if (!raiz) return ["sin bloque", ""];
  document.getElementById("fija")?.remove();
  const c = document.createElement("div"), h = v.querySelector(":scope > h3"); c.className = v.className + (${JSON.stringify(w)} === "lo-importante" ? " franja-semana" : ""); c.id = "fija"; c.style.width = v.getBoundingClientRect().width + "px"; c.style.flex = "none";
  if (${JSON.stringify(!!titulo)}) { const t = document.createElement("h3"); t.append(${JSON.stringify(titulo ?? "")}, c.sub = document.createElement("small")); c.append(t); }
  v.after(c); const ctx = { barra: document.createElement("div"), cambiar() {} }; f.${fn}(c, ctx)();
  const sinCabeza = c.cloneNode(true); sinCabeza.querySelector(":scope > h3")?.remove();
  const res = [retrato(raiz), retrato(sinCabeza), h ? h.textContent : "", c.querySelector(":scope > h3")?.textContent ?? ""];
  if (!${dejar}) c.remove();
  return res;
})()`);
const en = (p, w) => p.locator(`#semana .w-${w} .caja-bloque body`);
const abrir = async (p) => { await p.goto("http://127.0.0.1:8080/#semana"); await p.reload(); await p.waitForSelector("#semana .w-dias .caja-bloque", { timeout: 30_000 }); await p.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); }); };
const todas = async (p, que) => { for (const [w, fn, m, titulo] of VENTANAS) {
  await p.locator(`#semana .w-${w}`).scrollIntoViewIfNeeded(); let x;
  await espera(async () => { x = await comparar(p, w, fn, m, titulo); return x[0] === x[1] && x[2] === x[3] && x[0].length > 10; }, `${w}: igual que la de antes (${que})`, 15_000);
  if (x[0] !== x[1] || x[2] !== x[3]) console.log("     bloque:", x[0].slice(0, 700), x[2], "\n     antes: ", x[1].slice(0, 700), x[3]);
} };
const arriba = (p) => p.evaluate(() => { for (const e of [document.scrollingElement, ...document.querySelectorAll("#semana, #semana *:not(.caja-bloque)")]) if (e.scrollTop) e.scrollTop = 0; });
const fotos = async (p, nombre) => { for (const [w, fn, m, titulo] of VENTANAS) {
  const v = p.locator(`#semana .w-${w}:not(#fija)`); await v.scrollIntoViewIfNeeded(); await p.waitForTimeout(700); await comparar(p, w, fn, m, titulo, true); await p.waitForTimeout(300);
  await v.screenshot({ path: `/fotos/${w}-${nombre}-bloque.png` }); await p.locator("#fija").screenshot({ path: `/fotos/${w}-${nombre}-fija.png` }); await p.evaluate(() => document.getElementById("fija").remove());
} await arriba(p); await p.waitForTimeout(600); await p.screenshot({ path: `/fotos/semana-${nombre}.png` }); };

const ramo = await nodo("proyecto", "Huerto <grande>");
await nodo("evento", "Certamen de prueba", { fecha: hora(dia(4), "10"), props: { peso: 30 }, padre_id: ramo });
await nodo("evento", "Feria", { fecha: sinHora(dia(5)) });
await nodo("evento", "Clase Inglés (lunes)", { fecha: hora(dia(-14), "08"), props: { repite: "Cada semana", fecha_fin: hora(dia(-14), "10") } });
for (let i = 0; i < 4; i++) await nodo("evento", "Entrega " + i, { fecha: sinHora(dia(8 + i)), props: { peso: 5 + i } });
const semanal = await nodo("tarea", "Regar el huerto", { fecha: sinHora(dia(2)), estado: "Por hacer", props: { repeticion: "Semanal" } });
const simple = await nodo("tarea", "Llamar <ya>", { fecha: hora(dia(1), "15"), estado: "Por hacer", padre_id: ramo });
await nodo("tarea", "Vieja", { fecha: sinHora(mas(-9)), estado: "Por hacer" });
await nodo("tarea", "Sin fecha", { estado: "Por hacer" });
await nodo("tarea", "Ya hecha", { fecha: sinHora(dia(1)), estado: "Hecho" });
const planta = await nodo("planta", "Albahaca", { props: { aguanta_dias: 3 } });
await nodo("planta", "Seca", { props: { aguanta_dias: 3, salud: "Q.E.P.D." } });

const pc = await entrar(ANA, CASA), cel = await entrar(ANA, CASA, { celular: true });
// «antes»: con el widgets.js de main puesto a mano, solo las fotos de cómo era.
if (process.env.PARTE === "antes") {
  for (const [p, n] of [[pc, "PC"], [cel, "celular"]]) { await p.goto("http://127.0.0.1:8080/#semana"); await p.reload(); await p.waitForSelector("#semana .w-dias .dia-semana", { timeout: 30_000 }); await p.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); }); await p.waitForTimeout(1500); await p.screenshot({ path: `/fotos/antes-${n}.png` }); }
  await nav.close(); process.exit(0);
}
await abrir(pc); await abrir(cel);
console.log("Contra las de antes");
await todas(pc, "PC"); await todas(cel, "celular");
await fotos(pc, "PC"); await fotos(cel, "celular");
await pc.evaluate(() => { document.documentElement.dataset.tema = "oscuro"; }); await pc.waitForTimeout(400); await fotos(pc, "oscuro");
await pc.evaluate(() => { document.documentElement.dataset.tema = "claro"; });

console.log("Lo que se hace en ellas"); 
const barra = pc.locator("#semana .barra-apartado");
vale((await barra.innerText()).includes("Esta semana") && !(await en(pc, "dias").locator(".mover-semana").count()), "la barra la dibuja la web, una sola vez");
await barra.getByRole("button", { name: "Semana siguiente" }).click();
await espera(async () => (await en(pc, "dias").innerText()).includes("Entrega 0") && (await en(pc, "lo-importante").innerText()).includes("Entrega"), "› cambia la semana en la franja y en los días");
await todas(pc, "semana siguiente");
await barra.getByRole("button", { name: "La semana siguiente" }).click();
await en(pc, "dias").locator(".tarea-dia", { hasText: "Regar el huerto" }).getByRole("button").click();
await espera(async () => { const t = await leer(semanal); return t.estado === "Por hacer" && t.fecha.slice(0, 10) === dia(9); }, "marcar una que se repite salta a la próxima");
await en(pc, "dias").locator(".tarea-dia", { hasText: "Llamar" }).getByRole("button").click();
await espera(async () => (await leer(simple)).estado === "Hecho", "marcar una tarea la deja hecha");
await en(pc, "lo-importante").locator(".principal").click(); await pc.waitForTimeout(1500);
await espera(async () => await pc.evaluate(() => [...document.querySelectorAll("dialog[open]")].some((d) => (d.innerText + [...d.querySelectorAll("input, textarea")].map((x) => x.value).join(" ")).includes("Certamen de prueba"))), "tocar la tarjeta abre su panel");
await pc.keyboard.press("Escape");
// Un clic de verdad en su centro: en el escritorio infinito, el «desplazar hasta verlo» de Playwright mueve el lienzo.
const regar = async () => { await pc.waitForTimeout(800); const b = await en(pc, "plantas").getByRole("button", { name: "Albahaca" }).boundingBox(); await pc.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
const riegos = () => rest(ANA, `registros?clase=eq.riego&nodo_id=eq.${planta}&select=id`);
await regar();
await espera(async () => (await riegos()).length === 1, "tocar la planta anota el riego");
await espera(async () => (await en(pc, "plantas").locator('[aria-pressed="true"]').count()) === 1, "y queda marcada");
await regar();
await espera(async () => (await riegos()).length === 0, "tocarla de nuevo borra el de hoy");
await espera(async () => (await en(pc, "plantas").locator('[aria-pressed="false"]').count()) === 1, "y queda desmarcada");
await rest(ANA, `nodos?id=eq.${ramo}`, { method: "PATCH", body: JSON.stringify({ titulo: "Huerto chico" }) });
await pc.evaluate(() => import("/js/base.js").then((m) => m.recargar()));
await espera(async () => (await en(pc, "dias").innerText()).includes("Huerto chico"), "renombrar el proyecto se ve en los días", 20_000);
await barra.getByRole("button", { name: "Semana anterior" }).click();
await espera(async () => (await en(pc, "dias").innerText()).includes("Libre") && (await barra.innerText()).includes("La semana pasada"), "semana pasada");
await todas(pc, "semana pasada");
await barra.getByRole("button", { name: "La semana pasada" }).click();
await en(pc, "dias").locator(".unico", { hasText: "Certamen" }).click({ button: "right" });
vale(await espera(async () => (await pc.locator(".menu-contextual").count()) > 0, "clic derecho en un evento abre su menú"), "menú");
await pc.keyboard.press("Escape");

console.log("La página de la galería");
await pc.locator("#dock").getByRole("button", { name: "Agregar página" }).click();
const gp = pc.locator("dialog.galeria-paginas"), boton = gp.getByRole("button", { name: "Agregar a mi web" });
await gp.getByRole("button", { name: "Esta semana" }).first().click();
await espera(async () => !(await boton.isDisabled()), "se puede agregar");
await boton.click(); await gp.waitFor({ state: "hidden" });
const tarjetas = pc.locator("#pagina .cuerpo-pagina > .programado"), dentro = (i) => tarjetas.nth(i).locator(".caja-bloque body").innerText({ timeout: 1000 });
await espera(async () => (await tarjetas.count()) === 3 && (await dentro(1)).includes("Esta semana") && (await dentro(0)).includes("Certamen de prueba"), "la página trae sus tres bloques, con la barra dentro de los días");
await pc.locator("#pagina").getByRole("button", { name: "Semana siguiente" }).click();
await espera(async () => (await dentro(1)).includes("Entrega 0") && (await dentro(0)).includes("Entrega"), "y › cambia los dos bloques");
await pc.evaluate(() => { location.hash = "semana"; });
await espera(async () => (await barra.innerText()).includes("La semana siguiente") && (await en(pc, "dias").innerText()).includes("Entrega 0"), "al volver a Esta semana, la barra y los días dicen la misma semana");
await pc.waitForTimeout(4000);
await pc.screenshot({ path: "/fotos/pagina-PC.png" });
vale(!(await pc.getByText("Algo falló en la web").count()) && !(await cel.getByText("Algo falló en la web").count()), "sin el aviso de que algo falló");
for (const [n, p] of [["PC", pc], ["celular", cel]]) vale(!p.errores.length, `sin errores en ${n} ${p.errores.join(" | ")}`);
const [bien, mal] = resultado(); console.log(`${bien} bien, ${mal} mal`); await nav.close(); process.exit(mal ? 1 : 0);
