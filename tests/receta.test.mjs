// Paso 242: la receta de un bloque (docs/js/receta.js). Que la copia del MCP responda igual: tests/receta.test.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { validarReceta, validarPagina, deVistaVieja, deVistasViejas, TOPES, COMOS } from "../docs/js/receta.js";
import { CASOS, COMOS as COMOS_CASOS, recetaDe } from "./receta-casos.mjs";

test("cada caso responde lo que se espera, y si no pasa dice por qué", () => {
  for (const [nombre, r, valida] of CASOS) {
    const { ok, errores } = validarReceta(r);
    assert.equal(ok, valida, `${nombre}: ${errores.join(" | ")}`);
    assert.equal(errores.length === 0, valida, nombre);
    for (const e of errores) assert.match(e, /^\S.*\S$/, `${nombre}: mensaje vacío`);
  }
});

test("las maneras de verse son las del plan más «fila» (la de las vistas viejas)", () => {
  assert.deepEqual(COMOS, COMOS_CASOS);
});

test("los mensajes son simples y dicen qué se puede", () => {
  assert.deepEqual(validarReceta({ datos: {}, como: "mosaico" }).errores,
    ["«como» no puede ser «mosaico». Puede ser: lista, tabla, tablero, calendario, tarjetas, fila, grafico, numero, anillo, cabecera, notas, marcas."]);
  assert.deepEqual(validarReceta({ datos: {}, como: "lista", color: "rojo" }).errores, ["«color» no va en una receta."]);
  assert.deepEqual(validarReceta({ datos: {}, como: "lista", titulo: "a".repeat(121) }).errores, ["El título tiene 121 letras; el máximo es 120."]);
});

test("el peso de un bloque: 8 KB pasa el tope de peso, 8 KB + 1 no, y nada se recorta", () => {
  const justo = recetaDe(TOPES.bloque), pasado = recetaDe(TOPES.bloque + 1);
  assert.ok(!validarReceta(justo).errores.some((e) => e.includes("pesa")));
  assert.deepEqual(validarReceta(pasado), { ok: false, errores: ["La receta pesa 9 KB; el máximo es 8 KB."] });
  assert.equal(new TextEncoder().encode(JSON.stringify(pasado)).length, TOPES.bloque + 1); // no la tocó
});

test("una receta que no se puede pasar a JSON no se guarda", () => {
  const r = { datos: {}, como: "lista" };
  r.datos.yo = r;
  assert.equal(validarReceta(r).ok, false);
});

test("validarPagina: 30 bloques pasan, 31 no; 64 KB; ids repetidos", () => {
  const b = (i) => ({ id: "b" + i, datos: { carpeta: "aqui" }, como: "lista" });
  assert.equal(validarPagina(Array.from({ length: 30 }, (_, i) => b(i))).ok, true);
  assert.deepEqual(validarPagina(Array.from({ length: 31 }, (_, i) => b(i))).errores, ["La página tiene 31 bloques; el máximo es 30."]);
  // 25 bloques de ~3 KB (20 condiciones largas): cada uno pasa, la página no
  const grande = (i) => ({ ...b(i), datos: { filtro: Array.from({ length: 20 }, () => ({ campo: "c", op: "es", valor: "x".repeat(110) })) } });
  const pesada = Array.from({ length: 25 }, (_, i) => grande(i));
  assert.ok(pesada.every((x) => validarReceta(x).ok));
  assert.match(validarPagina(pesada).errores[0], /^La página pesa \d+ KB; el máximo es 64 KB\.$/);
  assert.deepEqual(validarPagina([b(1), b(1)]).errores, ["Bloque 2: el id «b1» ya lo usa otro bloque."]);
  assert.deepEqual(validarPagina([b(1), { como: "lista" }]).errores, ["Bloque 2: Falta «datos»: de dónde salen las cosas."]);
  assert.equal(validarPagina({ bloques: [] }).ok, false);
  assert.equal(validarPagina([]).ok, true);
});

// Las formas que de verdad guarda secciones.js en disposiciones (llaves carpeta:<id> y tipo:<clave>).
const ID = "0f6b2c1e-8a8e-4a57-9a2b-3b1d2c4e5f60";
test("deVistaVieja: cada muestra de archivos.js y cada como de secciones.js", () => {
  const de = (muestra, como = "tarjetas") => deVistaVieja({ muestra, como });
  const receta = (datos, como = "tarjetas") => ({ datos: { de: "cosas", ...datos }, como, version: 1, origen: "propia", autor: "tu" });
  assert.deepEqual(de("carpetas"), receta({ carpeta: "aqui", profundidad: "directo", solo: "carpetas" }));
  assert.deepEqual(de("archivos"), receta({ carpeta: "aqui", profundidad: "directo", solo: "archivos" }));
  assert.deepEqual(de("todo", "lista"), receta({ carpeta: "aqui", profundidad: "todo", solo: "archivos" }, "lista"));
  assert.deepEqual(de("tipo:tarea", "tablero"), receta({ carpeta: "aqui", profundidad: "todo", categoria: "tarea" }, "tablero"));
  assert.deepEqual(de("carpeta:" + ID, "calendario"), receta({ carpeta: ID, profundidad: "directo" }, "calendario"));
  assert.deepEqual(de("archivos", "fila"), receta({ carpeta: "aqui", profundidad: "directo", solo: "archivos" }, "fila"));
  for (const como of ["tarjetas", "fila", "lista", "tablero", "calendario"]) assert.equal(validarReceta(de("todo", como)).ok, true, como);
});

test("deVistaVieja: lo que secciones.js ya saltaba también se salta", () => {
  for (const s of [null, "carpetas", {}, { muestra: "carpetas" }, { muestra: 3, como: "lista" }, { muestra: "carpetas", como: "mosaico" },
    { muestra: "carpetas", como: "constructor" }, { muestra: "nada", como: "lista" }, { muestra: "carpeta:", como: "lista" },
    { muestra: "tipo:", como: "lista" }, { muestra: "carpeta:aqui", como: "lista" }, { muestra: "toString", como: "lista" }, { muestra: "tipo:" + "x".repeat(121), como: "lista" }])
    assert.equal(deVistaVieja(s), null, JSON.stringify(s));
});

test("deVistasViejas: una vista guardada entera, en orden; lo que no es una vista da []", () => {
  // La de siempre de archivos.js (DE_SIEMPRE) y una editada, con una sección rota en medio.
  assert.deepEqual(deVistasViejas([{ muestra: "carpetas", como: "tarjetas" }, { muestra: "archivos", como: "tarjetas" }]).map((r) => r.datos.solo), ["carpetas", "archivos"]);
  assert.deepEqual(deVistasViejas([{ muestra: "tipo:tarea", como: "tablero" }, { muestra: "x", como: "y" }, { muestra: "carpeta:" + ID, como: "lista" }])
    .map((r) => [r.como, r.datos.categoria ?? r.datos.carpeta]), [["tablero", "tarea"], ["lista", ID]]);
  // Las columnas de los apartados (widgets.js) viven en la misma tabla: no son vistas.
  assert.deepEqual(deVistasViejas([{ ancho: 3, widgets: ["plan-de-hoy"] }]), []);
  assert.deepEqual(deVistasViejas(null), []);
  assert.deepEqual(deVistasViejas({ muestra: "todo", como: "lista" }), []);
});
