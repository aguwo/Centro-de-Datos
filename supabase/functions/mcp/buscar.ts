// Lo que muestra buscar_nodos: una línea por resultado, juntas por carpeta, con el id corto. Sin red, para probarlo solo.
// El orden y el puntaje los pone la base (SQL 0061); aquí se decide dónde cortar, qué trozo mostrar y qué decir.
import { diaDe } from "./dias.ts";
import { cortarBien } from "./reemplazos.ts";
import { lectorDeTitulos, NOTA_LARGA, plano } from "./secciones.ts";
import type { Nodo } from "./servidor.ts";

export { plano };

/** El resumen de un nodo, ya con el nombre de quien lo escribió y la hora de Chile. */
export type ResumenLegible = { resumen: string; quien: string; cuando: string; desactualizado?: true };

/** Cómo calzó un nodo: puntaje (null = sin orden por relevancia) y las palabras pedidas que no tiene. */
export type Calce = { puntaje: number | null; faltan: string[] };
export type Hallazgos = { nodos: Nodo[]; calces: Map<string, Calce>; total: number | null };

const CORTE = 0.4;     // bajo esta parte del primero, ya no calza
const PARECIDO = 0.8;  // sobre esta parte del primero, es otra opción igual de buena
const CON_TROZO = 3, LARGO_TROZO = 200, LARGO_TITULO = 120;

const enUna = (t: string) => t.replace(/\s+/g, " ").trim();
const cortar = (t: string, largo: number) => (t.length <= largo ? t : t.slice(0, cortarBien(t, largo)).trimEnd() + "…");
/** Los pasos de un plan llevan todo el detalle en el título: para reconocerlos basta lo de antes. */
export const tituloCorto = (t: string) => cortar(enUna(t.replace(/\.\s+Detalle:[^]*$/, "")), LARGO_TITULO);

const VACIAS = new Set("como con cual cuando del desde donde ella ellos entre era esa ese eso esta este esto hay las los mas mis muy nos para pero por porque que quien sin sobre son sus tiene una uno unos unas and the".split(" "));
/** Las palabras que importan, sin su final: «revisiones» y «revisión» parten igual. */
export function raices(buscado: string): string[] {
  const todas = plano(buscado.normalize("NFC")).replace(/(^|\s)-\S+/g, " ").split(/[^\p{L}\p{N}]+/u).filter((p) => p && !VACIAS.has(p) && (p.length > 2 || /\d/.test(p)));
  return [...new Set(todas.map((p) => (p.length > 7 ? p.slice(0, -3) : p.length > 4 ? p.slice(0, -1) : p)))];
}

/** El trozo del contenido donde calza lo buscado y el título de su sección; sin nada que calce, el comienzo. */
export function trozoQueCalza(contenido: string | null | undefined, buscado: string): { seccion?: string; trozo: string } | null {
  const buscadas = raices(buscado);
  let seccion: string | undefined, primera = "";
  const leer = lectorDeTitulos();
  let mejor: { puntos: number; seccion?: string; linea: string; en: number } | null = null;
  for (const linea of (contenido ?? "").split("\n")) {
    const titulo = leer(linea);
    if (titulo === "codigo") continue;
    if (titulo) { seccion = cortar(titulo.titulo, 80); continue; }
    if (!linea.trim()) continue;
    primera ||= linea;
    const p = plano(linea), s = plano(seccion ?? "");
    // Una palabra parte en el comienzo de otra: «plan» no calza en «explanada».
    const lugares = buscadas.map((b) => p.search(new RegExp(`(?<![\\p{L}\\p{N}])${b}`, "u")));
    const puntos = lugares.filter((i) => i >= 0).length + 0.5 * buscadas.filter((b, i) => lugares[i] < 0 && s.includes(b)).length;
    if (lugares.some((i) => i >= 0) && puntos > (mejor?.puntos ?? 0)) mejor = { puntos, seccion, linea, en: Math.min(...lugares.filter((i) => i >= 0)) };
  }
  if (!mejor) return primera ? { trozo: cortar(enUna(primera), LARGO_TROZO) } : null;
  const { linea, en } = mejor;
  // Parte unas palabras antes, sin cortar ninguna.
  const desde = linea.length <= LARGO_TROZO || en < LARGO_TROZO / 2 ? 0 : linea.lastIndexOf(" ", en - 60) + 1;
  return { ...(mejor.seccion ? { seccion: mejor.seccion } : {}), trozo: (desde ? "…" : "") + cortar(enUna(linea.slice(desde)), LARGO_TROZO) };
}

