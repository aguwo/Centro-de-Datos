// Paso 328: el gestor de planes y sesiones, a pantalla completa. Es la pestaña «Plan» del cajón de Martita (lados.js): el
// plan sigue siendo el de plan.js y la conversación la de siempre; aquí van lo de los lados, la sesión abierta y el paso.
// Paso 334: una sola disposición (planes y sesiones, plan y chat), sin barra arriba: cada panel lleva lo suyo en su cabecera.
// Todo el texto de afuera va con textContent.
import { db, el, $, avisar, datos, sonda } from "./base.js";
import { pendientesAlDia, pantallaAhora, midiendoPendiente } from "./medir.js"; // paso 366
import { abrirLado, cerrarLado, ladoAbierto } from "./lados.js";
import { datosDelGestor, abrirPlanDelGestor, unirDesdeGestor, reintentarDesdeGestor, refrescarGestor, editar,
  comenzarDesdeGestor, enviarDesdeGestor, decidirPlanDelGestor, marcar as marcarPaso } from "./plan.js";
import { crearPlanAMano, proyectos } from "./plan-guardar.js";
import { datosDeTarjeta, propuestasSinContestar } from "./encargos.js";
import { pendientesDe, puedeRetomar, teTocaDe, esParaPartir, primeras } from "./pendientes-datos.js"; // paso 352
import { reportesPendientes, refrescarReportes } from "./reportes-pendientes.js";
import { revisionPendiente, refrescarRevision, responderRevision, abrirRevision, anotarHecha } from "./revision-semanal.js"; // paso 9
import { dejarPintar, trasPintar, versionDeToques } from "./toques.js";
import { serviciosDe, comandosDe, reiniciadoEn, pedidoEn } from "./cosas.js";
import { listaDePendientes } from "./pendientes.js";
import { confirmacion, conFijada } from "./confirmar-fila.js";
import { dibujarTarjeta } from "./tarjetas.js";
import { dibujo } from "./avance.js";
import { iconoClaude } from "./dibujos.js";
import { cuando, textoReintentar, alRenovarse } from "./encargos-datos.js";
import { tituloDeEncargo, resumenDeResultado, venceA, ultimoDeLaCharla } from "./tarjetas-datos.js";
import { ESTADO, aCinco, estadoVisibleDePlan, ORDEN_DE_PLANES } from "./estados.js";
import { tareasDe } from "./plan-tareas.js";
import { clave, partirPaso } from "./plan-datos.js";
import { conversaciones, ponerAlDia, olvidarConversaciones, vistaDeConversacion, refrescarConversaciones, irAlMensaje, buscarEnConversaciones, ultimoMovimiento } from "./conversacion.js";
import { cuadroDeEscribir, olvidarEscribir, anotarEnCuadro, irAlCuadro } from "./escribir.js";
import { olvidarArchivos } from "./adjuntos.js";
import { abrirHallado, archivosHallados } from "./archivos-carpeta.js";
import { claveDeConversacion, sumarConversaciones, sueltaDe, nombreDeModelo } from "./conversacion-datos.js";
import { claudeDe, senalDe, arranquesDe } from "./senal.js";
import { quererAvisos } from "./tiempo-real.js";
import { comoEsta, pedirAbiertos, versionDeAbiertos } from "./abiertos.js";
import { horaDeUnion, prsGuardados } from "./github.js";
import { botonDeAvisos, firmaDeAvisos } from "./avisos-celular.js"; // paso 7 del gestor
import { cupoParaVer, idsEnOrden, sesionesDe, lugaresDe, lugarDeSesion, prPorUnir, buscarEn, sumarEnSeccion, nombreDePlan, partesDeSesion } from "./gestor-datos.js";

const PANELES = [["lado", "Planes", "plan"], ["plan", "Plan", "tarea"], ["der", "Martita", "chat"]]; // en el celular, uno a la vez
const titular = (t) => { const n = nombreDePlan(t); return n.charAt(0).toUpperCase() + n.slice(1); };
const SEMANA = 7 * 24 * 3600e3;
const DESCARTADAS = "martita-gestor-descartadas", ANCHO = "martita-gestor-ancho", ANCHO_LADO = "martita-gestor-ancho-lado"; // en este navegador
const leerDescartadas = () => { try { return new Set(JSON.parse(localStorage.getItem(DESCARTADAS)) ?? []); } catch { return new Set(); } };
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento: dura hasta recargar */ } };
let descartadas = leerDescartadas();
// Paso 352: lo descartado se guarda además en tu cuenta, para que no reaparezca en el teléfono.
const EN_CUENTA = "gestor:descartadas";
const estaDescartado = (marca) => descartadas.has(marca) || !!datos.disposiciones?.get(EN_CUENTA)?.includes(marca);
function marcarDescartado(marca, si) {
  const todas = new Set([...(datos.disposiciones?.get(EN_CUENTA) ?? []), ...descartadas]);
  if (si) todas.add(marca); else todas.delete(marca);
  const van = [...todas].slice(-200);
  descartadas = new Set(van);
  guardar(DESCARTADAS, JSON.stringify(van));
  datos.disposiciones?.set(EN_CUENTA, van);
  db.from("disposiciones").upsert({ apartado: EN_CUENTA, columnas: van }, { onConflict: "owner_id,apartado" })
    .then(({ error }) => { if (error) avisar("Quedó quitado solo en este equipo."); });
  pintar();
}
const marcaDe = (s) => `${s.clave}|${s.ultimo.id}`; // si la sesión vuelve a hacer algo, reaparece

const G = {
  confirma: null,  // paso 6: la fila de «Te toca» con su tarjeta abierta
  ses: "martita",  // lo de la derecha: la conversación con Martita o una sesión
  ver: "plan",     // el panel a la vista en el celular
  sinChat: false,
  plan: null,      // el último plan que miraste
  tab: "chat",
  dos: null,       // paso 335: la sesión que se ve al lado, en el lugar del plan (solo en computador)
  antes: null,     // la última sesión que miraste antes de esta: la que se pone al lado
  pedida: null,    // una conversación abierta desde el buscador, aunque sea antigua
  ir: null,        // una sesión pedida desde fuera, mientras llegan los datos
  toca: true,      // paso 352: la lista «Te toca», abierta
  partir: true,    // y la de «Listo para partir»
  todas: {},       // «Ver más»: en cuál de las dos se ven todas
  terminados: null, // el grupo de lo terminado: null = cerrado salvo que estés mirando algo de adentro
  otra: {},        // bloques y bajar, de martita.js
  firmas: {},
};
const abierto = () => ladoAbierto() === "chat-plan";

const boton = (textContent, onclick, extra = {}) => el("button", { type: "button", textContent, onclick, ...extra });
function conEstado(texto, tono, trazo) {
  const x = el("span", { className: "gestor-estado" }, trazo ? dibujo(trazo) : "", texto);
  x.style.setProperty("--c", `var(--${tono})`);
  return x;
}
const estado = (k) => conEstado(ESTADO[k].nombre, ESTADO[k].tono, ESTADO[k].dibujo);

