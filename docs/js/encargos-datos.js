// Paso 287: los encargos de Martita a Claude Code, sacados de los mensajes del buzón (martita_mensajes.datos), sin tabla
// aparte. Lo que deja su cerebro (encargos.mjs y vivo.mjs):
//   encargo {id, titulo, resumen, encargo, sesion} → propuesto en el chat: espera tu «sí»
//   encargo_voz {id, titulo, resumen, texto, sesion, vence} → resumido en voz alta: espera tu «sí» hablado, en esa conversación
//   encargado: id, encargo_info          → lo aprobaste y se mandó
//   encargo_listo: id, ok, encargo_info  → terminó; el texto del mensaje es el resultado
// El id es el mismo desde la propuesta hasta el resultado (los de antes del paso 290 no lo traen al proponer). Pueden
// correr hasta cinco a la vez. Función pura, con pruebas (tests/encargos.test.mjs).
import { botonesDe } from "./aprobar.js";

export const CLAVES = ["encargado", "encargo_listo"]; // las filas que se piden a la base
const SIN_NOTICIAS = 80 * 60e3; // el servidor lo corta a la hora y Martita se rinde a los 75 min: pasado esto, nadie va a avisar
export const ESTADOS = {
  espera: { nombre: "Espera tu «sí»", tono: "aviso" },
  curso: { nombre: "En curso", tono: "acento" },
  listo: { nombre: "Terminado", tono: "bien" },
  fallo: { nombre: "No pudo", tono: "alerta" },
  perdido: { nombre: "Sin noticias", tono: "alerta" },
};
export const activo = (e) => e.estado === "espera" || e.estado === "curso";

// «Claude Code terminó.\n\n[Sesión «x»; …]\nresultado»: el estado y la sesión ya se ven aparte.
export const limpio = (t) => String(t ?? "").replace(/^Claude Code (terminó|no pudo)\.\s*/, "").replace(/^\[Sesión «[^»]*»[^\]]*\]\s*/, "").trim();

// filas: envíos y resultados; ultimo: el mensaje que espera tu respuesta (ultimoDeLaCharla, tarjetas-datos.js).
export function encargosDe(filas, ultimo, ahora = Date.now()) {
  const por = new Map();
  for (const f of filas) {
    const d = f.datos ?? {}, id = d.encargado ?? d.encargo_listo;
    if (!id) continue;
    const e = por.get(id) ?? { id, texto: "", sesion: "" };
    e.texto ||= d.encargo_info?.texto ?? "";
    e.sesion ||= d.encargo_info?.sesion ?? "";
    e.titulo ||= d.encargo_info?.titulo;
    e.resumen ||= d.encargo_info?.resumen;
    if (d.encargado) e.desde = f.creado;
    else Object.assign(e, { hasta: f.creado, estado: d.ok ?? /^Claude Code terminó/.test(f.texto) ? "listo" : "fallo", resultado: limpio(f.texto) });
    por.set(id, e);
  }
  for (const e of por.values()) e.estado ??= ahora - Date.parse(e.desde) > SIN_NOTICIAS ? "perdido" : "curso";
  const lista = [...por.values()].sort((a, b) => activo(b) - activo(a) || (b.hasta ?? b.desde).localeCompare(a.hasta ?? a.desde));
  const p = pendiente(ultimo, ahora);
  return p ? [p, ...lista] : lista;
}
function pendiente(f, ahora) {
  const { encargo, encargo_voz: voz } = f?.datos ?? {};
  if (encargo && !f.datos.comando && botonesDe(f, ahora)) return { id: f.id, estado: "espera", texto: encargo.encargo ?? "", sesion: encargo.sesion ?? "", titulo: encargo.titulo, resumen: encargo.resumen, desde: f.creado };
  if (voz && f.autor === "martita" && ahora < voz.vence) return { id: f.id, estado: "espera", texto: voz.texto ?? "", sesion: voz.sesion ?? "", titulo: voz.titulo, resumen: voz.resumen, desde: f.creado, voz: true, vence: voz.vence };
  return null;
}

// «hace 12 min», o la hora y el día.
export function cuando(iso, ahora = Date.now()) {
  const min = Math.floor((ahora - Date.parse(iso)) / 60e3);
  if (min < 1) return "recién";
  if (min < 60) return `hace ${min} min`;
  const d = new Date(iso), hora = d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
  return d.toDateString() === new Date(ahora).toDateString() ? hora : `${d.toLocaleDateString("es-CL", { day: "numeric", month: "short" })}, ${hora}`;
}
export function tituloDe(lista) {
  const espera = lista.some((e) => e.estado === "espera"), curso = lista.filter((e) => e.estado === "curso").length;
  return ["Encargos", espera && "1 espera tu «sí»", curso && `${curso} en curso`].filter(Boolean).join(" · ");
}
