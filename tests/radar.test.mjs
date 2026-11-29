// Paso 135: el radar de Martita (lo que no necesita internet).
import { test } from "node:test";
import assert from "node:assert/strict";
import { tocaBuscar, pregunta, leerHallazgos, contenidoDe } from "../radar-pc/radar.mjs";

const radar = (props) => ({ titulo: "Fondos en Concepción", contenido: "Busco financiar a Martita.", props });

test("le toca buscar según su frecuencia, y nunca si está pausado", () => {
  assert.equal(tocaBuscar(radar({}), "2026-11-29"), true); // nunca ha buscado
  assert.equal(tocaBuscar(radar({ frecuencia: "Semanal", ultima_busqueda: "2026-11-25" }), "2026-11-29"), false);
  assert.equal(tocaBuscar(radar({ frecuencia: "Semanal", ultima_busqueda: "2026-11-22" }), "2026-11-29"), true);
  assert.equal(tocaBuscar(radar({ frecuencia: "Diaria", ultima_busqueda: "2026-11-28" }), "2026-11-29"), true);
  assert.equal(tocaBuscar(radar({ ultima_busqueda: "2026-11-25" }), "2026-11-29"), false); // sin frecuencia = semanal
  assert.equal(tocaBuscar(radar({ activo: false }), "2026-11-29"), false);
});

test("la pregunta lleva el tema, el lugar, tu contexto y lo que ya encontró", () => {
  const p = pregunta(radar({ que_buscar: "fondos concursables", lugar: "Concepción", ultima_busqueda: "2026-11-22" }),
    [{ titulo: "Semilla Inicia", enlace: "https://corfo.cl/semilla" }], "2026-11-29");
  for (const parte of ["fondos concursables", "Dónde: Concepción", "Busco financiar a Martita.", "desde 2026-11-22", "Semilla Inicia https://corfo.cl/semilla"])
    assert.ok(p.includes(parte), parte);
  assert.ok(!pregunta(radar({})).includes("Ya se lo contaste")); // sin previos, no lo menciona
});

test("lee el JSON de la respuesta aunque venga con texto alrededor, sin repetir enlaces", () => {
  const texto = 'Encontré esto:\n[{"titulo":"A","enlace":"https://x.cl/a/","cierre":"2026-12-15"},' +
    '{"titulo":"A otra vez","enlace":"https://x.cl/a?utm=1"},{"titulo":"Vieja","enlace":"https://corfo.cl/semilla"},' +
    '{"titulo":"Sin enlace"},{"titulo":"B","enlace":"https://x.cl/b","cierre":"pronto"}]';
  const h = leerHallazgos(texto, [{ enlace: "https://corfo.cl/semilla" }]);
  assert.deepEqual(h.map((x) => [x.titulo, x.cierre]), [["A", "2026-12-15"], ["B", null]]);
  assert.deepEqual(leerHallazgos("No encontré nada nuevo."), []);
  assert.deepEqual(leerHallazgos("[esto no es json]"), []);
});

test("el contenido de la nota junta resumen, por qué, cómo aplicarlo y el cierre", () => {
  assert.equal(contenidoDe({ resumen: "Un fondo.", por_que: "Financia prototipos.", como_aplicarlo: "Postular a Martita.", cierre: "2026-12-15" }),
    "Un fondo.\n\n**Por qué te sirve:** Financia prototipos.\n\n**Cómo aplicarlo:** Postular a Martita.\n\n**Cierra:** 2026-12-15");
});
