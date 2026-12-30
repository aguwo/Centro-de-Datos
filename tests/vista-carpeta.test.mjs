// Paso 248: lo que una vista de carpeta guarda (pestañas, chips y la tabla) y la vista de fábrica.
import { test } from "node:test";
import assert from "node:assert/strict";
import { contarCambios, limpiarSecciones, recetaDe, conCambio, sumarNuevas, sinMarca, filtrosDe, alternarFiltro, nombreDeCondicion, vistaDeFabrica, llaveDePagina, idsDePaginas, caminoDePagina, paraFiltrar, operadoresDe, condicionDe } from "../docs/js/vista-carpeta.js";
import { validarReceta } from "../docs/js/receta.js";

const base = { muestra: "tipo:tarea", como: "tabla" };

test("lo guardado antes del paso 248 se lee igual", () => {
  const vieja = [{ muestra: "carpetas", como: "tarjetas" }, { muestra: "archivos", como: "lista" }];
  assert.deepEqual(limpiarSecciones(vieja), vieja);
  // Una muestra que ya no se entiende se conserva (el editor la muestra «(ya no está)»); una manera que no existe, no.
  assert.deepEqual(limpiarSecciones([{ muestra: "otra", como: "lista" }, { muestra: "todo", como: "inventada" }, null]), [{ muestra: "otra", como: "lista" }]);
  assert.deepEqual(limpiarSecciones("nada"), []);
});

test("el orden, los grupos, los totales y los chips se guardan con la sección", () => {
  const s = { ...base, periodo: "mes", filtro: [{ campo: "estado", op: "es", valor: "En curso" }], calculo: { que: "total", campo: "horas" },
    tabla: { orden: { col: "fecha", al: -1 }, agrupar: "estado", calculos: { horas: "promedio", fecha: "" } } };
  assert.deepEqual(limpiarSecciones(JSON.parse(JSON.stringify([s]))), [s]);
  const r = recetaDe(s);
  assert.ok(validarReceta(r).ok);
  assert.equal(r.datos.periodo, "mes");
  assert.deepEqual(r.datos.filtro, s.filtro);
  assert.deepEqual(r.calcular, s.calculo);
});

test("de lo guardado, lo que no se entiende se salta sin perder la sección", () => {
  const [s] = limpiarSecciones([{ ...base, periodo: "siglo", filtro: "x", calculo: { que: "magia" }, color: "rojo",
    tabla: { orden: { col: "fecha", al: 7 }, agrupar: 3, calculos: { horas: "magia" } } }]);
  assert.deepEqual(s, base);
});

test("un cambio vacío quita la clave y no toca las otras secciones", () => {
  const dos = [{ ...base, periodo: "mes" }, base];
  assert.deepEqual(conCambio(dos, 0, { periodo: null }), [base, base]);
  assert.deepEqual(conCambio(dos, 1, { filtro: [] }), dos);
  assert.deepEqual(conCambio(dos, 1, { como: "lista" })[1], { ...base, como: "lista" });
});

test("el filtro: una condición por columna; tocar la puesta la quita", () => {
  const estado = filtrosDe({ clave: "estado", tipo: "estado" });
  const [si, no] = filtrosDe({ clave: "activa", tipo: "booleano" });
  assert.equal(estado.length, 5);
  assert.deepEqual(filtrosDe({ clave: "horas", tipo: "numero" }), []);
  let f = alternarFiltro(undefined, estado[1]);
  f = alternarFiltro(f, no);
  f = alternarFiltro(f, estado[2]);
  assert.deepEqual(f, [no, estado[2]]);
  assert.deepEqual(alternarFiltro(f, estado[2]), [no]);
  assert.equal(nombreDeCondicion(si, "Activa"), "Activa: Sí");
  assert.equal(nombreDeCondicion(no, "Activa"), "Activa: No");
  assert.equal(nombreDeCondicion(estado[2], "Estado"), "Estado: En curso");
  // Paso 259: en palabras, no con el nombre del operador.
  assert.equal(nombreDeCondicion({ campo: "repite", op: "vacio" }, "Se repite"), "Se repite: vacío");
  assert.equal(nombreDeCondicion({ campo: "nota", op: "con_valor" }, "Nota"), "Nota: con valor");
  assert.equal(nombreDeCondicion({ campo: "Estado", op: "no_es", valor: "Hecho" }, "Estado"), "Estado no es Hecho");
  assert.equal(nombreDeCondicion({ campo: "semestre", op: "ultimo" }, "Semestre"), "Semestre: el último");
});

