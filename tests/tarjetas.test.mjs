// Paso 290: las tarjetas de encargos y comandos, iguales en el chat y por voz.
import { test } from "node:test";
import assert from "node:assert/strict";
import { tarjetaDe, tituloDeEncargo, tituloDeComando, resumenDeResultado, ultimoDeLaCharla, venceA, enModoPlan } from "../docs/js/tarjetas-datos.js";
import { encargosDe } from "../docs/js/encargos-datos.js";

const ahora = Date.parse("2026-12-22T12:00:00Z");
const hace = (seg) => new Date(ahora - seg * 1e3).toISOString();
const ella = (id, seg, datos, texto = "x") => ({ id, autor: "martita", estado: "listo", texto, datos, creado: hace(seg) });
const tu = (id, seg, texto = "Sí", estado = "listo") => ({ id, autor: "agustin", estado, texto, datos: {}, creado: hace(seg) });
const E = { id: "e1", titulo: "Web - tarjetas del chat", resumen: "Rediseña el chat.", encargo: "Prompt completo\ncon detalles", sesion: "web.chat" };
const info = { texto: E.encargo, titulo: E.titulo, resumen: E.resumen, sesion: E.sesion };
const voz = (vence, id = "e1") => ({ encargo_voz: { id, titulo: E.titulo, resumen: E.resumen, texto: E.encargo, sesion: E.sesion, vence } });
const ver = (id, filas) => tarjetaDe(filas.find((f) => f.id === id), filas, encargosDe(filas, null, ahora), ahora);

test("lo propuesto por chat y por voz se ve igual; cambia solo cómo se contesta", () => {
  const chat = ver("p", [ella("p", 5, { encargo: E })]), hablado = ver("p", [ella("p", 5, voz(ahora + 30e3))]);
  for (const k of ["tipo", "titulo", "sesion", "resumen", "estado", "nombre", "tono"]) assert.equal(chat[k], hablado[k], k);
  assert.deepEqual(chat.detalles, [{ nombre: "Encargo completo", texto: E.encargo }]);
  assert.deepEqual(hablado.detalles, chat.detalles);
  assert.deepEqual(chat.botones.map((b) => b.manda), ["Sí", "No"]);
  assert.equal(chat.propuesta, "p");
  assert.equal(hablado.botones, undefined);
  assert.match(hablado.nota, /en voz alta/);
});

test("una sola tarjeta que va cambiando: espera, un momento, en curso, terminado", () => {
  const filas = [ella("p", 50, { encargo: E })];
  assert.equal(ver("p", filas).estado, "espera");
  filas.push(tu("s", 10, "Sí", "procesando"));
  assert.equal(ver("p", filas).estado, "contestando");
  filas[1].estado = "listo";
  filas.push(ella("m", 8, { encargado: "e1", encargo_info: info }, "Enviado."));
  assert.equal(ver("p", filas).estado, "curso");
  assert.equal(ver("m", filas), null); // «Enviado» es un mensaje corriente
  filas.push(ella("r", 2, { encargo_listo: "e1", ok: true, encargo_info: info }, "Claude Code terminó.\n\n[Sesión «web.chat»; abrirla a mano: martita-sesion web.chat]\nQuedó listo el chat.\n\n- Falta unir el PR"));
  assert.equal(ver("p", filas).estado, "listo");
  const r = ver("r", filas);
  assert.deepEqual([r.titulo, r.sesion, r.estado, r.resumen], [E.titulo, E.sesion, "listo", "Quedó listo el chat."]);
  assert.match(r.detalles[0].texto, /Falta unir el PR/);
});

test("cancelado, fallido, vencido o por hablar de otra cosa: ya no espera ni deja botones", () => {
  const p = ella("p", 50, { encargo: E });
  assert.equal(ver("p", [p, tu("s", 9, "No"), ella("m", 8, { encargo_cancelado: "e1" })]).nombre, "Cancelado");
  assert.equal(ver("p", [p, tu("s", 9), ella("m", 8, { encargo_fallo: "e1" })]).nombre, "No se mandó");
  assert.equal(ver("p", [p, tu("s", 9, "¿qué hora es?"), ella("m", 8, {})]).estado, "no");
  assert.equal(ver("p", [ella("p", 601, { encargo: E })]).estado, "no");
  assert.equal(ver("p", [ella("p", 90, voz(ahora - 1))]).estado, "no");
  assert.equal(ver("p", [ella("p", 601, { encargo: E })]).botones, undefined);
});

