// «Editar bloque»: el panel con clic derecho, en una página de carpeta, en una fija, en una ventana de Finanzas y en el celular.
import { ANA, CASA, rest, ia, nav, entrar, vale, espera, tarjeta, adentro, dice, resultado } from "./comun.mjs";
const AJUSTES = [{ clave: "orden", nombre: "Ordenar por", opciones: ["Fecha", "Nombre"] }, { clave: "cuantos", nombre: "Cuántos", opciones: ["5", "10", "20"] }];
// nació: cambia si la caja se abre de nuevo. Un ajuste no debe recargarla.
const CODIGO = `const nacio = Math.random(); async function pintar() { const a = await centro.ajustes(), t = await centro.leer("nodos:tarea");
  centro.dibujar("<p>orden " + a.orden + " cuantos " + a.cuantos + "</p><i>" + nacio + "</i>" + t.slice(0, 1).map((x) => '<b data-cosa="' + x.ref + '">' + x.titulo.replace(/</g, "") + "</b>").join("")); }
centro.alCambiar(() => pintar().catch(() => {})); await pintar();`;
const crear = (mas) => ia(ANA, "crear_bloque", { codigo: CODIGO, permisos: ["leer:nodos:tarea"], ajustes: AJUSTES, ...mas });
const [tarea] = await rest(ANA, "tipos?select=id&clave=eq.tarea&owner_id=is.null");
await rest(ANA, "nodos", { method: "POST", body: JSON.stringify({ tipo_id: tarea.id, titulo: "Regar", padre_id: CASA }) });
const uno = await crear({ nombre: "Con ajustes", dentro: CASA }), dos = await crear({ nombre: "En hoy", pagina: "hoy" });
vale(uno.bloque && dos.bloque, "la IA crea bloques con ajustes " + JSON.stringify(uno.error ?? ""));
vale((await crear({ nombre: "Mal", dentro: CASA, ajustes: [{ clave: "X" }] })).error, "y uno mal escrito se rechaza");
await ia(ANA, "cambiar_bloque", { bloque: uno.bloque, permisos: ["leer:nodos:tarea", "leer:nodos:nota"] });
const [v2] = await rest(ANA, `bloque_versiones?select=manifiesto&bloque_id=eq.${uno.bloque}&version=eq.2`);
vale(v2?.manifiesto.ajustes?.length === 2, "cambiar los permisos no bota los ajustes");

const cerrarVentanas = (p) => p.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); });
const panelDe = (p) => p.locator("dialog.panel-bloque[open]");
const menu = (p, texto) => p.locator(".menu-contextual").getByText(texto, { exact: true });
const guardada = async (llave, id) => (await rest(ANA, `disposiciones?select=columnas&apartado=eq.${llave}`))[0]?.columnas.find((s) => s.programado === id);
async function abrir(p, t) { await t.scrollIntoViewIfNeeded(); await t.locator("h4").first().click({ button: "right" }); await menu(p, "Editar bloque…").click(); await panelDe(p).waitFor(); }
const elegir = (p, texto) => panelDe(p).getByRole("button", { name: texto, exact: true }).click();

