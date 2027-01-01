// Paso 343: los bloques listos de la galería. Vienen con la web (su código está en docs/bloques/galeria/) y no corren desde
// ahí: al elegir uno se guarda una copia a tu nombre, que se edita como cualquier bloque tuyo («Pedir un cambio») sin tocar
// el original. Ninguno usa internet. Sin DOM: tests/galeria.test.mjs revisa que cada uno pida justo lo que usa.
export const GALERIA = [
  { id: "gastos-del-mes", nombre: "Gastos del mes", para_que: "Cuánto gastaste este mes y en qué categorías", dibujo: "grafico", permisos: ["leer:registros:gasto"] },
  { id: "entra-y-sale", nombre: "Lo que entra y lo que sale", para_que: "Ingresos y gastos de los últimos seis meses", dibujo: "grafico", permisos: ["leer:registros:ingreso", "leer:registros:gasto"] },
  { id: "tareas-de-la-semana", nombre: "Tareas de la semana", para_que: "Lo atrasado y lo que viene, para marcarlo ahí mismo", dibujo: "lista", permisos: ["leer:nodos:tarea", "cambiar:nodos:tarea"] },
  { id: "rachas-de-habitos", nombre: "Rachas de hábitos", para_que: "Días seguidos de cada hábito, y marcar el de hoy", dibujo: "marcas", permisos: ["leer:nodos:habito", "leer:registros:habito", "anotar:registros:habito"] },
  { id: "suscripciones-del-mes", nombre: "Suscripciones este mes", para_que: "Lo que se va al mes, los días de cobro y cuál viene", dibujo: "calendario", permisos: ["leer:nodos:suscripcion", "leer:registros:gasto"] },
  { id: "suscripciones-en-un-ano", nombre: "Suscripciones en un año", para_que: "Lo que se va en un año y qué parte es de cada una", dibujo: "grafico", permisos: ["leer:nodos:suscripcion"] },
  { id: "suscripciones-pausadas", nombre: "Suscripciones pausadas", para_que: "Las que no cobran ahora, para activarlas ahí mismo", dibujo: "lista", permisos: ["leer:nodos:suscripcion", "cambiar:nodos:suscripcion"] },
  { id: "suscripciones-activas", nombre: "Suscripciones activas", para_que: "Cuánto cuesta cada una y cuándo cobra, para editarlas o pausarlas", dibujo: "lista", permisos: ["leer:nodos:suscripcion", "leer:registros:gasto", "cambiar:nodos:suscripcion"] },
  { id: "lo-que-entro-y-salio", nombre: "Lo que entró y salió", para_que: "Lo que entró, lo que salió y lo que apartaste en la semana, el mes o el año", dibujo: "grafico", permisos: ["leer:registros:ingreso", "leer:registros:gasto", "leer:registros:transferencia", "leer:nodos:cuenta"] },
  { id: "semana-de-gasto", nombre: "Gasto por semana, mes o año", para_que: "Cuánta plata tienes, cómo te fue y si vas bien con el presupuesto", dibujo: "grafico", permisos: ["leer:registros:gasto", "leer:registros:ingreso", "leer:registros:transferencia", "leer:nodos:cuenta", "leer:nodos:categoria"] },
  { id: "movimientos", nombre: "Movimientos", para_que: "Lo que gastaste y te entró, para editarlo, borrarlo o ponerle categoría", dibujo: "lista", permisos: ["leer:registros:gasto", "leer:registros:ingreso", "leer:nodos:cuenta", "leer:nodos:categoria", "anotar:registros:gasto"] },
  { id: "en-que-gastas", nombre: "¿En qué gastas?", para_que: "Qué parte de tus gastos se va en cada categoría", dibujo: "grafico", permisos: ["leer:registros:gasto", "leer:nodos:categoria"] },
  { id: "por-categoria", nombre: "Presupuesto por categoría", para_que: "Cuánto llevas gastado y cuánto te queda en cada categoría", dibujo: "grafico", permisos: ["leer:registros:gasto", "leer:nodos:categoria"] },
  { id: "semanas-de-gasto", nombre: "Últimas semanas de gasto", para_que: "Las últimas 8 semanas u 8 meses contra el presupuesto; al tocar una, la eliges", dibujo: "grafico", permisos: ["leer:registros:gasto", "leer:nodos:categoria"] },
  { id: "suscripciones-detectadas", nombre: "¿Son suscripciones?", para_que: "Cobros que se repiten y no están en tu lista, para agregarlos", dibujo: "lista", permisos: ["leer:registros:gasto", "leer:nodos:suscripcion", "leer:nodos:categoria"] },
  { id: "tus-cuentas", nombre: "Tus cuentas", para_que: "Cada cuenta con su saldo, para ajustarlo con lo que dice el banco", dibujo: "lista", permisos: ["leer:registros:gasto", "leer:registros:ingreso", "leer:registros:transferencia", "leer:nodos:cuenta", "cambiar:nodos:cuenta", "crear:nodos:cuenta"] },
  { id: "apartar-plata", nombre: "Apartar plata", para_que: "Pasar plata a tu ahorro con un toque", dibujo: "lista", permisos: ["leer:registros:gasto", "leer:registros:ingreso", "leer:registros:transferencia", "leer:nodos:cuenta", "leer:nodos:objetivo", "anotar:registros:transferencia", "cambiar:nodos:objetivo", "crear:nodos:cuenta"] },
  { id: "gastos-de-esta-semana", nombre: "Gastos de esta semana", para_que: "La dona de la semana, cada día, lo que tienes y anotar un gasto", dibujo: "grafico", permisos: ["leer:registros:gasto", "leer:registros:ingreso", "leer:registros:transferencia", "leer:nodos:cuenta", "leer:nodos:categoria"] },
  { id: "proximo-cobro", nombre: "Próximo cobro", para_que: "La suscripción que cobra primero y cuánto se te va al mes", dibujo: "calendario", permisos: ["leer:nodos:suscripcion", "leer:registros:gasto"] },
  { id: "meta-de-ahorro", nombre: "Meta de ahorro", para_que: "Cuánto llevas de tu objetivo y cuánto apartar", dibujo: "grafico", permisos: ["leer:nodos:objetivo", "crear:nodos:objetivo"] },
  { id: "objetivo-de-ahorro", nombre: "Tu objetivo", para_que: "Cuánto llevas juntado y cuánto apartar para llegar", dibujo: "grafico", permisos: ["leer:nodos:objetivo", "cambiar:nodos:objetivo", "crear:nodos:objetivo", "anotar:registros:transferencia"] },
  { id: "historial-de-ahorro", nombre: "Lo que entró y salió del ahorro", para_que: "Lo último que apartaste y sacaste de tu ahorro", dibujo: "lista", permisos: ["leer:registros:transferencia", "leer:registros:ingreso", "leer:registros:gasto", "leer:nodos:cuenta"] },
  { id: "habitos-de-hoy", nombre: "Hábitos de hoy", para_que: "Los que tocan hoy o cualquier día, para marcarlos", dibujo: "marcas", permisos: ["leer:nodos:habito", "leer:registros:habito", "leer:nodos:rutina", "anotar:registros:habito"] },
  { id: "cada-habito", nombre: "Cada hábito", para_que: "Una raya por día, tu porcentaje y tu mejor racha", dibujo: "grafico", permisos: ["leer:nodos:habito", "leer:registros:habito"] },
  { id: "por-dia", nombre: "Por día de la semana", para_que: "Qué días cumples más tus hábitos", dibujo: "grafico", permisos: ["leer:nodos:habito", "leer:registros:habito"] },
  { id: "semana-de-entreno", nombre: "Tu semana de entreno", para_que: "Los días que tocaba entrenar y si fuiste", dibujo: "calendario", permisos: ["leer:nodos:habito", "leer:registros:habito", "anotar:registros:habito"] },
  { id: "constancia-de-entreno", nombre: "Constancia de entreno", para_que: "13 semanas de entrenos y tus rachas", dibujo: "grafico", permisos: ["leer:nodos:habito", "leer:registros:habito"] },
  { id: "rutina", nombre: "Rutina", para_que: "Los ejercicios del próximo entreno, con sus kilos y cómo subes", dibujo: "lista", permisos: ["leer:nodos:rutina", "leer:nodos:habito", "leer:registros:habito", "leer:nodos:ejercicio", "leer:registros:medida", "anotar:registros:medida", "anotar:registros:habito"] },
  { id: "peso", nombre: "Peso", para_que: "El camino a tu meta de peso y tus pesadas", dibujo: "grafico", permisos: ["leer:nodos:objetivo", "leer:registros:medida", "anotar:registros:medida"] },
  { id: "dieta-de-hoy", nombre: "Dieta de hoy", para_que: "Calorías y nutrientes de hoy contra tus metas, comida por comida", dibujo: "grafico", permisos: ["leer:registros:comida", "leer:nodos:alimento", "leer:nodos:receta"] },
  { id: "macros-de-hoy", nombre: "Macros de hoy", para_que: "Proteína, carbohidratos y grasa de hoy contra tu meta", dibujo: "grafico", permisos: ["leer:registros:comida", "leer:nodos:alimento", "leer:nodos:receta"] },
  { id: "medidor-de-peso", nombre: "Medidor de peso", para_que: "Tu peso de ahora, el camino a la meta y anotar la pesada", dibujo: "grafico", permisos: ["leer:nodos:objetivo", "leer:registros:medida", "anotar:registros:medida"] },
  { id: "habitos-por-marcar", nombre: "Hábitos por marcar", para_que: "Los hábitos de hoy en una lista corta, para marcarlos de un toque", dibujo: "lista", permisos: ["leer:nodos:habito", "leer:registros:habito", "anotar:registros:habito"] },
  { id: "entreno-de-hoy", nombre: "Entreno de hoy", para_que: "Si hoy toca entrenar y cómo va tu semana", dibujo: "grafico", permisos: ["leer:nodos:habito", "leer:nodos:rutina", "leer:registros:habito"] },
  { id: "anillos-de-salud", nombre: "Anillos de salud", para_que: "Dieta, hábitos, ejercicio y peso, cada uno en su anillo", dibujo: "grafico", permisos: ["leer:registros:comida", "leer:nodos:alimento", "leer:nodos:receta", "leer:nodos:habito", "leer:registros:habito", "leer:nodos:objetivo", "leer:registros:medida"] },
  { id: "calorias-del-dia", nombre: "Calorías del día", para_que: "Lo que llevas comido contra tu meta, con las metas a mano", dibujo: "grafico", permisos: ["leer:registros:comida", "leer:nodos:alimento", "leer:nodos:receta", "anotar:registros:comida"] },
  { id: "comidas-del-dia", nombre: "Comidas del día", para_que: "Desayuno, almuerzo, merienda y cena, con el buscador de alimentos", dibujo: "lista", permisos: ["leer:registros:comida", "leer:nodos:alimento", "leer:nodos:receta", "anotar:registros:comida", "anotar:registros:habito"] },
  { id: "equilibrio", nombre: "Equilibrio de nutrientes", para_que: "De dónde vienen tus calorías, contra lo recomendado", dibujo: "grafico", permisos: ["leer:registros:comida", "leer:nodos:alimento", "leer:nodos:receta"] },
  { id: "semana-de-comida", nombre: "Tendencia de la semana", para_que: "Las calorías de los últimos 7 días contra tu meta", dibujo: "grafico", permisos: ["leer:registros:comida", "leer:nodos:alimento", "leer:nodos:receta"] },
  { id: "despensa", nombre: "Despensa", para_que: "Lo que se acabó o queda poco, para marcarlo cuando compres", dibujo: "lista", permisos: ["leer:nodos:alimento", "cambiar:nodos:alimento"] },
  { id: "lo-que-viene", nombre: "Lo que viene", para_que: "Cuántos días faltan para tus eventos y tareas", dibujo: "calendario", permisos: ["leer:nodos:evento", "leer:nodos:tarea"] },
  { id: "lo-importante-de-la-semana", nombre: "Lo importante de la semana", para_que: "Lo que más pesa, lo que viene después y cómo se ve la semana que sigue", dibujo: "calendario", permisos: ["leer:nodos:evento", "leer:nodos:tarea"] },
  { id: "dias-de-la-semana", nombre: "Días de la semana", para_que: "Tus 7 días con su horario y sus tareas, para marcarlas ahí mismo", dibujo: "calendario", permisos: ["leer:nodos:evento", "leer:nodos:tarea", "cambiar:nodos:tarea"] },
  { id: "mis-tareas-de-hoy", nombre: "Tareas de hoy", para_que: "Tus 3 prioridades, lo de hoy y lo atrasado, para marcarlo ahí mismo", dibujo: "lista", permisos: ["leer:nodos:tarea", "cambiar:nodos:tarea"] },
  { id: "mi-dia-por-horas", nombre: "Tu día", para_que: "Lo de hoy por horas, desde ahora; arrastra una tarea para reservarle una hora", dibujo: "calendario", permisos: ["leer:nodos:evento", "leer:nodos:tarea", "cambiar:nodos:tarea", "cambiar:nodos:evento"] },
  { id: "mi-plan-de-hoy", nombre: "Plan de hoy", para_que: "Tu semana en anillos y todo lo de hoy en tarjetas, para ir marcando", dibujo: "lista", permisos: ["leer:nodos:evento", "leer:nodos:tarea", "leer:nodos:habito", "leer:registros:habito", "cambiar:nodos:tarea", "anotar:registros:habito"] },
  { id: "el-tiempo", nombre: "El tiempo", para_que: "El tiempo de hoy, las próximas horas y un consejo", dibujo: "grafico", permisos: [] },
  { id: "plantas-con-sed", nombre: "Plantas con sed", para_que: "Las que ya toca regar; al tocarlas queda anotado", dibujo: "marcas", permisos: ["leer:nodos:planta", "leer:registros:riego", "anotar:registros:riego"] },
];
export const manifiestoDe = (b) => ({ permisos: b.permisos, sitios: [] });
/** El nombre de la copia: si ya tienes uno igual, lleva número. */
export function nombreLibre(nombre, usados) {
  let n = nombre;
  for (let i = 2; usados.includes(n); i++) n = `${nombre} ${i}`;
  return n;
}
