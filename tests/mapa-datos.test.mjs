// Paso 294: el Mapa con proyectos compartidos (issue #300).
import { test } from "node:test";
import assert from "node:assert/strict";
import { paraElMapa } from "../docs/js/mapa-datos.js";

const n = (...ids) => ids.map((id) => ({ id }));
const c = (id, origen_id, destino_id) => ({ id, origen_id, destino_id });

test("una conexión con algo que no está en el mapa no entra, venga o vaya", () => {
  const r = paraElMapa({ nodos: n("mia", "otra"), padre: new Map(), conexiones: [c("1", "mia", "otra"), c("2", "mia", "ajena"), c("3", "ajena", "mia")] });
  assert.deepEqual(r.conexiones.map((x) => x.id), ["1"]);
});

test("si su caja no está en el mapa, sube a la primera que sí; si no hay, queda suelta", () => {
  const padre = new Map([["a", "area"], ["b", "ajena"], ["ajena", "area"], ["c", "sola"]]);
  const { padres } = paraElMapa({ nodos: n("area", "a", "b", "c"), padre, conexiones: [] });
  assert.deepEqual([...padres], [["a", "area"], ["b", "area"]]);
});

test("un círculo de cajas que no están no lo deja pegado", () => {
  const { padres } = paraElMapa({ nodos: n("a"), padre: new Map([["a", "x"], ["x", "y"], ["y", "x"]]), conexiones: [] });
  assert.equal(padres.size, 0);
});
