// Paso 215: lo que la web calcula para los reportes (docs/js/reporte-contexto.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { navegador, filasDelContexto, resumenDe, arregladosPorAvisar } from "../docs/js/reporte-contexto.js";

test("el navegador en pocas palabras", () => {
  assert.equal(navegador("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"), "Chrome 131 · Android");
  assert.equal(navegador("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"), "Safari 18 · iOS");
  assert.equal(navegador("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0"), "Edge 131 · Windows");
  assert.equal(navegador("Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0"), "Firefox 133 · Linux");
  assert.equal(navegador(""), "Otro navegador · otro sistema");
});

test("lo que se envía, sin campos vacíos y con los errores al final", () => {
  const filas = filasDelContexto({ version: "0.12.11", apartado: "hoy", navegador: "Chrome 131 · Android", pantalla: "412×915", tema: "",
    errores: [{ cuando: "x", texto: "falló algo" }] });
  assert.deepEqual(filas, [["Versión", "v0.12.11"], ["Apartado", "hoy"], ["Navegador", "Chrome 131 · Android"], ["Pantalla", "412×915"], ["Error", "falló algo"]]);
  assert.deepEqual(filasDelContexto({}), []); // un reporte viejo o sin contexto
});

test("el resumen corta con puntos suspensivos", () => {
  assert.equal(resumenDe("  hola\n  mundo "), "hola mundo");
  assert.equal(resumenDe("a".repeat(70), 10), "aaaaaaaaa…");
});

test("se avisa lo arreglado una vez, y solo si tu web ya trae el arreglo", () => {
  const lista = [
    { id: "1", estado: "arreglado", arreglado_en: "0.12.11" },
    { id: "2", estado: "arreglado", arreglado_en: "0.12.12" }, // llega en una versión que todavía no tienes
    { id: "3", estado: "arreglado", arreglado_en: null },
    { id: "4", estado: "en_arreglo", arreglado_en: null },
    { id: "5", estado: "arreglado", arreglado_en: "0.12.9" },
  ];
  assert.deepEqual(arregladosPorAvisar(lista, ["5"], "0.12.11").map((r) => r.id), ["1", "3"]);
  assert.deepEqual(arregladosPorAvisar(lista, null, "0.12.12").map((r) => r.id), ["1", "2", "3", "5"]);
});

test("«Tocaste»: el botón, la cosa y la zona; nunca lo escrito en un campo", async () => {
  const { queSeToco } = await import("../docs/js/reporte-contexto.js");
  const el = (mapa) => ({ closest: (s) => mapa[Object.keys(mapa).find((k) => s.startsWith(k))] ?? null });
  const boton = { matches: () => false, getAttribute: () => null, textContent: "Guardar" };
  const cosa = { dataset: { nodo: "n1" } };
  assert.equal(queSeToco(el({ "button": boton, "[data-nodo]": cosa }), { nodo: () => ({ titulo: "Comprar pan", tipos: { nombre: "Tarea" } }) }), "Botón «Guardar», en Tarea «Comprar pan»");
  const campo = { matches: (s) => s === "input, textarea, select", getAttribute: () => "Contraseña", textContent: "secreto", value: "secreto" };
  assert.equal(queSeToco(el({ "button": campo })), "Campo «Contraseña»");
  assert.equal(queSeToco(el({})), "El fondo");
  assert.equal(queSeToco(el({ "button": boton, "[data-nodo]": cosa }), { nodo: () => ({ titulo: "Ajena", compartido_en: "p" }), ajenos: ["Guardar"] }), "Botón, en algo compartido");
});
