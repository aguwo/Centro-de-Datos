// Paso 244: un centro de datos chico para probar la consulta (docs/js/consulta.js y su copia del MCP). Lo usan
// consulta.test.mjs (que cada caso dé lo esperado) y consulta.test.ts (que las dos copias respondan igual).
// Hoy es martes 8 de diciembre de 2026: la semana va del lunes 7 al domingo 13.
export const HOY = "2026-12-08";

const TIPOS = [
  { clave: "area", nombre: "Área", orden: 0, contiene: ["*"], propiedades: [] },
  { clave: "proyecto", nombre: "Proyecto", orden: 1, contiene: ["*"], propiedades: [] },
  { clave: "ramo", nombre: "Ramo", orden: 1, contiene: ["*"], propiedades: [] },
  { clave: "tarea", nombre: "Tarea", orden: 2, contiene: null,
    propiedades: [{ clave: "prioridad", nombre: "Prioridad" }, { clave: "horas", nombre: "Horas" }, { clave: "etiquetas", nombre: "Etiquetas" }] },
  { clave: "evento", nombre: "Evento", orden: 3, contiene: null, propiedades: [] },
  { clave: "nota", nombre: "Nota", orden: 4, contiene: null, propiedades: [] },
];
const de = (clave) => ({ clave, nombre: TIPOS.find((t) => t.clave === clave).nombre });
const nodo = (id, titulo, clave, padre_id = null, mas = {}) => ({ id, titulo, tipos: de(clave), padre_id, estado: null, fecha: null, props: {}, ...mas });

// Raíz: Bandeja (siempre primero), Casa y Universidad (áreas), y una tarea cuya carpeta está archivada (queda en la raíz).
const NODOS = [
  nodo("x1", "Huérfana", "tarea", "archivada"),
  nodo("a1", "Universidad", "area", null, { orden: 1 }),
  nodo("a0", "Casa", "area", null, { orden: 0 }),
  nodo("b", "Bandeja", "area"),
  nodo("t4", "Idea suelta", "tarea", "b"),
  nodo("t3", "Comprar pan", "tarea", "a0", { fecha: "2026-12-08T03:30:00Z" }), // las 00:30 del 8 en Chile
  nodo("p1", "Proyecto vacío", "proyecto", "a0"), // carpeta por su tipo, aunque no tenga nada adentro
  nodo("r1", "Cálculo", "ramo", "a1"),
  nodo("n1", "Apuntes", "nota", "r1"),
  nodo("e1", "Clase", "evento", "r1", { fecha: "2026-09-02", props: { repite: "Cada semana", repite_hasta: "2026-12-31", excepto: "2026-12-09" } }),
  nodo("t2", "Tarea 2", "tarea", "r1", { fecha: "2026-12-20", props: { prioridad: "baja", horas: "1,5" } }),
  nodo("t1", "Tarea 1", "tarea", "r1", { fecha: "2026-12-10", estado: "Pendiente", props: { prioridad: "Alta", horas: 3, etiquetas: ["examen", "guía"] } }),
];
// De un proyecto compartido, le toca a otra persona: no va en tus listas, pero se ve su nombre si algo se conecta con ella.
const OTRA = nodo("s1", "Tarea de otra", "tarea", "r1");

const CONEXIONES = [
  { origen_id: "t1", relacion: "depende_de", destino_id: "t2" },
  { origen_id: "t1", relacion: "sobre", destino_id: "n1" },
  { origen_id: "n1", relacion: "relacionada", destino_id: "s1" },
  { origen_id: "t2", relacion: "sobre", destino_id: "archivado" }, // a algo que ya no está: no aparece
];

