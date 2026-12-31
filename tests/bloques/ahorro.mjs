// Las ventanas de ahorro de Finanzas como bloques, cada una contra la de antes con los mismos datos, lo que se hace en ellas y
// la página Finanzas de la galería con sus tres partes. Los datos son inventados.
import { ANA, CASA, entrar, espera, resultado, rest, vale, nav } from "./comun.mjs";

const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Santiago" });
const mas = (n) => new Date(Date.parse(hoy + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const tipos = Object.fromEntries((await rest(ANA, "tipos?select=id,clave&owner_id=is.null")).map((t) => [t.clave, t.id]));
const nodo = async (tipo, titulo, props = {}, o = {}) => (await rest(ANA, "nodos", { method: "POST", body: JSON.stringify({ tipo_id: tipos[tipo], titulo, props, ...o }) }))[0].id;
const cambiarNodo = (id, x) => rest(ANA, "nodos?id=eq." + id, { method: "PATCH", body: JSON.stringify(x) });
const r = (clase, titulo, valor, d, nodo_id, otro_id = null) => ({ owner_id: ANA, clase, titulo, valor, unidad: "CLP", fecha: `${d}T12:00:00-03:00`, nodo_id, otro_id, props: {} });
const anotar = (...filas) => rest(ANA, "registros", { method: "POST", body: JSON.stringify(filas) });
const nodos = (tipo) => rest(ANA, `nodos?tipo_id=eq.${tipos[tipo]}&archivado=eq.false&owner_id=eq.${ANA}&select=id,titulo,estado,props,padre_id`);
const transferencias = () => rest(ANA, "registros?clase=eq.transferencia&select=titulo,valor,nodo_id,otro_id,props&order=creado_en");

const VENTANAS = [["cuentas", "cuentas", "Tus cuentas"], ["apartar", "apartar", "Apartar plata"], ["objetivo-ahorro", "objetivoAhorro", "Tu objetivo"], ["historial-ahorro", "historialAhorro", "Lo que entró y salió del ahorro"]];
const hojas = `(raiz) => { const t = []; const anda = (x) => { for (const y of x.childNodes) { if (y.nodeType === 3 && y.data.trim()) t.push(y.data.trim().replace(/\\s+/g, " ")); else if (y.nodeType === 1 && !["STYLE", "style", "svg"].includes(y.localName)) anda(y); } }; anda(raiz); return t.join("|").replace(/\\s*\\|\\s*/g, "|"); }`;
const abrir = async (p) => { await p.goto("http://127.0.0.1:8080/#finanzas"); await p.reload(); await p.waitForSelector("#finanzas .con-bloque .tarjeta", { timeout: 30_000 });
  await p.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); }); await p.locator("#finanzas .con-bloque .tarjeta", { hasText: "Ahorro" }).first().click(); await p.waitForTimeout(700); };
const comparar = (p, w, fn, titulo, dejar = false) => p.evaluate(`(async () => {
  const f = await import("/js/finanzas.js"), hojas = ${hojas}, v = document.querySelector("#finanzas .w-${w}"), raiz = v.querySelector(".caja-bloque")?.shadowRoot.getElementById("bloque");
  if (!raiz) return ["sin bloque", ""];
  const c = document.createElement("div"), h = v.querySelector(":scope > h3"); c.className = v.className; c.id = "fija"; c.style.width = v.getBoundingClientRect().width + "px"; c.style.flex = "none";
  const t = document.createElement("h3"); t.append(${JSON.stringify(titulo)}, c.sub = document.createElement("small")); c.append(t);
  v.after(c); f.${fn}(c, { cambiar() {} })();
  const mas = (x) => [...x.querySelectorAll(".barra-dieta i")].map((y) => y.style.width.slice(0, 7)).concat([...x.querySelectorAll("input")].map((y) => y.value), [...x.querySelectorAll('[aria-pressed="true"]')].map((y) => y.textContent), x.querySelectorAll(".pasada").length).join(";");
  const sinInput = (x) => x;
  const res = [(h ? hojas(h) + "|" : "") + hojas(sinInput(raiz)) + mas(raiz), hojas(c) + mas(c)];
  if (!${dejar}) c.remove();
  return res;
})()`);
const todas = async (p, que) => { await abrir(p); for (const [w, fn, titulo] of VENTANAS) {
  await p.locator(`#finanzas .w-${w}`).scrollIntoViewIfNeeded(); let x;
  await espera(async () => { x = await comparar(p, w, fn, titulo); return x[0] === x[1] && x[0].length > 5; }, `${w}: igual que la de antes (${que})`, 15_000);
  if (x[0] !== x[1]) console.log("     bloque:", x[0].slice(0, 700), "\n     antes: ", x[1].slice(0, 700)); } };
