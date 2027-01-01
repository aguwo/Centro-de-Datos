// Paso 305 (D1): las reglas de la caja, sin página (se prueban en tests/caja.test.mjs).
// Todo lo que llega de la caja se trata como hostil: aquí se revisa y aquí se decide qué se entrega.

import { NOMBRE_ARCHIVO } from "./archivos-bloque.js";

export const TOPES = {
  codigo: 100_000,    // caracteres del código de un bloque
  dibujo: 300_000,    // caracteres de lo que dibuja de una vez (HTML + CSS)
  elementos: 4_000,   // elementos en pantalla
  hondo: 24,         // elementos uno dentro de otro (muy anidados, el navegador se pega acomodándolos)
  grillas: 8,         // grillas de CSS una dentro de otra
  reglas: 2_000,      // reglas de CSS, contando los pasos de cada animación
  filtro: 6e6,        // filtros, desenfoques, máscaras y mezclas: píxeles que tocan, sumados (paso 318, medidos en tests/caja/medir.mjs)
  sombras: 800,       // sombras
  animados: 300,      // elementos moviéndose a la vez
  lienzos: 8,         // <canvas> en un dibujo
  cuadros: 1_000,     // cuadros de esos lienzos por segundo, entre todos
  lienzo: 4e6,        // píxeles de cada uno
  archivos: 12,       // imágenes y letras de un bloque
  mensajes: 200,      // mensajes por segundo; más que eso, se cierra
  pedidos: 30,        // datos que puede pedir por minuto
  datos: 20_000,      // caracteres de lo que manda en un pedido (lo que quiere escribir)
  escribe: 20,        // cosas que puede escribir por minuto
  aLaVez: 4,          // pedidos sin respuesta al mismo tiempo
  filas: 20_000,      // filas que se le entregan en una respuesta
  alto: [60, 8000],   // lo que puede medir, en px (lo que pase de aquí no se alcanza a ver)
  latido: 2_000,      // cada cuánto se le pregunta si sigue vivo
  faltas: 3,          // latidos sin respuesta para darlo por pegado
  primero: 8,         // latidos que tiene para dibujar algo
};

function direccionDeEnlace(texto) {
  if (typeof texto !== "string" || texto.length > 2000) return null;
  try { const u = new URL(texto.trim()); return u.protocol === "https:" && !u.username && !u.password ? u.href : null; } catch { return null; }
}

