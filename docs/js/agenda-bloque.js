// La agenda dentro de un bloque programado («Tu día»): qué le toca hoy y el arrastre, que lo pone la web (el código
// del bloque no ve eventos ni ids). Dibujo: .dia[data-d][data-desde][data-alto] y sus [data-agenda="REF"][data-ini][data-fin].
import { datos, colorDe, colorDeSuCaja, sinLoQueYaSeVe } from "./base.js";
import { hoyTexto, esDia } from "./fechas.js";
import { delDia, moverEnAgenda } from "./agenda.js";

const color = (n) => colorDeSuCaja(n.id) ?? colorDe(n.tipos.clave);

/** centro.agenda(): lo de hoy con su hora, como en la agenda de la web. */
export const agendaParaBloque = (refDe) => ({ hoy: hoyTexto(), cosas: delDia(hoyTexto()).map(({ n, ini, fin, tarea }) => ({
  ref: refDe(n.id), titulo: sinLoQueYaSeVe(n.titulo, esDia), ini, fin, tarea, unico: n.tipos.clave === "evento" && !n.props?.repite, color: color(n) })) });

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
    const r = col.getBoundingClientRect(), { desde, alto } = col.dataset;
    const hora = Math.min(Math.floor((Number(desde) + (e.clientY - r.top) / Number(alto)) * 2) / 2, 23); // a la media hora
    a.soltar(e.dataTransfer.getData("text/plain"), col.dataset.d, hora);
  }, true);
  // Cada bloque se vuelve arrastrable al primer toque (el dibujo se rehace, así que no se puede preparar antes).
  const listos = new WeakSet();
  sombra.addEventListener("pointerdown", (e) => {
    const b = e.composedPath().find((x) => x.dataset?.agenda), col = columna(e);
    if (!b || !col || !agenda() || listos.has(b)) return;
    listos.add(b);
    const desde = Number(col.dataset.desde), alto = Number(col.dataset.alto), d = col.dataset.d;
    // Los datos se leen al apretar: el mismo botón puede pasar a otra hora con el siguiente dibujo.
    const x = { get ini() { return Number(b.dataset.ini); }, get fin() { return Number(b.dataset.fin); }, d, get titulo() { return b.querySelector("b")?.textContent ?? ""; }, get color() { return b.style.getPropertyValue("--c"); } };
    moverEnAgenda(b, x, { cont: b.closest(".agenda") ?? col, buscarEn: sombra, desde, hasta: 24, alto, alMover: (aDia, h) => agenda()?.mover(b.dataset.agenda, d, aDia, h) });
  }, true);
}
