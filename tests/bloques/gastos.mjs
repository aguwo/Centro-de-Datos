// Las ventanas de gastos de Finanzas como bloques: cada una contra la de antes, con los mismos datos, y lo que se hace en ellas
// con toques de verdad. Los datos son inventados y tienen lo difícil: sin cuenta, sin categoría, archivadas, nombres repetidos.
import { ANA, CASA, entrar, espera, resultado, rest, vale, nav } from "./comun.mjs";

const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Santiago" });
const mas = (n, d = hoy) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const tipos = Object.fromEntries((await rest(ANA, "tipos?select=id,clave&owner_id=is.null")).map((t) => [t.clave, t.id]));
const nodo = async (tipo, titulo, props = {}, o = {}) => (await rest(ANA, "nodos", { method: "POST", body: JSON.stringify({ tipo_id: tipos[tipo], titulo, props, ...o }) }))[0].id;
const debito = await nodo("cuenta", "Débito", { saldo_inicial: 350000 }), ahorro = await nodo("cuenta", "Ahorro", { saldo_inicial: 10000 }); await nodo("cuenta", "Efectivo");
const comida = await nodo("categoria", "Comida", { presupuesto: 30000, periodo: "Semanal" }), micro = await nodo("categoria", "Micro", { presupuesto: 40000, periodo: "Mensual" }), ropa = await nodo("categoria", "Ropa", { presupuesto: 240000, periodo: "Anual" });
const otra = await nodo("categoria", "Comida"), cafe = await nodo("categoria", "Café <b>"), vieja = await nodo("categoria", "Vieja", { presupuesto: 9000 }, { archivado: true });
await nodo("suscripcion", "Musicón", { precio: 4500, periodo: "Mensual", activa: true });
const r = (clase, titulo, valor, d, nodo_id, otro_id = null, hora = "12:00:00", props = {}) => ({ owner_id: ANA, clase, titulo, valor, unidad: "CLP", fecha: `${d}T${hora}-03:00`, nodo_id, otro_id, props });
const filas = [
  r("gasto", "Almuerzo", 5200, hoy, debito, comida, "13:10:00"), r("gasto", "Pan & queso", 3100, hoy, debito, comida, "09:00:00"), r("ingreso", "Mesada", 60000, hoy, debito, null, "10:30:00"),
  r("gasto", "Sin nada", 4000, hoy, null, null, "11:00:00"), r("gasto", "Tarde", 2500, mas(-1), debito, micro, "23:30:00"), r("gasto", "De la vieja", 1500, hoy, debito, vieja, "08:00:00"),
  r("gasto", "Otra comida", 900, hoy, debito, otra, "07:00:00"), r("gasto", "Chaqueta", 45990, mas(-9), debito, ropa), r("gasto", null, 1200, mas(-3), debito, cafe), r("ingreso", "Venta", 15000, mas(-33), null),
  r("transferencia", "Apartado", 20000, mas(-2), debito, ahorro), r("transferencia", "Usé", 5000, mas(-1), ahorro, debito), r("gasto", "Compra MUSICON Stgo", 4500, mas(-5), debito, cafe),
  r("gasto", "Pago NUBE plus", 1990, mas(-35), debito, micro), r("gasto", "Pago NUBE plus", 1990, mas(-4), debito, micro), r("gasto", "DL*Juegos", 7000, mas(-12), debito, cafe, "12:00:00", { notas: "cobro SUB mensual" }),
  r("gasto", "Uno raro", 350, mas(-400), debito, comida), r("ingreso", "Sueldo viejo", 500000, mas(-380), debito),
  ...Array.from({ length: 48 }, (_, i) => r("gasto", "Compra chica " + "abcdefghijklmnopqrstuvwxyz"[i % 26] + i, 1000 + i * 137, mas(-40 - (i % 6)), debito, [comida, micro, otra, null][i % 4], `${String(9 + (i % 10)).padStart(2, "0")}:15:00`)),
];
await rest(ANA, "registros", { method: "POST", body: JSON.stringify(filas) });

const VENTANAS = [["semana-gasto", "semanaGasto"], ["movimientos", "movimientos"], ["en-que-gastas", "enQueGastas"], ["por-categoria", "porCategoria"], ["semanas-gasto", "semanasGasto"]];
const hojas = `(raiz) => { const t = []; const anda = (x) => { for (const y of x.childNodes) { if (y.nodeType === 3 && y.data.trim()) t.push(y.data.trim().replace(/\\s+/g, " ")); else if (y.nodeType === 1 && !["STYLE", "style", "svg"].includes(y.localName)) anda(y); } }; anda(raiz); return t.join("|").replace(/\\s*\\|\\s*/g, "|"); }`;
const abrir = async (p, bloque = "Gastos") => { await p.goto("http://127.0.0.1:8080/#finanzas"); await p.reload(); await p.waitForSelector("#finanzas .con-bloque .tarjeta", { timeout: 30_000 });
  await p.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); }); await p.locator("#finanzas .con-bloque .tarjeta", { hasText: bloque }).first().click(); };
