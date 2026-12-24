// Paso 309: dibuja la vista «Pasos» de un plan (plan.js). Qué dice sale de avance-datos.js.
// Paso 313: un solo diseño. Mientras se planea, las mismas tarjetas dicen «Por hacer», sin contador, «Te toca» ni sesiones. Las
// ideas y sus motivos no van aquí: están en «Documento».
// Lo que abre algo se toca entero (el título es el enlace y su ::after cubre la tarjeta); lo que hace algo tiene su botón,
// y hay un solo botón principal. Todo el texto de afuera va con textContent.
import { el } from "./base.js";
import { ESTADOS_PASO } from "./avance-datos.js";
import { enlacePr } from "./github.js";
import { cuando, textoReintentar, alRenovarse } from "./encargos-datos.js";
import { tituloDeEncargo, resumenDeEncargo, resumenDeResultado } from "./tarjetas-datos.js";

const DIBUJOS = {
  listo: "m5 12.5 4.5 4.5L19 7.5", curso: "M12 3a9 9 0 1 1-8.5 6M12 7.5V12l3 2", toca: "M12 4v10M12 19.2v.1", fallo: "m6 6 12 12M18 6 6 18",
  falta: "M12 4.5a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15", hacer: "M12 4.5a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15", nose: "M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 18.5v.1", nohace: "M6 12h12",
  abre: "M8 16 17 7M9.5 7H17v7.5", baja: "m6 9 6 6 6-6",
  busca: "M11 4.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM16 16l4 4", mas: "M12 5v14M5 12h14", lapiz: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  chat: "M20 12a7.5 7.5 0 0 1-11 6.6L4 20l1.4-4.5A7.5 7.5 0 1 1 20 12z", plan: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  tarea: "M5 4h14v16H5zM8.5 12l2.5 2.5 4.5-5", info: "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 11v5M12 8v.01",
  bandeja: "M4 13l2.5-8h11L20 13v6H4zM4 13h5l1.5 2.5h3L15 13h5",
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

const SESION = { curso: ["curso", "En curso"], listo: ["listo", "Ya trabajó"], espera: ["toca", "Espera tu «sí»"], fallo: ["fallo", "No pudo"], perdido: ["fallo", "Sin noticias"] };
const SUB = { curso: "curso", listo: "listo", medias: "fallo" };

// Qué hace o hizo la sesión, con lo que se sabe: lo que se le pidió y sus sub sesiones, o su respuesta.
function frase(e) {
  if (e.estado === "curso") {
    const sub = e.subs?.find((s) => s.nombreEstado === "Trabajando");
    return `${resumenDeEncargo(e)}${sub ? ` Ahora: ${sub.nombre}.` : ""}`;
  }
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
  const [tono, nombre] = SESION[e.estado] ?? SESION.perdido, titulo = tituloDeEncargo(e), id = `av-${n}-${e.id}`;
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
    x.append(pliegue(o, `avance/subs ${n} ${e.id}`, "avance-encima", el("summary", { id: `av-subs-${n}-${e.id}` }, `Sub sesiones (${cuantas})`, dibujo("baja")), false,
      el("ul", { className: "avance-subs" }, ...e.subs.map((s) => el("li", {}, el("b", { textContent: s.nombre }),
        el("div", { className: "avance-datos" }, estado(SUB[s.tono === "bien" ? "listo" : s.tono === "acento" ? "curso" : "medias"], s.nombreEstado), el("span", { textContent: [s.tipo, s.hora].filter(Boolean).join(" · ") })))))));
  }
  // En la cadena de reintentos el botón va solo en el último: aquí están todos juntos.
  if (["fallo", "perdido"].includes(e.estado) && ["si", "pidiendo"].includes(e.reintento) && (e.reintentarId ?? e.id) === e.id) {
    x.append(botonReintentar(o, { id: e.id, pidiendo: e.reintento === "pidiendo", renueva: e.renueva > Date.now() ? e.renueva : null }, `av-re-${n}-${e.id}`, "avance-encima"));
  }
  return x;
}

function botonReintentar(o, t, id, clase) {
  const boton = el("button", { type: "button", id, className: `avance-boton ${clase}`, disabled: t.pidiendo || !!t.renueva || !o.reintentar,
    textContent: t.pidiendo ? "Reintentando…" : textoReintentar(t.renueva) });
  boton.onclick = () => { boton.disabled = true; o.reintentar(t.id); };
  if (!t.pidiendo && o.reintentar) alRenovarse(boton, t.renueva);
  return boton;
}

