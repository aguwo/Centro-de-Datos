// Paso 339: los archivos del gestor de planes (SQL 0055). Lo corre enviar.mjs, con tu sesión. Dos cosas:
//   - baja lo que subiste a ~/.config/centro-de-datos/web/archivos/ para que las sesiones lo lean;
//   - sube lo que una sesión dejó en .../web/dejados/<sesión>/ (lo que quiere mostrarte) y lo quita de ahí.
import { chmod, lstat, mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { randomUUID } from "node:crypto";
import { tapar } from "./conversaciones.mjs";

export const TOPE = 20 * 1024 * 1024;
const CADA = 10_000, VIEJO = 30 * 24 * 3600_000, POR_SESION = 40;
const SESION = /^(?=.{3,40}$)[a-z0-9]+(-[a-z0-9]+)*\.[a-z0-9]+(-[a-z0-9]+)*$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const TIPOS = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp", ".pdf": "application/pdf",
  ".html": "text/html", ".md": "text/markdown", ".txt": "text/plain", ".json": "application/json", ".csv": "text/csv", ".svg": "image/svg+xml" };
const DE_TEXTO = [".html", ".md", ".txt", ".json", ".csv", ".svg", ".js", ".css", ".log", ".yaml", ".yml", ".py", ".sh", ".sql"];

// El nombre sirve para el disco, para la base y para teclearlo: sin rutas, saltos de línea ni caracteres raros.
// Recortado por bytes (un disco aguanta 255), sin perder la extensión.
export function nombreLimpio(n) {
  let t = String(n ?? "").replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029/\\]+/g, "_").trim().replace(/^\.+/, "_");
  const ext = extname(t).slice(0, 12);
  let base = [...t.slice(0, t.length - ext.length)].slice(-(120 - ext.length));
  while (Buffer.byteLength(base.join("") + ext) > 160) base.shift();
  return base.join("") + ext || "archivo";
}
// El texto se tapa; lo que va incrustado en base64 (una imagen dentro de un boceto) se deja como está, o se rompería.
export const taparSalvoIncrustado = (texto, secretos) => String(texto).split(/(data:[\w/+.-]{1,60};base64,[A-Za-z0-9+/=]+)/)
  .map((x, i) => (i % 2 ? x : tapar(x, secretos))).join("");
export const enDisco = (fila) => `${fila.id.slice(0, 8)}-${nombreLimpio(fila.nombre)}`;
export const rutaEnNube = (usuario, fila) => `${usuario}/${fila.origen === "sesion" ? "sesion" : "subidos"}/${fila.id}`; // sin el nombre: Storage no acepta cualquier letra
export const carpetaDePlan = (plan) => `plan-${String(plan).slice(0, 8)}`;

async function bajarUno(bajar, usuario, fila, carpeta) {
  if (!UUID.test(fila.id) || fila.origen !== "subido") throw new Error("ese archivo no se puede mandar");
  const ruta = join(carpeta, enDisco(fila));
  if ((await stat(ruta).catch(() => null))?.size === Number(fila.tamano)) return ruta;
  const datos = await bajar(rutaEnNube(usuario, fila));
  if (datos.length > TOPE) throw new Error("el archivo es muy grande");
  await mkdir(carpeta, { recursive: true, mode: 0o700 });
  await writeFile(`${ruta}.tmp`, datos, { mode: 0o600 });
  await rename(`${ruta}.tmp`, ruta);
  return ruta;
}

// Los archivos de un mensaje, ya en el disco. Si falta uno, lanza: el mensaje no se entrega a medias.
export async function archivosDeOrden({ pedir, bajar, usuario, ids, orden, carpeta }) {
  const lista = [...new Set(Array.isArray(ids) ? ids : [])];
  if (!lista.length) return [];
  const definitivo = (m) => Object.assign(new Error(m), { definitivo: true });
  if (lista.length > 10 || !lista.every((x) => UUID.test(x))) throw definitivo("lista de archivos mal formada");
  const filas = await pedir(`adjuntos?select=id,nombre,tamano,origen&origen=eq.subido&id=in.(${lista.join(",")})`);
  if (filas.length !== lista.length) throw definitivo("uno de los archivos ya no está");
  const van = [];
  for (const f of filas) van.push(await bajarUno(bajar, await usuario(), f, join(carpeta, "archivos", orden)));
  return van;
}

