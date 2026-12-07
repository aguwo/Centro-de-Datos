// Paso 238: lo que decide los tiempos y el texto de las pantallas de carga (carga.js), sin tocar la página:
// así se prueba en Node (tests/carga.test.mjs).
export const ESPERA = 300, MINIMO = 500;
// Cuánto falta para poder quitar una carga que empezó en «desde»: 0 si todavía no se veía (antes de 300 ms no se
// ve nada) o si ya cumplió sus 500 ms a la vista. Nunca alarga la carga más que eso.
export function faltaPara(desde, ahora = performance.now()) {
  const t = ahora - desde;
  return t < ESPERA ? 0 : Math.max(0, ESPERA + MINIMO - t);
}
// El saludo sale solo en la primera lectura: no si ya hay datos o ya se intentó leer (bien o con error), porque
// entonces nadie volvería a avisar «intentado» para quitarlo.
export const tocaSaludar = (d) => !d.cargado && !d.intentado;
export function saludoDeLaHora(h = new Date().getHours()) {
  return h >= 6 && h < 12 ? "Buenos días" : h >= 12 && h < 20 ? "Buenas tardes" : "Buenas noches";
}
// «Lunes, 7 de diciembre»: solo la primera letra en mayúscula.
export function fechaDeHoy(d = new Date()) {
  const t = d.toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" });
  return t.charAt(0).toUpperCase() + t.slice(1);
}
export const primerNombre = (x) => (typeof x === "string" ? x.trim().split(/\s+/)[0] : "") || "";
