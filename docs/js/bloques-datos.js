// Paso 306 (D2): los bloques programados de la persona, lo que ella les deja hacer y el apagado general (SQL 0051).
// Se leen aparte de los demás datos: si la base todavía no tiene el SQL, la web sigue igual y no hay bloques.
// Cuando algo cambia avisa con el evento «bloques».
import { db, datos, avisarError } from "./base.js";
import { revisarManifiesto } from "./manifiesto.js";
import { ESPERA, FIJOS, llaveDeEspera } from "./paginas-fijas.js";

export const bloques = {
  esperan: new Set(),   // paso 307: las filas bloque-en:<página fija>:<id>, los que esperan su lugar en una página fija
  hay: false,           // ya se leyeron
  fallo: false,         // la última lectura falló
  falta: false,         // la base todavía no tiene las tablas (distinto de no haber podido leerlas: eso se reintenta)
  todos: new Map(),     // id -> { id, owner_id, nombre, para_que, version, pagina_id, compartido_en, archivado }
  permisos: new Map(),  // id -> lo mío: { version, encendido, internet, escribir, visto }
  archivos: new Map(),  // paso 318: id -> [{ nombre, tipo, peso }], sus imágenes y letras (sin los datos)
  apagados: null,       // Set de «todos» y de ids; null mientras no se sabe (y sin saberlo no se abre ninguno)
};
let fallas = 0; // lecturas seguidas que fallaron: a la segunda ya no se sabe si algo se apagó, y se cierran
let de = null, canal = null, pidiendo = null, otra = false, revisado = 0;

export const esMio = (b) => b.owner_id === datos.yo;
export const apagadoGeneral = (id) => !bloques.apagados || bloques.apagados.has("todos") || bloques.apagados.has(id);
export const misBloques = () => [...bloques.todos.values()].filter((b) => esMio(b));
export const deOtros = () => [...bloques.todos.values()].filter((b) => !esMio(b) && !b.archivado);
// Los que su IA dejó para esta página y la página todavía no guarda.
export const pendientesDe = (pagina) => misBloques().filter((b) => b.pagina_id === pagina && !b.archivado);