// Paso 330: lo que confirma él se marca aquí mismo.
function botonMarcar(o, n, id, clase) {
  const boton = el("button", { type: "button", id, className: `avance-boton ${clase}`, textContent: "Marcar como hecho", ariaLabel: `Marcar como hecho el paso ${n}` });
  boton.onclick = () => { boton.disabled = true; o.marcar(n); };
  return boton;
}
// Cuándo se intentó, con qué modelo y qué pasó. Solo cuando hay algo que contar: más de una vez, o una que no pudo.
function intentos(p) {
  const van = p.encargos.filter((e) => e.estado !== "espera");
  if (van.length < 2 && !van.some((e) => e.estado === "fallo" || e.estado === "perdido")) return "";
  return el("section", {}, el("h5", { textContent: "Intentos" }), el("ul", { className: "avance-intentos" }, ...van.map((e) => {
    const [tono, nombre] = SESION[e.estado] ?? SESION.perdido;
    return el("li", { className: `b-${tono}` }, dibujo(tono),
      el("span", { textContent: e.estado === "fallo" || e.estado === "perdido" ? e.motivo || resumenDeResultado(e.resultado).resumen || nombre : nombre }),
      el("small", { textContent: [(e.hasta ?? e.desde) && cuando(e.hasta ?? e.desde), e.modelo && mayuscula(e.modelo)].filter(Boolean).join(" · ") }));
  })));
}
const mayuscula = (t) => t[0].toUpperCase() + t.slice(1);
const PALABRA = { hecho: "Hecho", falta: "Falta", nohace: "No hace falta", nose: "Sin comprobar" };
const TONO = { hecho: "listo", falta: "falta", nohace: "nohace", nose: "nose" };
function requisito(paso, r) {
  const linea = (...x) => el("div", {}, ...x);
  if (r.id === "unido" && r.prs.length) {
    return el("li", { className: `b-${TONO[r.estado]}` }, dibujo(TONO[r.estado]), linea(el("b", { textContent: r.nombre }), el("small", { textContent: PALABRA[r.estado] }),
      el("ul", { className: "avance-prs" }, ...r.prs.map((p) => el("li", { className: "entera" },
        afuera(enlacePr(p.n), { id: `av-pr-${paso}-${p.n}`, className: "avance-todo", textContent: `Ver PR #${p.n}` }),
        el("small", { textContent: p.estado === "unido" ? "Unido" : p.estado === "abierto" ? "Abierto" : p.estado === "cerrado" ? "Cerrado sin unir" : "Sin comprobar" }))))));
  }
  return el("li", { className: `b-${TONO[r.estado]}` }, dibujo(TONO[r.estado]), linea(el("b", { textContent: r.nombre }), el("small", { textContent: PALABRA[r.estado] })));
}

// Lo que dice un paso o una sesión, con las palabras del gestor. «falta» es «Por hacer» hasta que alguien lo empieza.
const palabra = (p) => (p.estado === "curso" ? "Trabajando" : p.estado === "falta" && !p.encargos.length && !p.dicho ? ESTADOS_PASO.hacer : ESTADOS_PASO[p.estado]);
export const estadoDePasoDicho = palabra;
const tonoDe = (p) => (p.estado === "falta" && !p.encargos.length && !p.dicho ? "hacer" : p.estado);
const bola = (p) => el("span", { className: "avance-bola", ariaHidden: "true" }, ["listo", "fallo"].includes(p.estado) ? dibujo(p.estado) : String(p.numero));
const boton = (textContent, onclick, extra = {}) => el("button", { type: "button", textContent, onclick, ...extra, className: `avance-boton${extra.className ? ` ${extra.className}` : ""}` });
// Un botón que no se puede tocar dos veces.
const unaVez = (texto, hacer, extra) => { const b = boton(texto, () => { b.disabled = true; hacer(); }, extra); return b; };
const botones = (...x) => (x.some(Boolean) ? el("div", { className: "avance-botones" }, ...x.filter(Boolean)) : "");

// El botón de algo que te toca (el mismo en la lista de arriba, en el paso y en el detalle). id: para no repetirlos.
function accion(o, t, id, principal) {
  const clase = principal ? "principal" : "";
  if (t.tipo === "si") return boton("Ver la tarjeta", o.alChat, { id, className: clase });
  // Paso 320: el toque pide la tarjeta de ese PR en el chat; se une recién con tu «sí» ahí.
  if (t.tipo === "unir") return unaVez("Unir", () => o.unir(t.pr), { id, className: clase, ariaLabel: `Unir el PR #${t.pr}`, disabled: o.ocupado || !o.unir });
  if (t.marcar && o.marcar) return botonMarcar(o, t.paso, id, clase);
  if (t.tipo === "reintentar") return botonReintentar(o, t, id, clase);
  return unaVez(t.boton, () => o.enviar(`Para el paso ${t.paso} del plan «${o.nombre}», ${t.pedido}.`), { id, className: clase, disabled: o.ocupado });
}
const tituloDe = (t) => (t.tipo === "reintentar" ? `Decidir qué hacer con el paso ${t.paso}` : t.tipo === "unir" ? `Unir el PR #${t.pr}` : t.que);

