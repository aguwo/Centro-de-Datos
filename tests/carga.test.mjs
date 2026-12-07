// Paso 238: los tiempos y el texto de las pantallas de carga (docs/js/carga-tiempos.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { ESPERA, MINIMO, faltaPara, tocaSaludar, saludoDeLaHora, fechaDeHoy, primerNombre } from "../docs/js/carga-tiempos.js";

test("carga: antes de 300 ms no espera nada; si se vio, completa 500 ms a la vista y no más", () => {
  assert.equal(ESPERA, 300); assert.equal(MINIMO, 500);
  assert.equal(faltaPara(0, 0), 0);
  assert.equal(faltaPara(0, 299), 0, "llegó antes de verse: se pinta al tiro");
  assert.equal(faltaPara(0, 300), 500, "recién apareció: se queda 500 ms");
  assert.equal(faltaPara(0, 650), 150);
  assert.equal(faltaPara(0, 800), 0);
  assert.equal(faltaPara(0, 5000), 0, "una carga larga no se alarga");
});

test("carga: el saludo sale solo en la primera lectura (si no, nadie avisaría para quitarlo)", () => {
  assert.equal(tocaSaludar({ cargado: false, intentado: false }), true);
  assert.equal(tocaSaludar({ cargado: false, intentado: true }), false, "la primera lectura falló y la sesión se renovó");
  assert.equal(tocaSaludar({ cargado: true, intentado: true }), false);
});

test("carga: buenos días, buenas tardes y buenas noches en sus bordes", () => {
  for (const [h, s] of [[0, "Buenas noches"], [5, "Buenas noches"], [6, "Buenos días"], [11, "Buenos días"], [12, "Buenas tardes"], [19, "Buenas tardes"], [20, "Buenas noches"], [23, "Buenas noches"]])
    assert.equal(saludoDeLaHora(h), s, `${h} h`);
});

test("carga: la fecha del saludo y el primer nombre", () => {
  assert.equal(fechaDeHoy(new Date(2026, 11, 7, 12)), "Lunes, 7 de diciembre");
  assert.equal(primerNombre("  Cuenta de prueba "), "Cuenta");
  assert.equal(primerNombre(undefined), "");
  assert.equal(primerNombre(""), "");
});