const fotos = async (p, nombre) => { for (const [w, fn, titulo] of VENTANAS) {
  const v = p.locator(`#finanzas .w-${w}`).first(); await v.scrollIntoViewIfNeeded(); await comparar(p, w, fn, titulo, true); await p.waitForTimeout(300);
  await v.screenshot({ path: `/fotos/${w}-${nombre}-bloque.png` }); await p.locator("#fija").screenshot({ path: `/fotos/${w}-${nombre}-fija.png` });
  if (nombre !== "oscuro") {
    // Lo que no se ve en el texto: letra, color, fondo, alto y lugar de cada parte.
    const dif = await p.evaluate((w) => {
      const c = document.getElementById("fija"), v = document.querySelector(`#finanzas .w-${w}`), raiz = v.querySelector(".caja-bloque").shadowRoot.getElementById("bloque"), malas = [];
      const QUE = ["opacity", "cursor", "fontSize", "fontWeight", "color", "backgroundColor", "borderTopWidth", "borderTopStyle", "borderTopColor", "letterSpacing", "textTransform"];
      const cada = (x) => [...x.querySelectorAll("button, b, small, li, p, h4, input, .insignia, .barra-dieta, .barra-dieta i, .cuenta, .monto")].filter((y) => !y.closest("h3") && !y.matches(".marca-hoy"));
      raiz.querySelectorAll(".segmento-nada").forEach((s) => { const e = s.querySelector('[aria-pressed="true"]'); e.style.backgroundColor = getComputedStyle(s.querySelector(".pildora")).backgroundColor; }); // el fondo del elegido lo pinta la píldora
      const a = cada(raiz), b = cada(c), o = raiz.getBoundingClientRect(), t = c.querySelector(":scope > h3"), base = t ? t.getBoundingClientRect().bottom + 8 : c.getBoundingClientRect().top + parseFloat(getComputedStyle(c).paddingTop) + 1;
      if (a.length !== b.length) return [`${a.length} partes y eran ${b.length}`];
      a.forEach((x, i) => { const s = getComputedStyle(x), z = getComputedStyle(b[i]), r = x.getBoundingClientRect(), q = b[i].getBoundingClientRect();
        for (const k of QUE) if (s[k] !== z[k]) malas.push(`${x.localName}.${x.className} ${k}: ${s[k]} y era ${z[k]}`);
        if (Math.abs(r.height - q.height) > 1 || Math.abs(r.width - q.width) > 1.5 || Math.abs((r.top - o.top) - (q.top - base)) > 2) malas.push(`${x.localName}.${x.className} mide ${[r.width, r.height, r.top - o.top].map(Math.round)} y era ${[q.width, q.height, q.top - base].map(Math.round)}`); });
      return [...new Set(malas)];
    }, w);
    vale(!dif.length, `${w}: mismas letras, colores y medidas (${nombre})`); if (dif.length) console.log("     " + dif.slice(0, 8).join("\n     "));
  }
  await p.evaluate(() => document.getElementById("fija").remove()); } };
const en = (p, w) => p.locator(`#finanzas .w-${w} .caja-bloque`);