// Por qué no pudo: lo anotado en el plan o lo que dijo la sesión.
const queFallo = (p) => { const e = p.encargos.find((x) => x.estado === "fallo" || x.estado === "perdido"); return p.motivo || e?.motivo || resumenDeResultado(e?.resultado).resumen || ""; };

// La caja de arriba del paso: qué pasó, el PR listo o lo que se espera de ti.
function motivo(o, p, id) {
  const t = p.toca;
  if (p.estado === "fallo" || t?.tipo === "reintentar") {
    return el("div", { className: "avance-motivo b-fallo" }, el("b", { textContent: "Qué pasó" }),
      el("p", { textContent: queFallo(p) || "No quedó anotado por qué." }),
      botones(t?.tipo === "reintentar" ? botonReintentar(o, t, `${id}-re`, "principal") : "",
        o.cambiar ? boton("Cambiar algo antes", () => o.cambiar(p.numero), { id: `${id}-cambiar` }) : ""));
  }
  if (!t || t.marcar) return ""; // lo que marcas tú va con su botón, abajo
  if (t.tipo === "unir") {
    return el("div", { className: "avance-motivo b-toca" }, el("b", { textContent: `PR #${t.pr}, listo para unir` }), el("p", { textContent: t.por }),
      botones(accion(o, t, `${id}-unir`, true), afuera(enlacePr(t.pr), { textContent: "Ver en GitHub" })));
  }
  return el("div", { className: "avance-motivo b-toca" }, el("b", { textContent: t.que }), el("p", { textContent: t.por }), botones(accion(o, t, `${id}-toca`, true)));
}
const seccionDe = (titulo, ...x) => el("section", {}, el("h5", { textContent: titulo }), ...x);
function lineaDeSesion(o, e, n) {
  const [tono, nombre] = SESION[e.estado] ?? SESION.perdido, titulo = tituloDeEncargo(e), id = `av-${n}-${e.id}`;
  const abre = o.verSesion ? () => o.verSesion(e) : null;
  return el("li", { className: `avance-linea b-${tono}${abre ? " entera" : ""}` }, dibujo("chat"),
    el("div", {}, abre ? el("button", { type: "button", id, className: "avance-todo", textContent: titulo, onclick: abre }) : el("b", { textContent: titulo }),
      el("small", { textContent: [e.modelo && mayuscula(e.modelo), (e.hasta ?? e.desde) && cuando(e.hasta ?? e.desde)].filter(Boolean).join(" · ") })),
    el("span", { className: `avance-estado t-${tono}`, textContent: e.estado === "curso" ? "Trabajando" : e.estado === "listo" ? "Terminado" : nombre }));
}
const punto = (tono, texto) => el("p", { className: `avance-chk b-${tono}` }, dibujo(tono), el("span", { textContent: texto }));

// Lo que hay dentro de un paso, en el orden del boceto. o.aprobado false: el plan todavía se está conversando.
function dentro(o, p, id = `av-d-${p.numero}`) {
  const termina = p.hitos.length ? p.hitos.map((h) => h.texto).join("; ") : o.aMano ? "lo confirmas tú" : "PR unido y publicado";
  const vivo = p.encargos.some((e) => e.estado === "curso" || e.estado === "espera");
  const hacer = [];
  if (p.marcar && o.marcar) hacer.push(botonMarcar(o, p.numero, `${id}-hecho`, "principal"));
  if (o.aMano && p.estado !== "listo" && o.ayuda) hacer.push(boton("Pedir ayuda a una sesión", () => o.ayuda(p.numero), { id: `${id}-ayuda`, disabled: o.ocupado }));
  if (!o.aMano && o.lanzar && p.estado !== "listo" && p.estado !== "fallo" && !p.toca && !vivo) hacer.push(unaVez("Lanzar una sesión", () => o.lanzar(p.numero), { id: `${id}-lanzar`, className: p.espera ? "" : "principal", disabled: o.ocupado }));
  if (!o.aMano && o.cambiar && p.estado === "listo") hacer.push(boton("Pedir un cambio", () => o.cambiar(p.numero, "terminado"), { id: `${id}-pedir` }));
  return el("div", { className: "avance-dentro" },
    motivo(o, p, id),
    o.aMano || !p.encargos.length ? "" : seccionDe("Sesiones de este paso", el("ul", { className: "avance-lineas" }, ...p.encargos.map((e) => lineaDeSesion(o, e, p.numero)))),
    intentos(p),
    el("div", {}, punto(p.estado === "listo" ? "listo" : "hacer", `Se da por terminado cuando: ${termina}.`),
      p.requisitos.length ? el("ul", { className: "avance-lista" }, ...p.requisitos.map((r) => requisito(p.numero, r))) : "",
      p.espera ? punto("curso", `Espera al paso ${p.espera}.`) : ""),
    botones(...hacer));
}