/** La carpeta de un nodo: su ruta sin él mismo. Un título puede traer « / », por eso no se parte por ahí. */
function carpetaDe(n: Nodo): string {
  if (!n.ruta) return n.archivado ? "(archivado)" : "(sin carpeta)";
  const c = n.ruta.endsWith(" / " + n.titulo) ? n.ruta.slice(0, -(n.titulo.length + 3)) : "";
  return enUna(c) || "(arriba de todo)";
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
function mesDe(n: Nodo): string {
  const f = n.fecha ?? n.creado_en;
  if (!f) return "sin fecha";
  const [a, m] = diaDe(f).split("-");
  return `${MESES[Number(m) - 1]} ${a}`;
}

/** Con varias opciones igual de buenas: lo que más las separa, para que baste una pregunta. null si no hay duda. */
export function diferencias(nodos: Nodo[]): string | null {
  if (nodos.length < 3) return null;
  const facetas: [string, (n: Nodo) => string][] = [["carpeta", (n) => n.caja ? tituloCorto(n.caja.titulo) : carpetaDe(n)], ["tipo", (n) => n.tipo], ["fecha", mesDe]];
  let mejor: { por: string; grupos: [string, number][]; quedan: number } | null = null;
  for (const [por, de] of facetas) {
    const cuenta = new Map<string, number>();
    for (const n of nodos) cuenta.set(de(n), (cuenta.get(de(n)) ?? 0) + 1);
    if (cuenta.size < 2) continue;
    let grupos = [...cuenta].sort((a, b) => b[1] - a[1]);
    if (grupos.length > 4) grupos = [...grupos.slice(0, 3), ["otras", grupos.slice(3).reduce((s, g) => s + g[1], 0)]];
    const quedan = grupos.reduce((s, g) => s + g[1] ** 2, 0) / nodos.length; // cuántas quedarían, en promedio, al elegir una
    if (!mejor || quedan < mejor.quedan) mejor = { por, grupos, quedan };
  }
  return `Hay ${nodos.length} igual de parecidos` + (mejor ? `; se diferencian por ${mejor.por}: ${mejor.grupos.map(([g, c]) => `${g} (${c})`).join(", ")}.` : ".");
}

/**
 * Las líneas de la respuesta. El número es el lugar por relevancia; las carpetas van en el orden de su mejor resultado:
 *   Conocimiento Personal / Wiki
 *     1. Wiki 5 · La web (Centro de datos) [nota] 24 mil letras #442c4153
 *        «Bloques»: …el trozo donde calza…
 */
export function enLineas({ nodos, calces, total }: Hallazgos, texto = "", resumenes: Map<string, ResumenLegible> = new Map()): string[] {
  const pedido = texto.trim();
  if (!nodos.length) return [pedido ? `Nada calza con «${cortar(enUna(pedido), 80)}». Prueba con otras palabras o con menos.` : "No hay nada así."];
  const puntaje = (n: Nodo) => calces.get(n.id)?.puntaje ?? null;
  const tope = puntaje(nodos[0]);
  const van = tope === null ? nodos : nodos.filter((n) => (puntaje(n) ?? 0) >= tope * CORTE);
  const lineas: string[] = [];
  if (pedido && van.every((n) => calces.get(n.id)?.faltan.length)) lineas.push("Nada tiene todas las palabras. Lo más cercano:");

  const grupos = new Map<string, string[]>();
  van.forEach((n, i) => {
    const faltan = calces.get(n.id)?.faltan ?? [], largo = (n.contenido ?? "").length;
    const detalle = [n.tipo, n.estado, n.fecha && diaDe(n.fecha), n.compartido && "compartido"].filter(Boolean).join(", ");
    const suyas = [`  ${i + 1}. ${tituloCorto(n.titulo)} [${detalle}]${largo > NOTA_LARGA ? ` ${Math.round(largo / 1000)} mil letras` : ""}${faltan.length ? ` (sin «${faltan.join("», «")}»)` : ""} #${n.id.slice(0, 8)}`];
    const t = pedido && i < CON_TROZO ? trozoQueCalza(n.contenido, pedido) : null;
    if (t) suyas.push(`     ${t.seccion ? `«${t.seccion}»: ` : ""}${t.trozo}`);
    const r = resumenes.get(n.id);
    if (r) suyas.push(`     Resumen: ${enUna(r.resumen)} (${r.quien}, ${r.cuando.slice(0, 10)}${r.desactualizado ? "; DESACTUALIZADO: la nota cambió después" : ""})`);
    const c = carpetaDe(n);
    grupos.set(c, [...(grupos.get(c) ?? []), ...suyas]);
  });
  for (const [carpeta, suyas] of grupos) lineas.push(carpeta, ...suyas);

  const parecidos = tope === null || !pedido ? null : diferencias(van.filter((n) => puntaje(n)! >= tope * PARECIDO));
  if (parecidos) lineas.push(parecidos);
  const fuera = total === null ? 0 : total - van.length;
  if (fuera > 0) lineas.push(tope === null ? `Hay ${fuera} más: sube limite o acota.` : `Quedaron fuera ${fuera} que calzan menos: agrega una palabra o usa «dentro».`);
  return lineas;
}
