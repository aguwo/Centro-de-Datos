// Las versiones publicadas de cada bloque de la galería, por la huella de su código (SHA-256, 16 letras), de la más vieja a
// la de hoy. Con esto se sabe de cuál salió una copia y si su dueño la modificó, sin anotar nada aparte: una copia sin
// modificar tiene un código que publicamos nosotros. Sin DOM: lo prueba tests/conexion-pagina.test.mjs.
// Al cambiar docs/bloques/galeria/<id>.js se AGREGA su huella al final (la prueba la dice); nunca se quita una.
export const HUELLAS = {
  "entra-y-sale": ["3fae74fe106875fa"],
  "gastos-del-mes": ["8c9fb05d97d20fa9", "fe47d1e60fceb855"],
  "lo-que-entro-y-salio": ["f721961c4e83923f"],
  "lo-que-viene": ["ff021d356720928e", "340d7c13cfb85690"],
  "rachas-de-habitos": ["b43404cbd213ad3a"],
  "suscripciones-activas": ["f0b73787cfec69f9", "5736affdb04840b3"],
  "suscripciones-del-mes": ["d05b7072e191a0cd"],
  "suscripciones-en-un-ano": ["040c801e8638f9ce"],
  "suscripciones-pausadas": ["6c3ec94aae56ffda"],
  "tareas-de-la-semana": ["fff129335d541a5b"],
  "semana-de-gasto": ["9705bf5f206bcd58"],
  "movimientos": ["1ef5e8e6eb504718"],
  "por-categoria": ["33a79e759a8377d3"],
  "semanas-de-gasto": ["f2030ffeef06665d"],
  "en-que-gastas": ["5bc78bfc2bfd42e1"],
  "suscripciones-detectadas": ["923f0023bc8a5eed"],
};
export async function huellaDe(codigo) {
  const b = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(codigo)));
  return [...b.subarray(0, 8)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
/** De qué bloque de la galería es este código y qué versión: { id, n }, o null si no lo publicamos nosotros. */
export async function originalDe(codigo, huellas = HUELLAS) {
  const h = await huellaDe(codigo);
  for (const [id, suyas] of Object.entries(huellas)) { const n = suyas.indexOf(h); if (n >= 0) return { id, n }; }
  return null;
}
/** ¿La copia recibe este código? Solo sin modificar y solo hacia adelante: un aparato con la web vieja no la devuelve atrás. */
export async function recibe(copia, publicado, huellas = HUELLAS) {
  const a = await originalDe(copia, huellas), b = a && await originalDe(publicado, huellas);
  return !!b && a.id === b.id && b.n > a.n;
}
