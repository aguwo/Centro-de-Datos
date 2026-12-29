// Paso 287: los encargos a Claude Code, armados con los mensajes del buzón.
import { test } from "node:test";
import assert from "node:assert/strict";
import { encargosDe, textoReintentar, tituloDe, cuando, motivoDeLimite, enlaceValido } from "../docs/js/encargos-datos.js";

const ahora = Date.parse("2026-12-22T12:00:00Z");
const hace = (min) => new Date(ahora - min * 60e3).toISOString();
const msg = (id, datos, min, texto = "x") => ({ id, autor: "martita", texto, datos, creado: hace(min) });
const info = { texto: "Arregla el menú", sesion: "web.menu" };

test("mandado sin resultado: en curso; con resultado: terminado, con la sesión y el texto limpio", () => {
  const envio = msg("1", { encargado: "a", encargo_info: info }, 20);
  const [e] = encargosDe([envio], null, ahora);
  assert.deepEqual([e.estado, e.sesion, e.texto], ["curso", "web.menu", "Arregla el menú"]);
  const fin = msg("2", { encargo_listo: "a", ok: true, encargo_info: info }, 5, "Claude Code terminó.\n\n[Sesión «web.menu»; abrirla a mano: martita-sesion web.menu]\nListo el menú.");
  const lista = encargosDe([fin, envio], null, ahora);
  assert.equal(lista.length, 1);
  assert.deepEqual([lista[0].estado, lista[0].resultado], ["listo", "Listo el menú."]);
});

test("si falló se dice, también en los de antes (sin ok ni info) y aunque falte el envío", () => {
  assert.equal(encargosDe([msg("2", { encargo_listo: "a", ok: false }, 5, "No supe más del encargo.")], null, ahora)[0].estado, "fallo");
  assert.equal(encargosDe([msg("2", { encargo_listo: "a" }, 5, "Claude Code no pudo.\n\nSe cortó")], null, ahora)[0].estado, "fallo");
  const [viejo] = encargosDe([msg("2", { encargo_listo: "a" }, 5, "Claude Code terminó.\n\nHecho")], null, ahora);
  assert.deepEqual([viejo.estado, viejo.resultado, viejo.texto], ["listo", "Hecho", ""]);
});

test("mucho rato sin resultado: sin noticias, no «en curso» para siempre", () => {
  assert.equal(encargosDe([msg("1", { encargado: "a" }, 81)], null, ahora)[0].estado, "perdido");
});

test("espera tu «sí» solo si es el último mensaje y sigue vigente", () => {
  const chat = (min) => msg("p", { encargo: { encargo: "Arregla el menú", sesion: "web.menu" } }, min);
  assert.equal(encargosDe([], chat(9), ahora)[0].estado, "espera");
  assert.equal(encargosDe([], chat(11), ahora).length, 0);
  const voz = (vence) => msg("v", { encargo_voz: { ...info, vence } }, 0);
  assert.equal(encargosDe([], voz(ahora + 30e3), ahora)[0].voz, true);
  assert.equal(encargosDe([], voz(ahora - 1), ahora).length, 0);
  assert.equal(encargosDe([], msg("c", { comando: { nivel: "web" } }, 1), ahora).length, 0);
});

test("primero lo que espera, después lo que corre y al final lo terminado, lo más nuevo arriba", () => {
  const filas = [msg("1", { encargo_listo: "viejo", ok: true }, 300), msg("2", { encargo_listo: "nuevo", ok: true }, 1), msg("3", { encargado: "corre" }, 30)];
  const lista = encargosDe(filas, msg("p", { encargo: { encargo: "otro" } }, 1), ahora);
  assert.deepEqual(lista.map((e) => e.id), ["p", "corre", "nuevo", "viejo"]);
  assert.equal(tituloDe(lista), "Encargos · 1 espera tu «sí» · 1 trabajando");
  assert.equal(tituloDe([]), "Encargos");
});

test("cuándo: minutos cerca, después la hora", () => {
  assert.equal(cuando(hace(0), ahora), "recién");
  assert.equal(cuando(hace(12), ahora), "hace 12 min");
  assert.doesNotMatch(cuando(hace(90), ahora), /hace/);
});

const LIMITE = "Claude Code no pudo.\n\n[Sesión «web.menu»; abrirla a mano: martita-sesion web.menu]\nYou've hit your 5-hour limit · resets 9:20pm (America/Santiago)";
const URL_OK = "https://claude.ai/code/session_01Abc";

