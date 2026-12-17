// Paso 244: la consulta de un bloque (docs/js/consulta.js). Que cada caso de consulta-casos.mjs dé lo esperado, las
// cosas conectadas, la «cosa» que leen las fórmulas y que no lea nada de la base ni toque el DOM.
// tests/consulta.test.ts revisa que la copia del MCP responda igual.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { consultar } from "../docs/js/consulta.js";
import { calcular } from "../docs/js/formulas.js";
import { deVistaVieja } from "../docs/js/receta.js";
import { CASOS, HOY, fuente } from "./consulta-casos.mjs";

test("cada caso da lo esperado", () => {
  const f = fuente();
  for (const [que, datos, opciones, e] of CASOS) {
    const r = consultar(datos, f, opciones);
    if (e.error) {
      assert.equal(r.ok, false, que);
      assert.deepEqual(r.filas, [], que);
      assert.ok(r.errores.some((x) => x.includes(e.error)), `${que}: ${r.errores}`);
      continue;
    }
    const ids = Array.isArray(e) ? e : e.ids;
    assert.equal(r.ok, true, `${que}: ${r.errores}`);
    assert.equal(r.de, datos.de ?? "cosas", que);
    assert.deepEqual(r.filas.map((x) => x.id), ids, que);
    assert.equal(r.avisos.length, Array.isArray(e) ? 0 : e.avisos, `${que}: ${r.avisos}`);
  }
});

test("cada fila trae sus cosas conectadas, hacia los dos lados", () => {
  const filas = new Map(consultar({}, fuente()).filas.map((x) => [x.id, x.conectadas]));
  assert.deepEqual(filas.get("t1"), [
    { relacion: "depende_de", sentido: "sale", id: "t2", titulo: "Tarea 2", categoria: "tarea" },
    { relacion: "sobre", sentido: "sale", id: "n1", titulo: "Apuntes", categoria: "nota" },
  ]);
  // t2: la conexión hacia algo archivado no aparece.
  assert.deepEqual(filas.get("t2"), [{ relacion: "depende_de", sentido: "entra", id: "t1", titulo: "Tarea 1", categoria: "tarea" }]);
  // n1: lo de otra persona en un proyecto compartido no va en la lista, pero sí se ve como conectado.
  assert.deepEqual(filas.get("n1"), [
    { relacion: "sobre", sentido: "entra", id: "t1", titulo: "Tarea 1", categoria: "tarea" },
    { relacion: "relacionada", sentido: "sale", id: "s1", titulo: "Tarea de otra", categoria: "tarea" },
  ]);
  assert.deepEqual(filas.get("x1"), []);
  assert.ok(!filas.has("s1"));

  const reg = new Map(consultar({ de: "registros", clase: "gasto" }, fuente()).filas.map((x) => [x.id, x.conectadas]));
  assert.deepEqual(reg.get("g1"), [{ relacion: "otro", sentido: "sale", id: "p1", titulo: "Proyecto vacío", categoria: "proyecto" }]);
  const asis = consultar({ de: "registros", clase: "asistencia" }, fuente()).filas[0];
  assert.deepEqual(asis.conectadas, [{ relacion: "nodo", sentido: "sale", id: "r1", titulo: "Cálculo", categoria: "ramo" }]);
});

test("la cosa de cada fila es la que leen las fórmulas", () => {
  const { filas } = consultar({ carpeta: "r1", categoria: "tarea" }, fuente());
  assert.equal(filas[0].nodo.id, "t1");
  assert.equal(filas[0].cosa.Prioridad, "Alta");
  assert.equal(filas[0].cosa["Título"], "Tarea 1");
  const r = calcular({ que: "total", campo: "Horas" }, filas.map((x) => x.cosa), { hoy: HOY });
  assert.equal(r.junto, 4.5);
  const faltan = calcular({ que: "dias_que_faltan", campo: "Fecha" }, filas.map((x) => x.cosa), { hoy: HOY });
  assert.equal(faltan.junto, 2);

  const g = consultar({ de: "registros", clase: "gasto" }, fuente()).filas[0];
  assert.equal(g.registro.id, "g1");
  assert.deepEqual({ ...g.cosa }, { "Título": "Pintura", Valor: 5000, Unidad: "CLP", Fecha: "2026-11-02", Clase: "gasto", Nodo: null, Otro: "Proyecto vacío" });
  assert.equal(calcular({ que: "total", campo: "Valor" }, [g.cosa], { hoy: HOY }).junto, 5000);
});

