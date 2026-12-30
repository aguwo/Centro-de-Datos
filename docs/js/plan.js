// Paso 298: la ventana del plan. Mientras Martita está en modo plan, su nota se ve en vivo en la pestaña «Plan» del cajón,
// en tres vistas sobre el mismo plan (documento, foco y pasos; desde el paso 316 ya no hay tablero ni árbol). En computador ocupa toda la pantalla con
// el chat al costado; en el celular va encima del chat y una tira arriba de él cuenta lo nuevo.
// Paso 302: sin un plan en curso, la pestaña muestra la lista de todos los planes; al tocar uno se abre aquí mismo.
// Paso 316: la lista dice cómo va cada plan de verdad (estadoDePlan, avance-datos.js) y qué falta de ti.
// Paso 323: la lista, rediseñada: una fila por plan con lo que importa ahora y un tramo por paso.
// Pasos 309 y 313: la vista «Pasos» dice qué se hace y cómo va, con un solo diseño (avance.js, avance-datos.js, github.js).
// La nota puede traer texto de afuera: todo se pone con textContent, nunca como HTML.
import { db, el, $, datos, avisar, avisarError } from "./base.js";
import { borradorDe } from "./plan-editar.js";
import { leerParaEditar, guardarBorrador, marcarHecho } from "./plan-guardar.js";
import { pestana, abrirLado, ladoAbierto } from "./lados.js";
import { planDe, listaDePlanes, seguir, SIN_NOTA, respuestaSobre, recordarVista, leerPlan, clave, partirPaso, ESTADOS, ABIERTAS } from "./plan-datos.js";
import { tareasDe, componer, idsDePasos } from "./plan-tareas.js";
import { encargosDe, CLAVES, textoReintentar, alRenovarse } from "./encargos-datos.js";
import { avanceDe, preparacionDe, quePasos, leerAvance, estadoDePlan, prsPendientes } from "./avance-datos.js";
import { mirarPrs, prsGuardados } from "./github.js";
import { segunLista, versionDeAbiertos } from "./abiertos.js";
import { arranquesDe } from "./senal.js";
import { claveDeSesion, lugaresDe } from "./gestor-datos.js";
import { vistaDeArchivos, hayArchivos, mirarSiHay, refrescarArchivos, olvidarArchivos } from "./adjuntos.js";
import { prsUnidos } from "./tarjetas-datos.js";
import { dibujarAvance, dibujo } from "./avance.js";
import { abrirCambios } from "./cambios.js";
import { anotarEnCuadro, irAlCuadro } from "./escribir.js";
import { versionDeToques, alCambiarToques, estadoDelChat, dejarPintar, trasPintar } from "./toques.js";
import { sumarAlBorrador } from "./cambios-datos.js";
import { ESTADO, aCinco, estadoVisibleDePlan, ORDEN_DE_PLANES } from "./estados.js";

const VISTAS = { pasos: "Pasos", documento: "Documento", foco: "Por decidir", archivos: "Archivos" }; // la clave «foco» ya está guardada en los navegadores
const SIGNOS = { propuesta: "○", duda: "!", pregunta: "?", decidida: "✓", descartada: "✕", despues: "◷" };
const GUARDADAS = "martita-plan-vistas"; // { id de la nota: vista }, en este navegador
const celular = matchMedia("(max-width: 900px)");

const P = {
  plan: null,          // el que se ve: el que está en curso (planDe) o uno abierto desde la lista { activo, nota }
  lista: null,         // listaDePlanes(): todos (null: todavía no se ha leído)
  mirando: null,       // la nota del plan que abriste desde la lista
  pedidoLista: 0,
  fallaLista: false,
  encargosLista: null, // paso 316: los mensajes de encargos, para saber cómo va cada plan (null: no se han podido leer)
  prsLista: new Map(), // lo que dice GitHub de los PR sin terminar de esos planes
  estado: "Cerrado",   // de uno que ya no está en curso: Cerrado o Aprobado
  leido: null,         // seguir(): la nota leída y lo que cambió (null: todavía no se ha mirado)
  turno: null,         // el último mensaje de Agustín
  ocupado: true,       // hay una tarjeta o una respuesta pendiente: sin botones de un toque
  encargo: false,      // hay un encargo esperando su «sí»
  enviar: null, bajar: null, comenzar: null, unir: null,
  estaba: false,       // ¿estaba activo el modo la última vez?
  curso: null,         // paso 328: el plan en curso, aunque estés mirando otro en el gestor
  irA: null,           // paso 328: el número del paso al que hay que llevarte cuando se dibuje
  borradores: new Map(), // paso 330: id del plan → lo que estás editando de sus pasos (no se pierde al mirar otro)
  pedido: 0,           // para botar lecturas atrasadas
  falla: false,
  firma: "",
  abiertos: new Map(), // «vista/clave» → details abierto o cerrado por ti
  alturas: new Map(),  // vista → dónde ibas
  destacado: "",       // para llevarte a lo nuevo una sola vez
  // Paso 309: el avance. Lo leído de la base para este plan, lo de la conversación y lo que dice GitHub.
  avance: null,        // { nota, filas, prs, falla }
  pedidoAvance: 0,
  todo: [], chat: [], ultimo: null, reintentar: null, pidiendo: new Set(),
  reloj: null,         // para volver a dibujar cuando se renueva el cupo
};

// Paso 301: cada plan abre en la última vista que usaste en él; uno que nunca has tocado, en documento.
const leerVistas = () => { try { return JSON.parse(localStorage.getItem(GUARDADAS)) ?? {}; } catch { return {}; } };
let vistas = leerVistas();
let sinNota = null; // la vista elegida antes de que el plan tenga su nota; al nacer la nota pasa a ser la suya
const vista = () => { const v = P.plan?.nota ? vistas[P.plan.nota.id] : sinNota; return Object.hasOwn(VISTAS, v ?? "") && (v !== "archivos" || (P.plan?.nota && hayArchivos())) ? v : "documento"; };
function guardarVista(v) {
  const id = P.plan?.nota?.id;
  if (!id) { sinNota = v; return; }
  vistas = recordarVista({ ...vistas, ...leerVistas() }, id, v); // otra pestaña pudo guardar las suyas
  try { localStorage.setItem(GUARDADAS, JSON.stringify(vistas)); } catch { /* sin almacenamiento: se recuerda hasta recargar */ }
}

