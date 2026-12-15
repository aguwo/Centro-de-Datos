// Paso 246 (B1b): columnas, orden, grupos y totales de la vista tabla.
import { test } from "node:test";
import assert from "node:assert/strict";
import { usarPropias, valorEn, usarResumenes, columnasDe, columnasDeVista, ordenarPor, agrupar, calculosDe, calculoDeSiempre, totalDe, celdasDeFormula, propDe, terminoNuevo, soloElDia } from "../docs/js/tabla.js";
import { PROPIAS, GRUPO, esPropia } from "../docs/js/propias.js";
import { deVistaVieja } from "../docs/js/receta.js";

const tipos = new Map([
  ["tarea", { propiedades: [{ clave: "estado", nombre: "Estado", tipo: "estado" }, { clave: "fecha", nombre: "Fecha", tipo: "fecha" },
    { clave: "horas", nombre: "Horas", tipo: "numero" }, { clave: "prioridad", nombre: "Prioridad", tipo: "seleccion", opciones: ["Alta", "Media", "Baja"] },
    { clave: "lista", nombre: "Lista", tipo: "booleano" }, { clave: "secreto", nombre: "Secreto", tipo: "texto", oculta: true }] }],
  ["nota", { propiedades: [] }],
]);
const tipoDe = (c) => tipos.get(c);
const cosa = (titulo, extra = {}, props = {}, clave = "tarea") => ({ id: titulo, titulo, tipos: { clave, nombre: clave }, props, ...extra });
const regar = cosa("regar", { estado: "Hecho", fecha: "2026-12-10" }, { horas: 2, prioridad: "Baja", lista: true });
const pintar = cosa("pintar", { estado: "Por hacer" }, { horas: 10, prioridad: "Alta" });
const barrer = cosa("barrer", { fecha: "2026-12-09T15:00:00+00:00" });
const cosas = [regar, pintar, barrer];
const cols = columnasDe(cosas, tipoDe);
const col = (clave) => cols.find((c) => c.clave === clave);
const ids = (xs) => xs.map((x) => x.id);

test("con una categoría salen sus propiedades; con varias, solo lo común", () => {
  assert.deepEqual(cols.map((c) => c.clave), ["_titulo", "estado", "fecha", "horas", "prioridad", "lista"]);
  assert.deepEqual(columnasDe([regar, cosa("idea", {}, {}, "nota")], tipoDe).map((c) => c.clave), ["_titulo", "_categoria", "estado", "fecha"]);
  assert.equal(propDe(cosa("idea", {}, {}, "nota"), "estado", tipoDe), undefined); // esa celda no se cambia
});

test("ordena según el tipo y deja lo vacío al final en los dos sentidos", () => {
  assert.deepEqual(ids(ordenarPor(cosas, col("horas"))), ["regar", "pintar", "barrer"]); // 2 antes que 10
  assert.deepEqual(ids(ordenarPor(cosas, col("horas"), -1)), ["pintar", "regar", "barrer"]);
  assert.deepEqual(ids(ordenarPor(cosas, col("prioridad"))), ["pintar", "regar", "barrer"]); // el orden de las opciones
  assert.deepEqual(ids(ordenarPor(cosas, col("estado"))), ["pintar", "regar", "barrer"]);
  assert.deepEqual(ids(ordenarPor(cosas, col("fecha"))), ["barrer", "regar", "pintar"]);
  assert.deepEqual(ids(ordenarPor(cosas, col("_titulo"), -1)), ["regar", "pintar", "barrer"]);
});

test("agrupa en el orden de la columna, sin desordenar lo de adentro", () => {
  assert.deepEqual(agrupar(cosas, col("estado")).map(([g, xs]) => [g, ids(xs)]), [["Por hacer", ["pintar"]], ["Hecho", ["regar"]], ["Sin estado", ["barrer"]]]);
  assert.deepEqual(agrupar(cosas, col("lista")).map(([g, xs]) => [g, ids(xs)]), [["Lista: No", ["pintar", "barrer"]], ["Lista: Sí", ["regar"]]]);
});

test("los totales usan los cálculos de las fórmulas", () => {
  const total = (que, clave) => totalDe(que, col(clave), cosas, tipoDe, "2026-12-08");
  assert.equal(total("total", "horas"), "Total 12");
  assert.equal(total("promedio", "horas"), "Promedio 6");
  assert.equal(total("cuantos", "estado"), "Cuántos 2");
  assert.equal(total("porcentaje", "lista"), "Porcentaje 33 %");
  assert.equal(total("dias_que_faltan", "fecha"), "Faltan 1 día");
  assert.equal(total("", "horas"), "");
  assert.deepEqual(calculosDe(col("_titulo")), []);
  assert.equal(calculoDeSiempre(col("horas")), "total");
  assert.equal(calculoDeSiempre(col("estado")), "");
  assert.equal(calculoDeSiempre(col("horas"), { que: "promedio", campo: "Horas" }), "promedio"); // lo que dice la receta
});

