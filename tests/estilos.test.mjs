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

// Paso 233: el color. Los tonos de un color salen de una escala corta (color-mix con 5, 8, 16, 30 o 55 %) y la interfaz
// (sobre transparent o el vidrio) y la interfaz usa a lo más 20 colores distintos; el color de cada tipo (--c, --bloque…) llega del JavaScript y no cuenta.
const MEZCLA = /color-mix\(in srgb, var\(--([\w-]+)(?:, [^()]*(?:\([^()]*\))?)?\) ([\d.]+)%, (transparent|var\(--vidrio[\w-]*\)|var\(--postit\))\)/g;   // sombrear con negro, blanco o --texto no es un tono
const ESCALA = ["5", "8", "16", "30", "55"];
test("los tonos de un color usan la escala 5, 8, 16, 30 y 55 %", () => {
  fallas((d) => [...d.valor.matchAll(MEZCLA)].some((m) => !ESCALA.includes(m[2])), "tono fuera de la escala; usa 5, 8, 16, 30 o 55 %");
  fallas((d) => /color-mix\([^)]*var\(--linea\)\)/.test(d.valor), "tono mezclado con --linea; mézclalo con transparent");
});

const INTERFAZ = /^(texto|suave|tenue|linea|borde|luz|vidrio|vidrio-fuerte|vidrio-fino|tono|acento|acento-fondo|sobre-acento|bien|alerta|aviso|blanco|negro)$/;
test("la interfaz usa a lo más 20 colores", () => {
  const colores = new Set();
  for (const d of declaraciones) for (const c of d.valor.toLowerCase().match(/#[0-9a-f]{3,8}\b|(?:rgba?|hsla?|oklch|oklab|color-mix)\([^()]*(?:\([^()]*\)[^()]*)*\)/g) || [])
    if ([...c.matchAll(/var\(--([\w-]+)/g)].every(([, n]) => INTERFAZ.test(n))) colores.add(c.replace(/\s+/g, ""));
  assert.ok(colores.size <= 20, `la interfaz usa ${colores.size} colores (meta ≤ 20):\n  ${[...colores].join("\n  ")}`);
});

test("tres niveles de texto (--texto, --suave, --tenue), en claro y en oscuro", () => {
  const bloques = [...sinComentarios.matchAll(/:root(\[data-tema="oscuro"\])?\s*\{([^}]*)\}/g)];
  for (const oscuro of [false, true]) {
    const dentro = bloques.filter((b) => !!b[1] === oscuro).map((b) => b[2]).join(";");
    for (const v of ["texto", "suave", "tenue"]) assert.match(dentro, new RegExp(`--${v}\\s*:\\s*#`), `falta --${v} en :root${oscuro ? " oscuro" : ""}`);
  }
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

// Paso 232: movimiento y cortes. Ningún tiempo a mano: lo que pasa una vez usa los cuatro tiempos, lo que se repite
// sus cuatro ritmos (--ciclo-*) y el parallax el suyo. «0s» sí vale (visibility 0s: espera y cambia de golpe).
test("los tiempos de las animaciones usan las variables de Movimiento", () => {
  fallas((d) => /^(transition|animation)(-duration)?$/.test(d.prop) &&
    [...d.valor.matchAll(/(?<![\w.(-])(\d*\.?\d+)(m?s)\b/g)].some(([, n]) => +n > 0),
    "tiempo de animación a mano; usa var(--rapido|--normal|--pausado|--lento) o, si se repite, var(--ciclo-…)");
  const tiempos = ["rapido", "normal", "pausado", "lento", "ciclo-corto", "ciclo", "ciclo-largo", "ciclo-giro", "parallax"];
  for (const t of tiempos) assert.equal(definiciones(t).length, 1, `--${t} debe estar definido una vez en :root`);
  // Nada que pase una vez dura más que --lento (DESIGN.md): lo largo es solo de lo que se repite.
  const seg = (t) => parseFloat(definiciones(t)[0]);
  assert.ok(["rapido", "normal", "pausado", "lento"].every((t, i, a) => !i || seg(a[i - 1]) < seg(t)), "los cuatro tiempos van de menor a mayor");
  const largas = declaraciones.filter((d) => /^(transition|animation)$/.test(d.prop) && !/\binfinite\b/.test(d.valor) && /var\(--ciclo/.test(d.valor))
    .map((d) => `  línea ${d.linea}: ${d.prop}: ${d.valor}`);
  assert.deepEqual(largas, [], `un ritmo de ciclo en algo que no se repite; usa uno de los cuatro tiempos:\n${largas.join("\n")}`);
});

test("tres cortes de pantalla: 520, 700 y 900", () => {
  const CORTES = ["520", "700", "900"];
  const anchos = [...sinComentarios.matchAll(/@media[^{]*/g)].flatMap((m) =>
    [...m[0].matchAll(/width\s*(?::|[<>]=?)\s*(\d+)px/g)].map(([, n]) => ({ n, linea: sinComentarios.slice(0, m.index).split("\n").length, q: m[0].trim() })));
  const malos = anchos.filter((a) => !CORTES.includes(a.n)).map((a) => `  línea ${a.linea}: ${a.q}`);
  assert.deepEqual(malos, [], `corte de pantalla fuera de 520 / 700 / 900:\n${malos.join("\n")}`);
  // El JavaScript que pregunta por el ancho usa los mismos cortes.
  const carpeta = new URL("../docs/js/", import.meta.url);
  const enJs = readdirSync(carpeta).filter((f) => f.endsWith(".js")).flatMap((f) =>
    [...readFileSync(new URL(f, carpeta), "utf8").matchAll(/matchMedia\(\s*["'`]([^"'`]*width[^"'`]*)/g)]
      .filter(([, q]) => [...q.matchAll(/(\d+)px/g)].some(([, n]) => !CORTES.includes(n))).map(([, q]) => `  ${f}: ${q}`));
  assert.deepEqual(enJs, [], `matchMedia con un corte fuera de 520 / 700 / 900:\n${enJs.join("\n")}`);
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

// Paso 230: estados (DESIGN.md, «Estados»). Presionado, desactivado y cargando salen de unas pocas reglas parejas;
// el alto de botones y campos sale de --alto-control (32 px con mouse, 44 px con dedo) y los efectos de pasar el
// mouse viven dentro de @media (hover: hover), para que en el teléfono no se queden pegados después del toque.
// Las reglas con sus @media de afuera (las anidadas también), para saber en qué contexto vive cada una.
const hojas = (() => {
  const out = [], pila = []; let desde = 0;
  for (let i = 0; i < sinComentarios.length; i++) {
    const c = sinComentarios[i];
    if (c === "{") {
      const cabeza = sinComentarios.slice(desde, i).trim();
      const cierre = sinComentarios.indexOf("}", i), abre = sinComentarios.indexOf("{", i + 1);
      if (cabeza.startsWith("@") || (abre !== -1 && abre < cierre && !cabeza.startsWith("@keyframes"))) { pila.push(cabeza); desde = i + 1; continue; }
      out.push({ selector: cabeza, cuerpo: sinComentarios.slice(i + 1, cierre), dentro: [...pila],
        linea: sinComentarios.slice(0, desde + sinComentarios.slice(desde, i).search(/\S/)).split("\n").length });
      i = cierre; desde = i + 1;
    } else if (c === "}") { pila.pop(); desde = i + 1; }
    else if (c === ";" && !pila.length) desde = i + 1;       // @import, @charset…
  }
  return out.filter((r) => !r.dentro.some((d) => d.startsWith("@keyframes")));
})();
const lista = (malas) => malas.map((r) => `  línea ${r.linea}: ${r.selector}`).join("\n");

test("hojas() sabe en qué @media vive cada regla", () => {
  const r = hojas.find((h) => h.selector === ".escritorio.lejos #mundo > .apartado:hover" && /transform:\s*none/.test(h.cuerpo));
  assert.ok(r, "no encontró la regla anidada de movimiento reducido");
  assert.deepEqual(r.dentro, ["@media (hover: hover)", "@media (prefers-reduced-motion: reduce)"]);
});

test(":hover solo dentro de @media (hover: hover)", () => {
  // Con el dedo no hay «pasar por encima»: el efecto se quedaba pegado después de tocar. Lo que se ve solo al pasar el
  // mouse (los botones de cada pieza, copiar, quitar) tiene su versión siempre visible en (pointer: coarse) o (hover: none).
  const malas = hojas.filter((r) => /:hover\b/.test(r.selector) && !r.dentro.some((d) => /\(hover:\s*hover\)/.test(d) && !/\bnot\b/.test(d)));
  assert.equal(malas.length, 0, `:hover fuera de @media (hover: hover):\n${lista(malas)}`);
});

test("alto de controles en :root: 32/24 px con mouse, 44/32 px con dedo", () => {
  assert.deepEqual(definiciones("alto-control"), ["32px", "44px"]);
  assert.deepEqual(definiciones("alto-chico"), ["24px", "32px"]);
  assert.match(sinComentarios, /@media \(pointer: coarse\)\s*\{\s*:root\s*\{\s*--alto-control:\s*44px;\s*--alto-chico:\s*32px;/);
  const base = hojas.find((r) => r.selector === "button, a.boton" && !r.dentro.length);
  assert.equal(valorEn(base?.cuerpo ?? "", "min-height"), "var(--alto-control)", "la regla base de button, a.boton");
  const campos = hojas.find((r) => /^:where\(input:not\(/.test(r.selector) && /select\)$/.test(r.selector));
  assert.equal(valorEn(campos?.cuerpo ?? "", "min-height"), "var(--alto-control)", "la regla base de input y select");
});

test("el alto de botones y campos sale de --alto-control o --alto-chico", () => {
  // Un control es una regla cuyo último elemento es un button, input, select, a.boton o .boton-icono (no sus ::before
  // ni lo de adentro). Alto a mano solo en estas excepciones, a propósito:
  const EXCEPCIONES = [
    /\.dock (button|\.pie)/,              // los íconos del dock: 48 y 44 px, su propia medida (paso 211)
    /\.boton-cajon/,                      // el botón del cajón: 54 y 48 px, redondo y grande
    /\.minimapa button/,                  // los puntitos del minimapa: 20 px en la vista de lista
    /\.asa\b/,                            // el asa del cajón: una rayita de 18 px
    /\.anotar-boton/,                     // «Anotar» al pie del diálogo de finanzas: 44 px, el botón grande del diálogo
    /checkbox|\.casilla input|\.calendarios input/,   // casillas: 16-20 px
  ];
  const control = (s) => s.split(",").some((p) => /(^|[\s>+~(])(button|input|select|a\.boton|\.boton-icono|\.srv-boton-icono)\b[^\s>+~,]*$/.test(p.trim()) && !/::/.test(p));
  const malas = hojas.filter((r) => control(r.selector) && !EXCEPCIONES.some((e) => e.test(r.selector)) &&
    ["height", "min-height"].some((p) => /\d+(\.\d+)?px/.test(valorEn(r.cuerpo, p) ?? "")));
  assert.equal(malas.length, 0, `alto a mano en un control; usa var(--alto-control) o var(--alto-chico):\n${lista(malas)}`);
});

test("un botón de tamaño fijo no se estira a óvalo con el alto mínimo", () => {
  // El alto mínimo (32 px, 44 con dedo) le gana a height. Un botón con alto fijo bajo 32 px, o bajo 44 con ancho fijo (redondo, un ícono), lo
  // anula con min-height en su regla o en la lista de botones de tamaño fijo. Los botones se reconocen por las clases
  // que js/ y el HTML les ponen: así esta prueba ve también los que no se llaman «button» en el CSS.
  const archivos = [], clases = new Set();
  const recorrer = (u) => { for (const f of readdirSync(u, { withFileTypes: true })) {
    if (f.isDirectory()) recorrer(new URL(f.name + "/", u)); else if (/\.(js|html)$/.test(f.name)) archivos.push(new URL(f.name, u)); } };
  recorrer(new URL("../docs/", import.meta.url));
  for (const a of archivos) {
    const t = readFileSync(a, "utf8");
    for (const m of t.matchAll(/el\(\s*"button(?:\.([\w.-]+))?"\s*,\s*\{[^{}()]*?className:\s*"([^"]+)"/g)) m[2].split(/\s+/).forEach((c) => c && clases.add(c));
    for (const m of t.matchAll(/el\(\s*"button\.([\w.-]+)"/g)) m[1].split(".").forEach((c) => clases.add(c));
    for (const m of t.matchAll(/<button[^>]*class="([^"]+)"/g)) m[1].split(/\s+/).forEach((c) => c && clases.add(c));
  }
  assert.ok(clases.has("num") && clases.has("esquina"), "no encontró las clases de los botones en js/");
  const partes = (sel) => capas(sel).map((p) => p.trim());
  const ultimo = (p) => p.replace(/\([^()]*\)/g, "()").split(/[\s>+~]+/).pop();
  const esBoton = (p) => { const u = ultimo(p); return !u.includes("::") && (/^button\b/.test(u) || [...u.matchAll(/\.([\w-]+)/g)].some((m) => clases.has(m[1]))); };
  const conMinimo = new Set(hojas.filter((r) => valorEn(r.cuerpo, "min-height")).flatMap((r) => partes(r.selector)));
  const NO_SON = [/\.barra-dieta\.vacia/, /\.nodo-grafo.* \.insignia/];   // comparten clase (.vacia, .suave) con un botón, pero son una barra y un ícono
  const malas = hojas.filter((r) => { const h = (valorEn(r.cuerpo, "height") ?? "").match(/^(\d+)px$/);
    const ancho = /^\d+px$/.test(valorEn(r.cuerpo, "width") ?? "");   // con ancho fijo, crecer en alto lo deforma
    return h && (+h[1] < 32 || (+h[1] < 44 && ancho)) && !valorEn(r.cuerpo, "min-height") &&
      partes(r.selector).some((p) => esBoton(p) && !conMinimo.has(p) && !NO_SON.some((e) => e.test(p))); });
  assert.equal(malas.length, 0, `botón con alto fijo que el alto mínimo estira; agrégalo a la lista de tamaño fijo (min-height: 0):\n${lista(malas)}`);
});

test("desactivado: el botón no recibe el mouse; el campo sí, para mostrar su aviso", () => {
  const sinMouse = hojas.filter((r) => /:disabled|aria-disabled/.test(r.selector) && valorEn(r.cuerpo, "pointer-events") === "none");
  assert.ok(sinMouse.length >= 1, "falta pointer-events: none en el botón desactivado");
  const malas = sinMouse.filter((r) => /\b(input|select|textarea)\b/.test(r.selector));
  assert.equal(malas.length, 0, `un campo desactivado debe mostrar su title al pasar el mouse:\n${lista(malas)}`);
});

test("presionado: solo scale: var(--presionado)", () => {
  const malas = hojas.filter((r) => /:active\b/.test(r.selector) &&
    r.cuerpo.split(";").map((d) => d.trim()).filter(Boolean).some((d) => d.replace(/\s+/g, " ") !== "scale: var(--presionado)"));
  assert.equal(malas.length, 0, `:active con otra cosa; el presionado es uno solo (regla de estados al inicio):\n${lista(malas)}`);
  assert.equal(hojas.filter((r) => /:active\b/.test(r.selector)).length, 1, "un solo :active, el de la regla de estados");
});

test("desactivado: opacity var(--desactivado), salvo excepciones explicadas", () => {
  // Excepciones con opacidad 1: la nota que viene del portal (bloqueada pero verde, no apagada), el título de un
  // momento sin cosas (se lee igual) y la fila de un archivo protegido (se ve completa y muestra su aviso).
  const OPACAS = /\.evaluaciones input:disabled|\.cabeza-momento:disabled|\.srv-archivo:disabled/;
  const malas = hojas.filter((r) => /:disabled|aria-disabled/.test(r.selector) && valorEn(r.cuerpo, "opacity") &&
    valorEn(r.cuerpo, "opacity") !== "var(--desactivado)" && !(OPACAS.test(r.selector) && valorEn(r.cuerpo, "opacity") === "1"));
  assert.equal(malas.length, 0, `opacidad de desactivado a mano; usa var(--desactivado):\n${lista(malas)}`);
  assert.ok(definiciones("desactivado").length && definiciones("presionado").length, "faltan --desactivado o --presionado en :root");
});

test("cargando: aria-busy deja el botón quieto, con o sin movimiento", () => {
  const ocupados = hojas.filter((r) => /\[aria-busy="true"\]/.test(r.selector) && /button/.test(r.selector));
  assert.ok(ocupados.some((r) => !r.dentro.length && valorEn(r.cuerpo, "pointer-events") === "none" && /cargando/.test(valorEn(r.cuerpo, "animation") ?? "")),
    "falta la regla de cargando (aria-busy) con pointer-events: none y la animación cargando");
  assert.ok(ocupados.some((r) => r.dentro.some((d) => /prefers-reduced-motion: reduce/.test(d)) && valorEn(r.cuerpo, "animation") === "none"),
    "con movimiento reducido, cargando no late");
  const base = readFileSync(new URL("../docs/js/base.js", import.meta.url), "utf8");
  assert.match(base, /export async function ocupado\(boton, trabajo\)/, "base.js debe exportar ocupado()");
});

// Paso 238: pantallas de carga (antes, paso 236, esqueletos). Nota «Decisión 2026-12-07: pantallas de carga de la web».
test("cargando: el saludo y el logo aparecen a los 300 ms, sin esqueletos, quietos con movimiento reducido", () => {
  assert.equal(definiciones("pausado")[0]?.trim(), ".3s", "--pausado es la espera de 300 ms antes de mostrar una carga");
  const regla = (sel) => hojas.find((r) => r.selector === sel && !r.dentro.length);
  for (const sel of [".cargando", ".saludo"]) {
    assert.ok(regla(sel), `falta la regla ${sel}`);
    assert.match(valorEn(regla(sel).cuerpo, "animation") ?? "", /var\(--pausado\) both/, `${sel} aparece recién a los 300 ms (--pausado de espera)`);
  }
  const logo = regla(".logo-carga");
  assert.ok(logo && !/border|background|backdrop/.test(logo.cuerpo), "el logo va suelto: sin círculo, borde ni vidrio");
  assert.match(valorEn(logo.cuerpo, "animation") ?? "", /carga-respira.*carga-brillo/, "el logo respira y lo cruza un brillo");
  assert.ok(hojas.some((r) => r.selector === ".logo-carga" && r.dentro.some((d) => /prefers-reduced-motion: reduce/.test(d)) && valorEn(r.cuerpo, "animation") === "none"),
    "con movimiento reducido, el logo queda quieto");
  assert.ok(!/\.esqueleto|\.esperando/.test(sinComentarios), "los esqueletos se quitaron (paso 238)");
  // Nada de «Cargando…» escrito: ni en una ventana ni en el aviso de abajo.
  const carpeta = new URL("../docs/js/", import.meta.url);
  const malas = readdirSync(carpeta).filter((f) => f.endsWith(".js"))
    .filter((f) => /(textContent:\s*|avisar\()"(Cargando|Abriendo)[^"]*…"|esqueleto\(/.test(readFileSync(new URL(f, carpeta), "utf8")));
  assert.deepEqual(malas, [], "un «Cargando…» o un esqueleto; usa cargando() de carga.js");
});

test("vacío: una ventana que crece se encoge a su vacío entero si hay algo debajo", () => {
  const r = hojas.find((h) => h.selector === ".columna > .crece:not(:last-child):has(.vacio.entero)");
  assert.ok(r && valorEn(r.cuerpo, "flex") === "none" && valorEn(r.cuerpo, "min-height") === "0", "falta .columna > .crece:not(:last-child):has(.vacio.entero) { flex: none; min-height: 0 }");
  // La última de la columna sigue llenándola (encogida dejaba un hueco al fondo: lo vio Agustín el 7-dic).
  assert.ok(!hojas.some((h) => /:last-child:has\(\.vacio\.entero\)/.test(h.selector)), "la última ventana de una columna no se encoge");
  // Cada ventana que crece (widgets.js, crece: true) tiene su vacío entero, salvo las que nunca quedan vacías.
  const NUNCA_VACIAS = new Set(["tu-dia", "dias", "servidor-archivos"]); // una agenda con sus horas, los 7 días, el árbol del servidor
  const js = (f) => readFileSync(new URL("../docs/js/" + f, import.meta.url), "utf8");
  const widgets = js("widgets.js");
  const crecen = [...widgets.matchAll(/"([\w-]+)":\s*\{[^}]*crece: true[^}]*crear: (\w+)/g)].filter(([, id]) => !NUNCA_VACIAS.has(id));
  assert.ok(crecen.length >= 6, "no encontró las ventanas que crecen en widgets.js");
  const fuentes = readdirSync(new URL("../docs/js/", import.meta.url)).filter((f) => f.endsWith(".js")).map(js);
  const cuerpoDe = (fn) => { for (const t of fuentes) { const i = t.search(new RegExp(`export function ${fn}\\(`)); if (i >= 0) return t.slice(i, t.indexOf("\n}\n", i)); } return ""; };
  const sin = crecen.filter(([, , fn]) => !/"vacio entero"|"vacio" \+ \([^)]*" entero"/.test(cuerpoDe(fn))).map(([, id]) => id);
  assert.deepEqual(sin, [], "ventana que crece sin su vacío entero (className: \"vacio entero\")");
});

// Paso 240: Libreta. Object.assign(el, { dataset: … }) lanza TypeError (dataset es solo lectura); así fallaba
// cualquier letra distinta de Inter. Y que ningún archivo vuelva a hacerlo.
test("libreta: estilos conocidos y nada asigna dataset entero con Object.assign", () => {
  const dir = new URL("../docs/js/", import.meta.url);
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".js"))) {
    const js = readFileSync(new URL(f, dir), "utf8");
    assert.doesNotMatch(js, /Object\.assign\([^;]*\bdataset\s*:/, `${f}: usa el.dataset.x = … en vez de Object.assign`);
  }
  const ap = readFileSync(new URL("../docs/js/apariencia.js", import.meta.url), "utf8");
  assert.match(ap, /estilo: "lavanda"/, "el estilo por defecto es Lavanda (paso 274)");
  assert.match(css, /:root\[data-estilo="libreta"\]/, "el bloque de Libreta existe");
});
