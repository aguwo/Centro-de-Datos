// Paso 337: el cuadro para escribirle a una sesión de Claude Code (SQL 0054): responder lo que pregunta, dejar un mensaje
// en cola o corregirla, detenerla, preguntar al margen y seguir en una copia. Lo entrega el servidor
// (estado-servidor/ordenes.mjs) solo a encargos ya aprobados. Sin el SQL o sin servidor, no aparece nada.
// Todo el texto de afuera va con textContent.
import { db, el, avisar, avisarError } from "./base.js";
import { dibujo } from "./avance.js";
import { icono } from "./dibujos.js";
import { menuEn } from "./menu.js";
import { puedeEscribir, ordenNueva, partirOrdenes, queHaceElBoton, CALMA } from "./escribir-datos.js";
import { adjuntosDeMensaje, conMenciones, hayArchivos, mirarSiHay, borrarAdjunto } from "./adjuntos.js";

const CADA = 3000;
const C = new Map(); // sesión → su cuadro, que no se rehace: así no se pierde lo que estás escribiendo
let reloj = 0;

export function olvidarEscribir() {
  clearInterval(reloj);
  reloj = 0;
  C.clear();
}

// El nodo del cuadro de esa sesión. `alCopiar(texto)`: la copia es un encargo nuevo, así que se pide en el chat de Martita.
export function cuadroDeEscribir(sesion, alCopiar) {
  let v = C.get(sesion);
  if (!v) C.set(sesion, (v = armar(sesion)));
  v.alCopiar = alCopiar;
  if (!reloj) reloj = setInterval(() => { if (!document.hidden) for (const x of C.values()) if (x.nodo.isConnected) leer(x); }, CADA);
  if (!v.leida || !v.nodo.isConnected) leer(v);
  return v.nodo;
}

const pastilla = (texto, onclick, props = {}) => el("button", { type: "button", className: "pildora", textContent: texto, onclick, ...props });

function armar(sesion) {
  const v = { sesion, fila: null, ordenes: [], leida: false, firma: "", enviado: 0, detiene: null };
  v.arriba = el("div", { className: "escribir-arriba", role: "status" });
  v.texto = el("textarea", { rows: 1, maxLength: 4000, ariaLabel: "Escríbele a la sesión" });
  v.texto.dataset.k = `escribir:${sesion}`; // el gestor redibuja cada minuto: así recupera el foco
  conMenciones(v.texto); // antes que el Enter de enviar: con la lista abierta, Enter elige
  v.texto.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing && matchMedia("(pointer: fine)").matches) { e.preventDefault(); enviar(v); }
  });
  v.texto.addEventListener("input", () => ajustar(v));
  v.mas = el("button", { type: "button", className: "escribir-mas", ariaLabel: "Más opciones", ariaHasPopup: "menu", title: "Más opciones", onclick: (e) => opciones(v, e) }, dibujo("puntos"));
  v.boton = el("button", { type: "button", className: "principal enviar", onclick: () => (v.detiene ? mandar(v, "detener") : enviar(v)) });
  v.nodo = el("div", { className: "escribir", hidden: true }, v.arriba);
  v.adj = adjuntosDeMensaje(v.texto, v.nodo, () => ajustar(v, false));
  v.adj.boton.hidden = !hayArchivos();
  v.nodo.append(v.adj.fichas, el("div", { className: "chat-escribir" }, v.adj.boton, v.texto, v.mas, v.boton));
  return v;
}

// Paso 340: un solo botón. Con algo escrito envía; vacío, detiene a la sesión que trabaja. El campo crece con el texto.
function ajustar(v, crecer = true) {
  const hace = queHaceElBoton({ texto: v.texto.value, archivos: v.adj.hay(), trabajando: v.fila?.trabajando, pregunta: v.fila?.pregunta, enviado: v.enviado }), detiene = hace === "detener";
  if (crecer) {
    v.texto.style.height = "auto";
    const alto = v.texto.scrollHeight; // 0 si aún no está a la vista
    v.texto.style.height = alto ? Math.min(alto, 168) + "px" : "";
  }
  v.boton.disabled = hace === "nada";
  if (v.detiene === detiene) return;
  v.detiene = detiene;
  v.boton.classList.toggle("principal", !detiene); // detener va en gris: que no se confunda con enviar
  v.boton.ariaLabel = v.boton.title = detiene ? "Detener" : "Enviar";
  v.boton.replaceChildren(detiene ? dibujo("detener") : icono("flecha"));
}
function opciones(v, e) {
  const texto = v.texto.value.trim();
  menuEn(e, [
    { texto: "Preguntar al margen", detalle: "Responde sin desviarse de lo que hace", hacer: () => (texto ? mandar(v, "margen", { texto }, true) : v.texto.focus()) },
    { texto: "Seguir en una copia", detalle: "Una sesión nueva con lo hablado aquí", hacer: () => v.alCopiar(texto) },
    v.fila?.trabajando && !v.detiene && "-",
    v.fila?.trabajando && !v.detiene && { texto: "Detener", hacer: () => mandar(v, "detener") },
  ], v.mas);
}