const pc = await entrar(ANA, CASA), cel = await entrar(ANA, CASA, { celular: true });
console.log("Contra las de antes");
await todas(pc, "sin cuentas");
await en(pc, "cuentas").getByRole("button", { name: "Crear la cuenta «Cuenta principal»" }).click();
await espera(async () => (await nodos("cuenta")).length === 1, "crea la cuenta principal de un toque");
await todas(pc, "sin cuenta de ahorro");
await en(pc, "apartar").getByRole("button", { name: "Crear la cuenta «Ahorro»" }).click();
await espera(async () => (await nodos("cuenta")).some((c) => c.titulo === "Ahorro"), "y la de ahorro");
const cuentas = await nodos("cuenta"), debito = cuentas.find((c) => c.titulo === "Cuenta principal").id, ahorro = cuentas.find((c) => c.titulo === "Ahorro").id;
const efectivo = await nodo("cuenta", "Efectivo"), comida = await nodo("categoria", "Comida");
await todas(pc, "sin movimientos");
await anotar(r("ingreso", "Mesada", 120000, mas(-35), debito), r("ingreso", "Sueldo", 180000, mas(-2), debito), r("gasto", "Almuerzo", 250000, mas(-1), debito, comida),
  r("gasto", "Pan", 500, mas(-3), efectivo, comida), r("transferencia", "Apartado", 20000, mas(-20), debito, ahorro), r("transferencia", "Apartado", 20000, mas(-10), debito, ahorro), r("transferencia", "Usé: algo", 5000, mas(-4), ahorro));
await todas(pc, "con movimientos y una cuenta en rojo");
const meta = await nodo("objetivo", "Bici <roja>", { meta: 100000, actual: 35000, unidad: "CLP" });
await nodo("objetivo", "Logrado", { meta: 5000, actual: 5000, unidad: "$" }, { estado: "Hecho" }); await nodo("objetivo", "Subir de peso", { meta: 60, actual: 52, unidad: "kg" });
await todas(pc, "objetivo sin fecha");
for (const [d, que] of [[mas(200), "con fecha lejana"], [mas(5), "a pocos días"], [mas(-3), "vencido"]]) { await cambiarNodo(meta, { fecha: d + "T00:00:00+00:00" }); await todas(pc, "objetivo " + que); }
await cambiarNodo(meta, { fecha: mas(45) + "T00:00:00+00:00" });
await todas(cel, "celular"); await abrir(pc); await fotos(pc, "PC"); await abrir(cel); await fotos(cel, "celular");
await pc.evaluate(() => { document.documentElement.dataset.tema = "oscuro"; }); await pc.waitForTimeout(400); await fotos(pc, "oscuro"); await pc.evaluate(() => { document.documentElement.dataset.tema = "claro"; });

