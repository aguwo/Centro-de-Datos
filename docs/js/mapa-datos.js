// Paso 294: qué entra al Mapa. Sin DOM: se prueba en tests/mapa-datos.test.mjs.
// El Mapa dibuja lo de tus listas (datos.nodos). Las conexiones y las carpetas cargadas incluyen además lo que en un
// proyecto compartido le toca a otra persona, y cytoscape se cae entero si una flecha llega a algo que no dibujó.
//   conexiones  solo las que tienen sus dos puntas en el mapa
//   padres      id -> su caja; si esa caja no se dibuja, la primera de más arriba que sí (o ninguna)
export function paraElMapa({ nodos, conexiones, padre }) {
  const estan = new Set(nodos.map((n) => n.id));
  const padres = new Map();
  for (const { id } of nodos) {
    const vistos = new Set([id]);
    let p = padre.get(id);
    while (p && !estan.has(p) && !vistos.has(p)) { vistos.add(p); p = padre.get(p); }
    if (p && estan.has(p)) padres.set(id, p);
  }
  return { padres, conexiones: conexiones.filter((c) => estan.has(c.origen_id) && estan.has(c.destino_id)) };
}