// Lo que dicen la ventana (título y bloque) y la de antes, dibujada aparte con el mismo período. Además lo que no es texto: anchos,
// altos, clases de estado y avisos al pasar encima.
const comparar = (p, w, fn, dejar = false) => p.evaluate(`(async () => {
  const f = await import("/js/finanzas.js"), hojas = ${hojas}, v = document.querySelector("#finanzas .w-${w}"), raiz = v.querySelector(".caja-bloque")?.shadowRoot.getElementById("bloque");
  if (!raiz) return ["sin bloque", ""];
  const c = document.createElement("div"), h = v.querySelector(":scope > h3"), pp = f.periodoElegido(); c.className = v.className; c.id = "fija";
  c.style.width = v.getBoundingClientRect().width + "px"; c.style.flex = "none";
  if (h) { const t = document.createElement("h3"); t.append(${JSON.stringify({ "semanas-gasto": "Últimas 8 semanas", movimientos: "Movimientos", "por-categoria": "Presupuesto por categoría", "en-que-gastas": "¿En qué gastas?", detectadas: "¿Son suscripciones?" })}["${w}"], c.sub = document.createElement("small")); c.append(t); }
  v.after(c); const ctx = { periodo: pp.tipo, desde: pp.desde, cambiar() {} }; f.${fn}(c, ctx)();
  if ("${w}" === "en-que-gastas") await new Promise((ok) => setTimeout(ok, 2500));
  const mas = (x) => [...x.querySelectorAll(".barra-dieta i, .dia-barra i, .linea-meta")].map((y) => (y.style.width || y.style.height || y.style.bottom).slice(0, 7)).concat([...x.querySelectorAll(".dia-barra, .dia-barra ~ *")].map((y) => y.title + (y.className.includes("elegido") ? "*" : "")), [...x.querySelectorAll(".pasada:not(.flujo-periodo b), .mal, .por-revisar")].length, [...x.querySelectorAll(".barra-dieta")].map((y) => y.style.getPropertyValue("--hoy").slice(0, 7)),
    [...x.querySelectorAll(".parte text")].map((y) => y.textContent).sort(), [...x.querySelectorAll(".parte")].map((y) => y.getAttribute("aria-label") + y.style.getPropertyValue("--color") + y.querySelector("path").getAttribute("d").replace(/[\\d.]+/g, (n) => Math.round(n))).sort()).join(";");
  const r = [(h ? hojas(h) + "|" : "") + hojas(raiz) + mas(raiz), hojas(c) + mas(c)];
  if (!${dejar}) c.remove();
  return r;
})()`);
const iguales = async (p, w, fn, que) => { let x; await espera(async () => { x = await comparar(p, w, fn); return x[0] === x[1] && x[0].length > 5; }, `${w}: igual que la de antes (${que})`, 15_000); if (x[0] !== x[1]) console.log("     bloque:", x[0].slice(0, 900), "\n     antes: ", x[1].slice(0, 900)); };
const todas = async (p, que) => { for (const [w, fn] of VENTANAS) { await p.locator(`#finanzas .w-${w}`).scrollIntoViewIfNeeded(); await iguales(p, w, fn, que); } };
const en = (p, w) => p.locator(`#finanzas .w-${w} .caja-bloque`);

