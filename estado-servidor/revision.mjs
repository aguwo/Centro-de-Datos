// Paso 9 del gestor: la revisión del domingo (repo Servidor, tareas/revision-semanal) no tiene la sesión de la base. Deja en
// ~/.config/centro-de-datos/web/revision/ lo que necesita y aquí se atiende: «pedir.json» → se contesta con «numeros.json»
// (sin IA), y «publicar.json» → pasa a preferencias «revision-gestor» (la tarjeta de «Te toca») y sale el aviso al celular.
// La respuesta de Agustín la escribe solo la web, en «revision-gestor-respuesta».
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { CARPETA } from "./ordenes.mjs";
import { numerosDeRevision } from "../docs/js/revision-datos.js";

const CADA = 15_000;
const leer = async (ruta) => { try { return JSON.parse(await readFile(ruta, "utf8")); } catch { return null; } };
async function dejar(ruta, datos) {
  await writeFile(`${ruta}.nuevo`, JSON.stringify(datos), { mode: 0o600 });
  await rename(`${ruta}.nuevo`, ruta);
}

export async function atender(pedir, usuario, carpeta = join(CARPETA, "revision"), avisos = join(CARPETA, "avisos"), ahora = Date.now()) {
  const pedido = await leer(join(carpeta, "pedir.json"));
  if (pedido) {
    const yo = await usuario(), filas = [];
    const desde = new Date(ahora - 90 * 864e5).toISOString().slice(0, 10);
    for (let i = 0; i < 20; i++) {
      const de = await pedir(`mediciones?owner_id=eq.${yo}&dia=gte.${desde}&select=dia,version,aparato,metrica,n,suma,tramos&order=dia,equipo,version,aparato,metrica&limit=1000&offset=${i * 1000}`);
      filas.push(...de);
      if (de.length < 1000) break;
    }
    const mensajes = await pedir(`martita_mensajes?owner_id=eq.${yo}&or=(datos->>encargo_listo.not.is.null,datos->>encargo_fallo.not.is.null)&creado=gte.${new Date(ahora - 14 * 864e5).toISOString()}&select=datos,creado&limit=1000`);
    const [r] = await pedir(`preferencias?owner_id=eq.${yo}&clave=eq.revision-gestor-respuesta&select=valor`);
    let respuesta = r?.valor ?? null;
    // «Hacerla» también se sabe por el encargo aprobado, aunque la web no haya alcanzado a anotarlo.
    if (/^[0-9a-f-]{36}$/.test(pedido.mejora) && respuesta?.id !== pedido.mejora) {
      const va = await pedir(`martita_mensajes?owner_id=eq.${yo}&datos->>encargado=not.is.null&datos->encargo_info->>sesion=eq.mejora.${pedido.mejora.slice(0, 8)}&select=creado&limit=1`);
      if (va.length) respuesta = { id: pedido.mejora, que: "hacerla" };
    }
    await dejar(join(carpeta, "numeros.json"), { pedido: pedido.id, respuesta,
      ...numerosDeRevision(filas, mensajes, { ahora, desdeVersion: pedido.desdeVersion }) });
    await rm(join(carpeta, "pedir.json"), { force: true });
  }
  const salida = await leer(join(carpeta, "publicar.json"));
  if (salida?.valor) {
    const yo = await usuario();
    await pedir("preferencias?on_conflict=owner_id,clave", { method: "POST", prefer: "resolution=merge-duplicates",
      body: { owner_id: yo, clave: "revision-gestor", valor: salida.valor, actualizado: new Date(ahora).toISOString() } });
    if (salida.aviso) {
      await mkdir(avisos, { recursive: true, mode: 0o700 });
      await dejar(join(avisos, `${randomUUID()}.json`), { ...salida.aviso, sesion: "" });
    }
    await rm(join(carpeta, "publicar.json"), { force: true });
  }
}

export async function atenderRevision(pedir, usuario) {
  let ultimo = "";
  for (;;) {
    try { await atender(pedir, usuario); ultimo = ""; }
    catch (e) {
      if (e.message !== ultimo) console.error(`Revisión semanal: ${e.message}`);
      ultimo = e.message;
    }
    await new Promise((ok) => setTimeout(ok, CADA));
  }
}
