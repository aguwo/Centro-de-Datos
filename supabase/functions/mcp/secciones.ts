// Leer una nota larga por partes: el índice de sus títulos y una sola sección. Sin red, para probarlo solo.
// buscar.ts usa la misma idea de título para decir en qué sección calza lo buscado.

/** Sobre esto una nota es larga: conviene que tenga resumen y leerla por secciones (el mismo límite que medir-centro). */
export const NOTA_LARGA = 10_000;
/** Una o dos líneas. */
export const LARGO_RESUMEN = 300;
const MAX_INDICE = 150;

export type Seccion = { numero: number; nivel: number; titulo: string; desde: number; hasta: number };

/** Sin tildes y en minúsculas, letra por letra: conserva el largo, así los índices calzan con el texto original. */
export function plano(t: string): string {
  return t.replace(/[^\x00-\x7f]|[A-Z]/g, (c) => {
    const p = c.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    return p.length === c.length ? p : c;
  });
}

/** El título de una línea «## Así»; los de adentro de un bloque de código no cuentan. */
export function lectorDeTitulos(): (linea: string) => { nivel: number; titulo: string } | "codigo" | null {
  let enCodigo = false;
  return (linea) => {
    if (/^\s*(```|~~~)/.test(linea)) { enCodigo = !enCodigo; return "codigo"; }
    const m = enCodigo ? null : linea.match(/^(#{1,6})\s+(.+?)(?:\s+#+)?\s*$/);
    return m ? { nivel: m[1].length, titulo: m[2].replace(/\s+/g, " ").trim() } : null;
  };
}

/** Las secciones, cada una con sus subsecciones adentro (desde y hasta son líneas). La 0 es lo de antes del primer título. */
export function secciones(contenido: string | null | undefined): Seccion[] {
  const lineas = (contenido ?? "").split("\n"), leer = lectorDeTitulos();
  const todas: Seccion[] = [];
  lineas.forEach((linea, i) => {
    const t = leer(linea);
    if (!t || t === "codigo") return;
    for (const s of todas) if (s.hasta === lineas.length && s.nivel >= t.nivel) s.hasta = i;
    todas.push({ numero: todas.length + 1, ...t, desde: i, hasta: lineas.length });
  });
  const antes = todas.length ? todas[0].desde : 0;
  if (lineas.slice(0, antes).some((l) => l.trim())) todas.unshift({ numero: 0, nivel: 1, titulo: "(comienzo)", desde: 0, hasta: antes });
  return todas;
}

/** El texto de una sección, tal cual está en la nota: sirve para actualizar_nodo con reemplazar. */
export function textoDe(contenido: string | null | undefined, s: Seccion): string {
  return (contenido ?? "").split("\n").slice(s.desde, s.hasta).join("\n").trimEnd();
}

const tamano = (n: number) => (n < 1000 ? `${n} letras` : `${(n / 1000).toFixed(1).replace(".", ",").replace(",0", "")} mil letras`);

/** «3. Decidido (4,2 mil letras)», con sangría según el nivel. */
export function indiceDe(contenido: string | null | undefined): string[] {
  const todas = secciones(contenido);
  const nivelBase = Math.min(...todas.filter((s) => s.numero).map((s) => s.nivel), 6);
  const lineas = todas.slice(0, MAX_INDICE).map((s) => `${"  ".repeat(Math.max(0, s.nivel - nivelBase))}${s.numero}. ${s.titulo} (${tamano(textoDe(contenido, s).length)})`);
  if (todas.length > MAX_INDICE) lineas.push(`… y ${todas.length - MAX_INDICE} más (pídelas por su título o su número).`);
  return lineas;
}

/**
 * La sección pedida por su número del índice o por su título (sin exigir tildes ni mayúsculas; vale el comienzo,
 * que es como lo corta buscar_nodos). Devuelve las que calzan: ninguna, una o varias.
 */
export function buscarSeccion(contenido: string | null | undefined, pedida: string): Seccion[] {
  const todas = secciones(contenido);
  const nombre = (t: string) => plano(t.normalize("NFC")).replace(/\s+/g, " ").trim();
  const q = nombre(pedida.replace(/^\s*«(.*)»\s*$/, "$1").replace(/^\s*#+\s*/, "").replace(/(…|\.\.\.)\s*$/, ""));
  if (!q) return [];
  const exactas = todas.filter((s) => nombre(s.titulo) === q);
  if (exactas.length) return exactas;
  if (/^\d+\.?$/.test(q)) return todas.filter((s) => s.numero === Number.parseInt(q, 10));
  const comienzan = todas.filter((s) => nombre(s.titulo).startsWith(q));
  return comienzan.length ? comienzan : todas.filter((s) => nombre(s.titulo).includes(q));
}
