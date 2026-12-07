// Paso 218: el sistema de diseño. estilos.css usa variables (DESIGN.md) en vez de números sueltos para la letra,
// las esquinas, los colores, las sombras, las capas y los tiempos. Esta prueba no deja que vuelvan los valores a mano:
// si necesitas uno nuevo, agrégalo como variable en :root (y en DESIGN.md) o, si es una forma a propósito, a FORMAS.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const css = readFileSync(new URL("../docs/estilos.css", import.meta.url), "utf8");
const sinComentarios = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));   // mantiene los números de línea

// Las declaraciones normales (no las definiciones de variables), con su línea.
const declaraciones = [];
for (const m of sinComentarios.matchAll(/(?<=[{;\s])(-?[a-zA-Z][-\w]*)\s*:\s*([^;{}]+?)(?=\s*[;}])/g)) {
  if (m[1].startsWith("--")) continue;
  declaraciones.push({ prop: m[1].toLowerCase(), valor: m[2].trim(), linea: sinComentarios.slice(0, m.index).split("\n").length });
}

// Formas que no son parte de la escala, a propósito.
const FORMAS = [
  "50% 50% 50% 50% / 60% 60% 40% 40%",        // .gota-forma: una gota
  "46px",                                      // vista celular de Ajustes: las esquinas de un teléfono
  "0 0 0 9px transparent",                     // el pulso de Martita (@keyframes martita-onda)
];
const fallas = (filtro, mensaje) => {
  const malas = declaraciones.filter((d) => filtro(d) && !FORMAS.includes(d.valor)).map((d) => `  línea ${d.linea}: ${d.prop}: ${d.valor}`);
  assert.deepEqual(malas, [], `${mensaje}:\n${malas.join("\n")}`);
};

test("la letra usa la escala --letra-*", () => {
  fallas((d) => d.prop === "font-size" && /\d(px|rem|em)\b/.test(d.valor), "tamaño de letra a mano; usa var(--letra-…)");
  // En `font:` el tamaño va antes de la familia; lo que va tras la barra es el interlineado y sí puede ser un número.
  fallas((d) => d.prop === "font" && /(^|\s)\d+(\.\d+)?(px|rem|em)(?=\s|\/)/.test(d.valor.replace(/\/\s*[\d.]+(px)?/, "")),
    "tamaño de letra a mano en font:; usa var(--letra-…)");
});

test("las esquinas salen de --radio", () => {
  // calc(var(--radio) + 2px) sí vale: la esquina de afuera es la de adentro más el margen, y sigue a Ajustes.
  fallas((d) => /radius$/.test(d.prop) && /\d+(\.\d+)?px/.test(d.valor.replace(/calc\([^()]*var\([^)]*\)[^()]*\)/g, "")),
    "esquina a mano; usa var(--radio-…), var(--pildora), 50% o 0");
});

test("los colores tienen nombre", () => {
  const sueltos = (v) => /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch|oklab)\(/i.test(
    v.replace(/(rgba?|oklch|oklab|hsla?)\(\s*(from\s+)?var\([^)]*\)[^)]*\)/gi, "").replace(/url\([^)]*\)/g, ""));
  fallas((d) => sueltos(d.valor), "color a mano; usa una variable de color (o agrégala en :root)");
});