test("con otro encargo que terminó entremedio, la propuesta sigue esperando y el botón dice a cuál contesta", () => {
  const filas = [ella("p", 50, { encargo: E }), ella("r", 5, { encargo_listo: "otro", ok: true }, "Claude Code terminó.\n\nListo")];
  assert.equal(ultimoDeLaCharla(filas).id, "p");
  const t = ver("p", filas);
  assert.equal(t.estado, "espera");
  assert.equal(t.propuesta, "p");
  assert.match(t.nota, /con el botón/);
});

test("mientras no contesta se ve «Un momento», también en un comando largo y por voz", () => {
  const c = ella("p", 400, { comando: { comando: "apt-get update", nivel: "web", paso: 1 } });
  assert.equal(ver("p", [c, tu("s", 300, "Sí", "procesando")]).estado, "contestando");
  const v = ella("p", 40, voz(ahora + 20e3));
  assert.equal(ver("p", [v, { ...tu("s", 3), canal: "voz" }]).estado, "contestando");
  assert.equal(ver("p", [v, { ...tu("s", 31), canal: "voz" }]).estado, "no");
});

test("la tarjeta muestra solo el encargo, también en los de antes que traían contexto (paso 293)", () => {
  const v = voz(ahora + 20e3); v.encargo_voz.contexto = "Agustín: hola";
  for (const d of [{ encargo: { ...E, contexto: "Agustín: hola" } }, v]) assert.deepEqual(ver("p", [ella("p", 5, d)]).detalles.map((x) => x.texto), [E.encargo]);
});

test("si la vuelve a preguntar no repite la tarjeta, y el botón apunta a la última pregunta", () => {
  const filas = [ella("p", 50, { encargo: E }), tu("s", 20, "sí, eso"), ella("p2", 10, { encargo: E }, "Todavía no hice nada.\n\nQuiero encargarle…")];
  assert.deepEqual(ver("p2", filas), { texto: "Todavía no hice nada." });
  assert.equal(ver("p", filas).propuesta, "p2");
});

test("los de antes (sin id, título ni resumen) también salen en tarjeta y encuentran su envío", () => {
  const viejo = { encargo: "Arregla el menú de la web", sesion: "web.menu-lateral" };
  const filas = [ella("p", 50, { encargo: viejo }), tu("s", 9), ella("m", 8, { encargado: "z", encargo_info: { texto: viejo.encargo, sesion: viejo.sesion } })];
  const t = ver("p", filas);
  assert.deepEqual([t.titulo, t.resumen, t.estado], ["Web - menu lateral", viejo.encargo, "curso"]);
  assert.equal(tituloDeEncargo({}), "Encargo a Claude Code");
});

test("un comando: a la vista mientras espera, y su salida plegada al terminar", () => {
  const c = { comando: "systemctl restart gatus", nivel: "web", paso: 1 }, p = ella("p", 50, { comando: c });
  const t = ver("p", [p]);
  assert.deepEqual([t.tipo, t.titulo, t.estado, t.propuesta], ["comando", "Servidor - reiniciar gatus", "espera", "p"]);
  assert.deepEqual(t.detalles, [{ nombre: "Comando", codigo: c.comando, fijo: true }]);
  const filas = [p, tu("s", 9), ella("r", 8, { ejecutado: c.comando }, "Falló (código 1).\n```\nno existe\n```")];
  assert.equal(ver("p", filas).estado, "fallo");
  assert.equal(ver("p", filas).detalles[0].fijo, false);
  assert.match(ver("p", filas).resumen, /más abajo/);
  const r = ver("r", filas);
  assert.deepEqual([r.estado, r.resumen, r.detalles.map((d) => d.codigo)], ["fallo", "Falló (código 1).", ["no existe", c.comando]]);
  assert.equal(ver("r", [ella("r", 8, { ejecutado: "x" }, "Hecho.\n```\n(sin salida)\n```")]).resumen, "Terminó sin errores.");
});

test("el título de un comando nunca esconde lo demás que hace", () => {
  assert.equal(tituloDeComando("apt-get install -y --no-remove htop jq"), "Servidor - instalar htop jq");
  for (const c of ["systemctl restart gatus; rm -rf /srv", "systemctl restart gatus && reboot", "rm -rf /"]) assert.equal(tituloDeComando(c), "Servidor - comando de administrador");
});

