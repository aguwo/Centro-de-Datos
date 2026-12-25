import { test } from "node:test";
import assert from "node:assert/strict";
import { createDecipheriv, createECDH, createPublicKey, hkdfSync, verify } from "node:crypto";
import { mkdtemp, readdir, readFile, stat, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cifrar, destinoValido, enviarAvisos, firma, llaves, mensajeDe } from "../estado-servidor/avisos.mjs";
import { leerMedidas } from "../estado-servidor/medidas.mjs";

const de64 = (t) => Buffer.from(t, "base64url");
const carpeta = () => mkdtemp(join(tmpdir(), "avisos-"));
// El ejemplo de la RFC 8291 (apéndice A).
const RFC = {
  texto: "When I grow up, I want to be a watermelon",
  privadaServidor: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
  p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
  auth: "BTBZMqHH6r4Tts7J_aSIgg",
  sal: "DGv6ra1nlYgDCS1FRnbzlw",
  cuerpo: "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
};

test("el cifrado es el de la RFC 8291", () => {
  const va = cifrar(RFC.texto, RFC.p256dh, RFC.auth, { sal: de64(RFC.sal), propia: RFC.privadaServidor });
  assert.equal(va.toString("base64url"), RFC.cuerpo);
});

// Lo que hace el navegador al recibirlo.
function descifrar(cuerpo, aparato, auth) {
  const sal = cuerpo.subarray(0, 16), suya = cuerpo.subarray(21, 21 + cuerpo[20]), resto = cuerpo.subarray(21 + cuerpo[20]);
  const hkdf = (ikm, salt, info, n) => Buffer.from(hkdfSync("sha256", ikm, salt, info, n));
  const ikm = hkdf(aparato.computeSecret(suya), auth, Buffer.concat([Buffer.from("WebPush: info\0"), aparato.getPublicKey(), suya]), 32);
  const d = createDecipheriv("aes-128-gcm", hkdf(ikm, sal, "Content-Encoding: aes128gcm\0", 16), hkdf(ikm, sal, "Content-Encoding: nonce\0", 12));
  d.setAuthTag(resto.subarray(-16));
  return Buffer.concat([d.update(resto.subarray(0, -16)), d.final()]).subarray(0, -1).toString();
}

test("la llave se crea una vez, privada, y la firma se comprueba con la pública", async () => {
  const ruta = join(await carpeta(), "vapid.json");
  const l = await llaves(ruta);
  assert.deepEqual(await llaves(ruta), l);
  assert.equal((await stat(ruta)).mode & 0o777, 0o600);
  const [, t, k] = firma("https://fcm.googleapis.com/fcm/send/abc", l).match(/^vapid t=(.+), k=(.+)$/);
  const [cabeza, datos, f] = t.split(".");
  assert.equal(JSON.parse(de64(datos)).aud, "https://fcm.googleapis.com");
  const publica = createPublicKey({ key: { kty: "EC", crv: "P-256", x: l.privada.x, y: l.privada.y }, format: "jwk" });
  assert.ok(verify("sha256", Buffer.from(`${cabeza}.${datos}`), { key: publica, dsaEncoding: "ieee-p1363" }, de64(f)));
  assert.equal(k, l.publica);
});

test("solo se escribe a los servicios de avisos de los navegadores", () => {
  for (const d of ["https://fcm.googleapis.com/fcm/send/x", "https://updates.push.services.mozilla.com/wpush/v2/x"]) assert.ok(destinoValido(d), d);
  for (const d of ["http://fcm.googleapis.com/x", "https://127.0.0.1/x", "https://fcm.googleapis.com.malo.cl/x", "https://fcm.googleapis.com:8443/x", "https://a@fcm.googleapis.com/x", "nada"])
    assert.ok(!destinoValido(d), d);
});

test("el mensaje dice qué pasó, sin claves", () => {
  const m = mensajeDe({ tipo: "pregunta", sesion: "web.a", titulo: "Arreglar la tele", texto: "¿Uso  clave-muy-secreta-123\no la otra?" }, ["clave-muy-secreta-123"]);
  assert.equal(m.titulo, "Te pregunta: Arreglar la tele");
  assert.equal(m.sesion, "web.a");
  assert.ok(!m.texto.includes("secreta") && !m.texto.includes("\n"));
  assert.equal(mensajeDe({ tipo: "otro" }), null);
});

test("manda cada aviso una vez, bota el aparato que ya no existe y no manda lo viejo", async () => {
  const d = await carpeta(), l = await llaves(join(await carpeta(), "vapid.json"));
  const aparato = createECDH("prime256v1"), auth = Buffer.alloc(16, 7);
  aparato.generateKeys();
  const bueno = { destino: "https://fcm.googleapis.com/bueno", p256dh: aparato.getPublicKey("base64url"), auth: auth.toString("base64url") };
  const ido = { ...bueno, destino: "https://fcm.googleapis.com/ido" }, ajeno = { ...bueno, destino: "https://malo.cl/x" };
  await writeFile(join(d, "a.json"), JSON.stringify({ tipo: "listo", sesion: "web.a", titulo: "Algo", texto: "Quedó listo." }));
  await writeFile(join(d, "b.json"), JSON.stringify({ tipo: "fallo", sesion: "web.b", titulo: "Viejo" }));
  const antes = new Date(Date.now() - 3600_000);
  await utimes(join(d, "b.json"), antes, antes);
  const salio = [], quitados = [];
  const que = { carpeta: d, l, suscripciones: async () => [bueno, ido, ajeno], quitar: async (x) => quitados.push(x), secretos: async () => [],
    pedirFuera: async (url, o) => (salio.push([url, o]), { status: url.endsWith("/ido") ? 410 : 201 }) };
  await enviarAvisos(que);
  await enviarAvisos(que);
  assert.deepEqual(salio.map(([u]) => u), [bueno.destino, ido.destino]);
  assert.deepEqual(quitados, [ido.destino]);
  assert.equal(JSON.parse(descifrar(salio[0][1].body, aparato, auth)).titulo, "Terminó: Algo");
  assert.deepEqual(await readdir(d), []);
});

