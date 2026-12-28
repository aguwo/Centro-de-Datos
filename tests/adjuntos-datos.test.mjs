// Paso 339: docs/js/adjuntos-datos.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mencionEn, paraMencionar, ponerMencion, ponerArchivo, archivosDelPlan, revisarArchivos, nombreDeArchivo } from "../docs/js/adjuntos-datos.js";

const nodo = (titulo, clave = "nota", estado = null) => ({ id: "abcdef12-0000", titulo, estado, tipos: { clave } });

test("@ al comienzo o tras un espacio, no en un correo", () => {
  assert.deepEqual(mencionEn("mira @plan de", 13), { desde: 5, busca: "plan de" });
  assert.equal(mencionEn("a@b.cl", 6), null);
  assert.equal(mencionEn("mira @ ahora", 12), null);
});
test("solo notas y tareas, sin tildes, y queda con su id y sin @", () => {
  const van = paraMencionar([nodo("Décision uno"), nodo("Decisión dos", "tarea", "Hecho"), nodo("Decisión", "proyecto")], "decis");
  assert.deepEqual(van.map((n) => n.titulo), ["Décision uno", "Decisión dos"]);
  assert.deepEqual(ponerMencion("mira @dec ya", { desde: 5 }, 9, nodo("Uno")), { texto: "mira «Uno» (nota abcdef12)  ya", cursor: 27 });
});
test("un archivo del centro va con su id entero y, si calzó por dentro, la página", () => {
  const a = { id: "11111111-2222-3333-4444-555555555555", nombre: "guía «3»\n@.pdf", paginas: 9, partes: [{ pagina: 4 }] };
  assert.equal(ponerArchivo("lee @gui", { desde: 4 }, 8, a).texto, `lee «guía 3 .pdf» (archivo ${a.id}, pág. 4) `);
  assert.equal(ponerArchivo("@gui", { desde: 0 }, 4, { ...a, nombre: "x.png", paginas: null, partes: [] }).texto, `«x.png» (archivo ${a.id}) `);
});
test("los archivos de un plan: los suyos y los de sus sesiones", () => {
  const f = (id, origen, plan, sesion) => ({ id, origen, plan, sesion, creado: id });
  const van = archivosDelPlan([f("1", "subido", "p", ""), f("2", "sesion", null, "web.a"), f("3", "sesion", null, "web.b"), f("4", "subido", "q", "")], "p", ["web.a"]);
  assert.deepEqual(van.map((x) => x.id), ["2", "1"]);
});
test("los muy grandes y los de más se avisan; el nombre no lleva rutas", () => {
  const r = revisarArchivos([{ name: "a", size: 30e6 }, { name: "b", size: 1 }]);
  assert.equal(r.van.length, 1);
  assert.equal(r.no.length, 1);
  assert.ok(!nombreDeArchivo("../../x\ny").includes("/"));
});
