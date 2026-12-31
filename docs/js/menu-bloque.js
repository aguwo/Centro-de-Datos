// El menú de un bloque: el mismo en todos, en todas las páginas (clic derecho, dedo apretado o «⋯»). Aquí están sus
// opciones y lo que hacen «Volver a la versión anterior» y «Volver al original». Las versiones de un bloque no se borran:
// volver es guardar el código de antes como una versión nueva.
import { db, datos, avisar, avisarError } from "./base.js";
import { bloques, versionDe, recargarBloques, archivarBloque } from "./bloques-datos.js";
import { bocetos } from "./bocetos.js";
import { GALERIA, manifiestoDe } from "./galeria-datos.js";
import { originalDe } from "./galeria-versiones.js";

/** Cada opción va si trae qué hacer. «Propiedades» no está en el boceto: se pidió después (30-dic) y se queda. */
// libre: lo de los bloques libres (Apariencia, Duplicar…), solo en una página Normal.
/** El clic derecho en un bloque: lo único que ofrece es entrar a editar, con ese bloque elegido. Lo demás está ahí. */
export const editarBloques = (hacer) => [{ texto: "Editar bloques", icono: "mover", hacer }];
export function opcionesDeBloque({ nombre, pedir, mover, anterior, original, propiedades, quitar, libre = [] }) {
  const una = (texto, icono, hacer, mas) => hacer && { texto, icono, hacer, ...mas };
  return [{ rotulo: nombre }, una("Pedir un cambio", "pedir", pedir), una("Editar bloques", "mover", mover), ...libre, una("Volver a la versión anterior", "historial", anterior),
    una("Volver al original", "original", original), una("Propiedades", "info", propiedades), "-", una("Quitar", "quitar", quitar, { peligro: true })];
}

// Cada página dibujada deja cómo cambiar un bloque suyo por otro en el mismo lugar: clave -> (id que sale, sección nueva).
export const paginasVivas = new Map();
// Lo que no es un bloque de la página (su selector) se cambia aparte: (clave, sale, entra) -> promesa, o null si no es suyo.
export const cambiadores = [];
export async function cambiarEnPagina(clave, sale, entra, { soloSiEsta = false } = {}) {
  for (const c of cambiadores) { const r = c(clave, sale, entra); if (r) return r; }
  const f = paginasVivas.get(clave);
  if (f) return f(sale, entra, soloSiEsta);
  if (!soloSiEsta) avisarError("Esa página ya no está a la vista: ábrela y prueba de nuevo.");
  return false;
}
// Las secciones con el cambio, o null si no hay nada que guardar (ya está puesto, o solo se cambiaba si estaba).
export function conCambiado(secciones, sale, entra, soloSiEsta) {
  if (secciones.some((s) => s.programado === sale)) return conOtro(secciones, sale, entra);
  return soloSiEsta || secciones.some((s) => s.programado === entra.programado) ? null : [...secciones, entra];
}
// La sección que sale deja su tamaño a la que entra.
export const conOtro = (secciones, sale, entra) => secciones.map((s) => {
  if (s.programado !== sale) return s;
  const tamano = Object.fromEntries(Object.entries(s).filter(([k]) => k !== "programado" && k !== "de"));
  return { ...tamano, ...entra };
});

// ---------- Volver atrás ----------
/** versiones: [{ version, codigo }]. Devuelve { anterior: número de versión | null, original: id de la galería | null }. */
export async function queSePuede(versiones, version) {
  const codigo = new Map(versiones.map((v) => [v.version, v.codigo])), actual = codigo.get(version);
  if (actual === undefined) return { anterior: null, original: null };
  // Volver deja una versión igual a una de antes: se sigue desde esa, así no se va y viene entre las mismas dos.
  const desde = Math.min(...versiones.filter((v) => v.codigo === actual).map((v) => v.version));
  const previa = codigo.get(desde - 1), [esta, antes, primera] = await Promise.all([originalDe(actual), previa === undefined ? null : originalDe(previa), codigo.has(1) ? originalDe(codigo.get(1)) : null]);
  // Entre dos publicadas solo hubo una mejora de la web: volver atrás duraría hasta la próxima entrada.
  return { anterior: previa === undefined || (esta && antes) ? null : desde - 1, original: primera && !esta ? primera.id : null };
}
const vistos = new Map(); // id:versión -> promesa de queSePuede
export function historialDe(id, version) {
  const k = id + ":" + version;
  if (!vistos.has(k)) {
    const va = db.from("bloque_versiones").select("version, codigo").eq("bloque_id", id).then(({ data, error }) => { if (error) throw error; return queSePuede(data, version); });
    vistos.set(k, va);
    va.catch(() => vistos.delete(k));
  }
  return vistos.get(k);
}

// Guarda «codigo y manifiesto» como la versión nueva de un bloque propio, si nadie lo cambió entretanto.
async function guardarComoNueva(id, { codigo, manifiesto }) {
  const b = bloques.todos.get(id);
  if (!b) return void avisarError("Ese bloque ya no está.");
  if ([...bocetos.values()].some((x) => x.bloque?.id === id)) return void avisarError("Este bloque tiene un cambio en boceto: apruébalo o descártalo primero.");
  const { data, error } = await db.from("bloques").select("version").eq("id", id).maybeSingle();
  if (error || data?.version !== b.version) { await recargarBloques(); return void avisarError("El bloque cambió mientras tanto. Míralo y prueba de nuevo."); }
  const r = await db.rpc("guardar_bloque", { p_bloque: id, p_nombre: null, p_para_que: null, p_codigo: codigo, p_manifiesto: manifiesto, p_pagina: null });
  if (r.error) return void avisarError(r.error.message);
  await recargarBloques();
  return { codigo: (await versionDe(id, b.version)).codigo, manifiesto: (await versionDe(id, b.version)).manifiesto };
}
// Con «Deshacer»: vuelve lo que había justo antes de tocar.
async function cambiarCodigo(id, nuevo, dicho) {
  const habia = await guardarComoNueva(id, nuevo);
  if (habia) avisar(dicho, { texto: "Deshacer", hacer: () => guardarComoNueva(id, habia) });
}
export async function volverAnterior(id, version) {
  try { await cambiarCodigo(id, await versionDe(id, version), "Volvió la versión anterior"); } catch (e) { avisarError(e.message); }
}
export async function volverAlOriginal(id, galeria) {
  const b = GALERIA.find((x) => x.id === galeria);
  try {
    const r = await fetch(new URL(`../bloques/galeria/${b.id}.js`, import.meta.url));
    if (!r.ok) throw new Error("No se encontró su código.");
    await cambiarCodigo(id, { codigo: await r.text(), manifiesto: manifiestoDe(b) }, "Volvió al original");
  } catch (e) { avisarError(e.message); }
}
// Una copia de un bloque de la web: vuelve el de la web a su lugar y la copia se archiva (se recupera).
export async function volverAlDeLaWeb(clave, id, de) {
  if (!await cambiarEnPagina(clave, id, { programado: de })) return;
  // Puesta también en otra página, ahí sigue. La fila de «quitados» no cuenta.
  const enOtra = [...datos.disposiciones].some(([k, v]) => !k.startsWith("quitados:") && !k.endsWith(clave) && Array.isArray(v) && v.some((s) => s?.programado === id));
  const archivada = !enOtra && await archivarBloque(id, true);
  avisar("Volvió al original", { texto: "Deshacer", hacer: async () => { if (!archivada || await archivarBloque(id, false)) await cambiarEnPagina(clave, de, { programado: id, de }); } });
}
