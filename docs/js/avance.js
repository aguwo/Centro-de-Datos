// Paso 309: dibuja la vista «Pasos» de un plan (plan.js). Qué dice sale de avance-datos.js.
// Paso 313: un solo diseño. Mientras se planea, las mismas tarjetas dicen «Por hacer», sin contador, «Te toca» ni sesiones. Las
// ideas y sus motivos no van aquí: están en «Documento».
// Lo que abre algo se toca entero (el título es el enlace y su ::after cubre la tarjeta); lo que hace algo tiene su botón,
// y hay un solo botón principal. Todo el texto de afuera va con textContent.
import { comandosDe, reiniciosDe } from "./cosas.js";
import { conToque } from "./toques.js";
import { filaDeComando } from "./pendientes.js"; // paso 352
import { el } from "./base.js";
import { porLanzar, porPartirSolo, suyaDicha } from "./avance-datos.js";
import { ESTADO } from "./estados.js";
import { partirPaso } from "./plan-datos.js";
import { iconoClaude } from "./dibujos.js";
import { claveDeSesion } from "./gestor-datos.js";
import { nombreDeModelo } from "./conversacion-datos.js";
import { enlacePr } from "./github.js";
import { cuando, textoReintentar, alRenovarse, estadoVisto } from "./encargos-datos.js";
import { tituloDeEncargo, resumenDeEncargo, resumenDeResultado } from "./tarjetas-datos.js";

const DIBUJOS = {
  nota: "M6 3.5h8l4.5 4.5v12.5H6zM14 3.5V8h4.5M9 13h6M9 16.5h4",
  imagen: "M5 5h14a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5v-11A1.5 1.5 0 0 1 5 5zM4 16l5-4.5 4 3.5 2.5-2 4.5 4M15.5 9v.01",
  listo: "m5 12.5 4.5 4.5L19 7.5", curso: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.5a4.5 4.5 0 0 1 0 9zM14 10v4", toca: "M12 4v10M12 19.2v.1", fallo: "m6 6 12 12M18 6 6 18",
  falta: "M12 4.5a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15", hacer: "M12 4.5a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15", nose: "M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 18.5v.1", nohace: "M6 12h12",
  abre: "M8 16 17 7M9.5 7H17v7.5", baja: "m6 9 6 6 6-6",
  busca: "M11 4.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM16 16l4 4", mas: "M12 5v14M5 12h14", lapiz: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  chat: "M20 12a7.5 7.5 0 0 1-11 6.6L4 20l1.4-4.5A7.5 7.5 0 1 1 20 12z", plan: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  tarea: "M5 4h14v16H5zM8.5 12l2.5 2.5 4.5-5", info: "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 11v5M12 8v.01",
  atras: "m14.5 6-6 6 6 6",
  sigue: "M8 5.5 18 12 8 18.5z", prep: "M12 4.5a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15", panel: "M6 5h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM15 5v14", voz: "M4 9.5v5h3.5L12 19V5L7.500 9.5zM15.500 9a4 4 0 0 1 0 6",
  detener: "M8 8h8v8H8z",
  dos: "M6.5 5h11a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3zM12 5v14",
};
export function dibujo(nombre, clase = "") {
  const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("aria-hidden", "true");
  s.setAttribute("class", `avance-dibujo d-${nombre}${clase ? ` ${clase}` : ""}`);
  p.setAttribute("d", DIBUJOS[nombre]);
  s.append(p);
  return s;
}

const oculto = (textContent) => el("span", { className: "plan-oculto", textContent });
const estado = (tono, texto) => el("span", { className: `avance-estado t-${tono}` }, dibujo(tono), texto);
const vaA = (texto) => el("span", { className: "avance-va", ariaHidden: "true" }, texto, dibujo("abre"));
const afuera = (href, props = {}) => el("a", { href, target: "_blank", rel: "noopener noreferrer", ...props });

