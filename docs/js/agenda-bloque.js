// La agenda dentro de un bloque programado («Tu día»): qué le toca hoy y el arrastre, que lo pone la web (el código
// del bloque no ve eventos ni ids). Dibujo: .dia[data-d][data-desde][data-alto] y sus [data-agenda="REF"][data-ini][data-fin].
import { datos, colorDe, colorDeSuCaja, sinLoQueYaSeVe } from "./base.js";
import { hoyTexto, esDia } from "./fechas.js";
import { delDia, moverEnAgenda } from "./agenda.js";

const color = (n) => colorDeSuCaja(n.id) ?? colorDe(n.tipos.clave);

/** centro.agenda(): lo de hoy con su hora, como en la agenda de la web. */
export const agendaParaBloque = (refDe) => ({ hoy: hoyTexto(), cosas: delDia(hoyTexto()).map(({ n, ini, fin, tarea }) => ({
  ref: refDe(n.id), repite: !!n.props?.repite, titulo: sinLoQueYaSeVe(n.titulo, esDia), ini, fin, tarea, unico: n.tipos.clave === "evento" && !n.props?.repite, color: color(n) })) });

/** El arrastre sobre la sombra de un bloque tuyo. agenda(): { soltar(id, dia, hora), mover(ref, dia, aDia, hora) } o nada. */
export function arrastreDeAgenda(sombra, agenda) {
  const columna = (e) => e.composedPath().find((x) => x.classList?.contains("dia") && x.dataset.d);
  const marcar = (col, si) => col?.classList.toggle("soltar", si);
  sombra.addEventListener("dragover", (e) => { const col = columna(e); if (col && agenda()) { e.preventDefault(); marcar(col, true); } }, true);
  sombra.addEventListener("dragleave", (e) => marcar(columna(e), false), true);
  sombra.addEventListener("drop", (e) => {
    const col = columna(e), a = agenda();
    if (!col || !a) return;
    e.preventDefault(); marcar(col, false);
    const r = col.getBoundingClientRect(), desde = Number(col.dataset.desde); // con el alto que se ve: así vale con cualquier zoom
    const hora = Math.min(Math.floor((desde + ((e.clientY - r.top) / r.height) * (24 - desde)) * 2) / 2, 23); // a la media hora
    a.soltar(e.dataTransfer.getData("text/plain"), col.dataset.d, hora);
  }, true);
  // Cada bloque se prepara apenas aparece (así el primer arrastre con el dedo ya frena el desplazamiento de la página).
  const listos = new WeakSet();
  const preparar = () => {
    for (const b of sombra.querySelectorAll("[data-agenda]")) {
      if (listos.has(b) || !agenda()) continue;
      listos.add(b);
      const col = () => b.closest(".dia"), n = (v) => Number(v);
      const x = { get ini() { return n(b.dataset.ini); }, get fin() { return n(b.dataset.fin); }, get d() { return col().dataset.d; },
        get titulo() { return b.querySelector("b")?.textContent ?? ""; }, get color() { return b.style.getPropertyValue("--c"); } };
      moverEnAgenda(b, x, { get cont() { return b.closest(".agenda") ?? col(); }, buscarEn: sombra, get desde() { return n(col().dataset.desde); }, hasta: 24,
        get alto() { return n(col().dataset.alto); }, alMover: (aDia, h) => agenda()?.mover(b.dataset.agenda, x.d, aDia, h) });
    }
  };
  new MutationObserver(preparar).observe(sombra, { childList: true, subtree: true });
  preparar();
}