async function leer(v) {
  mirarSiHay().then(() => { v.adj.boton.hidden = !hayArchivos(); });
  if (v.pidiendo) return;
  v.pidiendo = true;
  try {
    const [s, o] = await Promise.all([
      db.from("conversacion_sesiones").select("sesion, trabajando, pregunta, visto").eq("sesion", v.sesion).maybeSingle(),
      db.from("conversacion_ordenes").select("id, tipo, cuando, texto, datos, estado, respuesta, creado").eq("sesion", v.sesion)
        .in("estado", ["pendiente", "entregada", "fallo", "hecha"]).gt("creado", new Date(Date.now() - 24 * 3600_000).toISOString()).order("creado").limit(40),
    ]);
    if (s.error || o.error) return; // sin internet o sin el SQL: queda como estaba
    v.leida = true;
    v.fila = s.data;
    v.ordenes = o.data;
    pintar(v);
  } finally { v.pidiendo = false; }
}

async function mandar(v, tipo, extra = {}, vaciar = false) {
  const orden = ordenNueva(v.sesion, tipo, { ...extra, estado: v.fila });
  if (!orden || v.mandando) return;
  v.mandando = true;
  const { error } = await db.from("conversacion_ordenes").insert(orden);
  v.mandando = false;
  if (error) return avisarError("No se pudo mandar. Intenta de nuevo.");
  if (vaciar) v.texto.value = "";
  if (orden.datos?.adjuntos) v.adj.vaciar(); // los archivos ya van con este mensaje
  if (vaciar) { v.enviado = Date.now(); ajustar(v); setTimeout(() => ajustar(v, false), CALMA); }
  await leer(v);
}
function enviar(v) {
  const texto = v.texto.value;
  // Con una pregunta a la vista, lo escrito es tu respuesta (a cada una, si son varias).
  if (v.fila?.pregunta && v.adj.hay()) return avisar("Los archivos no van en una respuesta: contesta primero y mándalos después.");
  if (v.fila?.pregunta) return mandar(v, "responder", { respuestas: texto.trim() ? v.fila.pregunta.preguntas.map(() => texto.trim()) : [] }, true);
  if (v.adj.subiendo()) return avisar("Espera a que termine de subir el archivo.");
  return mandar(v, "mensaje", { texto, adjuntos: v.adj.ids() }, true);
}
const borrar = async (v, o, si) => {
  let q = db.from("conversacion_ordenes").delete().eq("id", o.id);
  if (si) q = q.eq("estado", si);
  const { error } = await q;
  if (error) avisarError("No se pudo quitar.");
  else for (const id of o.datos?.adjuntos ?? []) await borrarAdjunto(id); // el mensaje no salió: sus archivos tampoco quedan
  await leer(v);
};

// Las opciones de lo que pregunta. Una sola pregunta de elegir una: tocar la opción la responde.
function pregunta(v, p) {
  const directa = p.preguntas.length === 1 && !p.preguntas[0].varias, elegidas = p.preguntas.map(() => new Set());
  const responder = () => mandar(v, "responder", { respuestas: elegidas.map((x) => [...x].join(", ")) });
  return el("div", { className: "escribir-pregunta" }, ...p.preguntas.map((q, i) => el("fieldset", {}, el("legend", { textContent: q.texto }), ...q.opciones.map((o) => {
    const b = el("button", { type: "button", className: "escribir-opcion" }, el("b", { textContent: o.nombre }), el("small", { textContent: o.que }));
    b.onclick = () => {
      if (directa) return mandar(v, "responder", { respuestas: [o.nombre] });
      if (!q.varias) { elegidas[i].clear(); for (const x of b.parentElement.querySelectorAll("button")) x.setAttribute("aria-pressed", "false"); }
      const puesta = !elegidas[i].delete(o.nombre);
      if (puesta) elegidas[i].add(o.nombre);
      b.setAttribute("aria-pressed", String(puesta));
    };
    return b;
  }))), directa ? "" : el("button", { type: "button", className: "principal", textContent: "Responder", onclick: responder }),
  el("small", { textContent: "O escribe otra respuesta abajo." }));
}

function pintar(v) {
  const si = puedeEscribir(v.fila);
  v.nodo.hidden = !si;
  if (!si) return;
  const { pregunta: p } = v.fila;
  v.texto.placeholder = p ? "Otra respuesta…" : "Escríbele a la sesión…";
  ajustar(v, !v.texto.style.height); // al refrescar no se mueve lo que escribes
  const partes = partirOrdenes(v.ordenes), firma = JSON.stringify([p, partes]);
  if (v.firma === firma) return;
  v.firma = firma;
  const fila = (texto, ...x) => el("li", {}, el("span", { textContent: texto }), ...x);
  v.arriba.replaceChildren(...[
    partes.margen.length && el("ul", { className: "escribir-margen" }, ...partes.margen.map((o) => el("li", {}, el("b", { textContent: `Al margen: ${o.texto}` }),
      el("p", { textContent: o.estado === "hecha" ? o.respuesta : "Contestando…" }), o.estado === "hecha" ? pastilla("Cerrar", () => borrar(v, o)) : ""))),
    partes.fallos.length && el("ul", {}, ...partes.fallos.map((o) => fila(`No llegó «${o.texto.slice(0, 60) || (o.tipo === "mensaje" ? "archivos adjuntos" : "detener")}»: ${o.respuesta}`, pastilla("Cerrar", () => borrar(v, o))))),
    p && pregunta(v, p),
    partes.cola.length && el("ul", { ariaLabel: "Mensajes en cola" }, ...partes.cola.map((o) => (o.estado === "pendiente"
      ? fila(`En cola: ${o.texto || "archivos adjuntos"}`, pastilla("Quitar", () => borrar(v, o, "pendiente"))) : fila(`Entregando: ${o.texto || "archivos adjuntos"}`)))),
  ].filter(Boolean));
}