// ---------- Lo que llega de la conversación ----------
export function actualizarPlan({ filas, ocupado, encargo, enviar, bajar, comenzar = null, unir = null, ultimo = null, reintentar = null, pidiendo = new Set(), programados = null, desprogramar = null, porQue = "", respondiendo = ocupado }) {
  P.todo = filas;
  Object.assign(P, { chat: filas.filter((f) => CLAVES.some((k) => f.datos?.[k])), ultimo, reintentar, pidiendo });
  const ultima = filas.findLast((f) => f.autor === "martita");
  P.turno = filas.findLast((f) => f.autor !== "martita")?.id ?? null;
  estadoDelChat(respondiendo);
  Object.assign(P, { ocupado, porQue, encargo, enviar, bajar, comenzar, unir, programados, desprogramar });
  const antes = P.plan, curso = planDe(filas);
  // Paso 328: en el gestor puedes mirar otro plan mientras conversan; solo te lleva al de ahora cuando empieza o cambia.
  if (curso && (!P.curso || P.curso.nota?.id !== curso.nota?.id)) P.mirando = null;
  P.curso = curso;
  if (curso) { /* sigue */ }
  else if (antes?.activo) {
    if (ladoAbierto() === "chat-plan") P.mirando = antes.nota; // se cerró mientras lo mirabas: no se te va de la vista
    traerLista();
  }
  // Martita vio que el paso cambió: se traen de nuevo los planes y los PR, y el botón queda como corresponde.
  if (ultima?.datos?.paso_al_dia && ultima.id !== P.respuesta) { traerLista(); leerNota(); }
  if (!P.lista) traerLista(); // también con un plan en curso: dice si ya estaba aprobado (paso 313)
  const ahora = P.mirando ? { activo: curso?.nota?.id === P.mirando.id, nota: P.mirando } : curso;
  P.plan = ahora;
  if (sinNota && ahora?.nota && antes && !antes.nota) guardarVista(sinNota);
  if (!ahora || ahora.nota) sinNota = null;
  if (!ahora) { if (antes) soltar(); return pintar(); }
  const id = ahora.nota?.id ?? null;
  // Un plan nuevo todavía sin nota: se empieza en blanco.
  if (!id) { P.leido = SIN_NOTA; P.falla = false; }
  else {
    if (P.leido?.nota && P.leido.nota !== id) P.leido = null; // otra nota: la anterior no se muestra bajo su título
    if (id !== (antes?.nota?.id ?? null) || ultima?.id !== P.respuesta) leerNota();
  }
  P.respuesta = ultima?.id;
  pintar();
}

// Paso 322: los pasos de un plan aprobado son tareas; la nota solo dice cuáles. Las de otra persona no cuentan, igual que en el cerebro.
async function leerTareas(contenidos) {
  const ids = [...new Set(contenidos.flatMap(tareasDe))], van = new Map();
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await db.from("nodos").select("id, titulo, estado, contenido, tipos!inner(clave)").eq("tipos.clave", "tarea").in("id", ids.slice(i, i + 100)).eq("archivado", false).is("compartido_en", null);
    if (error) return null;
    for (const x of data) van.set(x.id, x);
  }
  return van;
}

async function leerNota() {
  const id = P.plan?.nota?.id;
  if (!id) return;
  const n = ++P.pedido;
  const { data, error } = await db.from("nodos").select("contenido").eq("id", id).maybeSingle();
  const tareas = data && await leerTareas([data.contenido]);
  if (n !== P.pedido || id !== P.plan?.nota?.id) return; // llegó tarde: ya se pidió otra
  P.falla = !!error || !data || !tareas;
  if (!P.falla) P.leido = seguir(P.leido, { nota: id, contenido: componer(data.contenido, tareas), turno: P.turno });
  pintar();
  if (!P.falla) leerAvanceDe(id);
}

// Paso 309: los encargos de este plan (los que lo dicen y los que la nota nombra) y el estado de sus PR.
async function leerAvanceDe(id) {
  const n = ++P.pedidoAvance, contenido = leido().contenido;
  const lineas = leerAvance(contenido), ids = lineas.flatMap((l) => l.encargos), sesiones = lineas.flatMap((l) => l.sesiones);
  // ids y sesiones ya vienen filtrados por forma (avance-datos.js): se pueden poner en el filtro.
  const filtro = [`datos->encargo_info->plan->>id.eq.${encodeURIComponent(id)}`, "datos->>reintento_de.not.is.null", "datos->>programado.not.is.null", "datos->>desprogramado.not.is.null",
    ...(sesiones.length ? [`datos->encargo_info->>sesion.in.(${sesiones.join(",")})`] : []),
    ...(ids.length ? [`datos->>encargado.in.(${ids.join(",")})`, `datos->>encargo_listo.in.(${ids.join(",")})`] : [])].join(",");
  const numeros = [...new Set(lineas.flatMap((l) => l.prs))];
  const poner = (cambio) => {
    if (n !== P.pedidoAvance || id !== P.plan?.nota?.id) return false; // llegó tarde
    P.avance = { ...(P.avance?.nota === id ? P.avance : { nota: id, filas: [], prs: prsGuardados(), falla: false }), ...cambio };
    pintar();
    return true;
  };
  const { data, error } = await db.from("martita_mensajes").select("id, texto, datos, creado").or(filtro).order("creado", { ascending: false }).limit(300);
  if (!poner(error ? { falla: true } : { filas: data, falla: false })) return;
  if (numeros.length) poner({ prs: await mirarPrs(numeros) });
}

// Lo que dibuja la vista «Pasos»: el avance o, mientras se planea, los pasos por hacer. null: todavía no se sabe cuál.
function pasosActuales() {
  const id = P.plan.nota?.id, { plan, contenido } = leido(), leyo = !!id && P.avance?.nota === id;
  const filas = leyo ? new Map([...P.avance.filas, ...P.chat].map((f) => [f.id, f])) : new Map();
  const encargos = encargosDe(filas.values(), P.ultimo, Date.now(), P.pidiendo);
  const que = quePasos({ planId: id, leyo, contenido, encargos, aprobado: P.lista || P.fallaLista ? P.estado === "Aprobado" : null, pasos: plan.pasos, activo: P.plan.activo });
  if (que === "cargando") return null;
  if (que === "preparacion") return { ...preparacionDe(plan.pasos, contenido), falla: leyo && P.avance.falla };
  const prs = segunLista(P.avance.prs);
  return { ...avanceDe({ planId: id, pasos: plan.pasos, contenido, encargos, prs }), aprobado: true,
    falla: P.avance.falla, sinGitHub: [...prs.values()].some((p) => !p.estado || p.viejo) };
}

// La API da hasta mil filas por vez.
async function leerMensajes() {
  const todas = [];
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await db.from("martita_mensajes").select("creado, texto, plan:datos->plan, nota:datos->plan_nota->>id, planDeEncargo:datos->encargo_info->plan->>id, encargado:datos->>encargado, info:datos->encargo_info->>texto")
      .or("datos->>plan.eq.true,datos->>encargado.not.is.null").order("creado", { ascending: false }).order("id").range(desde, desde + 999);
    if (error) return { error };
    todas.push(...data);
    if (data.length < 1000) return { data: todas };
  }
}
// Paso 316: lo que la conversación dice de los encargos, para el estado de cada plan. Los 500 más recientes.
const leerEncargos = () => db.from("martita_mensajes").select("id, texto, datos, creado")
  .or(CLAVES.map((k) => `datos->>${k}.not.is.null`).join(",")).order("creado", { ascending: false }).limit(500);