// Los pasos que empiezan abiertos: el primero que te necesita o, si ninguno, el que está en curso.
const urgente = (pasos) => (pasos.find((p) => p.estado === "toca" || p.estado === "fallo") ?? pasos.find((p) => p.estado === "curso"))?.numero;

function paso(o, p, abre) {
  const cerrado = !o.aprobado; // mientras se planea no hay nada que abrir
  const resumen = el(cerrado ? "div" : "summary", { id: `av-paso-${p.numero}`, className: "avance-cabeza" }, bola(p),
    el("h4", {}, `${p.numero}. ${p.texto}`, p.espera ? el("small", { className: "avance-espera", textContent: `Espera al paso ${p.espera}` }) : "",
      cerrado && p.hitos.length ? el("small", { className: "avance-hito", textContent: `Termina con: ${p.hitos.map((h) => h.texto).join("; ")}.` }) : ""),
    el("span", { className: `avance-estado t-${tonoDe(p)}`, textContent: palabra(p) }), cerrado ? el("span") : dibujo("baja"));
  const li = el("li", { className: `avance-paso b-${tonoDe(p)}` });
  if (cerrado) {
    resumen.tabIndex = -1; // recibe el foco al llegar
    li.append(resumen);
  } else {
    const d = pliegue(o, `avance/paso ${p.texto}`, "", resumen, p.numero === abre, dentro(o, p));
    d.name = `avance ${o.nombre}`; // uno abierto a la vez
    li.append(d);
  }
  return o.nuevo(li, p.texto);
}

const ir = (e, n) => {
  const li = e.currentTarget.closest(".plan-avance").querySelectorAll(".avance-paso")[n - 1], d = li?.querySelector("details");
  if (!li) return;
  if (d) d.open = true;
  li.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  li.querySelector(".avance-cabeza").focus({ preventScroll: true });
};
const pasos = (o, a, abre) => [el("h4", { className: "plan-oculto", textContent: "Los pasos" }), el("ol", { className: "avance-pasos" }, ...a.pasos.map((p) => paso(o, p, abre)))];

function teToca(o, a) {
  const principal = a.teToca.findIndex((t) => t.tipo === "reintentar" ? !t.renueva && !t.pidiendo : t.tipo === "unir" ? !o.ocupado && !!o.unir : true);
  return el("section", { className: "avance-toca", ariaLabel: "Te toca" }, el("h4", { textContent: "Te toca" }),
    el("ul", {}, ...a.teToca.map((t, i) => [t, i]).sort(([x], [y]) => x.paso - y.paso).map(([t, i]) => el("li", {},
      el("div", {}, el("button", { type: "button", id: `av-toca-t${t.paso}`, className: "avance-todo", textContent: t.marcar ? a.pasos[t.paso - 1].texto : tituloDe(t), onclick: (e) => ir(e, t.paso) }),
        el("p", { textContent: t.marcar ? "Este paso lo haces tú." : t.tipo === "reintentar" ? queFallo(a.pasos[t.paso - 1]) || t.por : t.por })),
      accion(o, t, `av-toca-${t.paso}`, t.tipo !== "pedir" || i === principal)))));
}

