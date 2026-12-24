// Paso 328: el gestor de planes y sesiones, a pantalla completa. Es la pestaña «Plan» del cajón de Martita (lados.js): el
// plan sigue siendo el de plan.js y la conversación la de siempre; aquí van lo de los lados, la sesión abierta y el paso.
// Tres formas sobre lo mismo (Mesa, Sesión y Bandeja): al cambiar se conservan el plan, el paso y la sesión.
// Todo el texto de afuera va con textContent.
import { db, el, $, avisar } from "./base.js";
import { abrirLado, cerrarLado, ladoAbierto } from "./lados.js";
import { datosDelGestor, abrirPlanDelGestor, avanceDelPlan, opcionesDeAvance, unirDesdeGestor, reintentarDesdeGestor, refrescarGestor, editar } from "./plan.js";
import { crearPlanAMano, proyectos } from "./plan-guardar.js";
import { datosDeTarjeta } from "./encargos.js";
import { dibujarTarjeta } from "./tarjetas.js";
import { dibujarDetalle, dibujarDentro, dibujo, estadoDePasoDicho } from "./avance.js";
import { cuando } from "./encargos-datos.js";
import { tituloDeEncargo } from "./tarjetas-datos.js";
import { tareasDe } from "./plan-tareas.js";
import { clave } from "./plan-datos.js";
import { idsEnOrden, sesionesDe, lugaresDe, lugarDeSesion, bandejaDe, buscarEn, sumarEnSeccion, nombreDePlan } from "./gestor-datos.js";

const GUARDADA = "martita-gestor"; // la forma elegida, en este navegador
const FORMAS = { mesa: "Mesa", sesion: "Sesión", bandeja: "Bandeja" };
const PANELES = {
  mesa: [["lado", "Planes"], ["plan", "Plan"], ["der", "Chat"]],
  sesion: [["lado", "Pasos"], ["der", "Chat"], ["detalle", "Detalle"]],
  bandeja: [["lado", "Bandeja"], ["der", "Abierto"]],
};
const PARTE = { mesa: "plan", sesion: "der", bandeja: "lado" };
// El estado de una sesión, con las palabras del boceto.
const ESTADOS = { espera: { nombre: "Espera tu «sí»", tono: "aviso" }, curso: { nombre: "Trabajando", tono: "acento" }, listo: { nombre: "Terminado", tono: "bien" },
  fallo: { nombre: "No pudo", tono: "alerta" }, perdido: { nombre: "Sin noticias", tono: "alerta" } };
const ICONO_DE_PANEL = { Planes: "plan", Plan: "tarea", Chat: "chat", Pasos: "plan", Detalle: "info", Bandeja: "bandeja", Abierto: "chat" };
const ancho = () => !matchMedia("(max-width: 900px)").matches;
const titular = (t) => { const n = nombreDePlan(t); return n.charAt(0).toUpperCase() + n.slice(1); };
const ESTADO_PLAN = { toca: ["Te toca", "aviso"], ejecutando: ["Ejecutando", "acento"], espera: ["En espera", "suave"], preparacion: ["En preparación", "suave"], terminado: ["Terminado", "bien"] };
const TONO_PASO = { listo: "bien", curso: "acento", toca: "aviso", fallo: "alerta", falta: "suave", hacer: "suave" };
const TONO_PLAN = { fallo: ["No pudo", "alerta"] };

const G = {
  forma: "mesa", ses: "martita", der: "martita", paso: null, item: null, ver: "plan", sinChat: false,
  plan: null,      // el plan para el que vale G.paso
  abiertas: [],    // sesiones que miraste, como pestañas en «Sesión»
  tab: "chat",
  ir: null,        // una sesión pedida desde fuera, mientras llegan los datos
  otra: {},        // bloques y bajar, de martita.js
  firmas: {},
};
const abierto = () => ladoAbierto() === "chat-plan";
try { const f = localStorage.getItem(GUARDADA); if (Object.hasOwn(FORMAS, f ?? "")) { G.forma = f; G.ver = PARTE[f]; } } catch { /* sin almacenamiento */ }