const SESION = Object.fromEntries(Object.entries({ curso: "curso", listo: "listo", espera: "toca", fallo: "fallo", perdido: "fallo", duda: "nose" }).map(([k, tono]) => [k, [tono, ESTADO[k].nombre]]));
const SUB = { curso: "curso", listo: "listo", medias: "fallo", nose: "nose" };
// Cómo se dibuja y se nombra una sesión; con duda o cortada, el nombre lo pone estadoVisto.
const vistaDe = (e) => [(SESION[e.estado] ?? SESION.perdido)[0], estadoVisto(e).nombre ?? SESION.perdido[1]];

// Qué hace o hizo la sesión, con lo que se sabe: lo que se le pidió y sus sub sesiones, o su respuesta.
function frase(e) {
  if (e.estado === "curso") {
    const sub = e.subs?.find((s) => s.nombreEstado === "Trabajando");
    return `${resumenDeEncargo(e)}${sub ? ` Ahora: ${sub.nombre}.` : ""}`;
  }
  if (e.estado === "duda") return e.duda.dice;
  if (e.estado === "espera") return "Empieza cuando digas «sí».";
  return e.motivo || resumenDeResultado(e.resultado).resumen || "No dejó resultado.";
}

// Un desplegable que se acuerda de cómo lo dejaste. abierto: cómo parte.
function pliegue(o, k, clase, resumen, abierto, ...hijos) {
  const d = el("details", { className: clase, open: o.abiertos.get(k) ?? abierto }, resumen, ...hijos);
  d.addEventListener("toggle", () => o.abiertos.set(k, d.open));
  return d;
}

// n: el paso donde va (un encargo puede salir en varios: los id llevan el paso).
function tarjeta(o, e, n) {
  const [tono, nombre] = vistaDe(e), titulo = tituloDeEncargo(e), id = `av-${n}-${e.id}`;
  // Paso 328: en el gestor, tocar un encargo abre su sesión al lado (ahí está «Abrir en Claude»).
  const enlace = o.verSesion ? el("button", { type: "button", id, className: "avance-todo", textContent: titulo, onclick: () => o.verSesion(e) })
    : e.estado === "espera" ? el("button", { type: "button", id, className: "avance-todo", textContent: titulo, onclick: o.alChat })
    : e.enlace ? afuera(e.enlace, { id, className: "avance-todo" }) : null;
  if (e.enlace && e.estado !== "espera" && !o.verSesion) enlace.append(titulo, oculto(", abrir en Claude"));
  const x = el("li", { className: `avance-sesion${enlace ? " entera" : ""} b-${tono}` },
    el("div", { className: "avance-punta" }, enlace ? el("span", {}, enlace) : el("b", { textContent: titulo }), enlace ? vaA(o.verSesion ? "Sesión" : e.estado === "espera" ? "Tarjeta" : "Claude") : ""),
    el("div", { className: "avance-datos" }, estado(tono, nombre), el("span", { textContent: e.sesion }),
      e.hasta ?? e.desde ? el("time", { dateTime: e.hasta ?? e.desde, textContent: cuando(e.hasta ?? e.desde) }) : ""),
    el("p", { textContent: frase(e) }));
  if (e.subs?.length) {
    const cuantas = Math.max(e.cuantas ?? 0, e.subs.length);
    x.append(pliegue(o, `avance/subs ${n} ${e.id}`, "avance-encima", el("summary", { id: `av-subs-${n}-${e.id}` }, `Subagentes (${cuantas})`, dibujo("baja")), false,
      el("ul", { className: "avance-subs" }, ...e.subs.map((s) => el("li", {}, el("b", { textContent: s.nombre }),
        el("div", { className: "avance-datos" }, estado(SUB[s.tono === "bien" ? "listo" : s.tono === "acento" ? "curso" : s.tono === "aviso" ? "nose" : "medias"], s.nombreEstado), el("span", { textContent: [s.tipo, s.hora].filter(Boolean).join(" · ") })))))));
  }
  // En la cadena de reintentos el botón va solo en el último: aquí están todos juntos.
  if (["fallo", "perdido"].includes(e.estado) && ["si", "pidiendo"].includes(e.reintento) && (e.reintentarId ?? e.id) === e.id) {
    x.append(botonReintentar(o, { id: e.id, pidiendo: e.reintento === "pidiendo", renueva: e.renueva > Date.now() ? e.renueva : null, programado: e.programado }, `av-re-${n}-${e.id}`, "avance-encima"));
  }
  return x;
}

