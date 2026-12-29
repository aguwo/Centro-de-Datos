// Paso 337: el cuadro para escribirle a una sesión de Claude Code (SQL 0054): responder lo que pregunta, dejar un mensaje
// en cola o detenerla o preguntar al margen. Lo entrega el servidor
// (estado-servidor/ordenes.mjs) solo a encargos ya aprobados. Sin el SQL o sin servidor, no aparece nada.
// Todo el texto de afuera va con textContent.
import { db, el, avisar, avisarError } from "./base.js";
import { botonResuelto } from "./medir.js"; // paso 366
import { dibujo } from "./avance.js";
import { icono } from "./dibujos.js";
import { puedeEscribir, ordenNueva, partirOrdenes, queHaceElBoton, tipoDeEnvio, CALMA } from "./escribir-datos.js";
import { sumarAlBorrador } from "./cambios-datos.js";
import { adjuntosDeMensaje, conMenciones, hayArchivos, mirarSiHay, borrarAdjunto } from "./adjuntos.js";
import { archivosHallados } from "./archivos-carpeta.js";
import { sesionViva, alCambiarSenal } from "./senal.js";
import { alAviso, escuchando } from "./tiempo-real.js";
import { tocaLeer } from "./tiempo-real-datos.js";

const CADA = 3000;
const C = new Map(); // sesión → su cuadro, que no se rehace: así no se pierde lo que estás escribiendo
let reloj = 0;

export function olvidarEscribir() {
  clearInterval(reloj);
  reloj = 0;
  C.clear();
}

// El nodo del cuadro de esa sesión.
export function cuadroDeEscribir(sesion) {
  let v = C.get(sesion);
  if (!v) C.set(sesion, (v = armar(sesion)));
  if (!reloj) reloj = setInterval(() => { if (!document.hidden) for (const x of C.values()) if (x.nodo.isConnected && (!escuchando() || x.rancia || tocaLeer({ escuchando: true, leida: x.leidaEn }))) leer(x); }, CADA);
  if (!v.pidiendo && (!v.leida || !v.nodo.isConnected)) v.lectura = leer(v);
  return v.nodo;
}

// Paso 344: deja algo escrito en el cuadro de esa sesión, sin mandarlo. false: a esa sesión no se le puede escribir ahora.
export async function anotarEnCuadro(sesion, texto) {
  cuadroDeEscribir(sesion);
  const v = C.get(sesion);
  await v.lectura;
  if (!puedeEscribir(v.fila)) return false;
  v.comentario = true; // es un pedido: va como mensaje (en cola si está trabajando), nunca al margen
  v.texto.value = sumarAlBorrador(v.texto.value, texto).slice(0, v.texto.maxLength);
  ajustar(v);
  return true;
}
export function irAlCuadro(sesion) {
  const t = C.get(sesion)?.texto;
  if (!t?.isConnected) return;
  t.focus();
  t.setSelectionRange(t.value.length, t.value.length);
  ajustar(C.get(sesion)); // ya a la vista: ahora sí sabe su alto
}

const pastilla = (texto, onclick, props = {}) => el("button", { type: "button", className: "pildora", textContent: texto, onclick, ...props });

function armar(sesion) {
  const v = { sesion, fila: null, ordenes: [], leida: false, firma: "", enviado: 0, detiene: null };
  v.arriba = el("div", { className: "escribir-arriba", role: "status" });
  v.texto = el("textarea", { rows: 1, maxLength: 4000, ariaLabel: "Escríbele a la sesión" });
  v.texto.dataset.k = `escribir:${sesion}`; // el gestor redibuja cada minuto: así recupera el foco
  conMenciones(v.texto, archivosHallados); // antes que el Enter de enviar: con la lista abierta, Enter elige
  v.texto.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing && matchMedia("(pointer: fine)").matches) { e.preventDefault(); enviar(v); }
  });
  v.texto.addEventListener("input", () => { if (!v.texto.value.trim()) v.comentario = false; ajustar(v); });
  v.boton = el("button", { type: "button", className: "principal enviar", onclick: () => (v.detiene ? mandar(v, "detener") : enviar(v)) });
  v.nodo = el("div", { className: "escribir", hidden: true }, v.arriba);
  v.adj = adjuntosDeMensaje(v.texto, v.nodo, () => ajustar(v, false));
  v.adj.boton.hidden = !hayArchivos();
  v.nota = el("small", { className: "adj-nota", textContent: "Con archivos va como mensaje: lo lee al terminar.", hidden: true });
  v.nodo.append(v.adj.fichas, v.nota, el("div", { className: "chat-escribir" }, v.adj.boton, v.texto, v.boton));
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
  v.nota.hidden = !(v.fila?.trabajando && !v.fila.pregunta && (v.adj.hay() || v.comentario));
  v.nota.textContent = v.comentario ? "El comentario va como mensaje: lo lee al terminar." : "Con archivos va como mensaje: lo lee al terminar.";
  if (v.detiene === detiene) return;
  v.detiene = detiene;
  v.boton.classList.toggle("principal", !detiene); // detener va en gris: que no se confunda con enviar
  v.boton.ariaLabel = v.boton.title = detiene ? "Detener" : "Enviar";
  v.boton.replaceChildren(detiene ? dibujo("detener") : icono("flecha"));
}