let debe = false; // llegaron antes que los datos: se avisa al llegar ellos
const avisar = () => { if (datos.cargado || !de) document.dispatchEvent(new Event("bloques")); else debe = true; };
// Cuántas veces se ha guardado algo de las páginas fijas aquí: una lectura que partió antes trae lo viejo y no se usa.
let guardados = 0;
export async function guardandoFijos(trabajo) {
  guardados++;
  try { return await trabajo(); } finally { guardados++; recargarBloques(); }
}
async function leer() {
  const yo = de, sello = guardados;
  const [b, p, a, e, f] = await Promise.all([db.from("bloques").select("id, owner_id, nombre, para_que, version, pagina_id, compartido_en, archivado, creado").order("creado"),
    db.from("bloque_permisos").select("bloque_id, version, encendido, internet, escribir, visto"), db.from("bloques_apagados").select("cual"),
    db.from("disposiciones").select("apartado, columnas").or(`apartado.like.${ESPERA}%,apartado.like.${FIJOS}%`).order("apartado"),
    db.from("bloque_archivos").select("bloque_id, nombre, tipo, peso").order("nombre")]); // si falta el SQL 0052, nadie tiene archivos y lo demás sigue
  if (yo !== de) return;
  revisado = Date.now();
  if (b.error || p.error || a.error) {
    // PGRST205 y 42P01: no existe la tabla (falta el SQL). Otra falla: se queda lo que había, pero sin apagado conocido no se abre nada.
    bloques.falta = [b, p, a].some((r) => ["PGRST205", "42P01"].includes(r.error?.code));
    if (bloques.falta) bloques.hay = false;
    if (!bloques.hay || ++fallas > 1) bloques.apagados = null;
    bloques.fallo = true;
    return avisar();
  }
  fallas = 0; bloques.falta = bloques.fallo = false;
  const firma = JSON.stringify([b.data, p.data, a.data, sello === guardados && e.data, f.data]);
  const igual = bloques.hay && bloques.apagados && firma === leer.firma;
  leer.firma = firma;
  bloques.hay = true;
  if (e.data && sello === guardados) { // si falló, queda lo que había
    bloques.esperan = new Set(e.data.map((x) => x.apartado).filter((k) => k.startsWith(ESPERA)));
    // Lo ya puesto llega junto: disposiciones no avisa en tiempo real, y si no, al darle su lugar en el computador el
    // bloque desaparecería del celular hasta la próxima recarga.
    for (const k of [...datos.disposiciones.keys()]) if (k.startsWith(FIJOS)) datos.disposiciones.delete(k);
    for (const x of e.data) if (x.apartado.startsWith(FIJOS)) datos.disposiciones.set(x.apartado, x.columnas);
  }
  bloques.todos = new Map(b.data.map((x) => [x.id, x]));
  bloques.permisos = new Map(p.data.map(({ bloque_id, ...x }) => [bloque_id, x]));
  if (f.data) bloques.archivos = new Map(Object.entries(Object.groupBy(f.data, (x) => x.bloque_id)));
  bloques.apagados = new Set(a.data.map((x) => x.cual));
  if (!canal) escuchar();
  // El código de los encendidos se baja altiro: al abrir una página ya está.
  for (const [id, x] of bloques.permisos) if (x.encendido && bloques.todos.has(id) && !bloques.todos.get(id).archivado) versionDe(id, x.version).catch(() => {});
  if (!igual) avisar();
}
// De a una lectura: si piden otra mientras tanto, se hace al terminar.
export function recargarBloques() {
  if (pidiendo) { otra = true; return pidiendo; }
  return (pidiendo = leer().catch(() => { bloques.fallo = true; if (++fallas > 1) bloques.apagados = null; avisar(); }).finally(() => { pidiendo = null; if (otra) { otra = false; recargarBloques(); } }));
}
// En un canal aparte: si estas tablas no existieran, no se cae el tiempo real de lo demás.
function escuchar() {
  canal = db.channel("bloques");
  for (const table of ["bloques", "bloque_permisos", "bloques_apagados"]) canal.on("postgres_changes", { event: "*", schema: "public", table }, () => recargarBloques());
  canal.subscribe();
}
function deCuenta(id) {
  if (id === de) return;
  de = id;
  bloques.todos = new Map(); bloques.permisos = new Map(); bloques.esperan = new Set(); bloques.archivos = new Map(); bloques.apagados = null; bloques.hay = bloques.falta = false; fallas = 0; leer.firma = null;
  codigos.clear(); bajados.clear();
  if (canal) { db.removeChannel(canal); canal = null; }
  if (de) recargarBloques(); else avisar();
}
document.addEventListener("datos", () => { deCuenta(datos.yo); if (debe) { debe = false; setTimeout(avisar); } });
// Se piden a la par de los datos, no después: al llegar ellos los bloques ya se pueden abrir.
document.addEventListener("cuenta", (e) => { if (e.detail) setTimeout(async () => { const { data } = await db.auth.getSession(); if (data.session) deCuenta(data.session.user.id); }); });
// El respaldo del tiempo real: con la pestaña a la vista se revisa cada 30 s, y al volver a ella. Así un apagado llega igual.
setInterval(() => { if (!bloques.falta && de && !document.hidden) recargarBloques(); }, 30_000);
document.addEventListener("visibilitychange", () => { if (!bloques.falta && de && !document.hidden && Date.now() - revisado > 3000) recargarBloques(); });

