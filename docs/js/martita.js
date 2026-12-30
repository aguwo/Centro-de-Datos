// Martita en la web.
// Paso 123: su ícono en la barra (el ojo con el anillo de luces del iris) brilla cuando tiene algo que decirte.
// Paso 140: al tocarlo se abre su cajón, a la derecha, sin dejar el apartado donde estás: arriba sus avisos y abajo
// el chat. Es la misma conversación que la consola del servidor (y, después, WhatsApp): una sola Martita.
//
// Cómo llega un mensaje (ver «Decisión 2026-12-04: arquitectura de Martita»): la web no le habla al servidor (no se
// abre a internet). Escribe una fila en martita_mensajes (SQL 0030); el cerebro (martita.service) la recibe por tiempo
// real, la marca «procesando», responde con otra fila (autor «martita», responde_a = la tuya) y marca la tuya «listo»
// (o «error»). Aquí se escucha esa misma tabla por tiempo real; mientras esperas una respuesta, además se pregunta cada
// pocos segundos, por si el tiempo real se cortó.
//
// Paso 141: cada mensaje de Martita trae «Escuchar»: lo lee con su voz (GLaDOS en español, martita-voz.service en el
// servidor). Tampoco aquí se le habla al servidor: se deja un pedido en martita_voz (SQL 0031), Martita genera el MP3,
// lo sube a Storage (cajón privado «martita-voz», en tu carpeta) y marca el pedido «listo»; aquí se descarga y suena.
// Cada mensaje se convierte en audio una vez (se guarda 7 días); la segunda vez suena al tiro.
//
// Seguridad: lo que dice Martita puede traer texto de afuera (una nota, un correo). Nunca se pone como HTML: texto.js
// lo parte en piezas y aquí se dibujan con textContent; solo se enlazan direcciones http(s).
//
// Avisos: una función más en AVISOS. Devuelve una lista de { icono, tono, texto, boton, hacer }.
// tono: "alerta" (rojo), "aviso" (amarillo) o "acento"; los más urgentes van primero.
import { botonPedido, botonFallo, respuestas } from "./medir.js"; // paso 366
import { db, el, $, avisar, sesion, ocupado, datos } from "./base.js";
import { cargando, faltaPara } from "./carga.js";
import { icono } from "./dibujos.js";
import { APARTADOS } from "./apartados.js";
import { ir, cajon, pendientesDeApartados } from "./carcasa.js";
import { viejas, explicar } from "./frescura.js";
import { faltaRevisar, abrirRevision } from "./revision.js";
import { conectarServidor, enLinea } from "./servidor.js";
import { alCambiarSenal } from "./senal.js";
import { leerTexto } from "./texto.js";
import { asistente, logoDe } from "./asistente.js";
import { botonesDe } from "./aprobar.js";
import { conMenciones } from "./adjuntos.js"; // paso 339
import { recibirEncargos, quitarEncargo, encargosVistos, programadosVistos, encargosPidiendo, traerEncargos, olvidarEncargos, dibujarEncargos } from "./encargos.js"; // paso 287
import { iniciarLados, pestana, cerrarLado, ladoAbierto } from "./lados.js"; // paso 289
import { iniciarGestor, verEnGestor, verPendientes, cuantosPendientes } from "./gestor.js"; // paso 328
import { iniciarPlan, actualizarPlan, olvidarPlan, entrarPlan, volverAMirarPrs } from "./plan.js"; // paso 298
import { anotarUnido } from "./github.js"; // paso 320
import { activarAbiertos, pedirAbiertos, comoEsta, darPorUnido, alCambiarAbiertos } from "./abiertos.js";
import { archivosDe } from "./archivos-usados.js";
import { archivosHallados } from "./archivos-carpeta.js";
import { notasUsadas } from "./notas-usadas.js"; // paso 292
import { iniciarVoz, dichoEnVivo } from "./voz-panel.js"; // paso 286
import { fotosDelChat } from "./fotos-chat.js";
import { tarjetaDe, prsUnidos, ultimoDeLaCharla, venceA, enModoPlan } from "./tarjetas-datos.js"; // paso 290
import { dibujarTarjeta } from "./tarjetas.js";
import { clavesPorVencer } from "./claves-vencen.js";
import { vencimientosDeBoveda } from "./boveda.js"; // paso 285
import { hoyTexto } from "./fechas.js";

// ---------- Avisos ----------
const AVISOS = [
  // Paso 352: lo que te toca en tus planes y sesiones, con sus botones en la lista del gestor.
  () => { const n = cuantosPendientes(); return n ? [{ icono: "reloj", tono: "aviso", boton: "Ver", hacer: () => { cajon("martita", true); verPendientes(); }, texto: n === 1 ? "1 cosa te espera" : `${n} cosas te esperan` }] : []; },
  // Lo que pide cada apartado: lo mismo que dicen sus insignias en la barra (paso 120).
  () => {
    const de = pendientesDeApartados();
    return APARTADOS.filter((a) => de.get(a.id)).map((a) => ({ icono: a.icono, ...de.get(a.id), texto: `${a.nombre}: ${de.get(a.id).texto}`, boton: "Ver", hacer: () => ir(a.id) }));
  },
  // Lo que dejó de llegar solo (paso 114).
  () => viejas().map(({ fuente, ultimo, hace }) => ({ icono: fuente.icono, tono: "aviso", boton: "¿Qué reviso?", hacer: () => explicar(fuente),
    texto: `${fuente.nombre}: ${ultimo ? `lo último llegó hace ${hace} días` : "todavía no llega nada"}` })),
  // Paso 284: claves que vencen en 14 días o menos (la ficha, sin el valor; claves-vencen.js).
  // Paso 285: y las de la bóveda de Claves (solo nombre y fecha; el valor está cifrado y no se lee aquí).
  () => clavesPorVencer(datos.nodos, hoyTexto(), undefined, vencimientosDeBoveda()).map((c) => ({ icono: "candado", tono: c.tono, texto: c.texto,
    boton: c.boveda ? "Ver" : "Ver ficha", hacer: () => (c.boveda ? ir("claves") : import("./panel.js").then((m) => m.mostrarPanel(c.id))) })),
  // De noche, si no has revisado el día (revision.js).
  () => (faltaRevisar() ? [{ icono: "luna", tono: "acento", texto: "Te falta revisar el día", boton: "Revisar", hacer: abrirRevision }] : []),
];
const URGENCIA = ["alerta", "aviso", "acento"];
function avisos() {
  return AVISOS.flatMap((f) => { try { return f(); } catch (e) { console.error(e); return []; } }) // uno que falle no apaga los demás
    .sort((a, b) => URGENCIA.indexOf(a.tono) - URGENCIA.indexOf(b.tono));
}