const boton = (textContent, onclick, extra = {}) => el("button", { type: "button", textContent, onclick, ...extra });
function conEstado(texto, tono) { const x = el("span", { className: "gestor-estado", textContent: texto }); x.style.setProperty("--c", `var(--${tono})`); return x; }

export function iniciarGestor(otra) {
  G.otra = otra;
  const medio = document.querySelector("#martita .chat-medio"), cuerpo = medio.querySelector(".chat-cuerpo");
  const caja = (id, nombre) => el("section", { id, className: id, ariaLabel: nombre, hidden: true });
  medio.insertBefore(caja("gestor-lado", "Planes y sesiones"), $("chat-plan"));
  medio.insertBefore(caja("gestor-sesion", "Sesión"), cuerpo);
  medio.append(caja("gestor-detalle", "Detalle del paso"));
  const cabeza = document.querySelector("#martita .chat-cabeza");
  cabeza.insertBefore(el("div", { id: "gestor-barra", className: "gestor-barra", hidden: true },
    el("div", { className: "gestor-formas", role: "group", ariaLabel: "Forma del gestor" }, ...Object.entries(FORMAS).map(([k, t]) => {
      const b = boton(t, () => forma(k));
      b.dataset.forma = k;
      return b;
    })),
    boton("Buscar", buscador, { className: "gestor-buscar", title: "Buscar (Ctrl K)", ariaKeyShortcuts: "Control+K" }),
    boton("Ver el chat", () => { G.sinChat = false; pintar(); }, { className: "gestor-ver-chat", hidden: true }),
    boton("Salir", cerrarLado, { className: "gestor-salir", title: "Volver a la conversación" })), cabeza.querySelector("[data-cerrar]"));
  $("martita").append(el("nav", { id: "gestor-abajo", className: "gestor-abajo", ariaLabel: "Paneles", hidden: true }));
  document.addEventListener("plan-pintado", pintar);
  document.addEventListener("lado", () => { G.firmas = {}; pintar(); });
  document.addEventListener("al-chat", () => { verMartita(); pintar(); });
  document.addEventListener("ver-sesion", ({ detail }) => { verSesion(detail, false); });
  addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && abierto() && $("martita").classList.contains("abierto") && !document.querySelector("dialog[open]")) { e.preventDefault(); buscador(); }
  });
}

function forma(k) {
  G.forma = k;
  G.ver = PARTE[k];
  if (G.der === "paso") G.der = G.ses && G.ses !== "martita" ? "sesion" : "martita";
  if (G.der === "sesion" && !G.ses) G.der = G.ses = "martita";
  if (k === "bandeja") G.item = null;
  try { localStorage.setItem(GUARDADA, k); } catch { /* se recuerda hasta recargar */ }
  pintar();
}
function verMartita() { G.der = "martita"; G.ses = "martita"; G.ver = "der"; G.sinChat = false; if (G.forma === "bandeja") G.item = "s:martita"; }

// Lo que se necesita para dibujar, de una vez.
function junta() {
  const d = datosDelGestor(), sesiones = sesionesDe(d.encargos), lugares = lugaresDe(d.planes, d.encargos);
  return { ...d, sesiones, lugares, titulo: (s) => tituloDeEncargo(s.ultimo), items: bandejaDe({ planes: d.planes, va: d.va, sesiones, lugares, unidos: d.unidos }) };
}
// Tocar un encargo o una sesión abre su plan en el paso; si está suelto, se ve sola y se puede asignar.
function verSesion(nombre, abrirPlanTambien = true) {
  G.ses = nombre;
  G.tab = "chat";
  G.der = "sesion";
  G.ver = "der";
  G.sinChat = false;
  if (G.forma === "bandeja") G.item = `v:${nombre}`;
  const j = junta(), s = j.sesiones.find((x) => x.clave === nombre), l = s && lugarDeSesion(s, j.lugares);
  if (l?.paso) G.paso = l.paso;
  if (l && abrirPlanTambien) { G.plan = l.plan; abrirPlanDelGestor(l.plan, l.paso); }
  pintar();
}
export function verEnGestor(nombre) {
  G.ir = nombre;
  abrirLado("chat-plan");
  pintar();
}

