// Paso 223: la vista elegida de un apartado (ej. Servidor → Flujo) se recuerda por su NOMBRE, no como una copia de sus
// columnas. Antes se guardaba la copia, y una ventana nueva en esa vista (apartados.js) no le llegaba a quien la había
// elegido. Lo guardado antes del paso 223 no trae nombre: se reconoce por sus ventanas, solo si UNA sola vista las tiene
// todas (si calzan varias, puede ser algo armado a mano de antes del paso 117: vale tal cual).
// Sin DOM: se prueba en tests/vistas.test.mjs.
const lista = (x) => (Array.isArray(x) ? x : []);
const ids = (columnas) => lista(columnas).flatMap((c) => lista(c?.widgets).flatMap((w) => [w?.pieza ?? w].flat()));

// Lo que se guarda al elegir una vista: sus columnas (así una web vieja lo sigue entendiendo) con el nombre en la primera.
export const guardarVista = (vista) => lista(vista.columnas).map((c, i) => (i ? c : { ...c, vista: vista.nombre }));

// La vista de hoy que corresponde a lo guardado, o null si lo guardado no es ninguna (entonces vale tal cual).
export function vistaGuardada(vistas, guardado) {
  const nombre = lista(guardado)[0]?.vista;
  if (nombre) return lista(vistas).find((v) => v.nombre === nombre) ?? null;
  const suyos = ids(guardado);
  if (!suyos.length) return null;
  const calzan = lista(vistas).filter((v) => { const de = new Set(ids(v.columnas)); return suyos.every((id) => de.has(id)); });
  return calzan.length === 1 ? calzan[0] : null;
}