test("la vista de fábrica: carpetas primero y cada categoría a su manera", () => {
  const v = vistaDeFabrica({ carpetas: true, categorias: ["tarea", "evento", "mi_cosa", "constructor"] });
  assert.deepEqual(v.map((s) => s.como), ["tarjetas", "tablero", "calendario", "lista", "lista"]);
  assert.deepEqual(limpiarSecciones(v), v);
  assert.equal(vistaDeFabrica({ carpetas: false, categorias: [] }), null);
});

test("una vista nacida de la de fábrica suma lo que aparece después; la armada en el editor, no", () => {
  const guardadas = [{ muestra: "tipo:tarea", como: "lista", fabrica: true }];
  assert.deepEqual(limpiarSecciones(guardadas), guardadas);
  const fabrica = vistaDeFabrica({ carpetas: true, categorias: ["tarea", "nota"] });
  const todo = sumarNuevas(guardadas, fabrica);
  assert.deepEqual(todo.map((s) => [s.muestra, s.como]), [["tipo:tarea", "lista"], ["carpetas", "tarjetas"], ["tipo:nota", "tarjetas"]]);
  assert.ok(todo.every((s) => s.fabrica));
  assert.deepEqual(sumarNuevas(sinMarca(guardadas), fabrica), sinMarca(guardadas));
});

test("las páginas salen de sus propias filas; la vista de la carpeta no cuenta como página", () => {
  const d = new Map([[llaveDePagina("a"), []], ["carpeta:b", []], ["hoy", []], ["apartado:pagina", []]]);
  assert.deepEqual(idsDePaginas(d), ["a"]);
});

// ---------- Paso 258 (B4a): la Universidad de recetas ----------
import { consultar } from "../docs/js/consulta.js";

test("una sección puede quedarse con una categoría y tener título propio", () => {
  const s = { muestra: "carpeta:r1", categoria: "tarea", como: "lista", titulo: "Tareas de Cálculo" };
  assert.deepEqual(limpiarSecciones([s]), [s]);
  const r = recetaDe(s);
  assert.ok(validarReceta(r).ok);
  assert.deepEqual([r.datos.carpeta, r.datos.profundidad, r.datos.categoria, r.titulo], ["r1", "todo", "tarea", "Tareas de Cálculo"]);
  // En la carpeta abierta no cambia la profundidad de la muestra.
  assert.equal(recetaDe({ muestra: "carpetas", como: "lista", categoria: "ramo" }).datos.profundidad, "directo");
  // Lo que no sirve se salta sin perder la sección.
  assert.deepEqual(limpiarSecciones([{ ...s, categoria: 3, titulo: "x".repeat(500) }]), [{ muestra: "carpeta:r1", como: "lista" }]);
  assert.deepEqual(limpiarSecciones([{ ...base, periodo: "desde_hoy" }]), [{ ...base, periodo: "desde_hoy" }]);
});

const ramo = (id, titulo, semestre) => ({ id, titulo, clave: "ramo", props: semestre ? { semestre } : {} });

