// Paso 223: la vista elegida se recuerda por su nombre, y lo guardado antes (una copia de las columnas) se reconoce
// por sus ventanas. Así una ventana nueva en una vista le llega también a quien ya la había elegido.
import { test } from "node:test";
import assert from "node:assert/strict";
import { guardarVista, vistaGuardada } from "../docs/js/vistas.js";

const vistas = [
  { nombre: "Resumen", columnas: [{ widgets: ["servidor-cabecera", "servidor-medidores"] }] },
  { nombre: "Archivos", columnas: [{ widgets: ["servidor-cabecera", "servidor-archivos"] }] },
  { nombre: "Flujo", columnas: [{ ancho: 2.2, widgets: ["flujo-alertas", "flujo-sesiones", "flujo-metas"] }, { widgets: ["flujo-numeros"] }] },
];

test("al elegir una vista se guardan sus columnas con su nombre en la primera", () => {
  const g = guardarVista(vistas[2]);
  assert.equal(g[0].vista, "Flujo");
  assert.deepEqual(g[0].widgets, vistas[2].columnas[0].widgets);
  assert.equal(g[1].vista, undefined);
  assert.equal(vistas[2].columnas[0].vista, undefined); // no toca la vista de apartados.js
});

test("lo guardado con nombre vale la vista de hoy, aunque haya cambiado", () => {
  assert.equal(vistaGuardada(vistas, [{ vista: "Flujo", widgets: ["flujo-alertas"] }]), vistas[2]);
  assert.equal(vistaGuardada(vistas, guardarVista(vistas[1])), vistas[1]);
});

test("una copia vieja sin nombre se reconoce por sus ventanas (la de Flujo antes de la ventana nueva)", () => {
  const vieja = [{ ancho: 2.2, widgets: ["flujo-alertas", "flujo-metas"] }, { ancho: 1.2, widgets: ["flujo-numeros"] }];
  assert.equal(vistaGuardada(vistas, vieja), vistas[2]);
  assert.equal(vistaGuardada(vistas, [{ widgets: [{ pieza: "servidor-archivos", alto: 300 }, ["servidor-cabecera"]] }]), vistas[1]);
});

test("lo que no es ninguna vista, una vista que ya no existe o algo raro: null (vale tal cual)", () => {
  assert.equal(vistaGuardada(vistas, [{ widgets: ["flujo-alertas", "servidor-archivos"] }]), null);
  assert.equal(vistaGuardada(vistas, [{ vista: "Borrada", widgets: ["flujo-alertas"] }]), null);
  assert.equal(vistaGuardada(vistas, [{ widgets: ["servidor-cabecera"] }]), null); // calza en Resumen y en Archivos
  for (const raro of [null, undefined, "x", {}, [], [{}], [{ widgets: "no" }]]) assert.equal(vistaGuardada(vistas, raro), null);
});
