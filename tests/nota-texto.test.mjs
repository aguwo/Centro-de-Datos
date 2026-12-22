// Paso 296: el formato de las notas (docs/js/nota-texto.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { leerNota, marcarCasilla, darFormato, alEnter } from "../docs/js/nota-texto.js";

const plano = (ps) => ps.map((p) => p.texto).join("");
// Aplica un cambio y muestra lo elegido entre ‹ ›.
const ver = (t, c) => { const r = t.slice(0, c.desde) + c.nuevo + t.slice(c.hasta); return r.slice(0, c.ini) + "‹" + r.slice(c.ini, c.fin) + "›" + r.slice(c.fin); };
const f = (marcado, accion) => { const ini = marcado.indexOf("‹"), fin = marcado.indexOf("›") - 1, t = marcado.replace(/[‹›]/g, ""); return ver(t, darFormato(t, ini, fin, accion)); };

test("títulos, párrafos, citas, rayas y código, cada uno con su línea", () => {
  const b = leerNota("# Plan\nuno\ndos\n\n> ojo\n---\n```\n## no\n```");
  assert.deepEqual(b.map((x) => [x.tipo, x.linea]), [["titulo", 0], ["parrafo", 1], ["cita", 4], ["raya", 5], ["codigo", 6]]);
  assert.equal(b[0].nivel, 1);
  assert.equal(plano(b[1].piezas), "uno\ndos");
  assert.equal(b[4].texto, "## no");
});
test("un título guarda sus # si son parte de una palabra; una línea larguísima no traba la web", () => {
  assert.equal(plano(leerNota("## C#")[0].piezas), "C#");
  assert.equal(plano(leerNota("## Plan ##")[0].piezas), "Plan");
  assert.equal(f("## C‹›#", "titulo"), "C‹›#");
  const antes = Date.now();
  leerNota("# a" + " ".repeat(40000) + "b\n|a|\n|" + "-".repeat(40000) + "x|");
  assert.ok(Date.now() - antes < 300);
});
test("listas: una adentro de otra, casillas y números que no parten en 1", () => {
  const [l, n] = leerNota("- a\n  - b\n  - [x] c\n- [ ] d\n\n3. e\n4. f");
  assert.deepEqual(l.items.map((i) => [plano(i.piezas), i.hecho, i.linea]), [["a", null, 0], ["d", false, 3]]);
  assert.deepEqual(l.items[0].dentro[0].items.map((i) => [plano(i.piezas), i.hecho]), [["b", null], ["c", true]]);
  assert.equal(n.numerada && n.desde, 3);
  assert.equal(leerNota("- a\n1. b").length, 2);
  assert.equal(leerNota("    - con sangría\n- afuera").length, 2);
});
test("tablas; una fila suelta es texto", () => {
  const [t] = leerNota("| A | B |\n| --- | --- |\n| 1 | **2** |");
  assert.deepEqual([t.tipo, t.cabeza.map(plano), t.filas.map((x) => x.map(plano))], ["tabla", ["A", "B"], [["1", "2"]]]);
  assert.equal(leerNota("| A | B |")[0].tipo, "parrafo");
});
test("HTML y enlaces raros quedan como texto", () => {
  assert.ok(leerNota("<b>x</b> [a](javascript:1)")[0].piezas.every((p) => p.tipo === "texto"));
  assert.deepEqual(leerNota(null), []);
});
test("marcar una casilla cambia solo su línea", () => {
  assert.equal(marcarCasilla("x\n- [ ] a [ ]\n- [ ] b", 1, true), "x\n- [x] a [ ]\n- [ ] b");
  assert.equal(marcarCasilla("- [X] a", 0, false), "- [ ] a");
  assert.equal(marcarCasilla("- a", 0, true), null);
  assert.equal(marcarCasilla("a", 7, true), null);
});
test("negrita y cursiva: poner, quitar y juntas", () => {
  assert.equal(f("un ‹perro› feo", "negrita"), "un **‹perro›** feo");
  assert.equal(f("un **‹perro›** feo", "negrita"), "un ‹perro› feo");
  assert.equal(f("un **‹perro›**", "cursiva"), "un ***‹perro›***");
  assert.equal(f("un *‹perro›*", "negrita"), "un ***‹perro›***");
  assert.equal(f("un ***‹perro›***", "cursiva"), "un **‹perro›**");
  assert.equal(f("un‹ perro › feo", "negrita"), "un **‹perro›**  feo");
  assert.equal(f("‹›", "negrita"), "**‹›**");
  assert.equal(f("‹- uno\n\n- dos›", "negrita"), "‹- **uno**\n\n- **dos**›");
});
test("título y listas van por línea, se cambian entre sí y se quitan", () => {
  assert.equal(f("a\nho‹›la\nb", "titulo"), "a\n## ho‹›la\nb");
  assert.equal(f("## ho‹›la", "titulo"), "ho‹›la");
  assert.equal(f("‹uno\ndos›\ntres", "numerada"), "‹1. uno\n2. dos›\ntres");
  assert.equal(f("‹1. uno\n2. dos›", "casilla"), "‹- [ ] uno\n- [ ] dos›");
  assert.equal(f("‹- [ ] uno\n- [x] dos›", "casilla"), "‹uno\ndos›");
  assert.equal(f("‹uno\n›dos", "lista"), "‹- uno›\ndos");
  assert.equal(f("‹›", "lista"), "- ‹›");
});
test("enlace: queda elegido lo que falta escribir", () => {
  assert.equal(f("ver ‹la web›", "enlace"), "ver [la web](‹https://›)");
  assert.equal(f("‹https://a.cl/x›", "enlace"), "[‹enlace›](https://a.cl/x)");
  assert.equal(f("‹›", "enlace"), "[‹texto›](https://)");
});
test("Enter sigue la lista y en un punto vacío la termina", () => {
  const e = (t, pos = t.length) => { const c = alEnter(t, pos); return c && ver(t, c); };
  assert.equal(e("- a"), "- a\n- ‹›");
  assert.equal(e("  9. a"), "  9. a\n  10. ‹›");
  assert.equal(e("- [x] a"), "- [x] a\n- [ ] ‹›");
  assert.equal(e("- a\n- "), "- a\n‹›");
  assert.equal(e("hola"), null);
  assert.equal(e("- ab", 3), "- a\n- ‹›b");
});
