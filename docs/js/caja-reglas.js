// Paso 305 (D1): las reglas de la caja, sin página (se prueban en tests/caja.test.mjs).
// Todo lo que llega de la caja se trata como hostil: aquí se revisa y aquí se decide qué se entrega.

export const TOPES = {
  codigo: 100_000,    // caracteres del código de un bloque
  dibujo: 300_000,    // caracteres de lo que dibuja de una vez (HTML + CSS)
  elementos: 4_000,   // elementos en pantalla
  hondo: 10,          // elementos uno dentro de otro (muy anidados, el navegador se pega acomodándolos)
  reglas: 500,        // reglas de CSS
  mensajes: 200,      // mensajes por segundo; más que eso, se cierra
  pedidos: 30,        // datos que puede pedir por minuto
  aLaVez: 4,          // pedidos sin respuesta al mismo tiempo
  filas: 20_000,      // filas que se le entregan en una respuesta
  alto: [60, 1600],   // lo que puede medir, en px
  latido: 2_000,      // cada cuánto se le pregunta si sigue vivo
  faltas: 3,          // latidos sin respuesta para darlo por pegado
  primero: 8,         // latidos que tiene para dibujar algo
};

/** Un mensaje de la caja, limpio; o null si no se entiende. */
export function leerMensaje(m) {
  if (!m || typeof m !== "object") return null;
  if (m.t === "alto") return Number.isFinite(m.px) ? { t: "alto", px: Math.min(TOPES.alto[1], Math.max(TOPES.alto[0], Math.ceil(m.px))) } : null;
  if (m.t === "dibujado") return { t: "dibujado" };
  if (m.t === "pong") return Number.isInteger(m.n) ? { t: "pong", n: m.n } : null;
  if (m.t === "error") return { t: "error", texto: String(typeof m.texto === "string" ? m.texto : "").slice(0, 300) };
  if (m.t === "pide") return Number.isInteger(m.id) && typeof m.op === "string" && typeof m.que === "string" && m.op.length < 40 && m.que.length < 200
    ? { t: "pide", id: m.id, op: m.op, que: m.que } : null;
  return null;
}

/**
 * El portero: decide cada pedido. Los permisos los pone la web al abrir el bloque; lo que diga el bloque no cuenta.
 * Un pedido solo pasa si está en sus permisos Y existe un servicio para él. No hay ningún servicio que escriba.
 * Más adelante (D2): escribir y traer datos de internet serán servicios nuevos aquí, cada uno con su permiso.
 * @param {{ permisos: string[], servicios: Record<string, () => Promise<unknown[]>>, ahora?: () => number }} o
 *   permisos y servicios se nombran «op:que», ej. "leer:registros:habito".
 */
export function crearPortero({ permisos, servicios, ahora = Date.now }) {
  const puede = new Set(permisos), hechos = [];
  let abiertos = 0;
  return async function atender({ id, op, que }) {
    const no = (error) => ({ t: "respuesta", id, ok: false, error });
    const cual = `${op}:${que}`, t = ahora();
    while (hechos.length && t - hechos[0] > 60_000) hechos.shift();
    if (hechos.length >= TOPES.pedidos || abiertos >= TOPES.aLaVez) return no("El bloque pide datos demasiado seguido.");
    hechos.push(t);
    if (!puede.has(cual) || !Object.hasOwn(servicios, cual)) return no("Este bloque no tiene permiso para eso.");
    abiertos++;
    try {
      const datos = await servicios[cual]();
      return datos.length > TOPES.filas ? no("Son demasiados datos para un bloque.") : { t: "respuesta", id, ok: true, datos };
    } catch (e) {
      console.error(e); // el detalle queda aquí: al bloque no se le cuenta nada de la base
      return no("No se pudieron leer los datos.");
    } finally { abiertos--; }
  };
}

/**
 * De los registros de la base a lo que recibe el bloque: el día, el nombre y un número por hábito (no su id).
 * Cada registro cuenta uno: el valor puede venir vacío, así que no se suma.
 */
export function habitosParaElBloque(filas, dia) {
  const cual = new Map();
  return filas.map((r) => {
    const k = r.nodo_id ?? "sin:" + r.titulo;
    if (!cual.has(k)) cual.set(k, cual.size + 1);
    return { dia: dia(r.fecha), habito: r.nodo?.titulo ?? r.titulo ?? "Sin nombre", cual: cual.get(k) };
  });
}