// El código y el manifiesto de una versión (no cambian nunca: se guardan). El manifiesto se revisa también aquí: lo que
// no se entiende no se abre.
const codigos = new Map();
export function versionDe(id, version) {
  const k = id + ":" + version;
  if (!codigos.has(k)) {
    const va = leerVersion(id, version);
    codigos.set(k, va);
    va.catch(() => { if (codigos.get(k) === va) codigos.delete(k); }); // si falló, la próxima vez se pide de nuevo
  }
  return codigos.get(k);
}
async function leerVersion(id, version) {
  const { data, error } = await db.from("bloque_versiones").select("codigo, manifiesto").eq("bloque_id", id).eq("version", version).maybeSingle();
  if (error || !data) throw new Error("No se pudo leer el bloque.");
  const r = revisarManifiesto(data.manifiesto);
  if (!r.ok) throw new Error("Lo que pide este bloque no se entiende.");
  return { codigo: data.codigo, manifiesto: r.manifiesto };
}

// Las imágenes y letras de un bloque (paso 318). Un archivo no cambia nunca con el mismo nombre, salvo que se quite y se suba otro.
const bajados = new Map();
export const archivosDe = (id) => bloques.archivos.get(id) ?? [];
export async function leerArchivo(id, nombre) {
  const k = `${id}:${nombre}:${archivosDe(id).find((a) => a.nombre === nombre)?.peso}`;
  if (!bajados.has(k)) {
    const { data, error } = await db.rpc("leer_archivo_de_bloque", { p_bloque: id, p_nombre: nombre });
    if (error || !data) throw new Error("No se pudo leer el archivo.");
    bajados.set(k, Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer);
  }
  return bajados.get(k);
}
export function subirArchivo(id, nombre, bytes) {
  let t = "";
  for (let i = 0; i < bytes.length; i += 32768) t += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return llamar("guardar_archivo_de_bloque", { p_bloque: id, p_nombre: nombre, p_datos: btoa(t) });
}
export const quitarArchivo = (id, nombre) => { for (const k of bajados.keys()) if (k.startsWith(`${id}:${nombre}:`)) bajados.delete(k); return llamar("quitar_archivo_de_bloque", { p_bloque: id, p_nombre: nombre }); };

async function llamar(funcion, args) {
  const { error } = await db.rpc(funcion, args);
  if (error) avisarError(error.message);
  await recargarBloques();
  return !error;
}
export const permitir = (id, version, { encendido, internet = false, escribir = false }) =>
  llamar("permitir_bloque", { p_bloque: id, p_version: version, p_encendido: encendido, p_internet: internet, p_escribir: escribir });
export const archivarBloque = (id, archivado) => llamar("archivar_bloque", { p_bloque: id, p_archivado: archivado });
export const compartirBloque = (id, proyecto) => llamar("compartir_bloque", { p_bloque: id, p_proyecto: proyecto });
export const apagarBloques = (cual, apagado) => llamar("apagar_bloques", { p_cual: cual, p_apagado: apagado });
export const yaPuesto = (id, pagina) => llamar("bloque_ya_puesto", { p_bloque: id, p_pagina: pagina });
// Paso 307: en una página fija no hay nodo, así que el que espera su lugar va en disposiciones, una fila cada uno.
export const esperanEn = (pagina) => [...bloques.todos.values()].filter((b) => !b.archivado && bloques.esperan.has(llaveDeEspera(pagina, b.id))).map((b) => b.id);
export async function yaPuestoEn(pagina, ids) {
  const llaves = ids.map((id) => llaveDeEspera(pagina, id));
  for (const k of llaves) bloques.esperan.delete(k);
  leer.firma = null;
  const { error } = await guardandoFijos(() => db.from("disposiciones").delete().in("apartado", llaves));
  if (error) avisarError(error.message);
  await recargarBloques();
}
// Lo pone al final de una página fija. Ahí queda hasta que le des otro lugar o lo quites.
export async function ponerEnFija(id, pagina) {
  const { error } = await db.from("disposiciones").upsert({ apartado: llaveDeEspera(pagina, id), columnas: [] }, { onConflict: "owner_id,apartado" });
  if (error) avisarError(error.message);
  await recargarBloques();
  return !error;
}
export async function bloquesDeTodos() { const { data } = await db.rpc("bloques_de_todos"); return data ?? []; }