// ---------- El botón de la barra ----------
// Lo arma carcasa.js. Brilla si hay avisos o mensajes de Martita que no has visto; se mira al llegar datos y cada minuto.
export function botonDeMartita(boton) {
  boton.classList.add("martita");
  boton.dataset.cajon = "martita"; // así carcasa.js le marca aria-expanded al abrir y cerrar el cajón
  mirar(boton);
  return boton;
}
// El de la barra y, en el teléfono, el redondo.
function mirar(boton) {
  if (!boton) { for (const b of document.querySelectorAll("[data-cajon=martita]")) mirar(b); return; }
  const n = avisos().length, s = sinLeer();
  boton.classList.toggle("con-avisos", n + s > 0);
  boton.setAttribute("aria-description", [s && `${s} ${s === 1 ? "mensaje nuevo" : "mensajes nuevos"}`, n && `${n} ${n === 1 ? "aviso" : "avisos"}`].filter(Boolean).join(", ") || "Sin avisos");
  if (abierto()) { dibujarAvisos(); pintarEncargos(); }
}
document.addEventListener("datos", () => mirar());
// Cambió quién sigue vivo (o se dejó de saber): se redibuja todo lo que dice «Trabajando».
alCambiarSenal(() => { if (!C.conectado) return; if (abierto()) pintarEncargos(); alCambiar(); });
setInterval(() => { mirar(); if (abierto()) { dibujarMensajes(); pintarPlan(); } }, 60_000);

// ---------- El chat: los datos ----------
const CONVERSACION = "principal"; // la misma de la consola: una sola conversación con Martita
const POR_PAGINA = 40;
const CAMPOS = "id, conversacion, autor, canal, texto, estado, error, datos, responde_a, creado";
const LENTO = 15_000; // si tu mensaje sigue sin tomarse a los 15 s, se dice por qué podría ser
const C = { filas: new Map(), cargado: false, hayMas: false, conectado: false, canal: null, error: "", servidor: false };
// Cada mensaje dibujado se reutiliza mientras no cambie (ver pieza(), más abajo).
const elementos = new Map(); // clave -> { firma, x }
const abierto = () => !!$("martita")?.classList.contains("abierto");

// Ordenados del más viejo al más nuevo (con la misma hora, tu mensaje antes que la respuesta).
const ordenados = () => [...C.filas.values()].sort((a, b) => a.creado.localeCompare(b.creado) || (a.autor === "martita") - (b.autor === "martita"));
// Tus mensajes que todavía esperan respuesta (los de hace más de 10 minutos ya no: el cerebro se rindió o los perdió).
function esperando() {
  const respondidos = new Set(ordenados().map((f) => f.responde_a).filter(Boolean));
  return ordenados().filter((f) => f.autor !== "martita" && ["pendiente", "procesando"].includes(f.estado)
    && !respondidos.has(f.id) && Date.now() - Date.parse(f.creado) < 10 * 60e3);
}

// Paso 287: los encargos a Claude Code, en su pestaña lateral (encargos.js, lados.js).
const pintarEncargos = () => { if (C.conectado) dibujarEncargos(ultimoDeLaCharla(ordenados()), bloques, reintentarEncargo, prsUnidos(ordenados()), (n) => { unirPr(n); cerrarLado(); bajar(); }, verEnGestor); }; // la tarjeta sale en el chat
const refrescarEncargos = () => traerEncargos(() => C.conectado).then(() => { if (abierto()) { pintarEncargos(); dibujarMensajes(); } });

// Lo que llega (de la base, del tiempo real o de lo que acabas de escribir) se junta por id.
function recibir(filas) {
  for (const f of filas) {
    if (f.conversacion && f.conversacion !== CONVERSACION) continue;
    C.filas.set(f.id, { ...C.filas.get(f.id), ...f, local: f.local ?? false });
  }
  const unidos = filas.map((f) => f.datos?.unido).filter((n) => Number.isInteger(n));
  unidos.forEach(darPorUnido);
  if (unidos.filter((n) => anotarUnido(n)).length) { pedirAbiertos({ ya: true }); volverAMirarPrs(); } // paso 320
  recibirEncargos(filas.map((f) => C.filas.get(f.id)).filter(Boolean)); // enteras: un error de envío llega solo con su estado
  alCambiar();
}

async function traer(antesDe) {
  let q = db.from("martita_mensajes").select(CAMPOS).eq("conversacion", CONVERSACION).order("creado", { ascending: false }).limit(POR_PAGINA);
  if (antesDe) q = q.lt("creado", antesDe);
  const { data, error } = await q;
  if (!C.conectado) return; // saliste mientras tanto
  if (error) {
    C.error = /martita_mensajes/.test(error.message) ? "Falta el buzón de Martita en la base (SQL 0030)." : `No pude leer la conversación: ${error.message}`;
    return alCambiar();
  }
  C.error = "";
  if (!C.cargado || antesDe) C.hayMas = data.length === POR_PAGINA;
  C.cargado = true;
  recibir(data);
}