test("la segunda pregunta de una instalación dice qué escribir y no trae botón de sí", () => {
  const t = ver("p", [ella("p", 5, { comando: { comando: "apt-get install -y --no-remove htop", nivel: "instalar", paso: 2, paquetes: "htop" } })]);
  assert.match(t.resumen, /«instalar htop»/);
  assert.deepEqual(t.botones.map((b) => b.manda), ["No"]);
});

test("el resumen de un resultado es su primer párrafo, sin marcas; si no hay más, no hay qué desplegar", () => {
  assert.deepEqual(resumenDeResultado("**Listo.** El `menú` quedó bien."), { resumen: "Listo. El menú quedó bien.", hayMas: false });
  assert.deepEqual(resumenDeResultado("Listo:\n- uno\n- dos"), { resumen: "Listo:", hayMas: true });
  assert.ok(resumenDeResultado("palabra ".repeat(80)).resumen.length <= 221);
});

test("sabe cuándo deja de esperar", () => {
  assert.equal(venceA(ella("p", 0, voz(ahora + 5e3)), ahora), ahora + 5e3);
  assert.equal(venceA(ella("p", 0, { encargo: E }), ahora), ahora + 600e3);
  assert.equal(venceA(ella("p", 0, {}), ahora), null);
  assert.equal(venceA(null, ahora), null);
});

test("modo plan: manda la última respuesta que lo dice, aunque después lleguen avisos que no", () => {
  assert.equal(enModoPlan([]), false);
  assert.equal(enModoPlan([ella("a", 50, {})]), false); // respuestas de antes del modo plan
  const activo = [ella("a", 50, { plan: false }), tu("b", 40, "modo plan"), ella("c", 30, { plan: true }), ella("d", 20, { encargo_listo: "e9" }), tu("e", 10, "ya")];
  assert.equal(enModoPlan(activo), true);
  assert.equal(enModoPlan([...activo, ella("f", 5, { plan: false })]), false);
});

test("paso 308: en curso lleva su sesión; si no se pudo, el motivo, el encargo entero y Reintentar", () => {
  const sesion_claude = { enlace: "https://claude.ai/code/session_01Abc", cuantas: 30, subs: [{ nombre: "Revisar", tipo: "dwight", estado: "listo", desde: hace(9) }] };
  const filas = [ella("p", 50, { encargo: E }), tu("s", 45), ella("m", 40, { encargado: "e1", encargo_info: info, sesion_claude })];
  let t = ver("p", filas);
  assert.deepEqual([t.estado, t.enlace, t.subs.length, t.cuantas, t.reintentar], ["curso", sesion_claude.enlace, 1, 30, undefined]);
  filas.push(ella("r", 5, { encargo_listo: "e1", ok: false, encargo_info: info }, "Claude Code no pudo.\n\nYou've hit your 5-hour limit · resets 9:20pm (America/Santiago)"));
  t = ver("r", filas);
  assert.deepEqual([t.estado, t.resumen, t.reintentar, t.enlace], ["fallo", "Se acabó tu cupo de 5 horas de Claude. Se renueva a las 21:20.", "e1", sesion_claude.enlace]);
  assert.deepEqual(t.detalles.map((d) => d.nombre), ["Resultado completo", "Encargo completo"]);
  assert.deepEqual([ver("p", filas).enlace, ver("p", filas).reintentar], [sesion_claude.enlace, undefined]);
  filas.push(ella("n", 1, { encargado: "e2", reintento_de: "e1", encargo_info: info }));
  t = ver("r", filas);
  assert.equal(t.reintentar, undefined);
  assert.match(t.nota, /Se está reintentando/);
});

test("el modelo con que trabaja se ve al proponer (chat y voz), mandado y terminado; los de antes no lo dicen", () => {
  for (const [modelo, nombre] of [["sonnet", "Sonnet"], ["opus", "Opus"], [undefined, ""], ["otro", ""]]) {
    const v = voz(ahora + 30e3);
    v.encargo_voz.modelo = modelo;
    assert.equal(ver("p", [ella("p", 5, v)]).modelo, nombre);
    const filas = [ella("p", 50, { encargo: { ...E, modelo } }), ella("m", 8, { encargado: "e1", encargo_info: { ...info, modelo } }),
      ella("r", 2, { encargo_listo: "e1", ok: true, encargo_info: { ...info, modelo } }, "Claude Code terminó.\n\nListo.")];
    assert.deepEqual([ver("p", filas).modelo, ver("r", filas).modelo], [nombre, nombre]);
    assert.equal(encargosDe(filas, null, ahora)[0].modelo, modelo);
  }
});

