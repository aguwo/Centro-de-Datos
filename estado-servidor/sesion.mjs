// Tu sesión del centro de datos en el servidor (paso 137), igual que universidad-pc/sesion.ps1 en el PC.
// Se guarda solo la «llave para renovar» (refresh token) en un archivo que solo puede leer el usuario que corre esto
// (permiso 600). Cada vez que se usa, Supabase entrega una nueva y la anterior deja de servir: por eso se vuelve a guardar.
import { readFileSync, writeFileSync, renameSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { SUPABASE_URL, SUPABASE_KEY } from "../docs/config.js";

export const URL = SUPABASE_URL, LLAVE = SUPABASE_KEY;
export const ARCHIVO = process.env.CENTRO_SESION ?? join(homedir(), ".config", "centro-de-datos", "sesion");

export function guardar(renovar) {
  mkdirSync(dirname(ARCHIVO), { recursive: true, mode: 0o700 });
  const tmp = ARCHIVO + ".nueva";
  writeFileSync(tmp, renovar, { mode: 0o600 });
  renameSync(tmp, ARCHIVO); // de una vez: si se corta la luz justo aquí, queda la vieja o la nueva, nunca medio archivo
}

// Cambia la llave guardada por un token que sirve una hora. Devuelve { token, usuario, vence (ms) }.
export async function renovar() {
  let llave;
  try { llave = readFileSync(ARCHIVO, "utf8").trim(); }
  catch { throw new Error(`No hay sesión guardada en ${ARCHIVO}: corre «node estado-servidor/conectar.mjs» una vez.`); }
  const r = await fetch(`${URL}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST", headers: { apikey: LLAVE, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: llave }),
  });
  if (!r.ok) {
    const e = new Error(`Supabase no aceptó la sesión (${r.status}). Corre «node estado-servidor/conectar.mjs» otra vez.`);
    e.vencida = r.status === 400 || r.status === 401;
    throw e;
  }
  const s = await r.json();
  guardar(s.refresh_token);
  return { token: s.access_token, usuario: s.user.id, vence: Date.now() + s.expires_in * 1000 };
}