// Todos los planes: sus notas y, de la conversación, cuáles terminaron en un encargo y cómo va cada uno.
async function traerLista() {
  const n = ++P.pedidoLista;
  // La conversación puede llegar antes que tus datos (datos.yo todavía vacío): el id sale de la sesión.
  const yo = datos.yo ?? (await db.auth.getSession()).data.session?.user.id;
  if (n !== P.pedidoLista) return;
  if (!yo) { P.fallaLista = true; return pintar(); }
  const [notas, filas, encargos] = await Promise.all([
    db.from("nodos").select("id, titulo, creado_en, contenido, padre_id, tipos!inner(clave)").eq("tipos.clave", "nota").eq("archivado", false).eq("owner_id", yo) // sin los que otra persona comparte contigo
      .ilike("titulo", "plan ____-__-__%").order("creado_en", { ascending: false }),
    leerMensajes(),
    leerEncargos(),
  ]);
  if (n !== P.pedidoLista) return;
  const tareas = notas.error ? null : await leerTareas(notas.data.map((x) => x.contenido));
  if (n !== P.pedidoLista) return;
  P.fallaLista = !!(notas.error || filas.error || !tareas);
  if (P.fallaLista) return pintar();
  const contenidos = new Map(notas.data.map((x) => [x.id, componer(x.contenido, tareas)]));
  const padres = new Map(notas.data.map((x) => [x.id, x.padre_id]));
  P.lista = listaDePlanes(notas.data, filas.data).map((p) => ({ ...p, caja: datos.nodo?.get(padres.get(p.id))?.titulo ?? "", contenido: contenidos.get(p.id), tareas: idsDePasos(notas.data.find((x) => x.id === p.id).contenido, tareas), pasos: leerPlan(contenidos.get(p.id)).pasos }));
  P.fallaLista = !!encargos.error;
  if (!encargos.error) P.encargosLista = encargos.data;
  pintar();
  const numeros = prsPendientes(P.lista);
  if (!numeros.length) return;
  const prs = await mirarPrs(numeros);
  if (n !== P.pedidoLista) return;
  P.prsLista = prs;
  pintar();
}
function abrirPlan({ id, titulo }) {
  soltar();
  P.mirando = { id, titulo };
  P.plan = { activo: false, nota: P.mirando };
  leerNota();
  pintar();
  $("chat-plan").querySelector(".plan-volver")?.focus({ preventScroll: true });
}
// Al abrir el cajón se entra de nuevo: la lista, y al día (pudo cambiar con la página dormida).
export function entrarPlan() {
  if (P.mirando) dejarPlan(); else if (P.lista || P.fallaLista) traerLista(); // si falló, se vuelve a intentar
}
// De vuelta a la lista: al tocar «Todos los planes» y cada vez que se entra de nuevo.
function dejarPlan() {
  if (!P.mirando) return;
  const id = P.mirando.id;
  P.mirando = null;
  soltar();
  // estaba: «Salir» no debe volver a abrir solo el gestor con el plan en curso.
  if (P.curso) { P.plan = P.curso; P.estaba = true; leerNota(); }
  traerLista();
  pintar();
  return id;
}

export function olvidarPlan() {
  P.borradores.clear();
  Object.assign(P, { curso: null, irA: null, lista: null, mirando: null, fallaLista: false, encargosLista: null, prsLista: new Map() });
  P.pedidoLista++;
  soltar();
  pintar();
}
function soltar() {
  Object.assign(P, { plan: null, leido: null, estaba: false, falla: false, firma: "", respuesta: undefined, destacado: "" });
  sinNota = null;
  P.pedido++;
  P.pedidoAvance++;
  P.avance = null;
  clearTimeout(P.reloj);
  P.abiertos.clear();
  P.alturas.clear();
}

export function iniciarPlan() {
  // La nota cambió (tiempo real de la base, base.js): por voz la respuesta puede haber llegado antes que ella.
  let espera = null;
  document.addEventListener("archivos", () => { P.firma = ""; pintar(); }); // apareció (o se fue) la vista «Archivos»
  setInterval(() => {
    if (ladoAbierto() !== "chat-plan" || document.hidden) return;
    mirarSiHay();
    refrescarArchivos();
  }, 10_000);
  document.addEventListener("lado", () => { if (ladoAbierto() === "chat-plan") mirarSiHay(); });
  document.addEventListener("datos", ({ detail }) => {
    const c = detail?.cambios; // un hábito o un gasto no cambian ningún plan; una nota, solo si es un plan
    if (c && !P.fallaLista && ![...c.ids].some((id) => id === P.plan?.nota?.id || P.lista?.some((p) => p.id === id) || [undefined, "tarea"].includes(datos.nodo.get(id)?.tipos.clave) || /^plan\b/i.test(datos.nodo.get(id)?.titulo ?? ""))) return;
    if (P.plan?.nota) leerNota();
    // Paso 328: en el gestor la lista y la bandeja se ven siempre; se ponen al día, sin una lectura por cada cambio.
    if ((P.lista || P.fallaLista) && ladoAbierto() === "chat-plan") { clearTimeout(espera); espera = setTimeout(traerLista, 1500); }
  });
  document.addEventListener("lado", ({ detail }) => {
    if (detail !== "chat-plan") dejarPlan();
    else if (P.lista || P.fallaLista) traerLista();
  });
  celular.addEventListener("change", () => { P.firma = ""; pintar(); });
}

// ---------- Dibujar ----------
const leido = () => P.leido ?? SIN_NOTA;
const nuevas = () => leido().nuevas;
const faltan = (plan) => plan.ideas.filter((i) => ABIERTAS.includes(i.estado));
const cuantas = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;
const nombreDe = (titulo = "") => titulo.replace(/^plan \d{4}-\d{2}-\d{2}\s*:?\s*/i, "") || "El plan";

function marca(estado) {
  return el("span", { className: "plan-signo", textContent: SIGNOS[estado], ariaHidden: "true" });
}
const etiqueta = (estado) => el("span", { className: `plan-estado e-${estado}` }, marca(estado), ESTADOS[estado]);
const conNuevo = (x, k) => { if (nuevas().has(k)) { x.classList.add("plan-nuevo"); x.append(el("span", { className: "plan-oculto", textContent: " (cambió)" })); } return x; };

// Una línea: el signo, el texto y su motivo (con = true: además el estado en palabras).
function linea(i, con = false) {
  const small = con || i.motivo ? el("small", {}, ...(con ? [el("b", { textContent: `${ESTADOS[i.estado]}. ` })] : []), i.motivo) : "";
  return conNuevo(el("li", { className: `plan-item e-${i.estado}` }, marca(i.estado), el("span", {}, el("span", { className: "plan-texto", textContent: i.texto }), small)), clave(i.texto));
}
const lista = (ideas, con) => el("ul", {}, ...ideas.map((i) => linea(i, con)));
const grupo = (nombre, ideas, con) => (ideas.length ? [el("h4", { textContent: nombre }), lista(ideas, con)] : []);
const de = (plan, ...estados) => plan.ideas.filter((i) => estados.includes(i.estado));
const vacio = (texto) => el("p", { className: "plan-vacio", textContent: texto });

// Un desplegable que recuerda cómo lo dejaste; si trae algo nuevo, se abre.
function pliegue(k, resumen, abierto, ideas) {
  const id = `${vista()}/${k}`, hayNuevo = ideas.some((i) => nuevas().has(clave(i.texto)));
  const d = el("details", { open: hayNuevo || (P.abiertos.get(id) ?? abierto) }, el("summary", { textContent: resumen }), lista(ideas));
  d.addEventListener("toggle", () => P.abiertos.set(id, d.open));
  return d;
}

// Un paso en el documento: su título y, debajo, el detalle si lo trae.
function textoDePaso(t) {
  const { titulo, detalle } = partirPaso(t);
  return el("span", {}, titulo, detalle ? el("small", { textContent: detalle }) : "");
}