export function iniciarGestor(otra) {
  G.otra = otra;
  const medio = document.querySelector("#martita .chat-medio"), cuerpo = medio.querySelector(".chat-cuerpo");
  const caja = (id, nombre) => el("section", { id, className: id, ariaLabel: nombre, hidden: true });
  medio.insertBefore(caja("gestor-lado", "Planes y sesiones"), $("chat-plan"));
  medio.insertBefore(caja("gestor-sesion", "Sesión"), cuerpo);
  medio.insertBefore(caja("gestor-dos", "La otra sesión"), cuerpo);
  // La cabecera de la conversación: mientras el gestor está abierto recibe el estado y el modo que van en la del cajón.
  cuerpo.prepend(el("header", { id: "gestor-martita", className: "gestor-punta", hidden: true }, el("div", {}, el("h3"), el("p")), botonDeEsconder()));
  iniciarTira(medio);
  $("martita").append(el("nav", { id: "gestor-abajo", className: "gestor-abajo", ariaLabel: "Paneles", hidden: true }));
  document.addEventListener("plan-pintado", pintar);
  document.addEventListener("reportes-postit", pintar);
  // En el celular se ve un panel a la vez: cambiarlo también es cambiar de pantalla.
  pantallaAhora.dice = () => (abierto() ? `${matchMedia("(max-width: 700px)").matches ? G.ver : ""}|${G.ses}|${G.dos}|${G.plan}` : "fuera");
  document.addEventListener("lado", () => { G.firmas = {}; if (!abierto()) G.ver = "plan"; else { G.abre ||= performance.now(); pedirAbiertos({ ya: true }); refrescarReportes(); refrescarRevision(); } pintar(); }); // al volver a abrirlo, parte en el plan
  document.addEventListener("al-chat", () => { verMartita(); pintar(); });
  setInterval(() => {
    if (!abierto() || document.hidden) return;
    pedirAbiertos(); // pregunta solo si ya pasaron 5 minutos
    refrescarReportes(); refrescarRevision();
    ponerAlDia(pintar);
    refrescarConversaciones([G.ses, G.dos].filter(Boolean));
    llenarMovimiento();
  }, 8000);
  document.addEventListener("ver-sesion", ({ detail }) => { verSesion(detail, false); });
  addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && abierto() && $("martita").classList.contains("abierto") && !document.querySelector("dialog[open]")) { e.preventDefault(); buscador(); }
  });
}

function verMartita() { G.ses = "martita"; G.ver = "der"; G.sinChat = false; }

// Lo que se necesita para dibujar, de una vez.
function junta() {
  const d = datosDelGestor(), sesiones = sumarConversaciones(sesionesDe(d.encargos), conversaciones()), lugares = lugaresDe(d.planes, d.encargos);
  if (G.pedida && !sesiones.some((s) => s.clave === G.pedida.clave)) sesiones.push(G.pedida);
  return { ...d, sesiones, lugares, titulo: (s) => (s.suelta ? s.titulo || "Conversación sin título" : tituloDeEncargo(s.ultimo)) };
}
// Tocar un encargo o una sesión abre su plan en el paso; si está suelto, se ve sola y se puede asignar.
function verSesion(nombre, abrirPlanTambien = true) {
  if (G.ses !== "martita" && G.ses !== nombre) G.antes = G.ses;
  if (G.dos === nombre) G.dos = null;
  G.ses = nombre;
  G.tab = "chat";
  G.ver = "der";
  G.sinChat = false;
  const j = junta(), s = j.sesiones.find((x) => x.clave === nombre), l = s && lugarDeSesion(s, j.lugares);
  if (l && abrirPlanTambien) { G.plan = l.plan; abrirPlanDelGestor(l.plan, l.paso); }
  pintar();
}
export function verEnGestor(nombre) {
  G.ir = nombre;
  abrirLado("chat-plan");
  pintar();
}

function abrirPlan(id, paso = null) {
  if (!junta().planes.some((p) => p.id === id)) return;
  G.dos = null;
  G.plan = id;
  G.ver = "plan";
  abrirPlanDelGestor(id, paso);
  pintar();
}
// Paso 362: abre el plan y entra al modo plan para decidir.
function decidirPlan(id) { abrirPlan(id); decidirPlanDelGestor(id); }
// ---------- Dibujar ----------
function poner(id, firma, hijos) {
  const caja = $(id), f = JSON.stringify(firma);
  if (G.firmas[id] === f && caja.firstChild) return;
  G.firmas[id] = f;
  G.redibujo = true;
  const rueda = () => caja.querySelector(".gestor-rueda");
  const arriba = rueda()?.scrollTop ?? 0, foco = caja.contains(document.activeElement) ? document.activeElement.dataset.k ?? document.activeElement.id : null;
  caja.replaceChildren(...hijos());
  if (arriba && rueda()) rueda().scrollTop = arriba; // recién dibujada ya parte arriba: ponerlo obliga a acomodar todo
  if (foco) caja.querySelector(`[data-k="${CSS.escape(foco)}"], #${CSS.escape(foco)}`)?.focus({ preventScroll: true });
}
const marcar = (b, k) => { b.dataset.k = k; return b; };
// Una fila de los lados: el texto es el botón y cubre la fila entera.
// Al tocarla se marca al tiro y lo que abre se dibuja después (rehacer el gestor demora y dejaba la marca esperando).
function fila(k, actual, abre, texto, ...debajo) {
  const clase = k.slice(0, 2);
  const onclick = () => {
    // Un plan y una sesión pueden estar marcados a la vez: cada clase lleva su marca y su turno. Las hechas (h:) no se marcan.
    if (clase !== "h:") {
      for (const x of $("gestor-lado").querySelectorAll(`.gestor-fila[aria-current][data-k^="${clase}"]`)) x.removeAttribute("aria-current");
      b.setAttribute("aria-current", "true");
    }
    trasPintar(`fila-${clase}`, () => { if (abierto()) abre(); }); // si en ese momento cerraste el gestor, ya no se abre nada
  };
  const b = marcar(el("button", { type: "button", className: "gestor-fila", title: texto, onclick }, el("b", { textContent: texto }), ...debajo), k);
  if (actual) b.setAttribute("aria-current", "true");
  return el("li", {}, b);
}
const linea = (...x) => el("span", { className: "gestor-linea" }, ...x);
const nota = (textContent) => el("small", { textContent });
const buscarAqui = () => marcar(el("button", { type: "button", className: "gestor-busca", onclick: buscador }, dibujo("busca"), "Buscar", el("kbd", { textContent: "Ctrl K" })), "buscar");
const grupo = (titulo, filas) => (filas.length ? [el("h4", { textContent: `${titulo} · ${filas.length}` }), el("ul", {}, ...filas)] : []);
const punta = (titulo, ...x) => el("header", { className: "gestor-punta" }, el("h3", { textContent: titulo }), ...x);
// Paso 330: un plan se parte conversándolo o escribiendo sus pasos a mano (sin sesiones).
function conversar(titulo) {
  verMartita();
  const campo = $("chat-texto");
  if (!campo.value.trim()) campo.value = `Modo plan: ${titulo}`;
  campo.dispatchEvent(new Event("input"));
  pintar();
  campo.focus();
}
function dialogoDePlan() {
  const titulo = el("input", { type: "text", id: "np-titulo", maxLength: 120, autocomplete: "off", placeholder: "Ej.: preparar el semestre" });
  const caja = el("select", { id: "np-caja" }, ...proyectos().map((p) => el("option", { value: p.id, textContent: p.titulo })), el("option", { value: "", textContent: "Bandeja" }));
  const como = el("select", { id: "np-como" }, el("option", { value: "martita", textContent: "Conversándolo con Martita" }), el("option", { value: "mano", textContent: "Escribo los pasos yo" }));
  const campo = (texto, x) => el("label", {}, el("span", { textContent: texto }), x);
  const donde = campo("Dónde se guarda", caja);
  donde.hidden = true;
  como.onchange = () => { donde.hidden = como.value !== "mano"; };
  let d = null;
  const si = boton("Crear plan", async () => {
    const t = titulo.value.replace(/\s+/g, " ").trim();
    if (como.value === "martita") { d.close(); return conversar(t); }
    if (!t) return titulo.focus();
    si.disabled = true;
    let id;
    try { id = await crearPlanAMano(t, caja.value); }
    catch (e) { si.disabled = false; return avisar(`No pude crearlo: ${e.message}`); }
    d.close();
    G.plan = id;
    G.ver = "plan";
    await refrescarGestor();
    abrirPlanDelGestor(id);
    pintar();
    editar(id);
  }, { className: "principal" });
  d = ventana("Nuevo plan", campo("Qué quieres lograr", titulo), campo("Cómo partes", como), donde, si);
  titulo.focus();
}
const icono = (className, nombre, trazo, onclick) => el("button", { type: "button", className: `gestor-icono ${className}`, ariaLabel: nombre, title: nombre, onclick }, dibujo(trazo));
const nuevoPlan = () => { const b = icono("gestor-nuevo", "Nuevo plan", "mas", dialogoDePlan); b.id = "gestor-nuevo"; return b; };
function botonDeEsconder() { return marcar(icono("gestor-esconder", "Esconder el panel", "panel", () => { G.sinChat = true; pintar(); $("chat-plan").querySelector(".gestor-ver-chat")?.focus(); }), "esconder"); }
const lugarDicho = (j, s) => {
  const l = lugarDeSesion(s, j.lugares), p = l && j.planes.find((x) => x.id === l.plan);
  return p ? `${titular(p.titulo)}${l.paso ? `, paso ${l.paso}` : ""}` : "Sin plan";
};
// El estado de una sesión, con los nombres de siempre. Las que abriste tú (sin encargo) no tienen.
const claveDeEstado = (j, s) => {
  if (s.suelta) return null;
  const pr = prPorUnir(s, j.lugares, j.unidos);
  return !pr ? s.estado : comoEsta(pr, Date.parse(s.hasta)) === "abierto" ? "unir" : "sincomprobar";
};
const estadoDe = (j, s) => { const k = claveDeEstado(j, s); return k ? estado(k) : ""; };
// En las listas, uno de los cinco (aCinco); el nombre fino queda para la sesión abierta.
const aLaVista = (j, s) => { const k = claveDeEstado(j, s); return k ? estado(aCinco(k, s.ultimo.duda?.nombre === "Partiendo")) : ""; };
const fallada = (s) => s.estado === "fallo" || s.estado === "perdido";
const porQue = (e) => e.motivo || resumenDeResultado(e.resultado).resumen || "No quedó anotado por qué.";
function filaSesion(j, s) {
  const e = s.ultimo, { area, tema } = partesDeSesion(s.clave, j.titulo(s)), paso = lugarDeSesion(s, j.lugares)?.paso;
  const li = fila(`s:${s.clave}`, G.ses === s.clave, () => verSesion(s.clave), tema,
    linea(aLaVista(j, s), el("small", { textContent: [area || (paso ? `Paso ${paso}` : ""), cuando(s.hasta)].filter(Boolean).join(" · ") })));
  if (!fallada(s)) return li;
  const reintentar = reintentarDesdeGestor();
  let si = "";
  if (reintentar && ["si", "pidiendo"].includes(e.reintento)) {
    const pidiendo = e.reintento === "pidiendo";
    si = marcar(boton(pidiendo ? "Reintentando…" : textoReintentar(e.renueva, undefined, e.programado), () => { si.disabled = true; reintentar(e.reintentarId ?? e.id, e); }, { className: "pildora principal", disabled: pidiendo }), `re:${s.clave}`);
    if (!pidiendo) alRenovarse(si, e.renueva, e.programado);
  }
  li.className = "gestor-mal";
  li.append(el("p", { textContent: porQue(e), title: porQue(e) }), e.reintento === "no" ? el("p", { textContent: `${e.porQueNo}: pídeselo de nuevo a Martita.` }) : "",
    el("div", { className: "gestor-mal-botones" }, si, marcar(boton("Descartar", () => descartar(s), { className: "pildora" }), `fuera:${s.clave}`)));
  return li;
}
// Solo la saca de la lista: no borra nada, el buscador la sigue encontrando.
function descartar(s) {
  const marca = marcaDe(s);
  marcarDescartado(marca, true);
  avisar("Sesión quitada de la lista.", { texto: "Deshacer", hacer: () => marcarDescartado(marca, false) });
}
// ---------- Paso 352: «Te toca» ----------
const pendientes = (j, resueltos = []) => pendientesDe({ resueltos, planes: j.planes, va: j.va, sesiones: j.sesiones.filter((s) => !estaDescartado(marcaDe(s))), lugares: j.lugares,
  encargos: j.encargos, reportes: reportesPendientes(), revision: revisionPendiente(), vencidas: propuestasSinContestar(), programados: j.programados, unidos: j.unidos, hechas: { has: estaDescartado }, titulo: j.titulo });
