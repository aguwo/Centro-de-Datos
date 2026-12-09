// Paso 263: el ajuste de columnas de una vista (orden, ocultas y nombres) y que se guarde con la sección.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ajusteLimpio, conAjuste, visibles, esconder, mostrar, renombrar, mover, sePuedeMover, ordenar, resumenesConAjuste } from "../docs/js/ajuste-columnas.js";
import { limpiarSecciones, conCambio } from "../docs/js/vista-carpeta.js";

const cols = [{ clave: "_titulo", nombre: "Nombre" }, { clave: "estado", nombre: "Estado" }, { clave: "fecha", nombre: "Fecha" }, { clave: "horas", nombre: "Horas" }];
const claves = (xs) => xs.map((c) => c.clave);

test("sin ajuste todo queda como siempre", () => {
  assert.deepEqual(claves(visibles(cols)), ["_titulo", "estado", "fecha", "horas"]);
  assert.equal(conAjuste(cols)[1].deSiempre, "Estado");
  assert.equal(ajusteLimpio({}), undefined);
  assert.equal(ajusteLimpio("x"), undefined);
});

test("esconder, mostrar y cambiar el nombre", () => {
  let a = esconder(undefined, "estado");
  assert.deepEqual(a, { ocultas: ["estado"] });
  assert.deepEqual(claves(visibles(cols, a)), ["_titulo", "fecha", "horas"]);
  assert.equal(esconder(a, "_titulo")?.ocultas.includes("_titulo"), false, "el nombre no se esconde");
  a = renombrar(a, "fecha", "  Cuándo ", "Fecha");
  assert.equal(visibles(cols, a)[1].nombre, "Cuándo");
  assert.equal(visibles(cols, a)[1].deSiempre, "Fecha");
  // Volver al nombre de siempre (o dejarlo vacío) quita el cambio.
  assert.equal(renombrar(a, "fecha", "Fecha", "Fecha").nombres, undefined);
  assert.equal(renombrar(a, "fecha", " ", "Fecha").nombres, undefined);
  assert.equal(mostrar(renombrar(a, "fecha", "", "Fecha"), "estado"), undefined, "sin nada queda «como siempre»");
  assert.equal(renombrar(undefined, "_titulo", "Ramo", "Nombre").nombres._titulo, "Ramo", "al nombre sí se le cambia el nombre");
});

test("mover salta las ocultas y no pasa por encima del nombre", () => {
  assert.deepEqual(claves(visibles(cols, mover(undefined, cols, "horas", -1))), ["_titulo", "estado", "horas", "fecha"]);
  assert.equal(mover(undefined, cols, "estado", -1), undefined, "el primero después del nombre no se mueve a la izquierda");
  assert.equal(sePuedeMover(undefined, cols, "estado", -1), false);
  assert.equal(sePuedeMover(undefined, cols, "horas", 1), false);
  assert.equal(sePuedeMover(undefined, cols, "_titulo", 1), false);
  const a = esconder(undefined, "fecha");
  const b = mover(a, cols, "horas", -1);
  assert.deepEqual(claves(visibles(cols, b)), ["_titulo", "horas", "estado"]);
  assert.deepEqual(b.ocultas, ["fecha"]);
});

test("una columna nueva se suma al final y una que se fue guarda su lugar", () => {
  const a = ordenar(undefined, ["horas", "estado", "fecha"]);
  const conNueva = [...cols, { clave: "lugar", nombre: "Lugar" }];
  assert.deepEqual(claves(visibles(conNueva, a)), ["_titulo", "horas", "estado", "fecha", "lugar"]);
  const sinHoras = cols.filter((c) => c.clave !== "horas");
  assert.deepEqual(claves(visibles(sinHoras, a)), ["_titulo", "estado", "fecha"]);
  // Moviendo sin «horas», su lugar guardado no se pierde.
  assert.ok(mover(a, sinHoras, "fecha", -1).orden.includes("horas"));
});

