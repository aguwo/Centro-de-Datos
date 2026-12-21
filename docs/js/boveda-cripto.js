// Paso 285 (C3b): el cifrado de la bóveda de claves. Todo pasa en el navegador (WebCrypto); a la base solo llega texto cifrado.
// Sin importar base.js: así la prueba lo carga desde Node (tests/boveda.test.mjs).
//
// Cómo está armado (cifrado «de sobre»):
//   - Cada cuenta tiene UNA clave de bóveda (AES-GCM 256) al azar. Con ella se cifra el valor de cada clave guardada,
//     con un IV nuevo cada vez y el id de la clave como dato asociado (así un valor no se puede pasar a otra ficha).
//   - La clave de bóveda se guarda cifrada DOS veces: con una clave sacada de la contraseña maestra y con una sacada
//     del código de recuperación (PBKDF2-SHA256, sal propia y ≥ 600 000 vueltas cada una).
//   - No hay «verificador»: una contraseña mala falla sola al abrir la clave de bóveda (AES-GCM la rechaza).
//   - Cambiar la contraseña, o recuperar con el código, solo vuelve a cifrar esa clave: los valores no se tocan.
// La contraseña, el código y la clave de bóveda nunca se guardan ni salen del navegador.

export const VUELTAS = 600000;
const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sin I, O, 0, 1: se lee y se copia sin confundir
const LARGO_CODIGO = 32; // 32 letras de 5 bits = 160 bits
const te = new TextEncoder(), td = new TextDecoder();
const cripto = () => globalThis.crypto;

export function aBase64(bytes) {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s);
}
export function deBase64(texto) {
  const s = atob(texto);
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}
const azar = (n) => cripto().getRandomValues(new Uint8Array(n));

/** Un código de recuperación nuevo: 8 grupos de 4 («ABCD-EFGH-…»), 160 bits al azar. */
export function nuevoCodigo() {
  const bytes = azar(LARGO_CODIGO);
  let c = "";
  for (let i = 0; i < LARGO_CODIGO; i++) c += ALFABETO[bytes[i] & 31];
  return c.match(/.{4}/g).join("-");
}
/** Como se escribe un código: sin guiones ni espacios, en mayúsculas. */
export const normalizarCodigo = (t) => String(t ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
export const codigoValido = (t) => { const n = normalizarCodigo(t); return n.length === LARGO_CODIGO && [...n].every((c) => ALFABETO.includes(c)); };

async function claveDesde(secreto, sal, vueltas) {
  const base = await cripto().subtle.importKey("raw", te.encode(secreto.normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
  return cripto().subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: vueltas }, base,
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function envolver(bytesLlave, secreto, vueltas) {
  const sal = azar(16), iv = azar(12);
  const k = await claveDesde(secreto, sal, vueltas);
  const llave = await cripto().subtle.encrypt({ name: "AES-GCM", iv }, k, bytesLlave);
  return { sal: aBase64(sal), vueltas, iv: aBase64(iv), llave: aBase64(llave) };
}
async function desenvolver({ sal, vueltas, iv, llave }, secreto, extraible) {
  const k = await claveDesde(secreto, deBase64(sal), vueltas);
  let bytes;
  try { bytes = await cripto().subtle.decrypt({ name: "AES-GCM", iv: deBase64(iv) }, k, deBase64(llave)); }
  catch { throw new ErrorBoveda("clave_mala"); }
  const llaveBoveda = await cripto().subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
  return extraible ? { llave: llaveBoveda, bytes } : { llave: llaveBoveda };
}

export class ErrorBoveda extends Error {
  constructor(codigo) { super(MENSAJES[codigo] ?? codigo); this.codigo = codigo; }
}
const MENSAJES = {
  clave_mala: "La contraseña (o el código) no es correcta.",
  corta: "La contraseña maestra necesita al menos 10 caracteres.",
  codigo_malo: "El código de recuperación no tiene la forma correcta.",
  valor_malo: "No se pudo abrir este valor.",
};
export const LARGO_MINIMO = 10;

/** Crea una bóveda: { fila (lo que se guarda en la tabla boveda), codigo (se muestra UNA vez), llave (abierta) }. */
export async function crearBoveda(contrasena, vueltas = VUELTAS) {
  if (typeof contrasena !== "string" || contrasena.length < LARGO_MINIMO) throw new ErrorBoveda("corta");
  const bytes = azar(32);
  const codigo = nuevoCodigo();
  const [a, r] = [await envolver(bytes, contrasena, vueltas), await envolver(bytes, normalizarCodigo(codigo), vueltas)];
  const llave = await cripto().subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
  bytes.fill(0);
  return { fila: { ...a, rec_sal: r.sal, rec_vueltas: r.vueltas, rec_iv: r.iv, rec_llave: r.llave }, codigo, llave };
}
const delCodigo = (f) => ({ sal: f.rec_sal, vueltas: f.rec_vueltas, iv: f.rec_iv, llave: f.rec_llave });

/** Abre con la contraseña maestra. Falla con ErrorBoveda("clave_mala"). */
export async function abrir(fila, contrasena) { return (await desenvolver(fila, String(contrasena ?? ""), false)).llave; }
/** Abre con el código de recuperación. */
export async function abrirConCodigo(fila, codigo) {
  if (!codigoValido(codigo)) throw new ErrorBoveda("codigo_malo");
  return (await desenvolver(delCodigo(fila), normalizarCodigo(codigo), false)).llave;
}
/** Cambia la contraseña maestra: pide la actual y devuelve solo las columnas nuevas (el código sigue valiendo). */
export async function cambiarContrasena(fila, actual, nueva, vueltas = VUELTAS) {
  if (typeof nueva !== "string" || nueva.length < LARGO_MINIMO) throw new ErrorBoveda("corta");
  const { bytes } = await desenvolver(fila, String(actual ?? ""), true);
  const a = await envolver(bytes, nueva, vueltas);
  new Uint8Array(bytes).fill(0);
  return a;
}
/** Recupera con el código y pone una contraseña nueva. Devuelve las columnas nuevas de la contraseña y la clave abierta. */
export async function recuperar(fila, codigo, nueva, vueltas = VUELTAS) {
  if (!codigoValido(codigo)) throw new ErrorBoveda("codigo_malo");
  if (typeof nueva !== "string" || nueva.length < LARGO_MINIMO) throw new ErrorBoveda("corta");
  const { bytes, llave } = await desenvolver(delCodigo(fila), normalizarCodigo(codigo), true);
  const a = await envolver(bytes, nueva, vueltas);
  new Uint8Array(bytes).fill(0);
  return { columnas: a, llave };
}

/** Cifra el valor de una clave. `id` es el de su fila (dato asociado). Devuelve { iv, valor } en base64. */
export async function cifrarValor(llave, texto, id) {
  const iv = azar(12);
  const c = await cripto().subtle.encrypt({ name: "AES-GCM", iv, additionalData: te.encode(String(id)) }, llave, te.encode(String(texto)));
  return { iv: aBase64(iv), valor: aBase64(c) };
}
export async function descifrarValor(llave, { iv, valor }, id) {
  try {
    const p = await cripto().subtle.decrypt({ name: "AES-GCM", iv: deBase64(iv), additionalData: te.encode(String(id)) }, llave, deBase64(valor));
    return td.decode(p);
  } catch { throw new ErrorBoveda("valor_malo"); }
}