// El tiempo real. Si se cae (pestaña dormida, wifi que se corta) se rehace a los pocos segundos, como en servidor.js.
let vez = 0, rehacer = null;
function abrirCanal() {
  const viejo = C.canal;
  C.canal = null; // antes de cerrarlo: su «CLOSED» no debe pedir otro canal
  if (viejo) db.removeChannel(viejo);
  const este = db.channel(`martita-chat-${++vez}`) // nombre nuevo cada vez: supabase-js reutiliza un canal con el mismo nombre
    .on("postgres_changes", { event: "*", schema: "public", table: "martita_mensajes" }, ({ eventType, new: fila, old }) => {
      if (fila?.datos) respuestas([fila]); // paso 366
      if (eventType === "DELETE") { quitarEncargo(old?.id); if (C.filas.delete(old?.id)) alCambiar(); return; }
      if (fila?.conversacion === CONVERSACION) recibir([fila]);
    })
    .subscribe((estado) => {
      if (este !== C.canal) return;
      if (estado === "SUBSCRIBED" && C.cargado) { traer(); refrescarEncargos(); } // volvió: por si algo llegó mientras estaba cortado
      if (!["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(estado) || !C.conectado) return;
      clearTimeout(rehacer);
      rehacer = setTimeout(() => C.conectado && este === C.canal && abrirCanal(), 5000);
    });
  C.canal = este;
}
function conectar() {
  if (C.conectado) return;
  C.conectado = true;
  conectarServidor().catch(() => {}); // de ahí llega la prueba de qué encargos siguen vivos (senal.js)
  abrirCanal();
  traer();
  refrescarEncargos();
}
function desconectar() {
  if (!C.conectado) return;
  C.conectado = false;
  clearTimeout(rehacer);
  const canal = C.canal;
  Object.assign(C, { canal: null, cargado: false, hayMas: false, error: "" });
  if (canal) db.removeChannel(canal);
  C.filas.clear();
  elementos.clear();
  olvidarVoz();
  olvidarEncargos();
  olvidarPlan();
  $("chat-mensajes")?.replaceChildren();
  vigilarEspera();
}
// Con sesión se escucha desde el comienzo (así el botón brilla si Martita te escribe con el cajón cerrado).
// Paso 143: solo si eres dueño del servidor (base.js avisa con «dueno» al saberlo y al salir).
document.addEventListener("dueno", () => { sesion.dueno ? conectar() : desconectar(); if (abierto()) dibujarMensajes(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden && C.conectado) { traer(); refrescarEncargos(); marcarVisto(); } });

// Mientras esperas una respuesta: se pregunta cada 4 s (por si el tiempo real se cortó) y se redibuja la espera.
let reloj = null;
function vigilarEspera() {
  const hay = esperando().length > 0;
  if (hay && !reloj) reloj = setInterval(() => { traer(); if (abierto()) dibujarMensajes(); }, 4000);
  if (!hay && reloj) { clearInterval(reloj); reloj = null; }
}

// ---------- Lo nuevo que no has visto ----------
// Se guarda en este navegador (es solo una comodidad): la fecha del último mensaje de Martita que viste.
const VISTO = "martita-visto";
const leerVisto = () => { try { return localStorage.getItem(VISTO) ?? ""; } catch { return ""; } };
function sinLeer() {
  if (!C.cargado) return 0;
  const visto = leerVisto();
  // La primera vez en este navegador no se cuenta lo de antes: solo lo que llegue desde ahora.
  if (!visto) { marcarVisto(true); return 0; }
  return ordenados().filter((f) => f.autor === "martita" && f.creado > visto).length;
}
function marcarVisto(siempre) {
  if (!siempre && (!abierto() || document.hidden)) return;
  const ultimo = ordenados().filter((f) => f.autor === "martita").at(-1)?.creado ?? new Date(0).toISOString();
  if (ultimo <= leerVisto()) return;
  try { localStorage.setItem(VISTO, ultimo); } catch { /* sin almacenamiento: no pasa nada */ }
  if (!siempre) mirar();
}

// ---------- Escribir ----------
// propuesta: el id del mensaje que contesta un botón (paso 290): con varios encargos a la vez, el aviso de otro puede haber
// quedado en medio, y así el «sí» llega a la que tocaste.
async function enviar(texto, propuesta, reintentar, comenzar, unir_pedir, extra, suId) {
  texto = texto.trim();
  if (!texto) return;
  const fila = { id: suId ?? crypto.randomUUID(), conversacion: CONVERSACION, canal: "web", autor: "agustin", texto, ...((propuesta || reintentar || comenzar || unir_pedir || extra) && { datos: { ...(propuesta && { propuesta }), ...(reintentar && { reintentar }), ...(comenzar && { comenzar }), ...(unir_pedir && { unir_pedir }), ...extra } }) };
  recibir([{ datos: {}, ...fila, estado: "pendiente", error: null, responde_a: null, creado: new Date().toISOString(), local: true }]);
  bajar(true);
  if (fila.datos) botonPedido(fila.id); // paso 366: un botón que le pide algo (no lo que escribes)
  // Lo que no se alcanzó a mandar y se toca de nuevo va con el mismo id: si en verdad había llegado, no se repite.
  const fallido = fila.datos && !suId && [...C.filas.values()].find((f) => f !== C.filas.get(fila.id) && f.local && f.estado === "error" && f.texto === texto && JSON.stringify(f.datos) === JSON.stringify(fila.datos));
  if (fallido) { C.filas.delete(fila.id); fila.id = fallido.id; recibir([{ ...fallido, estado: "pendiente", error: null, creado: new Date().toISOString(), local: true }]); }
  document.dispatchEvent(new CustomEvent("mensaje-sale", { detail: fila })); // paso 6 del gestor: la fila sabe cuál es el suyo
  let { error } = await db.from("martita_mensajes").insert(fila);
  if (error?.code === "23505") error = null;
  if (error && fila.datos) botonFallo();
  if (error) recibir([{ id: fila.id, estado: "error", error: `No se envió: ${error.message}`, local: true }]);
  return !error;
}
// Paso 308: «Reintentar» en un encargo que no se pudo. Va solo cuál; lo que se manda es lo que ya aprobaste.
const comenzarPlan = (pide, texto) => enviar(texto, null, null, pide); // paso 319: { plan, paso }
// Antes de pedir la tarjeta se mira GitHub de nuevo: pudo unirse o cerrarse desde otro lado.
const unirPr = async (n) => {
  await pedirAbiertos({ ya: true });
  const esta = comoEsta(n);
  if (esta !== "abierto") { avisar(esta === "no" ? `El PR #${n} ya no está abierto.` : `PR #${n} sin comprobar: GitHub no contesta. Inténtalo en un rato.`); return false; }
  return await enviar(`Unir el PR #${n}`, null, null, null, n) || null;
}; // paso 320: no une; pide su tarjeta, que espera tu «sí»
// Paso 361: con el cupo por renovarse, el mismo botón lo deja programado; ya programado, lo cancela.
const reintentarEncargo = (id, { renueva, programado } = {}) => (programado ? desprogramar(id)
  : renueva > Date.now() ? enviar("Reintentar cuando se renueve mi cupo", null, null, null, null, { programar_reintento: id, a_las: renueva }) : enviar("Reintentar", null, id));
const desprogramar = (id) => enviar("Cancelar lo programado", null, null, null, null, { desprogramar: id });
// Reintentar: el que falló se borra (era tuyo) y se manda de nuevo, así la conversación queda limpia.
async function reintentar(f) {
  C.filas.delete(f.id);
  alCambiar();
  if (!f.local) {
    const { error } = await db.from("martita_mensajes").delete().eq("id", f.id);
    if (error) { avisar(`No pude reintentar: ${error.message}`); return traer(); }
  }
  enviar(f.texto, f.datos?.propuesta, f.datos?.reintentar, f.datos?.comenzar, f.datos?.unir_pedir,
    Object.fromEntries(["reproponer", "retomar", "programar_reintento", "a_las", "desprogramar", "decidir", "arreglar", "mejora"].filter((k) => f.datos?.[k]).map((k) => [k, f.datos[k]])), f.local ? f.id : undefined);
}

// Paso 7 del gestor: tocar un aviso del celular abre la sesión en el gestor. Con la web abierta llega por sw.js; cerrada,
// en la dirección (?sesion=). La pestaña del plan puede tardar en aparecer: se insiste un rato.
function abrirDesdeAviso() {
  const abrir = (nombre) => {
    if (!/^[a-z0-9.-]{3,40}$/.test(nombre ?? "")) return;
    cajon("martita", true);
    let van = 0;
    const reloj = setInterval(() => {
      verEnGestor(nombre);
      if (ladoAbierto() === "chat-plan" || ++van > 40) clearInterval(reloj);
    }, 500);
  };
  navigator.serviceWorker?.addEventListener("message", (e) => { if (e.data?.tipo === "abrir-sesion") abrir(e.data.sesion); });
  navigator.serviceWorker?.startMessages?.();
  const url = new URL(location.href), pedida = url.searchParams.get("sesion");
  if (!pedida) return;
  url.searchParams.delete("sesion");
  history.replaceState(null, "", url);
  document.addEventListener("datos", () => abrir(pedida), { once: true });
}

// ---------- El cajón ----------
// Lo llama carcasa.js (CAJONES en apartados.js): iniciar una vez, dibujar al llegar datos, alAbrir al abrirlo.
export function iniciarMartita() {
  activarAbiertos();
  // Con cada respuesta de GitHub cambian los «Unir»; si un PR salió de la lista, además se mira cómo quedó.
  alCambiarAbiertos((salieron) => { if (!C.conectado) return; if (abierto()) { pintarEncargos(); dibujarMensajes(); } alCambiar(); if (salieron) volverAMirarPrs(); });
  pintarCabeza();
  iniciarLados();
  iniciarPlan(); // paso 298
  iniciarGestor({ bloques, bajar }); // paso 328
  abrirDesdeAviso(); // paso 7 del gestor
  iniciarVoz(); // paso 286: el micrófono y su panel
  document.addEventListener("voz-dice", () => { if (abierto()) dibujarMensajes(); }); // paso 290: lo hablado se ve aquí, no en el panel
  document.addEventListener("asistente", pintarCabeza); // paso 145: su nombre y su logo
  const form = $("chat-form"), campo = $("chat-texto"), boton = form.querySelector(".enviar");
  boton.replaceChildren(icono("flecha"));
  const ajustar = () => {
    campo.style.height = "auto";
    campo.style.height = Math.min(campo.scrollHeight, 168) + "px";
    boton.disabled = !campo.value.trim();
  };
  campo.addEventListener("input", ajustar);
  conMenciones(campo, archivosHallados); // paso 339: antes que el Enter de enviar
  // Soltar un archivo en el chat no puede sacarte de la web.
  for (const t of ["dragover", "drop"]) $("martita").addEventListener(t, (e) => { if (e.dataTransfer?.types?.includes("Files")) e.preventDefault(); });
  // Enter envía y Mayús + Enter salta de línea. En el teléfono (sin mouse) Enter salta de línea y se envía con el botón.
  campo.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.shiftKey || e.isComposing || matchMedia("(hover: none)").matches) return;
    e.preventDefault();
    form.requestSubmit();
  });
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!campo.value.trim()) return;
    enviar(campo.value);
    campo.value = "";
    ajustar();
  };
  ajustar();
  $("chat-mensajes").addEventListener("scroll", () => { if (cerca()) $("chat-bajar").hidden = true; }, { passive: true });
  $("chat-bajar").onclick = () => bajar(true);
  document.addEventListener("insignias", dibujarEstado); // el servidor dejó de responder o volvió (servidor.js)
}
// Paso 145: arriba del cajón, el nombre y el logo de tu asistente (asistente.js); para la cuenta dueña, Martita.
function pintarCabeza() {
  const { nombre, logo } = asistente(), m = $("martita");
  m.querySelector(".chat-cara").replaceChildren(logoDe(logo));
  m.querySelector(".chat-cabeza h2").textContent = nombre;
  m.ariaLabel = nombre;
  m.querySelector("[data-cerrar]").ariaLabel = "Cerrar a " + nombre;
  m.querySelector(".chat-solo-dueno")?.replaceWith(soloDelDueno());
}
export function dibujarMartita() {
  if (abierto()) dibujarAvisos();
}
export function alAbrirMartita() {
  if (sesion.dueno !== false) {
    conectar();
    conectarServidor().then(() => { C.servidor = true; dibujarEstado(); }, () => {});
  }
  dibujarAvisos();
  pintarEncargos();
  entrarPlan(); // paso 302: si mirabas uno viejo, al volver está la lista
  pintarPlan();
  dibujarMensajes();
  bajar();
  marcarVisto();
  if (sesion.dueno !== false && matchMedia("(hover: hover)").matches) $("chat-texto").focus({ preventScroll: true }); // en el teléfono no: abriría el teclado
}

