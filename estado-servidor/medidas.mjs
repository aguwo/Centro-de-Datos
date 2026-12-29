// Paso 7 del gestor: el cupo de Claude y cuán llena va cada conversación. Los números los deja encargo.py (repo Servidor)
// desde la línea de estado de Claude Code, en ~/.config/centro-de-datos/web/medidas/; aquí solo se juntan para que vayan
// en la fila de servidor_estado. El cupo es de la cuenta: vale la medición más nueva.
import { readdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { CARPETA } from "./ordenes.mjs";

const NOMBRE = /^(?=.{3,40}\.json$)[a-z0-9]+(-[a-z0-9]+)*\.[a-z0-9]+(-[a-z0-9]+)*\.json$/;
const VIEJA = 30 * 24 * 3600e3; // lo que Claude Code guarda una conversación sin uso
const pct = (x) => (Number.isFinite(x) ? Math.max(0, Math.min(100, Math.round(x))) : null);
const tramo = (c) => (pct(c?.usado) !== null && Number.isFinite(c.renueva) ? { usado: pct(c.usado), renueva: c.renueva } : null);

export async function leerMedidas({ carpeta = join(CARPETA, "medidas"), ahora = Date.now() } = {}) {
  const contexto = {};
  let cupo = null;
  for (const f of await readdir(carpeta).catch(() => [])) {
    if (!NOMBRE.test(f)) continue;
    let d;
    try { d = JSON.parse(await readFile(join(carpeta, f), "utf8")); } catch { continue; }
    if (d.visto * 1000 < ahora - VIEJA) { await rm(join(carpeta, f), { force: true }); continue; }
    const lleno = pct(d.contexto);
    if (lleno !== null) contexto[f.slice(0, -5)] = lleno;
    const cinco = tramo(d.cinco), semana = tramo(d.semana);
    if ((cinco || semana) && Number.isFinite(d.visto) && !(cupo?.visto >= d.visto)) cupo = { visto: d.visto, ...(cinco && { cinco }), ...(semana && { semana }) };
  }
  return { contexto, ...(cupo && { cupo }) };
}
