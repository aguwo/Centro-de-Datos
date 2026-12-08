// Paso 254: cómo se ordenan las tareas y los proyectos de Productividad. Sin pantalla ni base: tests/orden.test.mjs.
//   fecha    lo que vence antes, arriba (lo de siempre); sin fecha, al final y por nombre
//   nombre   alfabético
//   mio      como tú los dejaste arrastrando (lista de ids); lo que no está en la lista va al final, por fecha
export const ORDENES = { fecha: "Por fecha", nombre: "Alfabético", mio: "A mi manera" };

// x → { id, nombre, fecha }: así sirve igual para una tarea y para la fila de un proyecto.
export function comparador(modo, lista, de) {
  const porNombre = (a, b) => a.nombre.localeCompare(b.nombre, "es", { numeric: true });
  const porFecha = (a, b) => (a.fecha ?? "9").localeCompare(b.fecha ?? "9") || porNombre(a, b);
  const puesto = new Map(lista.map((id, i) => [id, i]));
  const lugar = (x) => puesto.get(x.id) ?? lista.length;
  const regla = modo === "nombre" ? porNombre : modo === "mio" ? (a, b) => lugar(a) - lugar(b) || porFecha(a, b) : porFecha;
  return (a, b) => regla(de(a), de(b));
}
// La lista nueva al soltar «id» sobre «sobre»: toma su puesto (bajando queda después; subiendo, antes).
export function moverEn(ids, id, sobre) {
  const hasta = ids.indexOf(sobre);
  if (hasta < 0 || id === sobre) return ids;
  const sin = ids.filter((x) => x !== id);
  sin.splice(hasta, 0, id);
  return sin;
}
