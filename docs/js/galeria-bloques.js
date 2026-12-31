// Paso 343: cómo se saca una copia tuya de un bloque de la galería (la usan las páginas de la galería). El código de cada
// uno está en docs/bloques/galeria/.
import { db } from "./base.js";
import { misBloques, permitir } from "./bloques-datos.js";
import { manifiestoDe, nombreLibre } from "./galeria-datos.js";

export async function codigoDe(b) {
  const r = await fetch(new URL(`../bloques/galeria/${b.id}.js`, import.meta.url));
  if (!r.ok) throw new Error("No se encontró su código.");
  return r.text();
}

// La copia nace como cualquier bloque propio: encendida, sin internet; como es tuya, escribe sin preguntar. Lo que lee ya
// se mostró al elegirlo, así que no vuelve a salir el aviso de bloque nuevo. carpeta: la página que lo espera, o null (una fija).
export async function copiar(b, carpeta, { codigo, usados = [] } = {}) {
  const nombre = nombreLibre(b.nombre, [...misBloques().filter((x) => !x.archivado).map((x) => x.nombre), ...usados]);
  const { data, error } = await db.rpc("guardar_bloque", { p_bloque: null, p_nombre: nombre,
    p_para_que: b.para_que, p_codigo: codigo ?? await codigoDe(b), p_manifiesto: manifiestoDe(b), p_pagina: carpeta });
  const id = data?.[0]?.id;
  if (error || !id) throw new Error(error?.message ?? "No se pudo guardar.");
  const aceptada = await permitir(id, 1, { encendido: true, internet: false, escribir: false });
  return { id, nombre, aceptada };
}
