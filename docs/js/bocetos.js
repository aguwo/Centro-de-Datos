// Paso 324: leer, pedir, cancelar, aprobar y descartar los bocetos de Martita. Avisa con el evento «bocetos».
import { db, datos, sesion, avisarError } from "./base.js";
import { revisarManifiesto, escrituras } from "./manifiesto.js";
import { permitir, ponerEnFija, archivarBloque, recargarBloques, versionDe, bloques } from "./bloques-datos.js";
import { PREFIJO, CANCELADO, bocetosAbiertos, trabajando, nuevaConversacion, claveDe } from "./bocetos-datos.js";
import { DE_LA_WEB, copiaDeLaWeb } from "./programados.js";
import { cambiarEnPagina } from "./menu-bloque.js";

const CAMPOS = "id, conversacion, autor, estado, error, intentos, responde_a, creado, texto, pagina:datos->boceto->pagina, parte:datos->boceto->parte, sobre:datos->boceto->>sobre, falla:datos->boceto->>falla, fin:datos->boceto->>fin, guardado:datos->boceto->guardado, nombre:datos->boceto->>nombre, base:datos->boceto->base, bloque:datos->boceto->bloque, de:datos->boceto->>de";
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
export const pedir = (pagina, texto, { boceto, unaVez, ...mas } = {}) => poner({ ...(unaVez && { id_externo: unaVez }), conversacion: boceto?.conversacion ?? nuevaConversacion(pagina), texto, estado: "procesando",
  datos: { boceto: { pagina, ...(boceto?.bloque && { bloque: boceto.bloque, de: boceto.base }), ...mas } } }); // cada pedido dice de qué bloque es