const VER = {
  documento(plan) {
    const f = faltan(plan);
    const falta = el("div", { className: `plan-falta${f.length ? "" : " nada"}` },
      el("h4", { textContent: f.length ? `Falta decidir ${f.length}` : P.plan.activo ? "Nada pendiente por ahora" : `Plan ${P.estado.toLowerCase()}` }), ...(f.length ? [lista(f, true)] : []));
    const principal = el("div", { className: "plan-principal" },
      ...(plan.idea ? [el("h4", { textContent: "Idea" }), conNuevo(el("p", { className: "plan-idea", textContent: plan.idea }), "idea")] : []),
      ...(de(plan, "decidida").length ? [el("h4", { textContent: "Decidido" }), el("ul", {}, ...de(plan, "decidida").map((i) => {
        const li = linea(i);
        li.append(el("button", { type: "button", className: "pildora plan-comentar", textContent: "Comentar", ariaLabel: `Comentar: ${i.texto}`, onclick: () => comentarDecision(i.texto) }));
        return li;
      }))] : []), ...grupo("Descartado", de(plan, "descartada")), ...grupo("Para después", de(plan, "despues")));
    const orden = plan.pasos.length ? el("div", { className: "plan-orden" }, el("h4", { textContent: "Pasos" }),
      el("ol", {}, ...plan.pasos.map((t, n) => conNuevo(el("li", { className: "plan-item" }, el("span", { className: "plan-num", textContent: n + 1 }), textoDePaso(t)), `paso ${clave(t)}`)))) : "";
    return el("div", { className: "plan-doc" }, falta, principal, orden);
  },
  // avance: pasosActuales()
  pasos(plan, nombre, avance) {
    const id = P.plan.nota?.id;
    if (!plan.pasos.length) return el("div", {}, vacio("Todavía no hay pasos."), id ? el("button", { type: "button", className: "avance-boton principal", textContent: "Escribir los pasos", onclick: () => editar(id) }) : "");
    if (!avance) return vacio("Abriendo…");
    return dibujarAvance(avance, { verSesion, nombre, ocupado: P.ocupado, porQue: P.porQue, plan: id, abiertos: P.abiertos, alChat, enviar: async (t) => { P.ocupado = true; return llego(await P.enviar(t)); }, reintentar: P.reintentar && (async (...x) => llego(await P.reintentar(...x))),
      unir: P.unir && unirPr,
      cambios: (n, pr) => verCambios(avance, n, pr),
      comenzar: P.comenzar && ((n) => comenzarPaso(P.plan.nota, n)),
      partirSolo: P.comenzar && ((n) => comenzarPaso(P.plan.nota, n, true)),
      programado: (n) => P.programados?.pasos.get(`${id}:${n}`), desprogramar: async (x) => { P.ocupado = true; return llego(await P.desprogramar(x)); },
      marcar: (n, cosa, resta) => marcar(id, n, plan.pasos[n - 1], cosa, resta), ayuda: P.enviar && ((n) => pedirAyuda(n, nombre)),
      lanzar: P.enviar && ((n) => lanzarPaso(P.plan.nota, n, avance)), cambiar: P.enviar && ((n, como) => pedirCambio(n, nombre, como)),
      nuevo: (li, texto) => conNuevo(li, `paso ${clave(texto)}`) });
  },
  foco(plan) {
    const f = faltan(plan), a = f[0], vivas = plan.ideas.filter((i) => i.estado !== "descartada");
    const recien = plan.ideas.find((i) => nuevas().has(clave(i.texto)) && i !== a);
    let ahora;
    if (a) {
      const botones = P.plan.activo && !P.ocupado && a.estado !== "pregunta" ? el("div", { className: "plan-botones" },
        el("button", { type: "button", className: "principal", textContent: a.estado === "duda" ? "Sácala del plan" : "Me gusta", onclick: () => tocar(a, a.estado !== "duda") }),
        el("button", { type: "button", textContent: a.estado === "duda" ? "Déjala en el plan" : "No me convence", onclick: () => tocar(a, a.estado === "duda") })) : "";
      ahora = conNuevo(el("div", { className: `plan-ahora e-${a.estado}` }, etiqueta(a.estado), el("p", { className: "plan-grande", textContent: a.texto }),
        a.motivo ? el("p", { textContent: a.motivo }) : "", botones,
        !P.plan.activo && P.enviar && P.plan.nota?.id ? el("div", { className: "plan-botones" },
          el("button", { type: "button", id: "plan-decidir", className: "principal", textContent: "Decidir en modo plan", disabled: P.ocupado, onclick: () => decidirPlanDelGestor(P.plan.nota.id) })) : "", f.length > 1 ? el("p", { className: "plan-despues", textContent: `Después: ${f[1].texto}` }) : ""), clave(a.texto));
    } else {
      ahora = el("div", { className: "plan-ahora e-decidida" }, etiqueta("decidida"),
        el("p", { className: "plan-grande", textContent: P.plan.activo ? "Nada pendiente por ahora" : `Plan ${P.estado.toLowerCase()}` }), plan.idea ? el("p", { textContent: plan.idea }) : "");
    }
    const decididas = de(plan, "decidida"), fuera = de(plan, "descartada", "despues");
    return el("div", { className: "plan-foco" },
      el("div", { className: "plan-cinta", ariaHidden: "true" }, ...vivas.map((i) => el("i", { className: `e-${i.estado}` }))),
      el("div", {}, ahora, ...(recien ? [el("h4", { textContent: "Recién cambió" }), lista([recien], true)] : [])),
      el("div", {}, pliegue("decidido", `Decidido, ${decididas.length}`, !celular.matches, decididas), fuera.length ? pliegue("fuera", `Fuera del plan, ${fuera.length}`, !celular.matches, fuera) : ""));
  },
};

function tocar(i, gusta) {
  if (P.ocupado) return;
  P.ocupado = true;
  P.enviar(respuestaSobre(i.texto, gusta));
}

function elegir(v) {
  guardarVista(v);
  pintar();
  $("chat-plan").querySelector(`[data-vista="${v}"]`)?.focus({ preventScroll: true });
}

