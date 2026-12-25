// Paso 7 del gestor: «Avisarme en este aparato». El navegador da una dirección para mandarle avisos y se guarda en la base
// (SQL 0057); el servidor avisa ahí cuando una sesión pregunta, termina o falla (estado-servidor/avisos.mjs). sw.js los
// muestra. El botón solo aparece si el servidor ya publicó su clave: sin la tabla o sin el servicio no hay nada muerto.
import { db, el, avisar, avisarError } from "./base.js";

let estado = null; // null: sin mirar · true/false: si este aparato está suscrito
let mirando = false, ocupado = false;
const hay = () => typeof navigator !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const suscripcion = async () => (await navigator.serviceWorker.ready).pushManager.getSubscription();
const bytes = (t) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const igual = (s, clave) => { const a = new Uint8Array(s.options?.applicationServerKey ?? []), b = bytes(clave); return a.length === b.length && a.every((x, i) => x === b[i]); };

async function guardar(s) {
  const { keys } = s.toJSON();
  const { error } = await db.from("avisos_suscripciones").upsert({ destino: s.endpoint, p256dh: keys.p256dh, auth: keys.auth }, { onConflict: "owner_id,destino" });
  if (error) throw new Error(error.message);
}
async function activar(clave) {
  if ((await Notification.requestPermission()) !== "granted") return avisar("El navegador no dio permiso para avisarte.");
  const registro = await navigator.serviceWorker.ready, antes = await registro.pushManager.getSubscription();
  if (antes && !igual(antes, clave)) await antes.unsubscribe(); // el servidor cambió su clave
  const s = await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(clave) });
  await guardar(s);
  estado = true;
  avisar("Listo: te aviso aquí cuando una sesión pregunte, termine o falle.");
}
async function desactivar() {
  const s = await suscripcion();
  if (s) {
    const { error } = await db.from("avisos_suscripciones").delete().eq("destino", s.endpoint);
    if (error) throw new Error(error.message);
    await s.unsubscribe();
  }
  estado = false;
}

// Al salir de tu cuenta: este aparato deja de recibir. Aunque falle lo de la base, el navegador lo suelta (y el servidor
// borra la fila cuando el servicio de envío le dice que ya no existe).
export async function soltarAvisos() {
  try {
    const registro = hay() ? await navigator.serviceWorker.getRegistration() : null;
    const s = await registro?.pushManager.getSubscription();
    if (s) {
      await db.from("avisos_suscripciones").delete().eq("destino", s.endpoint);
      await s.unsubscribe();
    }
  } catch { /* salir no se detiene por esto */ }
  estado = null;
}

// Lo que cambia el dibujo (para la firma del gestor).
export const firmaDeAvisos = () => [estado, ocupado, hay() ? Notification.permission : ""];
// El botón (o por qué no se puede), o "" si aquí no corresponde. redibujar: al saber algo nuevo.
export function botonDeAvisos(clave, redibujar) {
  if (!clave || !hay()) return "";
  if (Notification.permission === "denied") return el("p", { className: "gestor-nota", textContent: "Los avisos están bloqueados en el navegador para esta web." });
  if (estado === null) {
    if (!mirando) {
      mirando = true;
      // Lo del navegador solo no basta: se vuelve a anotar en la base (por si falló o se borró); si no queda, no está activo.
      suscripcion().then(async (s) => {
        const sirve = !!s && igual(s, clave) && Notification.permission === "granted";
        if (sirve) await guardar(s);
        estado = sirve;
      }).catch(() => { estado = false; })
        .finally(() => { mirando = false; redibujar(); });
    }
    return "";
  }
  const tocar = async () => {
    ocupado = true; redibujar();
    try { await (estado ? desactivar() : activar(clave)); }
    catch (e) { avisarError(`No pude cambiar los avisos. ${e.message}`); }
    ocupado = false; redibujar();
  };
  const b = el("button", { type: "button", className: "gestor-avisos", disabled: ocupado, onclick: tocar,
    textContent: estado ? "Te aviso en este aparato · Quitar" : "Avisarme en este aparato" });
  b.dataset.k = "avisos";
  return b;
}
