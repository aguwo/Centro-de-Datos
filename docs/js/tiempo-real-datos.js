// Paso 4 del gestor cómodo: cuándo toca leer. Sin pantalla, para probarlo (tests/tiempo-real.test.mjs).
export const RESPALDO = 60_000; // escuchando, cada cuánto se lee igual, por si un aviso no llegó
export const ESCONDIDA = 60_000; // escondida más de esto, se deja de escuchar

// Escuchando: de respaldo, o si un aviso dejó `rancia` la copia (y no antes de `cada`). Sin escuchar: cada `cada`, como antes.
export const tocaLeer = ({ escuchando, rancia = false, leida = 0, cada = 0 }, ahora = Date.now()) => {
  const hace = ahora - leida;
  return escuchando ? (rancia && hace >= cada) || hace >= RESPALDO : hace >= cada;
};
// Cuánto esperar antes de volver a intentar tras n fallas seguidas (sin el SQL 0059 no se insiste cada rato).
export const esperaDe = (fallas) => Math.min(5 * 60_000, 10_000 * 2 ** Math.min(fallas, 10));
