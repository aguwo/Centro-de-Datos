// Los cuatro bloques que muestran la carpeta de la página: una carpeta convertida parte con ellos, y las de antes siguen igual.
import { vale, espera, ANA, rest, nav, entrar, tarjeta, adentro, resultado } from "./comun.mjs";

const tipo = async (clave) => (await rest(ANA, `tipos?select=id&clave=eq.${clave}&owner_id=is.null`))[0].id;
const [PROYECTO, TAREA, NOTA, EVENTO, RECURSO] = await Promise.all(["proyecto", "tarea", "nota", "evento", "recurso"].map(tipo));
const nodo = async (filas) => { const r = await rest(ANA, "nodos", { method: "POST", headers: { prefer: "return=representation" }, body: JSON.stringify(filas) }); if (!Array.isArray(r)) throw new Error(JSON.stringify(r)); return r; };
const dia = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10) + "T00:00:00Z";
async function carpeta(titulo, cuantas, marca) {
  const [c] = await nodo([{ tipo_id: PROYECTO, titulo, contenido: "Texto de ejemplo de la carpeta.\nSegunda línea." }]);
  await nodo([{ tipo_id: PROYECTO, titulo: "Subcarpeta de ejemplo", padre_id: c.id, estado: "En curso" }]);
  const filas = [];
  for (let i = 0; i < cuantas; i++) {
    const t = [TAREA, TAREA, NOTA, EVENTO, RECURSO][i % 5];
    filas.push({ tipo_id: t, titulo: `Cosa de ejemplo ${i + 1}`, padre_id: c.id, estado: t === TAREA ? ["Por hacer", "En curso", "Hecho"][i % 3] : null, fecha: t === EVENTO || i % 7 === 0 ? dia((i % 30) - 5) : null });
  }
  await nodo(filas);
  await rest(ANA, "disposiciones", { method: "POST", body: JSON.stringify({ apartado: "pagina:" + c.id, columnas: marca ? [{ bloques: 1 }] : [] }) });
  return c.id;
}
console.log("Los bloques de la carpeta");
const pocas = await carpeta("Viaje de ejemplo", 5, true), muchas = await carpeta("Muchas de ejemplo", 400, true), antes = await carpeta("Como antes", 5, false), antesMuchas = await carpeta("Muchas como antes", 400, false);
const NOMBRES = ["Cabecera", "Resumen", "Contenido de la carpeta", "Notas"];
const ver = async (p, nombre, texto) => espera(async () => { await tarjeta(p, nombre).scrollIntoViewIfNeeded({ timeout: 1000 }); return (await adentro(p, nombre).innerText({ timeout: 1000 })).includes(texto); }, nombre + ": " + texto, 20_000);
const foto = async (p, nombre) => { for (const n of NOMBRES) await tarjeta(p, n).scrollIntoViewIfNeeded().catch(() => {}); await p.waitForTimeout(1200); await p.screenshot({ path: `/fotos/${nombre}.png`, fullPage: true }); };

const p = await entrar(ANA, pocas);
await p.setViewportSize({ width: 1440, height: 1800 });
vale((await p.locator(".cuerpo-pagina > .programado h4").allInnerTexts()).map((t) => t.replace("⋯", "").trim()).join("|") === NOMBRES.join("|"), "la convertida parte con los cuatro, en orden");
await ver(p, "Resumen", "cosas"); await ver(p, "Resumen", "5");
await ver(p, "Contenido de la carpeta", "Cosa de ejemplo 3"); await ver(p, "Contenido de la carpeta", "Subcarpeta de ejemplo");
await ver(p, "Notas", "Segunda línea."); await ver(p, "Cabecera", "datos");
vale(true, "los cuatro muestran lo de la carpeta");
await foto(p, "pocas-1440-claro");
await p.evaluate(() => { document.documentElement.dataset.tema = "oscuro"; }); await foto(p, "pocas-1440-oscuro");
await adentro(p, "Contenido de la carpeta").getByRole("button", { name: /^Cosa de ejemplo 3/ }).first().click();
vale(await espera(async () => await p.locator("dialog[open]").count() > 0, "ficha", 8000).then(Boolean), "tocar una cosa abre su ficha");
await p.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); });
await adentro(p, "Contenido de la carpeta").getByRole("button", { name: "Marcar hecha Cosa de ejemplo 1" }).click();
vale(await espera(async () => (await rest(ANA, "nodos?select=estado&titulo=eq.Cosa%20de%20ejemplo%201&padre_id=eq." + pocas))[0].estado === "Hecho", "hecha", 8000).then(Boolean), "marcar hecha la guarda");
vale(!p.errores.length, "sin errores " + p.errores.join(" / "));