const p = await entrar(ANA, CASA);
for (const [donde, llave, id, nombre, ir] of [["página", "carpeta:" + CASA, uno.bloque, "Con ajustes", null], ["Hoy", "programados:hoy", dos.bloque, "En hoy", "hoy"]]) {
  console.log("En " + donde);
  const cargar = async () => { if (ir) await p.goto("http://127.0.0.1:8080/#" + ir); await p.reload(); await p.locator(".programado", { hasText: "" }).first().waitFor({ timeout: 60_000 }); await p.waitForTimeout(1500); await cerrarVentanas(p); };
  await cargar();
  const de = (n) => (ir ? p.locator("#hoy .programado", { hasText: n }) : tarjeta(p, n)), dentro = (n) => de(n).locator("iframe").contentFrame().locator("body");
  await de(nombre).scrollIntoViewIfNeeded();
  await espera(async () => (await dentro(nombre).innerText()).includes("orden Fecha cuantos 5"), "parte con lo de fábrica");
  const nacio = await dentro(nombre).locator("i").innerText();
  await abrir(p, de(nombre));
  await panelDe(p).getByText("Ordenar por").waitFor();
  await p.screenshot({ path: `/fotos/panel-${ir ?? "pagina"}.png` });
  await elegir(p, "Nombre");
  await espera(async () => (await dentro(nombre).innerText()).includes("orden Nombre cuantos 5"), "un ajuste se ve al tiro, con el panel abierto");
  for (let i = 0; i < 12; i++) await elegir(p, ["10", "20", "5"][i % 3]);
  await elegir(p, "20"); await elegir(p, "Chico");
  await espera(async () => (await dentro(nombre).innerText()).includes("orden Nombre cuantos 20"), "y doce cambios seguidos no lo caen");
  vale(await dentro(nombre).locator("i").innerText() === nacio, "sin volver a abrir la caja");
  await espera(async () => (await de(nombre).getAttribute("data-ancho")) === "1", "cambia el ancho");
  await panelDe(p).getByLabel("Nombre").fill("Mi nombre"); await panelDe(p).getByLabel("Nombre").press("Enter");
  await espera(async () => (await de("Mi nombre").count()) === 1, "y el nombre, en esta página");
  await espera(async () => { const s = await guardada(llave, id); return s?.titulo === "Mi nombre" && s.ancho === 1 && JSON.stringify(s.ajustes) === '{"orden":"Nombre","cuantos":"20"}' || (s?.ajustes?.cuantos === "20" && s.ajustes.orden === "Nombre" && s.titulo === "Mi nombre" && s.ancho === 1); }, "todo queda en la página");
  vale((await rest(ANA, "bloques?select=nombre&id=eq." + id))[0].nombre === nombre, "el bloque conserva su nombre");
  await panelDe(p).getByRole("button", { name: "Cerrar" }).click();
  await cargar(); await de("Mi nombre").scrollIntoViewIfNeeded();
  await espera(async () => (await dentro("Mi nombre").innerText()).includes("orden Nombre cuantos 20"), "al recargar sigue igual");
  // clic derecho en una cosa del bloque
  await dentro("Mi nombre").locator("b").click({ button: "right" });
  await espera(async () => (await menu(p, "Editar bloque…").count()) === 1 && (await menu(p, "Archivar").count()) === 1, "sobre una cosa sale su menú, con «Editar bloque»");
  await menu(p, "Editar bloque…").click(); await panelDe(p).waitFor();
  await elegir(p, "Volver al original");
  await espera(async () => { const s = await guardada(llave, id); return !s?.titulo && !s?.ajustes && !s?.ancho && (await de(nombre).count()) === 1; }, "volver al original");
  await p.getByRole("button", { name: "Deshacer" }).last().click();
  await espera(async () => (await de("Mi nombre").count()) === 1 && (await guardada(llave, id))?.ajustes?.cuantos === "20", "y deshacerlo");
  await p.waitForTimeout(500);
  await abrir(p, de("Mi nombre")); await panelDe(p).getByRole("button", { name: /Quitar/ }).click();
  await espera(async () => (await de("Mi nombre").count()) === 0 && !(await guardada(llave, id)), "quitarlo");
  await p.getByRole("button", { name: "Deshacer" }).last().click();
  await espera(async () => (await guardada(llave, id))?.titulo === "Mi nombre", "deshacer lo devuelve con lo suyo");
  await abrir(p, de("Mi nombre")); await panelDe(p).getByRole("button", { name: /Quitar/ }).click();
  await espera(async () => !(await guardada(llave, id)), "se quita de nuevo"); await cargar().catch(() => {});
  vale(await de("Mi nombre").count() === 0 && await de(nombre).count() === 0, "y al recargar no reaparece");
}