// Paso 298: la ventana del plan (plan.js). Con una tarjeta o una respuesta pendiente no ofrece botones de un toque.
function pintarPlan() {
  if (!C.conectado || sesion.dueno === false || !C.cargado) return;
  const filas = ordenados(), ultimo = ultimoDeLaCharla(filas), pide = botonesDe(ultimo);
  actualizarPlan({ filas, enviar, comenzar: comenzarPlan, unir: unirPr, reintentar: reintentarEncargo, pidiendo: encargosPidiendo(), programados: programadosVistos(), desprogramar, ultimo, bajar: () => bajar(), encargo: !!(ultimo?.datos?.encargo && pide),
    ocupado: !!(pide || venceA(ultimo) || esperando().length), respondiendo: esperando().length > 0, porQue: pide || venceA(ultimo) ? "Martita espera tu respuesta: contéstale primero en el chat." : "Martita está respondiendo: estos botones vuelven cuando termine." });
}
function alCambiar() {
  vigilarEspera();
  pintarPlan();
  if (abierto()) { dibujarMensajes(); marcarVisto(); }
  mirar();
}

// Arriba: si el servidor (y con él Martita) está en línea, y sus luces se encienden mientras piensa.
function dibujarEstado() {
  const t = $("chat-estado");
  if (!t) return;
  const vivo = enLinea();
  t.textContent = !C.servidor || sesion.dueno === false ? "" : vivo ? "En línea" : "El servidor no responde: te leerá cuando vuelva";
  t.dataset.vivo = vivo;
  // Paso 297: el modo plan (Martita piensa con Opus), activado por el chat o por voz.
  const plan = sesion.dueno !== false && enModoPlan(ordenados()), modo = $("chat-modo");
  if ((modo.textContent !== "") !== plan) {
    modo.textContent = plan ? "Modo plan" : "";
    modo.title = plan ? "Piensa con Opus. Para salir, dile «salgamos del modo plan»." : "";
  }
  $("martita").classList.toggle("pensando", esperando().some((f) => f.estado === "procesando"));
}

