// Los bloques libres de una página Normal (docs/js/libre.js): el boceto aprobado, en la web de verdad. Ver correr.sh.
import { vale, espera, ANA, CASA, ia, rest, nav, entrar, tarjeta, adentro, releer, ajeno, resultado, enPagina, editarPagina } from "./comun.mjs";

const codigo = (n, x) => `centro.dibujar('<div>' + Array.from({ length: ${n} }, (_, i) => '<p style="margin:0;height:30px">${x} ' + (i + 1) + '</p>').join("") + '</div>')`;
for (const [nombre, n] of [["Uno", 3], ["Dos", 5], ["Tres", 2]]) { const r = await ia(ANA, "crear_bloque", { nombre, codigo: codigo(n, nombre), permisos: [], sitios: [], dentro: "Casa" }); vale(r.encendido, "creado " + nombre); }
const LLAVE = "carpeta:" + CASA, vista = async () => (await rest(ANA, `disposiciones?apartado=eq.${LLAVE}`))[0]?.columnas ?? null;
const caja = (p, n) => tarjeta(p, n).first().evaluate((x) => { const r = x.getBoundingClientRect(), c = x.parentElement.getBoundingClientRect(), k = c.width / x.parentElement.offsetWidth; return { x: (r.x - c.x) / k, y: (r.y - c.y) / k, w: r.width / k, h: r.height / k, sx: r.x, sy: r.y, sw: r.width, sh: r.height }; });
const cerca = (a, b, t = 1.5) => ["x", "y", "w", "h"].every((k) => Math.abs(a[k] - b[k]) <= t);
const editar = (p) => editarPagina(p), dock = (p, name) => p.locator(".dock-bloques").getByRole("button", { name, exact: true }), icono = (p, name) => p.locator(".iconos-bloque").getByRole("button", { name, exact: true });
const quieto = (p) => p.waitForTimeout(450);
const arrastrar = async (p, de, dx, dy, { alt, soltar = true } = {}) => { if (alt) await p.keyboard.down("Alt"); await p.mouse.move(de[0], de[1]); await p.mouse.down(); await p.mouse.move(de[0] + dx / 2, de[1] + dy / 2, { steps: 4 }); await p.mouse.move(de[0] + dx, de[1] + dy, { steps: 4 }); if (soltar) { await p.mouse.up(); await quieto(p); } if (alt) await p.keyboard.up("Alt"); };
const titulo = (c) => [c.sx + 60, c.sy + 18];

console.log("pc");
const p = await entrar(ANA, CASA); await p.setViewportSize({ width: 1360, height: 2200 }); await releer(p); // alta: cerca del borde la página se desliza sola
await espera(async () => (await p.locator(".cuerpo-pagina > .programado .caja-bloque").count()) === 3, "los tres se ven");
await p.waitForTimeout(800);
const antes = await vista(), grilla = [await caja(p, "Uno"), await caja(p, "Dos"), await caja(p, "Tres")];
await p.screenshot({ path: "/fotos/1-grilla.png" });
const vidrio = (x, n) => tarjeta(x, n).first().evaluate((e) => getComputedStyle(e).backdropFilter !== "none");
vale(await vidrio(p, "Uno") && await vidrio(p, "Tres"), "sin elegir nada, van en vidrio");
await editar(p); await quieto(p);
const enEdicion = [await caja(p, "Uno"), await caja(p, "Dos"), await caja(p, "Tres")];
vale(enEdicion.every((c, i) => cerca(c, grilla[i])), "al entrar a editar nada se mueve " + JSON.stringify([grilla, enEdicion].map((l) => l.map((c) => [c.x, c.y, c.w, c.h].map(Math.round).join()))));
await dock(p, "Listo").click(); await p.waitForTimeout(600);
vale(JSON.stringify(await vista()) === JSON.stringify(antes) && await p.locator(".dock-bloques").count() === 0 && await p.locator(".cuerpo-pagina.libre").count() === 0, "«Listo» sin tocar nada no guarda nada, y sigue la grilla");

