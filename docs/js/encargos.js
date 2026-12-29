// Paso 287: los encargos a Claude Code en el cajón de Martita, en su pestaña lateral (lados.js): el que espera tu «sí», el que
// está en curso y los últimos terminados, con su sesión (área.tema), estado y resultado. Se arman con los mensajes del
// buzón (encargos-datos.js); los trae y avisa martita.js. Aprobar se hace donde siempre: los botones del chat o tu voz.
import { db, el, $ } from "./base.js";
import { pestana } from "./lados.js"; // paso 289
import { sinContestar, GUARDA_PROPUESTA } from "./pendientes-datos.js";
import { dibujarTarjeta, olvidarTarjetas } from "./tarjetas.js"; // paso 290
import { tituloDeEncargo, resumenDeEncargo, sesionDeEncargo, modeloDeEncargo, pasoDeTarjeta, prsDeTarjeta } from "./tarjetas-datos.js";
import { versionDeAbiertos } from "./abiertos.js";
import { encargosDe, programadosDe, tituloDe, cuando, activo, estadoVisto, CLAVES } from "./encargos-datos.js";

const FILAS = 80; // envío + resultado: unos 40 encargos
const VISIBLES = 10;
const filas = new Map(); // aparte de las del chat: son más viejas y le correrían su «Ver mensajes anteriores»
const propuestas = new Map(); // paso 352: las propuestas y sus «no», para las que quedaron sin contestar
const DE_PROPUESTA = ["encargo", "encargo_voz", "encargo_cancelado", "reproponer_hecho"];
const tocados = new Map(); // paso 308: los que acabas de tocar en «Reintentar»; los suelta la respuesta de Martita, o diez minutos
const pidiendo = () => new Set([...tocados].filter(([, desde]) => Date.now() - desde < 10 * 60e3).map(([id]) => id));
let falla = "", firma = "", vence = null;

export function recibirEncargos(nuevas) {
  for (const f of nuevas) {
    if (CLAVES.some((k) => f.datos?.[k])) filas.set(f.id, f);
    if (DE_PROPUESTA.some((k) => f.datos?.[k])) propuestas.set(f.id, f);
    const id = f.autor === "agustin" && f.datos?.reintentar;
    if (id && ["pendiente", "procesando"].includes(f.estado)) tocados.set(id, Date.parse(f.creado));
    else if (id && !(tocados.get(id) > Date.parse(f.creado))) tocados.delete(id); // un toque viejo ya contestado no suelta el nuevo
  }
}
export const encargosPidiendo = () => pidiendo(); // paso 309: el avance del plan
export const encargosVistos = () => encargosDe(filas.values(), null, undefined, pidiendo()); // para las tarjetas del chat
export const programadosVistos = () => programadosDe(filas.values()); // paso 361
export const quitarEncargo = (id) => filas.delete(id);
export const propuestasSinContestar = () => sinContestar([...propuestas.values(), ...filas.values()]); // paso 352
export async function traerEncargos(vigente) {
  const { data, error } = await db.from("martita_mensajes").select("id, texto, datos, creado")
    .or(CLAVES.map((k) => `datos->>${k}.not.is.null`).join(",")).order("creado", { ascending: false }).limit(FILAS);
  if (!vigente()) return; // saliste mientras tanto
  falla = error ? `No pude leer los encargos: ${error.message}` : "";
  if (data) recibirEncargos(data);
  // Y los fallos de la semana con sus reintentos, aunque ya haya muchos más nuevos: se pueden reenviar mientras el servidor los guarda.
  const fallos = await db.from("martita_mensajes").select("id, texto, datos, creado")
    .or("and(datos->>encargo_listo.not.is.null,datos->>ok.eq.false),datos->>encargo_fallo.not.is.null,datos->>reintento_de.not.is.null,datos->>reintento_fallo.not.is.null,datos->>programado.not.is.null,datos->>desprogramado.not.is.null,datos->>partio_solo.not.is.null")
    .gte("creado", new Date(Date.now() - 7 * 24 * 3600e3).toISOString()).order("creado", { ascending: false }).limit(200);
  if (vigente() && fallos.data) recibirEncargos(fallos.data);
  // Paso 352: las propuestas del último día y lo que se les contestó.
  const pedidas = await db.from("martita_mensajes").select("id, autor, texto, datos, creado").or(DE_PROPUESTA.map((k) => `datos->>${k}.not.is.null`).join(","))
    .gte("creado", new Date(Date.now() - GUARDA_PROPUESTA).toISOString()).order("creado", { ascending: false }).limit(60);
  if (vigente() && pedidas.data) recibirEncargos(pedidas.data);
}
export function olvidarEncargos() {
  filas.clear(); propuestas.clear(); tocados.clear(); olvidarTarjetas();
  clearTimeout(vence);
  falla = firma = "";
  const caja = $("chat-encargos");
  if (caja) { pestana("chat-encargos", { hay: false, texto: "Encargos" }); caja.replaceChildren(); }
}

