// Traer y redibujar solo lo que cambió: juntar filas, el índice, las páginas y a qué ventana le toca.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { juntarFilas, comparar, porPaginas, destinoDe, resumirCambios, leToca } from "../docs/js/datos-vivos.js";

const n = (id, clave = "nota", mas = {}) => ({ id, titulo: "T" + id, contenido: "a", tipos: { clave }, actualizado_en: "1", ...mas });
const cambiosDe = (antes, que) => resumirCambios({ nodos: juntarFilas(antes, que).cambios });

test("una fila que cambia conserva su objeto, y sin cambios vuelven las mismas filas", () => {
  const antes = [n("1"), n("2")], uno = antes[0];
  assert.equal(juntarFilas(antes, { filas: [n("1")] }).filas, antes);
  const r = juntarFilas(antes, { filas: [n("1", "nota", { titulo: "Otro" })] });
  assert.equal(r.filas[0], uno);
  assert.equal(uno.titulo, "Otro");
  assert.deepEqual(r.cambios.map((c) => [c.id, c.campos]), [["1", ["titulo"]]]);
});
test("lo archivado o borrado se va; lo nuevo entra al final; una lectura completa quita lo que no vino", () => {
  const antes = [n("1"), n("2"), n("3")];
  assert.deepEqual(juntarFilas(antes, { filas: [n("4")], quitar: ["2", "4", "no-estaba"] }).filas.map((x) => x.id), ["1", "3", "4"]);
  assert.deepEqual(juntarFilas(antes, { filas: [n("3"), n("3"), n("1")], completa: true }).filas.map((x) => x.id), ["1", "3"]);
});
test("el índice dice qué leer y qué quitar, también si solo cambió con quién se comparte", () => {
  const antes = [n("1", "nota", { compartido_en: null }), n("2", "nota", { compartido_en: null }), n("3")];
  assert.deepEqual(comparar(antes, [{ id: "1", actualizado_en: "1", compartido_en: null }, { id: "2", actualizado_en: "1", compartido_en: "p" }, { id: "4", actualizado_en: "1", compartido_en: null }]), { leer: ["2", "4"], quitar: ["3"] });
});
test("pasa el tope de mil filas de la base, de a una página o de a dos", async () => {
  const filas = Array.from({ length: 2015 }, (_, i) => i);
  for (const juntas of [1, 2]) {
    const { data } = await porPaginas(async (a, b) => ({ data: filas.slice(a, b + 1) }), { juntas });
    assert.deepEqual(data, filas);
  }
  assert.equal((await porPaginas(async () => ({ error: { code: "42703" } }))).error.code, "42703");
});
test("a qué le escribe una consulta", () => {
  const q = (camino, body) => ({ url: new URL("https://x.co/rest/v1/" + camino), body });
  assert.deepEqual(destinoDe(q("nodos?id=eq.7", { contenido: "x" })), { tabla: "nodos", ids: ["7"], soloTexto: true });
  assert.deepEqual(destinoDe(q("nodos?id=in.(7,8)", { contenido: "x", estado: "Hecho" })), { tabla: "nodos", ids: ["7", "8"], soloTexto: false });
  assert.deepEqual(destinoDe(q("registros", { id: "r1", clase: "gasto" })).ids, ["r1"]);
  assert.equal(destinoDe(q("rpc/deshacer")), null);
  assert.equal(destinoDe(Promise.resolve()), null);
});
test("abrir algo no redibuja; editar su texto redibuja solo lo que muestra textos", () => {
  assert.equal(cambiosDe([n("1")], { filas: [n("1", "nota", { abierto_en: "hoy" })] }), null);
  const c = cambiosDe([n("1")], { filas: [n("1", "nota", { contenido: "b", actualizado_en: "2" })] });
  assert.equal(c.soloTexto, true);
  assert.equal(leToca("plan-de-hoy", c), false);
  assert.equal(leToca("carpeta", c), true);
});
test("una tarea no redibuja Finanzas ni Salud; un proyecto, sí; un gasto no redibuja las tareas", () => {
  const de = (clave) => cambiosDe([n("1", clave)], { filas: [n("1", clave, { titulo: "Otro" })] });
  assert.deepEqual(["tareas", "por-categoria", "habitos-hoy"].map((w) => leToca(w, de("tarea"))), [true, false, false]);
  assert.deepEqual(["tareas", "por-categoria", "habitos-hoy"].map((w) => leToca(w, de("proyecto"))), [true, true, true]);
  assert.equal(leToca("habitos-hoy", de("habito")), true);
  const gasto = resumirCambios({ registros: [{ id: "r", fila: {}, campos: null }] });
  assert.deepEqual(["tareas", "por-categoria", "plan-de-hoy"].map((w) => leToca(w, gasto)), [false, true, true]);
});
test("cambiar de tipo cuenta el de antes, y lo que no se conoce se redibuja siempre", () => {
  assert.equal(leToca("por-categoria", cambiosDe([n("1", "categoria")], { filas: [n("1", "tarea")] })), true);
  const texto = { tablas: new Set(["nodos"]), tipos: new Set(["nota"]), ids: new Set(["1"]), soloTexto: true };
  assert.equal(leToca("una-ventana-nueva", texto), true);
  assert.equal(leToca("tareas", undefined), true);
  assert.equal(leToca("tareas", { ...texto, tablas: new Set(["conexiones"]) }), true);
});
test("las ventanas nombradas existen, y las que no muestran textos de verdad no los leen", () => {
  const leer = (f) => readFileSync(new URL(`../docs/js/${f}.js`, import.meta.url), "utf8");
  const widgets = leer("widgets"), vivos = leer("datos-vivos");
  for (const [, xs] of vivos.matchAll(/^\s*(?:const [A-Z_]+ = (?:new Set\()?(?:\[.*)?LISTA\()?"([a-z][a-z -]+)"/gm)) for (const w of xs.split(" ")) assert.ok(widgets.includes(`"${w}":`), w);
  for (const f of ["hoy", "tareas", "agenda", "productividad", "semana", "salud", "finanzas", "plantas"]) assert.doesNotMatch(leer(f), /\.contenido\b|actualizado_en|editado_|\.ediciones|datos\.propias/, f);
});