export const cuantosPendientes = () => pendientes(junta()).filter((x) => !esParaPartir(x)).length;
export function verPendientes() {
  abrirLado("chat-plan");
  G.toca = true;
  G.ver = "lado";
  pintar();
  $("gestor-lado")?.querySelector(".gestor-toca, .gestor-partir")?.focus();
}
const COMPROBANDO = "Comprobando…";
// Paso 6: la fila que está confirmando (una a la vez: con una propuesta esperando, los demás botones se apagan).
// G.confirma: la fila y desde cuándo (confirmar-fila.js). No cambia lo que se aprueba: la tarjeta es la del chat.
function fijar(j, x, propuesta = false) {
  const partir = esParaPartir(x), pos = pendientes(j).filter((r) => esParaPartir(r) === partir).findIndex((r) => r.k === x.k);
  G.confirma = { x, partir, pos: Math.max(0, pos), ...(propuesta ? { propuesta: true } : { desde: Date.now() }) };
  G.llevar = true;
}
function soltar() { G.confirma = null; clearTimeout(G.vence); pintar(); }
// Qué se ve en la fila fijada ahora. Lo que ya quedó hecho la suelta y lo dice.
function revisarConfirma(j) {
  clearTimeout(G.vence);
  if (!G.confirma) return null;
  const v = confirmacion({ c: G.confirma, filas: j.filas, encargos: j.encargos });
  if (v.fase === "nada" || v.fase === "hecho") {
    // Recién mandado puede no haber señal todavía: basta decir que salió.
    if (v.fase === "hecho") avisar(v.t ? `${v.t.titulo}: ${["curso", "duda"].includes(v.t.estado) ? "mandado" : v.t.nombre}` : v.texto);
    G.confirma = null;
    return null;
  }
  const hasta = v.t?.estado === "espera" ? venceA(ultimoDeLaCharla(j.filas)) : null;
  if (hasta) G.vence = setTimeout(pintar, Math.max(0, hasta - Date.now()) + 100);
  return v;
}
// Lo que va en la fila en vez de sus botones: la tarjeta, o lo que contestó Martita. null: la fila sigue como está.
function bajoLaFila(x, v) {
  if (!v || x.k !== G.confirma?.x.k || v.fase === "espera") return null;
  const enviar = enviarDesdeGestor();
  const pie = el("div", { className: "pendiente-botones" }, marcar(boton("Ver en el chat", () => { G.confirma = null; alChatDeMartita(); }, { className: "pildora" }), `chat:${x.k}`),
    marcar(boton("Cerrar", soltar, { className: "pildora" }), `cerrar:${x.k}`));
  if (v.fase === "texto") return el("div", { className: "pendiente-confirma" }, el("p", { role: "status", textContent: v.texto }), pie);
  const t = dibujarTarjeta(v.t, { clave: `toca:${x.k}`, bloques: G.otra.bloques, enviar: enviar && ((texto, propuesta) => enviar(texto, propuesta).catch(() => {})) });
  t.querySelector(":scope > .tarjeta-linea")?.remove(); // aquí va entera
  for (const b of t.querySelectorAll("button, summary")) b.dataset.k = `tarjeta:${x.k}:${b.textContent}`;
  return el("div", { className: "pendiente-confirma" }, t, pie);
}
function alChatDeMartita() { G.dos = null; verMartita(); pintar(); G.otra.bajar(); }
function botonesDeToca(j, x) {
  const enviar = enviarDesdeGestor(), unir = unirDesdeGestor(), reintentar = reintentarDesdeGestor(), comenzar = comenzarDesdeGestor();
  const e = x.encargo, t = x.toca;
  // Cambia al instante y sale el mensaje (toques.js). Te quedas aquí: la respuesta se abre en esta fila.
  const manda = (texto, hacer, { dice = "Pidiendo…", ...extra } = {}) => ({ texto, k: "hacer", principal: true, partir: esParaPartir(x), apagado: j.ocupado || !hacer, ...extra,
    toque: { dice, chat: true, trabajo: async () => {
      fijar(junta(), x);
      // El mensaje de este toque, y no otro que salga mientras tanto: sale dentro de hacer(), salvo «Unir», que antes mira
      // GitHub y se reconoce por su PR.
      const c = G.confirma, pr = x.tipo === "unir" ? x.pr ?? x.toca?.pr : null;
      const sale = ({ detail: f }) => { if (!c.mio && (!pr || f.datos?.unir_pedir === pr)) c.mio = f.id; };
      document.addEventListener("mensaje-sale", sale);
      const va = hacer();
      if (!pr) document.removeEventListener("mensaje-sale", sale);
      va?.catch?.(() => {});
      await dejarPintar();
      try {
        const ok = await va;
        document.removeEventListener("mensaje-sale", sale);
        if (ok === false || ok === null) soltar(); // no salió ningún mensaje
        return ok;
      } catch (e) { document.removeEventListener("mensaje-sale", sale); soltar(); throw e; }
    } } });
  const quitar = (texto = "Descartar") => ({ texto, k: "fuera", hacer: () => {
    marcarDescartado(x.k, true);
    avisar("Quitado de la lista.", { texto: "Deshacer", hacer: () => marcarDescartado(x.k, false) });
  } });
  const tarjeta = { texto: "Ver qué va a pasar", k: "ver", principal: true, hacer: () => {
    // Si su mensaje no está a mano (la conversación solo trae los últimos), se ve en el chat como antes.
    const ahora = junta(); // la de al dibujar la fila puede no traer todavía el mensaje de la propuesta
    if (confirmacion({ c: { x, propuesta: true }, filas: ahora.filas, encargos: ahora.encargos }).fase !== "tarjeta") return alChatDeMartita();
    fijar(ahora, x, true);
    pintar();
  } };
  const marcar = { texto: "Ya está listo", k: "hecho", principal: true, toque: { dice: "Guardando…", trabajo: () => marcarPaso(x.plan, x.paso, j.planes.find((p) => p.id === x.plan).pasos[x.paso - 1], x.cosa, t.resta) } };
  if (x.cosa) return [{ ...marcar, texto: x.boton }];
  const comienza = (dice, paso) => manda(dice, comenzar && (() => comenzar(j.planes.find((p) => p.id === x.plan), paso, false, true)));
  const pedir = (tipo) => manda(t.boton, enviar && (() => enviar(`Para el paso ${x.paso} del plan «${x.nombre}», ${t.pedido}.`)), tipo);
  const retry = (id, { renueva, programado, pidiendo }) => manda(pidiendo ? "Reintentando…" : textoReintentar(renueva, undefined, programado), reintentar && (() => reintentar(id, { renueva, programado })), { apagado: j.ocupado || pidiendo || !reintentar });
  // Un reinicio se le pide a Martita: su código decide si pide tu «sí» (comandos.mjs). El servicio sale de la tabla.
  const reinicios = serviciosDe(x.comandos);
  const pide = reinicios.map((s, i) => manda(`Reiniciar ${s}`, enviar && (() => enviar(`Corre en el servidor: systemctl restart ${s}.service`)), { k: `pedirlo-${s}`, principal: !i }));
  switch (x.tipo) {
    // Paso 9: «Hacerla» no aprueba nada: Martita arma el encargo y espera tu «sí», en esta misma fila.
    case "mejora": {
      const ver = { texto: "Ver todo", k: "todo", hacer: abrirRevision };
      const no = (texto) => ({ texto, k: "ahora-no", hacer: () => responderRevision("no") });
      return x.mejora ? [manda("Hacerla", enviar && (() => enviar(`Haz la mejora de la semana: «${x.que}»`, null, { mejora: x.mejora }))), no("Ahora no"), ver] : [no("Entendido"), ver];
    }
    case "si": return [tarjeta];
    // No aprueba nada: Martita arma el encargo con el reporte y espera tu «sí», en esta misma fila.
    case "reporte": return [manda("Arreglar", enviar && (() => enviar(`Arregla este reporte de la web: «${x.que}»`, null, { arreglar: x.reporte }))), quitar()];
    case "unir": return x.sinComprobar || t?.sinComprobar ? [{ texto: "Sin comprobar", k: "hacer", apagado: true, hacer: () => {} }] : [manda("Unir", unir && (() => unir(x.pr ?? t.pr, true)), { dice: COMPROBANDO })];
    case "comenzar": return [comienza(x.que.startsWith("Seguir") ? "Seguir" : "Comenzar", x.paso)];
    case "pedir": return [t.marcar ? marcar : t.comenzar ? comienza(t.boton, x.paso) : pedir()];
    // Paso 362: «Ya está listo» solo si lo que queda es tuyo (t.marcar).
    case "mano": return t ? [...pide, ...(t.marcar ? [{ ...marcar, principal: !pide.length }] : [])] : [...pide, { ...quitar("Ya está listo"), principal: !pide.length }];
    case "decidir": return [{ texto: "Decidir", k: "decidir", principal: true, apagado: j.ocupado, hacer: () => decidirPlan(x.plan) }];
    case "vencida": return [manda("Proponer de nuevo", enviar && (() => enviar(`Propón de nuevo el encargo «${x.que}»: venció sin mi «sí».`, null, { reproponer: x.propuesta.id }))), quitar()];
    case "retomar": return [...(x.puede ? [manda(j.pidiendo.has(e.id) ? "Comprobando…" : "Comprobar y retomar", enviar && (() => retomar(enviar, e.id)), { apagado: j.ocupado || j.pidiendo.has(e.id) || !enviar })] : []), quitar()];
    default: { // reintentar: en un paso de un plan viene en t; en una sesión suelta, en el encargo
      if (t) return [retry(t.id, t)];
      if (["si", "pidiendo"].includes(e.reintento)) return [retry(e.reintentarId ?? e.id, { ...e, pidiendo: e.reintento === "pidiendo" }), quitar()];
      // Ya no se puede reenviar lo mismo: se le escribe a la sesión, que conserva lo hablado. No parte hasta que tú lo mandes.
      return [{ texto: "Escribirle", k: "escribir", principal: true, hacer: async () => {
        verSesion(x.sesion, false);
        if (await anotarEnCuadro(x.sesion, "Sigue donde quedaste.")) irAlCuadro(x.sesion);
        else avisar("A esa sesión ya no se le puede escribir: pídeselo de nuevo a Martita.");
      } }, quitar()];
    }
  }
}
// «Reintentar» diciendo que es para retomar: Martita deja que el servidor decida si sigue viva.
const retomar = (enviar, id) => enviar("Reintentar", null, { reintentar: id, retomar: true });
function abrirPendiente(x) {
  if (x.tipo === "mejora") return abrirRevision();
  if (x.reporte) { cerrarLado(); return document.dispatchEvent(new Event("ver-reportes")); }
  if (x.sesion) return verSesion(x.sesion);
  if (x.plan) return abrirPlan(x.plan, x.paso);
  alChatDeMartita();
}

