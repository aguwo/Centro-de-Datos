// Las reglas de lo que se revisa al guardar (supabase/functions/mcp/revisar.js). Datos inventados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { avisosDeNota, parecido, parecidos, textoParaBuscar } from "../supabase/functions/mcp/revisar.js";
import { parecidosEnLaWeb, avisosDeNotaEnPantalla, ultimosUsados } from "../docs/js/revisar-web.js";
import { readFileSync } from "node:fs";

test("parecido: lo mismo escrito de otra forma", () => {
  assert.equal(parecido("Renovar el pasaporte", "renovar pasaporte."), "palabras");
  assert.equal(parecido("Comprar pan", "COMPRAR PAN"), "igual");
  assert.equal(parecido("Planear vacaciones", "Planear vacasiones"), "letras");
  assert.equal(parecido("Barra nueva. Detalle: con botones", "BARRA NUEVA. DETALLE: otra cosa"), "igual");
});

test("parecido: lo que se distingue a propósito no cuenta", () => {
  for (const [a, b] of [["Guía 1", "Guía 2"], ["Guía de física", "Guía de física 2"], ["Certamen A", "Certamen B"], ["Cálculo I", "Cálculo II"],
    ["Revisar cuentas de junio", "Revisar cuentas de julio"], ["Cumpleaños de Ana", "Cumpleaños de Ada"],
    ["Decisión 2026-12-01: colores", "Decisión 2026-12-09: colores"], ["Pagar la luz", "Pagar el agua"], ["Fernanda Soto", "Fernando Soto"], ["", ""]]) {
    assert.equal(parecido(a, b), null, `${a} / ${b}`);
  }
});

test("parecidos: otro tipo, otro día, ya hecha, ajena o corta en otra carpeta no frenan", () => {
  const nuevo = { tipo: "tarea", titulo: "Entregar informe final", fecha: "2026-12-30", padre_id: "a" };
  const base = { id: "1", tipo: "tarea", titulo: "Entregar informe final", padre_id: "a" };
  const hay = (n, x = nuevo, o) => parecidos(x, [{ ...base, ...n }], o).length;
  assert.equal(hay({}), 1);
  assert.equal(hay({ padre_id: "b" }), 0);
  const largo = { ...nuevo, titulo: "Entregar informe final de laboratorio de física" };
  assert.equal(hay({ titulo: largo.titulo, padre_id: "b" }, largo), 1);
  assert.equal(hay({ tipo: "nota" }), 0);
  assert.equal(hay({ estado: "Hecho" }), 0);
  assert.equal(hay({ fecha: "2026-12-31" }), 0);
  assert.equal(hay({ fecha: "2026-12-30T15:00:00Z" }), 1);
  assert.equal(hay({ fecha: "2026-12-30T15:00:00Z" }, { ...nuevo, fecha: "2026-12-30T19:00:00Z" }), 0);
  assert.equal(hay({ titulo: largo.titulo, padre_id: "b", compartido: true }, largo), 0);
  const corto = { tipo: "evento", titulo: "Certamen 1", padre_id: "a" };
  assert.equal(hay({ ...corto, padre_id: "b" }, corto), 0);
  assert.equal(hay({ ...corto, padre_id: "bandeja" }, corto, { suelto: "bandeja" }), 1);
});

test("textoParaBuscar no deja órdenes del buscador", () => {
  assert.equal(textoParaBuscar('Ver "calce.mjs" -ya or no. Detalle: largo'), "ver calce mjs ya no");
});

test("avisos de una nota: nada si está bien; uno por cada cosa si no", () => {
  const avisos = (titulo, contenido, antes) => avisosDeNota({ titulo, contenido }, antes);
  assert.deepEqual(avisos("Ideas para el viaje", "## Comida\nalgo\n## Hoteles\nalgo por $ 30.000"), []);
  assert.deepEqual(avisos("Cómo pagar la patente", "En la web."), []);
  assert.match(avisos("Almuerzo", "Gasté $5.000 en el casino")[0], /gasto/);
  assert.match(avisos("Llamar al dentista", "")[0], /tarea/);
  const dos = "## Decisión: color de la casa\nazul\n## Receta de pan amasado\nharina";
  assert.match(avisos("Varios", dos)[0], /mezclar temas/);
  assert.deepEqual(avisos("Plan 2026-12-29: casa", dos), []);
  assert.deepEqual(avisos("Tesis", "## Proyecto de título\nx\n## Plan de trabajo\ny"), []);
  assert.deepEqual(avisos("Varios", dos, 10), []);
  assert.match(avisos("Viaje", "a".repeat(10_001))[0], /una nota por tema/);
  assert.match(avisos("Wiki 5 · La web", "a".repeat(20_001), 19_000)[0], /no la dividas/);
  assert.deepEqual(avisos("Viaje", "a".repeat(15_000), 12_000), []);
});

// La web sigue las mismas reglas que el conector: es el mismo archivo, y aquí se prueba cómo le pasa sus datos.
test("la web y el conector revisan con el mismo archivo", () => {
  assert.equal(readFileSync(new URL("../docs/js/revisar.js", import.meta.url), "utf8"), readFileSync(new URL("../supabase/functions/mcp/revisar.js", import.meta.url), "utf8"));
});

test("con los nodos como los tiene la web, encuentra lo parecido y respeta lo compartido", () => {
  const nodo = (id, titulo, mas = {}) => ({ id, titulo, tipos: { clave: "tarea" }, ...mas });
  const datos = { todos: [{ id: "b", titulo: "Bandeja", tipos: { clave: "area" } }, nodo("1", "Comprar pan", { padre_id: "b" }),
    nodo("2", "Regar", { estado: "Hecho" }), nodo("3", "Llamar al banco", { compartido_en: "p", padre_id: "p" })] };
  const ids = (titulo) => parecidosEnLaWeb(datos, { tipo: "tarea", titulo }).map((n) => n.id);
  assert.deepEqual(ids("comprar pan"), ["1"]);
  assert.deepEqual(ids("Regar"), []);
  assert.deepEqual(ids("Llamar al banco"), []);
  assert.deepEqual(avisosDeNotaEnPantalla("Tengo que llamar", ""), ["Parece algo por hacer: quizá va como tarea."]);
});

test("Anotar parte con la última cuenta y categoría que todavía existen", () => {
  const de = (clave) => ({ tipos: { clave } });
  const nodo = new Map([["a", de("cuenta")], ["b", de("cuenta")], ["c", de("categoria")]]);
  const registros = [{ clase: "gasto", nodo_id: "a", otro_id: "c" }, { clase: "gasto", nodo_id: "b", otro_id: "borrada" }, { clase: "ingreso", nodo_id: "a" }];
  assert.deepEqual(ultimosUsados(registros, nodo, "gasto"), { cuenta: "b", categoria: "c" });
  assert.deepEqual(ultimosUsados(registros, nodo, "ingreso"), { cuenta: "a", categoria: null });
});