function botonReintentar(o, t, id, clase) {
  const boton = el("button", { type: "button", id, className: `avance-boton ${clase}`, disabled: t.pidiendo || !o.reintentar,
    textContent: t.pidiendo ? "Reintentando…" : textoReintentar(t.renueva, undefined, t.programado) });
  if (!t.pidiendo && o.reintentar) conToque(boton, `${o.plan}:re:${t.id}`, { dice: "Reintentando…", chat: true, trabajo: () => o.reintentar(t.id, t) });
  if (!t.pidiendo && o.reintentar) alRenovarse(boton, t.renueva, t.programado);
  return boton;
}

// Paso 330: lo que confirma él se marca aquí mismo.
function botonMarcar(o, n, id, clase) {
  const boton = el("button", { type: "button", id, className: `avance-boton ${clase}`, textContent: "Marcar como hecho", ariaLabel: `Marcar como hecho el paso ${n}` });
  return conToque(boton, `${o.plan}:${n}:hecho`, { dice: "Guardando…", trabajo: () => o.marcar(n) });
}
// Lo que te toca a ti, una línea por cosa: su comando, si es de terminal, y su «Ya lo hice». Se guarda al tiro, sin pasar por el chat.
const tusCosas = (o, p, id) => (!p.suyas?.length ? "" : el("div", { className: "avance-motivo b-toca" }, el("b", { textContent: p.suyas.length > 1 ? "Te tocan a ti" : "Te toca a ti" }),
  ...p.suyas.map((cosa, i) => {
    const { que, boton: dice } = suyaDicha(cosa), b = boton(dice, null, { id: `${id}-suya-${i}`, ariaLabel: `${dice}: ${cosa}`, disabled: !o.marcar });
    return el("div", { className: "avance-suya" }, el("p", { textContent: que }), ...comandosDe([cosa]).map(filaDeComando), conToque(b, `${o.plan}:${p.numero}:suya:${cosa}`, { dice: "Guardando…", trabajo: () => o.marcar(p.numero, cosa, p.resta) }));
  })));
// Cuándo se intentó, con qué modelo y qué pasó. Solo cuando hay algo que contar: más de una vez, o una que no pudo.
function intentos(p) {
  const van = p.encargos.filter((e) => e.estado !== "espera");
  if (van.length < 2 && !van.some((e) => e.estado === "fallo" || e.estado === "perdido")) return "";
  return el("section", {}, el("h5", { textContent: "Intentos" }), el("ul", { className: "avance-intentos" }, ...van.map((e) => {
    const [tono, nombre] = vistaDe(e);
    return el("li", { className: `b-${tono}` }, dibujo(tono),
      el("span", { textContent: e.estado === "fallo" || e.estado === "perdido" ? e.motivo || resumenDeResultado(e.resultado).resumen || nombre : nombre }),
      el("small", { textContent: [(e.hasta ?? e.desde) && cuando(e.hasta ?? e.desde), e.modelo && mayuscula(e.modelo)].filter(Boolean).join(" · ") }));
  })));
}
const mayuscula = (t) => t[0].toUpperCase() + t.slice(1);
const PALABRA = { hecho: "Hecho", falta: "Falta", nohace: "No hace falta", nose: "Sin comprobar" };
const TONO = { hecho: "listo", falta: "falta", nohace: "nohace", nose: "nose" };
const botonCambios = (o, paso, pr, id) => el("button", { type: "button", id, className: "avance-boton avance-cambios", textContent: "Ver qué cambió",
  ariaLabel: `Ver qué cambió en el PR #${pr}`, onclick: () => o.cambios(paso, pr) });
