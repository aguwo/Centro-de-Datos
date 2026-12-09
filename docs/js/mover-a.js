// Mover cosas a otra carpeta (paso 105, en Archivos). Aquí desde el paso 264: «Mover a…» está en el menú de toda cosa.
import { el, datos, cajasDe, sinTildes, avisar, flotante } from "./base.js";
import { mover, porQueNoVa } from "./acciones.js";
import { insignia } from "./dibujos.js";
import { iconoDe } from "./formas.js";
import { tipoDe, colorDeCarpeta } from "./piezas.js";

// Mover varias cosas a una carpeta (null = afuera de todo). Lo que no puede ir ahí se salta y se dice por qué.
// Sale «Deshacer», que devuelve cada una a donde estaba.
export function moverCosas(ids, destino_id) {
  const nodos = ids.map((id) => datos.nodo.get(id)).filter((n) => n && (datos.padre.get(n.id) ?? null) !== destino_id);
  const van = nodos.filter((n) => !porQueNoVa(n, destino_id)), no = nodos.map((n) => porQueNoVa(n, destino_id)).filter(Boolean);
  if (!van.length) return no.length && avisar(no[0]);
  const antes = new Map(van.map((n) => [n, datos.padre.get(n.id) ?? null]));
  for (const n of van) mover(n, destino_id);
  const donde = destino_id ? `«${datos.nodo.get(destino_id).titulo}»` : "Todo";
  avisar((van.length > 1 ? `${van.length} cosas movidas a ${donde}` : `«${van[0].titulo}» movido a ${donde}`) + (no.length ? ` · ${no.length} no: ${no[0]}` : ""),
    { texto: "Deshacer", hacer: () => antes.forEach((p, n) => mover(n, p)) });
}
// «Mover a…»: una ventana con todas las carpetas (con su camino) y un buscador. Sirve también en el celular.
export function moverAEleccion(ids) {
  const camino = (n) => [...cajasDe(n.id).reverse().map((id) => datos.nodo.get(id).titulo), n.titulo].join(" › ");
  const carpetas = datos.nodos.filter((n) => tipoDe(n)?.contiene).map((n) => ({ n, camino: camino(n) })).sort((a, b) => a.camino.localeCompare(b.camino, "es"));
  const buscar = el("input", { type: "search", placeholder: "Buscar carpeta…", ariaLabel: "Buscar carpeta" }), lista = el("ul", { className: "candidatos" });
  const opcion = (id, titulo, dibujo) => el("li", {}, el("button", { onclick: () => { d.close(); moverCosas(ids, id); } }, dibujo, el("span", { textContent: titulo })));
  const llenar = () => {
    const t = sinTildes(buscar.value.trim());
    lista.replaceChildren(t ? "" : opcion(null, "Todo (afuera de todo)", insignia("carpeta", "var(--acento)", "chica")),
      ...carpetas.filter((c) => sinTildes(c.camino).includes(t)).slice(0, 60).map((c) => opcion(c.n.id, c.camino, insignia(iconoDe(c.n), colorDeCarpeta(c.n), "chica"))));
  };
  buscar.oninput = llenar;
  llenar();
  const d = flotante(ids.length > 1 ? `Mover ${ids.length} cosas a…` : `Mover «${datos.nodo.get(ids[0])?.titulo}» a…`, el("div", { className: "mover-a" }, buscar, lista));
  buscar.focus();
}