test("una carpeta con ramos adentro: ramos del último semestre, lo que viene, evaluaciones y tareas de cada ramo", () => {
  const adentro = [ramo("r0", "Álgebra", "2026-1"), ramo("r1", "Cálculo", "2026-2"), { id: "x", titulo: "Otra", clave: "area", props: {} }, ramo("r2", "Física", "2026-2")];
  const v = vistaDeFabrica({ carpetas: true, categorias: ["tarea", "evento"], clave: "area", adentro });
  assert.deepEqual(v.slice(0, 5).map((s) => s.titulo), ["Tus ramos", "Lo que viene", "Próximas evaluaciones", "Tareas de Cálculo", "Tareas de Física"]);
  // Después, lo de siempre sin tareas ni eventos (ya salen arriba): la carpeta no pierde sus otras secciones.
  assert.deepEqual(v.slice(5), vistaDeFabrica({ carpetas: true, categorias: [] }));
  assert.deepEqual(limpiarSecciones(v), v); // se guarda tal cual
  for (const s of v) assert.ok(validarReceta(recetaDe(s)).ok, s.titulo);
  // «Tus ramos» no fija el semestre: lo elige la consulta con «el último».
  assert.deepEqual(v[0].filtro, [{ campo: "semestre", op: "ultimo" }]);
  // Semestres que no son texto ordenable al revés: 2026-10 va después de 2026-9.
  const tareas = (adentro) => vistaDeFabrica({ categorias: [], clave: "area", adentro }).filter((s) => s.categoria === "tarea").map((s) => s.titulo);
  assert.deepEqual(tareas([ramo("a", "A", "2026-9"), ramo("b", "B", "2026-10")]), ["Tareas de B"]);
  // Igual que el filtro «el último» de consulta.js: números como números y sin mayúsculas.
  assert.deepEqual(tareas([ramo("a", "A", "1,9"), ramo("b", "B", "1,10")]), ["Tareas de A"]);
  assert.deepEqual(tareas([ramo("a", "A", "2026-II"), ramo("b", "B", "2026-ii")]), ["Tareas de A", "Tareas de B"]);
  // Ramos sin semestre: sin tareas por ramo, pero sigue siendo la vista de ramos.
  assert.deepEqual(tareas([ramo("a", "A")]), []);
  assert.equal(vistaDeFabrica({ categorias: [], clave: "area", adentro: [ramo("a", "A")] })[0].titulo, "Tus ramos");
  // Sin ramos adentro, la de siempre (con o sin clave).
  assert.deepEqual(vistaDeFabrica({ carpetas: true, categorias: ["tarea"], clave: "area", adentro: [] }), vistaDeFabrica({ carpetas: true, categorias: ["tarea"] }));
});

test("un ramo se abre con su cabecera, evaluaciones, tareas, syllabus y lo demás; manda aunque tenga ramos adentro", () => {
  const v = vistaDeFabrica({ carpetas: true, categorias: ["tarea", "evento", "nota"], clave: "ramo", adentro: [ramo("r9", "Otro", "2026-2")] });
  assert.deepEqual(v.slice(0, 5).map((s) => [s.muestra, s.como, s.titulo]), [
    ["esta", "cabecera", "El ramo"], ["tipo:evento", "tabla", "Evaluaciones"], ["tipo:tarea", "lista", "Tareas"], ["esta", "marcas", "Asistencia"], ["esta", "notas", "Syllabus"]]);
  assert.ok(!v.slice(5).some((s) => s.muestra === "tipo:tarea" || s.muestra === "tipo:evento"), "tareas y eventos no se repiten");
  assert.deepEqual(limpiarSecciones(v), v);
  for (const s of v) assert.ok(validarReceta(recetaDe(s)).ok, s.titulo);
  // Una clave que no es fábrica (ni algo heredado de Object) da la de siempre.
  for (const clave of ["area", "toString", "__proto__"]) assert.deepEqual(vistaDeFabrica({ categorias: ["tarea"], clave }), vistaDeFabrica({ categorias: ["tarea"] }));
});

test("caminoDePagina: de la página más cercana hasta la carpeta, o null", () => {
  const padres = { p: null, a: "p", b: "a", q: "b", c: "q", suelta: null, x: "suelta", ciclo1: "ciclo2", ciclo2: "ciclo1" };
  const paginas = new Set(["p", "q"]);
  const camino = (id) => caminoDePagina(id, { padreDe: (x) => padres[x] ?? null, esPagina: (x) => paginas.has(x) });
  assert.deepEqual(camino("p"), ["p"]);
  assert.deepEqual(camino("b"), ["p", "a", "b"]);
  assert.deepEqual(camino("c"), ["q", "c"]); // la página más cercana
  assert.equal(camino("x"), null);
  assert.equal(camino("ciclo1"), null); // no se cuelga
});

