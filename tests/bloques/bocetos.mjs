// Paso 324: ver correr.sh. Ana (la cuenta dueña) le pide un bloque a Martita, lo ve en boceto, lo cambia y lo aprueba. Aquí
// Martita es de mentira: contesta en el buzón lo mismo que el cerebro (bocetos.mjs de martita/cerebro). Beto no es dueño.
import { webkit } from "playwright";
import { readFileSync } from "node:fs";
import { WEB, vale, espera, token, ANA, BETO, CASA, PIEZA, rest, nav, entrar, tarjeta, releer, resultado, menuDePagina, crearEn } from "./comun.mjs";

const REAL = readFileSync("boceto-tareas.js", "utf8"); // programado por Martita de verdad
const buzon = (q = "") => rest(ANA, "martita_mensajes?conversacion=like.bloque:*&order=creado" + q);
const contesta = async (m, boceto, texto = "Aquí está.") => {
  await rest(ANA, "martita_mensajes?id=eq." + m.id, { method: "PATCH", body: JSON.stringify({ estado: "listo", intentos: 1 }) });
  const r = await rest(ANA, "martita_mensajes", { method: "POST", body: JSON.stringify({ conversacion: m.conversacion, canal: "web", autor: "martita", responde_a: m.id, texto, datos: { boceto } }) });
  if (!r?.[0]) throw new Error(JSON.stringify(r));
};
const pendiente = async () => (await buzon("&estado=eq.procesando"))[0];
const esperaPedido = async (que) => { await espera(pendiente, que); return pendiente(); };
const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Santiago" });
await rest(ANA, "nodos?id=in.(a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003)", { method: "PATCH", body: JSON.stringify({ fecha: hoy + "T15:00:00Z" }) });
const foto = async () => JSON.stringify([await rest(ANA, "bloques?select=id"), await rest(ANA, "bloque_versiones?select=bloque_id"), await rest(ANA, "bloque_permisos?select=bloque_id"), await rest(ANA, "disposiciones?select=apartado,columnas&order=apartado"), await rest(ANA, "nodos?select=id,titulo,estado,archivado,actualizado_en&order=id"), await rest(ANA, "registros?select=id")]);