// Paso 362: «Decidir» deja el plan en «Por decidir» y le pide a Martita entrar al modo plan con esa nota (la fija el cerebro).
// La frase parte con «Modo plan.» porque así la entiende él aunque no mire los datos.
export function decidirPlanDelGestor(id) {
  if (P.plan?.nota?.id !== id) return;
  if (P.curso?.nota?.id && P.curso.nota.id !== id) return avisar("Están conversando otro plan: sal del modo plan para decidir en este.");
  const nombre = nombreDe(P.plan.nota.titulo);
  if (!P.curso?.nota && P.enviar) {
    if (P.ocupado) return avisar("Martita espera una respuesta: contesta primero en el chat.");
    P.ocupado = true;
    P.enviar(`Modo plan. Quiero decidir lo que quedó pendiente del plan «${nombre}».`, null, null, null, null, { decidir: { plan: id } });
  }
  elegir("foco");
}
// Paso 319: «Comenzar». Lleva al chat, donde Martita contesta con la tarjeta del encargo y espera tu «sí».
// Devuelve false si no había nada que hacer y lanza si no se pudo mandar: el botón pasa a «Reintentar» (toques.js).
// quieto: desde «Te toca» no se salta al chat, la tarjeta sale en la misma fila (confirmar-fila.js).
async function comenzarPaso({ id, titulo }, n, despues = false, quieto = false) {
  if (P.ocupado || !P.comenzar) return false;
  P.ocupado = true;
  const tarea = P.lista?.find((p) => p.id === id)?.tareas?.[n - 1]; // el paso, por su tarea: el número cambia al reordenar
  const va = P.comenzar({ plan: id, paso: n, ...(tarea && { tarea }), ...(despues && { despues: true }) }, despues ? `Dejar que el paso ${n} del plan «${nombreDe(titulo)}» parta solo al terminar el ${n - 1}`
    : `Comenzar el paso ${n} del plan «${nombreDe(titulo)}»`);
  await dejarPintar();
  if (!quieto) alChat();
  return llego(await va);
}
const llego = (ok) => { if (ok === false || ok === null) { P.ocupado = false; throw new Error("no se envió"); } return true; };
// Paso 320: «Unir». Lleva al chat, donde sale la tarjeta de ese PR y espera tu «sí».
async function unirPr(n, quieto = false) {
  if (P.ocupado || !P.unir) return false;
  P.ocupado = true;
  const va = await P.unir(n);
  if (va === false) { P.ocupado = false; redibujar(); return false; } // ya no está abierto, o no se pudo comprobar
  if (!quieto) alChat();
  return llego(va);
}
// ---------- Paso 330: editar los pasos y marcar hecho ----------
const redibujar = () => { P.firma = ""; pintar(); };
alCambiarToques(redibujar);
const enfocar = (id) => $("chat-plan").querySelector(`#${id}`)?.focus();
export async function editar(id) {
  try {
    const { nota, tareas } = await leerParaEditar(id), b = borradorDe(nota.contenido, tareas);
    if (!b.pasos.length) b.pasos.push({ de: null, texto: "" });
    P.borradores.set(id, { ...b, v: 0, quitado: null, guardando: false });
  } catch (e) { return avisarError(`No pude abrir los pasos: ${e.message}`); }
  guardarVista("pasos");
  redibujar();
  enfocar("ed-0");
}
// Los encargos que se conocen de este plan: con ellos se sabe qué paso no se puede tocar todavía.
function encargosDelPlan(id) {
  const filas = new Map([...(P.encargosLista ?? []), ...(P.avance?.nota === id ? P.avance.filas : []), ...P.chat].map((f) => [f.id, f]));
  return encargosDe(filas.values(), P.ultimo, Date.now(), P.pidiendo);
}
async function guardar(id) {
  const b = P.borradores.get(id);
  if (!b || b.guardando) return;
  if (!P.encargosLista) return avisar("Todavía no leo tus encargos. Inténtalo en un momento.");
  b.guardando = true;
  b.v++;
  redibujar();
  try {
    const aviso = await guardarBorrador(id, b, encargosDelPlan(id));
    P.borradores.delete(id);
    avisar(aviso ?? "Pasos guardados.");
  } catch (e) {
    b.guardando = false;
    b.v++;
    avisarError(`No guardé los pasos. ${e.message}`);
  }
  redibujar();
  refrescarGestor();
}
function editor(id) {
  const b = P.borradores.get(id);
  const cambiar = (f, foco) => { f(); b.v++; redibujar(); if (foco) enfocar(foco); };
  const boton = (textContent, onclick, extra = {}) => el("button", { type: "button", textContent, onclick, disabled: b.guardando, ...extra });
  const fila = (x, i) => el("li", {},
    el("span", { className: "plan-num", textContent: i + 1, ariaHidden: "true" }),
    el("textarea", { id: `ed-${i}`, value: x.texto, rows: 2, maxLength: 1000, ariaLabel: `Paso ${i + 1}`, disabled: b.guardando, oninput: (e) => { x.texto = e.target.value; },
      onkeydown: (e) => { if (e.key === "Enter") e.preventDefault(); } }),
    boton("↑", () => cambiar(() => { b.pasos.splice(i - 1, 2, x, b.pasos[i - 1]); b.quitado = null; }, `ed-${i - 1}`), { ariaLabel: `Subir el paso ${i + 1}`, title: "Subir", disabled: b.guardando || !i }),
    boton("✕", () => cambiar(() => { b.pasos.splice(i, 1); b.quitado = { x, i }; }, "ed-deshacer"), { ariaLabel: `Quitar el paso ${i + 1}`, title: "Quitar" }));
  return el("div", { className: "plan-editar" },
    el("ol", {}, ...b.pasos.map(fila)),
    b.quitado ? el("p", { role: "status" }, `Paso ${b.quitado.i + 1} quitado. `, boton("Deshacer", () => cambiar(() => { b.pasos.splice(b.quitado.i, 0, b.quitado.x); b.quitado = null; }), { id: "ed-deshacer" })) : "",
    el("div", { className: "avance-botones" },
      boton("Sumar un paso", () => cambiar(() => { b.pasos.push({ de: null, texto: "" }); }, `ed-${b.pasos.length}`), { className: "avance-boton" }),
      boton(b.guardando ? "Guardando…" : "Listo", () => guardar(id), { className: "avance-boton principal" }),
      boton("Cancelar", () => cambiar(() => P.borradores.delete(id)), { className: "avance-boton" })));
}
// El paso entero o, con «cosa», una de las que te tocan. Va directo a la base, sin pasar por el chat.
export async function marcar(id, n, texto, cosa = null, resta = []) {
  let mal = null;
  try {
    const { terminado, deshacer } = await marcarHecho(id, n, texto, cosa, resta);
    if (deshacer) avisar(terminado ? `Paso ${n} terminado.` : "Anotado: eso ya no falta.", { texto: "Deshacer", hacer: async () => {
      try { await deshacer(); } catch (e) { avisarError(`No pude deshacerlo. ${e.message}`); }
      refrescarGestor();
    } }); else avisar("Eso ya estaba anotado.");
  } catch (e) { mal = e; avisarError(`No pude marcarlo. ${e.message}`); }
  await refrescarGestor().catch(() => {});
  redibujar();
  if (mal) throw mal;
}
// Pedir ayuda en un paso a mano: se le escribe a Martita, y lo que proponga espera tu «sí» como siempre.
function pedirAyuda(n, nombre) {
  if (P.ocupado || !P.enviar) return;
  P.ocupado = true;
  P.enviar(`Para el paso ${n} del plan «${nombre}», ayúdame: proponme un encargo para este paso.`);
  alChat();
}

// «Lanzar una sesión» en un paso cualquiera. El que sigue va por «Comenzar»; a los demás se les pide a Martita el encargo.
// En los dos casos ella muestra la tarjeta y nada parte sin tu «sí».
function lanzarPaso(plan, n, avance) {
  if (P.ocupado || !P.enviar) return;
  if (avance?.comenzar?.numero === n && P.comenzar) return comenzarPaso(plan, n);
  // El cerebro ata el encargo al plan que se está conversando: desde otro, quedaría en el que no es.
  if (P.curso?.nota?.id && P.curso.nota.id !== plan.id) return avisar("Están conversando otro plan: sal del modo plan para lanzar una sesión en este.");
  P.ocupado = true;
  // Con el id y el número, Martita ata el encargo a este paso.
  P.enviar(`Para el paso ${n} del plan «${nombreDe(plan.titulo)}», proponme un encargo para una sesión de Claude Code, atado al plan (plan: ${plan.id}, paso: ${n}).`);
  alChat();
}
// Paso 344: lo que se comenta queda escrito en el cuadro de Martita, junto con lo que ya hubiera: se manda todo junto.
function escribirAMartita(texto) {
  alChat();
  const campo = $("chat-texto");
  campo.value = sumarAlBorrador(campo.value, texto);
  campo.dispatchEvent(new Event("input"));
  campo.focus();
}
const comentarDecision = (texto) => escribirAMartita(P.plan.activo ? `Sobre «${texto}»: ` : `Sobre «${texto}», del plan «${nombreDe(P.plan.nota?.titulo)}»: `);
// «Ver qué cambió»: el comentario de una línea va a la sesión de ese paso; si ahora no se le puede escribir, a Martita.
function verCambios(avance, n, pr) {
  const van = avance.pasos.find((p) => p.numero === n)?.encargos.filter((e) => e.estado !== "espera") ?? [];
  const suya = van.find((e) => e.prs?.includes(pr)) ?? van[0];
  abrirCambios({ n: pr, sesiones: [...new Set(van.map(claveDeSesion))], comentar: async (texto) => {
    const clave = suya && claveDeSesion(suya);
    if (!clave || !(await anotarEnCuadro(clave, texto))) return escribirAMartita(texto);
    verSesion(suya);
    requestAnimationFrame(() => irAlCuadro(clave));
  } });
}
// Cambiar algo (antes de reintentar, o en un paso terminado): queda escrito en el cuadro para que digas qué.
function pedirCambio(n, nombre, como) {
  alChat();
  const campo = $("chat-texto");
  if (!campo.value.trim()) campo.value = como === "terminado" ? `En el paso ${n} del plan «${nombre}» quiero este cambio: ` : `Antes de ${como === "empezar" ? "empezar" : "reintentar"} el paso ${n} del plan «${nombre}», cambia esto: `;
  campo.dispatchEvent(new Event("input"));
  campo.focus();
}