function filaPlan(j, p, v) {
  const k = estadoVisibleDePlan(v), sigue = k === "sigue" && v.comenzar;
  return fila(`p:${p.id}`, p.id === j.actual, () => abrirPlan(p.id), titular(p.titulo),
    linea(k ? estado(aCinco(k)) : conEstado("Revisando…", "suave"), el("small", { textContent: v?.total ? `${v.hechos} de ${v.total}` : "Sin pasos" })),
    sigue ? nota(`${sigue.seguir ? "Sigue a medias" : "Sigue"}: ${partirPaso(sigue.texto).titulo}`) : "",
    v?.total ? el("span", { className: "plan-tramos", ariaHidden: "true" }, ...v.pasos.map((x) => el("i", { className: `tramo-${x}` }))) : "");
}
function panelLado(j, v) {
  anotarHecha(j.encargos);
  const planes = j.planes.map((p, i) => ({ p, v: j.va[i], k: estadoVisibleDePlan(j.va[i]) }))
    .sort((a, b) => (a.k && b.k ? ORDEN_DE_PLANES.indexOf(a.k) - ORDEN_DE_PLANES.indexOf(b.k) : 0));
  const sesiones = j.sesiones.filter((s) => !estaDescartado(marcaDe(s)));
  const hecha = (s) => !s.suelta && claveDeEstado(j, s) === "listo";
  const vivos = planes.filter((x) => x.k !== "listo"), vivas = sesiones.filter((s) => !hecha(s));
  const finPlanes = planes.filter((x) => x.k === "listo"), finSesiones = sesiones.filter(hecha);
  // Lo que estás mirando no se esconde dentro del grupo cerrado.
  const mirando = finSesiones.some((s) => s.clave === G.ses) || finPlanes.some((x) => x.p.id === j.actual);
  const abierto = G.terminados ?? mirando;
  const resueltos = [], lista = pendientes(j, resueltos);
  const { tocan, parten } = conFijada(lista.filter((x) => !esParaPartir(x)), lista.filter(esParaPartir), G.confirma, v);
  const abierta = !!v && v.fase !== "espera";
  const hechos = loYaHecho(j, resueltos);
  const terminados = finPlanes.length + finSesiones.length + hechos.length;
  // Arriba lo que espera tu respuesta; abajo, con otro color, lo que puedes partir cuando quieras.
  const lasDe = (k, clase, trazo, van, texto) => {
    if (!van.length) return [];
    const b = marcar(el("button", { type: "button", className: `gestor-toca ${clase}`, ariaExpanded: String(G[k]), onclick: () => { G[k] = !G[k]; pintar(); } },
      dibujo(trazo), el("span", { textContent: texto }), dibujo("baja")), k);
    // La nota de «contéstale en el chat» sobra donde la tarjeta está a la vista.
    const aqui = abierta && van.some((x) => x.k === G.confirma?.x.k);
    const vistas = primeras(van, G.todas[k], G.confirma?.x.k), resto = van.length - vistas.length;
    const mas = G[k] && (resto || (G.todas[k] && primeras(van, false, G.confirma?.x.k).length < van.length)) ? marcar(el("button", { type: "button", className: "gestor-grupo", ariaExpanded: String(!resto),
      onclick: () => {
        G.todas[k] = !!resto;
        pintar();
        $("gestor-lado").querySelector(`[data-k="mas:${k}"]`)?.scrollIntoView({ block: "nearest" }); // al plegar no te deja más abajo
      } }, resto ? `Ver ${resto} más` : "Ver menos", dibujo("baja")), `mas:${k}`) : "";
    return [b, G[k] ? listaDePendientes(vistas, { abrir: abrirPendiente, botones: (x) => botonesDeToca(j, x), abajo: (x) => bajoLaFila(x, v),
      ocupado: j.ocupado && !aqui, porQue: abierta && v.t?.estado === "espera" ? "Primero contesta la tarjeta abierta." : j.porQue }) : "", mas];
  };
  const vacio = !planes.length && !sesiones.length ? el("p", { className: "gestor-vacio", textContent: j.leyendo ? "Abriendo…" : j.falla ? "No pude leer tus planes." : "Todavía no hay planes." }) : "";
  return [punta("Planes y sesiones", marcar(icono("gestor-salir", "Volver a la conversación", "atras", cerrarLado), "salir"), nuevoPlan()), buscarAqui(), el("div", { className: "gestor-rueda" },
    ...lasDe("toca", "", "toca", tocan, tocan.length === 1 ? "1 te espera" : `${tocan.length} te esperan`),
    ...lasDe("partir", "gestor-partir", "sigue", parten, `Listo para partir · ${parten.length}`), vacio,
    ...grupo("Planes", vivos.map((x) => filaPlan(j, x.p, x.v))),
    ...grupo("Sesiones", vivas.map((s) => filaSesion(j, s))),
    ...(terminados ? [marcar(el("button", { type: "button", className: "gestor-grupo", ariaExpanded: String(abierto), onclick: () => { G.terminados = !abierto; pintar(); } },
      `Terminados · ${terminados}`, dibujo("baja")), "terminados"),
      abierto ? el("ul", {}, ...finPlanes.map((x) => filaPlan(j, x.p, x.v)), ...finSesiones.map((s) => filaSesion(j, s)), ...hechos.map(filaHecha)) : ""] : [])), pie()];
}
// Lo que ya se hizo solo (un PR que se unió, un servicio reiniciado) queda en «Terminados», con su hora: si desapareciera sin
// rastro no se sabría si se hizo o si falló. Una semana.
function loYaHecho(j, resueltos) {
  const prs = prsGuardados(), faltan = [], van = [...resueltos];
  const dicho = new Set(van.map((x) => x.que.toLowerCase()));
  for (const s of j.sesiones) {
    if (s.suelta || Date.now() - Date.parse(s.hasta) >= SEMANA) continue;
    // En un plan, el cerebro saca de la línea lo ya hecho: el rastro sale del encargo, que no cambia.
    if (lugarDeSesion(s, j.lugares)) {
      for (const cosa of teTocaDe(s.ultimo.resultado)) {
        const servicios = serviciosDe(comandosDe([cosa]));
        const cuando = reiniciadoEn(servicios, pedidoEn(servicios, Date.parse(s.hasta), (s.ultimo.prs ?? []).map((n) => prs.get(n))), arranquesDe());
        const ya = servicios.some((x) => [...dicho].some((d) => d.startsWith(`reiniciar ${x}`)));
        if (cuando && !ya) { van.push({ sesion: s.clave, que: cosa, cuando }); dicho.add(cosa.toLowerCase()); }
      }
    }
    for (const n of s.ultimo.prs ?? []) {
      const p = prs.get(n);
      if (p?.estado === "unido" && p.unidoEn) { if (!dicho.has(`pr #${n} unido`)) van.push({ sesion: s.clave, que: `PR #${n} unido`, cuando: p.unidoEn }); }
      else if (p?.estado !== "cerrado" && comoEsta(n, Date.parse(s.hasta)) === "no") faltan.push(n);
    }
  }
  // Una tanda por minuto: redibujar al llegar cada una pedía la siguiente, y con muchos PR el gestor se pegaba varios segundos.
  if (faltan.length && Date.now() - (G.preguntoUnion ?? 0) > 60e3 && (G.preguntoUnion = Date.now())) horaDeUnion(faltan).then((hubo) => { if (hubo) { G.firmas = {}; pintar(); } });
  return van.filter((x) => Date.now() - x.cuando < SEMANA).sort((a, b) => b.cuando - a.cuando).slice(0, 8);
}
const filaHecha = (x, i) => fila(`h:${i}`, false, () => (x.sesion ? verSesion(x.sesion) : abrirPlan(x.plan, x.paso)), x.que.charAt(0).toUpperCase() + x.que.slice(1),
  linea(conEstado("Hecho", "suave"), nota([x.paso ? `Paso ${x.paso}` : "", cuando(x.cuando)].filter(Boolean).join(" · "))));
