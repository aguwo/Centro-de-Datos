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

// Paso 229: vidrio y profundidad. Cuatro sombras en capas (--sombra, --sombra-s|m|l), el anillo del foco (--anillo),
// el borde de luz (--borde-luz) y dos desenfoques (--desenfoque y --desenfoque-s), todos en :root y siguiendo a Ajustes.
const capas = (v) => {           // separa "a, b" sin cortar dentro de paréntesis
  const out = []; let nivel = 0, desde = 0;
  for (let i = 0; i < v.length; i++) {
    if (v[i] === "(") nivel++; else if (v[i] === ")") nivel--;
    else if (v[i] === "," && nivel === 0) { out.push(v.slice(desde, i).trim()); desde = i + 1; }
  }
  return [...out, v.slice(desde).trim()];
};
// Una capa eleva si tiene desenfoque (tercer largo > 0). Los anillos (0 0 0 Npx), los bordes por dentro (inset) y las
// líneas sin desenfoque (0 -1px 0 …, 3px 0 0 …) no son elevación: marcan estado, selección o separan, y van a mano.
const eleva = (c) => {
  if (/\binset\b/.test(c) || /^var\([^()]*\)$/.test(c)) return false;
  const largos = c.replace(/[a-z-]+\((?:[^()]|\([^()]*\))*\)|#[0-9a-f]{3,8}\b/gi, " ")   // fuera el color, esté donde esté
    .split(/\s+/).filter((x) => /^-?[\d.]+(px|rem|em)?$/.test(x));
  return largos.length >= 3 && parseFloat(largos[2]) > 0;
};
test("eleva() reconoce una sombra con desenfoque, con el color antes o después", () => {
  const casos = { "0 4px 12px rgb(0 0 0 / .2)": true, "rgb(0 0 0 / .2) 0 4px 12px": true, "var(--x) 0 4px 12px": true,
    "color-mix(in srgb, var(--c) 28%, transparent) 0 14px 34px": true, "#000 0 2px 8px": true, "var(--sombra-m)": false,
    "0 0 0 3px var(--anillo-c)": false, "inset 0 1px 0 var(--luz)": false, "0 -1px 0 var(--linea)": false, "3px 0 0 var(--acento)": false };
  for (const [c, esperado] of Object.entries(casos)) assert.equal(eleva(c), esperado, c);
});
const raiz = [...sinComentarios.matchAll(/(?:^|\n)\s*(?:@media[^{]*\{\s*)?:root[^{]*\{([^{}]*)\}/g)].map((m) => m[1]).join(";");
const definiciones = (nombre) => [...raiz.matchAll(new RegExp(`(?<![\\w-])--${nombre}\\s*:\\s*([^;]+)`, "g"))].map((m) => m[1].trim());
// Reglas sin anidar (las de dentro de @media también), con su selector y sus declaraciones.
const reglas = [...sinComentarios.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
  selector: m[1].trim(), cuerpo: m[2], linea: sinComentarios.slice(0, m.index + m[0].indexOf(m[1].trim())).split("\n").length,
}));
const valorEn = (cuerpo, prop) => cuerpo.match(new RegExp(`(?:^|[;\\s])${prop}\\s*:\\s*([^;]+)`))?.[1].trim();

test("las sombras que elevan usan --sombra-*", () => {
  // Nada de brillos de color: lo que flota usa una de las cuatro sombras; lo demás (anillos, inset, líneas) no eleva.
  fallas((d) => d.prop === "box-shadow" && capas(d.valor).some(eleva),
    "sombra a mano; usa var(--sombra), var(--sombra-s|m|l)");
});

test("cuatro sombras en capas en :root, también en modo oscuro", () => {
  const nombres = new Set([...raiz.matchAll(/(?<![\w-])--(sombra[\w-]*)\s*:/g)].map((m) => m[1]));
  assert.deepEqual([...nombres].sort(), ["sombra", "sombra-l", "sombra-m", "sombra-s"]);
  for (const n of nombres) for (const v of definiciones(n))
    assert.ok(capas(v).length >= 2, `--${n} debe tener dos capas (contacto + ambiente): ${v}`);
  assert.ok(definiciones("sombra").length >= 2, "falta la --sombra del modo oscuro");
});

test("el anillo del foco es uno solo: var(--anillo)", () => {
  fallas((d) => d.prop === "box-shadow" && /0 0 0 3px color-mix\(in srgb, var\(--acento\)/.test(d.valor),
    "anillo de foco a mano; usa var(--anillo)");
});

test("dos desenfoques, con su -webkit-, que siguen a Ajustes", () => {
  const BIEN = ["none", "blur(var(--desenfoque)) saturate(170%)", "blur(var(--desenfoque-s)) saturate(170%)"];
  fallas((d) => /^(-webkit-)?backdrop-filter$/.test(d.prop) && !BIEN.includes(d.valor),
    "desenfoque a mano; usa blur(var(--desenfoque)) o blur(var(--desenfoque-s)) con saturate(170%)");
  const sinPar = reglas.filter((r) => valorEn(r.cuerpo, "backdrop-filter") !== valorEn(r.cuerpo, "-webkit-backdrop-filter"))
    .map((r) => `  línea ${r.linea}: ${r.selector}`);
  assert.deepEqual(sinPar, [], `backdrop-filter sin su -webkit- igual (Safari):\n${sinPar.join("\n")}`);
  // Ajustes manda: el fino sale del grueso (0 apaga los dos) y el vidrio grueso usa el tinte del tema.
  assert.match(definiciones("desenfoque-s")[0] ?? "", /var\(--desenfoque\)/);
  for (const v of definiciones("vidrio-fuerte")) assert.match(v, /var\(--tinte\)/, `--vidrio-fuerte a mano: ${v}`);
});

test("el vidrio que desenfoca lleva el borde de luz", () => {
  // Excepciones a propósito: el fondo de los diálogos (::backdrop) no es una superficie, y la cabecera fija de la
  // agenda vive dentro de la ventana del calendario, que ya tiene su borde.
  const EXCEPCIONES = /::backdrop|\.agenda-cab|\.agenda-todo/;
  const malas = reglas.filter((r) => /blur\(/.test(valorEn(r.cuerpo, "backdrop-filter") ?? "") && !EXCEPCIONES.test(r.selector) &&
    !/var\(--borde-luz\)/.test(valorEn(r.cuerpo, "box-shadow") ?? "")).map((r) => `  línea ${r.linea}: ${r.selector}`);
  assert.deepEqual(malas, [], `vidrio sin borde de luz; agrega var(--borde-luz) a su box-shadow:\n${malas.join("\n")}`);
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