function abrirPlan(id, paso = null) {
  const j = junta(), i = j.planes.findIndex((p) => p.id === id);
  if (i < 0) return;
  G.plan = id;
  G.paso = paso ?? j.va[i]?.actual?.numero ?? null;
  if (G.forma === "bandeja") { G.forma = "mesa"; G.der = "martita"; G.ses = "martita"; }
  G.ver = G.forma === "sesion" ? "lado" : "plan";
  abrirPlanDelGestor(id, paso);
  pintar();
}
function abrirPaso(n) {
  G.paso = n;
  const j = junta(), suya = j.sesiones.find((s) => s.encargos.some((e) => { const l = j.lugares.get(e.id); return l?.plan === j.actual && l.paso === n; }));
  // Sin sesión en ese paso, al centro queda la conversación con Martita.
  G.ses = suya?.clave ?? "martita";
  G.tab = "chat";
  G.der = suya ? "sesion" : "martita";
  G.ver = suya ? "der" : "detalle";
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
// Lo que pide cada pendiente, dicho como en el boceto.
function pide(j, x) {
  if (!x.plan || !x.paso) return x.que;
  if (x.tono === "fallo") return `Decidir qué hacer con el paso ${x.paso}`;
  return /^Confirma si/.test(x.que) ? j.planes.find((p) => p.id === x.plan)?.pasos[x.paso - 1] ?? x.que : x.que;
}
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
    G.paso = null;
    if (G.forma === "bandeja") { G.forma = "mesa"; G.der = "martita"; G.ses = "martita"; }
    G.ver = G.forma === "sesion" ? "lado" : "plan";
    await refrescarGestor();
    abrirPlanDelGestor(id);
    pintar();
    editar(id);
  }, { className: "principal" });
  d = ventana("Nuevo plan", campo("Qué quieres lograr", titulo), campo("Cómo partes", como), donde, si);
  titulo.focus();
}
const nuevoPlan = () => el("button", { type: "button", className: "gestor-nuevo", id: "gestor-nuevo", ariaLabel: "Nuevo plan", title: "Nuevo plan", onclick: dialogoDePlan }, dibujo("mas"));
const martitaFila = () => fila("s:martita", G.der === "martita", () => { verMartita(); pintar(); }, "Martita", nota("La conversación de siempre"));
const lugarDicho = (j, s) => {
  const l = lugarDeSesion(s, j.lugares), p = l && j.planes.find((x) => x.id === l.plan);
  return p ? `${titular(p.titulo)}${l.paso ? `, paso ${l.paso}` : ""}` : "Sin plan";
};
const filaSesion = (j, s, actual, onclick, conPlan = true) => fila(`s:${s.clave}`, actual, onclick, j.titulo(s),
  conEstado(ESTADOS[s.estado].nombre, ESTADOS[s.estado].tono), nota([conPlan && lugarDicho(j, s), cuando(s.hasta)].filter(Boolean).join(" · ")));