const pc = await entrar(ANA, CASA), cel = await entrar(ANA, CASA, { celular: true });
for (const [n, p] of [["PC", pc], ["celular", cel]]) {
  console.log("Las cinco de Gastos contra las de antes · " + n);
  await abrir(p);
  const semana = en(p, "semana-gasto"), tocar = (l) => (p === cel ? l.tap() : l.click()), elegir = (t) => tocar(semana.getByRole("button", { name: t, exact: true }));
  await todas(p, "esta semana");
  for (const t of ["Semana", "Mes", "Año"]) {
    await elegir(t); await todas(p, t + " de hoy");
    vale(await p.evaluate(() => localStorage.getItem("finanzas:periodo")) === { Semana: "semana", Mes: "mes", "Año": "ano" }[t], "y se recuerda");
    await semana.getByRole("button", { name: `${t} anterior` }).focus(); await p.keyboard.press("Enter"); await todas(p, t + " anterior");
    if (n === "PC") { await tocar(semana.getByRole("button", { name: `${t} anterior` })); await todas(p, t + ", dos antes"); await elegir(t === "Mes" ? "Año" : "Mes"); await todas(p, "cambiar de tipo desde uno pasado"); await elegir(t); }
    for (let i = 0; i < 3 && !(await semana.getByRole("button", { name: `${t} siguiente` }).isDisabled()); i++) { await tocar(semana.getByRole("button", { name: `${t} siguiente` })); await p.waitForTimeout(400); }
    vale(await semana.getByRole("button", { name: `${t} siguiente` }).isDisabled(), `vuelve al de hoy y no pasa de ahí (${t})`);
  }
  await elegir("Mes"); await tocar(en(p, "semanas-gasto").locator(".dia-barra").nth(5)); await todas(p, "tocando una barra");
  await tocar(semana.getByRole("button", { name: "Ver", exact: true })); await todas(p, "«Ver» los sin cuenta");
  await abrir(p); await elegir("Mes"); await p.waitForTimeout(900);
  for (const [w, fn] of VENTANAS) {
    const v = p.locator(`#finanzas .w-${w}`).first(); await v.scrollIntoViewIfNeeded(); await iguales(p, w, fn, "para la foto");
    await v.screenshot({ path: `/fotos/${w}-${n}-bloque.png` }); await comparar(p, w, fn, true); await p.waitForTimeout(300); await p.locator("#fija").screenshot({ path: `/fotos/${w}-${n}-fija.png` });
    // Lo que no se ve en el texto: letra, color, fondo, alto y lugar de cada parte.
    const dif = await p.evaluate((w) => {
      const c = document.getElementById("fija"), v = document.querySelector(`#finanzas .w-${w}`), raiz = v.querySelector(".caja-bloque").shadowRoot.getElementById("bloque"), malas = [];
      const QUE = ["opacity", "cursor", "fontSize", "fontWeight", "color", "backgroundColor", "borderTopWidth", "borderTopStyle", "borderTopColor", "letterSpacing", "textTransform"];
      const cada = (x) => [...x.querySelectorAll("button, b, small, li, p, .insignia, .barra-dieta, .barra-dieta i, .dia-barra i, .categoria")].filter((y) => !y.closest("h3") && !y.matches(".marca-hoy"));
      raiz.querySelectorAll(".segmento").forEach((s) => { const e = s.querySelector('[aria-pressed="true"]'); e.style.backgroundColor = getComputedStyle(s.querySelector(".pildora")).backgroundColor; }); // el fondo del elegido lo pinta la píldora
      const a = cada(raiz), b = cada(c), o = raiz.getBoundingClientRect(), t = c.querySelector(":scope > h3"), base = t ? t.getBoundingClientRect().bottom + 8 : c.getBoundingClientRect().top + parseFloat(getComputedStyle(c).paddingTop) + 1;
      if (a.length !== b.length) return [`${a.length} partes y eran ${b.length}`];
      a.forEach((x, i) => { const s = getComputedStyle(x), z = getComputedStyle(b[i]), r = x.getBoundingClientRect(), q = b[i].getBoundingClientRect();
        for (const k of QUE) if (s[k] !== z[k]) malas.push(`${x.localName}.${x.className} ${k}: ${s[k]} y era ${z[k]}`);
        if (Math.abs(r.height - q.height) > 1 || Math.abs(r.width - q.width) > 1.5 || Math.abs((r.top - o.top) - (q.top - base)) > 2) malas.push(`${x.localName}.${x.className} mide ${[r.width, r.height, r.top - o.top].map(Math.round)} y era ${[q.width, q.height, q.top - base].map(Math.round)}`); });
      return [...new Set(malas)];
    }, w);
    vale(!dif.length, `${w}: mismas letras, colores y medidas (${n})`); if (dif.length) console.log("     " + dif.slice(0, 8).join("\n     "));
    await p.evaluate(() => document.getElementById("fija").remove());
  }
  await p.evaluate(() => { document.documentElement.dataset.tema = "oscuro"; }); await p.waitForTimeout(500);
  await p.locator("#finanzas .w-semana-gasto").screenshot({ path: `/fotos/oscuro-semana-${n}.png` }); await p.evaluate(() => { document.documentElement.dataset.tema = "claro"; });
}