test("sin poder leer los aparatos, el aviso espera", async () => {
  const d = await carpeta();
  await writeFile(join(d, "a.json"), JSON.stringify({ tipo: "listo" }));
  await assert.rejects(enviarAvisos({ carpeta: d, suscripciones: async () => { throw new Error("sin internet"); }, secretos: async () => [] }));
  assert.deepEqual(await readdir(d), ["a.json"]);
});

test("el cupo es el de la medición más nueva y cada sesión tiene lo suyo", async () => {
  const d = await carpeta(), ahora = 1_800_000_000_000, s = ahora / 1000;
  await writeFile(join(d, "web.a.json"), JSON.stringify({ contexto: 41.4, visto: s - 500, cinco: { usado: 10, renueva: s + 100 } }));
  await writeFile(join(d, "web.b.json"), JSON.stringify({ contexto: 7, visto: s - 10, cinco: { usado: 62.6, renueva: s + 100 }, semana: { usado: 95, renueva: s + 9000 } }));
  await writeFile(join(d, "web.c.json"), JSON.stringify({ contexto: 90, visto: s - 40 * 86400 }));
  await writeFile(join(d, "no es.json"), "{}");
  assert.deepEqual(await leerMedidas({ carpeta: d, ahora }), {
    contexto: { "web.a": 41, "web.b": 7 }, cupo: { visto: s - 10, cinco: { usado: 63, renueva: s + 100 }, semana: { usado: 95, renueva: s + 9000 } },
  });
  assert.ok(!(await readdir(d)).includes("web.c.json"));
  assert.deepEqual(await leerMedidas({ carpeta: join(d, "no-hay"), ahora }), { contexto: {} });
});

test("el cupo se dice mientras no se renueve, y la semana solo si va alta", async () => {
  const { cupoParaVer } = await import("../docs/js/gestor-datos.js");
  const ahora = Date.parse("2026-12-25T12:00:00"), s = ahora / 1000;
  const cupo = { visto: s - 60, cinco: { usado: 62, renueva: s + 3600 }, semana: { usado: 40, renueva: s + 3 * 86400 } };
  assert.deepEqual(cupoParaVer(cupo, 1, ahora), { nombre: "Cupo de 5 horas", usado: 62, dice: "Se renueva a las 13:00. Una sesión trabajando.", semana: "" });
  assert.match(cupoParaVer({ ...cupo, semana: { ...cupo.semana, usado: 95 } }, 0, ahora).semana, /^De la semana vas en 95 %\. Se renueva el \S+ a las 12:00\.$/);
  assert.equal(cupoParaVer(cupo, 0, ahora + 2 * 3600e3), null);
  assert.equal(cupoParaVer({ ...cupo, semana: { ...cupo.semana, usado: 95 } }, 0, ahora + 2 * 3600e3).nombre, "Cupo de la semana");
  assert.match(cupoParaVer({ ...cupo, visto: s - 7200 }, 0, ahora).dice, /Medido a las 10:00\.$/);
  assert.equal(cupoParaVer(undefined), null);
});

test("si el servicio de envío falla, se reintenta solo con ese aparato; la pregunta vieja no sale", async () => {
  const d = await carpeta(), l = await llaves(join(await carpeta(), "vapid.json"));
  const aparato = createECDH("prime256v1");
  aparato.generateKeys();
  const de = (n) => ({ destino: `https://fcm.googleapis.com/${n}`, p256dh: aparato.getPublicKey("base64url"), auth: Buffer.alloc(16, 1).toString("base64url") });
  const poner = async (f, a, hace) => { await writeFile(join(d, f), JSON.stringify(a)); const t = new Date(Date.now() - hace); await utimes(join(d, f), t, t); };
  await poner("z.json", { tipo: "pregunta", titulo: "primera" }, 120e3);
  await poner("a.json", { tipo: "listo", titulo: "segunda" }, 60e3);
  await poner("v.json", { tipo: "pregunta", titulo: "cerrada" }, 20 * 60e3);
  let falla = true;
  const salio = [];
  const que = { carpeta: d, l, suscripciones: async () => [de("uno"), de("dos")], quitar: async () => {}, secretos: async () => [],
    pedirFuera: async (url, o) => { salio.push([url.split("/").pop(), o.headers.TTL]); return { status: falla && url.endsWith("dos") ? 503 : 201 }; } };
  await enviarAvisos(que);
  assert.deepEqual(salio, [["uno", "900"], ["dos", "900"], ["uno", "86400"], ["dos", "86400"]]);
  salio.length = 0;
  falla = false;
  await enviarAvisos(que); // todavía no toca
  assert.deepEqual(salio, []);
  await enviarAvisos({ ...que, ahora: Date.now() + 61e3 });
  assert.deepEqual(salio.map(([u]) => u), ["dos", "dos"]);
  assert.deepEqual(await readdir(d), []);
});
