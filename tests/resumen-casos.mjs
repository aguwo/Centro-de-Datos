// Paso 261: un centro de datos chico para probar los resúmenes (docs/js/resumen.js y su copia del MCP). Lo usan
// resumen.test.mjs (que cada caso dé lo esperado) y resumen.test.ts (que las dos copias respondan igual).
// Hoy es martes 8 de diciembre de 2026.
export const HOY = "2026-12-08";

const TIPOS = [
  { clave: "area", nombre: "Área", orden: 0, contiene: ["*"], propiedades: [] },
  { clave: "proyecto", nombre: "Proyecto", orden: 1, contiene: ["*"], propiedades: [{ clave: "estado", nombre: "Estado", tipo: "estado" }] },
  { clave: "ramo", nombre: "Ramo", orden: 1, contiene: ["*"], propiedades: [{ clave: "asistencia_minima", nombre: "Asistencia mínima", tipo: "numero" }] },
  { clave: "carpeta", nombre: "Carpeta", orden: 1, contiene: ["*"], propiedades: [] },
  { clave: "tarea", nombre: "Tarea", orden: 2, contiene: null, propiedades: [{ clave: "estado", nombre: "Estado", tipo: "estado" }, { clave: "horas", nombre: "Horas", tipo: "numero" }] },
  { clave: "evento", nombre: "Evento", orden: 3, contiene: null,
    propiedades: [{ clave: "nota", nombre: "Nota", tipo: "numero" }, { clave: "peso", nombre: "Peso", tipo: "numero" }] },
];
const de = (clave) => ({ clave, nombre: TIPOS.find((t) => t.clave === clave).nombre });
export const nodo = (id, titulo, clave, padre_id = null, mas = {}) => ({ id, titulo, tipos: de(clave), padre_id, estado: null, fecha: null, props: {}, ...mas });

const NODOS = [
  nodo("u", "Universidad", "area"),
  // Un ramo con su asistencia mínima propia (80), evaluaciones (una en una subcarpeta) y una clase que se repite.
  nodo("r1", "Cálculo", "ramo", "u", { props: { asistencia_minima: 80 } }),
  nodo("c1", "Certamen 1", "evento", "r1", { fecha: "2026-10-01", props: { nota: 6, peso: 30 } }),
  nodo("c2", "Certamen 2", "evento", "r1", { fecha: "2026-11-05", props: { nota: 5, peso: 30 } }),
  nodo("c3", "Certamen 3", "evento", "r1", { fecha: "2026-12-15T13:00:00Z", props: { peso: 40 } }),
  nodo("g1", "Guía", "evento", "r1", { fecha: "2026-09-10", props: { nota: 3, peso: 0 } }),
  nodo("clase", "Clase", "evento", "r1", { fecha: "2026-09-02", props: { repite: "Cada semana" } }),
  nodo("k1", "Unidad 1", "carpeta", "r1"),
  nodo("c4", "Control", "evento", "k1", { fecha: "2026-12-09", props: { peso: 0 } }),
  // Un ramo sin asistencia mínima propia, con una evaluación sin ponderación y un 70 por un 7,0.
  nodo("r2", "Física", "ramo", "u"),
  nodo("f1", "Prueba 1", "evento", "r2", { fecha: "2026-10-10", props: { nota: 6 } }),
  nodo("f2", "Prueba 2", "evento", "r2", { fecha: "2026-11-10", props: { nota: 4, peso: 50 } }),
  nodo("f3", "Prueba 3", "evento", "r2", { fecha: "2026-11-20", props: { nota: 70, peso: 50 } }),
  // Un ramo vacío.
  nodo("r3", "Arte", "ramo", "u"),
  // Un proyecto con tareas hechas y por hacer, una dentro de una subcarpeta.
  nodo("p1", "Casa", "proyecto", "u", { estado: "En curso" }),
  nodo("t1", "Pintar", "tarea", "p1", { estado: "Hecho", props: { horas: 3 } }),
  nodo("t2", "Comprar", "tarea", "p1", { estado: "Por hacer", props: { horas: 1.5 }, fecha: "2026-12-12" }),
  nodo("k2", "Jardín", "carpeta", "p1"),
  nodo("t3", "Podar", "tarea", "k2", { estado: "Hecho", props: { horas: "2" }, fecha: "2026-12-30" }),
  nodo("p2", "Vacío", "proyecto", "u"),
  nodo("x", "Algo de otra persona", "tarea", "p1", { estado: "Hecho" }),
];
const CONEXIONES = [
  { origen_id: "t1", relacion: "depende_de", destino_id: "t2" },
  { origen_id: "t1", relacion: "depende_de", destino_id: "t3" },
  { origen_id: "t3", relacion: "depende_de", destino_id: "t2" },
  { origen_id: "t2", relacion: "relacionado_con", destino_id: "t3" },
];
const as = (id, nodo_id, valor, fecha) => ({ id, fecha, clase: "asistencia", titulo: null, valor, unidad: null, nodo_id, otro_id: null, props: {} });
const REGISTROS = [
  as("a1", "r1", 1, "2026-09-02"), as("a2", "r1", 0, "2026-09-09"), as("a3", "r1", "1", "2026-09-16"), as("a4", "r1", 1, "2026-09-23"),
  ...Array.from({ length: 10 }, (_, i) => as("b" + i, "r2", i < 8 ? 1 : 0, "2026-10-" + String(i + 1).padStart(2, "0"))),
  { id: "h", fecha: "2026-12-01", clase: "habito", titulo: null, valor: 1, unidad: null, nodo_id: "r1", otro_id: null, props: {} },
];

// Como la arma base.js: tipo (Map), nodos (tus listas), todos, conexiones y registros.
export function fuente() {
  // Cada llamada trae nodos propios: una prueba que cambia uno no toca a las demás.
  const nodos = NODOS.map((n) => ({ ...n, props: { ...n.props } }));
  return { tipo: new Map(TIPOS.map((t) => [t.clave, t])), nodos, todos: [...nodos], conexiones: [...CONEXIONES], registros: [...REGISTROS] };
}
// Un ramo con muchas evaluaciones y asistencias, para probar que no se pone lento.
export function fuenteGrande(evaluaciones = 600, ramos = 30) {
  const f = fuente();
  for (let r = 0; r < ramos; r++) {
    f.nodos.push(nodo("R" + r, "Ramo " + r, "ramo", "u", { props: { asistencia_minima: 75 } }));
    for (let i = 0; i < evaluaciones / ramos * (r === 0 ? ramos : 1); i++) {
      f.nodos.push(nodo(`E${r}_${i}`, `Eval ${i}`, "evento", i % 5 ? "R" + r : "R" + r, { fecha: "2026-12-" + String(1 + (i % 28)).padStart(2, "0"), props: i % 3 ? { nota: 1 + (i % 7), peso: 1 + (i % 4) } : { peso: 2 } }));
      f.registros.push(as(`A${r}_${i}`, "R" + r, i % 4 ? 1 : 0, "2026-11-01"));
    }
  }
  f.todos = [...f.nodos];
  return f;
}
export const NODO = Object.fromEntries(NODOS.map((n) => [n.id, n]));
// El nodo de esa fuente (no el de NODO): así se ve lo que la prueba le cambió.
export const en = (f, id) => f.nodos.find((n) => n.id === id);