// Lo mismo que cuenta la Universidad de antes (universidad.js) en un centro chico, con todo lo que la hace distinta.
test("la Universidad de recetas cuenta lo mismo que la de antes", () => {
  const HOY = "2026-12-08";
  const TIPOS = [["area", ["*"]], ["ramo", ["*"]], ["tarea", null], ["evento", null], ["nota", null]]
    .map(([clave, contiene], orden) => ({ clave, nombre: clave, orden, contiene, propiedades: [] }));
  const nodo = (id, clave, padre_id, mas = {}) => ({ id, titulo: id, tipos: { clave, nombre: clave }, padre_id, estado: null, fecha: null, props: {}, ...mas });
  const NODOS = [
    nodo("u", "area", null),
    nodo("r1", "ramo", "u", { props: { semestre: "2026-2" } }),
    nodo("r2", "ramo", "u", { props: { semestre: "2026-2" } }),
    nodo("viejo", "ramo", "u", { props: { semestre: "2026-1" } }),
    nodo("unidad", "area", "r2"), // las cosas de un ramo pueden estar más adentro
    nodo("clase", "evento", "r1", { fecha: "2026-09-01", props: { repite: "Cada semana" } }),
    nodo("c1", "evento", "r1", { fecha: "2026-12-10" }),
    nodo("c2", "evento", "unidad", { fecha: "2026-12-15" }),
    nodo("c3", "evento", "r1", { fecha: "2026-12-09", props: { nota: 5.5 } }), // ya tiene nota
    nodo("c4", "evento", "r1", { fecha: "2026-11-20" }), // pasó, sin nota
    nodo("e5", "evento", "viejo", { fecha: "2026-12-11" }),
    nodo("t1", "tarea", "r1", { fecha: "2026-12-12", estado: "Por hacer" }),
    nodo("t2", "tarea", "r1", { fecha: "2026-12-01", estado: "En curso" }), // atrasada
    nodo("t3", "tarea", "r2", { fecha: "2026-12-13", estado: "Hecho" }),
    nodo("t4", "tarea", "unidad", { estado: "Inbox", fecha: "2026-12-14" }),
    nodo("t5", "tarea", "unidad", { estado: "Por hacer" }), // sin fecha
    nodo("t6", "tarea", "viejo", { fecha: "2026-12-12", estado: "Por hacer" }),
  ];
  const fuente = { tipo: new Map(TIPOS.map((t) => [t.clave, t])), nodos: NODOS, todos: NODOS, conexiones: [], registros: [] };
  const adentro = NODOS.filter((n) => n.padre_id).map((n) => ({ id: n.id, titulo: n.titulo, clave: n.tipos.clave, props: n.props }))
    .filter((n) => n.clave === "ramo" || n.clave === "area");
  const v = vistaDeFabrica({ carpetas: true, categorias: [], clave: "area", adentro });
  const ids = (s) => {
    const r = consultar(recetaDe(s).datos, fuente, { hoy: HOY, aqui: "u" });
    assert.ok(r.ok, r.errores?.join(" "));
    return r.filas.map((f) => f.id).sort();
  };
  const [ramos, viene, evaluaciones, tareas1, tareas2] = v.map(ids);
  assert.deepEqual(ramos, ["r1", "r2"]);
  // Como allá: evaluaciones sin nota desde hoy y tareas pendientes con fecha. Distinto: la atrasada (t2) no está
  // (sí en las tareas de su ramo), y aquí sale lo del ramo viejo (e5, t6) que está en la misma carpeta.
  assert.deepEqual(viene, ["c1", "c2", "e5", "t1", "t6"]);
  assert.deepEqual(evaluaciones, ["c1", "c2", "e5"]);
  assert.deepEqual(tareas1, ["t1", "t2"]);
  assert.deepEqual(tareas2, ["t5"]);
});