function requisito(o, paso, r) {
  const linea = (...x) => el("div", {}, ...x);
  if (r.id === "unido" && r.prs.length) {
    return el("li", { className: `b-${TONO[r.estado]}` }, dibujo(TONO[r.estado]), linea(el("b", { textContent: r.nombre }), el("small", { textContent: PALABRA[r.estado] }),
      el("ul", { className: "avance-prs" }, ...r.prs.map((p) => el("li", { className: "entera" },
        afuera(enlacePr(p.n), { id: `av-pr-${paso}-${p.n}`, className: "avance-todo", textContent: `Ver PR #${p.n}` }),
        el("small", { textContent: p.estado === "unido" ? "Unido" : p.estado === "abierto" ? "Abierto" : p.estado === "cerrado" ? "Cerrado sin unir" : "Sin comprobar" }),
        o.cambios && p.estado !== "cerrado" ? botonCambios(o, paso, p.n, `av-ver-${paso}-${p.n}`) : "")))));
  }
  return el("li", { className: `b-${TONO[r.estado]}` }, dibujo(TONO[r.estado]), linea(el("b", { textContent: r.nombre }), el("small", { textContent: r.cuando ? `${PALABRA[r.estado]} · ${cuando(r.cuando)}` : PALABRA[r.estado] })));
}

// Lo que dice un paso: su estado con el nombre de siempre. «Listo para seguir» es el que se puede comenzar de un toque.
function estadoDelPaso(p, sigue) {
  if (p.numero === sigue) return "sigue";
  if (p.estado === "falta" && !p.encargos.length && !p.dicho) return "hacer";
  return p.estado;
}
const bola = (p, k) => el("span", { className: "avance-bola", ariaHidden: "true" }, k === "listo" || k === "fallo" ? dibujo(k) : String(p.numero));
const boton = (textContent, onclick, extra = {}) => el("button", { type: "button", textContent, onclick, ...extra, className: `avance-boton${extra.className ? ` ${extra.className}` : ""}` });
// Un botón que no se puede tocar dos veces.
const unaVez = (o, texto, hacer, extra, dice = "Pidiendo…") => conToque(boton(texto, null, extra), `${o.plan}:${extra.id}`, { dice, chat: true, trabajo: hacer });
const botones = (...x) => (x.some(Boolean) ? el("div", { className: "avance-botones" }, ...x.filter(Boolean)) : "");

// Paso 362: un reinicio se le pide a Martita, que pide tu «sí» si hace falta. El servicio sale de la tabla cerrada.
const botonesReiniciar = (o, t, id, principal) => (o.enviar ? reiniciosDe(t.quedan).map((s, i) =>
  unaVez(o, `Reiniciar ${s}`, () => o.enviar(`Corre en el servidor: systemctl restart ${s}.service`), { id: `${id}-${s}`, className: principal && !i ? "principal" : "", disabled: o.ocupado })) : []);
