// Paso 321: leer, pedir, cancelar, aprobar y descartar los bocetos de Martita. Avisa con el evento «bocetos».
import { db, datos, sesion, avisarError } from "./base.js";
import { revisarManifiesto, escrituras } from "./manifiesto.js";
import { permitir, ponerEnFija, recargarBloques, bloques } from "./bloques-datos.js";
import { PREFIJO, CANCELADO, bocetosAbiertos, trabajando, nuevaConversacion } from "./bocetos-datos.js";

const CAMPOS = "id, conversacion, autor, estado, error, intentos, responde_a, creado, texto, pagina:datos->boceto->pagina, parte:datos->boceto->parte, sobre:datos->boceto->>sobre, falla:datos->boceto->>falla, fin:datos->boceto->>fin, nombre:datos->boceto->>nombre";
export let bocetos = new Map(); // página -> su boceto abierto
const codigos = new Map(); // id de la respuesta -> { nombre, para_que, codigo, manifiesto }: una versión no cambia nunca
let de = null, canal = null, leyendo = null, otra = false, firma = "";

const avisar = () => document.dispatchEvent(new Event("bocetos"));
async function leer() {
  const yo = datos.yo;
  const { data, error } = await db.from("martita_mensajes").select(CAMPOS).like("conversacion", PREFIJO + "%").order("creado", { ascending: false }).limit(200);
  if (error || yo !== datos.yo) return; // queda lo que había: se vuelve a mirar solo
  const nueva = JSON.stringify(data);
  if (nueva === firma && ![...bocetos.values()].some(trabajando)) return;
  firma = nueva; bocetos = bocetosAbiertos(data);
  avisar();
}
export function recargarBocetos() {
  if (sesion.dueno !== true) return Promise.resolve();
  if (leyendo) { otra = true; return leyendo; }
  return (leyendo = leer().catch(() => {}).finally(() => { leyendo = null; if (otra) { otra = false; recargarBocetos(); } }));
}
function segunCuenta() {
  if (sesion.dueno === true && datos.yo) {
    if (de === datos.yo) return;
    de = datos.yo;
    canal = db.channel("bocetos").on("postgres_changes", { event: "*", schema: "public", table: "martita_mensajes" }, ({ new: f }) => { if (f?.conversacion?.startsWith(PREFIJO)) recargarBocetos(); });
    canal.subscribe();
    recargarBocetos();
  } else if (de) {
    de = null; firma = ""; bocetos = new Map(); codigos.clear();
    db.removeChannel(canal); canal = null;
    avisar();
  }
}
for (const e of ["dueno", "datos"]) document.addEventListener(e, segunCuenta);
// Mientras Martita trabaja se mira cada 4 segundos, por si el tiempo real se cortó.
setInterval(() => { if (!document.hidden && [...bocetos.values()].some(trabajando)) recargarBocetos(); }, 4000);
document.addEventListener("visibilitychange", () => { if (de && !document.hidden) recargarBocetos(); });

const poner = async (fila) => {
  const { error } = await db.from("martita_mensajes").insert({ canal: "web", autor: "agustin", ...fila });
  if (error) avisarError(error.message);
  await recargarBocetos();
  return !error;
};
/** El primer pedido (sin boceto) o un cambio. parte: lo que se señaló; sobre: la versión a la vista; falla: el error que dio. */
export const pedir = (pagina, texto, { boceto, ...mas } = {}) => poner({ conversacion: boceto?.conversacion ?? nuevaConversacion(pagina), texto, estado: "procesando", datos: { boceto: { pagina, ...mas } } });
export async function cancelar(b) {
  const { error } = await db.from("martita_mensajes").update({ estado: "error", error: CANCELADO }).eq("id", b.ultimo.id).eq("estado", "procesando").select("id");
  if (error) { avisarError(error.message); return false; }
  if (!b.versiones.length) return descartar(b);
  await recargarBocetos();
  return true;
}
const cerrar = (b, fin, mas) => poner({ conversacion: b.conversacion, texto: fin === "aprobado" ? "Aprobado." : "Descartado.", estado: "listo", datos: { boceto: { fin, ...mas } } });
export const descartar = (b) => cerrar(b, "descartado");

export async function versionDeBoceto(id) {
  if (!codigos.has(id)) {
    const { data, error } = await db.from("martita_mensajes").select("boceto:datos->boceto").eq("id", id).maybeSingle();
    if (error || !data?.boceto) throw new Error("No se pudo leer el boceto.");
    const { nombre, para_que, codigo, permisos, sitios } = data.boceto, r = revisarManifiesto({ permisos, sitios });
    if (!r.ok || typeof codigo !== "string") throw new Error("Lo que pide este boceto no se entiende.");
    codigos.set(id, { nombre, para_que: para_que ?? "", codigo, manifiesto: r.manifiesto });
  }
  return codigos.get(id);
}

// Aprobar: recién aquí existe el bloque. Se guarda el mismo código que está a la vista, y lo que escribe queda permitido (el
// boceto lo dice antes del botón). Si algo falla a medias, al apretar de nuevo sigue desde ahí y no crea otro.
const guardados = new Map(); // conversación -> { id, version }
export async function aprobar(b, version, pagina, { internet = false } = {}) {
  const v = await versionDeBoceto(version);
  let g = guardados.get(b.conversacion);
  if (!g) {
    const { data, error } = await db.rpc("guardar_bloque", { p_bloque: null, p_nombre: v.nombre, p_para_que: v.para_que, p_codigo: v.codigo, p_manifiesto: v.manifiesto, p_pagina: pagina.carpeta ?? null });
    if (error || !data?.[0]) { avisarError(error?.message ?? "No se pudo guardar el bloque."); return false; }
    guardados.set(b.conversacion, g = { id: data[0].id, version: data[0].version });
  }
  if (!await permitir(g.id, g.version, { encendido: true, internet, escribir: escrituras(v.manifiesto).length > 0 })) return false;
  if (pagina.fija && !await ponerEnFija(g.id, pagina.fija)) return false;
  await recargarBloques();
  if (!bloques.todos.has(g.id)) await recargarBloques();
  return cerrar(b, "aprobado", { bloque: g.id });
}