/** Un mensaje de la caja, limpio; o null si no se entiende. */
export function leerMensaje(m) {
  if (!m || typeof m !== "object") return null;
  if (m.t === "alto") return Number.isFinite(m.px) ? { t: "alto", px: Math.min(TOPES.alto[1], Math.max(TOPES.alto[0], Math.ceil(m.px))) } : null;
  if (m.t === "dibujado" || m.t === "cambiado") return { t: m.t };
  if (m.t === "archivo") return typeof m.nombre === "string" && NOMBRE_ARCHIVO.test(m.nombre) ? { t: "archivo", nombre: m.nombre } : null;
  // Paso 324: la parte que la persona señaló. Sale de lo que dibujó el bloque: es un dato para mostrar y citar, nada más.
  if (m.t === "senalado") return ["texto", "camino", "html"].every((k) => typeof m[k] === "string") ? { t: "senalado", texto: m.texto.slice(0, 120), camino: m.camino.slice(0, 300), html: m.html.slice(0, 500) } : null;
  // Paso 329: clic derecho dentro del bloque. x, y: en qué parte de la caja, de 0 a 1.
  if (m.t === "menu") return [m.x, m.y].every((k) => Number.isFinite(k) && k >= 0 && k <= 1) ? { t: "menu", x: m.x, y: m.y, ...(typeof m.cosa === "string" && /^[cr][1-9]\d{0,5}$/.test(m.cosa) && { cosa: m.cosa }), ...(typeof m.dia === "string" && /^\d{4}-\d{2}-\d{2}$/.test(m.dia) && { dia: m.dia }) } : null;
  // El formulario de la web: de una cosa que leyó (c1) o para una nueva de un tipo (nuevo:suscripcion, o con los datos de un
  // registro: nuevo:suscripcion:r1). Y lo que hace la web al tocarlo: elegir el período, la categoría de un gasto o descartar un cobro.
  // Y lo del ahorro: un objetivo nuevo, crear la cuenta que falta, apartar y usar la plata de un objetivo cumplido.
  if (m.t === "formulario") return typeof m.cual === "string" && /^(prod-(area|filtro):(todas|sin|c[1-9]\d{0,5})|prod-abrir|prod-orden:(tareas|proyectos)|prod-cerrar:c[1-9]\d{0,5}|prod-agregar:[^\x00-\x1f]{1,200}|ir:p[1-9]\d{0,3}|(abrir:|hecha:|registro:)?c[1-9]\d{0,5}|celda:c[1-9]\d{0,5}:[A-Za-z0-9_ áéíóúñÁÉÍÓÚÑ-]{1,60}|nuevo:[a-z][a-z0-9_]{0,39}(:r[1-9]\d{0,5})?|anotar:(gasto|ingreso)|periodo:(semana|mes|ano)(:\d{4}-\d{2}-\d{2})?|categoria:r[1-9]\d{0,5}:c[1-9]\d{0,5}|no-es:r[1-9]\d{0,5}|objetivo-ahorro|crear-cuenta:(ahorro|principal)|apartar:c[1-9]\d{0,5}:[1-9]\d{0,11}|usar-ahorro:c[1-9]\d{0,5}|marcar:c[1-9]\d{0,5}:\d{4}-\d{2}-\d{2}|(entreno|nuevo-ejercicio):c[1-9]\d{0,5}|terminar:c[1-9]\d{0,5}=\d{1,4}(\.\d{1,3})?(,c[1-9]\d{0,5}=\d{1,4}(\.\d{1,3})?){0,59}|dia:\d{4}-\d{2}-\d{2}|metas:\d{1,5},\d{1,4},\d{1,4},\d{1,4}|comer:(Desayuno|Almuerzo|Merienda|Cena)|borrar-comida:r[1-9]\d{0,5}|comprar:c[1-9]\d{0,5}|pesada:r[1-9]\d{0,5}:\d{1,3}(\.\d{1,2})?|borrar-pesada:r[1-9]\d{0,5}|objetivo-peso|semana:(-7|0|7)|agregar-hoy|(panel|riego|plan-marcar|plan-desmarcar|prioridad|mover-hoy|mover-manana|archivar):c[1-9]\d{0,5})$/.test(m.cual) ? { t: "formulario", cual: m.cual } : null;
  // Lo que va en la cabeza de la ventana, fuera del dibujo: solo textos y botones de formulario. Los dibuja la web.
  if (m.t === "titulo") {
    // Hasta 4 textos o botones; los que van juntos con «accion» (ej. tus rutinas), hasta 20.
    let sueltos = 0;
    const lado = (Array.isArray(m.lado) ? m.lado : []).slice(0, 24).filter((x) => typeof x?.accion === "string" || sueltos++ < 4).map((x) => {
      if (typeof x?.texto !== "string") return null;
      // Un botón del bloque en la cabeza de la ventana: al tocarlo le llega como los de adentro.
      const suyo = typeof x.accion === "string" && /^[a-z-]{1,40}$/.test(x.accion) && { accion: x.accion, valor: String(x.valor ?? "").slice(0, 80), marcado: x.marcado === true };
      const cual = x.formulario === undefined ? null : leerMensaje({ t: "formulario", cual: x.formulario });
      return x.formulario !== undefined && !cual ? null : { texto: x.texto.slice(0, 80), ...(cual && { formulario: cual.cual }), ...(x.aviso === true && { aviso: true }), ...(x.bien === true && { bien: true }), ...((x.como === "orden" || x.como === "abrir") && { como: x.como }), ...suyo };
    }).filter(Boolean);
    return { t: "titulo", texto: typeof m.texto === "string" && m.texto.trim() ? m.texto.slice(0, 80) : null, lado };
  }
  // Paso 358: hay algo escrito sin enviar (la web no cierra el bloque al tiro al salir de la vista).
  if (m.t === "escrito") return { t: "escrito", hay: m.hay === true };
  // Hay algo hecho sin guardar (ej. los ejercicios marcados de un entreno): con la pantalla apagada no se cierra.
  if (m.t === "pendiente") return { t: "pendiente", hay: m.hay === true };
  // Paso 358: un enlace que la persona tocó. Solo https, completo y sin usuario ni contraseña.
  if (m.t === "enlace") { const url = direccionDeEnlace(m.url); return url ? { t: "enlace", url } : null; }
  if (m.t === "pong") return Number.isInteger(m.n) ? { t: "pong", n: m.n } : null;
  if (m.t === "error") return { t: "error", texto: String(typeof m.texto === "string" ? m.texto : "").slice(0, 300) };
  if (m.t === "pide") {
    if (!Number.isInteger(m.id) || typeof m.op !== "string" || typeof m.que !== "string" || m.op.length >= 40 || m.que.length > 320) return null;
    if (m.datos === undefined) return { t: "pide", id: m.id, op: m.op, que: m.que };
    // Los datos viajan como texto JSON: así se miden antes de abrirlos y llegan sin nada raro adentro.
    if (typeof m.datos !== "string" || m.datos.length > TOPES.datos) return null;
    try { return { t: "pide", id: m.id, op: m.op, que: m.que, datos: JSON.parse(m.datos) }; } catch { return null; }
  }
  return null;
}