// El botón de algo que te toca (el mismo en la lista de arriba, en el paso y en el detalle). id: para no repetirlos.
function accion(o, t, id, principal) {
  const clase = principal ? "principal" : "";
  if (t.tipo === "si") return boton("Ver la tarjeta", o.alChat, { id, className: clase });
  // Paso 320: el toque pide la tarjeta de ese PR en el chat; se une recién con tu «sí» ahí.
  if (t.sinComprobar) return boton("Sin comprobar", null, { id, className: clase, disabled: true });
  if (t.tipo === "unir") return unaVez(o, "Unir", () => o.unir(t.pr), { id, className: clase, ariaLabel: `Unir el PR #${t.pr}`, disabled: o.ocupado || !o.unir }, "Comprobando…");
  if (t.marcar && o.marcar) return botonMarcar(o, t.paso, id, clase);
  if (t.tipo === "reintentar") return botonReintentar(o, t, id, clase);
  if (t.comenzar && o.comenzar) return unaVez(o, t.boton, () => o.comenzar(t.paso), { id, className: clase, disabled: o.ocupado });
  return unaVez(o, t.boton, () => o.enviar(`Para el paso ${t.paso} del plan «${o.nombre}», ${t.pedido}.`), { id, className: clase, disabled: o.ocupado });
}
// Por qué no pudo: lo anotado en el plan o lo que dijo la sesión.
const queFallo = (p) => { const e = p.encargos.find((x) => x.estado === "fallo" || x.estado === "perdido"); return p.motivo || e?.motivo || resumenDeResultado(e?.resultado).resumen || ""; };

// La caja de arriba del paso: qué pasó, el PR listo o lo que se espera de ti.
function motivo(o, p, id, principal) {
  const t = p.toca;
  if (p.estado === "fallo" || t?.tipo === "reintentar") {
    return el("div", { className: "avance-motivo b-fallo" }, el("b", { textContent: "Qué pasó" }),
      el("p", { textContent: queFallo(p) || "No quedó anotado por qué." }),
      botones(t?.tipo === "reintentar" ? botonReintentar(o, t, `${id}-re`, principal ? "principal" : "") : "",
        o.cambiar ? boton("Cambiar algo antes", () => o.cambiar(p.numero), { id: `${id}-cambiar` }) : ""));
  }
  // Lo que marcas tú va con su botón, abajo; lo tuyo de a una, en tusCosas.
  if (!t || t.marcar || t.tipo === "hacer" || (p.suyas?.length && (!t.pedido || t.pedido.startsWith("márcalo")) && t.tipo === "pedir")) return "";
  if (t.tipo === "unir") {
    return el("div", { className: "avance-motivo b-toca" }, el("b", { textContent: t.sinComprobar ? t.que : `PR #${t.pr}, listo para unir` }), el("p", { textContent: t.por }),
      botones(accion(o, t, `${id}-unir`, principal), o.cambios ? botonCambios(o, p.numero, t.pr, `${id}-cambios`) : "", afuera(enlacePr(t.pr), { textContent: "Ver en GitHub" })));
  }
  const hacer = t.tipo === "reiniciar" ? botonesReiniciar(o, t, `${id}-toca`, principal) : [accion(o, t, `${id}-toca`, principal)];
  return el("div", { className: "avance-motivo b-toca" }, el("b", { textContent: t.que }), el("p", { textContent: t.por }), ...comandosDe(t.quedan).map(filaDeComando), botones(...hacer));
}
const seccionDe = (titulo, ...x) => el("section", {}, el("h5", { textContent: titulo }), ...x);
function lineaDeSesion(o, e, n) {
  const [tono, nombre] = vistaDe(e), titulo = tituloDeEncargo(e), id = `av-${n}-${e.id}`;
  const abre = o.verSesion ? () => o.verSesion(e) : null;
  return el("li", { className: `avance-linea b-${tono}${abre ? " entera" : ""}` }, dibujo("chat"),
    el("div", {}, abre ? el("button", { type: "button", id, className: "avance-todo", textContent: titulo, onclick: abre }) : el("b", { textContent: titulo }),
      el("small", { textContent: [e.modelo && mayuscula(e.modelo), (e.hasta ?? e.desde) && cuando(e.hasta ?? e.desde)].filter(Boolean).join(" · ") })),
    el("span", { className: `avance-estado t-${tono}`, textContent: nombre }));
}
const punto = (tono, texto) => el("p", { className: `avance-chk b-${tono}` }, dibujo(tono), el("span", { textContent: texto }));