console.log("Pedir un cambio");
{
  const t = await crear({ nombre: "Para pedir", dentro: CASA }); vale(t.bloque, "otro bloque");
  await p.goto(`http://127.0.0.1:8080/#pagina:${CASA}`); await p.reload(); await p.waitForSelector(".cuerpo-pagina .programado", { timeout: 60_000 }); await p.waitForTimeout(1500); await cerrarVentanas(p);
  await abrir(p, tarjeta(p, "Para pedir")); await panelDe(p).locator("textarea").fill("que sea azul"); await elegir(p, "Pedir un cambio");
  await espera(async () => (await p.locator(".cuadro-pedido:visible textarea").inputValue()) === "que sea azul", "lo escrito pasa al cuadro de siempre");
}

console.log("Con la vista de la categoría, y deshaciendo desde otra página");
{
  const { bloque: id } = await crear({ nombre: "De todas", dentro: CASA });
  await rest(ANA, "disposiciones?apartado=eq.carpeta:" + CASA, { method: "DELETE" });
  await rest(ANA, "disposiciones", { method: "POST", body: JSON.stringify({ apartado: "tipo:area", columnas: [{ programado: id }, { muestra: "todo", como: "lista" }] }) });
  const ir = async () => { await p.goto(`http://127.0.0.1:8080/#pagina:${CASA}`); await p.reload(); await tarjeta(p, "De todas").waitFor({ timeout: 60_000 }); await p.waitForTimeout(1500); await cerrarVentanas(p); };
  await ir(); await abrir(p, tarjeta(p, "De todas")); await panelDe(p).getByRole("button", { name: /Quitar/ }).click();
  await espera(async () => (await tarjeta(p, "De todas").count()) === 0, "se quita solo de esta carpeta");
  await p.getByRole("button", { name: "Deshacer" }).last().click();
  await espera(async () => (await tarjeta(p, "De todas").count()) === 1 && !(await rest(ANA, "disposiciones?apartado=eq.carpeta:" + CASA)).length, "deshacer la deja siguiendo a su categoría");
  await p.waitForTimeout(500); await abrir(p, tarjeta(p, "De todas")); await elegir(p, "Medio");
  await espera(async () => (await guardada("carpeta:" + CASA, id))?.ancho === 2 && !(await guardada("tipo:area", id)).ancho, "un cambio queda solo en esta carpeta");
  await elegir(p, "Volver al original"); await espera(async () => !(await guardada("carpeta:" + CASA, id)).ancho, "vuelve al original");
  await p.evaluate(() => { location.hash = "#hoy"; }); await p.waitForTimeout(1000);
  await p.getByRole("button", { name: "Deshacer" }).last().click();
  await espera(async () => (await guardada("carpeta:" + CASA, id))?.ancho === 2, "y se deshace también desde otra página");
  await rest(ANA, "disposiciones?apartado=eq.tipo:area", { method: "DELETE" });
}

