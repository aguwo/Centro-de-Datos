import test from "node:test";
import assert from "node:assert/strict";
import { trasPintar } from "../docs/js/toques.js";

// Sin página no hay cuadros: dejarPintar() espera solo el turno siguiente.
globalThis.document ??= { hidden: false };
const turno = () => new Promise((ok) => setTimeout(ok, 5));

test("lo que se abre va después, y de dos toques seguidos vale el último", async () => {
  const van = [];
  trasPintar("fila", () => van.push("a"));
  trasPintar("fila", () => van.push("b"));
  trasPintar("vista", () => van.push("v")); // otro grupo no se pisa
  assert.deepEqual(van, []);
  await turno();
  assert.deepEqual(van, ["b", "v"]);
});