// Lo que hay al abrir un paso: el detalle y lo que consta de él. destacado: sus botones ya van a la vista.
function dentro(o, p, detalle, destacado, id = `av-d-${p.numero}`) {
  const termina = p.hitos.length ? p.hitos.map((h) => h.texto).join("; ") : o.aMano ? "lo confirmas tú" : "PR unido y publicado";
  // Lo que ya se ve abajo con su botón, o en «Le queda a Claude Code», no se repite aquí.
  const reqs = p.requisitos.filter((r) => r.estado !== "falta" || !(p.suyas?.includes(r.nombre) || p.pendientes?.includes(r.nombre)));
  const hacer = [];
  if (!destacado) {
    if (p.marcar && o.marcar) hacer.push(botonMarcar(o, p.numero, `${id}-hecho`, ""));
    if (o.lanzar && o.puedeLanzar?.(p.numero)) hacer.push(unaVez(o, "Lanzar una sesión", () => o.lanzar(p.numero), { id: `${id}-lanzar`, disabled: o.ocupado }));
    const solo = o.programado?.(p.numero);
    if (solo) hacer.push(unaVez(o, `Cancelar: parte solo al terminar el paso ${solo.tras}`, () => o.desprogramar(solo.id), { id: `${id}-solo`, disabled: o.ocupado }));
    else { const tras = o.partirSolo && o.puedePartirSolo?.(p.numero); if (tras) hacer.push(unaVez(o, `Partir solo al terminar el paso ${tras}`, () => o.partirSolo(p.numero), { id: `${id}-solo`, disabled: o.ocupado })); }
    if (!o.aMano && o.cambiar && p.estado === "listo") hacer.push(boton("Pedir un cambio", () => o.cambiar(p.numero, "terminado"), { id: `${id}-pedir` }));
  }
  if (o.aMano && p.estado !== "listo" && o.ayuda) hacer.push(boton("Pedir ayuda a una sesión", () => o.ayuda(p.numero), { id: `${id}-ayuda`, disabled: o.ocupado }));
  return el("div", { className: "avance-dentro" },
    detalle ? el("p", { className: "avance-detalle", textContent: detalle }) : "",
    o.aMano || !p.encargos.length ? "" : seccionDe("Sesiones de este paso", el("ul", { className: "avance-lineas" }, ...p.encargos.map((e) => lineaDeSesion(o, e, p.numero)))),
    intentos(p),
    el("div", {}, punto(p.estado === "listo" ? "listo" : "hacer", `Se da por terminado cuando: ${termina}.`),
      reqs.length ? el("ul", { className: "avance-lista" }, ...reqs.map((r) => requisito(o, p.numero, r))) : ""),
    botones(...hacer));
}

