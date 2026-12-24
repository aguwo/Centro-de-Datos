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

// Las dos líneas fijas del PR (README del servidor, «Unir PR»).
export function lineasFijas(cuerpo) {
  const de = (re) => re.exec(String(cuerpo ?? ""))?.[1].trim() ?? "";
  return { cambia: de(/^Qué cambia:[ \t]*(.+)$/m), pruebas: de(/^Pruebas según Claude Code:[ \t]*(.+)$/m) };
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