console.log("Lo que se hace en ellas");
{
  const p = pc; await abrir(p); const c = en(p, "cuentas"), a = en(p, "apartar");
  await c.locator(".cuenta", { hasText: "Efectivo" }).getByRole("button", { name: "Ajustar" }).click(); await c.getByLabel("Saldo real de Efectivo").fill("7000"); await p.keyboard.press("Enter");
  await espera(async () => (await nodos("cuenta")).find((x) => x.id === efectivo).props.saldo_inicial === 7500, "Ajustar (con Enter) corrige el saldo inicial");
  await c.locator(".cuenta", { hasText: "Efectivo" }).getByRole("button", { name: "Ajustar" }).click(); await c.getByLabel("Saldo real de Efectivo").fill("8000"); await c.getByRole("button", { name: "Listo" }).click();
  await espera(async () => (await nodos("cuenta")).find((x) => x.id === efectivo).props.saldo_inicial === 8500, "y con «Listo»");
  await c.locator(".cuenta", { hasText: "Efectivo" }).click({ button: "right" }); vale((await p.locator(".menu-contextual").innerText()).includes("Cambiar el nombre"), "clic derecho en una cuenta: su menú"); await p.keyboard.press("Escape");
  await a.getByRole("button", { name: "Efectivo", exact: true }).click(); await a.getByLabel("Otro monto").pressSequentially("1500", { delay: 60 });
  await espera(async () => (await a.locator(".principal").innerText()).includes("1.500") && (await a.getByLabel("Otro monto").inputValue()) === "1500", "el monto escrito llega entero al botón");
  await a.getByLabel("Otro monto").fill(""); await a.getByLabel("Otro monto").pressSequentially("50000", { delay: 120 });
  await espera(async () => (await a.locator(".principal").innerText()).includes("50.000") && (await a.getByLabel("Otro monto").inputValue()) === "50000", "tampoco se borra al pasar por un monto rápido");
  await a.getByRole("button", { name: "$10.000" }).click(); await espera(async () => (await a.getByLabel("Otro monto").inputValue()) === "", "un monto rápido vacía el campo");
  await a.getByLabel("Otro monto").pressSequentially("1500", { delay: 60 });
  const antes = (await transferencias()).length; await a.locator(".principal").dblclick(); await p.waitForTimeout(1500);
  const t = await transferencias(), u = t.at(-1);
  vale(t.length === antes + 1 && u.valor == 1500 && u.nodo_id === efectivo && u.otro_id === ahorro && u.props.objetivo === meta && u.titulo === "Apartado para Bici <roja>", "apartar (aun con toque doble) anota una sola transferencia, ligada al objetivo");
  await espera(async () => (await nodos("objetivo")).find((x) => x.id === meta).props.actual === 36500, "y el objetivo suma");
  await espera(async () => (await a.getByLabel("Otro monto").inputValue()) === "", "el monto vuelve al de partida");
  await en(p, "historial-ahorro").locator("li").first().click({ button: "right" }); vale((await p.locator(".menu-contextual").innerText()).includes("Borrar para siempre"), "clic derecho en el historial: el menú del registro"); await p.keyboard.press("Escape");
  await cambiarNodo(meta, { props: { meta: 30000, actual: 36500, unidad: "CLP" } }); await todas(p, "objetivo cumplido");
  await en(p, "objetivo-ahorro").getByRole("button", { name: "Usar la plata" }).click();
  await espera(async () => (await nodos("objetivo")).find((x) => x.id === meta).estado === "Hecho", "«Usar la plata» deja el objetivo hecho");
  const s = (await transferencias()).at(-1); vale(s.valor == 36500 && s.nodo_id === ahorro && !s.otro_id && s.props.objetivo === meta, "y saca la plata del ahorro");
  await todas(p, "sin objetivo abierto");
  await en(p, "objetivo-ahorro").locator(".todo").waitFor(); await p.locator("#finanzas .w-objetivo-ahorro > h3 .enlace").click();
  const d = p.locator("#panel, dialog[open]").filter({ has: p.locator("input") }).first(); await d.waitFor(); await p.waitForTimeout(600);
  const valores = await p.evaluate(() => [...document.querySelectorAll("#panel input, dialog[open] input")].map((x) => x.value).join("|")); vale(valores.includes("CLP"), "«+ Objetivo de ahorro» abre el formulario en pesos: " + valores); await p.keyboard.press("Escape");
}