// Lo que se ve del paso en curso sin abrirlo: desde cuándo, con qué modelo y sus subagentes. El «último movimiento» lo pone
// el gestor en su hueco (sale de la conversación guardada; sin ella no se muestra nada).
function enMarcha(e) {
  const desde = e.desde && new Date(e.desde).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const subs = Math.max(e.cuantas ?? 0, e.subs?.length ?? 0), modelo = nombreDeModelo(e.modelo);
  const dato = [desde && `Desde las ${desde}`, modelo, subs && `${subs} ${subs === 1 ? "subagente" : "subagentes"}`].filter(Boolean).join(" · ");
  const mov = el("small", { className: "avance-mov", hidden: true });
  Object.assign(mov.dataset, { sesion: claveDeSesion(e), desde: e.desde ?? "" });
  return [dato ? el("small", { textContent: dato }) : "", mov];
}
// Los botones del paso destacado, a la vista aunque esté cerrado. principal: si es el único botón lleno de la lista.
const queFalta = (p) => (p.pendientes?.length ? el("p", { className: "avance-pendiente" }, el("b", { textContent: "Le queda a Claude Code: " }), p.pendientes.join("; ")) : "");
function acciones(o, p, k, principal) {
  const id = `av-a-${p.numero}`, clase = principal ? "principal" : "";
  if (k === "curso") {
    const e = p.encargos.find((x) => x.estado === "curso");
    if (!e) return "";
    return el("div", { className: "avance-acciones" }, botones(
      o.verSesion ? boton("Ver la sesión", () => o.verSesion(e), { id: `${id}-ver`, className: clase }) : "",
      e.enlace ? el("a", { id: `${id}-claude`, className: "avance-claude", href: e.enlace, target: "_blank", rel: "noopener noreferrer", ariaLabel: "Abrir en Claude", title: "Abrir en Claude" }, iconoClaude()) : ""));
  }
  if (k === "sigue") {
    const c = o.comenzarDe, solo = o.programado?.(p.numero);
    // Con algo tuyo además del trabajo, las dos cosas: lo que te toca y «Seguir».
    return el("div", { className: "avance-acciones" }, p.toca ? motivo(o, p, id, false) : "", tusCosas(o, p, id), queFalta(p), botones(
      solo ? unaVez(o, "Cancelar: está por partir solo", () => o.desprogramar(solo.id), { id: `${id}-solo`, disabled: o.ocupado }) : unaVez(o, c.seguir ? "Seguir" : "Comenzar", () => o.comenzar(c.numero), { id: "av-comenzar", className: "principal", disabled: o.ocupado || !o.comenzar }),
      o.cambiar ? boton("Pedir un cambio", () => o.cambiar(p.numero, "empezar"), { id: `${id}-cambiar` }) : ""),
      el("small", { className: "avance-nota", textContent: (o.ocupado && o.porQue) || "No parte hasta que digas «sí» en el chat." }));
  }
  const caja = motivo(o, p, id, principal);
  const marcar = p.marcar && o.marcar && !p.suyas?.length ? botonMarcar(o, p.numero, `${id}-hecho`, caja && !p.toca?.marcar ? "" : clase) : "";
  // Con trabajo pendiente y sin «Comenzar» a la vista (hay algo tuyo antes, u otro paso en marcha), igual se dice qué falta.
  const falta = queFalta(p), tuyas = tusCosas(o, p, id), espera = caja && o.ocupado && o.porQue && ["unir", "pedir", "reiniciar"].includes(p.toca?.tipo);
  return caja || marcar || falta || tuyas ? el("div", { className: "avance-acciones" }, caja, tuyas, falta, botones(marcar), espera ? el("small", { className: "avance-nota", textContent: o.porQue }) : "") : "";
}

function paso(o, p) {
  const cerrado = !o.aprobado; // mientras se planea no hay nada que abrir
  const k = estadoDelPaso(p, o.comenzarDe?.numero), e = ESTADO[k], destacado = ["curso", "sigue", "toca", "fallo"].includes(k);
  const { titulo, detalle } = partirPaso(p.texto), enCurso = k === "curso" && p.encargos.find((x) => x.estado === "curso");
  // Ir en orden no se avisa: solo cuando espera a uno que no es el de justo antes.
  const espera = p.espera && p.espera !== p.numero - 1 ? `Espera al paso ${p.espera}` : "";
  const resumen = el(cerrado ? "div" : "summary", { id: `av-paso-${p.numero}`, className: "avance-cabeza" }, bola(p, k),
    el("h4", {}, el("span", { textContent: titulo }), ...(enCurso ? enMarcha(enCurso) : []),
      espera ? el("small", { className: "avance-espera", textContent: espera }) : "",
      cerrado && detalle ? el("small", { textContent: detalle }) : "",
      cerrado && p.hitos.length ? el("small", { className: "avance-hito", textContent: `Termina con: ${p.hitos.map((h) => h.texto).join("; ")}.` }) : ""),
    cerrado || k === "hacer" || k === "listo" ? el("span") : el("span", { className: `avance-estado t-${k}` }, dibujo(e.dibujo), e.nombre),
    cerrado ? el("span") : dibujo("baja"));
  const li = el("li", { className: `avance-paso b-${k}${destacado && !cerrado ? " destacado" : ""}` });
  li.dataset.paso = p.numero;
  if (cerrado) {
    resumen.tabIndex = -1; // recibe el foco al llegar
    li.append(resumen);
  } else {
    const d = pliegue(o, `avance/paso ${p.texto}`, "", resumen, false, dentro(o, p, detalle, destacado));
    d.name = `avance ${o.nombre}`; // uno abierto a la vez
    li.append(d, destacado || p.pendientes?.length || p.suyas?.length ? acciones(o, p, k, p.numero === o.principal) : "");
  }
  return o.nuevo(li, p.texto);
}

