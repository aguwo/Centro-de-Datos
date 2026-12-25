// Qué encargos de Claude Code tienen su proceso vivo AHORA. Va dentro de la fila de servidor_estado, que ya sale cada 5 s:
// la web solo dice «Trabajando» con eso fresco (docs/js/senal.js). Aquí solo se lee: las marcas de encargo.py (repo
// Servidor, .marcas), las sesiones retomadas desde la web (vivos/<sesión>) y /proc.
import { readdir, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

const MARCAS = process.env.MARCAS_ENCARGOS ?? "/var/lib/martita-claude/.marcas";
const SESIONES_VIVAS = join(process.env.WEB_ORDENES ?? join(homedir(), ".config/centro-de-datos/web"), "vivos");
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/, NOMBRE = /^(?=.{3,40}$)[a-z0-9]+(-[a-z0-9]+)*\.[a-z0-9]+(-[a-z0-9]+)*$/;

const json = async (ruta) => { try { return JSON.parse(await readFile(ruta, "utf8")); } catch { return null; } };
// El campo 22 de /proc/<pid>/stat (cuándo partió) distingue un pid reusado; un zombi ya no cuenta.
export async function inicioDe(pid) {
  const t = await readFile(`/proc/${pid}/stat`, "utf8").catch(() => "");
  const campos = t.slice(t.lastIndexOf(")") + 2).split(" ");
  return !t || campos[0] === "Z" || campos[0] === "X" ? null : Number(campos[19]);
}

export async function leerVivos({ marcas = MARCAS, sesiones = SESIONES_VIVAS } = {}) {
  const ids = [], nombres = [];
  for (const f of await readdir(marcas).catch(() => [])) {
    const m = await json(join(marcas, f));
    if (m && ID.test(m.id) && Number.isInteger(m.pid) && m.inicio !== null && (await inicioDe(m.pid)) === m.inicio) ids.push(m.id);
  }
  for (const n of await readdir(sesiones).catch(() => [])) {
    if (!NOMBRE.test(n)) continue;
    const pid = await json(join(sesiones, n));
    if (Number.isInteger(pid) && (await readFile(`/proc/${pid}/cmdline`, "utf8").catch(() => "")).includes("encargo")) nombres.push(n);
  }
  return { ids: [...new Set(ids)].sort(), sesiones: nombres.sort() };
}

// La pausa entre envíos: mira cada segundo y la corta apenas parte o muere uno, para avisarlo al tiro.
export async function pausa(ms, antes, leer = leerVivos, cada = 1000) {
  const firma = JSON.stringify(antes), fin = Date.now() + ms;
  while (Date.now() < fin) {
    await new Promise((ok) => setTimeout(ok, Math.min(cada, Math.max(0, fin - Date.now()))));
    if (Date.now() < fin && JSON.stringify(await leer()) !== firma) return;
  }
}