test("una fórmula en la receta es una columna más, con el error en su celda", () => {
  const calculo = { que: "formula", formula: 'prop("Horas") * 2' };
  assert.equal(columnasDe(cosas, tipoDe, calculo).at(-1).clave, "_formula");
  const celdas = celdasDeFormula(calculo.formula, [regar, barrer, cosa("mal", {}, { horas: "mucho" })], tipoDe, "2026-12-08");
  assert.deepEqual([celdas.get("regar"), celdas.get("barrer")], [{ texto: "4", error: false }, { texto: "", error: false }]);
  assert.equal(celdas.get("mal").error, true);
});

test("una vista por carpeta puede ser una tabla", () => {
  assert.equal(deVistaVieja({ muestra: "tipo:tarea", como: "tabla" }).como, "tabla");
});

test("cambiar una fecha corre el término solo si los dos tienen hora", () => {
  const inicio = "2026-12-10T15:00:00+00:00", fin = "2026-12-10T16:30:00+00:00";
  assert.equal(terminoNuevo(inicio, "2026-12-12T18:00:00.000Z", fin), "2026-12-12T19:30:00.000Z"); // la hora nueva vale
  assert.equal(terminoNuevo("2026-12-01", "2026-12-05", "2026-12-20"), undefined); // Inicio y Fin de un proyecto
  assert.equal(terminoNuevo("2026-12-01T00:00:00+00:00", "2026-12-05", fin), undefined);
  assert.equal(terminoNuevo(inicio, null, fin), undefined);
});

test("algo de todo el día no pasa a ser de las 00:00", () => {
  assert.equal(soloElDia("2026-12-10T00:00:00+00:00", "2026-12-21T00:00"), "2026-12-21");
  assert.equal(soloElDia(null, "2026-12-21T00:00"), "2026-12-21");
  assert.equal(soloElDia(null, "2026-12-21T09:00"), null);
  assert.equal(soloElDia("2026-12-10T15:00:00+00:00", "2026-12-21T00:00"), null);
});

// Paso 261: las propiedades de resumen entran a la tabla como columnas «_res:<clave>»: se ordenan, se agrupan y los números las miden.
test("las propiedades de resumen son columnas que se ordenan y se miden como cualquier otra", async () => {
  const { usarResumenes, columnasDe, valorEn, ordenarPor, esDeResumen } = await import("../docs/js/tabla.js");
  const { medir, cifrasDe } = await import("../docs/js/resumenes.js");
  const valores = { a: 5.5, b: 3.2, c: null };
  const defs = [{ clave: "nota", nombre: "Nota", que: "promedio_ponderado" }, { clave: "prox", nombre: "Próxima", que: "proxima" }];
  usarResumenes({ defs: (c) => (c === "ramo" ? defs : []), resultado: (n, clave) => (clave === "nota" ? { valor: valores[n.id], texto: String(valores[n.id]) } : null) });
  try {
    const tipoDe = (c) => ({ nombre: c, propiedades: [] });
    const ramos = ["a", "b", "c"].map((id) => ({ id, titulo: id, props: {}, tipos: { clave: "ramo", nombre: "Ramo" } }));
    const cols = columnasDe(ramos, tipoDe);
    assert.deepEqual(cols.slice(1).map((c) => [c.clave, c.tipo]), [["_res:nota", "numero"], ["_res:prox", "numero"]]);
    assert.equal(esDeResumen("_res:nota"), true);
    assert.equal(esDeResumen("nota"), false);
    assert.equal(valorEn(ramos[0], "_res:nota"), 5.5);
    assert.equal(valorEn(ramos[0], "_res:prox"), null);
    assert.deepEqual(ordenarPor(ramos, cols[1], 1).map((n) => n.id), ["b", "a", "c"]); // lo vacío al final
    assert.deepEqual(ordenarPor(ramos, cols[1], -1).map((n) => n.id), ["a", "b", "c"]);
    // Los números: el promedio de la nota de los ramos. Con varias categorías no hay columnas de resumen (cada una tiene las suyas).
    assert.equal(medir({ que: "promedio", campo: "_res:nota" }, ramos, tipoDe, "2026-12-08"), (5.5 + 3.2) / 2);
    assert.ok(cifrasDe(ramos, cols, tipoDe).some((c) => c.que === "max" && c.campo === "_res:nota"));
    assert.ok(!cifrasDe(ramos, cols, tipoDe).some((c) => c.campo === "_res:prox"));
    const mezcla = [...ramos, { id: "z", titulo: "z", props: {}, tipos: { clave: "tarea", nombre: "Tarea" } }];
    assert.ok(!columnasDe(mezcla, tipoDe).some((c) => c.clave.startsWith("_res:")));
  } finally {
    usarResumenes({ defs: () => [], resultado: () => null });
  }
});