// a: preparacionDe(…), o avanceDe(…) más aprobado, falla y sinGitHub.
// o: { nombre, ocupado, abiertos, alChat, enviar, reintentar, unir, comenzar, lanzar, cambiar, marcar, ayuda, verSesion, nuevo }
export function dibujarAvance(a, o) {
  o = { ...o, aMano: a.aMano, aprobado: !!a.aprobado };
  const avisar = (texto) => (texto ? el("p", { className: "avance-aviso", role: "status", textContent: texto }) : "");
  if (!a.aprobado) return el("div", { className: "plan-avance" }, avisar(a.falla && "No pude leer los encargos de este plan: puede que algún paso ya haya partido."), ...pasos(o, a));
  const aviso = [a.falla && "No pude leer los encargos de este plan.", a.sinGitHub && "No pude consultar GitHub: algunos datos quedan sin comprobar o pueden estar atrasados."].filter(Boolean).join(" ");
  // paso 319: en espera, el paso que sigue y su botón. El toque arma la propuesta en el chat; se manda con tu «sí» en esa tarjeta.
  const c = a.comenzar && el("section", { className: "avance-toca avance-comenzar", ariaLabel: "Lo que sigue" },
    el("h4", { textContent: `Sigue el paso ${a.comenzar.numero}` }), el("ul", {}, el("li", {},
      el("div", {}, el("b", { textContent: a.comenzar.texto }), el("p", { textContent: "Martita te muestra qué va a hacer y con qué modelo. No parte hasta que digas «sí»." })),
      unaVez(`${a.comenzar.seguir ? "Seguir" : "Comenzar"} el paso ${a.comenzar.numero}`, () => o.comenzar(a.comenzar.numero), { id: "av-comenzar", className: "principal", disabled: o.ocupado || !o.comenzar }))));
  return el("div", { className: "plan-avance" },
    avisar(aviso),
    c || (a.teToca.length ? teToca(o, a) : ""),
    ...pasos(o, a, urgente(a.pasos)),
    a.sueltos.length ? el("section", {}, el("h4", { textContent: "Del plan, sin paso" }), el("ul", { className: "avance-sesiones" }, ...a.sueltos.map((e) => tarjeta(o, e, 0)))) : "");
}

// Paso 328: el detalle de un paso, a la derecha (la forma «Sesión»).
export function dibujarDetalle(a, numero, o) {
  o = { ...o, aMano: a.aMano, aprobado: !!a.aprobado };
  const p = a.pasos[numero - 1];
  if (!p) return el("p", { className: "plan-vacio", textContent: "Ese paso ya no está en el plan." });
  const comienza = a.comenzar?.numero === numero;
  const hacer = comienza ? unaVez(`${a.comenzar.seguir ? "Seguir" : "Comenzar"} el paso ${numero}`, () => o.comenzar(numero), { id: "av-det-comenzar", className: "principal", disabled: o.ocupado || !o.comenzar })
    : p.toca ? accion(o, p.toca, `av-det-${numero}`, true)
    : p.marcar && o.marcar ? botonMarcar(o, numero, `av-det-${numero}`, "principal")
    : !o.aMano && o.lanzar && o.aprobado && p.estado !== "listo" && !p.encargos.some((e) => e.estado === "curso" || e.estado === "espera") ? unaVez("Lanzar una sesión", () => o.lanzar(numero), { id: `av-det-${numero}`, className: "principal", disabled: o.ocupado }) : "";
  return el("div", { className: "plan-avance avance-detalle" },
    el("section", {}, el("p", { textContent: p.texto }), el("span", { className: `avance-estado t-${tonoDe(p)}`, textContent: palabra(p) })),
    // Lo que marcas tú y la ayuda van además de lo que te toca, como al abrir el paso.
    botones(hacer, p.marcar && o.marcar && p.toca && !p.toca.marcar && !comienza ? botonMarcar(o, numero, `av-det-hecho-${numero}`, "") : "",
      o.aMano && o.ayuda && p.estado !== "listo" ? boton("Pedir ayuda a una sesión", () => o.ayuda(numero), { id: `av-det-ayuda-${numero}`, disabled: o.ocupado }) : ""),
    seccionDe("Termina cuando", el("p", { className: "plan-vacio", textContent: p.hitos.length ? p.hitos.map((h) => h.texto).join("; ") : o.aMano ? "Lo confirmas tú" : "PR unido y publicado" })),
    p.requisitos.length ? el("ul", { className: "avance-lista" }, ...p.requisitos.map((r) => requisito(numero, r))) : "",
    p.encargos.find((e) => e.enlace)?.enlace ? afuera(p.encargos.find((e) => e.enlace).enlace, { textContent: "Abrir en Claude" }) : "");
}
// Paso 328: el paso resuelto ahí mismo (la bandeja): lo mismo que se ve al abrirlo en el plan.
export function dibujarDentro(a, numero, o) {
  o = { ...o, aMano: a.aMano, aprobado: !!a.aprobado };
  const p = a.pasos[numero - 1];
  return p ? el("div", { className: "plan-avance" }, dentro(o, p, `av-b-${numero}`)) : el("p", { className: "plan-vacio", textContent: "Ese paso ya no está en el plan." });
}
