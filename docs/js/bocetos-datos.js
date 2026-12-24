// Paso 324: los bocetos de bloques que Martita le programa a la cuenta dueña, sacados del buzón (martita_mensajes, SQL 0030 y
// 0033: solo la cuenta dueña lee y escribe ahí). Un boceto NO es un bloque: su código vive en datos.boceto de la respuesta y
// recién al aprobarlo se guarda en «bloques». Función pura, sin base ni página: tests/bocetos.test.mjs.
//
// Cada boceto es una conversación «bloque:<página>:<uuid>» (la página: su clave fija o el id de su carpeta):
//   pedido     autor agustin, estado procesando → listo o error · datos.boceto { pagina, sobre?, parte?, falla? }
//   respuesta  autor martita, responde_a el pedido · datos.boceto { nombre, para_que, codigo, permisos, sitios }
//   guardado   autor agustin, estado listo · datos.boceto { guardado: { id, version, de } }: al aprobar ya se guardó el bloque
//              («de»: la respuesta cuyo código tiene), por si falta encenderlo o ponerlo: así no se crea otro
//   cierre     autor agustin, estado listo · datos.boceto { fin: "aprobado" | "descartado" }
// Paso 338, «Pedir un cambio» en un bloque puesto: la conversación parte con la fila «base» (autor martita, datos.boceto
// { base: true, bloque: { id, version }, ...el bloque como está }) y el primer pedido va «sobre» ella. Así Martita cambia
// ese código en vez de programar otro. La base no es una versión: no se ve como boceto ni se puede aprobar.
// El pedido nace «procesando» y sin «tomado»: el chat de Martita no lo toma, lo atiende aparte (bocetos.mjs del cerebro).
export const PREFIJO = "bloque:", CANCELADO = "cancelado", SIN_TOMAR = 40_000, DEMASIADO = 5 * 60_000;
export const claveDe = (pagina) => pagina?.fija ?? pagina?.carpeta;
export const nuevaConversacion = (pagina) => `${PREFIJO}${claveDe(pagina)}:${crypto.randomUUID()}`;

/** De las filas (en cualquier orden) a Map(página -> el boceto abierto más nuevo). */
export function bocetosAbiertos(filas) {
  const abiertos = new Map(), porConversacion = Map.groupBy([...filas].sort((a, b) => (a.creado < b.creado ? -1 : a.creado > b.creado ? 1 : 0)), (f) => f.conversacion);
  for (const [conversacion, fs] of porConversacion) {
    const clave = conversacion.split(":")[1], pedidos = fs.filter((f) => f.autor === "agustin" && !f.fin && !f.guardado);
    if (!pedidos.length) continue;
    if (fs.some((f) => f.fin)) { abiertos.delete(clave); continue; }
    abiertos.set(clave, { conversacion, clave, pedidos, ultimo: pedidos.at(-1), bloque: fs.find((f) => f.bloque)?.bloque ?? null, base: fs.find((f) => f.base)?.id ?? fs.find((f) => f.de)?.de ?? null, versiones: fs.filter((f) => f.autor === "martita" && f.nombre && !f.base), guardado: fs.findLast((f) => f.guardado)?.guardado ?? null });
  }
  return abiertos;
}
/** En curso. «listo» sin su respuesta también: Martita cierra el pedido justo antes de entregarla. */
export const trabajando = (b) => b.ultimo.estado === "procesando" || (b.ultimo.estado === "listo" && !b.versiones.some((v) => v.responde_a === b.ultimo.id));
/** Lleva rato sin que Martita lo tome: está apagada, o corre una versión que todavía no sabe de bocetos. */
export const sinTomar = (b, ahora = Date.now()) => trabajando(b) && !b.ultimo.intentos && ahora - Date.parse(b.ultimo.creado) > SIN_TOMAR;
export const demora = (b, ahora = Date.now()) => trabajando(b) && ahora - Date.parse(b.ultimo.creado) > DEMASIADO;
/** ¿Se le pide solo que arregle una versión que falló al abrirse? Una vez por versión, y no si ya era un arreglo. */
export function arreglarSolo(b, version) {
  const pedido = b.pedidos.find((p) => p.id === version.responde_a);
  return !trabajando(b) && b.versiones.at(-1)?.id === version.id && !pedido?.falla && !b.pedidos.some((p) => p.falla && p.sobre === version.id);
}
