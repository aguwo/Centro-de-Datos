// Las versiones publicadas de cada bloque de la galería, por la huella de su código (SHA-256, 16 letras), de la más vieja a
// la de hoy. Con esto se sabe de cuál salió una copia y si su dueño la modificó, sin anotar nada aparte: una copia sin
// modificar tiene un código que publicamos nosotros. Sin DOM: lo prueba tests/conexion-pagina.test.mjs.
// Al cambiar docs/bloques/galeria/<id>.js se AGREGA su huella al final (la prueba la dice); nunca se quita una.
export const HUELLAS = {
  "mis-areas-y-proyectos": ["3f9cd3d0f0aedf99"],
  "tareas-por-proyecto": ["e5a8a1beccd559b6"],
  "mi-plan-de-hoy": ["4ea957755e79a8e5"],
  "mi-dia-por-horas": ["1dc69e8ce5a17d7d"],
  "mis-tareas-de-hoy": ["ffe91569397f80f1"],
  "el-tiempo": ["68b08d64b4af4639"],
  "anillos-de-salud": ["6b003c845d1bb9b3"],
  "entreno-de-hoy": ["a159794e4d06d97e"],
  "habitos-por-marcar": ["871a8366238823c7"],
  "medidor-de-peso": ["32acf4ccb4702cc4"],
  "macros-de-hoy": ["82bfc7c6fa4983eb"],
  "dieta-de-hoy": ["e52cc05cd275e92c"],
  "meta-de-ahorro": ["e7d39b00d4b6a334"],
  "proximo-cobro": ["cef4063d88332b83"],
  "gastos-de-esta-semana": ["ad67527f31a18d6d"],
  "lo-importante-de-la-semana": ["c1fc9dcff257059d"],
  "dias-de-la-semana": ["af2de0125acf1db4"],
  "plantas-con-sed": ["f4683ca00833b829"],
  "habitos-de-hoy": ["6c74bb87147cab09"],
  "cada-habito": ["6782ee99bff4b9fe"],
  "por-dia": ["acddb0931f580371"],
  "semana-de-entreno": ["1800a928db4fe0d9"],
  "constancia-de-entreno": ["9837808d590dc45c"],
  "rutina": ["ab147a7ea005bec5"],
  "peso": ["f21f99e704f1fc36"],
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
  "semana-de-gasto": ["2a8d1eb6d912f2e9"],
  "movimientos": ["9c8c14debb7420b4"],
  "por-categoria": ["33a79e759a8377d3", "71ecb1a38867c709"],
  "semanas-de-gasto": ["2f8075fbc3d92a37"],
  "en-que-gastas": ["5bc78bfc2bfd42e1"],
  "suscripciones-detectadas": ["28488dc15f274b86"],
  "tus-cuentas": ["547f4bea089dab4b"],
  "apartar-plata": ["ea1c478cf55eb5ff"],
  "objetivo-de-ahorro": ["c00edc0940bed9df"],
  "historial-de-ahorro": ["1476843a68c797fb"],
  "calorias-del-dia": ["f664b7692adb7591"],
  "comidas-del-dia": ["dc96cc165fd164a2"],
  "equilibrio": ["dc8b8d299e248cf1"],
  "semana-de-comida": ["99baf24193a7e1e0"],
  "despensa": ["6c2470bc8dc04a29"],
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
