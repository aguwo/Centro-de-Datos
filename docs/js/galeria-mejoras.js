// Una copia de la galería que no has cambiado recibe sola las mejoras de su original; una que cambiaste conserva lo tuyo.
// Se mira una vez al entrar a la cuenta. La mejora se guarda como una versión nueva del bloque: la ve también tu IA.
import { db, datos, sesion } from "./base.js";
import { bloques, misBloques, versionDe, recargarBloques } from "./bloques-datos.js";
import { bocetos, recargarBocetos } from "./bocetos.js";
import { codigoDe } from "./galeria-bloques.js";
import { GALERIA, manifiestoDe } from "./galeria-datos.js";
import { PAGINAS } from "./galeria-paginas-datos.js";
import { llaveDeGaleria, sinMarcar } from "./conexion-pagina.js";
import { HUELLAS, originalDe, recibe } from "./galeria-versiones.js";

/** De qué bloque de la galería salió (también si después lo cambiaste): lo dice su primera versión, que no cambia nunca. */
export const origenDe = async (id) => (await originalDe((await versionDe(id, 1)).codigo))?.id ?? null;

async function mejorar(b) {
  const { codigo } = await versionDe(b.id, b.version), o = await originalDe(codigo);
  if (!o || o.n === HUELLAS[o.id].length - 1) return false;
  const original = GALERIA.find((x) => x.id === o.id), nuevo = original && await codigoDe(original);
  if (!nuevo || !(await recibe(codigo, nuevo))) return false;
  // Con un cambio a medio pedir no se toca: ese boceto partió de la versión de ahora.
  if ([...bocetos.values()].some((x) => x.bloque?.id === b.id)) return false;
  const { data } = await db.from("bloques").select("version, archivado").eq("id", b.id).maybeSingle();
  if (!data || data.archivado || data.version !== b.version) return false; // cambió en otro aparato
  // Sin tocar su nombre ni si está encendido: eso lo conserva la base.
  const { error } = await db.rpc("guardar_bloque", { p_bloque: b.id, p_nombre: null, p_para_que: null, p_codigo: nuevo, p_manifiesto: manifiestoDe(original), p_pagina: null });
  return !error;
}
// Las páginas agregadas antes de que existiera su marca: se anota cuál es la tuya, para que funcionen como las nuevas.
async function marcarLasDeAntes() {
  for (const p of PAGINAS) {
    const llave = llaveDeGaleria(p.id), carpeta = !datos.disposiciones.has(llave) && sinMarcar(p, datos);
    if (!carpeta) continue;
    const columnas = [{ carpeta }], { error } = await db.from("disposiciones").upsert({ apartado: llave, columnas }, { onConflict: "owner_id,apartado", ignoreDuplicates: true });
    if (!error) datos.disposiciones.set(llave, columnas);
  }
}
let de = null;
async function alEntrar() {
  if (!datos.yo) { de = null; return; }
  if (de === datos.yo || !bloques.hay || !datos.cargado || sesion.dueno === null) return;
  const yo = de = datos.yo;
  await marcarLasDeAntes();
  await recargarBocetos();
  let hubo = false;
  for (const b of misBloques()) {
    if (datos.yo !== yo) return;
    if (!b.archivado) hubo = await mejorar(b).catch(() => false) || hubo; // si una falla, se intenta la próxima vez
  }
  if (hubo) await recargarBloques();
}
for (const e of ["bloques", "dueno", "datos"]) document.addEventListener(e, () => { alEntrar(); });