// Paso 7: cuántas trabajan ahora (con prueba), el cupo de Claude y el botón de avisos, al pie de la lista.
function trabajando() { const s = senalDe(); return s?.fresca ? Math.max(s.ids.size, s.sesiones.size) : 0; }
const barra = (pct, texto) => {
  const i = el("i");
  i.style.width = `${pct}%`;
  const b = el("div", { className: "gestor-barra", role: "meter", ariaLabel: texto, ariaValueNow: String(pct), ariaValueMin: "0", ariaValueMax: "100" }, i);
  if (pct >= 80) b.classList.add("alta");
  return b;
};
const medida = (nombre, pct) => el("div", { className: "gestor-medida" }, el("span", { textContent: nombre }), el("b", { textContent: `${pct} %` }));
function pie() {
  const c = cupoParaVer(claudeDe().cupo, trabajando()), avisos = botonDeAvisos(claudeDe().avisos, pintar);
  if (!c && !avisos) return "";
  return el("div", { className: "gestor-pie" },
    ...(c ? [medida(c.nombre, c.usado), barra(c.usado, c.nombre), el("small", { textContent: c.dice }), c.semana ? el("small", { textContent: c.semana }) : ""] : []), avisos);
}
function llenado(clave) {
  const pct = claudeDe().contexto?.[clave];
  if (typeof pct !== "number") return "";
  return el("div", { className: "gestor-llenado" }, medida("Qué tan llena está la conversación", pct), barra(pct, "Qué tan llena está la conversación"));
}
function panelSesion(j, nombre = G.ses, segunda = false) {
  const s = j.sesiones.find((x) => x.clave === nombre);
  const volver = () => boton("Ver una sola", () => { G.dos = null; pintar(); $("gestor-sesion").querySelector('[data-k="dos"]')?.focus(); }, { className: "gestor-una" });
  if (!s) {
    return [punta("Sesión", segunda ? marcar(volver(), "una") : botonDeEsconder()), el("div", { className: "gestor-rueda" }, el("p", { className: "gestor-vacio", textContent: "Esa sesión ya no está en la lista." }),
      boton("Hablar con Martita", () => { G.dos = null; verMartita(); pintar(); }, { className: "pildora" }))];
  }
  const l = lugarDeSesion(s, j.lugares), p = l && j.planes.find((x) => x.id === l.plan), unir = unirDesdeGestor(), reintentar = reintentarDesdeGestor();
  const donde = p ? marcar(boton(l.paso ? `Paso ${l.paso} de ${titular(p.titulo)}` : titular(p.titulo), () => abrirPlan(p.id, l.paso), { className: "gestor-enlace" }), "donde")
    : el("span", { textContent: "Sin plan" });
  const subs = s.encargos.flatMap((e) => e.subs ?? []);
  const vista = (k, t) => { const b = marcar(boton(t, () => { G.tab = k; G.firmas = {}; pintar(); }), `vista:${k}`); b.setAttribute("aria-pressed", String(G.tab === k)); return b; };
  if (!segunda && !subs.length) G.tab = "chat";
  const modelo = nombreDeModelo(s.ultimo.modelo), charla = vistaDeConversacion(s.clave, G.otra.bloques);
  const tarjeta = (e) => dibujarTarjeta(datosDeTarjeta(e, j.unidos), { clave: `gestor:${e.id}`, bloques: G.otra.bloques, reintentar,
    unir: unir && ((n) => { unir(n); G.dos = null; verMartita(); pintar(); }), hora: el("time", { dateTime: e.hasta ?? e.desde, textContent: cuando(e.hasta ?? e.desde) }) });
  const otra = segunda ? null : G.antes && G.antes !== s.clave && j.sesiones.some((x) => x.clave === G.antes) ? G.antes : j.sesiones.find((x) => x.clave !== s.clave)?.clave;
  const alLado = otra && !G.dos ? marcar(icono("gestor-al-lado", "Poner otra al lado", "dos", () => { G.dos = otra; pintar(); $("gestor-dos").querySelector('[data-k="una"]')?.focus(); }), "dos") : "";
  const martita = () => { G.dos = null; verMartita(); pintar(); };
  const claude = s.ultimo.enlace ? el("a", { className: "gestor-icono avance-claude", href: s.ultimo.enlace, target: "_blank", rel: "noopener noreferrer", ariaLabel: "Abrir en Claude", title: "Abrir en Claude" }, iconoClaude()) : "";
  const { area, tema } = partesDeSesion(s.clave, j.titulo(s));
  return [el("header", { className: "gestor-punta gestor-de-sesion" },
    segunda ? "" : marcar(icono("gestor-volver", "Volver a Martita", "atras", () => { martita(); $("gestor-martita").querySelector(".gestor-esconder")?.focus(); }), "volver"),
    el("div", {}, el("h3", { textContent: tema, title: tema }),
      el("p", {}, donde, [area, modelo].filter(Boolean).map((x) => ` · ${x}`).join(""), s.suelta ? "" : " · ", s.suelta ? "" : estadoDe(j, s))),
    el("div", { className: "gestor-botones" }, claude, ...(segunda ? [marcar(volver(), "una")] : [alLado, botonDeEsconder()])),
    subs.length && !segunda ? el("div", { className: "gestor-vistas", role: "group", ariaLabel: "Qué ver de la sesión" }, vista("chat", "Conversación"), vista("subs", `Subagentes ${subs.length}`)) : "",
    !p && !segunda && !s.suelta && s.ultimo.estado !== "espera" ? marcar(boton("Asignar a un plan", () => asignar(s), { className: "pildora" }), "asignar") : ""),
  el("div", { className: "gestor-rueda" },
    ...(G.tab === "subs" && !segunda ? [el("ul", { className: "gestor-subs" }, ...subs.map((x) => el("li", {}, el("div", {}, el("b", { textContent: x.nombre }), nota([x.tipo, x.hora].filter(Boolean).join(" · "))), conEstado(x.nombreEstado, x.tono))))]
      // Con la conversación guardada, abajo queda solo la tarjeta de ahora (el «sí», reintentar, unir); sin ella, todas.
      : [...(charla ? [charla, ...(s.encargos.length ? [tarjeta(s.ultimo)] : [])] : s.encargos.map(tarjeta)),
      enviarDesdeGestor() && !segunda && puedeRetomar(s.ultimo, j.encargos) ? boton(j.pidiendo.has(s.ultimo.id) ? "Comprobando…" : "Comprobar y retomar", () => { retomar(enviarDesdeGestor(), s.ultimo.id); alChatDeMartita(); }, { className: "pildora", disabled: j.ocupado || j.pidiendo.has(s.ultimo.id) }) : "",
      s.ultimo.estado === "espera" ? boton("Ver la tarjeta", () => { G.dos = null; verMartita(); pintar(); G.otra.bajar(); }, { className: "principal" }) : ""])),
  llenado(s.clave), cuadroDeEscribir(s.clave)];
}
// Paso 366: cuánto demora redibujar (solo cuando algo cambió), cuánto en abrir, y qué sigue en «Te toca».
export function pintar() {
  const desde = performance.now();
  G.redibujo = false;
  dibujar();
  if (!abierto()) { G.abre = 0; return; }
  if (G.redibujo && !document.hidden) sonda("tiempo", { motivo: "redibujo_gestor", ms: performance.now() - desde });
  if (!G.abre && !midiendoPendiente()) return; // juntar los datos otra vez solo si hay algo que mirar
  const j = junta();
  if (j.leyendo || !j.va.every(Boolean)) return;
  if (G.abre) { if (!document.hidden) sonda("tiempo", { motivo: "abrir_gestor", ms: performance.now() - G.abre }); G.abre = 0; }
  // La fila que está confirmando cuenta como pendiente hasta que se suelta, aunque sus datos ya hayan cambiado de fila.
  if (midiendoPendiente()) {
    const v = G.confirma && confirmacion({ c: G.confirma, filas: j.filas, encargos: j.encargos });
    pendientesAlDia(conFijada(pendientes(j), [], G.confirma && { ...G.confirma, partir: false }, v).tocan.map((x) => x.k), pantallaAhora.dice(), j.ocupado);
  }
}
function dibujar() {
  const m = $("martita");
  if (!m || !$("gestor-lado")) return;
  const si = abierto();
  m.classList.toggle("gestor", si);
  for (const id of ["gestor-abajo", "gestor-lado", "gestor-martita"]) $(id).hidden = !si;
  if (!si) $("gestor-tira").hidden = $("gestor-tira-lado").hidden = true;
  cabezaDeMartita(si);
  if (!si) { // nada de tus planes queda en la página al cerrarlo (o al salir de tu cuenta)
    for (const id of ["gestor-lado", "gestor-sesion", "gestor-dos"]) $(id).replaceChildren();
    $("gestor-sesion").hidden = $("gestor-dos").hidden = true;
    m.classList.remove("dos");
    G.dos = G.antes = G.pedida = G.confirma = null;
    quererAvisos(false);
    olvidarConversaciones();
    olvidarEscribir();
    olvidarArchivos();
    return;
  }
  quererAvisos(true);
  ponerAlDia(pintar);
  let j = junta();
  // Un encargo pedido desde fuera (una tarjeta): en cuanto se sabe cuál es, se abre en su paso.
  if (G.ir && !j.leyendo) { const n = G.ir; G.ir = null; return verSesion(n); }
  // Siempre hay un plan a la vista: el que mirabas o el primero que te espera.
  if (!j.hayPlan && j.planes.length && j.va.every(Boolean)) {
    const i = j.va.map((v, n) => [ORDEN_DE_PLANES.indexOf(estadoVisibleDePlan(v)), n]).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0][1];
    const id = j.planes.some((p) => p.id === G.plan) ? G.plan : j.planes[i].id;
    abrirPlanDelGestor(id);
    j = junta();
  }
  if (j.actual) G.plan = j.actual;
  const deSesion = G.ses !== "martita";
  m.dataset.ver = G.ver;
  m.dataset.der = deSesion ? "sesion" : "martita";
  m.classList.toggle("sin-chat", G.sinChat);
  $("gestor-sesion").hidden = !deSesion;
  if (!deSesion || G.sinChat) G.dos = null;
  $("gestor-dos").hidden = !G.dos;
  m.classList.toggle("dos", !!G.dos);
  if (!G.dos) { $("gestor-dos").replaceChildren(); delete G.firmas["gestor-dos"]; }
  verElChat();
  llenarMovimiento();
  ponerTira();

  const minuto = Math.floor(Date.now() / 60e3), comun = [j.actual, G.ses, G.tab, j.leyendo, j.falla, versionDeAbiertos(), arranquesDe()];
  const { visto, ...cupo } = claudeDe().cupo ?? {}; // la hora de la medición no redibuja: «Medido a las» va con el minuto
  const deClaude = [cupo, claudeDe().avisos, firmaDeAvisos(), trabajando()];
  const guardadas = (k) => conversaciones().some((c) => claveDeConversacion(c) === k); // apenas llega la primera, se dibuja
  const sesiones = j.sesiones.map((s) => [s.clave, s.estado, s.hasta, j.titulo(s), lugarDicho(j, s), prPorUnir(s, j.lugares, j.unidos), s.ultimo.reintento, s.ultimo.renueva, s.ultimo.programado, s.ultimo.motivo, estaDescartado(marcaDe(s))]);
  const planes = j.planes.map((p, i) => [p.id, p.titulo, p.caja, j.va[i]]);
  const confirma = revisarConfirma(j);
  poner("gestor-lado", [comun, sesiones, planes, minuto, G.toca, G.partir, G.todas.toca, G.todas.partir, G.terminados, j.ocupado, j.porQue, versionDeToques(), pendientes(j).map((x) => [x.k, x.que, x.detalle, x.puede, x.encargo?.reintento, j.pidiendo.has(x.encargo?.id), x.toca?.pidiendo, x.toca?.marcar]), deClaude, G.confirma && [G.confirma.x.k, confirma]], () => panelLado(j, confirma));
  if (confirma && confirma.fase !== "espera" && G.llevar) {
    const fila = $("gestor-lado").querySelector(".pendiente-confirma")?.closest("li");
    if (fila) { G.llevar = false; fila.scrollIntoView({ block: "nearest" }); }
  }
  const firmaDe = (k) => { const s = j.sesiones.find((x) => x.clave === k); return [comun, k, G.dos, G.antes, guardadas(k), s?.encargos.map((e) => [e, j.unidos.size]), s && [j.titulo(s), lugarDicho(j, s)], minuto, claudeDe().contexto?.[k]]; };
  if (deSesion) poner("gestor-sesion", firmaDe(G.ses), () => panelSesion(j));
  if (G.dos) poner("gestor-dos", firmaDe(G.dos), () => panelSesion(j, G.dos, true));
  poner("gestor-abajo", [G.ver, deSesion], () => [...PANELES.map(([k, t, d]) => {
    if (k === "der") t = deSesion ? "Sesión" : "Martita";
    const b = marcar(el("button", { type: "button", onclick: () => { G.ver = k; G.sinChat = false; pintar(); } }, dibujo(d), t), `ver:${k}`);
    b.setAttribute("aria-pressed", String(G.ver === k));
    return b;
  }), marcar(el("button", { type: "button", onclick: cerrarLado }, dibujo("atras"), "Salir"), "salir")]);
}
// El estado («En línea») y «Modo plan» los escribe martita.js: se mudan enteros a la cabecera de la conversación y vuelven al salir.
function cabezaDeMartita(si) {
  const cabeza = document.querySelector("#martita .chat-cabeza"), aqui = $("gestor-martita"), estado = $("chat-estado"), modo = $("chat-modo");
  if (si) {
    const nombre = cabeza.querySelector("h2").textContent, h3 = aqui.querySelector("h3");
    if (h3.textContent !== nombre) h3.textContent = nombre;
    if (!aqui.contains(estado)) { aqui.querySelector("p").append(estado); aqui.querySelector(".gestor-esconder").before(modo); }
  } else if (aqui.contains(estado)) {
    cabeza.querySelector("h2").after(estado);
    cabeza.querySelector("[data-cerrar]").before(modo);
  }
}
// Con el chat escondido, la cabecera del plan (que redibuja plan.js) lleva el botón para traerlo de vuelta.
function verElChat() {
  const cabeza = document.querySelector("#chat-plan .plan-cabeza"), hay = cabeza?.querySelector(".gestor-ver-chat");
  if (!G.sinChat) hay?.remove();
  else if (cabeza && !hay) cabeza.append(el("button", { type: "button", className: "gestor-ver-chat", onclick: () => { G.sinChat = false; pintar(); [...document.querySelectorAll("#martita .gestor-esconder")].find((b) => b.offsetParent)?.focus(); } }, dibujo("chat"), "Ver el chat"));
}

