// Paso 306 (D2): el manifiesto de un bloque programado: qué datos usa, qué escribe y de qué sitios recibe datos.
// Es una lista cerrada: lo que no está aquí no existe. Sin DOM ni Supabase: lo usan igual la web y el servidor MCP
// (supabase/functions/mcp/manifiesto.js es una copia idéntica; tests/manifiesto.test.mjs lo revisa).

export const LIMITES = { codigo: 100_000, permisos: 30, sitios: 10, direccion: 300 };
const VERBOS = { "leer:registros": "Lee", "leer:nodos": "Lee", "leer:contenido": "Lee el texto de", "crear:nodos": "Crea", "cambiar:nodos": "Cambia", "archivar:nodos": "Archiva", "anotar:registros": "Anota" };
const CLAVE = /^[a-z][a-z0-9_]{0,39}$/;
const VEDADOS = ["clave", "claves", "boveda"]; // ningún bloque toca claves

/** Por qué no sirve una dirección de internet, o null si sirve. Solo https, completa, fija y de un sitio público. */
export function malaDireccion(texto) {
  if (typeof texto !== "string" || !texto || texto.length > LIMITES.direccion) return `debe ser un texto de hasta ${LIMITES.direccion} letras`;
  let u;
  try { u = new URL(texto); } catch { return "no es una dirección completa (https://…)"; }
  if (u.protocol !== "https:") return "tiene que empezar con https://";
  if (u.username || u.password) return "no puede llevar usuario ni contraseña";
  if (u.port) return "no puede llevar puerto";
  if (u.hash) return "no puede llevar «#»";
  // Escrita igual a como la pide el navegador: lo que la persona acepta es exactamente lo que sale.
  if (u.href !== texto) return `escríbela así: ${u.href}`;
  const h = u.hostname;
  // El navegador de la persona alcanza la red de su casa y Tailscale: esas no.
  if (!/^([a-z0-9-]+\.)+[a-z][a-z0-9-]*[a-z0-9]$/.test(h) || /(^|\.)(localhost|local|internal|intranet|lan|home|arpa|test|invalid|localdomain|ts\.net|nip\.io|sslip\.io|localtest\.me)$/.test(h)) return "tiene que ser un sitio público";
  return null;
}

const partes = (p) => { const [op, que, cual, ...mas] = String(p).split(":"); return { op: `${op}:${que}`, cual, mas: mas.length }; };
/** @returns {{ ok: true, manifiesto: { permisos: string[], sitios: string[] } } | { ok: false, error: string }} */
export function revisarManifiesto(m) {
  const no = (error) => ({ ok: false, error });
  if (!m || typeof m !== "object" || Array.isArray(m)) return no("El manifiesto es { permisos: [...], sitios: [...] }.");
  const otra = Object.keys(m).find((k) => k !== "permisos" && k !== "sitios");
  if (otra) return no(`El manifiesto no lleva «${otra.slice(0, 40)}», solo permisos y sitios.`);
  const permisos = m.permisos ?? [], sitios = m.sitios ?? [];
  if (!Array.isArray(permisos) || permisos.length > LIMITES.permisos) return no(`permisos es una lista de hasta ${LIMITES.permisos}.`);
  if (!Array.isArray(sitios) || sitios.length > LIMITES.sitios) return no(`sitios es una lista de hasta ${LIMITES.sitios}.`);
  for (const p of permisos) {
    const { op, cual, mas } = partes(p);
    if (typeof p !== "string" || mas || !Object.hasOwn(VERBOS, op) || !CLAVE.test(cual ?? "")) return no(`No existe el permiso «${String(p).slice(0, 80)}». Los que hay: ${Object.keys(VERBOS).map((v) => v + ":<tipo o clase>").join(", ")}.`);
    if (VEDADOS.includes(cual)) return no("Un bloque no puede usar claves.");
    // Para tocar algo que ya existe hay que haberlo recibido antes.
    if ((op === "cambiar:nodos" || op === "archivar:nodos" || op === "leer:contenido") && !permisos.includes("leer:nodos:" + cual)) return no(`«${p}» necesita también «leer:nodos:${cual}».`);
  }
  for (const s of sitios) { const mal = malaDireccion(s); if (mal) return no(`El sitio «${String(s).slice(0, 120)}» no sirve: ${mal}.`); }
  return { ok: true, manifiesto: { permisos: [...new Set(permisos)], sitios: [...new Set(sitios)] } };
}

export const esLectura = (p) => p.startsWith("leer:");
export const escrituras = (m) => m.permisos.filter((p) => !esLectura(p));
/** En palabras: { lee, escribe } (textos, vacíos si no hay). nombre(clave, op) da el nombre de un tipo o una clase. */
export function enPalabras(m, nombre = (c) => c) {
  const juntar = (ps) => Object.entries(Object.groupBy(ps, (p) => VERBOS[partes(p).op]))
    .map(([verbo, xs]) => `${verbo} ${xs.map((p) => nombre(partes(p).cual, partes(p).op)).join(", ")}`).join(". ");
  return { lee: juntar(m.permisos.filter(esLectura)), escribe: juntar(escrituras(m)) };
}

/**
 * ¿Este texto lleva una dirección de internet? Lo que un bloque escribe en el centro no puede llevarlas: la web (o quien
 * lea la nota) las abriría, y así saldrían datos escondidos en la dirección. Se mira como lo leería un navegador, que
 * se salta tabuladores y saltos de línea y acepta «\» por «/».
 */
export function llevaDireccion(texto) {
  const t = String(texto).normalize("NFKC").replace(/&(#x?[0-9a-f]+|[a-z]+);?/gi, "/").replace(/[\u0000-\u001f\u007f-\u00a0\u00ad\u200b-\u200f\u2028-\u202f\u2060-\u206f\ufeff]/g, "");
  return /[\\/]\s*[\\/]|\b(https?|wss?|ftp|data|blob|file|javascript|mailto|tel|sms|intent)\s*:|\bwww\.|[a-z0-9-]+\.[a-z]{2,24}\s*[/?#]|\]\s*[([]|<[a-z!/]/i.test(t);
}
export const algunaDireccion = (x) => typeof x === "string" ? llevaDireccion(x) : !!x && typeof x === "object" && Object.entries(x).some(([k, v]) => llevaDireccion(k) || algunaDireccion(v));
