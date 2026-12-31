// Los bloques programados cargan desde el inicio, se ven mientras cambian de tamaño y miden lo que su contenido. Ver correr.sh.
import { vale, espera, ANA, CASA, ia, nav, entrar, tarjeta, adentro, releer, resultado } from "./comun.mjs";

const filas = (n) => `let v = 0; const pinta = () => { v++; centro.dibujar('<div class="todo">' + Array.from({ length: ${n} }, (_, i) => '<p style="margin:0;height:30px">fila ' + (i + 1) + '</p>').join("") + '<b id="fin">fin</b></div>'); }; pinta(); centro.alCambiar(pinta);`;
const ANCHO = `centro.dibujar('<div style="display:flex;flex-wrap:wrap;gap:8px">' + Array.from({ length: 12 }, (_, i) => '<p style="margin:0;width:180px;height:60px;background:#8884">caja ' + (i + 1) + '</p>').join("") + '</div>');`;
const SITIO = `const pinta = async () => { try { centro.dibujar("dolar " + JSON.parse((await centro.internet("https://a.example.com/dolar")).texto).valor); } catch (e) { centro.dibujar("sin dolar " + e.message); } }; await pinta(); centro.alCambiar(pinta);`;
for (const [nombre, codigo, sitios] of [["Corto", filas(2)], ["Mediano", filas(14)], ["Largo", filas(100)], ["Cajas", ANCHO], ["Dolar", SITIO, ["https://a.example.com/dolar"]], ["Cuadro", `requestAnimationFrame(() => centro.dibujar("en su cuadro"));`]]) {
  const r = await ia(ANA, "crear_bloque", { nombre, codigo, permisos: [], sitios: sitios ?? [], dentro: "Casa" });
  vale(r.encendido, "creado " + nombre + " " + JSON.stringify(r.error ?? r.aviso ?? ""));
}
const enHoy = await ia(ANA, "crear_bloque", { nombre: "EnHoy", codigo: filas(3), permisos: [], pagina: "hoy" });
vale(enHoy.encendido, "creado EnHoy");
const mide = (p, n) => tarjeta(p, n).evaluate((x) => { const d = x.querySelector(".dibujo-bloque"); return { filas: x.filas, alto: x.offsetHeight, ancho: x.offsetWidth, barra: d.scrollHeight > d.clientHeight + 1 || x.scrollHeight > x.clientHeight + 1 }; });

