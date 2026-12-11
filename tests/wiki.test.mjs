// Paso 272: lo que la Wiki entiende de las notas (wiki-datos.js), con datos de ejemplo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { carpetaWiki, paginasDeWiki, leerPagina, leerMapa, fichaDe, buscarEnWiki } from "../docs/js/wiki-datos.js";

const nota = (id, titulo, contenido, padre_id = "w") => ({ id, titulo, contenido, padre_id, tipos: { clave: "nota" } });
const MAPA = `## Piezas

| Pieza | Nivel | Dónde | En corto |
|---|---|---|---|
| Tú | Tú decides | casa | Quien manda |
| Robot | Ayuda | Planeado | Todavía no |

## Conexiones

| De | A | Por dónde | Qué viaja |
|---|---|---|---|
| Tú | Robot | Voz (falta) | Órdenes |
| Tú | Nadie | x | y |`;
const NODOS = [
  { id: "w", titulo: "Wiki", tipos: { clave: "topico" } },
  nota("a", "Wiki 10 · Glosario", "| Palabra | Qué es |\n|---|---|\n| MCP | Un enchufe |"),
  nota("b", "Wiki 2 · Piezas", "## Robot\nUn **ayudante**.\n- Cocina\n## Otra cosa\nNo va."),
  nota("c", "Wiki 8 · Mapa", MAPA),
  nota("d", "Suelta", "no es de la Wiki", "x"),
];

test("la Wiki es la carpeta «Wiki» con notas, y sus páginas van en orden de número", () => {
  assert.equal(carpetaWiki(NODOS).id, "w");
  assert.deepEqual(paginasDeWiki(NODOS).map((p) => p.id), ["b", "c", "a"]);
  assert.equal(carpetaWiki([NODOS[0]]), null);
  assert.equal(carpetaWiki(undefined), null);
  assert.deepEqual(paginasDeWiki([]), []);
  const ajena = [{ id: "z", titulo: "Wiki", owner_id: "otro", tipos: { clave: "topico" } }, nota("zz", "x", "", "z")];
  assert.equal(carpetaWiki([...ajena, ...NODOS], "yo").id, "w");
  assert.equal(carpetaWiki(ajena, "yo"), null);
});

test("una página trae títulos, tablas, listas y párrafos", () => {
  assert.deepEqual(leerPagina("# Hola\ntexto\n| A | B |\n|---|---|\n| 1 | 2 |\n- x").map((b) => b.tipo), ["titulo", "parrafo", "tabla", "lista"]);
  assert.deepEqual(leerPagina("```\n# no es título\n```").map((b) => b.tipo), ["codigo"]);
});

test("el mapa sale de las dos tablas y salta las conexiones a piezas que no existen", () => {
  const m = leerMapa(paginasDeWiki(NODOS));
  assert.equal(m.pagina.id, "c");
  assert.deepEqual(m.niveles.map((n) => n.nombre), ["Tú decides", "Ayuda"]);
  assert.equal(m.piezas[1].donde, "planeado");
  assert.deepEqual(m.conexiones, [{ de: "Tú", a: "Robot", por: "Voz (falta)", que: "Órdenes", planeada: true }]);
  assert.equal(leerMapa([NODOS[1]]), null);
});

test("la ficha de una pieza termina en el siguiente título", () => {
  const f = fichaDe(paginasDeWiki(NODOS), "robot");
  assert.equal(f.pagina.id, "b");
  assert.deepEqual(f.bloques.map((b) => b.tipo), ["parrafo", "lista"]);
  assert.equal(fichaDe(paginasDeWiki(NODOS), "Nadie"), null);
});

test("buscar pide todas las palabras, sin tildes, y primero las del título", () => {
  const p = paginasDeWiki(NODOS);
  assert.deepEqual(buscarEnWiki(p, "robot").map((r) => r.pagina.id), ["b", "c"]);
  assert.deepEqual(buscarEnWiki(p, "GLOSARIO enchufe").map((r) => r.pagina.id), ["a"]);
  assert.deepEqual(buscarEnWiki(p, "ordenes").map((r) => r.pagina.id), ["c"]);
  assert.equal(buscarEnWiki(p, "").length, 3);
  assert.equal(buscarEnWiki(p, "zzz").length, 0);
});
