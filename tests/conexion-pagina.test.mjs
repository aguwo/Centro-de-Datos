// Cómo se conecta una página de la galería con el centro, y las mejoras de sus bloques.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GALERIA } from "../docs/js/galeria-datos.js";
import { PAGINAS, PROPIO, bloquesDe } from "../docs/js/galeria-paginas-datos.js";
import { HUELLAS, huellaDe, originalDe, recibe } from "../docs/js/galeria-versiones.js";
import { dondeViven, loQueFalta, loQueReconoce, paginaDeGaleria, sinMarcar, sumarBloques } from "../docs/js/conexion-pagina.js";

const codigo = (id) => readFileSync(new URL(`../docs/bloques/galeria/${id}.js`, import.meta.url), "utf8");
test("la última huella de cada bloque es la de su código de hoy", async () => {
  assert.deepEqual(Object.keys(HUELLAS).sort(), GALERIA.map((b) => b.id).sort());
  for (const b of GALERIA) {
    const h = await huellaDe(codigo(b.id));
    assert.equal(HUELLAS[b.id].at(-1), h, `Cambiaste ${b.id}: AGREGA "${h}" al final de su lista en galeria-versiones.js, sin quitar las de antes (si ya estaba, muévela al final)`);
  }
  const todas = Object.values(HUELLAS).flat();
  assert.equal(new Set(todas).size, todas.length, "una huella repetida");
});
test("la mejora llega solo a una copia sin modificar y nunca hacia atrás", async () => {
  const h = { a: [await huellaDe("uno"), await huellaDe("dos")], b: [await huellaDe("otro")] };
  assert.deepEqual(await originalDe("dos", h), { id: "a", n: 1 });
  assert.equal(await recibe("uno", "dos", h), true);
  assert.equal(await recibe("dos", "uno", h), false, "la web vieja de otro aparato");
  assert.equal(await recibe("dos", "dos", h), false);
  assert.equal(await recibe("uno, cambiado", "dos", h), false);
  assert.equal(await recibe("uno", "tres", h), false, "un código que esta web no conoce");
  assert.equal(await recibe("uno", "otro", h), false);
});
test("cada página declara justo lo que sus bloques muestran, anotan y crean", () => {
  for (const p of PAGINAS) {
    const permisos = bloquesDe(p).flatMap((b) => b.permisos), de = (f) => [...new Set(permisos.filter(f).map((x) => x.split(":")[2]))].sort();
    const formularios = bloquesDe(p).flatMap((b) => [...codigo(b.id).matchAll(/(?:data-formulario="|formulario: ")(?:(?:nuevo|anotar):(\w+)|objetivo-(ahorro)|crear-(cuenta):|nuevo-(ejercicio):|objetivo-(peso)|(comer):)/g)].map((m) => m[1] ?? (m[2] || m[5] ? "objetivo" : m[6] ? "alimento" : m[3] ?? m[4])));
    assert.deepEqual([...p.muestra].sort(), de((x) => x.startsWith("leer:")), p.id);
    assert.deepEqual([...p.anota].sort(), de((x) => !x.startsWith("leer:")), p.id);
    assert.deepEqual([...p.guarda].sort(), [...new Set([...formularios, ...p.necesita.map((x) => x.alguno[0])])].sort(), p.id);
    for (const x of p.necesita) assert.ok(x.alguno.length && x.texto && x.boton, p.id);
  }
});

const nodo = (id, clave, padre_id = null, mas = {}) => ({ id, titulo: id, tipos: { clave }, padre_id, owner_id: "yo", ...mas });
const tipos = new Map([["area", { contiene: ["*"] }], ["categoria", { contiene: ["suscripcion"] }]]);
const viven = (tipo, nodos, conexiones) => dondeViven(tipo, { nodos, nodo: new Map(nodos.map((n) => [n.id, n])), tipos, conexiones, yo: "yo" });
test("lo nuevo va donde ya viven las cosas de su tipo", () => {
  const A = nodo("A", "area"), B = nodo("B", "area");
  assert.equal(viven("cuenta", [A]), null, "no hay ninguna: en la de la página");
  assert.equal(viven("cuenta", [A, B, nodo("1", "cuenta", "A"), nodo("2", "cuenta", "A"), nodo("3", "cuenta", "B")]), "A");
  assert.equal(viven("tarea", [A, B, nodo("1", "tarea", "A"), nodo("2", "tarea", "B")]), null, "repartidas: sin un lugar claro");
  assert.equal(viven("cuenta", [A, nodo("1", "cuenta")]), null, "lo suelto no es un lugar");
  assert.equal(viven("tarea", [A, B, nodo("1", "tarea", "A"), nodo("2", "tarea", "B")], [{ origen_id: "1", destino_id: "plan", relacion: "paso_de" }]), "B", "los pasos de un plan no cuentan");
  const compartida = nodo("C", "area", null, { compartido_en: "C" });
  assert.equal(viven("tarea", [compartida, nodo("1", "tarea", "C", { compartido_en: "C" })]), null, "nunca a un proyecto compartido");
});
test("qué falta y qué reconoce", () => {
  const plata = PAGINAS.find((p) => p.id === "mi-plata"), cuenta = nodo("c", "cuenta");
  assert.equal(loQueFalta(plata, []).alguno[0], "cuenta");
  assert.equal(loQueFalta(plata, [cuenta]).alguno[0], "categoria");
  assert.equal(loQueFalta(plata, [cuenta, nodo("k", "categoria")]), null);
  assert.equal(loQueFalta(PAGINAS.find((p) => p.id === "mi-semana"), [nodo("h", "habito")]), null, "basta uno");
  assert.equal(loQueReconoce(plata, [cuenta, nodo("k", "categoria"), nodo("l", "categoria")]), "1 cuenta, 2 categorías");
});
test("la página es siempre la misma, también la de antes de la marca", () => {
  const p = PAGINAS[0], suya = nodo("x", "area", null, { titulo: p.nombre + " 2", props: { icono: p.icono } }), vista = [{ programado: "b1" }];
  const disposiciones = new Map([["carpeta:x", vista]]);
  assert.equal(sinMarcar(p, { nodos: [suya], disposiciones, yo: "yo" }), "x");
  assert.equal(sinMarcar(p, { nodos: [{ ...suya, titulo: p.nombre + " de Ana" }], disposiciones, yo: "yo" }), null);
  assert.equal(sinMarcar(p, { nodos: [suya], disposiciones: new Map(), yo: "yo" }), null, "una carpeta con ese nombre, sin sus bloques, no es");
  assert.equal(paginaDeGaleria(new Map([["galeria:" + p.id, [{ carpeta: "x" }]]]), "x"), p.id);
  assert.equal(paginaDeGaleria(new Map([["galeria:" + p.id, []]]), null), null);
});
test("los bloques que faltaban van antes de lo guardado en la página", () => {
  const n = { programado: "n" }, a = { programado: "a" };
  assert.deepEqual(sumarBloques([a, PROPIO], [n], PROPIO), [a, n, PROPIO]);
  assert.deepEqual(sumarBloques([a], [n], PROPIO), [a, n]);
  assert.deepEqual(sumarBloques([], [n], PROPIO), [n, PROPIO]);
});
