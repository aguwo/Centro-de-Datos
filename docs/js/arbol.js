// Paso 226: arma un árbol con una lista plana (los proyectos de Productividad). Cada elemento va debajo de su
// caja más cercana que también esté en la lista; si ninguna está (se cerró o es de otra área), queda arriba.
// cajasDe(id) da las cajas de un id, de la más cercana a la más general. Se conserva el orden de la lista.
// Se ignora el propio id: con un ciclo en los padres, cajasDe lo incluye y el elemento desaparecería.
// Devuelve las raíces y hijosDe(id), los de un nivel abajo.
export function anidar(lista, cajasDe) {
  const ids = new Set(lista.map((p) => p.id));
  const arriba = new Map(lista.map((p) => [p.id, cajasDe(p.id).find((c) => c !== p.id && ids.has(c))]));
  // Si aún así dos se apuntan entre sí (a→b→a), ninguno sería raíz: el primero de la lista queda arriba.
  const raices = lista.filter((p) => !arriba.get(p.id));
  const alcanza = new Set(), visitar = (id) => { alcanza.add(id); lista.filter((h) => arriba.get(h.id) === id && !alcanza.has(h.id)).forEach((h) => visitar(h.id)); };
  raices.forEach((p) => visitar(p.id));
  for (const p of lista) if (!alcanza.has(p.id)) { arriba.delete(p.id); raices.push(p); visitar(p.id); }
  return { raices, hijosDe: (id) => lista.filter((h) => h.id !== id && arriba.get(h.id) === id) };
}
