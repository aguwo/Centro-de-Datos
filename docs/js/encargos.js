// Paso 287: los encargos a Claude Code en el cajón de Martita, en su pestaña lateral (lados.js): el que espera tu «sí», el que
// está en curso y los últimos terminados, con su sesión (área.tema), estado y resultado. Se arman con los mensajes del
// buzón (encargos-datos.js); los trae y avisa martita.js. Aprobar se hace donde siempre: los botones del chat o tu voz.
import { db, el, $ } from "./base.js";
import { pestana } from "./lados.js"; // paso 289
import { encargosDe, tituloDe, cuando, activo, ESTADOS, CLAVES } from "./encargos-datos.js";

const FILAS = 40; // envío + resultado: unos 20 encargos
const VISIBLES = 10;
const filas = new Map(); // aparte de las del chat: son más viejas y le correrían su «Ver mensajes anteriores»
const abiertos = new Set(); // los resultados que dejaste abiertos
let falla = "", firma = "", vence = null;

export function recibirEncargos(nuevas) {
  for (const f of nuevas) if (CLAVES.some((k) => f.datos?.[k])) filas.set(f.id, f);
}
export const quitarEncargo = (id) => filas.delete(id);
export async function traerEncargos(vigente) {
  const { data, error } = await db.from("martita_mensajes").select("id, texto, datos, creado")
    .or(CLAVES.map((k) => `datos->>${k}.not.is.null`).join(",")).order("creado", { ascending: false }).limit(FILAS);
  if (!vigente()) return; // saliste mientras tanto
  falla = error ? `No pude leer los encargos: ${error.message}` : "";
  if (data) recibirEncargos(data);
}
export function olvidarEncargos() {
  filas.clear(); abiertos.clear();
  clearTimeout(vence);
  falla = firma = "";
  const caja = $("chat-encargos");
  if (caja) { pestana("chat-encargos", { hay: false, texto: "Encargos" }); caja.replaceChildren(); }
}

// bloques: cómo dibuja martita.js un texto de Martita (con textContent, nunca como HTML).
export function dibujarEncargos(ultimo, bloques) {
  const caja = $("chat-encargos");
  if (!caja) return;
  const lista = encargosDe(filas.values(), ultimo).slice(0, VISIBLES);
  pestana("chat-encargos", { hay: lista.length > 0 || !!falla, n: lista.filter(activo).length, texto: tituloDe(lista),
    tono: falla ? "alerta" : lista[0]?.estado === "espera" ? "aviso" : "acento" });
  // El que espera tu «sí» hablado vale segundos: al vencer se saca solo, sin esperar el repaso de cada minuto.
  clearTimeout(vence);
  if (lista[0]?.voz) vence = setTimeout(() => dibujarEncargos(ultimo, bloques), lista[0].vence - Date.now() + 50);
  // Se rehace solo si algo cambió (si no, solo los «hace 5 min»): así no se pierde lo que abriste, marcaste o leías.
  const ahora = JSON.stringify([falla, lista.map((e) => [e.id, e.estado, e.texto])]);
  if (ahora === firma) return caja.querySelectorAll("time").forEach((t) => { t.textContent = cuando(t.dateTime); });
  firma = ahora;
  const arriba = caja.querySelector("ul")?.scrollTop ?? 0;
  const foco = caja.contains(document.activeElement) ? document.activeElement.closest("li")?.dataset.id : null;
  caja.replaceChildren(el("h3", { textContent: tituloDe(lista) }),
    falla ? el("p", { className: "chat-error", role: "alert", textContent: falla }) : "",
    el("ul", {}, ...lista.map((e) => fila(e, bloques))));
  caja.querySelector("ul").scrollTop = arriba;
  if (foco) caja.querySelector(`li[data-id="${CSS.escape(foco)}"]`)?.querySelector("summary")?.focus({ preventScroll: true });
}
function fila(e, bloques) {
  const { nombre, tono } = ESTADOS[e.estado];
  const li = el("li", {}, el("div", { className: "encargo-cabeza" },
    el("b", { textContent: e.sesion || "Sin sesión" }), el("span", { className: "encargo-estado", textContent: nombre }),
    el("time", { dateTime: e.hasta ?? e.desde, textContent: cuando(e.hasta ?? e.desde) })),
  el("p", { textContent: e.texto || "Encargo anterior: no quedó guardado qué se pidió." }));
  if (e.voz) li.append(el("small", { textContent: "Dile «sí» por la voz en vivo, donde te lo leyó." }));
  if (e.resultado) {
    const d = el("details", { open: abiertos.has(e.id) }, el("summary", { textContent: "Resultado" }), el("div", { className: "encargo-resultado" }, ...bloques(e.resultado)));
    d.ontoggle = () => { d.open ? abiertos.add(e.id) : abiertos.delete(e.id); };
    li.append(d);
  }
  li.dataset.id = e.id;
  li.classList.toggle("activo", activo(e));
  li.style.setProperty("--c", `var(--${tono})`);
  return li;
}