// Se unió un PR (lo avisó Martita): el avance abierto se mira de nuevo.
export function volverAMirarPrs() { if (P.plan?.nota?.id && P.avance?.nota === P.plan.nota.id) leerAvanceDe(P.plan.nota.id); if (P.lista) traerLista(); }
// Paso 328: el plan ya está en el gestor, al lado de la conversación: «al chat» muestra ahí a Martita, sin cerrar nada.
const alChat = () => { document.dispatchEvent(new Event("al-chat")); P.bajar?.(); };

// «Va en el paso 3», «Sigue el paso 4» o, sin ninguno de los dos, cuántos van.
function enQueVa(a) {
  const curso = a.pasos.find((p) => p.estado === "curso"), hechos = a.pasos.filter((p) => p.estado === "listo").length;
  if (curso) return `Va en el paso ${curso.numero}`;
  if (a.comenzar) return `Sigue el paso ${a.comenzar.numero}`;
  return hechos === a.pasos.length ? "Terminado" : `${hechos} de ${a.pasos.length} terminados`;
}
function pintar() {
  const caja = $("chat-plan");
  if (!caja) return;
  queueMicrotask(() => document.dispatchEvent(new Event("plan-pintado"))); // paso 328: el gestor, después
  const hay = !!P.plan || !!P.lista?.length || P.fallaLista || !!P.encargosLista?.length, plan = leido().plan, f = faltan(plan), activo = !!P.plan?.activo;
  pestana("chat-plan", { hay, n: activo ? f.length : 0, tono: "aviso", texto: f.length ? `Plan: falta decidir ${f.length}` : P.plan ? "El plan" : "Todos los planes" });
  // En computador se abre sola al activarse el modo; si la pliegas, no vuelve a abrirse.
  if (activo && !P.estaba && !celular.matches) abrirLado("chat-plan");
  P.estaba = activo;
  tira(hay, plan, f, activo);
  if (!hay) { caja.replaceChildren(); P.firma = ""; return; }
  if (!P.plan) return pintarLista(caja);
  if (P.irA) requestAnimationFrame(irAlPaso);
  const v = vista(), estado = P.estado = P.lista?.find((p) => p.id === P.plan.nota?.id)?.aprobado ? "Aprobado" : "Cerrado", cargando = !P.leido && !P.falla, nombre = nombreDe(P.plan.nota?.titulo);
  const id = P.plan.nota?.id, borrador = v === "pasos" ? P.borradores.get(id) : null;
  const avance = v === "pasos" && plan.pasos.length ? pasosActuales() : null;
  clearTimeout(P.reloj);
  // El cupo se renueva a una hora: ahí «Reintentar» se activa solo.
  const renueva = Math.min(...(avance?.teToca ?? []).map((t) => t.renueva).filter(Boolean));
  if (Number.isFinite(renueva)) P.reloj = setTimeout(() => { P.firma = ""; pintar(); }, Math.min(renueva - Date.now() + 500, 2 ** 31 - 1));
  // Con avance, el plan está aprobado aunque la lista de planes todavía no lo sepa.
  const dice = avance?.aprobado ? "Aprobado" : estado;
  // Editando, solo se redibuja por lo que haces tú: que la nota cambie por detrás no te mueve el cursor.
  const firma = borrador ? JSON.stringify(["editar", id, borrador.v, nombre]) : JSON.stringify([v, id, hayArchivos(), nombre, leido().contenido, [...nuevas()], activo, P.ocupado, P.porQue, versionDeToques(), P.encargo, P.falla, dice, cargando,
    avance && [avance.aprobado, avance.falla, avance.sinGitHub, avance.titulo, avance.resumen, avance.teToca, avance.comenzar, avance.pasos, avance.sueltos], P.programados && [...P.programados.pasos], P.lista?.find((p) => p.id === id)?.caja]);
  if (firma === P.firma && caja.firstChild) return;
  const viejo = caja.querySelector(".plan-cuerpo");
  if (viejo) P.alturas.set(viejo.dataset.vista, viejo.scrollTop);
  const enfocado = viejo?.contains(document.activeElement), foco = enfocado ? document.activeElement.id : "", arriba = caja.querySelector(".plan-cabeza, .plan-pestanas") && document.activeElement.closest?.(".plan-cabeza, .plan-pestanas") && caja.contains(document.activeElement) ? document.activeElement.dataset.vista ?? (document.activeElement.matches(".gestor-ver-chat") ? "ver-chat" : "volver") : null;
  P.firma = firma;

  const decididas = de(plan, "decidida").length;
  const sub = P.falla ? "No pude leer la nota del plan" : cargando ? "Abriendo…" : !plan.ideas.length ? (activo ? "Se arma mientras conversan" : dice)
    : `${activo ? "" : `${dice}. `}${cuantas(decididas, "decidida", "decididas")}, ${f.length ? `${f.length} por decidir` : "nada pendiente"}`;
  const volver = activo ? "" : el("button", { type: "button", className: "plan-volver", textContent: "‹ Todos los planes", onclick: () => {
    const id = dejarPlan();
    $("chat-plan").querySelector(`[data-plan="${CSS.escape(id ?? "")}"]`)?.focus();
  } });
  // En los pasos, como el boceto: la caja del plan y en qué va (cuántos van ya lo dice la lista de al lado).
  const caja_ = P.lista?.find((p) => p.id === id)?.caja, cuenta = avance?.aprobado ? enQueVa(avance) : "";
  const cabeza = el("header", { className: "plan-cabeza" }, volver,
    el("div", { className: "plan-titulo" }, el("h3", { textContent: nombre.charAt(0).toUpperCase() + nombre.slice(1) }), el("p", { textContent: cuenta && !P.falla ? [caja_, cuenta].filter(Boolean).join(" · ") : sub })),
  );
  const pestanas = el("div", { className: "plan-pestanas" },
    el("div", { className: "plan-vistas", role: "group", ariaLabel: "Cómo ver el plan" }, ...Object.entries(VISTAS).filter(([k]) => k !== "archivos" || (id && hayArchivos())).map(([k, t]) => {
      // La pestaña se marca al tiro y la vista se dibuja después.
      const b = el("button", { type: "button", ariaPressed: String(k === v), onclick: () => {
        for (const x of b.parentElement.children) x.setAttribute("aria-pressed", String(x === b));
        trasPintar("vista", () => { if (P.plan?.nota?.id === id) elegir(k); });
      } }, t, k === "foco" && f.length ? el("i", { textContent: f.length }) : "");
      b.dataset.vista = k;
      return b;
    })), v === "pasos" && !borrador && id && plan.pasos.length ? el("button", { type: "button", className: "plan-editar-abrir", ariaLabel: "Editar pasos", onclick: () => editar(id) }, dibujo("lapiz"), el("span", { textContent: "Editar pasos" })) : "");
  const hayAlgo = plan.ideas.length || plan.idea || plan.pasos.length;
  const cuerpo = el("div", { className: "plan-cuerpo", tabIndex: 0, role: "region", ariaLabel: `Plan, vista ${VISTAS[v]}` },
    borrador ? editor(id) : v === "archivos" ? vistaDeArchivos(id, () => sesionesDelPlan(id)) : hayAlgo ? VER[v](plan, nombre, avance) : v === "pasos" && id && !activo && !cargando && !P.falla ? VER.pasos(plan) : P.falla || cargando ? "" : vacio(activo ? "Todavía no hay ideas. Aparecen aquí a medida que conversan." : "Este plan quedó sin ideas anotadas."));
  cuerpo.dataset.vista = v;
  const pie = el("footer", { className: "plan-pie" });
  if (P.encargo) pie.append(el("span", {}, el("b", { textContent: "Listo para mandar. " }), "Contéstale en la tarjeta del chat."));
  pie.append(el("button", { type: "button", className: "pildora plan-al-chat", textContent: P.encargo ? "Ver la tarjeta" : "Al chat", onclick: alChat }));
  pie.classList.toggle("solo-celular", !P.encargo);
  caja.replaceChildren(cabeza, pestanas, cuerpo, pie);
  if (P.alturas.get(v)) cuerpo.scrollTop = P.alturas.get(v); // recién dibujado ya parte arriba: ponerlo obliga a acomodar todo
  const antesEnfocado = foco && cuerpo.querySelector(`#${CSS.escape(foco)}`);
  if (antesEnfocado) antesEnfocado.focus({ preventScroll: true });
  else if (enfocado) cuerpo.focus({ preventScroll: true });
  else if (arriba === "ver-chat") queueMicrotask(() => queueMicrotask(() => caja.querySelector(".gestor-ver-chat")?.focus({ preventScroll: true }))); // gestor.js lo repone al oír «plan-pintado»
  else if (arriba) caja.querySelector(arriba === "volver" ? ".plan-volver" : `[data-vista="${arriba}"]`)?.focus({ preventScroll: true });
  // Lo nuevo, a la vista (una vez por cambio).
  const marcaNueva = [...nuevas()].join("|");
  if (marcaNueva && marcaNueva !== P.destacado && ladoAbierto() === "chat-plan") {
    P.destacado = marcaNueva;
    cuerpo.querySelector(".plan-nuevo")?.scrollIntoView({ block: "nearest" });
  }
}

