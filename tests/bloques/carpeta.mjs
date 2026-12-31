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
// «Propiedades» (clic derecho), en oscuro y del tamaño de un PC chico y de un S21.
const props = async (q, nombre, archivo) => {
  await q.evaluate(() => { document.documentElement.dataset.tema = "oscuro"; });
  await tarjeta(q, nombre).scrollIntoViewIfNeeded(); await tarjeta(q, nombre).getByRole("button", { name: /^Opciones de/ }).click();
  await q.getByRole("menuitem", { name: "Propiedades" }).click(); await q.locator(".datos-bloque").waitFor(); await q.waitForTimeout(700);
  await q.screenshot({ path: `/fotos/${archivo}.png` });
  const texto = await q.locator(".datos-bloque").innerText();
  await q.locator("dialog[open] .cerrar").click();
  return texto;
};
await p.setViewportSize({ width: 1280, height: 585 });
vale(/cambiar datos/.test(await props(p, "Contenido de la carpeta", "propiedades-oscuro-pc")), "Propiedades de un bloque de carpeta dice lo que escribe");
await cel.setViewportSize({ width: 360, height: 780 });
vale(/Nada/.test(await props(cel, "Resumen", "propiedades-oscuro-s21")), "y el que solo muestra dice que no escribe");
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
// Las tarjetas propias y sus botones, las fotos, y la tabla que se ordena y se edita.
const nodo0 = async (fila) => { const r = await rest(ANA, "tipos", { method: "POST", headers: { prefer: "return=representation" }, body: JSON.stringify(fila) }); if (!Array.isArray(r)) throw new Error(JSON.stringify(r)); return r; };
const [PLANTA, HABITO, RECETA, CUENTA] = await Promise.all(["planta", "habito", "receta", "cuenta"].map(tipo));
const FOTO = "https://a.example.com/foto-de-ejemplo.svg";
const [t] = await nodo([{ tipo_id: await tipo("area"), titulo: "Casa de ejemplo", props: { portada: FOTO } }]);
const en = (o) => nodo([{ padre_id: t.id, ...o }]);
await en({ tipo_id: PROYECTO, titulo: "Rincón de ejemplo", props: { portada: FOTO } });
// Ninguna categoría de fábrica trae medidor: se crea una, como la haría alguien.
const [MATA] = await nodo0({ owner_id: ANA, clave: "mata", nombre: "Mata", color: "#22c55e", apariencia: { icono: "libro", forma: "medidor", registro: "riego", cada: "cada", accion: "Regué" }, propiedades: [{ clave: "cada", nombre: "Cada cuántos días", tipo: "numero" }] });
await en({ tipo_id: MATA.id, titulo: "Helecho de ejemplo", props: { cada: 3 } });
await en({ tipo_id: HABITO, titulo: "Caminar de ejemplo" });
await en({ tipo_id: RECETA, titulo: "Sopa de ejemplo" });
await en({ tipo_id: CUENTA, titulo: "Ahorro de ejemplo" });
await en({ tipo_id: RECURSO, titulo: "Zeta de ejemplo" });
await en({ tipo_id: RECURSO, titulo: "Alfa de ejemplo" });
await rest(ANA, "disposiciones", { method: "POST", body: JSON.stringify({ apartado: "pagina:" + t.id, columnas: [{ bloques: 1 }] }) });
const DIBUJO = '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="#8ab8d8"/><circle cx="220" cy="60" r="30" fill="#f4d37a"/><path d="M0 200l90-100 60 60 50-40 100 80z" fill="#3f6b52"/></svg>';
const conFoto = (p) => p.route(FOTO, (r) => r.fulfill({ contentType: "image/svg+xml", body: DIBUJO }));
const c = await entrar(ANA, t.id); await conFoto(c); await c.reload(); await c.setViewportSize({ width: 1440, height: 1800 });
const dentro = adentro(c, "Contenido de la carpeta");
await ver(c, "Contenido de la carpeta", "Helecho de ejemplo");
const fotos = async (n) => adentro(c, n).locator(`img[src="${FOTO}"]`).count();
vale(await espera(async () => await fotos("Cabecera") === 1 && await fotos("Contenido de la carpeta") === 1, "fotos", 8000).then(Boolean), "la portada sale en la Cabecera y en la tarjeta de la carpeta");
const marcas = async (titulo) => (await rest(ANA, "registros?select=clase,nodo:nodos!registros_nodo_id_fkey(titulo)")).filter((r) => r.nodo?.titulo === titulo).length;
const botones = await dentro.locator('[data-formulario^="registro:"]').count();
vale(botones === 2, "la planta y el hábito traen su botón (" + botones + ")");
await foto(c, "tarjetas-1440-claro");
for (const titulo of ["Caminar de ejemplo", "Helecho de ejemplo"]) {
  await dentro.getByRole("button", { name: new RegExp("(Marcar hoy|Regué|Anotar).*" + titulo) }).click();
  vale(await espera(async () => await marcas(titulo) === 1, titulo, 8000).then(Boolean), "su botón anota: " + titulo);
}
const primera = () => dentro.locator("tbody tr td.nombre").first().innerText();
await dentro.getByRole("button", { name: /^Nombre/ }).click();
vale(await espera(async () => (await primera()).includes("Alfa"), "orden", 5000).then(Boolean), "ordena por el título");
await dentro.getByRole("button", { name: /^Nombre/ }).click();
vale(await espera(async () => (await primera()).includes("Zeta"), "orden", 5000).then(Boolean), "y al revés");
await dentro.getByRole("button", { name: "Cambiar el nombre de Alfa de ejemplo" }).click();
await c.locator("dialog[open] input").fill("Beta de ejemplo");
await c.locator("dialog[open]").getByRole("button", { name: "Guardar" }).click();
await ver(c, "Contenido de la carpeta", "Beta de ejemplo");
vale(true, "cambiar un dato desde la tabla lo guarda");
vale(!c.errores.length, "sin errores " + c.errores.join(" / "));
const enSub = (o) => nodo([{ padre_id: t.id, ...o }]);
const SUSCRIPCION = await tipo("suscripcion");
await enSub({ tipo_id: SUSCRIPCION, titulo: "Plan uno de ejemplo", fecha: "2027-03-10", props: { precio: 2000 } });
await enSub({ tipo_id: SUSCRIPCION, titulo: "Plan dos de ejemplo", fecha: "2027-11-08", props: { precio: 300 } });
await c.reload(); await ver(c, "Contenido de la carpeta", "Plan dos de ejemplo");
const tablaDe = dentro.locator("table", { hasText: "Plan uno" });
const primero = () => tablaDe.locator("tbody tr td.nombre").first().innerText();
for (const col of [/^Precio/, /^Fecha/]) {
  const boton = tablaDe.locator("th button").filter({ hasText: col }).first();
  await boton.click();
  const quien = String(col).includes("Precio") ? "dos" : "uno";
  vale(await espera(async () => (await primero()).includes(quien), "orden", 5000).then(Boolean), "ordena por el dato, no por cómo se lee: " + col);
}
await tablaDe.getByRole("button", { name: "Activa de Plan uno de ejemplo" }).click();
await c.locator("dialog[open] input[type=checkbox]").check();
await c.locator("dialog[open]").getByRole("button", { name: "Guardar" }).click();
vale(await espera(async () => (await rest(ANA, "nodos?select=props&titulo=eq.Plan uno de ejemplo"))[0].props.activa === true, "si o no", 8000).then(Boolean), "un sí o no se guarda desde la tabla");
await c.reload(); await ver(c, "Contenido de la carpeta", "Helecho de ejemplo"); await foto(c, "igual-despues");
await rest(ANA, "disposiciones?apartado=eq.pagina:" + t.id, { method: "PATCH", body: JSON.stringify({ columnas: [] }) });
await c.reload(); await espera(async () => await c.getByText("Sopa de ejemplo").count(), "original", 8000); await c.waitForTimeout(800); await foto(c, "igual-antes");
await rest(ANA, "disposiciones?apartado=eq.pagina:" + t.id, { method: "PATCH", body: JSON.stringify({ columnas: [{ bloques: 1 }] }) });
const cc = await entrar(ANA, t.id, { celular: true }); await cc.setViewportSize({ width: 360, height: 800 });
await conFoto(cc); await cc.reload(); await ver(cc, "Contenido de la carpeta", "Helecho de ejemplo"); await foto(cc, "tarjetas-360-claro");
vale(await cc.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "las tarjetas caben en 360");
await nav.close();
const [bien, mal] = resultado(); console.log(`${bien} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