function ladoMesa(j) {
  const va = (i) => j.va[i];
  return [punta("Planes y sesiones", nuevoPlan()), buscarAqui(), el("div", { className: "gestor-rueda" },
    ...grupo("Planes", j.planes.map((p, i) => {
      const v = va(i), [dice, tono] = v ? (v.pasos.includes("fallo") ? TONO_PLAN.fallo : ESTADO_PLAN[v.estado]) : ["Revisando…", "suave"];
      return fila(`p:${p.id}`, p.id === j.actual, () => abrirPlan(p.id), titular(p.titulo), conEstado(dice, tono),
        nota([v?.total ? `${v.hechos} de ${v.total}` : "Sin pasos", p.caja].filter(Boolean).join(" · ")),
        v?.total ? el("span", { className: "plan-tramos", ariaHidden: "true" }, ...v.pasos.map((x) => el("i", { className: `tramo-${x}` }))) : "");
    }), j.leyendo ? "Abriendo…" : j.falla ? "No pude leer tus planes." : "Todavía no hay planes."),
    ...grupo("Sesiones", j.sesiones.map((s) => filaSesion(j, s, G.der === "sesion" && G.ses === s.clave, () => verSesion(s.clave))), "Todavía ninguna."),
    ...grupo("Conversación", [martitaFila()]))];
}
function ladoSesion(j, a) {
  const p = j.planes.find((x) => x.id === j.actual);
  const elegir = marcar(el("select", { ariaLabel: "Plan", onchange: (e) => abrirPlan(e.target.value) }, ...j.planes.map((x) => el("option", { value: x.id, textContent: titular(x.titulo), selected: x.id === j.actual }))), "plan");
  const fuera = j.sesiones.filter((s) => lugarDeSesion(s, j.lugares)?.plan !== j.actual && (!lugarDeSesion(s, j.lugares) || s.estado !== "listo"));
  const titulos = (n) => j.sesiones.filter((s) => s.encargos.some((e) => { const l = j.lugares.get(e.id); return l?.plan === j.actual && l.paso === n; })).map(j.titulo).join(", ");
  return [punta(p ? titular(p.titulo) : "Sin plan", nuevoPlan()), el("div", { className: "gestor-rueda" }, j.planes.length ? elegir : "",
    ...grupo(a?.pasos.length ? `Pasos · ${a.pasos.filter((x) => x.estado === "listo").length} de ${a.pasos.length}` : "Pasos", (p?.pasos ?? []).map((t, i) => {
      const e = a?.pasos[i]?.estado ?? "hacer";
      return fila(`n:${i + 1}`, G.paso === i + 1, () => abrirPaso(i + 1), `${i + 1}. ${t}`, conEstado(a?.pasos[i] ? estadoDePasoDicho(a.pasos[i]) : "Por hacer", TONO_PASO[e]), titulos(i + 1) ? nota(titulos(i + 1)) : "");
    }), "Este plan no tiene pasos."),
    ...grupo("Fuera de este plan", [martitaFila(), ...fuera.map((s) => filaSesion(j, s, G.der === "sesion" && G.ses === s.clave, () => verSesion(s.clave, false)))]))];
}
function ladoBandeja(j) {
  const hoy = new Date().toDateString(), planDe = (id) => titular(j.planes.find((p) => p.id === id)?.titulo);
  const de = (estados) => j.sesiones.filter((s) => estados.includes(s.estado));
  const tocarSesion = (s) => () => { G.item = `v:${s.clave}`; G.tab = "chat"; G.ses = s.clave; G.der = "sesion"; G.ver = "der"; pintar(); };
  return [punta(j.items.length ? `Te toca ${j.items.length}` : "Te toca", nuevoPlan()), buscarAqui(), el("div", { className: "gestor-rueda" },
    j.items.length ? el("ul", { className: "gestor-te-toca" }, ...j.items.map((x) => {
      const li = fila(x.clave, G.item === x.clave, () => elegirItem(x), pide(j, x), x.razon ? el("small", { className: "gestor-razon", textContent: x.razon }) : "", nota(x.plan ? planDe(x.plan) : "Sin plan"));
      li.className = `t-${x.tono}`;
      li.firstChild.prepend(dibujo(x.tono === "fallo" ? "fallo" : "toca"));
      return li;
    })) : el("p", { className: "gestor-vacio", textContent: j.leyendo ? "Abriendo…" : j.falla ? "No pude leer tus planes." : "Nada te espera." }),
    ...grupo("Trabajando", de(["curso"]).map((s) => filaSesion(j, s, G.item === `v:${s.clave}`, tocarSesion(s))), "Nadie está trabajando."),
    ...grupo("Terminó hoy", de(["listo"]).filter((s) => new Date(s.hasta).toDateString() === hoy).slice(0, 6).map((s) => filaSesion(j, s, G.item === `v:${s.clave}`, tocarSesion(s))), "Nada todavía."),
    ...grupo("Conversación", [martitaFila()]))];
}
// Al tocar uno se resuelve ahí mismo: su paso (con su botón) o, si no tiene paso, su sesión.
function elegirItem(x) {
  G.item = x.clave;
  G.ver = "der";
  if (x.plan && x.paso) {
    G.plan = x.plan;
    G.paso = x.paso;
    G.der = "paso";
    abrirPlanDelGestor(x.plan, x.paso);
    const j = junta(), suya = j.sesiones.find((s) => s.encargos.some((e) => { const l = j.lugares.get(e.id); return l?.plan === x.plan && l.paso === x.paso; }));
    G.ses = suya?.clave ?? "martita";
  } else if (x.sesion) { G.ses = x.sesion; G.der = "sesion"; }
  pintar();
}

