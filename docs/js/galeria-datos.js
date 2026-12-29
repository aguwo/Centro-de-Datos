// Paso 343: los bloques listos de la galería. Vienen con la web (su código está en docs/bloques/galeria/) y no corren desde
// ahí: al elegir uno se guarda una copia a tu nombre, que se edita como cualquier bloque tuyo («Pedir un cambio») sin tocar
// el original. Ninguno usa internet. Sin DOM: tests/galeria.test.mjs revisa que cada uno pida justo lo que usa.
export const GALERIA = [
  { id: "gastos-del-mes", nombre: "Gastos del mes", para_que: "Cuánto gastaste este mes y en qué categorías", dibujo: "grafico", permisos: ["leer:registros:gasto"],
    ajustes: [{ clave: "categorias", nombre: "Categorías", opciones: ["Todas", "Las 3 mayores"] }] },
  { id: "entra-y-sale", nombre: "Lo que entra y lo que sale", para_que: "Ingresos y gastos de los últimos seis meses", dibujo: "grafico", permisos: ["leer:registros:ingreso", "leer:registros:gasto"] },
  { id: "tareas-de-la-semana", nombre: "Tareas de la semana", para_que: "Lo atrasado y lo que viene, para marcarlo ahí mismo", dibujo: "lista", permisos: ["leer:nodos:tarea", "cambiar:nodos:tarea"] },
  { id: "rachas-de-habitos", nombre: "Rachas de hábitos", para_que: "Días seguidos de cada hábito, y marcar el de hoy", dibujo: "marcas", permisos: ["leer:nodos:habito", "leer:registros:habito", "anotar:registros:habito"] },
  { id: "suscripciones-del-mes", nombre: "Suscripciones este mes", para_que: "Lo que se va al mes, los días de cobro y cuál viene", dibujo: "calendario", permisos: ["leer:nodos:suscripcion", "leer:registros:gasto"] },
  { id: "suscripciones-en-un-ano", nombre: "Suscripciones en un año", para_que: "Lo que se va en un año y qué parte es de cada una", dibujo: "grafico", permisos: ["leer:nodos:suscripcion"] },
  { id: "suscripciones-pausadas", nombre: "Suscripciones pausadas", para_que: "Las que no cobran ahora, para activarlas ahí mismo", dibujo: "lista", permisos: ["leer:nodos:suscripcion", "cambiar:nodos:suscripcion"] },
  { id: "suscripciones-activas", nombre: "Suscripciones activas", para_que: "Cuánto cuesta cada una y cuándo cobra, para editarlas o pausarlas", dibujo: "lista", permisos: ["leer:nodos:suscripcion", "leer:registros:gasto", "cambiar:nodos:suscripcion"],
    ajustes: [{ clave: "orden", nombre: "Ordenar por", opciones: ["Precio", "Nombre"] }] },
  { id: "lo-que-entro-y-salio", nombre: "Lo que entró y salió", para_que: "Lo que entró, lo que salió y lo que apartaste en la semana, el mes o el año", dibujo: "grafico", permisos: ["leer:registros:ingreso", "leer:registros:gasto", "leer:registros:transferencia", "leer:nodos:cuenta"] },
  { id: "lo-que-viene", nombre: "Lo que viene", para_que: "Cuántos días faltan para tus eventos y tareas", dibujo: "calendario", permisos: ["leer:nodos:evento", "leer:nodos:tarea"],
    ajustes: [{ clave: "que", nombre: "Qué mostrar", opciones: ["Todo", "Solo eventos", "Solo tareas"] }, { clave: "cuantos", nombre: "Cuántos", opciones: ["6", "3", "10"] }] },
];
export const manifiestoDe = (b) => ({ permisos: b.permisos, sitios: [], ...(b.ajustes && { ajustes: b.ajustes }) });
/** El nombre de la copia: si ya tienes uno igual, lleva número. */
export function nombreLibre(nombre, usados) {
  let n = nombre;
  for (let i = 2; usados.includes(n); i++) n = `${nombre} ${i}`;
  return n;
}