// bloques: cómo dibuja martita.js un texto de Martita (con textContent, nunca como HTML).
// unidos: los PR que ya se unieron (paso 320); unir(n): pide la tarjeta de ese PR.
export function dibujarEncargos(ultimo, bloques, reintentar, unidos = new Set(), unir = null, ver = null) {
  const caja = $("chat-encargos");
  if (!caja) return;
  // Lo que se puede reenviar no se pierde de la lista aunque ya haya muchos más nuevos.
  const lista = encargosDe(filas.values(), ultimo, undefined, pidiendo()).filter((e, i) => i < VISIBLES || (e.reintento === "si" && e.reintentarId === e.id));
  pestana("chat-encargos", { hay: lista.length > 0 || !!falla, n: lista.filter(activo).length, texto: tituloDe(lista),
    tono: falla ? "alerta" : lista[0]?.estado === "espera" ? "aviso" : "acento" });
  // El que espera tu «sí» hablado vale segundos: al vencer se saca solo, sin esperar el repaso de cada minuto.
  clearTimeout(vence);
  if (lista[0]?.voz) vence = setTimeout(() => dibujarEncargos(ultimo, bloques, reintentar, unidos, unir, ver), lista[0].vence - Date.now() + 50);
  // Se rehace solo si algo cambió (si no, solo los «hace 5 min»): así no se pierde lo que abriste, marcaste o leías.
  const ahora = JSON.stringify([falla, lista.map((e) => [e.id, e.estado, e.duda?.dice, e.texto, e.enlace, e.subs, e.cuantas, e.reintento, e.reintentarId, e.renueva, e.programado, (e.prs ?? []).filter((n) => !unidos.has(n))]), versionDeAbiertos()]);
  if (ahora === firma) return caja.querySelectorAll("time").forEach((t) => { t.textContent = cuando(t.dateTime); });
  firma = ahora;
  const arriba = caja.scrollTop;
  const foco = caja.contains(document.activeElement) ? document.activeElement.closest("li")?.dataset.id : null;
  caja.replaceChildren(el("h3", { textContent: tituloDe(lista) }),
    falla ? el("p", { className: "chat-error", role: "alert", textContent: falla }) : "",
    el("ul", {}, ...lista.map((e) => fila(e, bloques, reintentar, unidos, unir, ver))));
  caja.scrollTop = arriba;
  if (foco) caja.querySelector(`li[data-id="${CSS.escape(foco)}"]`)?.querySelector("summary")?.focus({ preventScroll: true });
}
// La misma tarjeta del chat (tarjetas.js), con lo que se pidió y el resultado en un solo lugar.
// Lo que lleva la tarjeta de un encargo (tarjetas.js): la usan esta pestaña y el gestor (gestor.js).
export function datosDeTarjeta(e, unidos = new Set()) {
  return {
    tipo: "encargo", titulo: tituloDeEncargo(e), sesion: e.sesion, ...pasoDeTarjeta(e.plan), modelo: modeloDeEncargo(e), ...estadoVisto(e), estado: e.estado, resumen: e.duda?.dice || e.motivo || resumenDeEncargo(e), ...sesionDeEncargo(e), ...prsDeTarjeta(e.prs, unidos, e.hasta),
    detalles: [e.resultado && { nombre: "Resultado", texto: e.resultado, formato: true }, e.texto && { nombre: "Encargo completo", texto: e.texto }].filter(Boolean),
    nota: e.estado !== "espera" ? sesionDeEncargo(e).nota : e.voz ? "Dile «sí» o «no» en voz alta." : "Contéstale en el chat.",
  };
}
function fila(e, bloques, reintentar, unidos, unir, ver) {
  const li = el("li", {}, dibujarTarjeta(datosDeTarjeta(e, unidos), { clave: `lado:${e.id}`, bloques, reintentar, unir, ver, hora: el("time", { dateTime: e.hasta ?? e.desde, textContent: cuando(e.hasta ?? e.desde) }) }));
  li.dataset.id = e.id;
  return li;
}