test("las sombras que elevan usan --sombra-*", () => {
  // Los anillos (0 0 0 Npx …), los bordes de color por dentro (inset) y las de color de un tipo sí van a mano.
  fallas((d) => d.prop === "box-shadow" && !/inset|var\(|color-mix|^none/.test(d.valor) && /\d+px/.test(d.valor),
    "sombra a mano; usa var(--sombra), var(--sombra-s|m|l)");
});

test("las capas que flotan tienen nombre", () => {
  fallas((d) => d.prop === "z-index" && /^-?\d+$/.test(d.valor) && !["0", "1", "2", "3", "4"].includes(d.valor),
    "z-index mayor a 4 a mano; usa var(--capa-…) (0 a 4 son para dentro de un componente)");
});

test("los tiempos de las animaciones cortas usan --rapido, --normal, --pausado o --lento", () => {
  fallas((d) => /^(transition|animation)(-duration)?$/.test(d.prop) &&
    [...d.valor.matchAll(/(?<![\w.(-])(\d*\.?\d+)(m?s)\b/g)].some(([, n, u]) => { const s = u === "ms" ? n / 1000 : +n; return s >= 0.1 && s <= 0.5; }),
    "tiempo de animación a mano; usa var(--rapido|--normal|--pausado|--lento)");
});

test("toda variable que se usa está definida", () => {
  const definidas = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
  // Las que pone el JavaScript en cada elemento (el color del tipo, la posición, el avance…) también valen.
  const carpeta = new URL("../docs/js/", import.meta.url);
  const js = new Set(readdirSync(carpeta).filter((f) => f.endsWith(".js"))
    .flatMap((f) => [...readFileSync(new URL(f, carpeta), "utf8").matchAll(/--[\w-]+/g)].map((m) => m[0])));
  const faltan = [...new Set([...css.matchAll(/var\((--[\w-]+)\s*\)/g)].map((m) => m[1]))]
    .filter((v) => !definidas.has(v) && !js.has(v));
  assert.deepEqual(faltan, [], "variables usadas sin definir (sin valor de respaldo): " + faltan.join(", "));
});

// Paso 228: la letra pareja (DESIGN.md, «Letra»).
test("tres pesos de letra: 400, 500 y 600 (700 solo en la marca)", () => {
  const MARCA = /content:\s*"Martita"/;
  const lineasMarca = new Set(sinComentarios.split("\n").map((l, i) => (MARCA.test(l) ? i + 1 : 0)).filter(Boolean));
  fallas((d) => {
    const peso = d.prop === "font-weight" ? d.valor
      : d.prop === "font" ? (d.valor.match(/^(?:(?:italic|oblique|normal|small-caps)\s+)*(\d+|bold|bolder|lighter)\s/) || [])[1] : null;
    if (!peso || ["400", "500", "600", "inherit", "normal"].includes(peso)) return false;
    return !(peso === "700" && lineasMarca.has(d.linea));
  }, "peso de letra fuera de los tres; usa 400, 500 o 600 (700 es solo de la marca)");
});

test("la interletra usa --interletra-*", () => {
  // Valen: las variables y 0/normal/inherit para volver al de fábrica (12 px y menos van sin interletra).
  // Los agarres (⋮⋮ juntos) usan px negativos a propósito: solo ellos.
  const AGARRES = new Set(sinComentarios.split("\n").map((l, i) => (/^\s*[^{}]*\.(asa-mover|agarre|agarre-tarjeta)\b[^{}]*\{/.test(l) ? i + 1 : 0)).filter(Boolean));
  fallas((d) => d.prop === "letter-spacing" && !/^(var\(--interletra-[\w-]+\)|0|normal|inherit)$/.test(d.valor) &&
    !(/^-\d+px$/.test(d.valor) && AGARRES.has(d.linea)),
    "interletra a mano; usa var(--interletra-texto|titulo|grande|rotulo)");
});

test("un tamaño que se ajusta (clamp, cqw, vw) queda entre dos de la escala", () => {
  fallas((d) => d.prop === "font-size" && /\d(cq[whib]|cqmin|cqmax|vw|vh|vi|vb|vmin|vmax)\b/.test(d.valor) &&
    !/^clamp\(var\(--letra-[\w-]+\),\s*[\d.]+(cq[whib]|cqmin|cqmax|vw|vh|vi|vb|vmin|vmax),\s*var\(--letra-[\w-]+\)\)$/.test(d.valor),
    "tamaño que se ajusta sin límites; usa clamp(var(--letra-…), …, var(--letra-…))");
});

test("Inter se carga con su tamaño óptico (eje opsz)", () => {
  const html = readFileSync(new URL("../docs/index.html", import.meta.url), "utf8");
  assert.match(html, /family=Inter:opsz,wght@14\.\.32,400\.\.700/, "index.html debe pedir Inter con opsz (DESIGN.md, «Tamaño óptico»)");
});