await editar(p); await quieto(p);
const marca = await adentro(p, "Uno").locator("p").first().elementHandle(); await marca.evaluate((x) => { x.soyElMismo = true; });
let c = await caja(p, "Uno");
await arrastrar(p, titulo(c), 137, 333, { alt: true });
let d = await caja(p, "Uno");
vale(Math.abs(d.y - c.y - 333) < 2, `queda justo donde lo sueltas (${Math.round(d.y - c.y)})`);
vale(cerca(await caja(p, "Dos"), enEdicion[1]) && cerca(await caja(p, "Tres"), enEdicion[2]), "los demás no se corren");
vale(await marca.evaluate((x) => x.isConnected && x.soyElMismo).catch(() => false), "moverlo no lo recarga");
vale((await p.locator(".iconos-bloque button").evaluateAll((l) => l.map((b) => b.ariaLabel).join(","))) === "Pedir un cambio,Apariencia,Duplicar,Traer al frente,Enviar atrás,Propiedades,Quitar", "lo que se hace con él sale en íconos, cada uno con su nombre");
vale(await p.locator(".iconos-bloque button").evaluateAll((l) => l.every((b) => b.title === b.ariaLabel && b.querySelector("svg path") && !b.innerText.trim())), "todos con dibujo y sin texto");
await p.screenshot({ path: "/fotos/2-iconos.png" });
// Estirar desde cada lado.
await icono(p, "Traer al frente").click(); await quieto(p);
for (const [l, dx, dy] of [["se", -160, 40], ["w", 30, 0], ["n", 0, -25], ["nw", 20, 15]]) {
  c = await caja(p, "Uno"); const t = await tarjeta(p, "Uno").locator(".t-" + l).boundingBox();
  await arrastrar(p, [t.x + t.width / 2, t.y + t.height / 2], dx, dy, { alt: true }); d = await caja(p, "Uno");
  const bien = (l.includes("w") ? Math.abs(d.x + d.w - c.x - c.w) < 2 && Math.abs(d.x - c.x - dx) < 2 : Math.abs(d.x - c.x) < 2) && (l.includes("n") ? Math.abs(d.y + d.h - c.y - c.h) < 2 && Math.abs(d.y - c.y - dy) < 2 : Math.abs(d.y - c.y) < 2);
  vale(bien, `estira desde «${l}» y el lado contrario no se mueve`);
}
{ const t = await tarjeta(p, "Uno").locator(".t-se").boundingBox(); await arrastrar(p, [t.x + 5, t.y + 5], -2000, -2000); d = await caja(p, "Uno"); vale(Math.round(d.w) === 72 && Math.round(d.h) === 48, `lo más chico es 72 × 48 (${Math.round(d.w)} × ${Math.round(d.h)})`); await p.keyboard.press("Control+z"); await quieto(p); vale(!cerca(await caja(p, "Uno"), d), "Ctrl Z lo devuelve"); }
// Guías, y que se vea la línea mientras se mueve.
c = await caja(p, "Uno"); { const o = await caja(p, "Tres"); await arrastrar(p, titulo(c), o.x - c.x + 4, 0, { soltar: false }); vale(await p.locator(".guia-bloque.de-lado.se-ve").count() === 1, "sale la guía"); await p.screenshot({ path: "/fotos/3-guia.png" }); await ajeno(p); await p.waitForTimeout(200); vale(await p.locator(".moviendo").count() === 1, "un cambio de afuera a medio arrastre no lo corta"); await p.mouse.up(); await quieto(p); d = await caja(p, "Uno"); vale(Math.abs(d.x - o.x) < 0.6, "se pega al borde del otro"); }
c = await caja(p, "Uno"); await arrastrar(p, titulo(c), 90, 60, { soltar: false }); await p.keyboard.press("Escape"); await p.mouse.up(); await quieto(p); vale(cerca(await caja(p, "Uno"), c), "Esc a medio arrastre lo deja donde estaba");
// Encima de otro: capas.
{ const o = await caja(p, "Dos"); c = await caja(p, "Uno"); await arrastrar(p, titulo(c), o.x + 30 - c.x, o.y + 60 - c.y, { alt: true }); }
const z = (n) => tarjeta(p, n).first().evaluate((x) => Number(x.style.zIndex));
await icono(p, "Traer al frente").click(); await quieto(p); vale(await z("Uno") > await z("Dos"), "al frente");
await p.screenshot({ path: "/fotos/4-encima.png" });
await icono(p, "Enviar atrás").click(); await quieto(p); vale(await z("Uno") < await z("Dos"), "atrás");
// Apariencia.
await icono(p, "Apariencia").click(); const v = p.locator(".ventanita-bloques");
await v.getByLabel("Nombre").fill("Mi bloque"); await v.getByRole("button", { name: "Violeta" }).click(); await v.getByRole("button", { name: "Con color" }).click(); await v.getByLabel("Borde").check(); await quieto(p);
await p.screenshot({ path: "/fotos/5-apariencia.png" });
const suyo = p.locator('.cuerpo-pagina > .programado[data-color="violeta"]');
vale(await suyo.count() === 1 && (await suyo.locator("h4").innerText()).toLowerCase().includes("mi bloque") && await suyo.getAttribute("data-fondo") === "color" && await suyo.getAttribute("data-borde") === "si", "nombre, color, fondo y borde se ven al tiro");
await p.keyboard.press("Escape"); vale(await v.count() === 0 && await p.locator(".dock-bloques").count() === 1, "Esc cierra la ventanita y sigue editando");
// De fábrica en vidrio; «Liso» se elige y queda.
const liso = v.getByRole("button", { name: "Liso" });
await tarjeta(p, "Dos").focus(); await icono(p, "Apariencia").click(); await quieto(p);
vale(await v.getByRole("button", { name: "Vidrio" }).getAttribute("aria-pressed") === "true", "la ventanita marca Vidrio de fábrica");
await liso.click(); await quieto(p);
vale(!(await vidrio(p, "Dos")) && await liso.getAttribute("aria-pressed") === "true", "«Liso» se puede elegir");
await p.keyboard.press("Escape");
// Duplicar y quitar, con deshacer.
await suyo.focus(); await p.keyboard.press("Control+d"); await quieto(p);
vale(await suyo.count() === 2, "duplicar deja dos"); await espera(async () => (await suyo.nth(1).locator(".caja-bloque body").innerText()).includes("Uno 1"), "y la copia corre");
await p.keyboard.press("Control+z"); await quieto(p); vale(await suyo.count() === 1, "deshacer la quita"); await p.keyboard.press("Control+Shift+z"); await quieto(p); vale(await suyo.count() === 2, "y rehacer la trae");
await tarjeta(p, "Tres").focus(); await icono(p, "Quitar").click(); await p.waitForTimeout(700); vale(await tarjeta(p, "Tres").count() === 0, "quitar");
await p.locator("#mensaje").getByRole("button", { name: "Deshacer" }).click(); await quieto(p); vale(await tarjeta(p, "Tres").count() === 1, "y «Deshacer» del aviso lo trae");
// Teclado.
await tarjeta(p, "Tres").focus(); c = await caja(p, "Tres"); await p.keyboard.press("ArrowDown"); await p.keyboard.press("Control+ArrowDown"); await p.keyboard.press("Shift+ArrowDown"); await quieto(p); d = await caja(p, "Tres");
vale(Math.abs(d.y - c.y - 11) < 1 && Math.abs(d.h - c.h - 10) < 1 && await p.evaluate(() => document.activeElement?.matches(".grupo-carpeta")), "flechas: 10 px, con Ctrl 1 px, con Mayús estiran, y el foco sigue ahí");
// Agregar desde la galería, arrastrando.
await dock(p, "Agregar un bloque").click(); await quieto(p); await p.screenshot({ path: "/fotos/6-galeria.png" });
{ const n = await p.locator(".cuerpo-pagina > .grupo-carpeta").count(), b = await v.getByRole("button", { name: /^Gastos del mes/ }).boundingBox();
  await p.mouse.move(b.x + 40, b.y + 40); await p.mouse.down(); await p.mouse.move(700, 500, { steps: 6 }); vale(await p.locator(".bloque-nuevo").count() === 1, "se arrastra desde la galería"); await p.screenshot({ path: "/fotos/7-arrastra-nuevo.png" }); await p.mouse.up();
  await espera(async () => (await p.locator(".cuerpo-pagina > .grupo-carpeta").count()) === n + 1 && !(await p.locator(".bloque-nuevo").count()), "y queda puesto"); }
