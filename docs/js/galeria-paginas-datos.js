// La galería de páginas: cada una es una carpeta nueva con sus bloques de la galería (galeria-datos.js) ya puestos en orden y,
// al final, lo que guardes dentro de ella. Sin DOM: tests/galeria.test.mjs revisa que todo exista y quepa.
import { GALERIA, nombreLibre } from "./galeria-datos.js";

// Los bloques leen todo tu centro; esta sección muestra lo de adentro de la página, para que lo que crees ahí no quede escondido.
const PROPIO = { muestra: "todo", como: "lista", titulo: "Guardado en esta página", nuevo: true };

// categoria: la columna de la izquierda. icono: el de la carpeta que se crea, así se reconoce en la barra.
// bloques: [id del bloque de la galería, ancho (de 4), alto]
export const PAGINAS = [
  { id: "mi-plata", nombre: "Mi plata", categoria: "Plata", para_que: "En qué se va tu plata, qué queda y cómo vas", icono: "billetera",
    bloques: [["lo-que-entro-y-salio", 2, 2], ["gastos-del-mes", 2, 2], ["entra-y-sale", 2, 2], ["suscripciones-activas", 2, 2]] },
  { id: "mi-semana", nombre: "Mi semana", categoria: "Organización", para_que: "Las tareas, lo que viene y tus hábitos", icono: "calendario",
    bloques: [["tareas-de-la-semana", 2, 2], ["lo-que-viene", 2, 2], ["rachas-de-habitos", 4, 2]] },
  { id: "suscripciones", nombre: "Suscripciones", categoria: "Plata", para_que: "Cuánto pagas y cuándo cobran", icono: "repetir",
    bloques: [["suscripciones-del-mes", 2, 2], ["suscripciones-en-un-ano", 2, 2], ["suscripciones-activas", 2, 2], ["suscripciones-pausadas", 2, 2]] },
];

/** La página solo con los bloques elegidos. Si los de media fila quedan impares, el último ocupa la fila entera. */
export function conSolo(p, ids) {
  const van = p.bloques.filter(([id]) => ids.includes(id)).map((b) => [...b]), medios = van.filter(([, ancho]) => ancho === 2);
  if (medios.length % 2) medios.at(-1)[1] = 4;
  return { ...p, bloques: van };
}
export const bloquesDe = (p) => p.bloques.map(([id]) => GALERIA.find((b) => b.id === id));
/** La vista de la página: las copias (ids, en el mismo orden que p.bloques) y la sección de lo que guardes ahí. */
export const vistaDePagina = (p, ids) => [...p.bloques.map(([, ancho, alto], i) => ({ programado: ids[i], ancho, alto })), { ...PROPIO }];
export { nombreLibre };
