// Paso 289: las pestañas laterales del cajón de Martita (Plan, Encargos y Avisos), plegables. Van en un riel a la izquierda de
// la conversación: al tocar una se abre su panel al lado (en pantallas angostas, encima de la conversación) y al tocarla
// de nuevo se pliega. Una a la vez. Quien dibuja cada panel dice con pestana() cuánto hay y si se muestra.
import { el, $ } from "./base.js";

let avisado = null; // el último que se contó con el evento «lado»
let abierto = null; // el id del panel abierto; parte plegado y se recuerda mientras no recargues
const tapa = matchMedia("(max-width: 900px)"); // aquí el panel abierto va encima de la conversación (estilos.css)
const boton = (id) => $("chat-lados")?.querySelector(`[aria-controls="${id}"]`);

export function iniciarLados() {
  for (const b of $("chat-lados").querySelectorAll("button")) {
    const id = b.getAttribute("aria-controls");
    b.onclick = () => { abierto = abierto === id ? null : id; marcar(); };
  }
  tapa.addEventListener("change", marcar);
  marcar();
}
function marcar() {
  const riel = $("chat-lados"), botones = [...riel.querySelectorAll("button")];
  if (abierto && boton(abierto)?.hidden) abierto = null; // se vació mientras lo mirabas
  for (const b of botones) {
    const id = b.getAttribute("aria-controls"), si = id === abierto;
    b.setAttribute("aria-expanded", String(si));
    $(id).hidden = !si;
  }
  riel.hidden = botones.every((b) => b.hidden);
  $("martita").classList.toggle("con-lado", !!abierto && abierto !== "chat-plan");
  $("martita").classList.toggle("con-plan", abierto === "chat-plan"); // paso 298: el plan ocupa toda la pantalla
  document.querySelector("#martita .chat-cuerpo").inert = !!abierto && abierto !== "chat-plan" && tapa.matches; // tapada (con el plan, el gestor muestra un panel a la vez): que no reciba foco ni teclas
  if (abierto !== avisado) { avisado = abierto; document.dispatchEvent(new CustomEvent("lado", { detail: abierto })); } // paso 302
}
export const ladoAbierto = () => abierto;
export function abrirLado(id) { if (abierto !== id && !boton(id)?.hidden) { abierto = id; marcar(); } }
export function cerrarLado() { if (abierto) { abierto = null; marcar(); } }
// hay: ¿se muestra la pestaña?; n: el número (0 = sin número); tono: su color; texto: lo que dice un lector de pantalla.
export function pestana(id, { hay, n = 0, tono = "acento", texto }) {
  const b = boton(id);
  if (!b) return;
  b.hidden = !hay;
  b.ariaLabel = b.title = texto;
  b.style.setProperty("--c", `var(--${tono})`);
  b.querySelector(".lado-n")?.remove();
  if (n) b.append(el("span", { className: "lado-n", textContent: n > 99 ? "99+" : n }));
  marcar();
}