function dibujarAvisos() {
  const lista = avisos(), caja = $("chat-avisos");
  if (!caja) return;
  const titulo = lista.length === 1 ? "1 aviso" : `${lista.length} avisos`;
  pestana("chat-avisos", { hay: lista.length > 0, n: lista.length, tono: lista[0]?.tono, texto: titulo });
  if (!lista.length) return caja.replaceChildren();
  caja.replaceChildren(el("h3", { textContent: titulo }),
    el("ul", {}, ...lista.map((a, i) => {
      const li = el("li", {}, icono(a.icono), el("p", { textContent: a.texto }),
        el("button", { type: "button", className: "pildora", textContent: a.boton, onclick: () => { cajon("martita", false); a.hacer(); } }));
      li.style.setProperty("--c", `var(--${a.tono})`);
      li.style.setProperty("--i", i);
      return li;
    })));
}

// ---------- Los mensajes ----------
// Cada mensaje es un elemento que se reutiliza mientras no cambie (su «firma»): así llegar uno nuevo no rearma la
// conversación entera, no se pierde lo que tenías seleccionado y la animación de entrada corre solo en el nuevo.
function pieza(clave, firma, armar) {
  const v = elementos.get(clave);
  if (v?.firma === firma) return v.x;
  const x = armar();
  if (v) x.classList.add("sin-entrada"); // cambió (ej. pasó a error): sin volver a animar
  elementos.set(clave, { firma, x });
  return x;
}

// Paso 143: el chat es solo de la cuenta dueña del servidor (decisión 2026-12-05, opción c). Las demás ven sus avisos
// y, en vez del chat, cómo hablar con su propia IA.
function soloDelDueno() {
  const { nombre, logo } = asistente();
  return el("div", { className: "chat-hola chat-solo-dueno" }, logoDe(logo, true),
    el("b", { textContent: `${nombre} piensa con tu IA` }),
    el("p", { textContent: `Conecta la IA que prefieras (Claude, ChatGPT, Gemini u otra) a tu centro de datos y háblale desde su app: ${nombre} te deja aquí sus avisos.` }),
    el("button", { type: "button", className: "pildora", textContent: "Conectar tu IA", onclick: () => { cajon("martita", false); ir("ajustes"); } }));
}