await quieto(p); await dock(p, "Bloques de esta página").click(); vale(await v.locator("li").count() === await p.locator(".cuerpo-pagina > .grupo-carpeta").count(), "la lista los trae todos"); await p.keyboard.press("Escape");
// Volver a como estaba y deshacerlo; guardar y recargar.
const todo = async () => JSON.stringify(await p.locator(".cuerpo-pagina > .grupo-carpeta").evaluateAll((l) => l.map((x) => [x.dataset.pieza, x.style.translate, x.style.width, x.style.height, x.style.zIndex])));
const editado = await todo(); await dock(p, "Volver a como estaba").click(); await quieto(p); vale(cerca(await caja(p, "Uno"), enEdicion[0]), "«Volver a como estaba»"); await p.locator("#mensaje").getByRole("button", { name: "Deshacer" }).click(); await quieto(p); vale(await todo() === editado, "y se puede deshacer");
await dock(p, "Listo").click(); await p.waitForTimeout(1200); await p.screenshot({ path: "/fotos/8-listo.png", fullPage: true });
const guardada = await vista(); vale(guardada.every((s) => s.lugar) && guardada.some((s) => s.copia === 2) && !guardada.some((s) => s.cel), "se guardó cada lugar, la copia y nada del celular");
vale(await todo() === editado, "al salir queda igual que editando");
const q = await entrar(ANA, CASA); await q.setViewportSize({ width: 1360, height: 2200 }); await espera(async () => (await q.locator(".cuerpo-pagina.libre > .grupo-carpeta").count()) === guardada.length, "al volver a entrar sigue libre"); await q.waitForTimeout(500);
vale(await q.locator(".cuerpo-pagina > .grupo-carpeta").evaluateAll((l) => l.map((x) => x.style.translate).join()) === JSON.parse(editado).map((x) => x[1]).join(), "y cada uno en su lugar");
// Ventana más angosta: se angostan en proporción.
{ const a = await caja(q, "Tres"), A = await q.locator(".cuerpo-pagina").evaluate((x) => x.offsetWidth); await q.setViewportSize({ width: 1000, height: 2200 }); await q.waitForTimeout(500); const b = await caja(q, "Tres"), B = await q.locator(".cuerpo-pagina").evaluate((x) => x.offsetWidth); vale(Math.abs(b.w / B - a.w / A) < 0.003 && Math.abs(b.h - a.h) < 1, "en una ventana angosta se angosta en proporción y el alto sigue"); await q.setViewportSize({ width: 1360, height: 2200 }); }
// Con zoom de la web, el puntero no se corre.
await q.evaluate(() => import("/js/apariencia.js").then((m) => m.cambiar({ zoom: m.ZOOMS.find((x) => x > 1) }))); await q.waitForTimeout(600); await editar(q); await quieto(q); await tarjeta(q, "Tres").scrollIntoViewIfNeeded();
c = await caja(q, "Tres"); await arrastrar(q, [c.sx + 14, c.sy + 12], -40, 50, { alt: true }); d = await caja(q, "Tres"); vale(Math.abs(d.sy - c.sy - 50) < 2 && (Math.abs(d.sx - c.sx + 40) < 2 || d.x === 0), "con la web acercada, sigue al puntero " + JSON.stringify([c.sy, d.sy, c.sx, d.sx, c.x, d.x, await q.locator(".cuerpo-pagina").evaluate((x) => [x.offsetWidth, x.getBoundingClientRect().width, getComputedStyle(document.documentElement).zoom, innerHeight])])); await q.context().close();
// Fija: ordenada como siempre, con sus controles de siempre.
await enPagina(p, "Tipo de página"); await p.getByRole("menuitemradio", { name: "Fija", exact: true }).click(); await p.waitForTimeout(1000);
vale(await p.locator(".cuerpo-pagina.libre").count() === 0 && await p.locator(".cuerpo-pagina > .grupo-carpeta").evaluateAll((l) => l.every((x) => !x.style.translate)), "en Fija va la grilla");
await editar(p); await quieto(p); vale(await p.locator(".dock-bloques").count() === 0 && await p.locator(".esquina-bloque").count() > 0, "y se edita como siempre"); await p.getByRole("button", { name: "Volver a como estaba" }).click(); await quieto(p);
await enPagina(p, "Tipo de página"); await p.getByRole("menuitemradio", { name: "Normal", exact: true }).click(); await p.waitForTimeout(1000); vale(await p.locator(".cuerpo-pagina.libre").count() === 1, "y al volver a Normal siguen donde estaban");
// El menú de un bloque, sin editar.
await tarjeta(p, "Tres").scrollIntoViewIfNeeded(); await tarjeta(p, "Tres").hover(); await tarjeta(p, "Tres").locator(".mas-bloque").click(); vale(await p.locator(".menu-contextual svg.icono").count() >= 5, "el menú «⋯» lleva los mismos íconos"); await p.screenshot({ path: "/fotos/9-menu.png" }); await p.getByRole("menuitem", { name: "Apariencia" }).click(); await quieto(p); vale(await v.count() === 1 && await p.locator(".dock-bloques").count() === 1, "«Apariencia» desde ahí entra a editar"); await p.keyboard.press("Escape"); await dock(p, "Listo").click(); await p.waitForTimeout(500);
// «Pedir un cambio» desde los íconos: guarda y lo abre.
await editar(p); await quieto(p); await tarjeta(p, "Tres").focus(); await p.keyboard.press("ArrowDown"); await quieto(p); await icono(p, "Pedir un cambio").click(); await p.waitForTimeout(900); vale(await p.locator(".dock-bloques").count() === 0 && await p.locator(".pedir-bloque:visible, .crear-bloque:visible").count() > 0, "«Pedir un cambio» guarda y se abre como siempre"); await p.keyboard.press("Escape"); await p.reload(); await p.waitForSelector(".cuerpo-pagina .grupo-carpeta"); await p.waitForTimeout(900);
// Al irse a otro apartado, la barra no se queda.
await editar(p); await quieto(p); await p.evaluate(() => import("/js/base.js").then((x) => x.irA("hoy"))); await p.waitForTimeout(1200); vale(!(await p.locator(".dock-bloques:visible").count()), "la barra no se queda en otro apartado");
for (const tema of ["claro", "oscuro"]) { const t = await entrar(ANA, CASA); await t.evaluate((x) => import("/js/apariencia.js").then((m) => m.cambiar({ tema: x, estilo: "libreta" })), tema); await t.waitForTimeout(500); await editar(t); await quieto(t); await suyoDe(t).last().click({ position: { x: 60, y: 12 } }); await quieto(t); vale(!(await vidrio(t, "Tres")), "en Libreta no hay vidrio, " + tema); await t.screenshot({ path: `/fotos/libreta-${tema}.png` }); await t.context().close(); }
function suyoDe(x) { return x.locator('.cuerpo-pagina > .programado[data-color="violeta"]'); }
vale((await vista()).find((s) => s.apariencia?.fondo === "liso"), "y «Liso» quedó guardado");
vale(!p.errores.length, "sin errores en la página " + p.errores.join(" | "));

