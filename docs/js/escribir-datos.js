// Paso 337: escribirles a las sesiones desde el gestor de planes. Aquí solo lo que se puede probar sin pantalla.
export const SERVIDOR_CALLADO = 3 * 60_000; // el servidor confirma cada 30 s; si calla, no se ofrece escribir

export const puedeEscribir = (fila, ahora = Date.now()) => !!fila && ahora - Date.parse(fila.visto) < SERVIDOR_CALLADO;

// La orden que se guarda. `estado`: la fila de conversacion_sesiones.
export function ordenNueva(sesion, tipo, { texto = "", cuando = "despues", estado = null, respuestas = null, adjuntos = [] } = {}) {
  const limpio = texto.trim().slice(0, 4000);
  if ((tipo === "mensaje" && !limpio && !adjuntos.length) || (tipo === "margen" && !limpio)) return null;
  if (tipo === "responder") {
    if (!estado?.pregunta || !respuestas?.length || respuestas.some((r) => !r.trim())) return null;
    return { sesion, tipo, texto: respuestas.join(" · ").slice(0, 4000), datos: { clave: estado.pregunta.clave, respuestas } };
  }
  return { sesion, tipo, texto: tipo === "detener" ? "" : limpio, ...(tipo === "mensaje" && { cuando: estado?.trabajando && cuando === "ahora" ? "ahora" : "despues" }),
    ...(tipo === "mensaje" && adjuntos.length && { datos: { adjuntos } }) };
}

// Qué se muestra de las órdenes de una sesión: lo que espera, lo que falló y lo contestado al margen.
export function partirOrdenes(ordenes) {
  const abierta = (o) => o.estado === "pendiente" || o.estado === "entregada";
  return {
    cola: ordenes.filter((o) => o.tipo === "mensaje" && abierta(o)),
    fallos: ordenes.filter((o) => o.estado === "fallo"),
    margen: ordenes.filter((o) => o.tipo === "margen" && o.estado !== "fallo"),
  };
}

// Paso 340: qué hace el único botón de la barra. Recién enviado no hace nada: un segundo toque detendría la sesión y
// anularía lo que quedó en cola. Con una pregunta a la vista tampoco detiene: eso va junto a la pregunta.
export const CALMA = 4000;
export function queHaceElBoton({ texto, archivos, trabajando, pregunta, enviado = 0 }, ahora = Date.now()) {
  if (texto.trim() || archivos) return "enviar";
  return trabajando && !pregunta && ahora - enviado >= CALMA ? "detener" : "nada";
}

// Paso 339: mientras trabaja, lo escrito es una pregunta al margen (no la desvía). Al margen no puede abrir archivos,
// así que con adjuntos va como mensaje y queda en cola.
export const tipoDeEnvio = ({ trabajando, adjuntos = [] }) => (trabajando && !adjuntos.length ? "margen" : "mensaje");
