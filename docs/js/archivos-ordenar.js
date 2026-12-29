// Paso 365: las ventanas para ordenar los archivos de una carpeta: la papelera y «Mover a…». El bloque las abre y les
// pasa cómo hablar con el servidor.
import { el, datos, cajasDe, sinTildes, avisarError, flotante } from "./base.js";
import { insignia } from "./dibujos.js";
import { iconoDe } from "./formas.js";
import { cargando } from "./carga.js";
import { esCarpeta, colorDeCarpeta } from "./piezas.js";
import { tamanoDicho, fechaCorta } from "./archivos-carpeta-datos.js";

// La papelera es de toda la cuenta: primero lo de esta carpeta. A la que ya no está, se recupera aquí.
export async function verPapelera(nodo, { pedir, cuadro, recuperado }) {
  const lista = el("ul", { className: "papelera-archivos" }), estado = el("div", { role: "status" }, cargando());
  flotante("Papelera de archivos", estado, lista);
  const titulo = (id) => datos.nodo.get(id)?.titulo;
  const fila = (a) => {
    const destino = titulo(a.nodo) ? a.nodo : nodo;
    const boton = el("button", { type: "button", textContent: destino === a.nodo ? "Recuperar" : "Recuperar aquí", onclick: async () => {
      boton.disabled = true;
      try {
        await pedir(`/v1/papelera/${a.id}/recuperar`, { metodo: "POST", cuerpo: { nodo: destino } });
        li.remove();
        if (!lista.firstChild) estado.textContent = "La papelera está vacía.";
        await recuperado(destino);
      } catch (e) { boton.disabled = false; avisarError(`No se pudo recuperar: ${e.message}.`); }
    } });
    const li = el("li", {}, cuadro(a), el("span", {}, el("b", { textContent: a.nombre }),
      el("small", { textContent: `${titulo(a.nodo) ?? "Su carpeta ya no está"} · ${tamanoDicho(a.tamano)} · se borra el ${fechaCorta(a.se_vacia)}` })), boton);
    return li;
  };
  try {
    const { archivos } = await pedir("/v1/papelera");
    archivos.sort((a, b) => (b.nodo === nodo) - (a.nodo === nodo) || b.borrado.localeCompare(a.borrado));
    lista.replaceChildren(...archivos.map(fila));
    estado.textContent = archivos.length ? "Se borran solos a los 30 días." : "La papelera está vacía.";
  } catch (e) { estado.textContent = `No se pudo abrir la papelera: ${e.message}.`; }
}

// Las carpetas tuyas, con su camino. elegir(id) hace el cambio.
export function elegirCarpeta(a, elegir) {
  const camino = (n) => [...cajasDe(n.id).reverse().map((id) => datos.nodo.get(id).titulo), n.titulo].join(" › ");
  const carpetas = datos.nodos.filter((n) => n.id !== a.nodo && esCarpeta(n) && (!n.owner_id || n.owner_id === datos.yo))
    .map((n) => ({ n, camino: camino(n) })).sort((x, y) => x.camino.localeCompare(y.camino, "es"));
  const buscar = el("input", { type: "search", placeholder: "Buscar carpeta…", ariaLabel: "Buscar carpeta" }), lista = el("ul", { className: "candidatos" });
  const llenar = () => {
    const t = sinTildes(buscar.value.trim());
    lista.replaceChildren(...carpetas.filter((c) => sinTildes(c.camino).includes(t)).slice(0, 60).map((c) =>
      el("li", {}, el("button", { type: "button", onclick: () => { d.close(); elegir(c.n.id); } }, insignia(iconoDe(c.n), colorDeCarpeta(c.n), "chica"), el("span", { textContent: c.camino })))));
  };
  buscar.oninput = llenar;
  llenar();
  const d = flotante(`Mover «${a.nombre}» a…`, el("div", { className: "mover-a" }, buscar, lista));
  buscar.focus();
}