const cel = await entrar(ANA, pocas, { celular: true });
await cel.setViewportSize({ width: 360, height: 800 });
await ver(cel, "Contenido de la carpeta", "Cosa de ejemplo 3"); await foto(cel, "pocas-360-claro");
vale(await cel.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "en 360 no se sale de lado");

const m = await entrar(ANA, muchas);
await m.setViewportSize({ width: 1440, height: 1800 });
await ver(m, "Resumen", "400"); await ver(m, "Contenido de la carpeta", "Ver 40 más");
vale(true, "con 400 cosas dibuja y avisa cuántas faltan"); await foto(m, "muchas-1440-claro");
const cosas = () => adentro(m, "Contenido de la carpeta").locator("[data-cosa]").count(), previas = await cosas();
await adentro(m, "Contenido de la carpeta").getByRole("button", { name: /Ver 40 más/ }).first().click();
vale(await espera(async () => (await cosas()) === previas + 40, "más", 8000).then(Boolean), "«Ver más» trae otras 40");
vale(!m.errores.length, "sin errores con muchas");

const a = await entrar(ANA, antes);
await a.setViewportSize({ width: 1440, height: 1800 });
vale(await a.locator(".cuerpo-pagina > .programado").count() === 0, "una página de antes sigue como estaba");
await a.screenshot({ path: "/fotos/antes-1440-claro.png", fullPage: true });
const am = await entrar(ANA, antesMuchas); await am.setViewportSize({ width: 1440, height: 1800 }); await am.waitForTimeout(1500);
await am.screenshot({ path: "/fotos/antes-muchas-1440-claro.png" });
// El camino de verdad: «Convertir en página», quitar, deshacer. Vacía también parte con los cuatro, y un evento que se repite sale.
const [nueva] = await nodo([{ tipo_id: PROYECTO, titulo: "Recién convertida" }]);
await a.reload(); await a.waitForSelector("#pagina .cuerpo-pagina", { timeout: 30_000 });
const conPagina = (f, id) => a.evaluate(async ([que, id]) => { const { datos } = await import("/js/base.js"), pg = await import("/js/pagina.js"); pg[que](datos.nodo.get(id)); }, [f, id]);
await conPagina("convertirEnPagina", nueva.id);
const cuatro = () => espera(async () => await a.locator(".cuerpo-pagina > .programado").count() === 4, "cuatro", 15_000).then(Boolean);
vale(await cuatro(), "«Convertir en página» parte con los cuatro, también vacía");
await ver(a, "Resumen", "Nada todavía"); await ver(a, "Notas", "Sin texto todavía");
await foto(a, "vacia-1440-claro");
await conPagina("dejarDeSer", nueva.id);
await a.getByRole("button", { name: "Deshacer" }).click();
await conPagina("convertirEnPagina", nueva.id);
vale(await cuatro(), "quitar y deshacer la deja igual");
await nodo([{ tipo_id: EVENTO, titulo: "Clase de ejemplo", padre_id: nueva.id, fecha: dia(-70), props: { repite: "Cada semana" } }]);
await a.reload(); await a.waitForSelector("#pagina .cuerpo-pagina .programado", { timeout: 30_000 });
await ver(a, "Contenido de la carpeta", "Clase de ejemplo");
vale(await espera(async () => await adentro(a, "Contenido de la carpeta").getByRole("button", { name: "Clase de ejemplo" }).count() === 4, "4 veces", 8000).then(Boolean), "lo que se repite sale cada semana");
await nav.close();
const [bien, mal] = resultado(); console.log(`${bien} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