/** Un error que se le puede contar al bloque (lo escribe la web; nunca trae nada de la base). */
export class ErrorDelBloque extends Error {}

/**
 * El portero: decide cada pedido. Los permisos los pone la web al abrir el bloque; lo que diga el bloque no cuenta.
 * Un pedido solo pasa si está en sus permisos Y existe un servicio para él. No hay ningún servicio que borre ni que
 * mande algo a internet. Los datos del pedido llegan al servicio sin creerles nada: cada uno los revisa.
 * @param {{ permisos: string[], servicios: Record<string, (datos?: unknown) => Promise<unknown>>, ahora?: () => number }} o
 *   sinTopes: un bloque directo no tiene el tope de pedidos por minuto ni a la vez (el de escribir, sí).
 *   permisos y servicios se nombran «op:que», ej. "leer:registros:habito".
 */
export function crearPortero({ permisos, servicios, ahora = Date.now, sinTopes = false }) {
  const puede = new Set(permisos), hechos = [], escritos = [];
  let abiertos = 0;
  return async function atender({ id, op, que, datos: pedido }) {
    const no = (error) => ({ t: "respuesta", id, ok: false, error });
    const cual = `${op}:${que}`, t = ahora();
    while (hechos.length && t - hechos[0] > 60_000) hechos.shift();
    const gratis = sinTopes || cual === "leer:periodo" || cual === "leer:semana"; // no toca la base: no gasta el cupo del minuto
    if ((!gratis && hechos.length >= TOPES.pedidos) || (!sinTopes && abiertos >= TOPES.aLaVez)) return no("El bloque pide datos demasiado seguido.");
    if (!gratis) hechos.push(t);
    if (!puede.has(cual) || !Object.hasOwn(servicios, cual)) return no("Este bloque no tiene permiso para eso.");
    if (!["leer", "internet"].includes(op)) {
      while (escritos.length && t - escritos[0] > 60_000) escritos.shift();
      if (escritos.length >= TOPES.escribe) return no("El bloque escribe demasiado seguido.");
      escritos.push(t);
    }
    abiertos++;
    try {
      const datos = await servicios[cual](pedido);
      return Array.isArray(datos) && datos.length > TOPES.filas ? no("Son demasiados datos para un bloque.") : { t: "respuesta", id, ok: true, datos };
    } catch (e) {
      if (e instanceof ErrorDelBloque) return no(e.message);
      console.error(e); // el detalle queda aquí: al bloque no se le cuenta nada de la base
      return no(op === "leer" ? "No se pudieron leer los datos." : "No se pudo hacer.");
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
