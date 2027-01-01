// La galería de páginas: cada una es una carpeta nueva con sus bloques de la galería (galeria-datos.js) ya puestos en orden y,
// al final, lo que guardes dentro de ella. Sin DOM: tests/galeria.test.mjs revisa que todo exista y quepa.
import { GALERIA, nombreLibre } from "./galeria-datos.js";
import { SELECTOR } from "./vista-carpeta.js";

// Los bloques leen todo tu centro; esta sección muestra lo de adentro de la página, para que lo que crees ahí no quede escondido.
export const PROPIO = { muestra: "todo", como: "lista", titulo: "Guardado en esta página", nuevo: true };

// categoria: la columna de la izquierda. icono: el de la carpeta que se crea, así se reconoce en la barra.
// bloques: [id del bloque de la galería, ancho (de 4), alto, parte]. Con parte (PARTES en pagina.js), la página se ve de a una.
// Su conexión con el centro (conexion-pagina.js). muestra: qué cosas mira, donde estén. anota: qué cambia o anota. guarda: qué
// cosas nuevas se crean desde ella; van donde ya viven las de su tipo y, si no hay, en su carpeta. necesita: sin esto no
// funciona, y en su lugar invita a crearlo (alguno: basta una de esas; el botón crea la primera).
const FALTA_SUSCRIPCION = { alguno: ["suscripcion"], texto: "Todavía no tienes suscripciones. Agrega la primera y aquí verás cuánto se va y cuándo cobran.", boton: "Crear una suscripción" };
export const PAGINAS = [
  { id: "mi-plata", nombre: "Mi plata", categoria: "Plata", para_que: "En qué se va tu plata, qué queda y cómo vas", icono: "billetera",
    muestra: ["ingreso", "gasto", "transferencia", "cuenta", "suscripcion"], anota: ["suscripcion"], guarda: ["cuenta", "categoria", "suscripcion"],
    necesita: [{ alguno: ["cuenta"], texto: "Para empezar falta una cuenta: de ahí sale lo que gastas y ahí llega lo que ganas.", boton: "Crear una cuenta" },
      { alguno: ["categoria"], texto: "Falta una categoría de gasto, como Comida o Transporte, para saber en qué se va tu plata.", boton: "Crear una categoría" }],
    bloques: [["lo-que-entro-y-salio", 2, 2], ["gastos-del-mes", 2, 2], ["entra-y-sale", 2, 2], ["suscripciones-activas", 2, 2]] },
  // La Finanzas de siempre, con sus tres partes. sinAntiguas: nació con marca, así una carpeta tuya llamada igual nunca es esta.
  { id: "finanzas", nombre: "Finanzas", categoria: "Plata", para_que: "Tus gastos, tu ahorro y tus suscripciones, cada parte en su lugar", icono: "billetera", sinAntiguas: true,
    muestra: ["ingreso", "gasto", "transferencia", "cuenta", "categoria", "suscripcion", "objetivo"], anota: ["gasto", "transferencia", "cuenta", "suscripcion", "objetivo"], guarda: ["cuenta", "categoria", "gasto", "suscripcion", "objetivo"],
    necesita: [{ alguno: ["cuenta"], texto: "Para empezar falta una cuenta: de ahí sale lo que gastas y ahí llega lo que ganas.", boton: "Crear una cuenta" },
      { alguno: ["categoria"], texto: "Falta una categoría de gasto, como Comida o Transporte, para saber en qué se va tu plata.", boton: "Crear una categoría" }],
    bloques: [["semana-de-gasto", 2, 3, "gastos"], ["en-que-gastas", 2, 2, "gastos"], ["movimientos", 2, 3, "gastos"], ["por-categoria", 2, 2, "gastos"], ["semanas-de-gasto", 2, 2, "gastos"], ["lo-que-entro-y-salio", 2, 2, "gastos"],
      ["tus-cuentas", 2, 2, "ahorro"], ["objetivo-de-ahorro", 2, 2, "ahorro"], ["apartar-plata", 2, 2, "ahorro"], ["historial-de-ahorro", 2, 2, "ahorro"],
      ["suscripciones-del-mes", 2, 2, "suscripciones"], ["suscripciones-detectadas", 2, 2, "suscripciones"], ["suscripciones-activas", 2, 2, "suscripciones"], ["suscripciones-en-un-ano", 2, 2, "suscripciones"], ["suscripciones-pausadas", 2, 2, "suscripciones"]] },
  // La Salud de siempre, con sus tres partes.
  { id: "salud", nombre: "Salud", categoria: "Salud", para_que: "Tu ejercicio, tus hábitos y lo que comes, cada parte en su lugar", icono: "salud", sinAntiguas: true,
    muestra: ["habito", "rutina", "ejercicio", "objetivo", "alimento", "receta", "comida", "medida"], anota: ["habito", "medida", "comida", "alimento"], guarda: ["habito", "rutina", "ejercicio", "objetivo", "alimento"],
    necesita: [{ alguno: ["habito", "rutina", "alimento", "objetivo"], texto: "Todavía no tienes hábitos, rutinas ni alimentos. Crea tu primer hábito, como «Entrenar», y aquí verás cómo vas.", boton: "Crear un hábito" }],
    bloques: [["rutina", 2, 3, "ejercicio"], ["peso", 2, 3, "ejercicio"], ["semana-de-entreno", 2, 2, "ejercicio"], ["constancia-de-entreno", 2, 2, "ejercicio"],
      ["habitos-de-hoy", 2, 3, "habitos"], ["cada-habito", 2, 3, "habitos"], ["por-dia", 4, 2, "habitos"],
      ["calorias-del-dia", 2, 2, "dieta"], ["equilibrio", 2, 2, "dieta"], ["comidas-del-dia", 2, 2, "dieta"], ["semana-de-comida", 2, 2, "dieta"], ["despensa", 4, 2, "dieta"]] },
  { id: "mi-semana", nombre: "Mi semana", categoria: "Organización", para_que: "Las tareas, lo que viene y tus hábitos", icono: "calendario",
    muestra: ["tarea", "evento", "habito"], anota: ["tarea", "habito"], guarda: ["tarea"],
    necesita: [{ alguno: ["tarea", "evento", "habito"], texto: "Todavía no tienes tareas, eventos ni hábitos. Crea una tarea y aparece aquí.", boton: "Crear una tarea" }],
    bloques: [["tareas-de-la-semana", 2, 2], ["lo-que-viene", 2, 2], ["rachas-de-habitos", 4, 2]] },
  // La «Esta semana» de siempre (paso 17 del plan centro). sinAntiguas: una carpeta tuya llamada igual nunca es esta.
  { id: "esta-semana", nombre: "Esta semana", categoria: "Organización", para_que: "Lo que más pesa, tus 7 días y las plantas con sed", icono: "semana", sinAntiguas: true,
    muestra: ["tarea", "evento", "planta", "riego"], anota: ["tarea", "riego"], guarda: ["tarea"],
    necesita: [{ alguno: ["tarea", "evento"], texto: "Todavía no tienes tareas ni eventos. Crea una tarea y aparece aquí.", boton: "Crear una tarea" }],
    bloques: [["lo-importante-de-la-semana", 4, 1], ["dias-de-la-semana", 4, 3], ["plantas-con-sed", 4, 1]] },
  // El «Hoy» de siempre (paso 17 del plan centro): sus dos vistas, cada una como página.
  { id: "hoy-en-plan", nombre: "Hoy", categoria: "Organización", para_que: "Tu semana en anillos, todo lo de hoy para ir marcando, el tiempo y tu día", icono: "calendario", sinAntiguas: true, talCual: true,
    muestra: ["tarea", "evento", "habito"], anota: ["tarea", "evento", "habito"], guarda: ["tarea"],
    necesita: [{ alguno: ["tarea", "evento", "habito"], texto: "Todavía no tienes tareas, eventos ni hábitos. Crea una tarea y aparece aquí.", boton: "Crear una tarea" }],
    bloques: [["mi-plan-de-hoy", 2, 3], ["el-tiempo", 2, 1], ["mi-dia-por-horas", 2, 2]] },
  { id: "hoy-clasica", nombre: "Hoy clásica", categoria: "Organización", para_que: "Tus 3 prioridades, lo de hoy y lo atrasado, el tiempo y tu día", icono: "calendario", sinAntiguas: true, talCual: true,
    muestra: ["tarea", "evento"], anota: ["tarea", "evento"], guarda: ["tarea"],
    necesita: [{ alguno: ["tarea", "evento"], texto: "Todavía no tienes tareas ni eventos. Crea una tarea y aparece aquí.", boton: "Crear una tarea" }],
    bloques: [["mis-tareas-de-hoy", 2, 3], ["el-tiempo", 2, 1], ["mi-dia-por-horas", 2, 2]] },
  // La «Productividad» de siempre (paso 17 del plan centro): las tareas a la izquierda y lo que las filtra a la derecha.
  { id: "productividad", nombre: "Productividad", categoria: "Organización", para_que: "Tus tareas, y tus áreas y proyectos para filtrarlas", icono: "lista", sinAntiguas: true,
    muestra: ["tarea", "proyecto", "topico", "ramo", "area", "objetivo"], anota: ["tarea", "proyecto", "area"], guarda: ["tarea"],
    necesita: [{ alguno: ["tarea", "proyecto"], texto: "Todavía no tienes tareas ni proyectos. Crea una tarea y aparece aquí.", boton: "Crear una tarea" }],
    bloques: [["tareas-por-proyecto", 2, 3], ["mis-areas-y-proyectos", 2, 3]] },
  { id: "suscripciones", nombre: "Suscripciones", categoria: "Plata", para_que: "Cuánto pagas y cuándo cobran", icono: "repetir",
    muestra: ["suscripcion", "gasto"], anota: ["suscripcion"], guarda: ["suscripcion"], necesita: [FALTA_SUSCRIPCION],
    bloques: [["suscripciones-del-mes", 2, 2], ["suscripciones-en-un-ano", 2, 2], ["suscripciones-activas", 2, 2], ["suscripciones-pausadas", 2, 2]] },
];

