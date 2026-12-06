// El flujo de trabajo con Claude Code (paso 220): una vez por hora (y al arrancar) corre la medición del repo del
// servidor (herramientas/metricas-claude/medir.py, solo lee las sesiones guardadas de Claude Code) y deja el
// resultado en servidor_flujo, una fila por día. La web lo muestra en Servidor → Flujo.
// Si el script no está o falla, se anota en el registro y se vuelve a intentar a la hora siguiente: nunca tumba el panel.
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";

export const SCRIPT = process.env.FLUJO ?? "/srv/servidor/herramientas/metricas-claude/medir.py";
export const DIAS = 7, GUARDAR_DIAS = 120;

// El día en el reloj del servidor (America/Santiago), como AAAA-MM-DD: la fila del día se reemplaza con cada medición.
export const diaLocal = (fecha = new Date()) =>
  `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`;

// Lo que devuelve el script: tiene que ser un objeto con su fecha de medición. Si no, es un error (no se guarda basura).
export function leerFlujo(texto) {
  let d;
  try { d = JSON.parse(texto); } catch { throw new Error("el script no devolvió JSON"); }
  if (!d || typeof d !== "object" || Array.isArray(d)) throw new Error("el script no devolvió un objeto");
  if (typeof d.medido !== "number") throw new Error("al JSON le falta «medido»");
  if (!Array.isArray(d.alertas)) d.alertas = [];
  return d;
}

// Corre el script (máximo 2 minutos y 1 MB de salida) y devuelve lo medido.
export function medirFlujo(script = SCRIPT, dias = DIAS) {
  if (!existsSync(script)) return Promise.reject(new Error(`no existe ${script}`));
  return new Promise((ok, mal) => execFile("python3", [script, String(dias), "--json"], { timeout: 120_000, maxBuffer: 1 << 20 },
    (e, salida, errores) => {
      if (e) return mal(new Error(`${script} falló: ${(errores || e.message).trim().split("\n").at(-1)}`));
      try { ok(leerFlujo(salida)); } catch (x) { mal(x); }
    }));
}
