// Paso 324: leer, pedir, cancelar, aprobar y descartar los bocetos de Martita. Avisa con el evento «bocetos».
import { db, datos, sesion, avisarError } from "./base.js";
import { revisarManifiesto, escrituras } from "./manifiesto.js";
import { permitir, ponerEnFija, archivarBloque, recargarBloques, bloques } from "./bloques-datos.js";
import { PREFIJO, CANCELADO, bocetosAbiertos, trabajando, nuevaConversacion } from "./bocetos-datos.js";

const CAMPOS = "id, conversacion, autor, estado, error, intentos, responde_a, creado, texto, pagina:datos->boceto->pagina, parte:datos->boceto->parte, sobre:datos->boceto->>sobre, falla:datos->boceto->>falla, fin:datos->boceto->>fin, guardado:datos->boceto->guardado, nombre:datos->boceto->>nombre";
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
  const repetido = error?.code === "23505"; // ya lo pidió otra pestaña u otro aparato (id_externo)
  if (error && !repetido) avisarError(error.message);
  await recargarBocetos();
  return !error || repetido;
};
/** El primer pedido (sin boceto) o un cambio. parte: lo que se señaló; sobre: la versión a la vista; falla: el error que dio.
 *  unaVez: una clave; con la misma, la base acepta un solo pedido aunque haya dos pestañas. */
export const pedir = (pagina, texto, { boceto, unaVez, ...mas } = {}) => poner({ ...(unaVez && { id_externo: unaVez }), conversacion: boceto?.conversacion ?? nuevaConversacion(pagina), texto, estado: "procesando", datos: { boceto: { pagina, ...mas } } });
async function cortar(b) {
  const { error } = await db.from("martita_mensajes").update({ estado: "error", error: CANCELADO }).eq("conversacion", b.conversacion).eq("estado", "procesando").select("id");
  if (error) avisarError(error.message);
  return !error;
}
export async function cancelar(b) {
  if (!await cortar(b)) return false;
  if (!b.versiones.length) return descartar(b);
  await recargarBocetos();
  return true;
}
const cerrar = (b, fin, mas) => poner({ conversacion: b.conversacion, texto: fin === "aprobado" ? "Aprobado." : "Descartado.", estado: "listo", datos: { boceto: { fin, ...mas } } });
/** Descartar corta lo que Martita esté haciendo (no gasta más cupo) y archiva el bloque si una aprobación quedó a medias. */
export async function descartar(b) {
  if (trabajando(b) && !await cortar(b)) return false;
  const hay = await comoEsta(b);
  if (!hay) return false;
  const g = hay.guardado;
  if (g && !await archivarBloque(g.id, true)) return false;
  return cerrar(b, "descartado");
}
// Lo último de la base, por si otra pestaña ya lo aprobó, lo descartó o lo guardó: { cerrado, guardado }, o null si no se pudo leer.
async function comoEsta(b) {
  const { data, error } = await db.from("martita_mensajes").select("fin:datos->boceto->>fin, guardado:datos->boceto->guardado").eq("conversacion", b.conversacion).eq("autor", "agustin").order("creado");
  if (error) { avisarError(error.message); return null; }
  return { cerrado: data.some((f) => f.fin), guardado: data.findLast((f) => f.guardado)?.guardado };
}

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
// boceto lo dice antes del botón). Lo guardado queda anotado en la conversación: si algo falla a medias, al apretar de nuevo
// sigue desde ahí; y si entretanto cambió el boceto, el mismo bloque recibe el código nuevo antes de encenderse.
export async function aprobar(b, version, pagina, { internet = false } = {}) {
  const v = await versionDeBoceto(version);
  const hay = await comoEsta(b);
  if (!hay) return false;
  let g = hay.guardado;
  if (hay.cerrado) { await recargarBocetos(); return false; }
  if (g?.de !== version) {
    const { data, error } = await db.rpc("guardar_bloque", { p_bloque: g?.id ?? null, p_nombre: v.nombre, p_para_que: v.para_que, p_codigo: v.codigo, p_manifiesto: v.manifiesto, p_pagina: pagina.carpeta ?? null });
    if (error || !data?.[0]) { avisarError(error?.message ?? "No se pudo guardar el bloque."); return false; }
    g = { id: data[0].id, version: data[0].version, de: version };
    if (!await poner({ conversacion: b.conversacion, texto: "Guardado.", estado: "listo", datos: { boceto: { guardado: g } } })) return false;
  }
  if (!await permitir(g.id, g.version, { encendido: true, internet, escribir: escrituras(v.manifiesto).length > 0 })) return false;
  if (pagina.fija && !await ponerEnFija(g.id, pagina.fija)) return false;
  await recargarBloques();
  if (!bloques.todos.has(g.id)) await recargarBloques();
  return cerrar(b, "aprobado", { bloque: g.id });
}