for (const [que, celular] of [["pc", false], ["celular", true]]) {
  console.log(que);
  const p = await entrar(ANA, CASA, { celular });
  if (celular) await p.setViewportSize({ width: 360, height: 780 });
  await releer(p);
  // Sin deslizar nada.
  await espera(async () => (await p.locator(".cuerpo-pagina > .programado .caja-bloque").count()) === 6, "los seis se abren sin bajar hasta ellos");
  await espera(async () => (await adentro(p, "Dolar").innerText()).includes("dolar 950"), "el que usa internet también trae lo suyo");
  await p.waitForTimeout(4500); // antes se cerraban a los 3 s de no verse
  vale(await p.locator(".cuerpo-pagina > .programado .caja-bloque").count() === 6, "y siguen abiertos");
  vale(await p.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith("caja-abierta:")).length) < 5, "los que no se ven no quedan marcados como posible caída");
  const m = Object.fromEntries(await Promise.all(["Corto", "Mediano", "Largo", "Cajas"].map(async (n) => [n, await mide(p, n)])));
  console.log("       " + JSON.stringify(m));
  vale(!m.Corto.barra && !m.Mediano.barra && !m.Cajas.barra, "lo que cabe se ve entero, sin barra");
  vale(m.Corto.filas <= 2 && m.Mediano.filas > 3, "cada uno mide lo que su contenido");
  vale(m.Largo.barra && m.Largo.filas === 6, "una lista larga se desliza por dentro");
  await espera(() => tarjeta(p, "Largo").evaluate((x) => { const d = x.querySelector(".dibujo-bloque"), f = x.querySelector(".caja-bloque"); d.scrollTop = 1e6; return f.getBoundingClientRect().bottom <= d.getBoundingClientRect().bottom + 1 && f.offsetHeight > 3000; }), "y se llega hasta el final");
  await p.screenshot({ path: `/fotos/${que}.png`, fullPage: true });

  // Recorrer la página no deja marcados los que ya no se ven; uno que dibuja en su cuadro no se da por caído sin haberse visto.
  await tarjeta(p, "Largo").scrollIntoViewIfNeeded(); await p.waitForTimeout(17_000);
  await p.evaluate(() => document.querySelector(".cuerpo-pagina").firstElementChild.scrollIntoView()); await p.waitForTimeout(800);
  const marcas = await p.evaluate(() => { const alto = innerHeight, vistos = [...document.querySelectorAll(".programado .caja-bloque")].filter((x) => { const r = x.closest(".programado").getBoundingClientRect(); return r.width && r.bottom >= 0 && r.top <= alto && r.right >= 0 && r.left <= innerWidth; }).length; return { marcas: Object.keys(sessionStorage).filter((k) => k.startsWith("caja-abierta:")).length, vistos }; });
  vale(marcas.marcas <= marcas.vistos + 1, "al recorrerla, la marca queda solo en los que se ven " + JSON.stringify(marcas));
  await tarjeta(p, "Cuadro").scrollIntoViewIfNeeded(); await espera(async () => (await adentro(p, "Cuadro").innerText()).includes("en su cuadro"), "el que dibuja en su cuadro aparece al verlo");

  // Estirarlo: la misma caja, a la vista, y el alto sigue al contenido.
  await p.getByRole("button", { name: "Editar página" }).click(); await p.waitForTimeout(400);
  vale(await p.locator(".cuerpo-pagina > .programado .caja-bloque").count() === 6, "editando se siguen viendo");
  const t = tarjeta(p, "Cajas"), marco = await t.locator(".caja-bloque p").first().elementHandle();
  await marco.evaluate((x) => { x.soyElMismo = true; });
  // Libre: en el computador se angosta y el alto queda como lo dejaste (lo de adentro se desliza); en el celular se estira desde abajo.
  await t.click({ position: { x: 90, y: 14 } }); await p.waitForTimeout(400);
  if (celular) await t.locator(".t-s").evaluate((x) => x.scrollIntoView({ block: "center" })); await p.waitForTimeout(300); const alto0 = (await mide(p, "Cajas")).alto;
  const e = await t.locator(celular ? ".t-s" : ".t-e").boundingBox(), dx = celular ? 0 : -m.Cajas.ancho / 2, dy = celular ? 60 : 0;
  await p.mouse.move(e.x + e.width / 2, e.y + e.height / 2); await p.mouse.down(); await p.mouse.move(e.x + e.width / 2 + dx, e.y + e.height / 2 + dy, { steps: 8 }); await p.waitForTimeout(500);
  const durante = await mide(p, "Cajas");
  await p.screenshot({ path: `/fotos/${que}-estirando.png` });
  vale(celular ? Math.abs(durante.alto - alto0 - 60) < 4 : durante.ancho < m.Cajas.ancho * 0.6 && durante.alto === m.Cajas.alto && durante.barra, "se estira a la vista " + JSON.stringify([m.Cajas, durante]));
  await p.mouse.up(); await p.waitForTimeout(500);
  vale(await marco.evaluate((x) => x.isConnected && x.soyElMismo).catch(() => false), "y no se recargó");
  await tarjeta(p, "Cajas").focus(); await p.keyboard.press("ArrowUp"); await p.waitForTimeout(500);
  vale(await marco.evaluate((x) => x.isConnected && x.soyElMismo).catch(() => false), "moverlo tampoco lo recarga");
  if (celular) await p.getByRole("button", { name: "Bloques de esta página" }).click();
  await p.getByRole("button", { name: "Volver a como estaba" }).click(); await p.waitForTimeout(500); await p.getByRole("button", { name: "Listo" }).click(); await p.waitForTimeout(700);
  vale(!(await mide(p, "Cajas")).barra && (await mide(p, "Cajas")).filas === m.Cajas.filas && (await mide(p, "Cajas")).ancho === m.Cajas.ancho, "al descartar vuelve a su tamaño, en la grilla");
  // Donde no hay moveBefore un iframe se recargaba; uno directo sigue como estaba.
  await p.evaluate(() => { const c = document.querySelector(".cuerpo-pagina"); c.append(c.querySelector(".programado")); });
  await p.waitForTimeout(2500);
  vale(await p.locator(".cuerpo-pagina > .programado .caja-bloque").count() === 6 && !(await p.locator(".cuerpo-pagina").innerText()).includes("se detuvo"), "al moverlo sin moveBefore sigue ahí");

  // Las páginas fijas: sin esperar al llegar.
  await p.evaluate(() => import("/js/base.js").then((x) => x.irA("hoy"))); await p.waitForTimeout(celular ? 2500 : 900);
  const hoy = p.locator("#hoy > .franja-bloques .programado", { hasText: "EnHoy" });
  vale((await hoy.locator(".caja-bloque body").innerText({ timeout: 3000 }).catch(() => "")).includes("fila 3"), "en Hoy ya está dibujado, sin bajar");
  await p.evaluate(() => import("/js/base.js").then((x) => x.irA("finanzas"))); await p.waitForTimeout(3500);
  console.log("       ventanas de Finanzas: " + JSON.stringify(await p.locator("#finanzas .ventana:has(.caja-bloque)").evaluateAll((xs) => xs.map((x) => { const d = x.querySelector(".dibujo-bloque"); return [x.className, x.clientHeight, x.scrollHeight, d.clientHeight, d.scrollHeight, x.querySelector(".caja-bloque").offsetHeight]; }))));
  vale(await p.locator("#finanzas .ventana:has(.caja-bloque)").evaluateAll((xs) => xs.length > 0 && xs.every((x) => { const d = x.querySelector(".dibujo-bloque"); return d.scrollHeight <= d.clientHeight + 1; })), "las ventanas de Finanzas no llevan barra por dentro");
  await p.screenshot({ path: `/fotos/${que}-finanzas.png` });
  await p.evaluate(() => document.dispatchEvent(new CustomEvent("cuenta", { detail: false }))); await p.waitForTimeout(500);
  vale(await p.locator(".caja-bloque").count() === 0, "al cerrar la sesión no queda ninguno abierto");
  vale(!p.errores.length, "sin errores en la página " + p.errores.join(" | "));
  // Uno que congeló la página (aquí, la marca que queda puesta; congelarla de verdad, en tests/caja/directo.mjs) no se abre solo.
  if (!celular) {
    const cargar = async () => { await p.goto(`http://127.0.0.1:8080/#pagina:${CASA}`); await p.reload(); await p.waitForSelector(".cuerpo-pagina .programado"); await p.waitForTimeout(3500); await p.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); }); };
    await p.addInitScript(() => { if (!sessionStorage.trampa) return; const de = Storage.prototype.removeItem; Storage.prototype.removeItem = function (k) { if (!k.startsWith("bloque-corriendo:")) de.call(this, k); }; });
    await p.evaluate(() => { sessionStorage.trampa = "1"; }); await cargar(); await p.evaluate(() => { sessionStorage.removeItem("trampa"); });
    const parados = async () => (await p.locator(".cuerpo-pagina > .programado", { hasText: "se quedó pegado y congeló la página" }).count());
    for (const v of ["al volver", "y a la segunda tampoco"]) { await cargar(); await espera(async () => (await parados()) === 6, "el que congeló la página no se abre solo, " + v); }
    await tarjeta(p, "Corto").scrollIntoViewIfNeeded(); await p.screenshot({ path: "/fotos/pegado.png" });
    await tarjeta(p, "Corto").getByRole("button", { name: "Volver a abrirlo" }).click(); await espera(async () => (await adentro(p, "Corto").innerText({ timeout: 1000 })).includes("fila 1"), "si la persona quiere, se abre");
    await cargar(); await espera(async () => (await parados()) === 5 && (await adentro(p, "Corto").innerText({ timeout: 1000 })).includes("fila 1"), "y ese queda abierto; los demás siguen esperando");
    // Si la página se cayó sin saber cuál fue, los que estaban a la vista preguntan, y siguen preguntando al recargar.
    await tarjeta(p, "Corto").scrollIntoViewIfNeeded(); await p.waitForTimeout(500);
    const k = await p.evaluate(() => Object.keys(sessionStorage).filter((x) => x.startsWith("caja-abierta:"))); vale(k.length > 0, "el que está a la vista lleva su marca de caída");
    await p.addInitScript((k) => { if (!localStorage.yaCayo) { localStorage.yaCayo = 1; for (const x of k) sessionStorage.setItem(x, "1"); } }, k);
    for (const v of ["al volver", "y a la segunda"]) { await cargar(); await espera(async () => (await parados()) === 6, "después de una caída sin culpable tampoco se abre solo, " + v); }
  }
  await p.context().close();
}
await nav.close();
const [bien, mal] = resultado();
console.log(`${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