const REGISTROS = [
  { id: "g1", fecha: "2026-11-02", clase: "gasto", titulo: "Pintura", valor: 5000, unidad: "CLP", nodo_id: null, otro_id: "p1", props: {} },
  { id: "h2", fecha: "2026-12-01", clase: "habito", titulo: null, valor: 1, unidad: null, nodo_id: null, otro_id: null, props: { nota: "sin nodo" } },
  { id: "as1", fecha: "2026-12-02", clase: "asistencia", titulo: null, valor: 1, unidad: null, nodo_id: "r1", otro_id: null, props: {} },
  { id: "h1", fecha: "2026-12-08", clase: "habito", titulo: "Pan", valor: 1, unidad: null, nodo_id: "t3", otro_id: null, props: {} },
  { id: "as2", fecha: "2026-12-09", clase: "asistencia", titulo: null, valor: 0, unidad: null, nodo_id: "r1", otro_id: null, props: {} },
];

// Como la arma base.js: tipo (Map), nodos (tus listas), todos, conexiones, registros y desde cuándo hay registros.
export function fuente() {
  return {
    tipo: new Map(TIPOS.map((t) => [t.clave, t])),
    nodos: [...NODOS],
    todos: [...NODOS, OTRA],
    conexiones: [...CONEXIONES],
    registros: [...REGISTROS],
    registrosDesde: "2026-09-01",
    registrosDeSiempre: ["asistencia", "gasto", "ingreso", "transferencia"],
  };
}

const TODO = ["b", "t4", "a0", "p1", "t3", "a1", "r1", "t1", "t2", "e1", "n1", "x1"];
const sin = (...ids) => TODO.filter((id) => !ids.includes(id));

