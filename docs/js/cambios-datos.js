// Paso 344: «Ver qué cambió» de un PR. Aquí solo lo que se puede probar sin pantalla (tests/cambios-datos.test.mjs).

export const TOPE_LINEAS = 400; // por archivo: más que eso se mira en GitHub

// El parche de GitHub, línea por línea con su número real: el del archivo nuevo o, en las quitadas, el del de antes.
export function lineasDeParche(parche) {
  const van = [];
  let viejo = 0, nuevo = 0;
  for (const l of typeof parche === "string" ? parche.split("\n") : []) {
    const m = /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(l);
    if (m) { viejo = Number(m[1]); nuevo = Number(m[2]); van.push({ signo: "@", texto: l, numero: null }); continue; }
    if (l.startsWith("\\")) continue; // «No newline at end of file»
    const signo = l[0] === "+" || l[0] === "-" ? l[0] : " ";
    van.push({ signo, texto: l.slice(1), numero: signo === "-" ? viejo : nuevo });
    if (signo !== "+") viejo++;
    if (signo !== "-") nuevo++;
  }
  return van;
}

export function comentarioDeLinea(pr, archivo, l) {
  const texto = l.texto.trim().slice(0, 120);
  return `En el PR #${pr}, ${archivo}, línea ${l.numero}${l.signo === "-" ? " (quitada)" : ""}${texto ? ` («${texto}»)` : ""}: `;
}

// Los comentarios se juntan en el mismo mensaje: nunca se pisa lo que ya estaba escrito.
export const sumarAlBorrador = (antes, texto) => (antes.trim() ? `${antes.replace(/\s+$/, "")}\n${texto}` : texto);

// Las líneas fijas del texto del PR (README del servidor, «Unir PR»): cada una, en una sola línea.
// Como las lee la tarjeta de «Unir» (cerebro, unir.mjs): valen también en negrita o dentro de una lista.
const fija = (nombre) => new RegExp(`^[ \\t*_-]*${nombre}[ \\t*_]*:[ \\t*_]*(.*)$`, "m");
const FIJAS = { cambia: fija("Qué cambia"), para: fija("Para qué sirve"), probar: fija("Qué probar(?: después de unirlo)?"), pruebas: fija("Pruebas según Claude Code") };
const sinComentarios = (cuerpo) => String(cuerpo ?? "").replace(/\r/g, "").replace(/<!--[\s\S]*?-->/g, "");

export function lineasFijas(cuerpo) {
  const t = sinComentarios(cuerpo);
  return Object.fromEntries(Object.entries(FIJAS).map(([k, re]) => [k, re.exec(t)?.[1].replace(/[*_\s]+$/, "") ?? ""]));
}

// «Qué probar» trae varias cosas separadas por «;».
export const cosasQueProbar = (probar) => probar.split(";").map((x) => x.trim()).filter(Boolean);

// Lo secundario: el texto del PR sin las líneas fijas, los títulos que quedan vacíos ni la firma de Claude Code.
export function restoDelCuerpo(cuerpo) {
  let t = sinComentarios(cuerpo);
  for (const re of Object.values(FIJAS)) t = t.replace(re, "");
  const van = t.split("\n").filter((l) => !/^(🤖|https:\/\/claude\.ai\/)/.test(l.trim()));
  const vacio = (i) => /^#+\s/.test(van[i]) && /^(#+\s|$)/.test(van.slice(i + 1).find((l) => l.trim()) ?? "");
  return van.filter((_, i) => !vacio(i)).join("\n").replace(/\*\*|`/g, "").replace(/^#+\s+/gm, "").replace(/\n{3,}/g, "\n\n").trim();
}

// Las fotos que dejaron las sesiones, en parejas: antes-menu.png con despues-menu.png. filas: adjuntos, la más nueva primero.
export function parejasDeFotos(filas) {
  const van = new Map();
  for (const f of filas) {
    const m = /^(antes|despu[eé]s)-(.+)\.(png|jpe?g|webp)$/i.exec(f.nombre ?? "");
    if (!m) continue;
    const k = m[2].toLowerCase(), lado = m[1].toLowerCase() === "antes" ? "antes" : "despues";
    const p = van.get(k) ?? { que: m[2].replace(/[-_]+/g, " "), antes: null, despues: null };
    p[lado] ??= f;
    van.set(k, p);
  }
  return [...van.values()];
}