const { PARTE } = process.env; // pc, iphone o resto: cada una con su base (correr.sh)
const iphone = await webkit.launch();
const pc = PARTE !== "iphone" && await entrar(ANA, CASA), tel = PARTE === "iphone" && await entrar(ANA, CASA, { iphone }), beto = PARTE === "resto" && await entrar(BETO, PIEZA);
const ir = async (p, a) => { await p.evaluate((x) => (x === "pagina" ? null : import("/js/base.js").then((m) => m.irA(x))), a); await p.waitForTimeout(1200); };
const mirar = (p) => p.evaluate(() => import("/js/bocetos.js").then((m) => m.recargarBocetos()));
const lugar = (p, a) => p.locator(a === "pagina" ? "#pagina .crear-bloque" : `#${a} > .franja-bloques .crear-bloque`);
const dentro = (p, a) => lugar(p, a).locator("iframe").contentFrame();
const muestra = (p, a, que) => espera(async () => { await mirar(p); await lugar(p, a).locator(".tarjeta-boceto").scrollIntoViewIfNeeded({ timeout: 1000 }); return (await dentro(p, a).locator("body").innerText({ timeout: 1000 })).includes(que); }, `el boceto muestra «${que}»`);
const cabe = async (p, que) => vale(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nada se desborda: " + que);

for (const [n, p, a] of [["pc", pc, "hoy"], ["iPhone", tel, "pagina"]].filter((x) => x[1] && !beto)) {
  console.log(`\nDe punta a punta (${a}, ${n})`);
  await ir(p, a);
  const c = lugar(p, a), antes = await foto();
  // 1. Escribir
  await crearEn(p, a);
  vale(await c.getByRole("button", { name: "Pedírselo a Martita" }).isVisible(), "la cuenta dueña se lo pide a Martita");
  await c.getByRole("button", { name: "Pedírselo a Martita" }).click();
  vale((await c.locator(".estado-pedido").innerText()).includes("Escribe primero") && !(await buzon()).some((x) => x.estado === "procesando"), "vacío no manda nada");
  await c.locator(".pedir-bloque textarea").first().fill("Mis tareas de la semana, para marcarlas");
  await p.waitForTimeout(400); await p.screenshot({ path: `/fotos/1-escribir-${n}.png` });
  await c.getByRole("button", { name: "Pedírselo a Martita" }).click();
  let m = await esperaPedido("el pedido llega al buzón de Martita");
  vale(m.texto.startsWith("Mis tareas") && m.tomado === null && m.datos.boceto.pagina[a === "hoy" ? "fija" : "carpeta"] === (a === "hoy" ? "hoy" : CASA), "con su página, y sin que lo tome el chat");
  vale((await rest(ANA, "rpc/martita_tomar", { method: "POST", body: "{}" })).length === 0, "el chat (martita_tomar) no lo ve");
  await espera(() => c.getByText("Martita está programando tu bloque").isVisible(), "se ve que está trabajando, en su lugar");
  await p.screenshot({ path: `/fotos/2-espera-${n}.png` });
  // 2. El boceto
  await contesta(m, { nombre: "Tareas de la semana", para_que: "Marcar lo de la semana", codigo: REAL, permisos: ["leer:nodos:tarea", "cambiar:nodos:tarea"], sitios: [] }, "Tus tareas de la semana. Toca una para marcarla.");
  await muestra(p, a, "Regar las plantas");
  vale(await foto() === antes, "con el boceto a la vista no hay ningún bloque guardado ni nada cambiado");
  vale((await c.locator(".uso-boceto").innerText()).includes("escribir sin preguntar"), "dice qué podrá escribir al aprobarlo");
  await dentro(p, a).getByRole("button", { name: "Regar las plantas" }).click(); await p.waitForTimeout(900);
  vale((await dentro(p, a).locator("body").innerText()).includes("Es un boceto") && await foto() === antes, "tocar un botón avisa que es un boceto y no escribe");
  await p.waitForTimeout(300); await p.screenshot({ path: `/fotos/3-boceto-${n}.png` }); await cabe(p, "boceto " + n);
  await c.locator(".decidir-boceto").scrollIntoViewIfNeeded(); await p.waitForTimeout(400); await p.screenshot({ path: `/fotos/3b-decidir-${n}.png` }); await c.locator(".tarjeta-boceto").scrollIntoViewIfNeeded();
  // 3. Señalar y pedir un cambio
  await dentro(p, a).locator("body").evaluate(() => { window.antes = document.querySelector(".lista"); });
  await c.getByRole("button", { name: "Señalar una parte" }).click(); await p.waitForTimeout(300);
  await dentro(p, a).locator(".num").click();
  await espera(async () => (await c.locator(".parte-boceto").innerText()).includes("por hacer"), "señalar dice qué parte se tocó");
  await p.screenshot({ path: `/fotos/4-senalar-${n}.png` });
  await c.locator(".cambios-boceto textarea").fill("Dilo como «pendientes»");
  await c.getByRole("button", { name: "Pedir el cambio" }).click();
  m = await esperaPedido("el cambio le llega a Martita");
  const [v1] = (await buzon(`&conversacion=eq.${m.conversacion}&autor=eq.martita`));
  vale(m.datos.boceto.parte?.camino.includes("span.num") && m.datos.boceto.sobre === v1.id, "con la parte señalada y sobre qué versión");
  await espera(() => c.getByRole("button", { name: "Aprobar" }).isDisabled(), "mientras cambia no se puede aprobar");
  await contesta(m, { nombre: "Tareas de la semana", para_que: "Marcar lo de la semana", codigo: REAL.replace('" por hacer"', '" pendientes"'), permisos: ["leer:nodos:tarea", "cambiar:nodos:tarea"], sitios: [] }, "Listo, ahora dice pendientes.");
  await muestra(p, a, "2 pendientes");
  vale(await dentro(p, a).locator("body").evaluate(() => window.antes === document.querySelector(".lista")), "cambia solo esa parte: la lista es la misma, sin redibujarse");
  // 4. Una versión que falla: se vuelve a la anterior y se le pide a Martita que la arregle, una vez
  await c.locator(".cambios-boceto textarea").fill("otra cosa"); await c.getByRole("button", { name: "Pedir el cambio" }).click();
  await contesta(await esperaPedido("otro cambio"), { nombre: "Rota", para_que: "", codigo: "centro.dibujar(noExiste);", permisos: [], sitios: [] });
  await mirar(p); m = await esperaPedido("si la versión falla al abrirse, se le pide solo que la arregle");
  vale(/noExiste/.test(m.datos.boceto.falla ?? ""), "con el error"); await muestra(p, a, "2 pendientes");
  await contesta(m, { nombre: "Rota", para_que: "", codigo: "centro.dibujar(tampoco);", permisos: [], sitios: [] }); await mirar(p); await p.waitForTimeout(2500);
  vale(!(await pendiente()) && await c.getByRole("button", { name: "Pedir que lo arregle" }).isVisible(), "y si falla de nuevo no insiste: lo decide él");
  await muestra(p, a, "2 pendientes");
  // 5. Recargar no lo pierde
  await p.reload(); await p.waitForTimeout(3000); await p.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); }); await ir(p, a);
  await espera(async () => (await mirar(p), await c.locator(".tarjeta-boceto").isVisible()), "al recargar, el boceto sigue ahí");
  await c.locator(".cambios-boceto textarea").fill("vuelve a lo de antes"); await espera(async () => !(await pendiente()), "sin pedidos dobles");
  await c.getByRole("button", { name: "Pedir el cambio" }).click();
  await contesta(await esperaPedido("se sigue desde ahí"), { nombre: "Tareas de la semana", para_que: "x", codigo: REAL, permisos: ["leer:nodos:tarea", "cambiar:nodos:tarea"], sitios: [] });
  await muestra(p, a, "2 por hacer");
  vale(await foto() === antes, "después de todo eso sigue sin haber nada guardado");
  // 6. Aprobar
  await c.getByRole("button", { name: "Aprobar" }).click();
  await espera(async () => (await rest(ANA, "bloques?select=nombre")).some((b) => b.nombre === "Tareas de la semana"), "al aprobar queda guardado");
  const [b] = await rest(ANA, "bloques?select=id,version,pagina_id&order=creado.desc&limit=1"), [per] = await rest(ANA, "bloque_permisos?bloque_id=eq." + b.id), [ver] = await rest(ANA, "bloque_versiones?bloque_id=eq." + b.id);
  vale(ver.codigo === REAL && b.version === 1, "es exactamente el código aprobado");
  vale(per.encendido && per.escribir && !per.internet && per.visto, "encendido y con permiso de escribir, sin más preguntas");
  const puesto = a === "pagina" ? tarjeta(p, "Tareas de la semana") : p.locator("#hoy > .franja-bloques .cuerpo-pagina > .programado:not(.tarjeta-boceto)");
  await espera(async () => { await releer(p); await puesto.scrollIntoViewIfNeeded({ timeout: 1000 }); return (await puesto.locator("iframe").contentFrame().locator("body").innerText({ timeout: 1000 })).includes("Regar las plantas"); }, "aparece puesto en la página");
  vale(await c.isHidden() && (await (await menuDePagina(p, a)).innerText()).includes("Crear bloque"), "el boceto se cierra y se puede crear otro"); await p.keyboard.press("Escape"); vale(await p.locator(".menu-contextual").count() === 0, "Esc cierra el menú");
  const nombre = n === "pc" ? "Regar las plantas" : "Comprar pan";
  await puesto.locator("iframe").contentFrame().getByRole("button", { name: nombre }).click();
  await espera(async () => (await rest(ANA, `nodos?select=estado&titulo=eq.${encodeURIComponent(nombre)}`))[0].estado === "Hecho", "y ahora sí escribe");
  await p.screenshot({ path: `/fotos/5-puesto-${n}.png` }); await cabe(p, "puesto " + n);
  await rest(ANA, "nodos?titulo=eq." + encodeURIComponent(nombre), { method: "PATCH", body: JSON.stringify({ estado: "Por hacer" }) });
  // 7. «Pedir un cambio» (paso 338): el mismo camino, sobre el bloque que ya está puesto
  const puestoYa = a === "pagina" ? p.locator("#pagina .cuerpo-pagina > .programado:not(.tarjeta-boceto)", { hasText: "Tareas de la semana" }) : puesto;
  const como = async () => JSON.stringify([await rest(ANA, "bloques?select=id,version,archivado,pagina_id&order=id"), await rest(ANA, "disposiciones?select=apartado,columnas&order=apartado")]);
  const pide = async (que) => {
    await puestoYa.scrollIntoViewIfNeeded(); await puestoYa.hover(); await puestoYa.locator(".mas-bloque").click();
    await p.locator(".menu-contextual").getByText("Pedir un cambio", { exact: true }).click();
    await c.locator(".cuadro-pedido textarea").fill(que); await c.getByRole("button", { name: "Pedírselo a Martita" }).click();
    return esperaPedido("el cambio al bloque puesto le llega a Martita");
  };
  const otro = (palabra) => ({ nombre: "Tareas de la semana", para_que: "x", codigo: REAL.replace('" por hacer"', `" ${palabra}"`), permisos: ["leer:nodos:tarea", "cambiar:nodos:tarea"], sitios: [] });
  const antesDelCambio = await como();
  m = await pide("di pendientes");
  const [base] = await buzon(`&conversacion=eq.${m.conversacion}&autor=eq.martita`);
  vale(base.datos.boceto.base && base.datos.boceto.codigo === REAL && base.datos.boceto.bloque.id === b.id && m.datos.boceto.sobre === base.id, "con el código que tiene puesto como punto de partida");
  vale(await c.locator(".decidir-boceto").isHidden(), "lo que ya estaba no se ofrece para aprobar");
  await contesta(m, otro("pendientes")); await muestra(p, a, "pendientes");
  vale(await como() === antesDelCambio && (await c.locator(".tarjeta-boceto h4").innerText()).includes("Boceto del cambio"), "el boceto del cambio no toca el bloque puesto");
  await p.screenshot({ path: `/fotos/7-cambio-${n}.png` }); await cabe(p, "cambio " + n);
  await c.getByRole("button", { name: "Descartar" }).click(); await c.getByRole("button", { name: "¿Descartar el boceto?" }).click(); await espera(() => c.isHidden(), "se descarta");
  vale(await como() === antesDelCambio, "descartar un cambio deja el bloque como estaba, sin archivarlo");
  // Aprobar a medias y descartar: vuelve el código de antes
  m = await pide("di quedan"); await contesta(m, otro("quedan")); await muestra(p, a, "quedan"); await espera(() => c.getByRole("button", { name: "Aprobar" }).isEnabled(), "listo para aprobar");
  await p.route("**/rpc/permitir_bloque", (r) => r.fulfill({ status: 500, json: { message: "se cortó" } })); await c.getByRole("button", { name: "Aprobar" }).click(); await p.waitForTimeout(1500); await p.unroute("**/rpc/permitir_bloque");
  await c.getByRole("button", { name: "Descartar" }).click(); await c.getByRole("button", { name: "¿Descartar el boceto?" }).click(); await espera(() => c.isHidden(), "descartado a medias");
  { const [x] = await rest(ANA, "bloques?select=version,archivado&id=eq." + b.id), [u] = await rest(ANA, `bloque_versiones?bloque_id=eq.${b.id}&version=eq.${x.version}`); vale(!x.archivado && u.codigo === REAL, "a medias: el bloque sigue ahí, con su código de antes"); }
  // Se guardó la versión pero no quedó anotado: descartar la devuelve igual, con lo que tenía aceptado
  m = await pide("di sueltas"); await contesta(m, otro("sueltas")); await muestra(p, a, "sueltas"); await espera(() => c.getByRole("button", { name: "Aprobar" }).isEnabled(), "listo para aprobar");
  const aceptado = async () => JSON.stringify(await rest(ANA, "bloque_permisos?select=encendido,internet,escribir&bloque_id=eq." + b.id)), tenia = await aceptado();
  await p.route("**/rest/v1/martita_mensajes*", (r) => (r.request().method() === "POST" ? r.fulfill({ status: 500, json: { message: "se cortó" } }) : r.fallback()));
  await c.getByRole("button", { name: "Aprobar" }).click(); await p.waitForTimeout(1500); await p.unroute("**/rest/v1/martita_mensajes*"); await p.waitForTimeout(8000);
  await c.getByRole("button", { name: "Descartar" }).click(); await c.getByRole("button", { name: "¿Descartar el boceto?" }).click(); await espera(() => c.isHidden(), "descartado sin anotar");
  { const [x] = await rest(ANA, "bloques?select=version&id=eq." + b.id), [u] = await rest(ANA, `bloque_versiones?bloque_id=eq.${b.id}&version=eq.${x.version}`); vale(u.codigo === REAL && await aceptado() === tenia, "vuelve el código de antes y lo aceptado"); }
  // Aprobar
  const n0 = (await rest(ANA, "bloques?select=id")).length, [{ version: v0 }] = await rest(ANA, "bloques?select=version&id=eq." + b.id), filas = JSON.stringify(await rest(ANA, "disposiciones?select=apartado,columnas&order=apartado"));
  m = await pide("di faltan"); await contesta(m, otro("faltan")); await muestra(p, a, "faltan"); await espera(() => c.getByRole("button", { name: "Aprobar" }).isEnabled(), "listo");
  await c.getByRole("button", { name: "Aprobar" }).click(); await espera(() => c.isHidden(), "se aprueba el cambio");
  { const [x] = await rest(ANA, "bloques?select=version&id=eq." + b.id); vale(x.version === v0 + 1 && (await rest(ANA, "bloques?select=id")).length === n0 && JSON.stringify(await rest(ANA, "disposiciones?select=apartado,columnas&order=apartado")) === filas, "mismo bloque, versión nueva, sin repetirlo ni moverlo"); }
  await espera(async () => { await releer(p); await puestoYa.scrollIntoViewIfNeeded({ timeout: 1000 }); return (await puestoYa.locator("iframe").contentFrame().locator("body").innerText({ timeout: 1000 })).includes("faltan"); }, "y el bloque puesto ya muestra el cambio");
  // Si otro lo cambió mientras tanto, no se pisa
  m = await pide("di otra"); await contesta(m, otro("otra")); await muestra(p, a, "otra"); await espera(() => c.getByRole("button", { name: "Aprobar" }).isEnabled(), "listo");
  await rest(ANA, "rpc/guardar_bloque", { method: "POST", body: JSON.stringify({ p_bloque: b.id, p_nombre: null, p_para_que: null, p_codigo: REAL, p_manifiesto: null, p_pagina: null }) });
  await c.getByRole("button", { name: "Aprobar" }).click(); await p.waitForTimeout(1500);
  { const [x] = await rest(ANA, "bloques?select=version&id=eq." + b.id); vale(x.version === v0 + 2 && await c.locator(".boceto").isVisible(), "si cambió entremedio, no se aprueba encima"); }
  await p.waitForTimeout(8000); // en el celular el aviso del error tapa los botones hasta que se va
  await c.getByRole("button", { name: "Descartar" }).click(); await c.getByRole("button", { name: "¿Descartar el boceto?" }).click(); await espera(() => c.isHidden(), "se descarta");
}

