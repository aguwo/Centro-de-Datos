// Paso 245 (B1a): de la receta a lo que se dibuja, partiendo de las vistas por carpeta que ya existen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { armarBloque, SE_DIBUJAN } from "../docs/js/bloque.js";
import { deVistaVieja, COMOS } from "../docs/js/receta.js";

const tipo = (clave, orden, contiene = false) => ({ clave, nombre: clave, orden, contiene, propiedades: [] });
const tipos = [tipo("area", 1, true), tipo("proyecto", 2, true), tipo("tarea", 3), tipo("nota", 4)];
const nodo = (id, clave, padre_id = null, extra = {}) => ({ id, titulo: id, padre_id, tipos: { clave, nombre: clave }, props: {}, ...extra });
//  casa ─ huerto (proyecto) ─ regar (tarea)
//      ├ pintar (tarea)
//      ├ ideas (nota)
//      └ lista (nota con algo adentro: cuenta como carpeta) ─ pan (nota)
//  otra ─ llamar (tarea)
const nodos = [nodo("casa", "area"), nodo("huerto", "proyecto", "casa"), nodo("regar", "tarea", "huerto"), nodo("pintar", "tarea", "casa"),
  nodo("ideas", "nota", "casa"), nodo("lista", "nota", "casa"), nodo("pan", "nota", "lista"), nodo("otra", "area"), nodo("llamar", "tarea", "otra")];
const fuente = { nodos, tipos, conexiones: [] };
const ver = (muestra, como = "lista", aqui = "casa") => armarBloque(deVistaVieja({ muestra, como }), fuente, { hoy: "2026-12-08", aqui });
const ids = (b) => b.cosas.map((x) => x.id).sort();

test("cada muestra de las vistas por carpeta trae lo mismo que antes", () => {
  assert.deepEqual(ids(ver("carpetas")), ["huerto", "lista"]);
  assert.deepEqual(ids(ver("archivos")), ["ideas", "pintar"]);
  assert.deepEqual(ids(ver("todo")), ["ideas", "pan", "pintar", "regar"]);
  assert.deepEqual(ids(ver("tipo:tarea")), ["pintar", "regar"]);
  assert.deepEqual(ids(ver("tipo:nota")), ["ideas", "lista", "pan"]); // la categoría trae también las que son carpeta
  assert.deepEqual(ids(ver("carpeta:otra")), ["llamar"]);
  assert.deepEqual(ids(ver("carpetas", "tarjetas", null)), ["casa", "otra"]); // la raíz, «Todo»
});

test("las cosas son los mismos nodos que ya están cargados (no copias)", () => {
  assert.equal(ver("carpeta:otra").cosas[0], nodos.at(-1));
});

test("una carpeta que ya no está se dice, no se salta en silencio", () => {
  const b = ver("carpeta:borrada");
  assert.deepEqual(b.cosas, []);
  assert.match(b.problemas[0], /ya no está/);
});

test("una categoría que no tienes avisa y queda vacía", () => {
  const b = ver("tipo:planta");
  assert.deepEqual([b.problemas, b.cosas], [[], []]);
  assert.match(b.avisos[0], /No tienes la categoría/);
});

test("una categoría que no es tuya pero está (proyecto compartido) no avisa nada", () => {
  const sinTarea = { ...fuente, tipos: tipos.filter((t) => t.clave !== "tarea") };
  const b = armarBloque(deVistaVieja({ muestra: "tipo:tarea", como: "lista" }), sinTarea, { hoy: "2026-12-08", aqui: "casa" });
  assert.deepEqual([b.cosas.length, b.avisos], [2, []]);
});

test("lo que todavía no se dibuja lo dice, y una receta mala no revienta", () => {
  const datos = { carpeta: "aqui" };
  for (const como of COMOS) {
    const b = armarBloque({ datos, como }, fuente, { hoy: "2026-12-08", aqui: "casa" });
    assert.equal(b.problemas.length === 0, SE_DIBUJAN.includes(como), como);
  }
  assert.match(armarBloque({ datos: { de: "registros", clase: "gasto" }, como: "lista" }, fuente).problemas[0], /registros/);
  assert.ok(armarBloque(null, fuente).problemas.length);
  assert.ok(armarBloque({ como: "lista" }, fuente).problemas.length);
});