// [qué se prueba, datos, opciones, lo esperado]. Lo esperado: los ids en orden (más avisos, si hay), o { error }.
export const CASOS = [
  ["sin nada: todo el centro, en el orden de Archivos", {}, {}, TODO],
  ["«todo» es lo mismo que sin período", { periodo: "todo" }, {}, TODO],
  ["aquí, directo, en un ramo", { carpeta: "aqui", profundidad: "directo" }, { aqui: "r1" }, ["t1", "t2", "e1", "n1"]],
  ["aquí sin carpeta abierta es la raíz", { carpeta: "aqui", profundidad: "directo" }, {}, ["b", "a0", "a1", "x1"]],
  ["una carpeta por su id, a cualquier profundidad", { carpeta: "a1" }, {}, ["r1", "t1", "t2", "e1", "n1"]],
  ["una carpeta sin nada adentro", { carpeta: "p1" }, {}, []],
  ["solo carpetas: por su tipo o por tener algo adentro", { solo: "carpetas" }, {}, ["b", "a0", "p1", "a1", "r1"]],
  ["solo archivos", { solo: "archivos" }, {}, ["t4", "t3", "t1", "t2", "e1", "n1", "x1"]],
  ["como la vista vieja «carpetas»", { carpeta: "aqui", profundidad: "directo", solo: "carpetas" }, { aqui: "a0" }, ["p1"]],
  ["como la vista vieja «todo»", { carpeta: "aqui", profundidad: "todo", solo: "archivos" }, { aqui: "a1" }, ["t1", "t2", "e1", "n1"]],
  ["una categoría", { categoria: "tarea" }, {}, ["t4", "t3", "t1", "t2", "x1"]],
  ["una categoría que no tienes avisa", { categoria: "planta" }, {}, { ids: [], avisos: 1 }],
  ["hoy, con la hora de Chile", { periodo: "hoy" }, { hoy: HOY }, ["t3"]],
  ["esta semana: el evento repetido se saltó el 9", { periodo: "semana" }, { hoy: HOY }, ["t3", "t1"]],
  ["este mes: el evento repetido cae varios miércoles", { periodo: "mes" }, { hoy: HOY }, ["t3", "t1", "t2", "e1"]],
  ["este año", { periodo: "año" }, { hoy: HOY }, ["t3", "t1", "t2", "e1"]],
  ["semana un domingo: la que termina ese día", { periodo: "semana" }, { hoy: "2026-12-13" }, ["t3", "t1"]],
  ["un rango de un día que el evento se salta", { periodo: { desde: "2026-12-09", hasta: "2026-12-09" } }, {}, []],
  ["un rango abierto hacia adelante", { periodo: { desde: "2026-12-16" } }, {}, ["t2", "e1"]],
  ["un rango abierto hacia atrás: el primer día del evento", { periodo: { hasta: "2026-09-30" } }, {}, ["e1"]],
  ["de hoy en adelante: lo de hoy, lo que viene y el evento que sigue repitiéndose", { periodo: "desde_hoy" }, { hoy: HOY }, ["t3", "t1", "t2", "e1"]],
  ["de hoy en adelante, la última vez que el evento se repite", { periodo: "desde_hoy" }, { hoy: "2026-12-30" }, ["e1"]],
  ["de hoy en adelante, cuando el evento ya no se repite", { periodo: "desde_hoy" }, { hoy: "2026-12-31" }, []],
  ["después de que el evento deja de repetirse", { periodo: { desde: "2027-01-01" } }, {}, []],
  ["es: sin mayúsculas", { filtro: [{ campo: "prioridad", op: "es", valor: "alta" }] }, {}, ["t1"]],
  ["es: por el nombre del campo", { filtro: [{ campo: "Prioridad", op: "es", valor: "BAJA" }] }, {}, ["t2"]],
  ["no_es: lo que no tiene el campo también entra", { categoria: "tarea", filtro: [{ campo: "Prioridad", op: "no_es", valor: "alta" }] }, {}, ["t4", "t3", "t2", "x1"]],
  ["mayor (un número escrito con coma cuenta)", { filtro: [{ campo: "Horas", op: "mayor", valor: 1 }] }, {}, ["t1", "t2"]],
  ["menor", { filtro: [{ campo: "horas", op: "menor", valor: 2 }] }, {}, ["t2"]],
  ["contiene: en una lista, sin tildes", { filtro: [{ campo: "Etiquetas", op: "contiene", valor: "guia" }] }, {}, ["t1"]],
  ["es: una lista que tiene ese valor", { filtro: [{ campo: "etiquetas", op: "es", valor: "examen" }] }, {}, ["t1"]],
  ["contiene en el título", { filtro: [{ campo: "titulo", op: "contiene", valor: "TAREA" }] }, {}, ["t1", "t2"]],
  ["desde (días, incluido)", { categoria: "tarea", filtro: [{ campo: "Fecha", op: "desde", valor: "2026-12-10" }] }, {}, ["t1", "t2"]],
  ["hasta (días, incluido; la hora en Chile)", { filtro: [{ campo: "Fecha", op: "hasta", valor: "2026-12-08" }] }, {}, ["t3", "e1"]],
  ["es: un día calza con una fecha con hora de ese día en Chile", { filtro: [{ campo: "Fecha", op: "es", valor: "2026-12-08" }] }, {}, ["t3"]],
  ["no_es: un día", { categoria: "tarea", filtro: [{ campo: "Fecha", op: "no_es", valor: "2026-12-08" }] }, {}, ["t4", "t1", "t2", "x1"]],
  ["vacío", { categoria: "tarea", filtro: [{ campo: "Estado", op: "vacio" }] }, {}, ["t4", "t3", "t2", "x1"]],
  ["con valor", { filtro: [{ campo: "Estado", op: "con_valor" }] }, {}, ["t1"]],
  ["varias condiciones: todas", { filtro: [{ campo: "Horas", op: "con_valor" }, { campo: "Prioridad", op: "no_es", valor: "Alta" }] }, {}, ["t2"]],
  ["un campo que nadie tiene", { filtro: [{ campo: "Color", op: "es", valor: "rojo" }] }, {}, []],
  ["todo junto: carpeta, categoría, período y filtro",
    { carpeta: "a1", categoria: "tarea", periodo: "mes", filtro: [{ campo: "horas", op: "menor", valor: 10 }] }, { hoy: HOY }, ["t1", "t2"]],
  ["sin: lo de la Bandeja queda fuera con un filtro", { solo: "archivos", filtro: [{ campo: "Fecha", op: "con_valor" }] }, {}, sin("b", "t4", "a0", "p1", "a1", "r1", "n1", "x1")],

  // Paso 259: el último valor de un campo (el semestre que va) y la carpeta misma.
  ["el último: la fecha más tardía", { categoria: "tarea", filtro: [{ campo: "Fecha", op: "ultimo" }] }, {}, ["t2"]],
  ["el último: números como números («1,5» < 3)", { filtro: [{ campo: "Horas", op: "ultimo" }] }, {}, ["t1"]],
  ["el último, después de las otras condiciones", { filtro: [{ campo: "Prioridad", op: "es", valor: "baja" }, { campo: "Horas", op: "ultimo" }] }, {}, ["t2"]],
  ["el último de un campo que nadie tiene: nada", { filtro: [{ campo: "Semestre", op: "ultimo" }] }, {}, []],
  ["el último en registros", { de: "registros", clase: "asistencia", filtro: [{ campo: "Fecha", op: "ultimo" }] }, {}, ["as2"]],
  ["solo esta: la carpeta misma", { carpeta: "r1", solo: "esta" }, {}, ["r1"]],
  ["solo esta, la abierta", { carpeta: "aqui", solo: "esta" }, { aqui: "a1" }, ["a1"]],
  ["solo esta desde la raíz: nada", { solo: "esta" }, {}, []],

  ["registros de una clase, del más viejo al más nuevo", { de: "registros", clase: "asistencia" }, {}, ["as1", "as2"]],
  ["registros de un ramo (el registro cuelga de la carpeta misma)", { de: "registros", clase: "asistencia", carpeta: "r1" }, {}, ["as1", "as2"]],
  ["registros dentro de un área", { de: "registros", clase: "asistencia", carpeta: "a1" }, {}, ["as1", "as2"]],
  ["registros de otra área", { de: "registros", clase: "asistencia", carpeta: "a0" }, {}, []],
  ["registros por la categoría de su nodo", { de: "registros", clase: "habito", categoria: "tarea", periodo: "mes" }, { hoy: HOY }, ["h1"]],
  ["registros en un período", { de: "registros", clase: "asistencia", periodo: "semana" }, { hoy: HOY }, ["as2"]],
  ["registros sin carpeta: también los que no cuelgan de nada", { de: "registros", clase: "gasto" }, {}, ["g1"]],
  ["registros con carpeta: los sin nodo no entran", { de: "registros", clase: "gasto", carpeta: "a0" }, {}, []],
  ["registros filtrados por valor y por su otro",
    { de: "registros", clase: "gasto", filtro: [{ campo: "Valor", op: "mayor", valor: 1000 }, { campo: "Otro", op: "es", valor: "proyecto vacio" }] }, {}, ["g1"]],
  ["registros filtrados por sus props", { de: "registros", clase: "habito", periodo: "mes", filtro: [{ campo: "nota", op: "contiene", valor: "nodo" }] }, { hoy: HOY }, ["h2"]],
  ["registros que no se trajeron enteros avisan", { de: "registros", clase: "habito" }, {}, { ids: ["h2", "h1"], avisos: 1 }],
  ["un período dentro de lo traído no avisa", { de: "registros", clase: "habito", periodo: "mes" }, { hoy: HOY }, ["h2", "h1"]],
  ["un período antes de lo traído avisa", { de: "registros", clase: "habito", periodo: { desde: "2026-01-01" } }, {}, { ids: ["h2", "h1"], avisos: 1 }],

  ["receta mala", { de: "otra" }, {}, { error: "datos.de" }],
  ["filtro mal escrito", { filtro: [{ campo: "x", op: "mayor", valor: "dos" }] }, {}, { error: "necesita un número" }],
  ["una carpeta que ya no está", { carpeta: "zzz" }, {}, { error: "ya no está" }],
  ["la carpeta abierta ya no está", { carpeta: "aqui" }, { aqui: "zzz" }, { error: "ya no está" }],
  ["un período relativo sin hoy", { periodo: "semana" }, {}, { error: "qué día es hoy" }],
  ["de hoy en adelante sin hoy", { periodo: "desde_hoy" }, {}, { error: "qué día es hoy" }],
  ["un período relativo con un hoy raro", { periodo: "hoy" }, { hoy: "mañana" }, { error: "qué día es hoy" }],
  ["solo no va con registros", { de: "registros", clase: "habito", solo: "carpetas" }, {}, { error: "datos.solo" }],
];