// Lo que dejaste en cada plan, igual en el disco (lo que quitaste en la web se quita).
async function copiarPlanes({ pedir, bajar, usuario, carpeta, fallas }) {
  const filas = await pedir("adjuntos?select=id,plan,nombre,tamano,origen&origen=eq.subido&plan=not.is.null&order=creado&limit=500");
  const raiz = join(carpeta, "archivos"), quiero = new Map();
  for (const f of filas) if (UUID.test(f.plan)) quiero.set(carpetaDePlan(f.plan), [...(quiero.get(carpetaDePlan(f.plan)) ?? []), f]);
  for (const [dir, lista] of quiero) for (const f of lista) await bajarUno(bajar, await usuario(), f, join(raiz, dir)).catch((e) => fallas.push(`${f.nombre.slice(0, 40)}: ${e.message}`));
  for (const dir of await readdir(raiz).catch(() => [])) {
    const ruta = join(raiz, dir);
    if (dir.startsWith("plan-")) {
      const van = new Set((quiero.get(dir) ?? []).map(enDisco));
      for (const n of await readdir(ruta)) if (!van.has(n)) await rm(join(ruta, n), { force: true });
      if (!van.size) await rm(ruta, { recursive: true, force: true });
    } else if (Date.now() - (await stat(ruta)).mtimeMs > VIEJO) await rm(ruta, { recursive: true, force: true }); // los de mensajes viejos
  }
}

// Lo que dejó una sesión: solo archivos corrientes (no enlaces), y el texto pasa por tapar() como las conversaciones.
async function subirDejados({ pedir, subir, quitar, usuario, carpeta, secretos, fallas }) {
  const raiz = join(carpeta, "dejados");
  for (const sesion of await readdir(raiz).catch(() => [])) {
    if (!SESION.test(sesion)) continue;
    const dir = join(raiz, sesion);
    for (const n of (await readdir(dir).catch(() => [])).slice(0, POR_SESION)) {
      const ruta = join(dir, n), s = await lstat(ruta).catch(() => null);
      // Uno recién escrito puede estar a medias: espera a la vuelta siguiente.
      if (!s?.isFile() || s.size > TOPE || Date.now() - s.mtimeMs < 3000) continue;
      // Un archivo que falla no frena a los demás; lo que se alcanzó a subir sin anotar se quita.
      try {
        const nombre = nombreLimpio(n), ext = extname(nombre).toLowerCase();
        let datos = await readFile(ruta);
        if (DE_TEXTO.includes(ext) || !datos.subarray(0, 8192).includes(0) && !TIPOS[ext]) datos = Buffer.from(taparSalvoIncrustado(datos.toString("utf8"), secretos));
        const fila = { id: randomUUID(), origen: "sesion", sesion, nombre, tipo: TIPOS[ext] ?? "", tamano: datos.length };
        const enNube = rutaEnNube(await usuario(), fila);
        await subir(enNube, datos, fila.tipo || "application/octet-stream");
        try { await pedir("adjuntos", { method: "POST", body: fila }); }
        catch (e) { await quitar(enNube).catch(() => {}); throw e; }
        await rm(ruta, { force: true });
      } catch (e) { fallas.push(`${n.slice(0, 40)}: ${e.message}`); }
    }
  }
}

// Los de mensajes (sin plan) no se ven en ninguna parte: al mes se borran.
async function purgar({ pedir, quitar, usuario }) {
  const viejos = await pedir(`adjuntos?select=id,origen&origen=eq.subido&plan=is.null&creado=lt.${new Date(Date.now() - VIEJO).toISOString()}&limit=20`);
  for (const f of viejos ?? []) {
    await quitar(rutaEnNube(await usuario(), f)).catch(() => {});
    await pedir(`adjuntos?id=eq.${f.id}`, { method: "DELETE" });
  }
}

export async function unaVueltaDeAdjuntos({ pedir, bajar, subir, quitar, usuario, carpeta, secretos = [] }) {
  const fallas = [];
  await mkdir(join(carpeta, "dejados"), { recursive: true, mode: 0o700 });
  await chmod(join(carpeta, "dejados"), 0o700);
  await pedir("adjuntos_estado?on_conflict=owner_id", { method: "POST", prefer: "resolution=merge-duplicates", body: { visto: new Date().toISOString() } });
  await subirDejados({ pedir, subir, quitar, usuario, carpeta, secretos, fallas });
  await copiarPlanes({ pedir, bajar, usuario, carpeta, fallas });
  await purgar({ pedir, quitar, usuario });
  return fallas;
}

export async function atenderAdjuntos({ pedir, bajar, subir, quitar, usuario, carpeta, secretos }) {
  let ultima = "", claves = [], cuando = 0;
  for (;;) {
    let espera = CADA;
    try {
      if (Date.now() - cuando > 10 * 60_000) { claves = await secretos(); cuando = Date.now(); }
      const texto = (await unaVueltaDeAdjuntos({ pedir, bajar, subir, quitar, usuario, carpeta, secretos: claves })).join("; ");
      if (texto && texto !== ultima) console.error(`Archivos del gestor que fallaron: ${texto}`);
      ultima = texto;
    } catch (e) {
      const texto = e.status === 404 ? "faltan las tablas (pega supabase/migrations/0055_adjuntos.sql)" : e.message;
      if (texto !== ultima) console.error(`Archivos del gestor: ${texto}`);
      ultima = texto;
      espera = e.status === 404 ? 5 * 60_000 : 30_000;
    }
    await new Promise((ok) => setTimeout(ok, espera));
  }
}
