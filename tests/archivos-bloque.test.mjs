// Paso 317: qué imágenes y letras acepta un bloque. Lo que manda es el contenido, no el nombre ni lo que diga quien lo sube.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NOMBRE_ARCHIVO, TOPES_ARCHIVO, revisarArchivo } from "../docs/js/archivos-bloque.js";
import { TOPES } from "../docs/js/caja-reglas.js";
import { GUIA_DE_BLOQUES } from "../supabase/functions/mcp/guia-bloques.ts";

const leer = (r) => readFileSync(new URL("../" + r, import.meta.url));
const junta = (...xs) => new Uint8Array(Buffer.concat(xs.map((x) => (typeof x === "string" ? Buffer.from(x, "latin1") : Buffer.from(x)))));
const u32 = (n) => [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255];
const png = (a, b, ...mas) => junta("\x89PNG\r\n\x1a\n", u32(13), "IHDR", u32(a), u32(b), [8, 6, 0, 0, 0], u32(0), ...mas);

test("la web y el MCP usan el mismo archivo, y la guía dice los topes de verdad", () => {
  assert.deepEqual(leer("docs/js/archivos-bloque.js"), leer("supabase/functions/mcp/archivos-bloque.js"));
  assert.equal(TOPES.archivos, TOPES_ARCHIVO.porBloque);
  for (const x of [`hasta ${TOPES.hondo} uno dentro de otro (${TOPES.grillas} si son grillas`, `${TOPES.reglas.toLocaleString("es-CL").replace(/^(\d)(\d{3})$/, "$1.$2")} reglas`, `${TOPES.sombras} sombras, ${TOPES.animados} elementos moviéndose, ${TOPES.lienzos} lienzos`, `${TOPES.filtro / 1e6} millones`, `${TOPES_ARCHIVO.porBloque} archivos por bloque`, `${TOPES_ARCHIVO.lado} px`])
    assert.ok(GUIA_DE_BLOQUES.includes(x), x);
});
test("reconoce cada tipo por su contenido", () => {
  assert.deepEqual(revisarArchivo(png(40, 30)), { ok: true, tipo: "image/png", ancho: 40, alto: 30 });
  assert.deepEqual(revisarArchivo(junta([0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 1, 0xff, 0xc0, 0, 17, 8, 0, 30, 0, 40, 3, 0, 0])), { ok: true, tipo: "image/jpeg", ancho: 40, alto: 30 });
  assert.deepEqual(revisarArchivo(junta("RIFF", u32(0), "WEBPVP8X", [10, 0, 0, 0, 0, 0, 0, 0, 39, 0, 0, 29, 0, 0])), { ok: true, tipo: "image/webp", ancho: 40, alto: 30 });
  assert.deepEqual(revisarArchivo(new Uint8Array(leer("docs/bloques/muestra/gloock.woff2"))), { ok: true, tipo: "font/woff2" });
  const r = revisarArchivo(new Uint8Array(leer("docs/bloques/muestra/cerros.webp")));
  assert.deepEqual([r.tipo, r.ancho, r.alto], ["image/webp", 1400, 700]);
});
test("lo demás no pasa", () => {
  for (const [que, b] of [["vacío", []], ["svg", junta('<svg xmlns="http://www.w3.org/2000/svg" onload="x">')], ["html", junta("<html>")], ["gif", junta("GIF89a", [1, 0, 1, 0])], ["ttf", junta([0, 1, 0, 0, 0, 9])], ["png cortado", junta("\x89PNG\r\n\x1a\n")], ["jpg sin medidas", junta([0xff, 0xd8, 0xff, 0xd9])],
    ["png enorme", png(30000, 30000)], ["png larguísimo", png(1, 5000)], ["de cero", png(0, 9)], ["png con movimiento", png(9, 9, u32(8), "acTL", u32(1), u32(0), u32(0))], ["webp con movimiento", junta("RIFF", u32(0), "WEBPVP8X", [10, 0, 0, 0, 2, 0, 0, 0, 39, 0, 0, 29, 0, 0])], ["pesado", new Uint8Array(1_000_001)]])
    assert.equal(revisarArchivo(b instanceof Uint8Array ? b : new Uint8Array(b)).ok, false, que);
  for (const n of ["", "a", "Foto", "foto.png", "../x", "a b", "-a", "x".repeat(41)]) assert.ok(!NOMBRE_ARCHIVO.test(n), n);
});
