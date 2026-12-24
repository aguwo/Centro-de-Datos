// Paso 328: el gestor de planes y sesiones, a pantalla completa. Es la pestaña «Plan» del cajón de Martita (lados.js): el
// plan sigue siendo el de plan.js y la conversación la de siempre; aquí van lo de los lados, la sesión abierta y el paso.
// Paso 334: una sola disposición (planes y sesiones, plan y chat), sin barra arriba: cada panel lleva lo suyo en su cabecera.
// Todo el texto de afuera va con textContent.
import { db, el, $, avisar } from "./base.js";
import { abrirLado, cerrarLado, ladoAbierto } from "./lados.js";
import { datosDelGestor, abrirPlanDelGestor, unirDesdeGestor, reintentarDesdeGestor, refrescarGestor, editar } from "./plan.js";
import { crearPlanAMano, proyectos } from "./plan-guardar.js";
import { datosDeTarjeta } from "./encargos.js";
import { dibujarTarjeta } from "./tarjetas.js";
import { dibujo } from "./avance.js";
import { cuando } from "./encargos-datos.js";
import { tituloDeEncargo } from "./tarjetas-datos.js";
import { tareasDe } from "./plan-tareas.js";
import { clave } from "./plan-datos.js";
import { conversaciones, ponerAlDia, olvidarConversaciones, vistaDeConversacion, refrescarConversaciones, irAlMensaje, buscarEnConversaciones } from "./conversacion.js";
import { cuadroDeEscribir, olvidarEscribir } from "./escribir.js";
import { claveDeConversacion, sumarConversaciones, sueltaDe, nombreDeModelo } from "./conversacion-datos.js";
import { idsEnOrden, sesionesDe, lugaresDe, lugarDeSesion, prPorUnir, buscarEn, sumarEnSeccion, nombreDePlan } from "./gestor-datos.js";

const PANELES = [["lado", "Planes", "plan"], ["plan", "Plan", "tarea"], ["der", "Chat", "chat"]]; // en el celular, uno a la vez
// El estado de una sesión, con las palabras del boceto.
const ESTADOS = { espera: { nombre: "Espera tu «sí»", tono: "aviso" }, curso: { nombre: "Trabajando", tono: "acento" }, listo: { nombre: "Terminado", tono: "bien" },
  fallo: { nombre: "No pudo", tono: "alerta" }, perdido: { nombre: "Sin noticias", tono: "alerta" } };
const titular = (t) => { const n = nombreDePlan(t); return n.charAt(0).toUpperCase() + n.slice(1); };
const ESTADO_PLAN = { toca: ["Te toca", "aviso"], ejecutando: ["Ejecutando", "acento"], espera: ["En espera", "suave"], preparacion: ["En preparación", "suave"], terminado: ["Terminado", "bien"] };
const TONO_PLAN = { fallo: ["No pudo", "alerta"] };

const G = {
  ses: "martita",  // lo de la derecha: la conversación con Martita o una sesión
  ver: "plan",     // el panel a la vista en el celular
  sinChat: false,
  plan: null,      // el último plan que miraste
  tab: "chat",
  dos: null,       // paso 335: la sesión que se ve al lado, en el lugar del plan (solo en computador)
  antes: null,     // la última sesión que miraste antes de esta: la que se pone al lado
  pedida: null,    // una conversación abierta desde el buscador, aunque sea antigua
  ir: null,        // una sesión pedida desde fuera, mientras llegan los datos
  otra: {},        // bloques y bajar, de martita.js
  firmas: {},
};
const abierto = () => ladoAbierto() === "chat-plan";

const boton = (textContent, onclick, extra = {}) => el("button", { type: "button", textContent, onclick, ...extra });
function conEstado(texto, tono) { const x = el("span", { className: "gestor-estado", textContent: texto }); x.style.setProperty("--c", `var(--${tono})`); return x; }