// ---------- Paso 336: el ancho de los lados se arrastra (o con las flechas) y se recuerda ----------
// El del chat y, desde el paso 5, el de la lista. El centro nunca queda con menos de CENTRO.
const CENTRO = 360;
const medio = () => $("martita").querySelector(".chat-medio");
const anchoDe = (selector) => medio().querySelector(selector)?.offsetWidth ?? 0;
const LADOS = {
  chat: { id: "gestor-tira", nombre: "Ancho del chat", variable: "--ancho-chat", guardado: ANCHO, min: 300, max: () => innerWidth * 0.45,
    otro: () => anchoDe(":scope > .gestor-lado"), actual: () => anchoDe(":scope > :is(.gestor-sesion, .chat-cuerpo):not([hidden])") || 380, sentido: -1 },
  lista: { id: "gestor-tira-lado", nombre: "Ancho de la lista", variable: "--ancho-lado", guardado: ANCHO_LADO, min: 250, max: () => innerWidth * 0.4,
    // Con dos sesiones a la vez, el centro y el chat se reparten solos; sin chat no ocupa nada.
    otro: () => (G.sinChat || G.dos ? 0 : anchoDe(":scope > :is(.gestor-sesion, .chat-cuerpo):not([hidden])")), actual: () => anchoDe(":scope > .gestor-lado") || 300, sentido: 1 },
};
function ancho(l, w, recordar = true) {
  const x = Math.round(Math.max(l.min, Math.min(l.max(), innerWidth - l.otro() - CENTRO, w)));
  $("martita").style.setProperty(l.variable, `${x}px`);
  $(l.id).setAttribute("aria-valuenow", String(x));
  if (recordar) guardar(l.guardado, String(x));
}
function iniciarTira(donde) {
  for (const l of Object.values(LADOS)) {
    const t = el("div", { id: l.id, className: "gestor-tira", tabIndex: 0, role: "separator", ariaLabel: l.nombre, hidden: true });
    t.setAttribute("aria-orientation", "vertical");
    t.setAttribute("aria-valuemin", String(l.min));
    t.onkeydown = (e) => {
      if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
      e.preventDefault();
      ancho(l, l.actual() + (e.key === "ArrowRight" ? 20 : -20) * l.sentido);
    };
    t.onpointerdown = (e) => {
      e.preventDefault();
      t.setPointerCapture(e.pointerId);
      const r = donde.getBoundingClientRect(), a = (v) => (l.sentido > 0 ? v.clientX - r.left : r.right - v.clientX);
      t.onpointermove = (v) => ancho(l, a(v), false);
      t.onpointerup = t.onpointercancel = () => { t.onpointermove = null; ancho(l, l.actual()); };
    };
    donde.append(t);
  }
}
function ponerTira() {
  for (const l of [LADOS.lista, LADOS.chat]) {
    const t = $(l.id);
    let guardado = 0;
    try { guardado = Number(localStorage.getItem(l.guardado)); } catch { /* sin almacenamiento: queda el ancho de siempre */ }
    t.hidden = !abierto() || (l === LADOS.chat && (G.sinChat || !!G.dos));
    if (guardado) ancho(l, guardado, false); // con el tope de esta pantalla
  }
}
addEventListener("resize", () => { if ($("gestor-tira") && abierto()) ponerTira(); });

