// Paso 248: lo que una vista de carpeta guarda (pestañas, chips y la tabla) y la vista de fábrica.
import { test } from "node:test";
import assert from "node:assert/strict";
import { limpiarSecciones, recetaDe, conCambio, sumarNuevas, sinMarca, filtrosDe, alternarFiltro, nombreDeCondicion, vistaDeFabrica, llaveDePagina, idsDePaginas } from "../docs/js/vista-carpeta.js";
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
