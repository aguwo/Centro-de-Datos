// Paso 252: el orden de las páginas en la barra y los topes de una página (vista-carpeta.js).
import test from "node:test";
import assert from "node:assert/strict";
import { enSuOrden, conPagina, ordenNuevo, enLaBarra, ordenDeBarra, deApartado, topeDeVista, idsDePaginas, LLAVE_DE_ORDEN, llaveDePagina } from "../docs/js/vista-carpeta.js";
import { TOPES } from "../docs/js/receta.js";

const nodos = ["Casa", "árbol", "Bici"].map((titulo) => ({ id: titulo, titulo }));
const nombres = (xs) => xs.map((n) => n.titulo);

test("sin orden guardado, por nombre; con orden, así, y lo nuevo al final por nombre", () => {
  assert.deepEqual(nombres(enSuOrden(nodos)), ["árbol", "Bici", "Casa"]);
  assert.deepEqual(nombres(enSuOrden(nodos, ["Casa"])), ["Casa", "árbol", "Bici"]);
  assert.deepEqual(nombres(enSuOrden(nodos, ["Bici", "ya-no-existe", "Casa", "árbol"])), ["Bici", "Casa", "árbol"]);
});

test("mover una página a un lugar (contando sin ella)", () => {
  assert.deepEqual(conPagina(["a", "b", "c"], "a", 2), ["b", "c", "a"]);
  assert.deepEqual(conPagina(["a", "b", "c"], "c", 0), ["c", "a", "b"]);
  assert.deepEqual(conPagina(["a", "b"], "nueva", 1), ["a", "nueva", "b"]);
  assert.deepEqual(conPagina(["a", "b"], "a", 99), ["b", "a"]);
});

test("lo que no se ve (archivada o quitada) guarda su lugar detrás de la misma", () => {
  assert.deepEqual(ordenNuevo([], ["a", "b"]), ["a", "b"]);
  // «x» iba detrás de «a», y «y» detrás de «x».
  assert.deepEqual(ordenNuevo(["a", "x", "y", "b"], ["b", "a"]), ["b", "a", "x", "y"]);
  // La primera se queda primera.
  assert.deepEqual(ordenNuevo(["x", "a", "b"], ["b", "a"]), ["x", "b", "a"]);
});

test("apartados y páginas en una sola lista: como siempre hasta que alguien los ordena juntos", () => {
  const A = ["escritorio", "salud"].map(deApartado), P = ["casa", "viajes"];
  assert.deepEqual(enLaBarra(A, P), [...A, ...P]);
  assert.deepEqual(enLaBarra(A, P, ["viajes", "casa"]), [...A, ...P], "un orden de antes (solo páginas) no los mezcla");
  assert.deepEqual(enLaBarra(A, P, ["casa", A[1], A[0]]), ["casa", A[1], A[0], "viajes"], "lo nuevo, al final");
});

test("al ordenar la barra, lo escondido y lo quitado conservan su lugar", () => {
  const [a, b, c] = ["a", "b", "c"].map(deApartado);
  // Primera vez: b está escondido y «vieja» se quitó de la barra (seguía en el orden de páginas).
  assert.deepEqual(ordenDeBarra(["p", "vieja"], [a, b, c, "p"], ["p", a, c]), ["p", "vieja", a, b, c]);
  assert.deepEqual(ordenDeBarra(["p", a, b, c], [a, b, c, "p"], [c, "p", a]), [c, "p", a, b]);
});

test("la fila del orden no se confunde con una página", () => {
  assert.deepEqual(idsDePaginas(new Map([[LLAVE_DE_ORDEN, ["a"]], [llaveDePagina("a"), []]])), ["a"]);
});

test("topes de una página: 30 bloques y 64 KB; nada se recorta", () => {
  const bloque = { muestra: "todo", como: "lista" };
  assert.equal(topeDeVista(Array(TOPES.bloques).fill(bloque)), null);
  assert.match(topeDeVista(Array(TOPES.bloques + 2).fill(bloque)), /hasta 30 bloques y esta tiene 32\. Quita 2/);
  assert.match(topeDeVista([{ ...bloque, muestra: "carpeta:" + "ñ".repeat(TOPES.pagina / 2) }]), /el máximo es 64 KB/);
});