test("lo guardado se revisa", () => {
  const a = ajusteLimpio({ orden: ["fecha", "fecha", 3, "", "x".repeat(61)], ocultas: ["_titulo", "estado"], nombres: { fecha: " Día ", hora: "", malo: 4, ["y".repeat(70)]: "z" } });
  assert.deepEqual(a, { orden: ["fecha"], ocultas: ["estado"], nombres: { fecha: "Día" } });
  assert.equal(ajusteLimpio({ nombres: { fecha: "n".repeat(90) } }).nombres.fecha.length, 60);
});

test("el ajuste se guarda con la sección, junto al orden y los grupos", () => {
  const columnas = { orden: ["horas", "estado"], ocultas: ["fecha"], nombres: { horas: "Tiempo" } };
  const s = { muestra: "tipo:tarea", como: "tabla", tabla: { orden: { col: "fecha", al: 1 }, columnas } };
  assert.deepEqual(limpiarSecciones(JSON.parse(JSON.stringify([s]))), [s]);
  // También en tarjetas, y lo que no se entiende se salta sin perder la sección.
  const [t] = limpiarSecciones([{ muestra: "carpetas", como: "tarjetas", tabla: { columnas: { ocultas: [7], nombres: "x" } } }]);
  assert.deepEqual(t, { muestra: "carpetas", como: "tarjetas" });
  // «Volver a las de siempre»: sin columnas, la tabla queda vacía y se quita.
  assert.deepEqual(conCambio([s], 0, { tabla: { orden: s.tabla.orden } })[0].tabla, { orden: s.tabla.orden });
});

test("las tarjetas usan el mismo ajuste que la tabla («_res:<clave>»)", () => {
  const rs = ["nota", "asistencia", "proxima", "faltas"].map((clave) => ({ def: { clave, nombre: clave.toUpperCase() } }));
  assert.equal(resumenesConAjuste(rs, undefined), rs);
  const a = renombrar(esconder(undefined, "_res:nota"), "_res:faltas", "Faltas", "FALTAS");
  const vistos = resumenesConAjuste(rs, ordenar(a, ["_res:faltas"]));
  assert.deepEqual(vistos.map((r) => r.def.nombre), ["Faltas", "ASISTENCIA", "PROXIMA"]);
  assert.equal(rs[3].def.nombre, "FALTAS", "no cambia lo de la categoría");
});

test("un nombre heredado (constructor, toString) no reemplaza el de siempre", () => {
  const [c] = conAjuste([{ clave: "constructor", nombre: "Constructor" }], { nombres: {} });
  assert.equal(c.nombre, "Constructor");
});

test("paso 265: una propiedad que no se ve sola se pide en «puestas», y quitarla no la esconde en la tabla", () => {
  const cols = [{ clave: "_titulo", nombre: "Nombre", porDefecto: false }, { clave: "nota", nombre: "Nota", porDefecto: false }, { clave: "_res:prom", nombre: "Promedio", porDefecto: true }];
  const ven = (a) => visibles(cols, a).map((c) => c.clave);
  assert.deepEqual(ven(undefined), ["_titulo", "_res:prom"]);
  const con = mostrar(undefined, "nota", false);
  assert.deepEqual(con, { puestas: ["nota"] });
  assert.deepEqual(ven(con), ["_titulo", "nota", "_res:prom"]);
  assert.equal(esconder(con, "nota", false), undefined);
  assert.deepEqual(ven(esconder(con, "_res:prom", true)), ["_titulo", "nota"]);
  // Mostrarla en tarjetas también la saca de las escondidas de la tabla.
  assert.deepEqual(mostrar({ ocultas: ["nota"] }, "nota", false), { puestas: ["nota"] });
});

test("paso 265: «puestas» y el orden sobreviven a guardar y volver a leer", () => {
  const s = { muestra: "todo", como: "tarjetas", tabla: { orden: { col: "nota", al: -1 }, columnas: { puestas: ["nota"] } } };
  assert.deepEqual(limpiarSecciones(JSON.parse(JSON.stringify([s]))), [s]);
});