/** La página solo con los bloques elegidos. Si en una parte los de media fila quedan impares, el último ocupa la fila entera. */
export function conSolo(p, ids) {
  const van = p.bloques.filter(([id]) => ids.includes(id)).map((b) => [...b]);
  // talCual: las columnas ya están armadas (dos bloques apilados a la derecha de uno alto); completa, no se toca.
  if (p.talCual && van.length === p.bloques.length) return { ...p, bloques: van };
  for (const parte of new Set(van.map((b) => b[3]))) {
    const medios = van.filter((b) => b[3] === parte && b[1] === 2);
    if (medios.length % 2) medios.at(-1)[1] = 4;
  }
  return { ...p, bloques: van };
}
export const bloquesDe = (p) => p.bloques.map(([id]) => GALERIA.find((b) => b.id === id));
/** La vista de la página: las copias (ids, en el mismo orden que p.bloques) y la sección de lo que guardes ahí. sinSelector: no quisiste traerlo. */
export const vistaDePagina = (p, ids) => [...(p.sinSelector ? [{ programado: SELECTOR, quitado: true }] : []), ...p.bloques.map(([, ancho, alto, parte], i) => ({ programado: ids[i], ancho, alto, ...(parte && { parte }) })), { ...PROPIO }];
export { nombreLibre };
