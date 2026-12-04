// Paso 140: el texto de los mensajes de Martita se parte en piezas seguras (docs/js/texto.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { leerTexto, leerLinea } from "../docs/js/texto.js";

test("texto simple: un párrafo por bloque, los saltos de línea se mantienen dentro", () => {
  assert.deepEqual(leerTexto("Hola\nque tal\n\nOtro"), [
    { tipo: "parrafo", piezas: [{ tipo: "texto", texto: "Hola\nque tal" }] },
    { tipo: "parrafo", piezas: [{ tipo: "texto", texto: "Otro" }] },
  ]);
  assert.deepEqual(leerTexto(""), []);
  assert.deepEqual(leerTexto(null), []);
});

test("negrita, cursiva y código en línea", () => {
  assert.deepEqual(leerLinea("Tienes **3 tareas** y *una* prueba: `agenda_de_hoy`"), [
    { tipo: "texto", texto: "Tienes " }, { tipo: "negrita", texto: "3 tareas" }, { tipo: "texto", texto: " y " },
    { tipo: "cursiva", texto: "una" }, { tipo: "texto", texto: " prueba: " }, { tipo: "codigo", texto: "agenda_de_hoy" },
  ]);
  // Un asterisco suelto o dentro de una palabra no es cursiva.
  assert.deepEqual(leerLinea("2 * 3 y nombre_de_archivo"), [{ tipo: "texto", texto: "2 * 3 y nombre_de_archivo" }]);
});

test("listas con viñeta y numeradas", () => {
  assert.deepEqual(leerTexto("Hoy:\n- Pan\n- **Leche**\n1. uno\n2) dos"), [
    { tipo: "parrafo", piezas: [{ tipo: "texto", texto: "Hoy:" }] },
    { tipo: "lista", numerada: false, items: [[{ tipo: "texto", texto: "Pan" }], [{ tipo: "negrita", texto: "Leche" }]] },
    { tipo: "lista", numerada: true, items: [[{ tipo: "texto", texto: "uno" }], [{ tipo: "texto", texto: "dos" }]] },
  ]);
});

test("bloque de código: lo de adentro queda tal cual", () => {
  assert.deepEqual(leerTexto("Mira:\n```js\nconst a = **1**;\n```\nfin"), [
    { tipo: "parrafo", piezas: [{ tipo: "texto", texto: "Mira:" }] },
    { tipo: "codigo", texto: "const a = **1**;" },
    { tipo: "parrafo", piezas: [{ tipo: "texto", texto: "fin" }] },
  ]);
});

test("títulos: una línea en negrita", () => {
  assert.deepEqual(leerTexto("## Resumen"), [{ tipo: "parrafo", piezas: [{ tipo: "negrita", texto: "Resumen" }] }]);
});

test("enlaces: solo http(s); el punto final no es parte del enlace", () => {
  assert.deepEqual(leerLinea("Ver [la web](https://aguwo.github.io/x) o https://supabase.com."), [
    { tipo: "texto", texto: "Ver " }, { tipo: "enlace", texto: "la web", url: "https://aguwo.github.io/x" },
    { tipo: "texto", texto: " o " }, { tipo: "enlace", texto: "https://supabase.com", url: "https://supabase.com" },
    { tipo: "texto", texto: "." },
  ]);
  // javascript: y otros esquemas quedan como texto, sin enlace.
  const malo = leerLinea("[clic](javascript:alert(1))");
  assert.ok(malo.every((p) => p.tipo === "texto"));
  assert.equal(malo.map((p) => p.texto).join(""), "[clic](javascript:alert(1))");
});

test("HTML escrito en el mensaje es solo texto", () => {
  assert.deepEqual(leerLinea('<img src=x onerror="alert(1)">'), [{ tipo: "texto", texto: '<img src=x onerror="alert(1)">' }]);
});
