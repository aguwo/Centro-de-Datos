import test from "node:test";
import assert from "node:assert/strict";
import { lineasDeParche, comentarioDeLinea, sumarAlBorrador, lineasFijas, parejasDeFotos } from "../docs/js/cambios-datos.js";

test("cada línea del parche lleva su número real", () => {
  const l = lineasDeParche("@@ -10,3 +20,4 @@ f()\n igual\n-fuera\n+uno\n+dos\n fin\n\\ No newline at end of file");
  assert.deepEqual(l.map((x) => [x.signo, x.numero, x.texto]), [["@", null, "@@ -10,3 +20,4 @@ f()"], [" ", 20, "igual"], ["-", 11, "fuera"], ["+", 21, "uno"], ["+", 22, "dos"], [" ", 23, "fin"]]);
  assert.deepEqual(lineasDeParche(undefined), []); // binario
});

test("los comentarios se juntan sin pisar lo escrito", () => {
  const c = comentarioDeLinea(7, "a.js", { signo: "-", numero: 3, texto: "  x = 1 " });
  assert.equal(c, "En el PR #7, a.js, línea 3 (quitada) («x = 1»): ");
  assert.equal(sumarAlBorrador("", c), c);
  assert.equal(sumarAlBorrador("antes: esto\n", c), `antes: esto\n${c}`);
});

test("las dos líneas fijas del PR", () => {
  assert.deepEqual(lineasFijas("## x\n\nQué cambia: algo\r\n\nPruebas según Claude Code: pasaron (9)"), { cambia: "algo", pruebas: "pasaron (9)" });
  assert.deepEqual(lineasFijas(null), { cambia: "", pruebas: "" });
});

test("las fotos se juntan en parejas, la más nueva de cada lado", () => {
  const p = parejasDeFotos([{ nombre: "despues-el-menu.png", id: 2 }, { nombre: "Antes-el-menu.jpg", id: 1 }, { nombre: "despues-el-menu.png", id: 0 }, { nombre: "boceto.png" }, { nombre: "después-pie.webp", id: 3 }]);
  assert.deepEqual(p.map((x) => [x.que, x.antes?.id ?? null, x.despues?.id ?? null]), [["el menu", 1, 2], ["pie", null, 3]]);
});