console.log("Lo que se hace en ellas");
{
  const p = pc; await abrir(p); await en(p, "semana-gasto").getByRole("button", { name: "Semana", exact: true }).click();
  const mov = en(p, "movimientos"), fila = (t) => mov.locator("li", { hasText: t }); await mov.scrollIntoViewIfNeeded();
  const deBase = async (q) => rest(ANA, "registros?select=id,titulo,valor,otro_id,nodo_id&" + q);
  await fila("Sin nada").getByRole("button", { name: "Micro" }).click();
  await espera(async () => (await deBase("titulo=eq.Sin%20nada"))[0].otro_id === micro, "un toque le pone la categoría");
  await todas(p, "después de ponerla");
  // Uno que ya tiene categoría no se cambia con un toque, aunque el bloque lo pida.
  await fila("Almuerzo").click({ button: "right" }); const menu = p.locator(".menu-contextual");
  vale(/Editar.*Copiar.*Borrar para siempre/s.test(await menu.innerText()), "el clic derecho en un gasto da su menú de siempre");
  await menu.getByText("Editar…").click(); const d = p.locator("dialog[open]"); await d.locator('input[type="number"]').fill("6300"); await d.getByRole("button", { name: "Guardar" }).click();
  await espera(async () => Number((await deBase("titulo=eq.Almuerzo"))[0].valor) === 6300, "Editar lo guarda");
  await espera(async () => (await fila("Almuerzo").innerText()).includes("6.300"), "y se ve al tiro"); await todas(p, "después de editar");
  p.once("dialog", (x) => x.accept()); await fila("Pan & queso").click({ button: "right" }); await menu.getByText("Borrar para siempre…").click();
  await espera(async () => !(await deBase("titulo=eq.Pan%20%26%20queso")).length, "Borrar lo borra, preguntando antes"); await espera(async () => !(await fila("Pan & queso").count()), "y sale de la lista");
  await todas(p, "después de borrar");
  for (const [que, boton] of [["Anotar gasto", en(p, "semana-gasto").getByRole("button", { name: "Anotar gasto" })], ["+ Anotar", p.locator("#finanzas .w-movimientos > h3 .enlace")]]) {
    await boton.click(); await d.getByLabel("¿Cuánto?").fill("1234"); await d.getByRole("button", { name: "Micro" }).click(); await d.getByLabel("¿Qué fue?").fill("Con " + que.replace("+ ", "")); await d.locator(".anotar-boton").click();
    await espera(async () => (await fila("Con " + que.replace("+ ", "")).count()) === 1, `«${que}» lo anota y aparece`);
  }
  await todas(p, "después de anotar");
  const dona = en(p, "en-que-gastas"); await dona.scrollIntoViewIfNeeded(); await dona.locator(".parte").first().focus(); await p.keyboard.press("Enter");
  await espera(async () => /% del total/.test(await dona.locator(".dona-centro").innerText()), "la dona se elige con el teclado"); await p.waitForTimeout(900);
  await dona.locator(".dona-centro").click(); await espera(async () => !/% del total/.test(await dona.locator(".dona-centro").innerText()), "y se suelta tocando el centro");
  await dona.locator(".parte .trazo").first().click({ button: "right" }); vale((await menu.innerText()).includes("Cambiar el nombre"), "clic derecho en una parte: el menú de esa categoría"); await p.keyboard.press("Escape");
  await en(p, "por-categoria").locator(".categoria").first().click({ button: "right" }); vale((await menu.innerText()).includes("Cambiar el nombre"), "y en Por categoría también"); await p.keyboard.press("Escape");
  // Con el dedo apretado, en el celular.
  await abrir(cel); await en(cel, "semana-gasto").getByRole("button", { name: "Semana", exact: true }).tap(); const f2 = en(cel, "movimientos").locator("li", { hasText: "Almuerzo" }); await f2.scrollIntoViewIfNeeded(); await cel.waitForTimeout(500);
  const b = await f2.boundingBox(), dedo = await cel.context().newCDPSession(cel), donde = [{ x: b.x + 90, y: b.y + 15 }];
  await dedo.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: donde }); await cel.waitForTimeout(800); await dedo.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await espera(async () => (await cel.locator(".menu-contextual").innerText()).includes("Borrar para siempre"), "con el dedo apretado sale el mismo menú"); await cel.keyboard.press("Escape");
}