// Las sesiones que miraste, como pestañas (solo en «Sesión»).
function pestanas(j) {
  if (G.forma !== "sesion") return "";
  const van = G.abiertas.map((k) => j.sesiones.find((s) => s.clave === k)).filter(Boolean);
  return el("nav", { className: "gestor-pestanas", ariaLabel: "Sesiones abiertas" }, ...van.map((s) => {
    const b = marcar(el("button", { type: "button", onclick: () => verSesion(s.clave, false) }, el("i"), j.titulo(s)), `tab:${s.clave}`);
    b.style.setProperty("--c", `var(--${ESTADOS[s.estado].tono})`);
    b.setAttribute("aria-pressed", String(s.clave === G.ses));
    return b;
  }));
}
function panelSesion(j) {
  const s = j.sesiones.find((x) => x.clave === G.ses);
  if (!s) {
    return [el("div", { className: "gestor-rueda" }, el("p", { className: "gestor-vacio", textContent: "Esa sesión ya no está en la lista." }),
      boton("Hablar con Martita", () => { verMartita(); pintar(); }, { className: "pildora" }))];
  }
  const l = lugarDeSesion(s, j.lugares), p = l && j.planes.find((x) => x.id === l.plan), unir = unirDesdeGestor(), reintentar = reintentarDesdeGestor();
  const donde = p ? marcar(boton(l.paso ? `Paso ${l.paso} de ${titular(p.titulo)}` : titular(p.titulo), () => { G.forma = G.forma === "bandeja" ? "mesa" : G.forma; abrirPlan(p.id, l.paso); }, { className: "gestor-enlace" }), "donde")
    : el("span", { textContent: "Sin plan" });
  const subs = s.encargos.flatMap((e) => e.subs ?? []);
  const vista = (k, t) => { const b = marcar(boton(t, () => { G.tab = k; G.firmas = {}; pintar(); }), `vista:${k}`); b.setAttribute("aria-pressed", String(G.tab === k)); return b; };
  if (!subs.length) G.tab = "chat";
  const modelo = s.ultimo.modelo;
  return [pestanas(j), el("header", { className: "gestor-punta gestor-de-sesion" }, el("div", {}, el("h3", { textContent: j.titulo(s) }),
    el("p", {}, donde, modelo ? ` · ${modelo[0].toUpperCase()}${modelo.slice(1)}` : "")),
    conEstado(ESTADOS[s.estado].nombre, ESTADOS[s.estado].tono),
    subs.length ? el("div", { className: "gestor-vistas", role: "group", ariaLabel: "Qué ver de la sesión" }, vista("chat", "Conversación"), vista("subs", `Subagentes ${subs.length}`)) : "",
    !p && s.ultimo.estado !== "espera" ? marcar(boton("Asignar a un plan", () => asignar(s), { className: "pildora" }), "asignar") : ""),
  el("div", { className: "gestor-rueda" },
    ...(G.tab === "subs" ? [el("ul", { className: "gestor-subs" }, ...subs.map((x) => el("li", {}, el("div", {}, el("b", { textContent: x.nombre }), nota([x.tipo, x.hora].filter(Boolean).join(" · "))), conEstado(x.nombreEstado, x.tono))))]
      : [...s.encargos.map((e) => dibujarTarjeta(datosDeTarjeta(e, j.unidos), { clave: `gestor:${e.id}`, bloques: G.otra.bloques, reintentar,
        unir: unir && ((n) => { unir(n); verMartita(); pintar(); }), hora: el("time", { dateTime: e.hasta ?? e.desde, textContent: cuando(e.hasta ?? e.desde) }) })),
      s.ultimo.estado === "espera" ? boton("Ver la tarjeta", () => { verMartita(); pintar(); G.otra.bajar(); }, { className: "principal" }) : ""]))];
}
function panelPaso(j, a) {
  const p = j.planes.find((x) => x.id === j.actual);
  if (!p || !G.paso || !a) return [el("div", { className: "gestor-rueda" }, el("p", { className: "gestor-vacio", textContent: a ? "Toca un paso para ver su detalle." : "Abriendo…" }))];
  if (G.forma !== "bandeja") {
    return [el("header", { className: "gestor-punta" }, el("div", {}, el("h3", { textContent: `Paso ${G.paso}` }), el("p", { textContent: titular(p.titulo) }))),
      el("div", { className: "gestor-rueda" }, dibujarDetalle(a, G.paso, opcionesDeAvance(p.id)))];
  }
  const item = j.items.find((x) => x.clave === G.item), texto = p.pasos[G.paso - 1] ?? "";
  return [el("header", { className: "gestor-punta gestor-resolver" }, el("div", {}, el("h3", { textContent: item ? pide(j, item) : `Paso ${G.paso}` }), el("p", { textContent: `${titular(p.titulo)}, paso ${G.paso}: ${texto}` })),
    el("div", { className: "gestor-acciones" }, boton("Ver el plan", () => abrirPlan(p.id, G.paso), { className: "pildora" }),
      G.ses && G.ses !== "martita" ? boton("Ver la conversación", () => { G.der = "sesion"; G.tab = "chat"; pintar(); }, { className: "pildora" }) : "")),
  el("div", { className: "gestor-rueda" }, dibujarDentro(a, G.paso, opcionesDeAvance(p.id)))];
}