if (beto) {
console.log("\nCancelar, fallar, descartar y sitios de internet");
{ const p = pc, a = "finanzas"; await ir(p, a); const c = lugar(p, a);
  await crearEn(p, a); await c.locator(".pedir-bloque textarea").first().fill("algo que voy a cancelar"); await c.getByRole("button", { name: "Pedírselo a Martita" }).click(); await esperaPedido("se manda");
  await c.getByRole("button", { name: "Cancelar" }).click();
  await espera(async () => await c.locator(".pedir-bloque textarea").first().inputValue() === "algo que voy a cancelar" && await c.locator(".pedir-bloque").first().isVisible(), "cancelar devuelve lo escrito al cuadro");
  vale(!(await pendiente()), "y Martita ya no lo tiene pendiente");
  await c.getByRole("button", { name: "Pedírselo a Martita" }).click(); let m = await esperaPedido("se manda de nuevo");
  await rest(ANA, "martita_mensajes?conversacion=neq." + m.conversacion, { method: "PATCH", body: JSON.stringify({ creado: new Date(Date.now() - 120_000).toISOString() }) });
  await rest(ANA, "martita_mensajes?id=eq." + m.id, { method: "PATCH", body: JSON.stringify({ creado: new Date(Date.now() - 60_000).toISOString() }) });
  await espera(async () => (await mirar(p), await c.locator(".estado-boceto").innerText()).includes("todavía no lo toma"), "si Martita no lo toma, se dice");
  await rest(ANA, "martita_mensajes?id=eq." + m.id, { method: "PATCH", body: JSON.stringify({ estado: "error", error: "Se acabó el cupo." }) });
  await espera(async () => (await mirar(p), await c.locator(".estado-boceto").innerText()).includes("Se acabó el cupo"), "si Martita no puede, dice por qué");
  await c.getByRole("button", { name: "Reintentar" }).click(); m = await esperaPedido("reintentar lo manda igual"); vale(m.texto === "algo que voy a cancelar", "con el mismo texto");
  await contesta(m, { nombre: "Dólar", para_que: "", codigo: `let t; try { t = JSON.parse((await centro.internet("https://a.example.com/dolar")).texto).valor; } catch (e) { t = e.message; } centro.dibujar("<p>dolar " + t + "</p>");`, permisos: [], sitios: ["https://a.example.com/dolar"] });
  await muestra(p, a, "Falta que permitas"); const { salidas } = await import("./comun.mjs"); vale(!salidas.length, "sin permitirlo no sale nada a internet");
  await c.getByRole("button", { name: "Permitir internet" }).click(); await muestra(p, a, "dolar 950");
  const si = c.getByRole("button", { name: "Aprobar" }), campo = c.locator(".cambios-boceto textarea"), cambia = c.getByRole("button", { name: "Pedir el cambio" });
  const dos = (extra) => ({ nombre: "Dólar", para_que: "", codigo: `let t; try { t = JSON.parse((await centro.internet("https://a.example.com/dolar")).texto).valor; } catch (e) { t = e.message; } try { await centro.internet("https://b.example.com/x"); } catch {} ${extra} centro.dibujar("<p>dos " + t + "</p>");`, permisos: [], sitios: ["https://a.example.com/dolar", "https://b.example.com/x"] });
  // Lo aceptado es ese sitio, no «internet»: ni pidiendo otro de frente, ni con una versión de por medio que falló.
  for (const extra of ["noExiste();", ""]) {
    await campo.fill("suma otro sitio"); await cambia.click(); m = await esperaPedido("se pide otra versión"); await contesta(m, dos(extra)); await mirar(p);
    if (extra) { m = await esperaPedido("la que falla se manda a arreglar"); await rest(ANA, "martita_mensajes?id=eq." + m.id, { method: "PATCH", body: JSON.stringify({ estado: "error", error: "no pude" }) }); await muestra(p, a, "dolar 950"); }
  }
  await muestra(p, a, "dos Falta que permitas");
  vale(!salidas.some((x) => x.includes("b.example.com")) && await c.getByRole("button", { name: "Permitir internet" }).isVisible(), "un sitio nuevo vuelve a preguntar, y no salió nada hacia él");
  // Aprobar solo lo que ya se vio: una versión que nunca dibujó no se puede.
  await campo.fill("una que no dibuja"); await cambia.click(); await contesta(await esperaPedido("otra"), { nombre: "Muda", para_que: "", codigo: "await new Promise(() => {}); centro.dibujar('');", permisos: [], sitios: [] });
  await mirar(p); await p.waitForTimeout(1500); vale(await si.isDisabled(), "sin haberse dibujado, no se puede aprobar");
  await campo.fill("vuelve"); await cambia.click(); await contesta(await esperaPedido("y otra"), { nombre: "Dólar", para_que: "", codigo: "centro.dibujar('<p>buena</p>');", permisos: [], sitios: [] }); await muestra(p, a, "buena");
  await espera(() => si.isEnabled(), "dibujada y con sus permisos a la vista, sí");
  // Aprobar a medias (falla el permiso) y después otra versión: un solo bloque, con lo último aprobado.
  const n0 = (await rest(ANA, "bloques?select=id")).length;
  await p.route("**/rpc/permitir_bloque", (r) => r.fulfill({ status: 500, json: { message: "se cortó" } })); await si.click(); await p.waitForTimeout(1500); await p.unroute("**/rpc/permitir_bloque");
  vale((await rest(ANA, "bloques?select=id")).length === n0 + 1 && await c.locator(".boceto").isVisible(), "si se corta a medias, el boceto sigue ahí");
  await p.reload(); await p.waitForTimeout(3000); await p.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); }); await ir(p, a); await muestra(p, a, "buena");
  await campo.fill("otra más"); await cambia.click(); await contesta(await esperaPedido("se cambia después de cortarse"), { nombre: "Final", para_que: "", codigo: "centro.dibujar('<p>final</p>');", permisos: [], sitios: [] }); await muestra(p, a, "final"); await espera(() => si.isEnabled(), "lista"); await si.click();
  await espera(() => c.isHidden(), "se aprueba"); { const bs = await rest(ANA, "bloques?select=id,version&order=creado.desc"), [ult] = await rest(ANA, `bloque_versiones?bloque_id=eq.${bs[0].id}&order=version.desc&limit=1`); vale(bs.length === n0 + 1 && ult.codigo.includes("final"), "no quedó repetido, y tiene lo último aprobado"); }
  // Una versión se cae justo cuando llega la siguiente: la culpa no es de la nueva, que se abre igual.
  await crearEn(p, a); await c.locator(".pedir-bloque textarea").first().fill("tarde"); await c.getByRole("button", { name: "Pedírselo a Martita" }).click();
  await contesta(await esperaPedido("uno que se caerá"), { nombre: "Tarde", para_que: "", codigo: `centro.dibujar('<button data-accion="x">tarde</button>'); await new Promise((r) => centro.alTocar(r)); noExiste();`, permisos: [], sitios: [] }); await muestra(p, a, "tarde");
  await campo.fill("otra"); await cambia.click(); m = await esperaPedido("y otra detrás");
  let suelta, pidio = false; const lenta = new Promise((r) => { suelta = r; }), codigoDe = (u) => u.pathname.endsWith("/martita_mensajes") && u.searchParams.get("select")?.startsWith("boceto:");
  await p.route(codigoDe, async (r) => { pidio = true; await lenta; await r.fallback(); });
  await contesta(m, { nombre: "Nueva", para_que: "", codigo: "centro.dibujar('<p>nueva</p>');", permisos: [], sitios: [] }); await mirar(p); await espera(() => pidio, "llega la nueva");
  await dentro(p, a).getByRole("button", { name: "tarde" }).click(); await p.waitForTimeout(800); suelta(); await muestra(p, a, "nueva"); await p.unroute(codigoDe);
  await espera(() => si.isEnabled(), "la nueva se puede aprobar"); vale(!(await pendiente()), "y no se le pide a Martita arreglar nada");
  await c.getByRole("button", { name: "Descartar" }).click(); await c.getByRole("button", { name: "¿Descartar el boceto?" }).click(); await espera(() => c.isHidden(), "descartado");
  // La primera falla, y su arreglo también: nada que aprobar.
  await crearEn(p, a); await c.locator(".pedir-bloque textarea").first().fill("rota"); await c.getByRole("button", { name: "Pedírselo a Martita" }).click();
  const rota = { nombre: "Rota", para_que: "", codigo: "centro.dibujar(noExiste);", permisos: [], sitios: [] };
  await contesta(await esperaPedido("uno nuevo"), rota); await mirar(p); m = await esperaPedido("se manda a arreglar"); vale((await rest(ANA, "martita_mensajes", { method: "POST", body: JSON.stringify({ conversacion: m.conversacion, canal: "web", autor: "agustin", texto: "x", estado: "procesando", id_externo: m.id_externo }) })).code === "23505", "con dos pestañas, el arreglo se pide una sola vez");
  await contesta(m, rota); await mirar(p); await p.waitForTimeout(2000); vale(await si.isDisabled(), "una versión rota no se puede aprobar");
  await c.getByRole("button", { name: "Pedir que lo arregle" }).click(); await esperaPedido("se pide a mano");
  const antes = await foto(); await c.getByRole("button", { name: "Descartar" }).click(); vale(await c.locator(".boceto").isVisible(), "descartar pregunta antes"); await c.getByRole("button", { name: "¿Descartar el boceto?" }).click();
  await espera(() => c.isHidden(), "descartado, no queda nada a la vista"); vale(await foto() === antes && !(await pendiente()), "no quedó nada, y Martita deja de trabajar en eso");
}

