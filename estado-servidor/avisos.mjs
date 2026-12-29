// Paso 7 del gestor: avisar al celular cuando una sesión de Claude Code pregunta, termina o falla. encargo.py (repo
// Servidor) deja cada aviso en ~/.config/centro-de-datos/web/avisos/; aquí se manda por Web Push a los aparatos donde
// tocaste «Activar avisos» (SQL 0057) y se borra. El mensaje sale cifrado para ese aparato (RFC 8291): el servicio de
// envío del navegador no lo puede leer. La llave privada (VAPID) se crea aquí y no sale del servidor.
import { createCipheriv, createECDH, createPrivateKey, generateKeyPairSync, hkdfSync, randomBytes, sign } from "node:crypto";
import { readdir, readFile, rm, stat, utimes, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { CARPETA } from "./ordenes.mjs";
import { leerSecretos, tapar } from "./conversaciones.mjs";

const LLAVES = process.env.AVISOS_LLAVES ?? join(homedir(), ".config/centro-de-datos/avisos-vapid.json");
const VIEJO = 30 * 60e3; // un aviso más atrasado que esto ya no sirve
const REINTENTO = 60e3;
const PREGUNTA_S = 900; // lo que encargo.py espera una respuesta: después, el aviso de la pregunta sobra
const CADA = 3000, MIRAR_TABLA = 5 * 60e3;
const CONTACTO = "https://github.com/aguwo/Centro-de-Datos"; // lo pide el estándar; no lleva datos personales
const b64 = (b) => Buffer.from(b).toString("base64url");
const de64 = (t) => Buffer.from(String(t), "base64url");

// Solo a los servicios de avisos de los navegadores: la dirección viene de la base y el servidor la va a visitar.
const SERVICIOS = /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com|web\.push\.apple\.com)$/;
export function destinoValido(destino) {
  try { const u = new URL(destino); return u.protocol === "https:" && !u.port && !u.username && SERVICIOS.test(u.hostname); }
  catch { return false; }
}

export async function llaves(ruta = LLAVES) {
  try {
    const l = JSON.parse(await readFile(ruta, "utf8"));
    if (l.publica && l.privada) return l;
  } catch (e) { if (e.code !== "ENOENT") throw e; }
  const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const j = privateKey.export({ format: "jwk" });
  const l = { publica: b64(Buffer.concat([Buffer.from([4]), de64(j.x), de64(j.y)])), privada: j };
  await writeFile(ruta, JSON.stringify(l), { mode: 0o600, flag: "wx" });
  return l;
}

// RFC 8291 (cifrado del mensaje) sobre RFC 8188 (aes128gcm), en un solo registro.
export function cifrar(texto, p256dh, auth, { sal = randomBytes(16), propia = null } = {}) {
  const suya = de64(p256dh), ecdh = createECDH("prime256v1");
  if (propia) ecdh.setPrivateKey(de64(propia)); else ecdh.generateKeys();
  const mia = ecdh.getPublicKey();
  const hkdf = (ikm, salt, info, largo) => Buffer.from(hkdfSync("sha256", ikm, salt, info, largo));
  const ikm = hkdf(ecdh.computeSecret(suya), de64(auth), Buffer.concat([Buffer.from("WebPush: info\0"), suya, mia]), 32);
  const clave = hkdf(ikm, sal, "Content-Encoding: aes128gcm\0", 16), nonce = hkdf(ikm, sal, "Content-Encoding: nonce\0", 12);
  const cifra = createCipheriv("aes-128-gcm", clave, nonce);
  const cuerpo = Buffer.concat([cifra.update(Buffer.concat([Buffer.from(texto), Buffer.from([2])])), cifra.final(), cifra.getAuthTag()]);
  const cabeza = Buffer.alloc(21);
  sal.copy(cabeza);
  cabeza.writeUInt32BE(4096, 16);
  cabeza[20] = mia.length;
  return Buffer.concat([cabeza, mia, cuerpo]);
}

// La firma que dice quién manda (VAPID, RFC 8292).
export function firma(destino, l, ahora = Date.now()) {
  const parte = (x) => b64(JSON.stringify(x));
  const datos = `${parte({ typ: "JWT", alg: "ES256" })}.${parte({ aud: new URL(destino).origin, exp: Math.floor(ahora / 1000) + 12 * 3600, sub: CONTACTO })}`;
  const f = sign("sha256", Buffer.from(datos), { key: createPrivateKey({ key: l.privada, format: "jwk" }), dsaEncoding: "ieee-p1363" });
  return `vapid t=${datos}.${b64(f)}, k=${l.publica}`;
}

export async function mandar(s, mensaje, l, pedirFuera = fetch, ttl = 86400) {
  const r = await pedirFuera(s.destino, { method: "POST", redirect: "error", signal: AbortSignal.timeout(15_000),
    headers: { Authorization: firma(s.destino, l), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: String(ttl), Urgency: "high" },
    body: cifrar(JSON.stringify(mensaje), s.p256dh, s.auth) });
  return r.status;
}