// «Último movimiento: hace 2 min, …» en el hueco del paso en curso (avance.js). Sale de la conversación guardada; si no hay
// nada posterior al encargo, no se muestra.
function llenarMovimiento() {
  for (const x of $("chat-plan").querySelectorAll(".avance-mov")) {
    const m = ultimoMovimiento(x.dataset.sesion, x.dataset.desde, llenarMovimiento);
    x.hidden = !m;
    x.textContent = m ? `Último movimiento: ${cuando(m.hora)}${m.dice ? `, ${m.dice}` : ""}` : "";
  }
}

// ---------- Buscar (Ctrl K) y asignar ----------
function ventana(titulo, ...hijos) {
  const d = el("dialog", { className: "dialogo vidrio gestor-dialogo", ariaLabel: titulo }, el("h3", { textContent: titulo }), ...hijos,
    el("div", { className: "gestor-acciones" }, boton("Cerrar", () => d.close())));
  d.addEventListener("close", () => d.remove());
  document.body.append(d);
  d.showModal();
  return d;
}
function buscador() {
  const j = junta(), lista = el("ul", { className: "gestor-resultados" });
  let d = null;
  let espera = null, vuelta = 0;
  const ir = (x) => {
    d.close();
    if (x.tipo === "mensaje") {
      const abrir = irAlMensaje(x.clave, x);
      const c = conversaciones().find((y) => y.id === x.conversacion);
      G.pedida = sueltaDe(c ?? { id: x.conversacion, sesion: x.sesion, titulo: x.titulo, hasta: x.hasta });
      abrir(G.otra.bloques);
      G.firmas = {};
      return verSesion(x.clave, false);
    }
    if (x.tipo === "sesion") return verSesion(x.sesion);
    abrirPlan(x.plan, x.paso ?? null);
  };
  const filtrar = (t) => {
    const van = buscarEn(t, j);
    lista.replaceChildren(...(van.length ? van.map((x) => el("li", {}, el("button", { type: "button", onclick: () => ir(x) }, dibujo(x.tipo === "plan" ? "plan" : x.tipo === "paso" ? "tarea" : "chat"),
      el("b", { textContent: x.tipo === "plan" ? titular(x.que) : x.tipo === "paso" ? partirPaso(x.que).titulo : x.que }), nota(x.tipo === "paso" ? `Paso ${x.paso}` : x.dice))))
      : [el("li", { className: "gestor-vacio", textContent: "Nada con ese nombre. Prueba con otra palabra." })]));
    // Paso 335: y lo dicho dentro de las conversaciones, un momento después de dejar de escribir.
    // Paso 364: y los archivos del centro. Cada cosa se agrega al final cuando llega: nada se corre justo al ir a tocarlo.
    clearTimeout(espera);
    const esta = ++vuelta, texto = t.trim();
    if (texto.length < 3) return;
    const sumar = (titulo, filas) => {
      if (esta !== vuelta || !lista.isConnected || !filas.length) return;
      lista.querySelector(".gestor-vacio")?.remove();
      lista.append(el("li", { className: "gestor-en", textContent: titulo }), ...filas);
    };
    espera = setTimeout(() => {
      archivosHallados(texto).then((hay) => sumar("En los archivos", hay.map((h) => el("li", {}, el("button", { type: "button", onclick: () => { d.close(); abrirHallado(h.archivo); } }, h.dibujo,
        el("b", {}, h.titulo, nota(h.detalle)))))));
      buscarEnConversaciones(texto).then((hallados) => sumar("En las conversaciones", hallados.map((x) => el("li", {}, el("button", { type: "button", onclick: () => ir({ ...x, tipo: "mensaje" }) }, dibujo("chat"),
        el("b", {}, x.titulo || "Conversación sin título", nota(x.extracto)), nota(cuando(x.hasta)))))));
    }, 300);
  };
  const campo = el("input", { type: "search", placeholder: "Escribe para buscar", ariaLabel: "Buscar planes, pasos, sesiones y archivos", autocomplete: "off",
    oninput: () => filtrar(campo.value), onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); lista.querySelector("button")?.click(); } } });
  filtrar("");
  d = ventana("Buscar planes, pasos, sesiones y archivos", campo, lista);
  campo.focus();
}