test("paso 265: con varias categorías, las propiedades de cada una se pueden pedir, agrupadas", () => {
  const tipos = { a: { nombre: "Libro", propiedades: [{ clave: "autor", nombre: "Autor", tipo: "texto" }, { clave: "anio", nombre: "Año", tipo: "numero" }] },
    b: { nombre: "Disco", propiedades: [{ clave: "autor", nombre: "Autor", tipo: "texto" }, { clave: "sello", nombre: "Sello", tipo: "texto" }] } };
  const cosas = [{ id: "1", titulo: "x", tipos: { clave: "a" } }, { id: "2", titulo: "y", tipos: { clave: "b" } }];
  const cols = columnasDeVista(cosas, (k) => tipos[k]);
  assert.deepEqual(cols.filter((c) => c.porDefecto).map((c) => c.clave), ["_titulo", "_categoria"]);
  assert.deepEqual(cols.filter((c) => c.grupo && !esPropia(c.clave)).map((c) => [c.grupo, c.clave]), [["Libro", "autor"], ["Libro", "anio"], ["Disco", "sello"]]);
  assert.ok(columnasDeVista([cosas[0]], (k) => tipos[k]).filter((c) => !esPropia(c.clave)).every((c) => c.porDefecto && !c.grupo));
});

test("paso 265: con varias categorías, un resumen que se ve solo en tarjetas se puede esconder", () => {
  usarResumenes({ defs: (k) => (k === "a" ? [{ clave: "nota", nombre: "Nota" }] : []), resultado: () => null });
  const cosas = [{ id: "1", tipos: { clave: "a" } }, { id: "2", tipos: { clave: "b" } }];
  const res = (opciones) => columnasDeVista(cosas, () => ({ propiedades: [] }), opciones).find((c) => c.clave === "_res:nota");
  assert.equal(res({ seVeSola: (c) => c.clave.startsWith("_res:") }).porDefecto, true);
  assert.equal(res().porDefecto, false); // en la tabla se pide
  usarResumenes({ defs: () => [], resultado: () => null });
});

test("paso 283: las propiedades propias salen en su grupo, ocultas, con una o varias categorías, y se ordenan", () => {
  const tipos = { a: { nombre: "Libro", propiedades: [] }, b: { nombre: "Disco", propiedades: [] } };
  const uno = [{ id: "1", titulo: "x", contenido: "hola", ediciones: 3, creado_quien: "sesion:s1", tipos: { clave: "a" } },
    { id: "2", titulo: "y", contenido: null, ediciones: 1, creado_quien: "sesion:s1", tipos: { clave: "a" } }];
  for (const cosas of [uno, [...uno, { id: "3", titulo: "z", tipos: { clave: "b" } }]]) {
    const propias = columnasDeVista(cosas, (k) => tipos[k]).filter((c) => esPropia(c.clave));
    assert.deepEqual(propias.map((c) => c.clave), PROPIAS.map((p) => p.clave));
    assert.ok(propias.every((c) => c.grupo === GRUPO && c.porDefecto === false));
  }
  usarPropias(() => ({ conexiones: [{ origen_id: "1", destino_id: "2" }, { origen_id: "1", destino_id: "3" }] }));
  try {
    assert.equal(valorEn(uno[0], "_pp:conexiones"), 2);
    assert.equal(valorEn(uno[1], "_pp:largo"), 0);
    const col = (clave) => columnasDeVista(uno, (k) => tipos[k]).find((c) => c.clave === clave);
    assert.deepEqual(ordenarPor(uno, col("_pp:ediciones")).map((n) => n.id), ["2", "1"]);
    assert.deepEqual(ordenarPor(uno, col("_pp:largo"), -1).map((n) => n.id), ["1", "2"]);
    assert.deepEqual(calculosDe(col("_pp:ediciones")), []); // solo lectura, sin total
  } finally {
    usarPropias(() => ({}));
  }
});