// Sin plan en curso: todos los planes. Paso 316: el estado de cada uno, con su palabra y su color, y su lugar en la lista (paso 323).
const CLASE_DE = { fallo: "duda", toca: "duda", sigue: "despues", curso: "propuesta", duda: "duda", quieto: "despues", prep: "despues", listo: "decidida" };
// Un clic en el gestor lo pregunta varias veces seguidas con los mismos datos: se calcula una y vale hasta terminar ese turno.
let deEsteTurno = null;
function encargosAhora() {
  const con = [P.encargosLista, P.chat, P.ultimo, P.pidiendo, P.lista, P.prsLista, versionDeAbiertos(), arranquesDe()];
  if (deEsteTurno && con.every((x, i) => x === deEsteTurno.con[i])) return deEsteTurno;
  if (!deEsteTurno) setTimeout(() => (deEsteTurno = null));
  const filas = new Map([...(P.encargosLista ?? []), ...P.chat].map((f) => [f.id, f]));
  return (deEsteTurno = { con, encargos: encargosDe(filas.values(), P.ultimo, Date.now(), P.pidiendo), va: null });
}
// null: todavía no se sabe (no llegaron los encargos).
function comoVa() {
  if (!P.encargosLista) return (P.lista ?? []).map(() => null);
  const ahora = encargosAhora(), { encargos } = ahora;
  if (ahora.va) return ahora.va;
  // Con muchos planes, calcularlos todos en cada redibujo pegaba la página. Solo se rehace el que cambió, o todos si cambió algo común.
  const t = Date.now(), comun = JSON.stringify([Math.floor(t / 60e3), versionDeAbiertos(), arranquesDe(), encargos.map((e) => [e.id, e.estado, e.desde, e.hasta, e.motivo, e.duda?.nombre, e.reintento, e.reintentarId, e.porQueNo, e.renueva, e.renueva > t, e.programado, e.plan, e.sesion, e.prs, e.resultado?.length])]);
  if (comun !== sabidos.comun || P.prsLista !== sabidos.prs) sabidos = { comun, prs: P.prsLista, planes: new Map() };
  const prs = segunLista(P.prsLista ?? new Map());
  return ahora.va = (P.lista ?? []).map((p) => {
    const s = sabidos.planes.get(p.id);
    if (s && s.contenido === p.contenido && s.aprobado === p.aprobado) return s.va;
    const va = estadoDePlan({ planId: p.id, pasos: p.pasos, contenido: p.contenido, aprobado: p.aprobado, encargos, prs });
    sabidos.planes.set(p.id, { contenido: p.contenido, aprobado: p.aprobado, va });
    return va;
  });
}
let sabidos = { comun: "", prs: null, planes: new Map() };
// Paso 323: un tramo por paso, con el estado de cada uno (no siempre se terminan en orden).
const tramos = (va) => el("span", { className: "plan-tramos", ariaHidden: "true" }, ...va.pasos.map((e) => el("i", { className: `tramo-${e}` })));
// Lo único que importa ahora de un plan: lo que te espera (y de qué paso) y el paso en que va. Con algo tuyo, el paso solo si corre.
const corriendo = (va) => va?.estado === "ejecutando" || !!va?.pasos.includes("curso");
function ahoraDe(va) {
  const f = va?.falta, paso = (n, texto) => el("p", { className: "plan-fila-ahora" }, el("span", { textContent: n }), ` ${texto}`);
  if (!f) return va?.actual ? [paso(`Paso ${va.actual.numero}`, partirPaso(va.actual.texto).titulo)] : [];
  const que = f.paso && !/\bpaso \d/.test(f.que) ? `${f.que} (paso ${f.paso})` : f.que;
  return [el("p", { className: "plan-fila-toca" }, el("strong", { textContent: que }), va.mas ? ` y ${va.mas} más` : ""),
    f.razon ? el("p", { className: "plan-fila-ahora", textContent: f.razon }) : "",
    corriendo(va) && va.actual ? paso(`Paso ${va.actual.numero} en marcha`, partirPaso(va.actual.texto).titulo) : ""];
}
function filaDePlan(p, va) {
  const visto = estadoVisibleDePlan(va), [estado, tono] = va ? [ESTADO[aCinco(visto)].nombre, CLASE_DE[visto]] : [P.fallaLista ? "Sin revisar" : "Revisando…", "despues"];
  const nombre = nombreDe(p.titulo), titulo = nombre.charAt(0).toUpperCase() + nombre.slice(1), c = va?.comenzar, verbo = c?.seguir ? "Seguir" : "Comenzar";
  // El título abre el plan y su ::after cubre la fila entera; «Comenzar» queda encima.
  const abrir = el("button", { type: "button", className: "plan-fila-abrir", textContent: titulo, onclick: () => abrirPlan(p) });
  abrir.dataset.plan = p.id;
  abrir.setAttribute("aria-describedby", `plan-va-${p.id} plan-ahora-${p.id}`); // el lector oye el estado y lo que falta
  const cuenta = !va ? "" : !va.total ? "Sin pasos" : va.sinAnotar ? "Sin avance anotado" : `${va.hechos} de ${va.total}`;
  return el("li", { className: `plan-fila e-${tono}` },
    el("div", { className: "plan-fila-texto" }, abrir, el("div", { id: `plan-ahora-${p.id}`, className: "plan-fila-detalle" }, ...ahoraDe(va))),
    el("div", { id: `plan-va-${p.id}`, className: "plan-fila-va" }, el("span", { className: "plan-fila-estado", textContent: estado }),
      cuenta ? el("span", { className: "plan-fila-cuenta" }, cuenta, va.total && !va.sinAnotar ? el("span", { className: "plan-oculto", textContent: " pasos hechos" }) : "") : "",
      va?.total ? tramos(va) : ""),
    c && P.comenzar ? el("button", { type: "button", className: "pildora plan-comenzar partir", disabled: P.ocupado, textContent: `${verbo} el paso ${c.numero}`,
      ariaLabel: `${verbo} el paso ${c.numero} de ${nombre}`, onclick: () => comenzarPaso(p, c.numero) }) : "",
    botonReenviar(va?.falta, nombre));
}
// Lo que no se pudo se reenvía desde la misma fila: mismo encargo, y ese toque es tu «sí».
function botonReenviar(f, nombre) {
  const r = f?.reintentar;
  if (!r || !P.reintentar) return "";
  const x = el("button", { type: "button", className: "pildora plan-comenzar", disabled: r.pidiendo, textContent: r.pidiendo ? "Reintentando…" : textoReintentar(r.renueva, undefined, r.programado),
    ariaLabel: `${textoReintentar(r.renueva, undefined, r.programado)}${f.paso ? ` el paso ${f.paso}` : ""} de ${nombre}`, onclick: () => { x.disabled = true; P.reintentar(r.id, r); } });
  if (!r.pidiendo) alRenovarse(x, r.renueva, r.programado);
  return x;
}
// Bajo el título, solo lo que se mueve; con todo quieto, cuántos hay.
function resumenDeLista(va) {
  if (P.fallaLista) return P.lista ? "No pude actualizar la lista" : "No pude leer tus planes";
  const toca = va.filter((x) => x?.estado === "toca").length, corre = va.filter(corriendo).length;
  return [toca && cuantas(toca, "te espera", "te esperan"), corre && `${corre} en marcha`].filter(Boolean).join(", ") || cuantas(va.length, "plan", "planes");
}
function pintarLista(caja) {
  const va = comoVa();
  const firma = JSON.stringify(["lista", (P.lista ?? []).map((p) => [p.id, p.titulo]), va, P.fallaLista, P.ocupado]);
  if (firma === P.firma && caja.firstChild) return;
  P.firma = firma;
  const viejo = caja.querySelector(".plan-lista"), arriba = viejo?.parentElement.scrollTop ?? 0;
  const foco = viejo?.contains(document.activeElement) ? document.activeElement.closest("li")?.querySelector("[data-plan]")?.dataset.plan : null;
  // Primero lo que te espera y al final lo terminado; dentro de cada estado, del más nuevo al más antiguo.
  const filas = (P.lista ?? []).map((p, i) => [p, va[i]]);
  if (va.every(Boolean)) filas.sort((a, b) => ORDEN_DE_PLANES.indexOf(estadoVisibleDePlan(a[1])) - ORDEN_DE_PLANES.indexOf(estadoVisibleDePlan(b[1])));
  const cuerpo = el("div", { className: "plan-cuerpo" }, filas.length ? el("ul", { className: "plan-lista" }, ...filas.map(([p, v]) => filaDePlan(p, v)))
    : vacio(P.fallaLista ? "No pude leer tus planes." : "Todavía no hay planes. Pídele uno a Martita o toca + para crearlo."));
  caja.replaceChildren(el("header", { className: "plan-cabeza" }, el("div", { className: "plan-titulo" }, el("h3", { textContent: "Planes" }),
    el("p", { textContent: resumenDeLista(va) }))), cuerpo,
    el("footer", { className: "plan-pie solo-celular" }, el("button", { type: "button", className: "pildora plan-al-chat", textContent: "Al chat", onclick: alChat })));
  cuerpo.scrollTop = arriba;
  if (foco) cuerpo.querySelector(`[data-plan="${CSS.escape(foco)}"]`)?.focus({ preventScroll: true });
}