export function pintar() {
  const m = $("martita");
  if (!m || !$("gestor-lado")) return;
  const si = abierto();
  m.classList.toggle("gestor", si);
  for (const id of ["gestor-barra", "gestor-abajo", "gestor-lado"]) $(id).hidden = !si;
  if (!si) { // nada de tus planes queda en la página al cerrarlo (o al salir de tu cuenta)
    for (const id of ["gestor-lado", "gestor-sesion", "gestor-detalle"]) $(id).replaceChildren();
    $("gestor-sesion").hidden = $("gestor-detalle").hidden = true;
    return;
  }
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
  if (j.actual !== G.plan) { G.plan = j.actual; G.paso = null; }
  if (j.actual && !G.paso) G.paso = j.va[j.planes.findIndex((p) => p.id === j.actual)]?.actual?.numero ?? null;
  // En computador la bandeja abre el primer pendiente.
  if (G.forma === "bandeja" && !G.item && G.der !== "sesion" && j.items.length && j.va.every(Boolean) && ancho()) { G.item = j.items[0].clave; const ver = G.ver; elegirItem(j.items[0]); G.ver = ver; j = junta(); }
  if (G.der === "sesion" && G.ses && G.ses !== "martita" && !G.abiertas.includes(G.ses)) G.abiertas = [...G.abiertas, G.ses].slice(-5);
  const a = j.actual ? avanceDelPlan(j.actual) : null;
  const der = G.forma === "bandeja" && !G.item && G.der !== "martita" ? "martita" : G.der;
  m.dataset.forma = G.forma;
  m.dataset.ver = PANELES[G.forma].some(([k]) => k === G.ver) ? G.ver : PARTE[G.forma];
  m.dataset.der = der;
  m.classList.toggle("sin-chat", G.sinChat && G.forma === "mesa");
  $("gestor-sesion").hidden = der !== "sesion";
  $("gestor-detalle").hidden = !(G.forma === "sesion" || der === "paso");
  for (const b of $("gestor-barra").querySelectorAll("[data-forma]")) b.setAttribute("aria-pressed", String(b.dataset.forma === G.forma));
  $("gestor-barra").querySelector(".gestor-ver-chat").hidden = !(G.sinChat && G.forma === "mesa");
  if (G.forma === "mesa") { botonDeEsconder(); }

  const minuto = Math.floor(Date.now() / 60e3), comun = [G.forma, j.actual, G.paso, G.ses, der, G.tab, G.abiertas, j.leyendo, j.falla];
  const sesiones = j.sesiones.map((s) => [s.clave, s.estado, s.hasta, j.titulo(s), lugarDicho(j, s)]);
  const planes = j.planes.map((p, i) => [p.id, p.titulo, p.pasos, j.va[i]]);
  poner("gestor-lado", [comun, G.item, sesiones, planes, j.items, a?.pasos.map((p) => p.estado), minuto],
    () => (G.forma === "mesa" ? ladoMesa(j) : G.forma === "sesion" ? ladoSesion(j, a) : ladoBandeja(j)));
  if (der === "sesion") {
    const s = j.sesiones.find((x) => x.clave === G.ses);
    poner("gestor-sesion", [comun, s?.encargos.map((e) => [e, j.unidos.size]), s && lugarDicho(j, s), minuto], () => panelSesion(j));
  }
  if (!$("gestor-detalle").hidden) poner("gestor-detalle", [comun, G.item, a?.pasos[G.paso - 1], a?.comenzar, j.ocupado, minuto], () => panelPaso(j, a));
  poner("gestor-abajo", [G.forma, m.dataset.ver], () => PANELES[G.forma].map(([k, t]) => {
    const b = marcar(el("button", { type: "button", onclick: () => { G.ver = k; G.sinChat = false; pintar(); } }, dibujo(ICONO_DE_PANEL[t]), t), `ver:${k}`);
    b.setAttribute("aria-pressed", String(m.dataset.ver === k));
    return b;
  }));
}
// En Mesa, lo de la derecha se puede esconder: un botón en la punta de la conversación y de la sesión.
function botonDeEsconder() {
  for (const caja of [document.querySelector("#martita .chat-cuerpo"), $("gestor-sesion")]) {
    if (!caja.querySelector(":scope > .gestor-esconder")) caja.prepend(el("button", { type: "button", className: "gestor-esconder", ariaLabel: "Esconder el chat", title: "Esconder el chat", onclick: () => { G.sinChat = true; pintar(); } }, dibujo("fallo")));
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
  const ir = (x) => {
    d.close();
    if (x.tipo === "sesion") return verSesion(x.sesion);
    abrirPlan(x.plan, x.paso ?? null);
  };
  const filtrar = (t) => {
    const van = buscarEn(t, j);
    lista.replaceChildren(...(van.length ? van.map((x) => el("li", {}, el("button", { type: "button", onclick: () => ir(x) }, dibujo(x.tipo === "plan" ? "plan" : x.tipo === "paso" ? "tarea" : "chat"),
      el("b", { textContent: x.tipo === "plan" ? titular(x.que) : x.que }), nota(x.tipo === "paso" ? `Paso ${x.paso}` : x.dice))))
      : [el("li", { className: "gestor-vacio", textContent: "Nada con ese nombre. Prueba con otra palabra." })]));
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
    G.paso = Number(n);
    G.plan = id;
    abrirPlanDelGestor(id, Number(n));
    refrescarGestor();
  }, { className: "principal", disabled: !con.length });
  d = ventana("Asignar a un plan", con.length ? elegir : el("p", { textContent: "No hay planes con pasos por hacer." }), si);
}
