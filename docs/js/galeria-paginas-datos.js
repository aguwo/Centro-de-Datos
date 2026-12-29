// La galería de páginas: cada una es una carpeta nueva con sus bloques de la galería (galeria-datos.js) ya puestos en orden y,
// al final, lo que guardes dentro de ella. Sin DOM: tests/galeria.test.mjs revisa que todo exista y quepa.
import { GALERIA, nombreLibre } from "./galeria-datos.js";

// Los bloques leen todo tu centro; esta sección muestra lo de adentro de la página, para que lo que crees ahí no quede escondido.
const PROPIO = { muestra: "todo", como: "lista", titulo: "Guardado en esta página", nuevo: true };

// icono y color: los de la carpeta que se crea, así se reconoce en la barra. bloques: [id en la galería, ancho (de 4), alto]
export const PAGINAS = [
  { id: "mi-semana", nombre: "Mi semana", para_que: "Las tareas de la semana, lo que viene y tus hábitos", icono: "calendario", color: "Azul",
    bloques: [["tareas-de-la-semana", 2, 2], ["lo-que-viene", 2, 2], ["rachas-de-habitos", 4, 2]] },
  { id: "mi-plata", nombre: "Mi plata", para_que: "Lo que entra, lo que sale y en qué se va", icono: "billetera", color: "Verde",
    bloques: [["lo-que-entro-y-salio", 4, 2], ["gastos-del-mes", 2, 2], ["entra-y-sale", 2, 2]] },
  { id: "suscripciones", nombre: "Suscripciones", para_que: "Cuánto pagas, cuándo cobran y las que pausaste", icono: "repetir", color: "Morado",
    bloques: [["suscripciones-del-mes", 2, 2], ["suscripciones-en-un-ano", 2, 2], ["suscripciones-activas", 2, 2], ["suscripciones-pausadas", 2, 2]] },
];

export const bloquesDe = (p) => p.bloques.map(([id]) => GALERIA.find((b) => b.id === id));
/** La vista de la página: las copias (ids, en el mismo orden que p.bloques) y la sección de lo que guardes ahí. */
export const vistaDePagina = (p, ids) => [...p.bloques.map(([, ancho, alto], i) => ({ programado: ids[i], ancho, alto })), { ...PROPIO }];
export { nombreLibre };