// Paso 290: lo que se acaba de decir por voz se ve al tiro en el chat; cuando llega su mensaje guardado, toma su lugar.
function hablado(filas) {
  const ultimas = filas.filter((f) => f.canal === "voz").slice(-6);
  return dichoEnVivo().filter((v) => !ultimas.some((f) => f.autor === v.autor && f.texto.trim() === v.texto.trim()));
}
let esperaCarga, vence;
function dibujarMensajes() {
  const lista = $("chat-mensajes");
  if (!lista) return;
  const ajeno = sesion.dueno === false;
  $("chat-form").hidden = ajeno;
  if (ajeno) {
    if (!lista.querySelector(".chat-solo-dueno")) { elementos.clear(); lista.replaceChildren(soloDelDueno()); }
    return dibujarEstado();
  }
  lista.querySelector(".chat-solo-dueno")?.remove();
  // Paso 238: si el logo de carga alcanzó a verse, se queda al menos 500 ms (carga.js); al irse, los mensajes suben uno tras otro.
  const carga = elementos.get("cargando")?.x, llegando = C.cargado && !!carga?.isConnected;
  if (llegando && faltaPara(carga.desde)) { clearTimeout(esperaCarga); esperaCarga = setTimeout(dibujarMensajes, faltaPara(carga.desde)); return; }
  const estabaAbajo = cerca(), antes = lista.lastElementChild;
  const hijos = [];
  if (C.error) hijos.push(pieza("error", C.error, () => el("p", { className: "chat-error", role: "alert", textContent: C.error })));
  else if (!C.cargado) hijos.push(pieza("cargando", "", () => cargando("Trayendo la conversación…"))); // paso 238: el logo del asistente
  else if (!C.filas.size) hijos.push(pieza("vacio", "", vacio));
  if (C.hayMas) hijos.push(pieza("mas", "", () => el("button", { type: "button", className: "chat-mas", textContent: "Ver mensajes anteriores", onclick: anteriores })));
  const filas = ordenados(), encargos = encargosVistos();
  let dia = "";
  for (const f of filas) {
    const d = new Date(f.creado).toLocaleDateString("sv-SE");
    if (d !== dia) { dia = d; hijos.push(pieza("dia-" + d, nombreDelDia(d), () => el("p", { className: "chat-dia", textContent: nombreDelDia(d) }))); }
    const t = tarjetaDe(f, filas, encargos);
    const era = elementos.has(f.id) || !elementos.has(`hablado-${f.autor}-${f.texto.trim()}`); // si ya se veía (hablado), no vuelve a entrar
    const x = pieza(f.id, firma(f, t), () => mensaje(f, t));
    if (!era) x.classList.add("sin-entrada");
    hijos.push(x);
  }
  for (const v of hablado(filas)) hijos.push(pieza(`hablado-${v.autor}-${v.texto.trim()}`, "", () => el("article", { className: `chat-msg ${v.autor === "martita" ? "de-martita" : "mio"}` }, el("div", { className: "burbuja", textContent: v.texto }))));
  // Una tarjeta que espera deja de esperar sola, justo al vencer.
  clearTimeout(vence);
  const hasta = venceA(ultimoDeLaCharla(filas));
  if (hasta) vence = setTimeout(() => { if (abierto()) dibujarMensajes(); }, hasta - Date.now() + 100);
  // Paso 225: Martita espera tu «sí» para borrar: bajo su pregunta, los botones. Los de comandos y encargos van en su tarjeta.
  const ultimo = filas.at(-1), pide = ultimo?.datos?.comando || ultimo?.datos?.encargo || ultimo?.datos?.unir ? null : botonesDe(ultimo);
  if (pide) {
    hijos.push(pieza("confirmar-" + ultimo.id, "", () => el("div", { className: "chat-confirmar", role: "group", ariaLabel: pide.pregunta },
      ...pide.botones.map((b) => el("button", { type: "button", className: b.peligro ? "peligro" : "", textContent: b.texto, onclick: () => enviar(b.manda) })))));
  }
  const espera = esperando()[0];
  if (espera) {
    const lento = espera.estado === "pendiente" && Date.now() - Date.parse(espera.creado) > LENTO;
    const texto = espera.estado === "procesando" ? "Martita está pensando…" : !lento ? "Enviado"
      : C.servidor && !enLinea() ? "El servidor no responde. Martita te contestará cuando vuelva." : "Martita está tardando más de lo normal…";
    hijos.push(pieza("espera", texto, () => el("div", { className: "chat-espera", role: "status" },
      el("span", { className: "puntos", ariaHidden: "true" }, el("i"), el("i"), el("i")), el("span", { textContent: texto }))));
  }
  // Se ponen en orden moviendo solo lo que no está en su lugar.
  hijos.forEach((x, i) => { if (lista.children[i] !== x) lista.insertBefore(x, lista.children[i] ?? null); });
  while (lista.children.length > hijos.length) lista.lastElementChild.remove();
  // Paso 336: en el gestor, una sola hora por grupo de mensajes del mismo minuto.
  const horas = [...lista.querySelectorAll(".chat-pie time")];
  horas.forEach((t, i) => t.classList.toggle("repite-hora", t.textContent === horas[i + 1]?.textContent));
  if (llegando) hijos.filter((x) => x.classList.contains("chat-msg")).slice(-10).forEach((x, i) => x.style.setProperty("--i", i)); // 50 ms entre uno y otro
  for (const [clave, v] of elementos) if (!v.x.isConnected) elementos.delete(clave);
  dibujarEstado();
  // Si estabas abajo, se queda abajo; si estabas leyendo más arriba y llegó algo, aparece «Mensajes nuevos».
  if (estabaAbajo) bajar();
  else if (lista.lastElementChild !== antes) $("chat-bajar").hidden = false;
}

const firma = (f, t) => [f.estado, f.texto, f.error, f.local, f.canal, f.datos?.herramientas?.length ?? 0, t ? JSON.stringify(t) : ""].join("|");