console.log("En una ventana de Finanzas");
{
  const [tipo] = await rest(ANA, "tipos?select=id&clave=eq.suscripcion&owner_id=is.null");
  await rest(ANA, "nodos", { method: "POST", body: JSON.stringify([["Zeta", 9000], ["Alfa", 1000]].map(([titulo, precio]) => ({ tipo_id: tipo.id, titulo, props: { activa: true, periodo: "Mensual", precio } }))) });
  const ir = async () => { await p.goto("http://127.0.0.1:8080/#finanzas"); await p.reload(); await p.waitForSelector("#finanzas .tarjeta-bloque", { timeout: 30_000 }); await cerrarVentanas(p); await p.locator("#finanzas .tarjeta-bloque", { hasText: "Suscripciones" }).click(); };
  await ir();
  const v = p.locator("#finanzas .w-suscripciones"), nombres = async () => (await v.locator("iframe").contentFrame().locator("li .dato b").allInnerTexts()).join();
  await p.locator("#finanzas .w-este-mes").click({ button: "right", position: { x: 6, y: 6 } });
  vale(await menu(p, "Editar bloque…").count() === 0, "la que no tiene título ni ajustes no ofrece editarla"); await p.keyboard.press("Escape");
  await v.scrollIntoViewIfNeeded(); await espera(async () => (await nombres()) === "Zeta,Alfa", "«Activas» por precio");
  await v.locator("h3").click({ button: "right" }); await menu(p, "Editar bloque…").click();
  await panelDe(p).getByText("Ordenar por").waitFor();
  vale(await panelDe(p).getByText("Ancho").count() === 0 && await panelDe(p).getByRole("button", { name: /Quitar/ }).count() === 0, "sin ancho ni quitar: eso es de «Editar apartado»");
  await elegir(p, "Nombre"); await espera(async () => (await nombres()) === "Alfa,Zeta", "se ordena por nombre");
  await panelDe(p).getByLabel("Nombre").fill("Lo que pago"); await panelDe(p).getByLabel("Nombre").press("Enter");
  await espera(async () => (await v.locator("h3").innerText()).startsWith("Lo que pago"), "cambia su título");
  await p.screenshot({ path: "/fotos/panel-finanzas.png" });
  await ir(); await v.scrollIntoViewIfNeeded(); await espera(async () => (await nombres()) === "Alfa,Zeta" && (await v.locator("h3").innerText()).startsWith("Lo que pago"), "al recargar sigue");
  await v.locator("iframe").contentFrame().locator("li b").first().click({ button: "right" }); await menu(p, "Editar bloque…").click(); await elegir(p, "Volver al original");
  await espera(async () => (await nombres()) === "Zeta,Alfa" && (await v.locator("h3").innerText()).startsWith("Activas") && !(await rest(ANA, "disposiciones?apartado=eq.ajustes-ventanas")).length, "volver al original no deja nada guardado");
}

console.log("En el celular (360 px)");
{
  const c = await entrar(ANA, CASA, { celular: true }); await c.setViewportSize({ width: 360, height: 780 }); await c.waitForTimeout(800); await cerrarVentanas(c);
  const t = tarjeta(c, "De todas"); await dice(c, "De todas", "orden Fecha"); await t.locator("h4").scrollIntoViewIfNeeded(); await c.waitForTimeout(800);
  const r = await t.locator("h4").boundingBox(), dedo = await c.context().newCDPSession(c);
  await dedo.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: r.x + 20, y: r.y + r.height / 2 }] }); await c.waitForTimeout(900); await dedo.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await menu(c, "Editar bloque…").tap(); await panelDe(c).getByText("Ordenar por").waitFor(); await c.waitForTimeout(900);
  await panelDe(c).getByRole("button", { name: "Nombre", exact: true }).tap();
  await espera(async () => (await adentro(c, "De todas").innerText()).includes("orden Nombre"), "con el dedo apretado se abre y se cambia un ajuste");
  const caja = await panelDe(c).boundingBox(), arriba = await t.locator("h4").boundingBox();
  vale(caja.x === 0 && Math.round(caja.width) === 360 && Math.round(caja.y + caja.height) === 780, "el panel va abajo, a todo el ancho " + JSON.stringify(caja));
  vale(arriba.y >= 0 && arriba.y < caja.y - 40, "y el bloque queda a la vista " + Math.round(arriba.y));
  await c.screenshot({ path: "/fotos/panel-celular.png" });
  vale(!c.errores.length, "sin errores en el celular " + c.errores.join(" / ").slice(0, 300));
}
vale(!p.errores.length, "sin errores " + p.errores.join(" / ").slice(0, 300));
const [bien, mal] = resultado(); console.log(`\n${bien} bien, ${mal} mal`); await nav.close(); process.exit(mal ? 1 : 0);
