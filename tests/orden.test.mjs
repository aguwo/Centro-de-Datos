import { test } from "node:test";
import assert from "node:assert/strict";
import { comparador, moverEn } from "../docs/js/orden.js";

const cosas = [{ id: "a", nombre: "Tarea 10", fecha: null }, { id: "b", nombre: "Tarea 2", fecha: "2026-12-10" }, { id: "c", nombre: "árbol", fecha: "2026-12-09" }];
const en = (modo, lista = []) => [...cosas].sort(comparador(modo, lista, (x) => x)).map((x) => x.id).join("");

test("por fecha, por nombre y a mi manera", () => {
  assert.equal(en("fecha"), "cba");
  assert.equal(en("nombre"), "cba"); // árbol, Tarea 2, Tarea 10
  assert.equal(en("mio", ["a", "c"]), "acb"); // lo que no está en la lista, al final
  assert.equal(en("cualquier cosa"), "cba");
});

test("soltar una sobre otra", () => {
  assert.deepEqual(moverEn(["a", "b", "c"], "a", "c"), ["b", "c", "a"]);
  assert.deepEqual(moverEn(["a", "b", "c"], "c", "a"), ["c", "a", "b"]);
  assert.deepEqual(moverEn(["a", "b"], "a", "x"), ["a", "b"]);
});
