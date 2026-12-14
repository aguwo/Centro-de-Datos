// Paso 277: lo que los bloques generales suman (extras-bloque.js): agrupar por cuándo, resaltar y probar un valor.
import test from "node:test";
import assert from "node:assert/strict";
import { grupoDeCuando, agruparPorCuando, resaltarLimpio, resaltadas, probarLimpio, primeraSinValor, fuenteConValor } from "../docs/js/extras-bloque.js";

const HOY = "2026-12-14";
test("cuándo toca: atrasado, hoy, mañana, esta semana, más adelante o sin fecha", () => {
  const g = (f) => grupoDeCuando(f, HOY);
  assert.deepEqual([g("2026-12-10"), g("2026-12-14"), g("2026-12-15"), g("2026-12-20"), g("2026-12-21"), g(undefined), g(null), g("2026-02-31")],
    ["Atrasado", "Hoy", "Mañana", "Esta semana", "Más adelante", "Sin fecha", "Sin fecha", "Sin fecha"]);
  assert.equal(g("2026-12-14T15:00:00+00:00"), "Hoy");
});

test("agrupar: en su orden, sin grupos vacíos y lo más cercano primero", () => {
  const xs = [{ id: "a", fecha: "2026-12-30" }, { id: "b" }, { id: "c", fecha: "2026-12-16" }, { id: "d", fecha: "2026-12-01" }, { id: "e", fecha: "2026-12-15" }, { id: "f", fecha: "2026-12-14" }, { id: "g", fecha: "2026-12-17" }];
  const g = agruparPorCuando(xs, HOY);
  assert.deepEqual(g.map(([n, ys]) => [n, ys.map((y) => y.id)]), [["Atrasado", ["d"]], ["Hoy", ["f"]], ["Mañana", ["e"]], ["Esta semana", ["c", "g"]], ["Más adelante", ["a"]], ["Sin fecha", ["b"]]]);
  assert.deepEqual(agruparPorCuando([], HOY), []);
});

test("resaltar: solo condiciones que se entienden, hasta tres", () => {
  assert.equal(resaltarLimpio(undefined), undefined);
  assert.equal(resaltarLimpio([{ campo: "nota", op: "inventada", valor: 1 }, { campo: "", op: "es", valor: 1 }, { campo: "x", op: "ultimo" }]), undefined);
  assert.deepEqual(resaltarLimpio([{ campo: "nota", op: "menor", valor: 4, basura: 1 }, { campo: "nota", op: "vacio" }]), [{ campo: "nota", op: "menor", valor: 4 }, { campo: "nota", op: "vacio" }]);
  assert.equal(resaltarLimpio([{ campo: "a", op: "es", valor: 1 }, { campo: "b", op: "es", valor: 1 }, { campo: "c", op: "es", valor: 1 }, { campo: "d", op: "es", valor: 1 }]).length, 3);
  assert.equal(resaltarLimpio([{ campo: "nota", op: "vacio", valor: 3 }]), undefined);
});

test("resaltar: las filas que cumplen todas las condiciones", () => {
  const props = [{ clave: "nota", nombre: "Nota", tipo: "numero" }];
  const xs = [{ id: "1", titulo: "Solemne 1", props: { nota: 3.5 } }, { id: "2", titulo: "Solemne 2", props: { nota: 5.5 } }, { id: "3", titulo: "Control", props: {} }];
  assert.deepEqual([...resaltadas(xs, [{ campo: "nota", op: "menor", valor: 4 }], () => props)], ["1"]);
  assert.deepEqual([...resaltadas(xs, undefined, () => props)], []);
});

test("probar: el campo, la primera cosa sin valor y una copia de los datos", () => {
  assert.deepEqual(probarLimpio({ campo: "nota", otra: 1 }), { campo: "nota" });
  assert.equal(probarLimpio({ campo: "" }), undefined);
  const xs = [{ id: "1", props: { nota: 6 } }, { id: "2", props: { nota: null } }, { id: "3", props: {} }];
  assert.equal(primeraSinValor(xs, "nota").id, "2");
  assert.equal(primeraSinValor([xs[0]], "nota"), undefined);
  const fuente = { nodos: xs, todos: xs, conexiones: [] };
  const f = fuenteConValor(fuente, "3", "nota", 5);
  assert.equal(f.nodos.find((n) => n.id === "3").props.nota, 5);
  assert.equal(xs[2].props.nota, undefined, "lo de verdad no se toca");
  assert.equal(f.conexiones, fuente.conexiones);
  assert.equal(fuenteConValor({ nodos: xs }, "3", "nota", 5).todos, undefined);
});