// ---------- Unir un PR (paso 320) ----------
const U = { id: "u1", pr: 325, titulo: "Paso 320 · Unir", cambia: "Un botón.", pruebas: "si", pendientes: ["aplicar la base de datos"], despues: "" };
test("PR: la tarjeta dice qué cambia, las pruebas y lo que queda, y se contesta con sus botones", () => {
  const t = ver("p", [ella("p", 5, { unir: U })]);
  assert.equal(t.estado, "espera"); assert.equal(t.titulo, "Unir el PR #325"); assert.equal(t.propuesta, "p"); assert.deepEqual(t.botones.map((b) => b.manda), ["Sí", "No"]);
  assert.deepEqual(t.datos.map((d) => d[0]), ["Qué cambia", "Pruebas", "Queda después"]);
  assert.match(t.datos[1][1], /según Claude Code/); assert.match(t.datos[2][1], /Aplicar la base de datos\. Este botón no lo hace/);
  for (const pruebas of ["nosabe", undefined, "<b>sí</b>"]) assert.match(ver("p", [ella("p", 5, { unir: { ...U, pruebas } })]).datos[1][1], /No consta/);
});
test("PR: espera, un momento, unido; o no se unió; vencida; y la vieja manda a la nueva", () => {
  const p = ella("p", 60, { unir: U }), est = (...mas) => ver("p", [p, ...mas]).estado;
  assert.equal(est(tu("s", 5, "Sí", "procesando")), "contestando");
  assert.equal(est(tu("s", 5), ella("r", 1, { unido: 325, unir_id: "u1" })), "listo");
  assert.equal(est(ella("r", 1, { unir_fallo: "u1" })), "fallo"); assert.equal(est(ella("r", 1, { unir_cancelado: "u1" })), "cancelado");
  assert.equal(est(ella("r", 1, { unido: 325 })), "listo"); // se unió por otro lado
  assert.equal(est(ella("r", 2, { unir_cancelado: "u1" }), ella("r2", 1, { unido: 325, unir_id: "u2" })), "cancelado");
  assert.equal(est(ella("r", 1, { unir_fallo: "u1", unir_dudoso: true })), "dudoso");
  assert.equal(est(ella("r", 1, { unir: { ...U, id: "u2" } })), "repetida"); assert.equal(est(ella("r", 1, {})), "no");
  assert.equal(ver("v", [ella("v", 11 * 60, { unir: U })]).botones, undefined);
  assert.equal(venceA(p, ahora), Date.parse(p.creado) + 10 * 60e3);
});
test("PR hablado: se confirma con «únelo», sin botones", () => {
  const f = ella("v", 5, { unir_voz: { ...U, vence: ahora + 30e3 } }), t = ver("v", [f]);
  assert.equal(t.estado, "espera"); assert.equal(t.botones, undefined); assert.match(t.nota, /únelo/); assert.equal(venceA(f, ahora), ahora + 30e3);
  assert.equal(venceA(f, ahora + 31e3), null);
});
test("el aviso de un encargo ofrece unir los PR que dejó, hasta que se unen", () => {
  const a = ella("a", 60, { encargo_listo: "e9", ok: true, prs: [325, "7", -1, 326], encargo_info: info }, "Claude Code terminó.\n\nListo.");
  assert.deepEqual(ver("a", [a]).porUnir, [325, 326]);
  assert.deepEqual(ver("a", [a, ella("r", 1, { unido: 325, unir_id: "u1" })]).porUnir, [326]);
  assert.deepEqual(ver("a", [a, ella("r", 1, { unir_no: 325, unir_cerrado: true })]).porUnir, [326]); assert.deepEqual(ver("a", [a, ella("r", 1, { unir_no: 325 })]).porUnir, [325, 326]);
  assert.deepEqual(ver("a", [a, { ...tu("s", 1), datos: { unido: 325 } }]).porUnir, [325, 326]); // solo lo dice Martita
  assert.deepEqual(encargosDe([a], null, ahora)[0].prs, [325, 326]);
});

test("paso 327: lo que aprobaste y no partió se reenvía desde su tarjeta", () => {
  const filas = [ella("p", 5, { encargo: E }), tu("s", 4), ella("n", 3, { encargo_fallo: E.id, encargo_info: info }, "No pude mandárselo a Claude Code: queda poca memoria")];
  const t = ver("p", filas);
  assert.deepEqual([t.estado, t.reintentar], ["no", E.id]);
});
