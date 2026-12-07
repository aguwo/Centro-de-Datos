// Paso 226: los subproyectos van debajo del suyo en Productividad (docs/js/arbol.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { anidar } from "../docs/js/arbol.js";

// padres: id -> id de su caja; cajasDe sube por ellos como base.js (sin repetir).
const conPadres = (padres) => (id) => { const c = []; for (let p = padres[id]; p && !c.includes(p); p = padres[p]) c.push(p); return c; };
const L = (...ids) => ids.map((id) => ({ id }));
const forma = ({ raices, hijosDe }) => { const r = (p) => ({ [p.id]: hijosDe(p.id).map(r) }); return raices.map(r); };

test("cada subproyecto va bajo el más cercano de la lista, sin saltarse niveles", () => {
  const t = anidar(L("hijo", "abuelo", "suelto", "padre"), conPadres({ hijo: "padre", padre: "abuelo", abuelo: "area" }));
  assert.deepEqual(forma(t), [{ abuelo: [{ padre: [{ hijo: [] }] }] }, { suelto: [] }]);
});

test("si su proyecto no está en la lista (cerrado, otra área), sube al que sí esté o queda arriba", () => {
  assert.deepEqual(forma(anidar(L("hijo", "abuelo"), conPadres({ hijo: "padre", padre: "abuelo" }))), [{ abuelo: [{ hijo: [] }] }]);
  assert.deepEqual(forma(anidar(L("hijo"), conPadres({ hijo: "padre" }))), [{ hijo: [] }]);
});

test("conserva el orden de la lista en cada nivel", () => {
  const t = anidar(L("b", "p", "a"), conPadres({ a: "p", b: "p" }));
  assert.deepEqual(forma(t), [{ p: [{ b: [] }, { a: [] }] }]);
});

test("un ciclo en los padres no hace desaparecer a nadie", () => {
  assert.deepEqual(forma(anidar(L("a"), conPadres({ a: "a" }))), [{ a: [] }]);
  const t = anidar(L("a", "b", "c"), conPadres({ a: "b", b: "a" }));
  assert.deepEqual(forma(t).map((x) => Object.keys(x)[0]).sort(), ["a", "c"]);
  assert.deepEqual(forma(t).find((x) => x.a), { a: [{ b: [] }] });
});