console.log("\nOtra cuenta");
await ir(beto, "hoy"); { const c = lugar(beto, "hoy"); await crearEn(beto, "hoy");
  vale(await c.getByRole("button", { name: "Pedírselo a Martita" }).isHidden() && await c.getByRole("button", { name: "Claude", exact: true }).isVisible() && await c.getByRole("button", { name: "Copiar pedido" }).isVisible(), "Beto abre su IA o copia el pedido");
  vale((await c.locator(".pista").innerText()).includes("Se abre con el pedido copiado"), "y se lo explica"); await beto.screenshot({ path: "/fotos/6-otra-cuenta.png" }); }
{ await beto.keyboard.press("Escape");
  const [suyo] = await rest(BETO, "rpc/guardar_bloque", { method: "POST", body: JSON.stringify({ p_bloque: null, p_nombre: "De Beto", p_para_que: "", p_codigo: "centro.dibujar('<p>hola</p>');", p_manifiesto: { permisos: [], sitios: [] }, p_pagina: null }) });
  await rest(BETO, "disposiciones", { method: "POST", body: JSON.stringify({ apartado: "bloque-en:hoy:" + suyo.id, columnas: [] }) });
  await releer(beto); const b = beto.locator("#hoy > .franja-bloques .cuerpo-pagina > .programado:not(.tarjeta-boceto)", { hasText: "De Beto" }), c = lugar(beto, "hoy");
  await b.scrollIntoViewIfNeeded(); await b.hover(); await b.locator(".mas-bloque").click(); await beto.locator(".menu-contextual").getByText("Pedir un cambio", { exact: true }).click();
  await c.locator(".cuadro-pedido textarea").fill("más grande"); await beto.context().grantPermissions([]);
  vale((await c.locator(".cuadro-pedido label").innerText()).includes("«De Beto»") && await c.getByRole("button", { name: "Pedírselo a Martita" }).isHidden() && await c.locator(".ejemplos-pedido").isHidden(), "Beto pide un cambio a su bloque con su IA");
  await c.getByRole("button", { name: "Copiar pedido" }).click(); await espera(async () => (await c.locator(".estado-pedido").innerText()).length > 0, "se copia, o queda a la vista");
  vale((await c.locator(".cuadro-pedido pre").textContent()).includes(suyo.id), "y el pedido lleva el id del bloque");
  await beto.screenshot({ path: "/fotos/8-cambio-otra-cuenta.png" }); }
const intento = await rest(BETO, "martita_mensajes", { method: "POST", body: JSON.stringify({ conversacion: "bloque:hoy:x", canal: "web", autor: "agustin", texto: "hola", estado: "procesando" }) });
vale(intento?.code === "42501", "y la base no le deja escribirle a Martita " + JSON.stringify(intento));
vale((await rest(BETO, "martita_mensajes?select=id")).length === 0, "ni ver los bocetos de Ana");
}
for (const [n, p] of Object.entries({ pc, tel, beto })) if (p) vale(!p.errores.length, `sin errores en ${n} ${p.errores.join(" / ").slice(0, 300)}`);
const [bien, mal] = resultado(); console.log(`\n${bien} bien, ${mal} mal`); await nav.close(); await iphone.close(); process.exit(mal ? 1 : 0);