async function leer(v) {
  mirarSiHay().then(() => { v.adj.boton.hidden = !hayArchivos(); });
  if (v.pidiendo) { v.otraVez = true; return; } // un aviso que llega a media lectura no se pierde
  v.pidiendo = true;
  v.leidaEn = Date.now();
  v.rancia = false;
  try {
    const [s, o] = await Promise.all([
      db.from("conversacion_sesiones").select("sesion, trabajando, pregunta, visto").eq("sesion", v.sesion).maybeSingle(),
      db.from("conversacion_ordenes").select("id, tipo, cuando, texto, datos, estado, respuesta, creado").eq("sesion", v.sesion)
        .in("estado", ["pendiente", "entregada", "fallo", "hecha"]).gt("creado", new Date(Date.now() - 24 * 3600_000).toISOString()).order("creado").limit(40),
    ]);
    if (s.error || o.error) { v.rancia = true; return; } // sin internet o sin el SQL: queda como estaba y se reintenta
    v.leida = true;
    v.guardada = s.data;
    v.fila = deVerdad(s.data);
    v.ordenes = o.data;
    pintar(v);
  } finally {
    v.pidiendo = false;
    if (v.otraVez) { v.otraVez = false; leer(v); }
  }
}
// Cómo va una orden, o si la sesión trabaja o pregunta: se relee su cuadro (también al ponerse a escuchar).
alAviso(({ t, clave }) => {
  if (t !== "sesion" && t !== "orden" && t !== "unido") return;
  for (const v of C.values()) if (v.nodo.isConnected && (t === "unido" || v.sesion === clave)) leer(v);
});

alCambiarSenal(() => {
  for (const v of C.values()) if (v.guardada) { v.fila = deVerdad(v.guardada); pintar(v); }
});
// «Trabajando» solo con prueba reciente de que esa sesión corre (senal.js); lo guardado solo no basta.
const deVerdad = (fila) => fila && { ...fila, trabajando: sesionViva(fila.sesion, fila.trabajando) };

async function mandar(v, tipo, extra = {}, vaciar = false) {
  const orden = ordenNueva(v.sesion, tipo, { ...extra, estado: v.fila });
  if (!orden || v.mandando) return;
  v.mandando = true;
  const { error } = await db.from("conversacion_ordenes").insert(orden);
  botonResuelto(!error); // paso 366
  v.mandando = false;
  if (error) return avisarError("No se pudo mandar. Intenta de nuevo.");
  if (vaciar) { v.texto.value = ""; v.comentario = false; }
  if (orden.datos?.adjuntos) v.adj.vaciar(); // los archivos ya van con este mensaje
  if (vaciar) { v.enviado = Date.now(); ajustar(v); setTimeout(() => ajustar(v, false), CALMA); }
  await leer(v);
}
function enviar(v) {
  const texto = v.texto.value;
  // Con una pregunta a la vista, lo escrito es tu respuesta (a cada una, si son varias).
  if (v.fila?.pregunta && v.adj.hay()) return avisar("Los archivos no van en una respuesta: contesta primero y mándalos después.");
  if (v.fila?.pregunta && v.comentario) return avisar("Contesta primero la pregunta; el comentario se manda después.");
  if (v.fila?.pregunta) return mandar(v, "responder", { respuestas: texto.trim() ? v.fila.pregunta.preguntas.map(() => texto.trim()) : [] }, true);
  if (v.adj.subiendo()) return avisar("Espera a que termine de subir el archivo.");
  const adjuntos = v.adj.ids();
  return mandar(v, v.comentario ? "mensaje" : tipoDeEnvio({ trabajando: v.fila?.trabajando, adjuntos }), { texto, adjuntos }, true);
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
  el("div", {}, el("small", { textContent: "O escribe otra respuesta abajo." }), pastilla("Detener", () => mandar(v, "detener"))));
}

function pintar(v) {
  const si = puedeEscribir(v.fila);
  v.nodo.hidden = !si;
  if (!si) return;
  const { trabajando, pregunta: p } = v.fila;
  v.texto.placeholder = p ? "Otra respuesta…" : trabajando ? "Pregúntale al margen…" : "Escríbele a la sesión…";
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