/** Paso 338: pedirle un cambio a un bloque puesto. La fila «base» lleva el bloque como está ahora (bocetos-datos.js). */
export async function pedirSobreBloque(pagina, id, texto) {
  if (DE_LA_WEB.includes(id)) return pedirSobreLaWeb(pagina, id, texto);
  const x = bloques.todos.get(id);
  if (!x) { avisarError("Ese bloque ya no está."); return false; }
  const va = await comoVa(id); // de la base: lo de aquí puede venir atrasado
  if (!va?.version) { if (va) avisarError("Ese bloque ya no está."); return false; }
  const version = va.version;
  let v;
  try { v = await versionDe(id, version); } catch (e) { avisarError(e.message); return false; }
  const conversacion = nuevaConversacion(pagina), base = crypto.randomUUID();
  // Lo que tenía aceptado, de la base: es lo que se hereda y lo que vuelve si el cambio se descarta a medias.
  const { data: p, error } = await db.from("bloque_permisos").select("version, encendido, internet, escribir").eq("bloque_id", id).maybeSingle();
  if (error) { avisarError(error.message); return false; }
  const bloque = { id, version, encendido: p?.encendido ?? true, internet: !!p?.internet && p.version === version, escribir: !!p?.escribir && p.version === version };
  const boceto = { base: true, bloque, nombre: x.nombre, para_que: x.para_que ?? "", codigo: v.codigo, permisos: v.manifiesto.permisos, sitios: v.manifiesto.sitios };
  if (!await poner({ id: base, conversacion, autor: "martita", texto: "Así está ahora.", estado: "listo", datos: { boceto } })) return false;
  return pedir(pagina, texto, { boceto: { conversacion, bloque, base }, sobre: base });
}
// Uno que viene con la web no está guardado como tuyo: la base lleva su código, y la copia nace recién al aprobar.
async function pedirSobreLaWeb(pagina, de, texto) {
  let x;
  try { x = await copiaDeLaWeb(de, pagina.carpeta); } catch (e) { avisarError(e.message); return false; }
  const conversacion = nuevaConversacion(pagina), base = crypto.randomUUID(), bloque = { deLaWeb: de };
  if (!await poner({ id: base, conversacion, autor: "martita", texto: "Así está ahora.", estado: "listo", datos: { boceto: { base: true, bloque, ...x } } })) return false;
  return pedir(pagina, texto, { boceto: { conversacion, bloque, base }, sobre: base });
}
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
  // Un cambio nunca archiva: el bloque ya era de la persona. Si una aprobación quedó a medias, vuelve su código de antes.
  // La copia de uno de la web sí se archiva: se hizo para este cambio.
  if (b.bloque?.id ? !await reponer(b, g) : g && !await archivarBloque(g.id, true)) return false;
  // Si la copia ya había tomado su lugar, vuelve el de la web.
  if (g && b.bloque?.deLaWeb) await cambiarEnPagina(b.clave, g.id, { programado: b.bloque.deLaWeb }, { soloSiEsta: true });
  return cerrar(b, "descartado");
}
// El bloque como está en la base: { version, archivado }, o {} si ya no está; null si no se pudo leer.
async function comoVa(id) {
  const { data, error } = await db.from("bloques").select("version, archivado").eq("id", id).maybeSingle();
  if (error) { avisarError(error.message); return null; }
  return data ?? {};
}
const guardar = async (id, v, carpeta) => {
  const { data, error } = await db.rpc("guardar_bloque", { p_bloque: id, p_nombre: v.nombre, p_para_que: v.para_que, p_codigo: v.codigo, p_manifiesto: v.manifiesto, p_pagina: carpeta });
  if (error || !data?.[0]) { avisarError(error?.message ?? "No se pudo guardar el bloque."); return null; }
  return data[0];
};
// ¿La versión que hay salió de este boceto? Se pudo guardar sin que llegara a quedar anotado.
async function salioDe(versiones, id, version) {
  try {
    const { codigo } = await versionDe(id, version);
    for (const x of versiones) if ((await versionDeBoceto(x)).codigo === codigo) return true;
  } catch {}
  return false;
}
// Descartar un cambio: si llegó a guardarse, vuelven el código y lo aceptado de antes. Si después lo cambió otro (su IA,
// otro aparato), no se pisa.
async function reponer(b, g) {
  const { id, encendido, internet, escribir } = b.bloque, va = await comoVa(id);
  if (!va) return false;
  if (va.version === undefined || va.version === b.bloque.version) return true;
  if (va.version !== g?.version && !await salioDe(b.versiones.map((v) => v.id), id, va.version)) return true;
  if (va.archivado) { avisarError("El bloque está archivado: quedó con el cambio. Recupéralo y pide que vuelva a como estaba."); return true; }
  const x = await guardar(id, await versionDeBoceto(b.base), null);
  return !!x && permitir(id, x.version, { encendido, internet, escribir });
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

// Aprobar: recién aquí existe el bloque (o, en un cambio, su versión nueva). Se guarda el mismo código que está a la vista,
// y lo que escribe queda permitido (el boceto lo dice antes del botón). Lo guardado queda anotado en la conversación: si
// algo falla a medias, al apretar de nuevo sigue desde ahí; y si entretanto cambió el boceto, el mismo bloque recibe el
// código nuevo antes de encenderse. Un cambio deja el bloque donde estaba, y apagado si lo estaba.
export async function aprobar(b, version, pagina, { internet = false } = {}) {
  const v = await versionDeBoceto(version), suyo = b.bloque?.id ? b.bloque : null, deLaWeb = b.bloque?.deLaWeb;
  const hay = await comoEsta(b);
  if (!hay) return false;
  let g = hay.guardado;
  if (hay.cerrado) { await recargarBocetos(); return false; }
  const encendido = (suyo && bloques.permisos.get(suyo.id)?.encendido) ?? true;
  if (g?.de !== version) {
    let x = null;
    if (suyo) {
      const va = await comoVa(suyo.id);
      if (!va) return false;
      if (va.version !== (g?.version ?? suyo.version)) {
        if (!await salioDe([version], suyo.id, va.version)) { avisarError("El bloque cambió mientras tanto. Descarta este boceto y pide el cambio de nuevo."); return false; }
        x = { id: suyo.id, version: va.version }; // ya estaba guardado
      }
    }
    // La copia de uno de la web parte con su código de antes (versión 1) y el cambio es la 2: así se puede volver.
    let nuevo = g?.id ?? suyo?.id ?? null;
    if (deLaWeb && !nuevo) {
      const primera = await guardar(null, await versionDeBoceto(b.base), null);
      if (!primera) return false;
      nuevo = primera.id;
      // Anotada al tiro: si algo falla desde aquí, reintentar sigue con esta copia y descartar la archiva.
      g = { id: nuevo, version: primera.version, de: b.base };
      if (!await poner({ conversacion: b.conversacion, texto: "Guardado.", estado: "listo", datos: { boceto: { guardado: g } } })) { await archivarBloque(nuevo, true); return false; }
    }
    x ??= await guardar(nuevo, v, b.bloque ? null : pagina.carpeta ?? null);
    if (!x) return false;
    g = { id: x.id, version: x.version, de: version };
    if (!await poner({ conversacion: b.conversacion, texto: "Guardado.", estado: "listo", datos: { boceto: { guardado: g } } })) return false;
  }
  if (!await permitir(g.id, g.version, { encendido, internet, escribir: escrituras(v.manifiesto).length > 0 })) return false;
  if (!b.bloque && pagina.fija && !await ponerEnFija(g.id, pagina.fija)) return false;
  await recargarBloques();
  if (!bloques.todos.has(g.id)) await recargarBloques();
  if (deLaWeb && !await cambiarEnPagina(claveDe(pagina), deLaWeb, { programado: g.id, de: deLaWeb })) return false; // en su mismo lugar
  return cerrar(b, "aprobado", { bloque: g.id });
}
