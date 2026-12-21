// Paso 285 (C3b): lo que la bóveda lee y escribe en la base (tablas boveda y boveda_claves, SQL 0050). Recibe `db`
// (el cliente de Supabase) para que la prueba compruebe que NUNCA sale un valor en claro. No importa base.js.
// Las claves NO son nodos: no pasan por el historial, el grafo, la búsqueda ni el MCP.
import { crearBoveda, cifrarValor, descifrarValor, cambiarContrasena, recuperar } from "./boveda-cripto.js";
import { buscarClaves } from "./claves.js";

const COLUMNAS_PUBLICAS = "id, nombre, para_que, vence, iv, valor"; // para listar; los avisos de vencimiento piden solo METADATOS
export const MAX_VALOR = 8000; // bytes UTF-8 (el SQL limita el texto cifrado en base64 a 16000)
const bytes = (t) => new TextEncoder().encode(String(t)).length;
export const tablaFaltante = (e) => !!e && (e.code === "PGRST205" || e.code === "42P01" || /could not find the table|does not exist|schema cache/i.test(e.message ?? ""));

/** { estado: "sin_tabla" | "sin_boveda" | "hay", fila } */
export async function leerBoveda(db) {
  const { data, error } = await db.from("boveda").select("sal, vueltas, iv, llave, rec_sal, rec_vueltas, rec_iv, rec_llave").maybeSingle();
  if (tablaFaltante(error)) return { estado: "sin_tabla" };
  if (error) throw new Error(error.message);
  return data ? { estado: "hay", fila: data } : { estado: "sin_boveda" };
}
export async function crear(db, contrasena, vueltas) {
  const { fila, codigo, llave } = await crearBoveda(contrasena, vueltas);
  const { error } = await db.from("boveda").insert(fila);
  if (error) throw new Error(error.message);
  return { fila, codigo, llave };
}
export async function cambiarClave(db, fila, actual, nueva, vueltas) {
  const col = await cambiarContrasena(fila, actual, nueva, vueltas);
  const { data, error } = await db.from("boveda").update(col).eq("sal", fila.sal).select("sal");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("La bóveda cambió en otra pestaña: recarga la página y vuelve a intentarlo.");
  return { ...fila, ...col };
}
export async function recuperarConCodigo(db, fila, codigo, nueva, vueltas) {
  const { columnas, llave } = await recuperar(fila, codigo, nueva, vueltas);
  const { data, error } = await db.from("boveda").update(columnas).eq("sal", fila.sal).select("sal");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("La bóveda cambió en otra pestaña: recarga la página y vuelve a intentarlo.");
  return { fila: { ...fila, ...columnas }, llave };
}

/** Las claves guardadas, sin descifrar: [{ id, nombre, para_que, vence, iv, valor }]. */
export async function listar(db) {
  const { data, error } = await db.from("boveda_claves").select(COLUMNAS_PUBLICAS).order("nombre");
  if (error) throw new Error(error.message);
  return data ?? [];
}
/** Solo nombre y vencimiento (sin iv ni valor): para los avisos, con la bóveda bloqueada. */
export async function metadatos(db) {
  const { data, error } = await db.from("boveda_claves").select("id, nombre, vence").not("vence", "is", null);
  if (tablaFaltante(error)) return [];
  if (error) throw new Error(error.message);
  return data ?? [];
}

/** El nombre y «para qué sirve» van en claro: no pueden ser una clave pegada. Devuelve el texto del problema o null. */
export function problemaDeTexto({ nombre, para_que }) {
  if (!String(nombre ?? "").trim()) return "Ponle un nombre a la clave.";
  if (buscarClaves(nombre).length || buscarClaves(para_que ?? "").length) return "El nombre y «para qué sirve» se guardan a la vista: ahí no va la clave, solo en «Valor».";
  if (String(nombre).length > 120 || String(para_que ?? "").length > 500) return "El nombre o «para qué sirve» es muy largo.";
  return null;
}
/** Guarda una clave nueva (sin id) o cambia una (con id). El valor se cifra aquí; `valor` null = no cambiarlo. */
export async function guardar(db, llave, { id, nombre, para_que = "", vence = null, valor }) {
  const p = problemaDeTexto({ nombre, para_que });
  if (p) throw new Error(p);
  if (valor != null && (!String(valor).length || bytes(valor) > MAX_VALOR)) throw new Error(`El valor es muy largo (máximo ${MAX_VALOR} bytes).`);
  const fila = { nombre: nombre.trim(), para_que: para_que.trim(), vence: vence || null };
  if (id) {
    if (valor != null) Object.assign(fila, await cifrarValor(llave, valor, id));
    const { error } = await db.from("boveda_claves").update(fila).eq("id", id);
    if (error) throw new Error(error.message);
    return id;
  }
  if (valor == null) throw new Error("Falta el valor.");
  const nuevo = globalThis.crypto.randomUUID();
  Object.assign(fila, { id: nuevo }, await cifrarValor(llave, valor, nuevo));
  const { error } = await db.from("boveda_claves").insert(fila);
  if (error) throw new Error(error.message);
  return nuevo;
}
export async function borrar(db, id) {
  const { error } = await db.from("boveda_claves").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
export const verValor = (llave, fila) => descifrarValor(llave, fila, fila.id);