console.log("celular");
const delPc = await vista();
const m = await entrar(ANA, CASA, { celular: true }); await m.setViewportSize({ width: 360, height: 780 }); await releer(m); await m.waitForTimeout(1500);
const orden = () => m.locator(".cuerpo-pagina > .grupo-carpeta").evaluateAll((l) => l.map((x) => [x.dataset.pieza, x.getBoundingClientRect().top, x.offsetWidth]).sort((a, b) => a[1] - b[1]));
const o1 = await orden(), W = await m.locator(".cuerpo-pagina").evaluate((x) => x.offsetWidth); vale(o1.length === guardada.length && o1.every((x) => x[2] === W), "una columna, a todo el ancho"); vale(await m.locator(".cuerpo-pagina > .programado .dibujo-bloque").evaluateAll((l) => l.every((d) => d.scrollHeight <= d.clientHeight + 1)), "y cada bloque se ve entero, sin barra por dentro"); await m.screenshot({ path: "/fotos/cel-1.png", fullPage: true });
await editar(m); await quieto(m); vale(await m.locator(".asa-bloque:visible").count() === o1.length, "los puntos para mover están a la vista en todos");
vale(await m.locator(".dock-bloques").evaluate((x) => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }), "la barra cabe en 360 px");
const cdp = await m.context().newCDPSession(m), dedo = async (x, y, dy) => { const t = (type, yy) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y: yy }] }); await t("touchStart", y); for (let i = 1; i <= 8; i++) { await t("touchMove", y + (dy * i) / 8); await m.waitForTimeout(16); } await t("touchEnd"); await quieto(m); };
const primero = m.locator(".cuerpo-pagina > .grupo-carpeta").nth(await m.locator(".cuerpo-pagina > .grupo-carpeta").evaluateAll((l) => l.indexOf([...l].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0])));
{ const a = await primero.locator(".asa-bloque").boundingBox(), h = await primero.evaluate((x) => x.offsetHeight); await dedo(a.x + 20, a.y + 20, h + 80); const o2 = await orden(); vale(o2[0][0] !== o1[0][0] && o2[1][0] === o1[0][0], "con el dedo en los puntos cambia de puesto " + JSON.stringify([o1, o2].map((l) => l.map((x) => x[0].slice(0, 4))))); }
await primero.scrollIntoViewIfNeeded(); await primero.tap({ position: { x: 150, y: 14 } }); await quieto(m); vale(await icono(m, "Subir").count() === 1 && await icono(m, "Traer al frente").count() === 0, "en el celular los íconos son subir y bajar"); await m.screenshot({ path: "/fotos/cel-2-iconos.png" });
vale(await m.locator(".iconos-bloque").evaluate((x) => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }), "los íconos caben en 360 px");
await icono(m, "Subir").tap(); await quieto(m); vale((await orden())[0][0] === o1[0][0], "«Subir» lo devuelve arriba");
await icono(m, "Apariencia").tap(); await quieto(m); await m.screenshot({ path: "/fotos/cel-3-apariencia.png" }); await m.locator(".velo-bloques").tap({ position: { x: 20, y: 20 } });
{ await primero.scrollIntoViewIfNeeded(); await m.waitForTimeout(200); const t = await primero.locator(".t-s").boundingBox(), h = await primero.evaluate((x) => x.offsetHeight); await dedo(t.x + t.width / 2, t.y + t.height / 2, 70); const h2 = await primero.evaluate((x) => x.offsetHeight); vale(Math.abs(h2 - h - 70) < 3, `se estira desde abajo (${h} → ${h2})`); }
await dock(m, "Listo").tap(); await m.waitForTimeout(1000); const fin = await vista(); vale(fin.every((s) => s.cel?.orden !== undefined) && fin.some((s) => s.cel.alto) && fin.every((s, i) => JSON.stringify(s.lugar) === JSON.stringify(delPc[i].lugar)), "se guarda solo lo del celular: el computador no cambia");
vale(!m.errores.length, "sin errores en el celular " + m.errores.join(" | "));
// Una página en grilla, editada primero en el celular: el computador sigue en la grilla.
await rest(ANA, `disposiciones?apartado=eq.${LLAVE}`, { method: "DELETE" }); const n = await entrar(ANA, CASA, { celular: true }); await releer(n); await n.waitForTimeout(1200); await editar(n); await quieto(n); await n.locator(".cuerpo-pagina > .grupo-carpeta").first().tap({ position: { x: 150, y: 14 } }); await icono(n, "Bajar").tap(); await quieto(n); await dock(n, "Listo").tap(); await n.waitForTimeout(900);
const sola = await vista(); vale(sola?.length && sola.every((s) => s.cel && !s.lugar), "editada en el celular no guarda lugares del computador"); const w = await entrar(ANA, CASA); await releer(w); await w.waitForTimeout(1000); vale(await w.locator(".cuerpo-pagina.libre").count() === 0, "y el computador sigue como estaba");
vale(JSON.stringify(sola.map((s) => s.programado ?? s.muestra)) === JSON.stringify((await vista()).map((s) => s.programado ?? s.muestra)), "y en el mismo orden de lista");
// Una página que quedó vacía se puede abrir a editar y dejar; y si la carpeta se archiva editando, la barra se va.
await rest(ANA, `disposiciones?apartado=eq.${LLAVE}`, { method: "PATCH", body: JSON.stringify({ columnas: [{ vacia: true }] }) }); await w.reload(); await w.locator("#pagina .w-pagina-carpeta").waitFor(); await w.waitForTimeout(1200); await editar(w); await quieto(w); await dock(w, "Listo").click({ timeout: 4000 }).catch(() => {}); await quieto(w); vale(await w.locator(".dock-bloques").count() === 0, "vacía, «Listo» sale");
await editar(w); await quieto(w); await w.evaluate((id) => import("/js/base.js").then((m) => { m.datos.nodo.delete(id); document.dispatchEvent(new CustomEvent("datos", { detail: {} })); }), CASA); await w.waitForTimeout(600); vale(await w.locator(".dock-bloques").count() === 0, "si la carpeta desaparece editando, la barra no se queda"); vale(!w.errores.length, "sin errores " + w.errores.join(" | "));
const [bien, mal] = resultado(); console.log(`${bien} bien, ${mal} mal`); await nav.close(); process.exit(mal ? 1 : 0);