export function iniciarGestor(otra) {
  G.otra = otra;
  const medio = document.querySelector("#martita .chat-medio"), cuerpo = medio.querySelector(".chat-cuerpo");
  const caja = (id, nombre) => el("section", { id, className: id, ariaLabel: nombre, hidden: true });
  medio.insertBefore(caja("gestor-lado", "Planes y sesiones"), $("chat-plan"));
  medio.insertBefore(caja("gestor-sesion", "Sesión"), cuerpo);
  medio.insertBefore(caja("gestor-dos", "La otra sesión"), cuerpo);
  // La cabecera de la conversación: mientras el gestor está abierto recibe el estado y el modo que van en la del cajón.
  cuerpo.prepend(el("header", { id: "gestor-martita", className: "gestor-punta", hidden: true }, el("div", {}, el("h3"), el("p")), botonDeEsconder()));
  $("martita").append(el("nav", { id: "gestor-abajo", className: "gestor-abajo", ariaLabel: "Paneles", hidden: true }));
  document.addEventListener("plan-pintado", pintar);
  document.addEventListener("lado", () => { G.firmas = {}; if (!abierto()) G.ver = "plan"; pintar(); }); // al volver a abrirlo, parte en el plan
  document.addEventListener("al-chat", () => { verMartita(); pintar(); });
  setInterval(() => {
    if (!abierto() || document.hidden) return;
    ponerAlDia(pintar);
    refrescarConversaciones([G.ses, G.dos].filter(Boolean));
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
// ---------- Dibujar ----------
function poner(id, firma, hijos) {
  const caja = $(id), f = JSON.stringify(firma);
  if (G.firmas[id] === f && caja.firstChild) return;
  G.firmas[id] = f;
  const rueda = () => caja.querySelector(".gestor-rueda");
  const arriba = rueda()?.scrollTop ?? 0, foco = caja.contains(document.activeElement) ? document.activeElement.dataset.k ?? document.activeElement.id : null;
  caja.replaceChildren(...hijos());
  if (rueda()) rueda().scrollTop = arriba;
  if (foco) caja.querySelector(`[data-k="${CSS.escape(foco)}"], #${CSS.escape(foco)}`)?.focus({ preventScroll: true });
}
const marcar = (b, k) => { b.dataset.k = k; return b; };
// Una fila de los lados: el texto es el botón y cubre la fila entera.
function fila(k, actual, onclick, texto, ...debajo) {
  const b = marcar(el("button", { type: "button", className: "gestor-fila", onclick }, el("b", { textContent: texto }), ...debajo), k);
  if (actual) b.setAttribute("aria-current", "true");
  return el("li", {}, b);
}
const nota = (textContent) => el("small", { textContent });
const buscarAqui = () => marcar(el("button", { type: "button", className: "gestor-busca", onclick: buscador }, dibujo("busca"), "Buscar", el("kbd", { textContent: "Ctrl K" })), "buscar");
const grupo = (titulo, filas, vacio = "") => [el("h4", { textContent: titulo }), filas.length ? el("ul", {}, ...filas) : el("p", { className: "gestor-vacio", textContent: vacio })];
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
// Paso 337: la copia es una sesión nueva, así que pasa por el «sí» de siempre: se pide en el chat.
function conversarCopia(sesion, texto) {
  verMartita();
  G.dos = null;
  const campo = $("chat-texto");
  if (!campo.value.trim()) campo.value = `Sigue la sesión ${sesion} en una copia: ${texto}`;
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
function botonDeEsconder() { return marcar(icono("gestor-esconder", "Esconder el chat", "fallo", () => { G.sinChat = true; pintar(); $("chat-plan").querySelector(".gestor-ver-chat")?.focus(); }), "esconder"); }
const martitaFila = () => fila("s:martita", G.ses === "martita", () => { verMartita(); pintar(); }, "Martita", nota("La conversación de siempre"));
const lugarDicho = (j, s) => {
  const l = lugarDeSesion(s, j.lugares), p = l && j.planes.find((x) => x.id === l.plan);
  return p ? `${titular(p.titulo)}${l.paso ? `, paso ${l.paso}` : ""}` : "Sin plan";
};
const estadoDe = (j, s) => { const n = prPorUnir(s, j.lugares, j.unidos), e = ESTADOS[s.estado]; return n ? conEstado("Unir PR", "aviso") : conEstado(e.nombre, e.tono); };
const filaSesion = (j, s) => fila(`s:${s.clave}`, G.ses === s.clave, () => verSesion(s.clave), j.titulo(s),
  s.suelta ? "" : estadoDe(j, s), nota(`${lugarDicho(j, s)} · ${cuando(s.hasta)}`));

function panelLado(j) {
  return [punta("Planes y sesiones", marcar(icono("gestor-salir", "Volver a la conversación", "atras", cerrarLado), "salir"), nuevoPlan()), buscarAqui(), el("div", { className: "gestor-rueda" },
    ...grupo("Planes", j.planes.map((p, i) => {
      const v = j.va[i], [dice, tono] = v ? (v.pasos.includes("fallo") ? TONO_PLAN.fallo : ESTADO_PLAN[v.estado]) : ["Revisando…", "suave"];
      return fila(`p:${p.id}`, p.id === j.actual, () => abrirPlan(p.id), titular(p.titulo), conEstado(dice, tono),
        nota([v?.total ? `${v.hechos} de ${v.total}` : "Sin pasos", p.caja].filter(Boolean).join(" · ")),
        v?.total ? el("span", { className: "plan-tramos", ariaHidden: "true" }, ...v.pasos.map((x) => el("i", { className: `tramo-${x}` }))) : "");
    }), j.leyendo ? "Abriendo…" : j.falla ? "No pude leer tus planes." : "Todavía no hay planes."),
    ...grupo("Sesiones", j.sesiones.map((s) => filaSesion(j, s)), "Todavía ninguna."),
    ...grupo("Conversación", [martitaFila()]))];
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
  return [el("header", { className: "gestor-punta gestor-de-sesion" }, el("div", {}, el("h3", { textContent: j.titulo(s) }),
    el("p", {}, donde, modelo ? ` · ${modelo}` : "")),
    s.suelta ? el("span") : estadoDe(j, s), el("div", { className: "gestor-botones" }, ...(segunda ? [marcar(volver(), "una")] : [alLado, botonDeEsconder()])),
    subs.length && !segunda ? el("div", { className: "gestor-vistas", role: "group", ariaLabel: "Qué ver de la sesión" }, vista("chat", "Conversación"), vista("subs", `Subagentes ${subs.length}`)) : "",
    !p && !segunda && !s.suelta && s.ultimo.estado !== "espera" ? marcar(boton("Asignar a un plan", () => asignar(s), { className: "pildora" }), "asignar") : ""),
  el("div", { className: "gestor-rueda" },
    ...(G.tab === "subs" && !segunda ? [el("ul", { className: "gestor-subs" }, ...subs.map((x) => el("li", {}, el("div", {}, el("b", { textContent: x.nombre }), nota([x.tipo, x.hora].filter(Boolean).join(" · "))), conEstado(x.nombreEstado, x.tono))))]
      // Con la conversación guardada, abajo queda solo la tarjeta de ahora (el «sí», reintentar, unir); sin ella, todas.
      : [...(charla ? [charla, ...(s.encargos.length ? [tarjeta(s.ultimo)] : [])] : s.encargos.map(tarjeta)),
      s.ultimo.estado === "espera" ? boton("Ver la tarjeta", () => { G.dos = null; verMartita(); pintar(); G.otra.bajar(); }, { className: "principal" }) : ""])),
  cuadroDeEscribir(s.clave, (texto) => conversarCopia(s.clave, texto))];
}
export function pintar() {
  const m = $("martita");
  if (!m || !$("gestor-lado")) return;
  const si = abierto();
  m.classList.toggle("gestor", si);
  for (const id of ["gestor-abajo", "gestor-lado", "gestor-martita"]) $(id).hidden = !si;
  cabezaDeMartita(si);
  if (!si) { // nada de tus planes queda en la página al cerrarlo (o al salir de tu cuenta)
    for (const id of ["gestor-lado", "gestor-sesion", "gestor-dos"]) $(id).replaceChildren();
    $("gestor-sesion").hidden = $("gestor-dos").hidden = true;
    m.classList.remove("dos");
    G.dos = G.antes = G.pedida = null;
    olvidarConversaciones();
    olvidarEscribir();
    return;
  }
  ponerAlDia(pintar);
  let j = junta();
  // Un encargo pedido desde fuera (una tarjeta): en cuanto se sabe cuál es, se abre en su paso.
  if (G.ir && !j.leyendo) { const n = G.ir; G.ir = null; return verSesion(n); }
  // Siempre hay un plan a la vista: el que mirabas o el primero que te espera.
  if (!j.hayPlan && j.planes.length && j.va.every(Boolean)) {
    const orden = Object.keys(ESTADO_PLAN), i = j.va.map((v, n) => [orden.indexOf(v.estado), n]).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0][1];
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

  const minuto = Math.floor(Date.now() / 60e3), comun = [j.actual, G.ses, G.tab, j.leyendo, j.falla];
  const guardadas = (k) => conversaciones().some((c) => claveDeConversacion(c) === k); // apenas llega la primera, se dibuja
  const sesiones = j.sesiones.map((s) => [s.clave, s.estado, s.hasta, j.titulo(s), lugarDicho(j, s), prPorUnir(s, j.lugares, j.unidos)]);
  const planes = j.planes.map((p, i) => [p.id, p.titulo, p.caja, j.va[i]]);
  poner("gestor-lado", [comun, sesiones, planes, minuto], () => panelLado(j));
  const firmaDe = (k) => { const s = j.sesiones.find((x) => x.clave === k); return [comun, k, G.dos, G.antes, guardadas(k), s?.encargos.map((e) => [e, j.unidos.size]), s && [j.titulo(s), lugarDicho(j, s)], minuto]; };
  if (deSesion) poner("gestor-sesion", firmaDe(G.ses), () => panelSesion(j));
  if (G.dos) poner("gestor-dos", firmaDe(G.dos), () => panelSesion(j, G.dos, true));
  poner("gestor-abajo", [G.ver], () => [...PANELES.map(([k, t, d]) => {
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
      el("b", { textContent: x.tipo === "plan" ? titular(x.que) : x.que }), nota(x.tipo === "paso" ? `Paso ${x.paso}` : x.dice))))
      : [el("li", { className: "gestor-vacio", textContent: "Nada con ese nombre. Prueba con otra palabra." })]));
    // Paso 335: y lo dicho dentro de las conversaciones, un momento después de dejar de escribir.
    clearTimeout(espera);
    const esta = ++vuelta;
    if (t.trim().length < 3) return;
    espera = setTimeout(async () => {
      const hallados = await buscarEnConversaciones(t.trim());
      if (esta !== vuelta || !lista.isConnected || !hallados.length) return;
      if (!van.length) lista.replaceChildren();
      lista.append(el("li", { className: "gestor-en", textContent: "En las conversaciones" }), ...hallados.map((x) => el("li", {}, el("button", { type: "button", onclick: () => ir({ ...x, tipo: "mensaje" }) }, dibujo("chat"),
        el("b", {}, x.titulo || "Conversación sin título", nota(x.extracto)), nota(cuando(x.hasta))))));
    }, 300);
  };
  const campo = el("input", { type: "search", placeholder: "Escribe para buscar", ariaLabel: "Buscar planes, pasos y sesiones", autocomplete: "off",
    oninput: () => filtrar(campo.value), onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); lista.querySelector("button")?.click(); } } });
  filtrar("");
  d = ventana("Buscar planes, pasos y sesiones", campo, lista);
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
    ...p.pasos.flatMap((t, i) => (p.hechos[i] === "listo" ? [] : [el("option", { value: `${p.id}:${i + 1}`, textContent: `${i + 1}. ${t}` })])))));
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