// Los terminados van juntos en una línea que se abre (salvo que sea uno solo o ya esté todo hecho).
function pasos(o, a) {
  const hechos = o.aprobado ? a.pasos.filter((p) => p.estado === "listo").length : 0, juntos = hechos > 1 && hechos < a.pasos.length;
  const filas = a.pasos.map((p) => paso(o, p));
  if (juntos) {
    const abierto = !!o.abiertos.get("avance/hechos");
    const listos = filas.filter((li) => li.classList.contains("b-listo"));
    for (const li of listos) li.hidden = !abierto;
    const b = el("button", { type: "button", id: "av-hechos", className: "avance-cabeza", ariaExpanded: String(abierto) },
      el("span", { className: "avance-bola", ariaHidden: "true" }, dibujo("listo")), el("span", { textContent: `${hechos} pasos terminados` }), dibujo("baja"));
    b.onclick = () => {
      const si = b.getAttribute("aria-expanded") !== "true";
      o.abiertos.set("avance/hechos", si);
      b.setAttribute("aria-expanded", String(si));
      for (const li of listos) li.hidden = !si;
    };
    filas.unshift(el("li", { className: "avance-paso avance-hechos b-listo" }, b));
  }
  return [el("h4", { className: "plan-oculto", textContent: "Los pasos" }), el("ol", { className: "avance-pasos" }, ...filas)];
}

// a: preparacionDe(…), o avanceDe(…) más aprobado, falla y sinGitHub.
// o: { nombre, ocupado, abiertos, alChat, enviar, reintentar, unir, cambios, comenzar, lanzar, cambiar, marcar, ayuda, verSesion, nuevo }
export function dibujarAvance(a, o) {
  // El único botón lleno: comenzar o, si algo te toca, lo primero que se puede hacer.
  const primero = (a.teToca ?? []).find((t) => (t.tipo === "reintentar" ? !t.renueva && !t.pidiendo : t.tipo === "unir" ? !o.ocupado && !!o.unir : true));
  const principal = a.comenzar?.numero ?? primero?.paso ?? a.pasos.find((p) => p.estado === "curso")?.numero;
  o = { ...o, aMano: a.aMano, aprobado: !!a.aprobado, puedeLanzar: (n) => porLanzar(a, n), puedePartirSolo: (n) => porPartirSolo(a, n), comenzarDe: a.comenzar ?? null, principal };
  const avisar = (texto) => (texto ? el("p", { className: "avance-aviso", role: "status", textContent: texto }) : "");
  if (!a.aprobado) return el("div", { className: "plan-avance" }, avisar(a.falla && "No pude leer los encargos de este plan: puede que algún paso ya haya partido."), ...pasos(o, a));
  const aviso = [a.falla && "No pude leer los encargos de este plan.", a.sinGitHub && "No pude consultar GitHub: algunos datos quedan sin comprobar o pueden estar atrasados."].filter(Boolean).join(" ");
  return el("div", { className: "plan-avance" },
    avisar(aviso),
    ...pasos(o, a),
    a.sueltos.length ? el("section", {}, el("h4", { textContent: "Del plan, sin paso" }), el("ul", { className: "avance-sesiones" }, ...a.sueltos.map((e) => tarjeta(o, e, 0)))) : "");
}