test("paso 308: el enlace y las sub sesiones de la sesión salen en todos sus encargos, con lo más nuevo", () => {
  const con = (id, enc, min, enlace, sesion = "web.menu") => msg(id, { encargado: enc, encargo_info: { ...info, sesion }, sesion_claude: { enlace, cuantas: 1, subs: [{ nombre: "Revisar", tipo: "dwight", estado: "curso", desde: hace(1) }] } }, min);
  const lista = encargosDe([con("2", "b", 10, URL_OK), con("1", "a", 50, "https://claude.ai/code/session_vieja"), con("3", "c", 5, "javascript:alert(1)", "web.otra")], null, ahora);
  const de = (id) => lista.find((e) => e.id === id);
  assert.deepEqual([de("a").enlace, de("b").enlace, de("c").enlace], [URL_OK, URL_OK, ""]);
  assert.deepEqual([de("a").subs[0].nombre, de("a").subs[0].nombreEstado, de("a").subs[0].tono], ["Revisar", "Trabajando", "acento"]);
  for (const x of [`${URL_OK}?a=1`, `${URL_OK}\n`, "https://claude.ai.malo.cl/code/session_1", "http://claude.ai/code/session_1", null, undefined, {}]) assert.equal(enlaceValido(x), "");
});

test("paso 308: se reintenta lo que no se pudo, una vez y mientras el servidor lo guarda", () => {
  const envio = (min) => msg("1", { encargado: "a", encargo_info: info }, min), fin = (min, ok = false) => msg("2", { encargo_listo: "a", ok, encargo_info: info }, min, LIMITE);
  const de = (filas, pidiendo) => encargosDe(filas, null, ahora, pidiendo).find((e) => e.id === "a");
  assert.equal(de([envio(20), fin(5)]).reintento, "si");
  assert.match(de([envio(20), fin(5)]).motivo, /21:20/);
  assert.equal(de([envio(20), fin(5)], new Set(["a"])).reintento, "pidiendo");
  assert.equal(de([envio(20), fin(5), msg("3", { encargado: "b", reintento_de: "a", encargo_info: info }, 1)]).reintento, "curso");
  assert.equal(de([envio(20), fin(5), msg("3", { reintento_fallo: "a" }, 1)]).reintento, "no");
  assert.equal(de([envio(90)]).reintento, "si"); // sin noticias
  assert.equal(de([envio(20)]).reintento, undefined);
  assert.equal(de([envio(20), fin(5, true)]).reintento, undefined);
  assert.equal(de([envio(9 * 1440), fin(8 * 1440)]).reintento, "no"); // y se dice por qué
});

test("paso 308: el motivo del cupo, en palabras y con la hora de renovación", () => {
  const m = (t) => motivoDeLimite(t, hace(0));
  assert.equal(m(LIMITE), "Se acabó tu cupo de 5 horas de Claude. Se renueva a las 21:20.");
  assert.equal(m("You've hit your weekly limit · resets Dec 25, 3pm (America/Santiago)"), "Se acabó tu cupo semanal de Claude. Se renueva el 25 de diciembre a las 15:00.");
  assert.equal(m("You've hit your limit · resets 12am (UTC)"), "Se acabó tu cupo de Claude. Se renueva a las 00:00 (UTC).");
  assert.equal(m("You've hit your 5-hour limit · resets mañana"), "Se acabó tu cupo de 5 horas de Claude. Se renueva: mañana.");
  assert.equal(m("Se cortó la conexión"), "");
});

test("un reintento que tampoco pudo: desde el viejo se reenvía el último de la cadena", () => {
  const de = (filas) => new Map(encargosDe(filas, null, ahora).map((e) => [e.id, e]));
  const cadena = [msg("1", { encargado: "a", encargo_info: info }, 60), msg("2", { encargo_listo: "a", ok: false, encargo_info: info }, 50), msg("3", { encargado: "b", reintento_de: "a", encargo_info: info }, 40), msg("4", { encargo_listo: "b", ok: false, reintento_de: "a", encargo_info: info }, 30)];
  assert.deepEqual([de(cadena).get("a").reintento, de(cadena).get("a").reintentarId], ["si", "b"]);
  assert.equal(de([...cadena, msg("5", { reintento_fallo: "b" }, 1)]).get("a").reintento, "no");
  assert.equal(de([...cadena.slice(0, 3), msg("4", { encargo_listo: "b", ok: true, encargo_info: info }, 30)]).get("a").reintento, "hecho");
});

test("lo aprobado que no partió sale como «No pudo», con su razón, y se puede reenviar", () => {
  const [e] = encargosDe([msg("1", { encargo_fallo: "a", encargo_info: info }, 5, "No pude mandárselo a Claude Code: queda poca memoria")], null, ahora);
  assert.deepEqual([e.estado, e.reintento, e.reintentarId, e.noPartio], ["fallo", "si", "a", true]);
  assert.match(e.motivo, /poca memoria/);
  assert.deepEqual(encargosDe([msg("1", { encargo_fallo: "a" }, 5)], null, ahora), []); // los de antes no traen qué se pidió
});

