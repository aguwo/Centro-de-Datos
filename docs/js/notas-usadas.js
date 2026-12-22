// Paso 292: lo que Martita consultó, bajo su respuesta (hablada o escrita). Hasta tres notas en píldoras, con el ícono y el
// color de su categoría; «+N» las cambia por la lista completa, agrupada en lo que guardó, leyó o encontró al buscar.
// Una nota es un enlace: tocarla abre su ficha y Ctrl + clic la abre aparte. Un archivo del servidor copia su ruta.
import { el, avisar, datos } from "./base.js";
import { icono } from "./dibujos.js";
import { agrupar, repartir } from "./archivos-usados.js";

const abiertas = new Set(); // las respuestas con la lista abierta: siguen así al redibujar

export function notasUsadas(usados, clave, copiar) {
  const x = el("div", { className: "chat-usados", role: "group", ariaLabel: "Lo que consultó" });
  const { aLaVista, plegados } = repartir(usados);
  const dibujar = () => {
    const todo = plegados.length > 0 && abiertas.has(clave);
    x.classList.toggle("abierta", todo);
    x.replaceChildren(...(todo ? agrupar(usados).flatMap(([nombre, notas]) => [el("p", { textContent: nombre }), lista(notas, copiar, nombre)]) : [lista(aLaVista, copiar)]));
    if (!plegados.length) return;
    const texto = todo ? "Ver menos" : `+${plegados.length}`;
    x.append(el("button", { type: "button", className: "mas", ariaExpanded: String(todo), textContent: texto, title: todo ? "" : "Ver todo lo que consultó",
      ariaLabel: todo ? texto : `Ver todo lo que consultó: ${plegados.length} más`,
      onclick: () => {
        todo ? abiertas.delete(clave) : abiertas.add(clave);
        dibujar();
        x.lastElementChild.focus({ preventScroll: true });
        x.scrollIntoView({ block: "nearest" });
      } }));
  };
  dibujar();
  return x;
}
// role: con display: contents, Safari deja de leerla como lista
const lista = (notas, copiar, nombre = "Notas") => el("ul", { role: "list", ariaLabel: nombre }, ...notas.map((a) => el("li", {}, nota(a, copiar))));

function nota(a, copiar) {
  const n = datos.nodo.get(a.id), tipo = datos.tipo.get(n?.tipos?.clave ?? a.tipo);
  const dentro = [icono(a.ruta ? "base" : n?.props?.icono ?? tipo?.apariencia?.icono ?? "libro"), el("span", { textContent: a.nombre })];
  const x = a.ruta ? el("button", { type: "button", title: a.detalle, ariaLabel: a.detalle + " (copiar la ruta)", onclick: () => copiar(a.ruta) }, ...dentro)
    : el("a", { href: "#cosa:" + encodeURIComponent(a.id), title: a.detalle, ariaLabel: a.detalle, onclick: (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      if (!datos.nodo.has(a.id)) return avisar("No la encuentro: puede estar archivada o borrada");
      import("./panel.js").then((m) => m.mostrarPanel(a.id));
    } }, ...dentro);
  const color = n?.props?.color ?? tipo?.color;
  if (color) x.style.setProperty("--c", color);
  return x;
}