test("las vistas por carpeta de antes dan lo mismo que Archivos", () => {
  const f = fuente();
  const ids = (muestra, aqui) => consultar(deVistaVieja({ muestra, como: "lista" }).datos, f, { aqui }).filas.map((x) => x.id);
  assert.deepEqual(ids("carpetas", "a1"), ["r1"]);
  assert.deepEqual(ids("archivos", "a0"), ["t3"]);
  assert.deepEqual(ids("todo", "a1"), ["t1", "t2", "e1", "n1"]);
  assert.deepEqual(ids("tipo:tarea", "a0"), ["t3"]);
  assert.deepEqual(ids("carpeta:r1", "a0"), ["t1", "t2", "e1", "n1"]);
});

test("usa datos.padre de la web si viene (algo recién movido se ve al tiro)", () => {
  const f = fuente();
  f.padre = new Map(f.nodos.filter((n) => n.padre_id && n.padre_id !== "archivada").map((n) => [n.id, n.padre_id]));
  f.padre.set("t3", "r1"); // movida a Cálculo, todavía con el padre_id viejo
  assert.deepEqual(consultar({ carpeta: "r1", profundidad: "directo" }, f).filas.map((x) => x.id), ["t3", "t1", "t2", "e1", "n1"]);
  assert.deepEqual(consultar({ carpeta: "a0" }, f).filas.map((x) => x.id), ["p1"]);
});

test("se arma una vez por carga, y de nuevo si la web recarga", () => {
  const f = fuente();
  assert.equal(consultar({ carpeta: "a0" }, f).filas.length, 2);
  f.nodos = [...f.nodos, { id: "t9", titulo: "Nueva", tipos: { clave: "tarea", nombre: "Tarea" }, padre_id: "a0", props: {} }];
  assert.deepEqual(consultar({ carpeta: "a0" }, f).filas.map((x) => x.id), ["p1", "t3", "t9"]);
});

test("un árbol roto no la deja dando vueltas", () => {
  const nodos = [{ id: "c1", titulo: "A", padre_id: "c2" }, { id: "c2", titulo: "B", padre_id: "c1" }];
  const f = { nodos, padre: new Map([["c1", "c2"], ["c2", "c1"]]) };
  assert.deepEqual(consultar({ carpeta: "c1" }, f).filas.map((x) => x.id), ["c2", "c1"]);
});

test("datos que no son datos", () => {
  for (const raro of [null, undefined, 42]) assert.equal(consultar({}, raro).ok, false);
  assert.deepEqual(consultar({}, {}).filas, []);
  assert.equal(consultar(null, fuente()).ok, false);
});

test("no lee la base ni toca el DOM: solo lo que ya cargó la web", () => {
  const codigo = readFileSync(new URL("../docs/js/consulta.js", import.meta.url), "utf8").replace(/\/\/.*$/gm, "");
  for (const prohibido of ["document", "window", "db.", "supabase", "fetch(", "eval(", "Function("]) assert.ok(!codigo.includes(prohibido), prohibido);
  assert.deepEqual([...codigo.matchAll(/from "(.+?)"/g)].map((m) => m[1]).sort(), ["./fechas.js", "./formulas.js", "./receta.js"]);
});

test("paso 283: el filtro lee las propiedades propias si la fuente las sabe", () => {
  const f = fuente();
  f.propias = (n) => ({ "_pp:ediciones": n.id === "t1" ? 5 : 0, "_pp:creado_por": n.id === "t2" ? "Martita" : null });
  const ids = (filtro) => consultar({ categoria: "tarea", filtro }, f, { hoy: HOY }).filas.map((x) => x.id).sort();
  assert.deepEqual(ids([{ campo: "_pp:ediciones", op: "mayor", valor: 1 }]), ["t1"]);
  assert.deepEqual(ids([{ campo: "_pp:creado_por", op: "es", valor: "martita" }]), ["t2"]);
  const sin = consultar({ categoria: "tarea", filtro: [{ campo: "_pp:ediciones", op: "mayor", valor: 1 }] }, fuente(), { hoy: HOY });
  assert.deepEqual(sin.filas, []); // sin propias (el MCP hoy): nada las cumple
});
