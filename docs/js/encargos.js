// Paso 287: los encargos a Claude Code en el cajón de Martita, plegables bajo los avisos: el que espera tu «sí», el que
// está en curso y los últimos terminados, con su sesión (área.tema), estado y resultado. Se arman con los mensajes del
// buzón (encargos-datos.js); los trae y avisa martita.js. Aprobar se hace donde siempre: los botones del chat o tu voz.
import { db, el, $ } from "./base.js";
import { encargosDe, tituloDe, cuando, activo, ESTADOS, CLAVES } from "./encargos-datos.js";

const FILAS = 40; // envío + resultado: unos 20 encargos
const VISIBLES = 10;
const filas = new Map(); // aparte de las del chat: son más viejas y le correrían su «Ver mensajes anteriores»
const abiertos = new Set(); // los resultados que dejaste abiertos
let falla = "", firma = "";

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
  falla = firma = "";
  const caja = $("chat-encargos");
  if (caja) { caja.hidden = true; caja.replaceChildren(); }
}

// bloques: cómo dibuja martita.js un texto de Martita (con textContent, nunca como HTML).
export function dibujarEncargos(ultimo, bloques) {
  const caja = $("chat-encargos");
  if (!caja) return;
  const lista = encargosDe(filas.values(), ultimo).slice(0, VISIBLES);
  caja.hidden = !lista.length && !falla;
  // Se rehace solo si algo cambió: así no se cierra lo que abriste ni se pierde dónde ibas leyendo.
  const ahora = JSON.stringify([falla, lista.map((e) => [e.id, e.estado, e.texto, cuando(e.hasta ?? e.desde)])]);
  if (ahora === firma) return;
  firma = ahora;
  const antes = caja.querySelector("details"), arriba = caja.querySelector("ul")?.scrollTop ?? 0;
  const foco = caja.contains(document.activeElement) ? document.activeElement.closest("li")?.dataset.id ?? "titulo" : null;
  const x = el("details", { open: antes?.open ?? false }, el("summary", { textContent: tituloDe(lista) }),
    falla ? el("p", { className: "chat-error", role: "alert", textContent: falla }) : "",
    el("ul", {}, ...lista.map((e) => fila(e, bloques))));
  caja.replaceChildren(x);
  x.querySelector("ul").scrollTop = arriba;
  if (foco) (foco === "titulo" ? x : x.querySelector(`li[data-id="${CSS.escape(foco)}"]`))?.querySelector("summary")?.focus({ preventScroll: true });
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
