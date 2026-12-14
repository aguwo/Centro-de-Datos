// Paso 242: casos de recetas que usan tests/receta.test.mjs (qué responde) y tests/receta.test.ts (que la web y el
// MCP respondan igual). Cada caso: [nombre, receta, ¿válida?].
const base = { datos: { de: "cosas", carpeta: "aqui" }, como: "lista" };
const con = (extra) => ({ ...base, ...extra });
const conDatos = (extra) => ({ ...base, datos: { ...base.datos, ...extra } });
const cond = (i) => ({ campo: "estado", op: "es", valor: "Hecho " + i });
const largo = (n) => "a".repeat(n);

export const COMOS = ["lista", "tabla", "tablero", "calendario", "tarjetas", "fila", "grafico", "numero", "anillo", "cabecera", "notas", "marcas"];

export const CASOS = [
  // Cada manera de verse
  ...COMOS.map((como) => [`como ${como}`, con({ como }), true]),
  ["como desconocido", con({ como: "mosaico" }), false],
  ["sin como", { datos: base.datos }, false],
  ["sin datos", { como: "lista" }, false],
  ["no es objeto", "lista", false],
  ["nada", null, false],
  ["una lista", [base], false],
  // Claves que no están en la lista cerrada
  ["clave desconocida arriba", con({ color: "rojo" }), false],
  ["clave desconocida en datos", conDatos({ sql: "select 1" }), false],
  ["__proto__ en la receta", JSON.parse('{"datos":{"de":"cosas"},"como":"lista","__proto__":{"x":1}}'), false],
  ["como «constructor»", con({ como: "constructor" }), false],
  // Una receta completa
  ["completa", {
    id: "gastos-del-mes", titulo: "Gastos del mes",
    datos: { de: "registros", clase: "gasto", periodo: "mes", filtro: [{ campo: "categoria", op: "es", valor: "Comida" }] },
    como: "numero", calcular: { que: "total", campo: "valor" },
    version: 2, origen: "paquete:finanzas", autor: "martita", necesita: ["correo"],
    entradas: [{ clave: "cuenta", tipo: "categoria", pregunta: "¿De qué cuenta?", defecto: "cuenta" }, { clave: "meta", tipo: "numero", defecto: 200000 }],
  }, true],
  // datos
  ["registros sin clase", conDatos({ de: "registros" }), false],
  ["registros con clase rara", conDatos({ de: "registros", clase: "deuda" }), false],
  ["clase con cosas", conDatos({ clase: "gasto" }), false],
  ["de raro", conDatos({ de: "personas" }), false],
  ["profundidad todo", conDatos({ profundidad: "todo", solo: "archivos" }), true],
  ["profundidad rara", conDatos({ profundidad: "infinita" }), false],
  ["solo raro", conDatos({ solo: "notas" }), false],
  ["carpeta vacía", conDatos({ carpeta: "  " }), false],
  ["categoría numérica", conDatos({ categoria: 3 }), false],
  ["período hoy", conDatos({ periodo: "hoy" }), true],
  ["período de hoy en adelante", conDatos({ periodo: "desde_hoy" }), true],
  ["período rango", conDatos({ periodo: { desde: "2026-12-01", hasta: "2026-12-31" } }), true],
  ["período solo desde", conDatos({ periodo: { desde: "2026-12-01" } }), true],
  ["período al revés", conDatos({ periodo: { desde: "2026-12-31", hasta: "2026-12-01" } }), false],
  ["período día malo", conDatos({ periodo: { desde: "2026-13-45" } }), false],
  ["31 de febrero", conDatos({ periodo: { desde: "2026-02-31" } }), false],
  ["29 de febrero sin bisiesto", conDatos({ periodo: { hasta: "2025-02-29" } }), false],
  ["29 de febrero bisiesto", conDatos({ periodo: { hasta: "2024-02-29" } }), true],
  ["período vacío", conDatos({ periodo: {} }), false],
  ["período raro", conDatos({ periodo: "siglo" }), false],
  // Filtro
  ["filtro con todos los op", conDatos({ filtro: [
    { campo: "estado", op: "es", valor: "Hecho" }, { campo: "estado", op: "no_es", valor: "Hecho" }, { campo: "kilos", op: "mayor", valor: 3 },
    { campo: "kilos", op: "menor", valor: 3 }, { campo: "fecha", op: "desde", valor: "2026-12-01" }, { campo: "fecha", op: "hasta", valor: "2026-12-31" },
    { campo: "titulo", op: "contiene", valor: "" }, { campo: "fecha", op: "vacio" }, { campo: "fecha", op: "con_valor" },
    { campo: "listo", op: "es", valor: true }, { campo: "padre", op: "es", valor: null }] }), true],
  ["filtro no es lista", conDatos({ filtro: { campo: "estado" } }), false],
  ["el último (paso 259)", conDatos({ filtro: [{ campo: "semestre", op: "ultimo" }] }), true],
  ["el último con valor", conDatos({ filtro: [{ campo: "semestre", op: "ultimo", valor: "2026-2" }] }), false],
  ["solo esta (paso 259)", conDatos({ solo: "esta" }), true],
  ["condición sin valor", conDatos({ filtro: [{ campo: "estado", op: "es" }] }), false],
  ["vacio con valor", conDatos({ filtro: [{ campo: "estado", op: "vacio", valor: 1 }] }), false],
  ["op raro", conDatos({ filtro: [{ campo: "estado", op: "like", valor: "%" }] }), false],
  ["valor objeto", conDatos({ filtro: [{ campo: "estado", op: "es", valor: { a: 1 } }] }), false],
  ["desde con texto", conDatos({ filtro: [{ campo: "fecha", op: "desde", valor: "mañana" }] }), false],
  ["hasta con sí/no", conDatos({ filtro: [{ campo: "fecha", op: "hasta", valor: true }] }), false],
  ["mayor con texto", conDatos({ filtro: [{ campo: "kilos", op: "mayor", valor: "3" }] }), false],
  ["filtro con hueco", conDatos({ filtro: [, { campo: "a", op: "vacio" }] }), false],
  ["valor NaN", conDatos({ filtro: [{ campo: "kilos", op: "mayor", valor: Number.NaN }] }), false],
  ["condición con clave extra", conDatos({ filtro: [{ campo: "estado", op: "es", valor: "x", o: true }] }), false],
  // calcular
  ["cuántos sin campo", con({ calcular: { que: "cuantos" } }), true],
  ["días que faltan", con({ calcular: { que: "dias_que_faltan", campo: "fecha" } }), true],
  ["días que faltan sin campo", con({ calcular: { que: "dias_que_faltan" } }), false],
  ["de: null", conDatos({ de: null }), false],
  ["porcentaje", con({ calcular: { que: "porcentaje", campo: "listo" } }), true],
  ["total sin campo", con({ calcular: { que: "total" } }), false],
  ["cálculo raro", con({ calcular: { que: "mediana", campo: "kilos" } }), false],
  ["fórmula", con({ calcular: { que: "formula", formula: 'prop("Kilos") * 2' } }), true],
  ["fórmula que falta", con({ calcular: { que: "formula" } }), false],
  ["fórmula sin que: formula", con({ calcular: { que: "total", campo: "kilos", formula: "1" } }), false],
  // Metadatos
  ["version 0", con({ version: 0 }), false],
  ["version 1.5", con({ version: 1.5 }), false],
  ["version texto", con({ version: "1" }), false],
  ["origen propia", con({ origen: "propia" }), true],
  ["origen biblioteca", con({ origen: "biblioteca:abc-123" }), true],
  ["origen raro", con({ origen: "internet" }), false],
  ["origen paquete vacío", con({ origen: "paquete:" }), false],
  ["origen con espacio", con({ origen: "paquete:mi paquete" }), false],
  ...["tu", "martita", "claude", "chatgpt", "paquete"].map((autor) => [`autor ${autor}`, con({ autor }), true]),
  ["autor raro", con({ autor: "gemini" }), false],
  ["necesita no lista", con({ necesita: "correo" }), false],
  ["necesita repetido", con({ necesita: ["correo", "correo"] }), false],
  ["necesita conector raro", con({ necesita: ["whatsapp"] }), false],
  ["entradas no lista", con({ entradas: { clave: "a" } }), false],
  ["entrada sin tipo", con({ entradas: [{ clave: "a" }] }), false],
  ["entrada con tipo raro", con({ entradas: [{ clave: "a", tipo: "color" }] }), false],
  ["entrada con clave mala", con({ entradas: [{ clave: "Mi Cuenta", tipo: "categoria" }] }), false],
  ["entradas repetidas", con({ entradas: [{ clave: "a", tipo: "numero" }, { clave: "a", tipo: "dia" }] }), false],
  ["entrada número con defecto texto", con({ entradas: [{ clave: "a", tipo: "numero", defecto: "3" }] }), false],
  ["entrada día con defecto malo", con({ entradas: [{ clave: "a", tipo: "dia", defecto: "mañana" }] }), false],
  ["entrada día que no existe", con({ entradas: [{ clave: "a", tipo: "dia", defecto: "2026-04-31" }] }), false],
  ["entradas con hueco", con({ entradas: [, { clave: "a", tipo: "numero" }] }), false],
  ["entrada día bien", con({ entradas: [{ clave: "a", tipo: "dia", defecto: "2026-12-08" }] }), true],
  ["entrada conector bien", con({ entradas: [{ clave: "a", tipo: "conector", defecto: "correo" }] }), true],
  ["entrada conector raro", con({ entradas: [{ clave: "a", tipo: "conector", defecto: "fax" }] }), false],
  ["id con espacio", con({ id: "mi bloque" }), false],
  ["id bien", con({ id: "bloque_1" }), true],
  ["título vacío", con({ titulo: "" }), false],
  // Topes: justo en el tope pasa; pasado por 1 no
  ["título de 120", con({ titulo: largo(120) }), true],
  ["título de 121", con({ titulo: largo(121) }), false],
  ["campo de 121", conDatos({ filtro: [{ campo: largo(121), op: "vacio" }] }), false],
  ["valor de 121", conDatos({ filtro: [{ campo: "a", op: "es", valor: largo(121) }] }), false],
  ["pregunta de 121", con({ entradas: [{ clave: "a", tipo: "numero", pregunta: largo(121) }] }), false],
  ["20 condiciones", conDatos({ filtro: Array.from({ length: 20 }, (_, i) => cond(i)) }), true],
  ["21 condiciones", conDatos({ filtro: Array.from({ length: 21 }, (_, i) => cond(i)) }), false],
  ["fórmula de 500", con({ calcular: { que: "formula", formula: "1" + "+1".repeat(249) + " " } }), true],
  ["fórmula de 501", con({ calcular: { que: "formula", formula: "1" + "+1".repeat(249) + "  " } }), false],
  ["fórmula que no se entiende", con({ calcular: { que: "formula", formula: 'prop("Kilos") *' } }), false],
  ["fórmula con función desconocida", con({ calcular: { que: "formula", formula: 'eval("1")' } }), false],
  ["20 entradas", con({ entradas: Array.from({ length: 20 }, (_, i) => ({ clave: "e" + i, tipo: "numero" })) }), true],
  ["21 entradas", con({ entradas: Array.from({ length: 21 }, (_, i) => ({ clave: "e" + i, tipo: "numero" })) }), false],
];

// Una receta que pesa exactamente n bytes en JSON. El título queda más largo que 120, pero el peso se revisa
// primero: con n > 8 KB el único error tiene que ser el del peso.
export function recetaDe(n) {
  const r = { ...base, titulo: "" };
  const sin = new TextEncoder().encode(JSON.stringify(r)).length;
  r.titulo = "a".repeat(n - sin);
  return r;
}
