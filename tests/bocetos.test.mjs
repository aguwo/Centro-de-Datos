// Paso 324: qué boceto hay abierto en cada página, sacado de las filas del buzón.
import { test } from "node:test";
import assert from "node:assert/strict";
import { bocetosAbiertos, trabajando, sinTomar, demora, arreglarSolo, claveDe, nuevaConversacion } from "../docs/js/bocetos-datos.js";

let n = 0;
const fila = (conversacion, mas) => ({ id: "f" + ++n, conversacion, autor: "agustin", estado: "listo", intentos: 0, creado: `2026-12-23T10:00:${String(n).padStart(2, "0")}Z`, texto: "x", ...mas });
test("la conversación lleva la página, fija o carpeta", () => {
  assert.match(nuevaConversacion({ fija: "salud-hoy" }), /^bloque:salud-hoy:[0-9a-f-]{36}$/);
  assert.equal(claveDe({ carpeta: "abc" }), "abc");
});
test("el más nuevo sin cerrar de cada página, venga en el orden que venga", () => {
  const a = fila("bloque:hoy:1"), fin = fila("bloque:hoy:1", { fin: "descartado" }), b = fila("bloque:hoy:2"), v = fila("bloque:hoy:2", { autor: "martita", nombre: "T", responde_a: b.id }), c = fila("bloque:salud:3", { estado: "procesando" });
  const m = bocetosAbiertos([c, v, fin, b, a]);
  assert.deepEqual([...m.keys()].sort(), ["hoy", "salud"]);
  assert.equal(m.get("hoy").conversacion, "bloque:hoy:2");
  assert.deepEqual(m.get("hoy").versiones, [v]);
  assert.equal(trabajando(m.get("hoy")), false);
  assert.equal(trabajando(m.get("salud")), true);
});
test("cerrado el último, no revive uno anterior", () => {
  const m = bocetosAbiertos([fila("bloque:hoy:1"), fila("bloque:hoy:2"), fila("bloque:hoy:2", { fin: "aprobado" })]);
  assert.equal(m.size, 0);
});
test("un cambio a un bloque puesto: la base no es una versión", () => {
  const base = fila("bloque:hoy:1", { autor: "martita", nombre: "T", base: true, bloque: { id: "b1", version: 3 } }), p = fila("bloque:hoy:1", { estado: "procesando", sobre: base.id });
  const b = bocetosAbiertos([p, base]).get("hoy");
  assert.deepEqual([b.bloque, b.base, b.versiones, b.pedidos], [{ id: "b1", version: 3 }, base.id, [], [p]]);
  assert.equal(trabajando(b), true);
  assert.equal(bocetosAbiertos([base]).size, 0);
  const solo = fila("bloque:hoy:9", { bloque: { id: "b1", version: 3 }, de: "f0" });
  assert.deepEqual([bocetosAbiertos([solo]).get("hoy").bloque.id, bocetosAbiertos([solo]).get("hoy").base], ["b1", "f0"]); // la base quedó fuera de lo leído
});
test("sin que Martita lo tome en 40 s, se dice", () => {
  const [b] = bocetosAbiertos([fila("bloque:hoy:1", { estado: "procesando", creado: "2026-12-23T10:00:00Z" })]).values(), t = Date.parse("2026-12-23T10:00:00Z");
  assert.equal(sinTomar(b, t + 30_000), false);
  assert.equal(sinTomar(b, t + 50_000), true);
  b.ultimo.intentos = 1;
  assert.equal(sinTomar(b, t + 50_000), false);
  assert.equal(demora(b, t + 50_000), false);
  assert.equal(demora(b, t + 301_000), true);
});
test("arreglar solo: una vez por versión, y nunca un arreglo de un arreglo", () => {
  const p = fila("bloque:hoy:1"), v = fila("bloque:hoy:1", { autor: "martita", nombre: "T", responde_a: p.id }), uno = (fs) => bocetosAbiertos(fs).get("hoy");
  assert.equal(arreglarSolo(uno([p, v]), v), true);
  const f = fila("bloque:hoy:1", { falla: "uy", sobre: v.id }), w = fila("bloque:hoy:1", { autor: "martita", nombre: "T", responde_a: f.id });
  assert.equal(arreglarSolo(uno([p, v, f]), v), false);
  assert.equal(arreglarSolo(uno([p, v, f, w]), w), false);
});
test("«listo» sin su respuesta sigue en curso, y lo guardado no cuenta como pedido", () => {
  const p = fila("bloque:hoy:1"), v = fila("bloque:hoy:1", { autor: "martita", nombre: "T", responde_a: p.id }), g = { id: "b", version: 1, de: v.id };
  assert.equal(trabajando(bocetosAbiertos([p]).get("hoy")), true);
  const b = bocetosAbiertos([p, v, fila("bloque:hoy:1", { guardado: g })]).get("hoy");
  assert.equal(trabajando(b), false);
  assert.deepEqual(b.guardado, g);
});