console.log("¿Son suscripciones?");
{
  const p = pc; await abrir(p, "Suscripciones"); const det = en(p, "detectadas"); await det.scrollIntoViewIfNeeded();
  await iguales(p, "detectadas", "suscripcionesDetectadas", "con dos cobros");
  await p.locator("#finanzas .w-detectadas").screenshot({ path: "/fotos/detectadas-PC-bloque.png" }); await comparar(p, "detectadas", "suscripcionesDetectadas", true); await p.locator("#fija").screenshot({ path: "/fotos/detectadas-PC-fija.png" }); await p.evaluate(() => document.getElementById("fija").remove());
  await det.locator("li", { hasText: "NUBE" }).getByRole("button", { name: "Agregar" }).click();
  await p.waitForTimeout(1200);
  const puesto = await p.evaluate(() => [...document.querySelectorAll("#panel input, dialog[open] input")].map((x) => x.value).join("|")); vale(puesto.includes("1990") && puesto.includes(mas(-4)), "«Agregar» abre el formulario ya lleno: " + puesto);
  await p.keyboard.press("Escape"); await abrir(p, "Suscripciones");
  await det.locator("li", { hasText: "Juegos" }).getByRole("button", { name: "No es" }).click(); await espera(async () => !(await det.locator("li", { hasText: "Juegos" }).count()), "«No es» la saca al tiro");
  await iguales(p, "detectadas", "suscripcionesDetectadas", "después de «No es»"); await abrir(p, "Suscripciones"); await espera(async () => (await det.locator("li").count()) === 1, "y no vuelve al recargar");
}

console.log("Fuera de Finanzas");
{
  const p = pc; await p.goto("http://127.0.0.1:8080/#finanzas-hoy"); await p.reload(); await p.waitForTimeout(3000);
  vale(await p.evaluate(() => !!document.querySelector("#finanzas-hoy .w-por-categoria .caja-bloque")?.shadowRoot.querySelector(".categoria")), "la del escritorio también corre como bloque"); // su aspecto lo compara hoyfinanzas.mjs
  // Una copia en una página: elige el período y lo siguen las demás y Finanzas.
  const ids = await p.evaluate(async (casa) => { const { copiar } = await import("/js/galeria-bloques.js"), { GALERIA } = await import("/js/galeria-datos.js"), { db, recargar } = await import("/js/base.js"); const s = [];
    for (const id of ["semana-de-gasto", "movimientos", "semanas-de-gasto"]) s.push((await copiar(GALERIA.find((b) => b.id === id), null, { usados: [] })).id);
    await db.from("disposiciones").upsert({ apartado: "carpeta:" + casa, columnas: s.map((programado) => ({ programado, ancho: 2, alto: 2 })) }, { onConflict: "owner_id,apartado" }); return s; }, CASA).catch((e) => { console.log("     " + e.message.slice(0, 300)); return []; });
  await p.goto(`http://127.0.0.1:8080/#pagina:${CASA}`); await p.reload(); const t = (x) => p.locator(".cuerpo-pagina > .programado", { hasText: x });
  await espera(async () => ids.length === 3 && (await t("Gasto por semana").locator(".kcal-grande").count()) === 1, "en una página funciona igual");
  await t("Gasto por semana").getByRole("button", { name: "Año", exact: true }).click();
  await espera(async () => (await t("Gasto por semana").locator(".cambiar-dia").innerText()).includes("Este año") && (await t("Últimas semanas").locator(".dia-barra").count()) === 12, "elegir el período lo siguen los otros bloques de la página");
  await espera(async () => (await t("Movimientos").locator("h4 .enlace").count()) === 1, "y «+ Anotar» va junto a su nombre");
  await p.screenshot({ path: "/fotos/pagina.png" });
  await p.evaluate(() => { location.hash = "finanzas"; }); await espera(async () => (await en(p, "semana-gasto").locator(".cambiar-dia").innerText()).includes("Este año"), "y también Finanzas");
}
console.log("Con cientos sin categoría");
{
  const p = pc; await rest(ANA, "registros", { method: "POST", body: JSON.stringify(Array.from({ length: 600 }, (_, i) => r("gasto", "Del banco " + i, 1000 + i, hoy, debito, null, "06:00:00"))) });
  await abrir(p); await en(p, "semana-gasto").getByRole("button", { name: "Semana", exact: true }).click(); const mov = en(p, "movimientos");
  await espera(async () => (await mov.locator("li").count()) > 200 && /Y \d+ más/.test(await mov.locator(".vacio").innerText()), "Movimientos sigue en pie y dice cuántos faltan", 20_000);
  vale((await mov.locator(".elegir-categoria").count()) > 50, "y los primeros traen sus botones"); console.log("     filas: " + await mov.locator("li").count() + ", con botones: " + await mov.locator(".elegir-categoria").count());
}
for (const p of [pc, cel]) vale(!p.errores.length, "sin errores en la página" + (p.errores.length ? ": " + p.errores.join(" / ") : ""));
await nav.close(); const [bien, mal] = resultado(); console.log(`${bien} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