function mensaje(f, t) {
  const suyo = f.autor === "martita";
  const burbuja = t?.titulo ? dibujarTarjeta(t, { clave: f.id, bloques, enviar, reintentar: reintentarEncargo, unir: unirPr, ver: verEnGestor }) : el("div", { className: "burbuja" });
  if (t?.titulo) { /* la tarjeta ya lo dice todo */ }
  else if (suyo) burbuja.append(...bloques(t?.texto ?? f.texto));
  else burbuja.textContent = f.texto; // lo tuyo, tal cual lo escribiste
  const pie = el("div", { className: "chat-pie" }, el("time", { dateTime: f.creado, textContent: new Date(f.creado).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) }));
  if (f.canal && f.canal !== "web") pie.append(el("span", { textContent: "por " + (PUERTAS[f.canal] ?? f.canal) }));
  const usados = suyo ? archivosDe(f.datos) : [];
  if (suyo) {
    const hizo = usados.length && !f.datos?.borrados?.length ? herramientas(f.datos).split(" ")[0] : herramientas(f.datos); // con las notas a la vista basta «Guardó» o «Revisó»
    if (hizo) pie.append(el("span", { className: "hizo" + (f.datos?.borrados?.length ? " borro" : ""), textContent: hizo, title: detalle(f.datos) }));
    if (!f.local) pie.append(botonDeVoz(f));
    pie.append(el("button", { type: "button", className: "copiar", textContent: "Copiar", ariaLabel: "Copiar la respuesta", onclick: () => copiar(t?.titulo ? [t.titulo, t.resumen, ...t.detalles.map((d) => d.texto ?? d.codigo)].join("\n\n") : f.texto) }));
  }
  if (f.estado === "error") {
    pie.append(el("span", { className: "fallo", textContent: f.error || "Martita no pudo responder" }),
      el("button", { type: "button", className: "reintentar", textContent: "Reintentar", onclick: () => reintentar(f) }));
  }
  const x = el("article", { className: `chat-msg ${suyo ? "de-martita" : "mio"}${t?.titulo ? " con-tarjeta" : ""}` }, burbuja, suyo ? fotosDelChat(f.datos?.fotos) : "", usados.length ? notasUsadas(usados, f.id, copiar) : "", pie);
  x.dataset.estado = f.estado;
  x.dataset.id = f.id;
  x.setAttribute("aria-label", suyo ? "Martita dice" : "Tú dices");
  return x;
}
const PUERTAS = { consola: "consola", whatsapp: "WhatsApp", instagram: "Instagram", voz: "voz", robot: "el robot", timer: "su cuenta", sistema: "el sistema" };

// Qué hizo Martita para responder, en palabras: si cambió algo de tu centro de datos se dice; si solo leyó, también.
const ESCRIBEN = new Set(["crear_nodo", "actualizar_nodo", "conectar_nodos", "desconectar_nodos", "mover_nodos", "anotar_registro", "editar_registro"]);
function herramientas(datos) {
  const h = datos?.herramientas ?? [];
  if (datos?.borrados?.length) return datos.borrados.length === 1 ? "Borró 1 cosa de tu centro de datos" : `Borró ${datos.borrados.length} cosas de tu centro de datos`;
  if (!h.length) return "";
  return h.some((n) => ESCRIBEN.has(n)) ? "Guardó en tu centro de datos" : "Revisó tu centro de datos";
}
function detalle(d) {
  const coma = (n) => String(n).replace(".", ",");
  return [d?.herramientas?.length && `Usó: ${[...new Set(d.herramientas)].join(", ")}`, d?.ms && `${coma((d.ms / 1000).toFixed(1))} s`,
    d?.costo_usd != null && `US$ ${coma(d.costo_usd)}`, d?.modelo].filter(Boolean).join(" · ");
}
async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); avisar("Copiado"); }
  catch { avisar("No pude copiar"); }
}

// ---------- La voz (paso 141) ----------
// Un solo reproductor para toda la página: suena un mensaje a la vez; tocar otro corta el anterior.
// En el teléfono (Safari) el audio solo puede empezar dentro del toque, y el MP3 llega después: por eso, al tocar, el
// reproductor se «desbloquea» tocando un instante de silencio y luego el mismo reproductor toca el mensaje.
const V = { sonando: null, cargando: null, urls: new Map(), reproductor: null };
const CAJON_VOZ = "martita-voz";
const ESPERA_VOZ = 30_000; // si Martita no lo tiene listo en 30 s, se avisa (servidor apagado, voz caída)

function botonDeVoz(f) {
  const b = el("button", { type: "button", className: "escuchar", onclick: () => escuchar(f) });
  pintarBoton(b, f.id);
  return b;
}
function pintarBoton(b, id) {
  const estado = V.cargando === id ? "cargando" : V.sonando === id ? "sonando" : "";
  b.dataset.estado = estado;
  b.replaceChildren(icono(estado === "sonando" ? "detener" : "altavoz"), el("span", { textContent: estado === "cargando" ? "Preparando…" : estado === "sonando" ? "Detener" : "Escuchar" }));
  b.ariaLabel = estado === "sonando" ? "Detener la voz de Martita" : "Escuchar este mensaje con la voz de Martita";
  b.setAttribute("aria-pressed", String(estado === "sonando"));
  b.setAttribute("aria-busy", String(estado === "cargando"));
}
function pintarVoz(...ids) {
  for (const id of ids) if (id) document.querySelectorAll(`.chat-msg[data-id="${CSS.escape(id)}"] .escuchar`).forEach((b) => pintarBoton(b, id));
}

function reproductor() {
  if (!V.reproductor) {
    V.reproductor = new Audio();
    V.reproductor.addEventListener("ended", () => { if (V.sonando) parar(); }); // el silencio de desbloquear también termina
    V.reproductor.addEventListener("error", () => { if (V.sonando) { parar(); avisar("No pude tocar el audio"); } });
  }
  return V.reproductor;
}
let silencio = "";
function desbloquear(a) {
  // 0,05 s de silencio (WAV armado aquí mismo): basta para que el navegador deje sonar a este reproductor después.
  if (!silencio) {
    const n = 1100, b = new DataView(new ArrayBuffer(44 + n * 2));
    [..."RIFF"].forEach((c, i) => b.setUint8(i, c.charCodeAt(0))); b.setUint32(4, 36 + n * 2, true);
    [..."WAVEfmt "].forEach((c, i) => b.setUint8(8 + i, c.charCodeAt(0)));
    b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 22050, true);
    b.setUint32(28, 44100, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true);
    [..."data"].forEach((c, i) => b.setUint8(36 + i, c.charCodeAt(0))); b.setUint32(40, n * 2, true);
    silencio = URL.createObjectURL(new Blob([b], { type: "audio/wav" }));
  }
  a.src = silencio;
  a.play().catch(() => {});
}

function parar() {
  const antes = [V.sonando, V.cargando];
  V.sonando = V.cargando = null;
  if (V.reproductor) { V.reproductor.pause(); V.reproductor.removeAttribute("src"); }
  pintarVoz(...antes);
}