console.log("La página Finanzas");
{
  const p = pc; await abrir(p); const boton = () => p.locator("#dock").getByRole("button", { name: "Agregar página" });
  await p.waitForTimeout(2500); await p.screenshot({ path: "/fotos/pagina-fija.png" });
  await boton().click(); const gp = p.locator("dialog.galeria-paginas"); await gp.locator("[data-id=finanzas]").click();
  await espera(async () => (await gp.getByRole("checkbox").count()) === 16 && (await gp.locator(".de-selector .selector-vivo .tarjeta").count()) === 3, "sus 15 bloques y el selector para elegir, y el selector se ve");
  await gp.getByRole("button", { name: "Agregar a mi web" }).click();
  const t = (x) => p.locator(".cuerpo-pagina > .programado", { has: p.locator("h4", { hasText: x }) }), visibles = () => p.locator(".cuerpo-pagina > .programado:not(.bloque-selector):visible").count();
  await espera(async () => (await p.locator("#pagina .con-bloque .tarjeta").count()) === 3, "tiene sus tres partes", 30_000);
  await espera(async () => (await visibles()) === 6, "parte en Gastos, con sus seis bloques"); await p.waitForTimeout(2500); await p.screenshot({ path: "/fotos/pagina-gastos.png", fullPage: true });
  await p.locator("#pagina .con-bloque .tarjeta", { hasText: "Ahorro" }).click(); await espera(async () => (await visibles()) === 4, "Ahorro: cuatro");
  await espera(async () => (await t("Tus cuentas").locator(".cuenta").count()) === 3 && (await t("Lo que entró y salió del ahorro").locator("li").count()) > 0, "con sus datos"); await p.waitForTimeout(1500); await p.screenshot({ path: "/fotos/pagina-ahorro.png", fullPage: true });
  await p.locator("#pagina .con-bloque .tarjeta", { hasText: "Suscripciones" }).click(); await espera(async () => (await visibles()) === 5, "Suscripciones: cinco");
  await p.reload(); await espera(async () => (await visibles()) === 5, "al volver sigue en la parte elegida", 20_000);
  // Editando se ve y se cambia solo la parte abierta: las otras no se mezclan ni pierden bloques ni orden.
  const carpeta = () => p.evaluate(() => location.hash.split(":")[1]), primera = await carpeta();
  const vista = async () => (await rest(ANA, "disposiciones?select=columnas&apartado=eq.carpeta:" + primera))[0].columnas;
  const de = (v, parte) => v.filter((x) => x.parte === parte), editar = () => p.getByRole("button", { name: "Editar página" }).click(), listo = () => p.getByRole("button", { name: "Listo" }).click();
  const otras = (v) => JSON.stringify([de(v, "gastos"), de(v, "suscripciones")]), antes = await vista();
  vale(de(antes, "ahorro").length === 4, "cada bloque guarda su parte");
  await p.locator("#pagina .con-bloque .tarjeta", { hasText: "Ahorro" }).click(); await espera(async () => (await visibles()) === 4, "de vuelta en Ahorro");
  await editar(); await p.waitForTimeout(800);
  vale((await visibles()) === 4 && await p.locator("#pagina .bloque-selector").isVisible() && /Editando solo «Ahorro»/.test(await p.locator(".nombre-carpeta small").innerText()), "editando Ahorro se ven solo sus cuatro");
  await p.screenshot({ path: "/fotos/editando-ahorro.png", fullPage: true });
  const bloques = p.locator(".cuerpo-pagina > .programado:not(.bloque-selector):visible");
  await bloques.first().focus(); await p.keyboard.press("ArrowRight"); await p.waitForTimeout(600); await p.keyboard.press("Shift+ArrowDown"); await p.waitForTimeout(600);
  { const a = await bloques.nth(3).locator("h4").boundingBox(), b = await bloques.first().boundingBox();
    await p.mouse.move(a.x + 4, a.y + a.height / 2); await p.mouse.down(); await p.mouse.move(b.x + 40, b.y + 20, { steps: 15 }); await p.waitForTimeout(400); await p.mouse.up(); await p.waitForTimeout(900); }
  await listo(); await espera(async () => JSON.stringify(de(await vista(), "ahorro")) !== JSON.stringify(de(antes, "ahorro")), "el orden nuevo de Ahorro queda guardado");
  let v = await vista();
  vale(otras(v) === otras(antes) && de(v, "ahorro").length === 4 && v.filter((x) => x.programado !== "selector-paginas").map((x) => x.parte).join() === antes.map((x) => x.parte).join(), "Gastos y Suscripciones quedan idénticas, y nada cambia de parte");
  await espera(async () => (await visibles()) === 4, "al guardar sigue en Ahorro");
  await editar(); await p.waitForTimeout(600);
  for (let n = 4; n > 0; n--) { await bloques.first().focus(); await p.keyboard.press("Delete"); await p.waitForTimeout(600); if (!(await bloques.count())) break; }
  const quedan = await bloques.count();
  await p.getByRole("button", { name: "Volver a como estaba" }).click(); await p.waitForTimeout(500); await listo(); await p.waitForTimeout(900);
  vale(JSON.stringify(await vista()) === JSON.stringify(v) && (await visibles()) === 4, "quitar y «Volver a como estaba» no toca nada (quedaban " + quedan + " a la vista)");
  // «Guardado en esta página» va en todas las partes: editando una no sale, así no se quita ni se corre para las demás.
  const guardado = () => p.locator(".cuerpo-pagina > .grupo-carpeta:not(.programado):visible").count(), enOrdenVisible = () => p.locator(".cuerpo-pagina > .grupo-carpeta:not(.bloque-selector):visible > h4").allInnerTexts().then((x) => x.join());
  await p.locator("#pagina .con-bloque .tarjeta", { hasText: "Suscripciones" }).click(); await p.waitForTimeout(800); const susAntes = await enOrdenVisible();
  await p.locator("#pagina .con-bloque .tarjeta", { hasText: "Ahorro" }).click(); await p.waitForTimeout(800);
  vale((await guardado()) === 1, "al mirar, lo de todas las partes sale"); await editar(); await p.waitForTimeout(600); vale((await guardado()) === 0 && (await p.locator(".cuerpo-pagina > .grupo-carpeta:not(.bloque-selector):visible").count()) === 4, "editando una parte, solo lo suyo");
  // Vaciarla y «Listo»: se recupera desde otra parte.
  for (let n = 0; n < 4; n++) { await bloques.first().focus(); await p.keyboard.press("Delete"); await p.waitForTimeout(500); }
  await listo(); await espera(async () => (await p.locator("#pagina .con-bloque .tarjeta").count()) === 2 && de(await vista(), "ahorro").length === 0, "Ahorro vacío y guardado");
  const sinAhorro = await vista(); vale(otras(sinAhorro) === otras(v) && sinAhorro.filter((x) => !x.parte).length === v.filter((x) => !x.parte).length, "lo demás sigue igual");
  await editar(); await p.getByRole("button", { name: "Más opciones de la vista" }).click(); await p.getByRole("menuitem", { name: "Bloques quitados…" }).click();
  await p.getByRole("button", { name: "Volver a ponerlo" }).first().click(); await p.waitForTimeout(700); await listo();
  await espera(async () => (await p.locator("#pagina .con-bloque .tarjeta").count()) === 3 && de(await vista(), "ahorro").length === 1, "el recuperado vuelve a Ahorro, y su tarjeta también");
  await p.locator("#pagina .con-bloque .tarjeta", { hasText: "Suscripciones" }).click(); await p.waitForTimeout(800); vale((await enOrdenVisible()) === susAntes, "Suscripciones se ve igual, en el mismo orden");
  // Fija: editar no le cambia el tipo.
  await p.locator("#pagina .controles-pagina .tipo-pagina").click(); await p.getByRole("menuitemradio", { name: "Fija", exact: true }).click(); await p.waitForTimeout(1200);
  await editar(); await p.waitForTimeout(600); await bloques.first().focus(); await p.keyboard.press("Shift+ArrowDown"); await p.waitForTimeout(500); await listo();
  await espera(async () => (await p.locator('#pagina[data-tipo="fija"]').count()) === 1, "al guardar, la parte sigue fija");
  await p.locator("#pagina .controles-pagina .tipo-pagina").click(); await p.getByRole("menuitemradio", { name: "Normal", exact: true }).click(); await p.waitForTimeout(800);
  await boton().click(); await gp.locator("[data-id=finanzas]").click(); await espera(async () => !(await gp.getByRole("button", { name: "Abrir la mía" }).isDisabled()), "la segunda vez es la misma");
  await gp.getByRole("button", { name: "Abrir la mía" }).click(); await espera(async () => (await carpeta()) === primera, "y no crea otra");
  await abrir(cel); await cel.goto(`http://127.0.0.1:8080/#pagina:${primera}`); await cel.reload();
  await espera(async () => (await cel.locator("#pagina .con-bloque .tarjeta").count()) === 3, "en el celular también", 30_000);
  await cel.locator("#pagina .con-bloque .tarjeta", { hasText: "Ahorro" }).tap(); await cel.waitForTimeout(3000); await cel.screenshot({ path: "/fotos/pagina-celular.png", fullPage: true });
  vale(await cel.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "sin salirse de ancho");
  await cel.getByRole("button", { name: "Editar página" }).tap(); await cel.waitForTimeout(900);
  vale((await cel.locator(".cuerpo-pagina > .grupo-carpeta:not(.bloque-selector):visible").count()) === 1 && /Editando solo «Ahorro»/.test(await cel.locator(".nombre-carpeta small").innerText()), "en el celular, editar muestra solo Ahorro");
  await cel.getByRole("button", { name: "Listo" }).tap();
}
for (const p of [pc, cel]) vale(!p.errores.length, "sin errores en la página" + (p.errores.length ? ": " + p.errores.join(" / ") : ""));
await nav.close(); const [bien, mal] = resultado(); console.log(`${bien} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
