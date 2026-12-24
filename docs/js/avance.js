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
};
function dibujo(nombre, clase = "") {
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

// El botón (o la tarjeta entera) de algo que te toca. primero: el único botón principal.
function pendiente(o, t, primero) {
  const id = `av-toca-${t.paso}`, detalle = el("p", { textContent: `Paso ${t.paso}. ${t.por}` });
  const entera = (control, va) => el("li", { className: "entera" }, el("div", { className: "avance-punta" }, el("span", {}, control), vaA(va)), detalle);
  if (t.tipo === "si") return entera(el("button", { type: "button", id, className: "avance-todo", textContent: t.que, onclick: o.alChat }), "Ver la tarjeta");
  // Paso 320: el toque pide la tarjeta de ese PR en el chat; se une recién con tu «sí» ahí.
  if (t.tipo === "unir") {
    const unir = el("button", { type: "button", id, className: `avance-boton${primero ? " principal" : ""}`, textContent: `Unir el PR #${t.pr}`, disabled: o.ocupado || !o.unir });
    unir.onclick = () => { unir.disabled = true; o.unir(t.pr); };
    return el("li", {}, el("b", { textContent: t.que }), detalle, el("div", { className: "avance-botones" }, unir, afuera(enlacePr(t.pr), { textContent: "Ver en GitHub" })));
  }
  let boton;
  if (t.marcar && o.marcar) boton = botonMarcar(o, t.paso, id, primero ? "principal" : "");
  else if (t.tipo === "reintentar") boton = botonReintentar(o, t, id, primero ? "principal" : "");
  else {
    boton = el("button", { type: "button", id, className: `avance-boton${primero ? " principal" : ""}`, textContent: t.boton });
    boton.disabled = o.ocupado;
    boton.onclick = () => { boton.disabled = true; o.enviar(`Para el paso ${t.paso} del plan «${o.nombre}», ${t.pedido}.`); };
  }
  return el("li", {}, el("b", { textContent: t.que }), detalle, boton);
}

// Los pasos que empiezan abiertos: el primero que te necesita o, si ninguno, el que está en curso.
const urgente = (pasos) => (pasos.find((p) => p.estado === "toca" || p.estado === "fallo") ?? pasos.find((p) => p.estado === "curso"))?.numero;

function paso(o, p, abre) {
  const porHacer = p.estado === "hacer"; // todavía no hay nada que abrir: la tarjeta no se despliega
  const resumen = el(porHacer ? "div" : "summary", { id: `av-paso-${p.numero}`, className: "avance-cabeza" },
    el("span", { className: "avance-bola", ariaHidden: "true" }, dibujo(p.estado)),
    el("h4", {}, el("span", { textContent: `Paso ${p.numero}` }), p.texto, porHacer && p.hitos.length ? el("small", { className: "avance-hito", textContent: `Termina con: ${p.hitos.map((h) => h.texto).join("; ")}.` }) : ""),
    el("span", { className: "avance-lado" }, el("span", { className: `avance-estado t-${p.estado}`, textContent: o.aMano && p.estado === "falta" ? ESTADOS_PASO.hacer : ESTADOS_PASO[p.estado] }), porHacer ? "" : dibujo("baja")));
  if (porHacer) {
    resumen.tabIndex = -1; // recibe el foco al llegar desde la tira
    return o.nuevo(el("li", { className: `avance-paso b-${p.estado}` }, resumen), p.texto);
  }
  return o.nuevo(el("li", { className: `avance-paso b-${p.estado}` }, pliegue(o, `avance/paso ${p.texto}`, "", resumen, p.numero === abre,
    el("div", { className: "avance-dentro" },
      p.espera ? el("p", { className: "avance-espera", textContent: `Espera al paso ${p.espera}.` }) : "",
      el("div", { className: "avance-zonas" },
        el("section", {}, el("h5", { textContent: "Para darlo por terminado" }),
          p.hitos.length ? el("ul", { className: "avance-lista avance-hitos" }, ...p.hitos.map((h) => requisito(p.numero, { id: "hito", nombre: mayuscula(h.texto), estado: p.estado === "listo" ? "hecho" : h.estado }))) : "",
          p.requisitos.length
          ? el("ul", { className: "avance-lista" }, ...p.requisitos.map((r) => requisito(p.numero, r)))
          : p.hitos.length ? "" : el("p", { className: "plan-vacio", textContent: p.estado === "listo" ? "Está anotado como terminado en la nota del plan."
            : p.estado === "toca" ? "Claude Code terminó. Falta que confirmes si quedó listo."
            : "Todavía no hay nada anotado. Termina cuando está programado, unido y publicado." })),
        intentos(p),
        o.aMano ? "" : el("section", {}, el("h5", { textContent: "Sesiones de Claude Code" }), p.encargos.length
          ? el("ul", { className: "avance-sesiones" }, ...p.encargos.map((e) => tarjeta(o, e, p.numero))) : el("p", { className: "plan-vacio", textContent: "Todavía ninguna." }))),
      // El que ya está en «Te toca» no repite su botón.
      p.marcar && o.marcar ? el("div", { className: "avance-botones" }, p.toca?.marcar ? "" : botonMarcar(o, p.numero, `av-hecho-${p.numero}`, ""),
        o.aMano && o.ayuda ? el("button", { type: "button", id: `av-ayuda-${p.numero}`, className: "avance-boton", textContent: "Pedir ayuda a una sesión", disabled: o.ocupado, onclick: () => o.ayuda(p.numero) }) : "") : ""))), p.texto);
}

const ir = (e, n) => {
  const li = e.currentTarget.closest(".plan-avance").querySelectorAll(".avance-paso")[n - 1], d = li.querySelector("details");
  if (d) d.open = true;
  li.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  li.querySelector(".avance-cabeza").focus({ preventScroll: true });
};
const tira = (pasos) => el("div", { className: "avance-tira", role: "group", ariaLabel: "Ir a un paso" }, ...pasos.map((p) => el("button", { type: "button", id: `av-ir-${p.numero}`, className: `b-${p.estado}`,
  ariaLabel: `Paso ${p.numero}, ${p.texto}: ${ESTADOS_PASO[p.estado]}`, onclick: (e) => ir(e, p.numero) }, dibujo(p.estado), el("span", { textContent: p.numero }))));
const pasos = (o, a, abre) => [el("h4", { className: "plan-oculto", textContent: "Los pasos" }), el("ol", { className: "avance-pasos" }, ...a.pasos.map((p) => paso(o, p, abre)))];

// a: preparacionDe(…), o avanceDe(…) más aprobado, falla y sinGitHub.
// o: { nombre, ocupado, abiertos, alChat, enviar, reintentar, unir, nuevo } (nuevo: marca el paso que acaba de cambiar)
export function dibujarAvance(a, o) {
  o = { ...o, aMano: a.aMano };
  const avisar = (texto) => (texto ? el("p", { className: "avance-aviso", role: "status", textContent: texto }) : "");
  if (!a.aprobado) return el("div", { className: "plan-avance" }, avisar(a.falla && "No pude leer los encargos de este plan: puede que algún paso ya haya partido."), tira(a.pasos), ...pasos(o, a));
  const n = a.teToca.length, abre = urgente(a.pasos);
  const principal = a.teToca.findIndex((t) => t.tipo === "reintentar" ? !t.renueva && !t.pidiendo : t.tipo === "unir" ? !o.ocupado && !!o.unir : t.tipo === "pedir" && !o.ocupado);
  const aviso = [a.falla && "No pude leer los encargos de este plan.", a.sinGitHub && "No pude consultar GitHub: algunos datos quedan sin comprobar o pueden estar atrasados."].filter(Boolean).join(" ");
  const va = el("section", { className: "avance-va-todo", ariaLabel: "Cómo va" },
    el("h4", { textContent: a.anotado ? a.titulo : "Sin avance anotado todavía" }),
    el("p", { textContent: a.anotado ? a.resumen : "Aparece aquí cuando un paso se encargue o se anote en la nota del plan." }),
    avisar(aviso));
  const teToca = a.comenzar ? null : el("section", { className: `avance-toca${n ? "" : " nada"}`, ariaLabel: "Te toca" },
    el("h4", {}, dibujo(n ? "toca" : "listo"), n ? `Te toca (${n})` : "Te toca: nada"),
    n ? el("ul", {}, ...a.teToca.map((t, i) => pendiente(o, t, i === principal))) : "");
  // paso 319: en espera, el paso que sigue y su botón. El toque arma la propuesta en el chat; se manda con tu «sí» en esa tarjeta.
  const c = a.comenzar && el("section", { className: "avance-toca avance-comenzar", ariaLabel: "Lo que sigue" },
    el("h4", {}, dibujo("hacer"), `Sigue el paso ${a.comenzar.numero}`), el("p", { textContent: a.comenzar.texto }),
    a.comenzar.hitos.length ? el("p", { textContent: `Termina con: ${a.comenzar.hitos.map((h) => h.texto).join("; ")}.` }) : "",
    el("p", { textContent: "Martita te muestra qué va a hacer y con qué modelo. No parte hasta que digas «sí»." }),
    el("button", { type: "button", id: "av-comenzar", className: "avance-boton principal", disabled: o.ocupado || !o.comenzar, textContent: `${a.comenzar.seguir ? "Seguir" : "Comenzar"} el paso ${a.comenzar.numero}`,
      onclick: (e) => { e.currentTarget.disabled = true; o.comenzar(a.comenzar.numero); } }));
  const [primero, ...demas] = a.corriendo;
  const sigue = el("section", { className: "avance-sigue", ariaLabel: "Los pasos y qué corre ahora" },
    tira(a.pasos),
    a.aMano && !primero ? "" : el("div", { className: "avance-ahora" }, dibujo("curso"), el("div", {},
      el("p", {}, el("b", { textContent: "Ahora: " }), !primero ? "nadie está trabajando." : a.corriendo.length === 1 ? "una sesión trabajando." : `${a.corriendo.length} sesiones trabajando.`),
      ...[primero, ...demas].filter(Boolean).map(({ pasos, e }) => {
        const sub = e.subs?.find((s) => s.nombreEstado === "Trabajando");
        return el("p", { className: "plan-vacio", textContent: `${pasos.length > 1 ? `Pasos ${pasos.join(", ")}` : pasos.length ? `Paso ${pasos[0]}` : "Sin paso"}: ${tituloDeEncargo(e)}${sub ? ` (${sub.nombre})` : ""}` });
      }))));
  return el("div", { className: "plan-avance" },
    el("div", { className: "avance-vistazo" }, va, c || teToca, sigue),
    ...pasos(o, a, abre),
    a.sueltos.length ? el("section", {}, el("h4", { textContent: "Del plan, sin paso" }), el("ul", { className: "avance-sesiones" }, ...a.sueltos.map((e) => tarjeta(o, e, 0)))) : "");
}

// Paso 328: un solo paso, abierto y con lo que te toca arriba (gestor.js: la forma «Sesión» y la bandeja).
export function dibujarPaso(a, numero, o) {
  o = { ...o, aMano: a.aMano };
  const p = a.pasos[numero - 1];
  if (!p) return el("p", { className: "plan-vacio", textContent: "Ese paso ya no está en el plan." });
  return el("div", { className: "plan-avance" },
    p.toca ? el("section", { className: "avance-toca", ariaLabel: "Te toca" }, el("h4", {}, dibujo("toca"), "Te toca"), el("ul", {}, pendiente(o, p.toca, true))) : "",
    a.comenzar?.numero === numero ? el("button", { type: "button", className: "avance-boton principal", disabled: o.ocupado || !o.comenzar,
      textContent: `${a.comenzar.seguir ? "Seguir" : "Comenzar"} el paso ${numero}`, onclick: (e) => { e.currentTarget.disabled = true; o.comenzar(numero); } }) : "",
    el("ol", { className: "avance-pasos" }, paso(o, p, numero)));
}