async function escuchar(f) {
  if (V.sonando === f.id || V.cargando === f.id) return parar(); // tocar de nuevo = detener
  parar();
  const a = reproductor();
  const listo = V.urls.get(f.id);
  if (!listo) desbloquear(a);
  V.cargando = f.id;
  pintarVoz(f.id);
  try {
    const url = listo ?? await audioDe(f.id);
    V.urls.set(f.id, url);
    if (V.cargando !== f.id) return; // lo detuviste (o tocaste otro) mientras se preparaba
    V.cargando = null;
    V.sonando = f.id;
    a.src = url;
    pintarVoz(f.id);
    await a.play();
  } catch (e) {
    if (V.cargando !== f.id && V.sonando !== f.id) return;
    parar();
    avisar(e.name === "NotAllowedError" ? "El navegador no dejó sonar el audio: tócalo de nuevo" : e.message);
  }
}

// El MP3 de un mensaje: si ya está, se descarga; si no, se pide a Martita y se espera a que lo deje listo.
async function audioDe(id) {
  const leer = () => db.from("martita_voz").select("estado, ruta, error").eq("mensaje_id", id).maybeSingle();
  let { data: p, error } = await leer();
  if (error) throw new Error(/martita_voz/.test(error.message) ? "Falta la voz de Martita en la base (SQL 0031)." : `No pude pedir el audio: ${error.message}`);
  if (p?.estado === "listo") {
    const url = await descargar(p.ruta).catch(() => null);
    if (url) return url;
  }
  // Nuevo, o falló antes, o el archivo ya no está: se pide (otra vez).
  const pedido = p
    ? db.from("martita_voz").update({ estado: "pendiente", error: null, ruta: null, respondido: null }).eq("mensaje_id", id)
    : db.from("martita_voz").upsert({ mensaje_id: id }, { onConflict: "owner_id,mensaje_id", ignoreDuplicates: true });
  ({ error } = await pedido);
  if (error) throw new Error(`No pude pedir el audio: ${error.message}`);
  // Martita suele tenerlo en 2-3 s (lo que tarda en enterarse por tiempo real + ~0,1 s por frase).
  const hasta = Date.now() + ESPERA_VOZ;
  while (Date.now() < hasta) {
    await new Promise((r) => setTimeout(r, 800));
    if (V.cargando !== id) throw new Error("detenido");
    ({ data: p } = await leer());
    if (p?.estado === "listo") return descargar(p.ruta);
    if (p?.estado === "error") throw new Error(p.error || "Martita no pudo leerlo en voz alta");
  }
  throw new Error(C.servidor && !enLinea() ? "El servidor no responde: Martita no puede hablar ahora" : "Martita tardó demasiado en preparar el audio");
}
async function descargar(ruta) {
  const { data, error } = await db.storage.from(CAJON_VOZ).download(ruta);
  if (error) throw new Error(`No pude bajar el audio: ${error.message}`);
  return URL.createObjectURL(data);
}
function olvidarVoz() {
  parar();
  for (const url of V.urls.values()) URL.revokeObjectURL(url);
  V.urls.clear();
}

// El texto de Martita: párrafos, listas y código, con negritas, cursivas y enlaces (texto.js). Todo con textContent.
function bloques(texto) {
  return leerTexto(texto).map((b) => {
    if (b.tipo === "codigo") return el("pre", {}, el("code", { textContent: b.texto }));
    if (b.tipo === "lista") return el(b.numerada ? "ol" : "ul", {}, ...b.items.map((p) => el("li", {}, ...piezas(p))));
    return el("p", {}, ...piezas(b.piezas));
  });
}
function piezas(lista) {
  return lista.map((p) => {
    if (p.tipo === "negrita") return el("strong", { textContent: p.texto });
    if (p.tipo === "cursiva") return el("em", { textContent: p.texto });
    if (p.tipo === "codigo") return el("code", { textContent: p.texto });
    if (p.tipo === "enlace") return el("a", { href: p.url, textContent: p.texto, target: "_blank", rel: "noopener noreferrer" });
    return document.createTextNode(p.texto);
  });
}

// Sin mensajes: un saludo y algunas ideas para empezar (las preguntas se envían; lo demás se deja escrito para completar).
const IDEAS = [
  { texto: "¿Qué tengo hoy?", enviar: true },
  { texto: "¿Qué tengo atrasado?", enviar: true },
  { texto: "Anota un gasto de ", nombre: "Anotar un gasto" },
];
function vacio() {
  return el("div", { className: "chat-hola" }, logoDe(asistente().logo, true),
    el("b", { textContent: "¿En qué te ayudo?" }),
    el("p", { textContent: "Conozco tu centro de datos: tareas, ramos, proyectos, gastos y hábitos. Lo que me cuentes lo guardo donde corresponde." }),
    el("div", { className: "ideas" }, ...IDEAS.map((i) => el("button", { type: "button", className: "pildora", textContent: i.nombre ?? i.texto, onclick: () => {
      if (i.enviar) return enviar(i.texto);
      const campo = $("chat-texto");
      campo.value = i.texto;
      campo.dispatchEvent(new Event("input"));
      campo.focus();
    } }))));
}

async function anteriores(e) {
  const lista = $("chat-mensajes"), alto = lista.scrollHeight;
  await ocupado(e.currentTarget, () => traer(ordenados()[0]?.creado));
  lista.scrollTop += lista.scrollHeight - alto; // que no salte: lo que estabas leyendo queda en su lugar
}

function nombreDelDia(d) {
  const hoy = new Date(), ayer = new Date(Date.now() - 864e5);
  if (d === hoy.toLocaleDateString("sv-SE")) return "Hoy";
  if (d === ayer.toLocaleDateString("sv-SE")) return "Ayer";
  const f = new Date(d + "T12:00:00");
  return f.toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long", ...(f.getFullYear() !== hoy.getFullYear() && { year: "numeric" }) });
}

const cerca = () => { const l = $("chat-mensajes"); return !l || l.scrollHeight - l.scrollTop - l.clientHeight < 80; };
function bajar(suave) {
  const l = $("chat-mensajes");
  if (!l) return;
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  l.scrollTo({ top: l.scrollHeight, behavior: suave && !quieto ? "smooth" : "auto" });
  $("chat-bajar").hidden = true;
}