const corto = (t, n) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);
const QUE = { pregunta: "Te pregunta", listo: "Terminó", fallo: "No pudo" };
// Lo que se ve en el celular. Se tapan claves antes de cortar, como en las conversaciones.
export function mensajeDe(a, secretos = []) {
  if (!QUE[a?.tipo]) return null;
  const limpio = (t) => tapar(String(t ?? ""), secretos).replace(/\s+/g, " ").trim();
  const sesion = typeof a.sesion === "string" && /^[a-z0-9.-]{3,40}$/.test(a.sesion) ? a.sesion : "";
  const nombre = limpio(a.titulo) || sesion || "Una sesión";
  return { titulo: corto(`${QUE[a.tipo]}: ${nombre}`, 90), texto: corto(limpio(a.texto), 180), sesion };
}

// Una vuelta: manda lo que haya en la carpeta, en el orden en que pasó (el último pisa al anterior de la misma sesión).
// suscripciones(): las de la base. quitar(destino): la que ya no existe. Si el servicio de envío falla, se reintenta al
// rato solo con los aparatos que faltaron, mientras el aviso sirva.
export async function enviarAvisos({ carpeta, l, suscripciones, quitar, secretos, pedirFuera = fetch, ahora = Date.now() }) {
  let lista = null, claves = null;
  const van = [];
  for (const f of (await readdir(carpeta).catch(() => [])).filter((x) => x.endsWith(".json"))) {
    const ruta = join(carpeta, f);
    try { van.push({ ruta, a: JSON.parse(await readFile(ruta, "utf8")), cuando: (await stat(ruta)).mtimeMs }); }
    catch { await rm(ruta, { force: true }); }
  }
  for (const { ruta, a, cuando } of van.sort((x, y) => x.cuando - y.cuando)) {
    const vale = a?.tipo === "pregunta" ? PREGUNTA_S * 1000 : VIEJO;
    if (ahora - cuando >= vale) { await rm(ruta, { force: true }); continue; }
    if (a?.probar > ahora) continue;
    lista ??= await suscripciones(); // si falla (sin internet), el aviso queda para la próxima vuelta
    claves ??= await secretos();
    const m = mensajeDe(a, claves), faltan = [];
    for (const s of m ? lista : []) {
      if (!destinoValido(s.destino) || (a.faltan && !a.faltan.includes(s.destino))) continue;
      const estado = await mandar(s, m, l, pedirFuera, a.tipo === "pregunta" ? PREGUNTA_S : 86400).catch((e) => e.message);
      if (estado === 404 || estado === 410) await quitar(s.destino).catch(() => {});
      else if (!(estado >= 200 && estado < 300)) {
        console.error(`Aviso al celular: no salió (${estado}).`);
        if (typeof estado !== "number" || estado === 429 || estado >= 500) faltan.push(s.destino); // lo demás no se arregla repitiendo
      }
    }
    if (!faltan.length) await rm(ruta, { force: true });
    else {
      await writeFile(ruta, JSON.stringify({ ...a, faltan, probar: ahora + REINTENTO }), { mode: 0o600 });
      await utimes(ruta, new Date(), new Date(cuando)); // sigue contando desde que pasó
    }
  }
}

// La clave pública que la web necesita para suscribirse. Vacía mientras falte la tabla: así no muestra un botón muerto.
export const publicado = { clave: "" };

export async function atenderAvisos(pedir, { carpeta = join(CARPETA, "avisos") } = {}) {
  let l = null, mirada = 0, ultimoError = "";
  for (;;) {
    try {
      l ??= await llaves();
      if (Date.now() - mirada >= MIRAR_TABLA) {
        await pedir("avisos_suscripciones?select=destino&limit=1");
        publicado.clave = l.publica;
        mirada = Date.now();
      }
      await enviarAvisos({ carpeta, l, secretos: leerSecretos,
        suscripciones: () => pedir("avisos_suscripciones?select=destino,p256dh,auth&limit=10"),
        quitar: (d) => pedir(`avisos_suscripciones?destino=eq.${encodeURIComponent(d)}`, { method: "DELETE" }) });
      ultimoError = "";
    } catch (e) {
      const texto = e.status === 404 ? "falta la tabla avisos_suscripciones (pega supabase/migrations/0057_avisos_celular.sql)" : e.message;
      if (texto !== ultimoError) console.error(`Avisos al celular: ${texto}`);
      ultimoError = texto;
      await new Promise((ok) => setTimeout(ok, e.status === 404 ? MIRAR_TABLA : 30_000));
    }
    await new Promise((ok) => setTimeout(ok, CADA));
  }
}
