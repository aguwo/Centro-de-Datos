// Las fotos de la galería que Martita muestra en el chat (datos.fotos). Las entrega ella misma desde el servidor, por
// Tailscale y con tu sesión: la clave de la galería nunca llega al navegador.
import { VOZ_URL } from "../config.js";
import { db, el } from "./base.js";

const BASE = VOZ_URL.replace(/^ws/, "http");
const ES_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const vistas = new Map(); // ruta → promesa de la dirección local (el chat se redibuja y no vuelve a pedirlas)
db.auth.onAuthStateChange?.((que) => { // al salir de la cuenta no queda ninguna a mano
  if (que !== "SIGNED_OUT") return;
  for (const p of vistas.values()) p.then((u) => URL.revokeObjectURL(u), () => {});
  vistas.clear();
});

async function traer(ruta) {
  const token = (await db.auth.getSession()).data.session?.access_token;
  const r = await fetch(`${BASE}${ruta}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return URL.createObjectURL(await r.blob());
}

export function direccionDe(ruta) {
  if (!vistas.has(ruta)) vistas.set(ruta, traer(ruta).catch((e) => { vistas.delete(ruta); throw e; }));
  return vistas.get(ruta);
}

function abrir(id) {
  const img = el("img", { alt: "Foto de la galería" });
  const d = el("dialog", { className: "foto-grande", ariaLabel: "Foto" }, img);
  d.onclick = () => d.close();
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
  direccionDe(`/foto/${id}?grande=1`).then((u) => { img.src = u; }, () => d.close());
}

export function fotosDelChat(ids) {
  const van = (Array.isArray(ids) ? ids : []).filter((x) => ES_ID.test(x)).slice(0, 8);
  if (!van.length) return "";
  const caja = el("div", { className: "chat-fotos" });
  const aviso = el("p", { className: "chat-fotos-aviso", hidden: true, textContent: "No pude traer las fotos (se ven en equipos con Tailscale). Recarga para probar de nuevo." });
  for (const id of van) {
    const img = el("img", { alt: "Foto de la galería" });
    const b = el("button", { type: "button", ariaLabel: "Ver la foto grande", onclick: () => abrir(id) }, img);
    direccionDe(`/foto/${id}`).then((u) => { img.src = u; }, () => { b.remove(); aviso.hidden = false; });
    caja.append(b);
  }
  return el("div", {}, caja, aviso);
}