test("paso 265: las condiciones de «Mostrar solo» son recetas válidas y se vuelven a leer", () => {
  const cols = [{ clave: "_titulo", tipo: "titulo" }, { clave: "_categoria", tipo: "texto" }, { clave: "nota", tipo: "numero" }, { clave: "fecha", tipo: "fecha" }, { clave: "listo", tipo: "booleano" }, { clave: "_res:x", tipo: "numero" }];
  assert.deepEqual(paraFiltrar(cols).map((c) => c.clave), ["_titulo", "nota", "fecha", "listo"]);
  const filtro = paraFiltrar(cols).flatMap((c) => operadoresDe(c).map(([op]) => condicionDe(c, op, c.tipo === "fecha" ? "2026-12-09" : "5")));
  for (const c of filtro) {
    const [leida] = limpiarSecciones([{ muestra: "todo", como: "lista", filtro: [c] }]);
    assert.deepEqual(leida.filtro, [c], JSON.stringify(c));
  }
  assert.equal(condicionDe(cols[2], "mayor", "4,5").valor, 4.5);
  assert.equal(condicionDe(cols[2], "mayor", "abc"), null);
  assert.equal(condicionDe(cols[0], "contiene", "  "), null);
});

test("paso 265: filtrar por el nombre y por un número encuentra lo que dice", () => {
  const nodos = [{ id: "a", titulo: "Prueba uno", props: { nota: 6 }, tipos: { clave: "evento" } }, { id: "b", titulo: "Control", props: { nota: 3 }, tipos: { clave: "evento" } }];
  const ids = (c) => consultar({ de: "cosas", filtro: [c] }, { nodos, tipos: [], conexiones: [] }, { hoy: "2026-12-09" }).filas.map((f) => f.id);
  assert.deepEqual(ids(condicionDe({ clave: "_titulo", tipo: "titulo" }, "contiene", "prueba")), ["a"]);
  assert.deepEqual(ids(condicionDe({ clave: "nota", tipo: "numero" }, "menor", "4")), ["b"]);
});

test("paso 277: a una página de ramo ya guardada se le suma Asistencia, y cambiar la forma de otro bloque «esta» no lo repite", () => {
  const fab = [{ muestra: "esta", como: "cabecera" }, { muestra: "esta", como: "marcas" }, { muestra: "esta", como: "notas" }];
  const vieja = [{ muestra: "esta", como: "cabecera", fabrica: true }, { muestra: "esta", como: "notas", fabrica: true }];
  assert.deepEqual(sumarNuevas(vieja, fab).map((s) => s.como), ["cabecera", "notas", "marcas"]);
  const cambiada = [{ muestra: "esta", como: "cabecera", fabrica: true }, { muestra: "esta", como: "tarjetas", fabrica: true }, { muestra: "esta", como: "marcas", fabrica: true }];
  assert.equal(sumarNuevas(cambiada, fab).length, 3);
});

test("el sello de una vista vale hasta que esa vista cambia otra vez (paso 294)", () => {
  const cambios = contarCambios();
  cambios.anotar("carpeta:a");
  const sigueIgual = cambios.sello("carpeta:a");
  cambios.anotar("carpeta:b");
  assert.equal(sigueIgual(), true);
  cambios.anotar("carpeta:a");
  assert.equal(sigueIgual(), false);
});

test("los bloques de la carpeta: una convertida parte con ellos, un ramo no, y no se mezclan con las formas", async () => {
  const { fabricaConBloques, conMarca, MARCA, sumarNuevas, BLOQUES_DE_CARPETA } = await import("../docs/js/vista-carpeta.js");
  assert.ok(conMarca(MARCA) && !conMarca([]) && !conMarca(undefined));
  const fabrica = fabricaConBloques({ clave: "proyecto" });
  assert.deepEqual(fabrica.map((s) => s.programado), BLOQUES_DE_CARPETA);
  assert.equal(fabricaConBloques({ clave: "ramo" }), null);
  assert.equal(fabricaConBloques({ clave: "area", adentro: [{ clave: "ramo" }] }), null);
  const puestas = fabrica.map((s) => ({ ...s, fabrica: true })), receta = [{ muestra: "carpetas", como: "tarjetas", fabrica: true }];
  assert.equal(sumarNuevas(puestas, fabrica).length, fabrica.length);
  assert.equal(sumarNuevas(receta, fabrica).length, 1);
  // Una vista de antes con un bloque propio sigue sumando lo nuevo.
  assert.equal(sumarNuevas([...receta, { programado: "otro", fabrica: true }], [{ muestra: "carpetas", como: "tarjetas" }, { muestra: "tipo:nota", como: "lista" }]).length, 3);
  assert.equal(sumarNuevas(puestas, [{ muestra: "carpetas", como: "tarjetas" }]).length, fabrica.length);
});