const limpio = (t) => String(t).replace(/[|*`\s]+/g, " ").trim();
// La sesión queda anotada en el paso, como lo anota Martita: en la tarea del paso o, si el paso es solo texto, en la nota.
async function anotarEnPaso(plan, n, s) {
  const texto = plan.pasos[n - 1], nombre = /^[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s.clave) ? `sesión: ${s.clave} | ` : "";
  const campos = `${nombre}encargo: ${idsEnOrden(s)}`;
  const leer = async (id) => { const { data, error } = await db.from("nodos").select("id, titulo, contenido, actualizado_en").eq("id", id).single(); if (error) throw new Error(error.message); return data; };
  const nota = await leer(plan.id);
  let destino = null;
  for (const id of tareasDe(nota.contenido)) {
    const t = await leer(id);
    if (clave(limpio(t.titulo)) === clave(limpio(texto))) { destino = t; break; }
  }
  const contenido = destino ? sumarEnSeccion(destino.contenido, "Avance del plan", `- ${campos}`)
    : sumarEnSeccion(nota.contenido, "Avance", `- Paso ${n}: ${limpio(texto)} | ${campos}`);
  const antes = destino ?? nota;
  const { data, error } = await db.from("nodos").update({ contenido }).eq("id", antes.id).eq("actualizado_en", antes.actualizado_en).select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("la nota cambió mientras tanto; inténtalo de nuevo");
}
function asignar(s) {
  const j = junta(), van = j.planes.map((p, i) => ({ ...p, hechos: j.va[i]?.pasos ?? [] })), con = van.filter((p) => p.pasos.some((_, i) => p.hechos[i] !== "listo"));
  const elegir = el("select", { ariaLabel: "Plan y paso" }, ...con.map((p) => el("optgroup", { label: titular(p.titulo) },
    ...p.pasos.flatMap((t, i) => (p.hechos[i] === "listo" ? [] : [el("option", { value: `${p.id}:${i + 1}`, textContent: `${i + 1}. ${partirPaso(t).titulo}` })])))));
  let d = null;
  const si = boton("Asignar", async () => {
    si.disabled = true;
    const [id, n] = elegir.value.split(":"), plan = con.find((p) => p.id === id);
    try { await anotarEnPaso(plan, Number(n), s); }
    catch (e) { si.disabled = false; return avisar(`No pude asignarla: ${e.message}`); }
    d.close();
    avisar("Asignada. Ahora la sesión te lleva a su plan.");
    G.plan = id;
    abrirPlanDelGestor(id, Number(n));
    refrescarGestor();
  }, { className: "principal", disabled: !con.length });
  d = ventana("Asignar a un plan", con.length ? elegir : el("p", { textContent: "No hay planes con pasos por hacer." }), si);
}