// En el celular, con el plan plegado, una tira arriba del chat cuenta lo último.
function tira(hay, plan, f, activo) {
  const t = $("chat-plan-tira");
  if (!t) return;
  t.hidden = !hay || !activo;
  if (t.hidden) return t.replaceChildren();
  const ultima = plan.ideas.findLast((i) => nuevas().has(clave(i.texto)));
  t.replaceChildren(el("b", { textContent: f.length ? `Falta decidir ${f.length}` : plan.ideas.length ? "Nada pendiente" : "Modo plan" }),
    el("span", { textContent: ultima ? `${ESTADOS[ultima.estado]}: ${ultima.texto}` : "El plan se arma aquí" }),
    el("strong", { textContent: "Ver plan" }));
  t.onclick = () => { abrirLado("chat-plan"); pintar(); };
}

// ---------- Paso 328: lo que usa el gestor (gestor.js) ----------
const verSesion = (e) => document.dispatchEvent(new CustomEvent("ver-sesion", { detail: claveDeSesion(e) }));
function irAlPaso() {
  const li = $("chat-plan").querySelector(`.plan-avance .avance-paso[data-paso="${Number(P.irA)}"]`);
  if (!li) return; // todavía se está leyendo
  P.irA = null;
  const d = li.querySelector("details");
  if (li.hidden) $("chat-plan").querySelector("#av-hechos")?.click();
  if (d) d.open = true;
  li.scrollIntoView({ block: "nearest" });
}
export function datosDelGestor() {
  return { planes: P.lista ?? [], va: comoVa(), encargos: encargosAhora().encargos, prs: P.prsLista,
    actual: P.plan?.nota?.id ?? null, hayPlan: !!P.plan, pidiendo: P.pidiendo, filas: P.todo, unidos: prsUnidos(P.todo), ocupado: P.ocupado, porQue: P.porQue, programados: P.programados?.pasos, leyendo: !P.lista && !P.fallaLista, falla: P.fallaLista };
}
// Paso 339: las sesiones de un plan, para saber de cuáles son los archivos que dejaron.
function sesionesDelPlan(id) {
  const { planes, encargos } = datosDelGestor(), lugares = lugaresDe(planes, encargos);
  return [...new Set(encargos.filter((e) => lugares.get(e.id)?.plan === id).map(claveDeSesion))];
}
// Abre un plan (y, si se dice, lo deja en ese paso).
export function abrirPlanDelGestor(id, paso = null) {
  const p = P.lista?.find((x) => x.id === id);
  if (!p) return false;
  if (paso) P.irA = paso;
  // Como en el boceto, el gestor abre en los pasos (con «Te toca»); el plan que se está conversando, donde lo dejaste.
  if (paso || (!vistas[id] && P.curso?.nota?.id !== id)) vistas = recordarVista(vistas, id, "pasos");
  if (P.plan?.nota?.id !== id) {
    soltar();
    P.mirando = { id, titulo: p.titulo };
    P.plan = { activo: P.curso?.nota?.id === id, nota: P.mirando };
    leerNota();
  }
  P.firma = "";
  pintar();
  return true;
}
export const unirDesdeGestor = () => P.unir && unirPr;
export const reintentarDesdeGestor = () => P.reintentar && (async (...x) => llego(await P.reintentar(...x)));
// Paso 352: lo que mandan los botones de «Te toca». Ninguno aprueba nada: Martita contesta y espera tu «sí».
export const comenzarDesdeGestor = () => P.comenzar && comenzarPaso;
export const enviarDesdeGestor = () => P.enviar && ((texto, propuesta, extra) => { P.ocupado = true; return P.enviar(texto, propuesta, extra?.reintentar, null, null, extra).then(llego); });
export const refrescarGestor = async () => { await traerLista(); leerNota(); };