test("sin cupo no se reenvía nada hasta que se renueve, y el botón dice desde cuándo", () => {
  const limite = (cual) => `Claude Code no pudo.\n\nYou've hit your ${cual} limit · resets 11:59pm (America/Santiago)`;
  const ahora = Date.parse("2026-12-23T12:00:00-03:00"), hace = (min) => new Date(ahora - min * 60e3).toISOString();
  const f = (id, texto, min) => ({ id: `m${id}`, texto, creado: hace(min), datos: { encargo_listo: id, ok: false, encargo_info: info } });
  const ver = (cual) => encargosDe([f("a", "Claude Code no pudo.\n\nSe cortó", 30), f("b", limite(cual), 10)], null, ahora).find((e) => e.id === "a");
  assert.equal(ver("5-hour").renueva, Date.parse("2026-12-23T23:59:00-03:00"));
  assert.match(ver("5-hour").cupo, /cupo de 5 horas/);
  assert.equal(ver("weekly Opus").renueva, null); // el de un solo modelo no frena a los demás
  assert.match(textoReintentar(ahora + 60e3, ahora), /^Reintentar a las \d\d:\d\d$/);
  assert.match(textoReintentar(ahora + 48 * 3600e3, ahora), /^Reintentar el .+ a las \d\d:\d\d$/);
  assert.equal(textoReintentar(ahora - 1, ahora), "Reintentar");
});

test("Paso 361: lo programado se ve, se cancela y deja de estarlo al partir", async () => {
  const { programadosDe, textoReintentar } = await import("../docs/js/encargos-datos.js");
  const fila = (creado, datos) => ({ creado, datos });
  const filas = [fila("1", { programado: { id: "a", cuando: 5 } }), fila("2", { programado: { id: "b", plan: "p", paso: 3, tras: 2 } })];
  assert.deepEqual([...programadosDe(filas).reintentos], [["a", 5]]);
  assert.deepEqual([...programadosDe(filas).pasos], [["p:3", { id: "b", tras: 2 }]]);
  const fin = [...filas, fila("3", { encargado: "x", reintento_de: "a" }), fila("4", { desprogramado: "b" })];
  assert.equal(programadosDe(fin).reintentos.size + programadosDe(fin).pasos.size, 0);
  const t = new Date(2026, 11, 25, 12, 0).getTime(), h = 3600e3;
  assert.equal(textoReintentar(t + h, t), "Reintentar a las 13:00");
  assert.equal(textoReintentar(t + h, t, t + h), "Cancelar el reintento de las 13:00");
  assert.equal(textoReintentar(t - h, t), "Reintentar");
});

test("Paso 361: «Partir solo» solo en el que viene justo después del que falta", async () => {
  const { porPartirSolo } = await import("../docs/js/avance-datos.js");
  const paso = (estado, mas = {}) => ({ estado, encargos: [], faltan: [], ...mas });
  const a = { aprobado: true, pasos: [paso("listo"), paso("falta", { dicho: "curso" }), paso("hacer"), paso("hacer")] };
  assert.equal(porPartirSolo(a, 3), 2);
  for (const n of [1, 2, 4, 5]) assert.equal(porPartirSolo(a, n), null);
  assert.equal(porPartirSolo({ ...a, aprobado: false }, 3), null);
  assert.equal(porPartirSolo({ ...a, pasos: [a.pasos[0], a.pasos[1], paso("hacer", { encargos: [{ estado: "espera" }] })] }, 3), null);
});

test("Paso 361: lo programado se marca también cuando las filas llegan como iterador", async () => {
  const { encargosDe } = await import("../docs/js/encargos-datos.js");
  const hace = (m) => new Date(Date.now() - m * 60e3).toISOString(), id = "11111111-1111-1111-1111-111111111111";
  const filas = new Map([["a", { id: "a", creado: hace(30), texto: "Enviado.", datos: { encargado: id, encargo_info: { texto: "x", sesion: "a.b" } } }],
    ["b", { id: "b", creado: hace(20), texto: "Claude Code no pudo.", datos: { encargo_listo: id, ok: false } }],
    ["c", { id: "c", creado: hace(10), texto: "Programado.", datos: { programado: { id, cuando: Date.now() + 3600e3 } } }]]);
  assert.ok(encargosDe(filas.values()).find((e) => e.id === id).programado > Date.now());
});
