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
// Seguridad: lo que dice Martita puede traer texto de afuera (una nota, un correo). Nunca se pone como HTML: texto.js
// lo parte en piezas y aquí se dibujan con textContent; solo se enlazan direcciones http(s).
//
// Avisos: una función más en AVISOS. Devuelve una lista de { icono, tono, texto, boton, hacer }.
// tono: "alerta" (rojo), "aviso" (amarillo) o "acento"; los más urgentes van primero.
import { db, el, $, avisar } from "./base.js";
import { icono } from "./dibujos.js";
import { APARTADOS } from "./apartados.js";
import { ir, cajon, pendientesDeApartados } from "./carcasa.js";
import { viejas, explicar } from "./frescura.js";
import { faltaRevisar, abrirRevision } from "./revision.js";
import { conectarServidor, enLinea } from "./servidor.js";
import { leerTexto } from "./texto.js";

// ---------- Avisos ----------
const AVISOS = [
  // Lo que pide cada apartado: lo mismo que dicen sus insignias en la barra (paso 120).
  () => {
    const de = pendientesDeApartados();
    return APARTADOS.filter((a) => de.get(a.id)).map((a) => ({ icono: a.icono, ...de.get(a.id), texto: `${a.nombre}: ${de.get(a.id).texto}`, boton: "Ver", hacer: () => ir(a.id) }));
  },
  // Lo que dejó de llegar solo (paso 114).
  () => viejas().map(({ fuente, ultimo, hace }) => ({ icono: fuente.icono, tono: "aviso", boton: "¿Qué reviso?", hacer: () => explicar(fuente),
    texto: `${fuente.nombre}: ${ultimo ? `lo último llegó hace ${hace} días` : "todavía no llega nada"}` })),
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
function mirar(boton = document.querySelector(".dock .martita")) {
  if (!boton) return;
  const n = avisos().length, s = sinLeer();
  boton.classList.toggle("con-avisos", n + s > 0);
  boton.setAttribute("aria-description", [s && `${s} ${s === 1 ? "mensaje nuevo" : "mensajes nuevos"}`, n && `${n} ${n === 1 ? "aviso" : "avisos"}`].filter(Boolean).join(", ") || "Sin avisos");
  if (abierto()) dibujarAvisos();
}
document.addEventListener("datos", () => mirar());
setInterval(() => mirar(), 60_000);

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

// Lo que llega (de la base, del tiempo real o de lo que acabas de escribir) se junta por id.
function recibir(filas) {
  for (const f of filas) {
    if (f.conversacion && f.conversacion !== CONVERSACION) continue;
    C.filas.set(f.id, { ...C.filas.get(f.id), ...f, local: f.local ?? false });
  }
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
      if (eventType === "DELETE") { if (C.filas.delete(old?.id)) alCambiar(); return; }
      if (fila?.conversacion === CONVERSACION) recibir([fila]);
    })
    .subscribe((estado) => {
      if (este !== C.canal) return;
      if (estado === "SUBSCRIBED" && C.cargado) traer(); // volvió: por si algo llegó mientras estaba cortado
      if (!["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(estado) || !C.conectado) return;
      clearTimeout(rehacer);
      rehacer = setTimeout(() => C.conectado && este === C.canal && abrirCanal(), 5000);
    });
  C.canal = este;
}
function conectar() {
  if (C.conectado) return;
  C.conectado = true;
  abrirCanal();
  traer();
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
  $("chat-mensajes")?.replaceChildren();
  vigilarEspera();
}
// Con sesión se escucha desde el comienzo (así el botón brilla si Martita te escribe con el cajón cerrado).
db.auth.onAuthStateChange((_evento, sesion) => setTimeout(() => (sesion ? conectar() : desconectar()))); // fuera del aviso de Supabase, como pide su guía
document.addEventListener("visibilitychange", () => { if (!document.hidden && C.conectado) { traer(); marcarVisto(); } });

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
async function enviar(texto) {
  texto = texto.trim();
  if (!texto) return;
  const fila = { id: crypto.randomUUID(), conversacion: CONVERSACION, canal: "web", autor: "agustin", texto };
  recibir([{ ...fila, estado: "pendiente", error: null, datos: {}, responde_a: null, creado: new Date().toISOString(), local: true }]);
  bajar(true);
  const { error } = await db.from("martita_mensajes").insert(fila);
  if (error) recibir([{ id: fila.id, estado: "error", error: `No se envió: ${error.message}`, local: true }]);
}
// Reintentar: el que falló se borra (era tuyo) y se manda de nuevo, así la conversación queda limpia.
async function reintentar(f) {
  C.filas.delete(f.id);
  alCambiar();
  if (!f.local) {
    const { error } = await db.from("martita_mensajes").delete().eq("id", f.id);
    if (error) { avisar(`No pude reintentar: ${error.message}`); return traer(); }
  }
  enviar(f.texto);
}

// ---------- El cajón ----------
// Lo llama carcasa.js (CAJONES en apartados.js): iniciar una vez, dibujar al llegar datos, alAbrir al abrirlo.
export function iniciarMartita() {
  $("martita").querySelector(".chat-cara").replaceChildren(icono("martita"));
  const form = $("chat-form"), campo = $("chat-texto"), boton = form.querySelector(".enviar");
  boton.replaceChildren(icono("flecha"));
  const ajustar = () => {
    campo.style.height = "auto";
    campo.style.height = Math.min(campo.scrollHeight, 168) + "px";
    boton.disabled = !campo.value.trim();
  };
  campo.addEventListener("input", ajustar);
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
export function dibujarMartita() {
  if (abierto()) dibujarAvisos();
}
export function alAbrirMartita() {
  conectar();
  conectarServidor().then(() => { C.servidor = true; dibujarEstado(); }, () => {});
  dibujarAvisos();
  dibujarMensajes();
  bajar();
  marcarVisto();
  if (matchMedia("(hover: hover)").matches) $("chat-texto").focus({ preventScroll: true }); // en el teléfono no: abriría el teclado
}

function alCambiar() {
  vigilarEspera();
  if (abierto()) { dibujarMensajes(); marcarVisto(); }
  mirar();
}

// Arriba: si el servidor (y con él Martita) está en línea, y sus luces se encienden mientras piensa.
function dibujarEstado() {
  const t = $("chat-estado");
  if (!t) return;
  const vivo = enLinea();
  t.textContent = !C.servidor ? "" : vivo ? "En línea" : "El servidor no responde: te leerá cuando vuelva";
  t.dataset.vivo = vivo;
  $("martita").classList.toggle("pensando", esperando().some((f) => f.estado === "procesando"));
}

function dibujarAvisos() {
  const lista = avisos(), caja = $("chat-avisos");
  if (!caja) return;
  caja.hidden = !lista.length;
  if (!lista.length) return caja.replaceChildren();
  // Abiertos la primera vez en el computador; en el teléfono, plegados (le dejan la pantalla a la conversación).
  const abiertos = caja.querySelector("details")?.open ?? !matchMedia("(max-width: 700px)").matches;
  caja.replaceChildren(el("details", { open: abiertos },
    el("summary", {}, lista.length === 1 ? "1 aviso" : `${lista.length} avisos`),
    el("ul", {}, ...lista.map((a, i) => {
      const li = el("li", {}, icono(a.icono), el("p", { textContent: a.texto }),
        el("button", { type: "button", className: "pildora", textContent: a.boton, onclick: () => { cajon("martita", false); a.hacer(); } }));
      li.style.setProperty("--c", `var(--${a.tono})`);
      li.style.setProperty("--i", i);
      return li;
    }))));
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

function dibujarMensajes() {
  const lista = $("chat-mensajes");
  if (!lista) return;
  const estabaAbajo = cerca(), antes = lista.lastElementChild;
  const hijos = [];
  if (C.error) hijos.push(pieza("error", C.error, () => el("p", { className: "chat-error", role: "alert", textContent: C.error })));
  else if (!C.cargado) hijos.push(pieza("cargando", "", () => el("p", { className: "chat-cargando", textContent: "Cargando la conversación…" })));
  else if (!C.filas.size) hijos.push(pieza("vacio", "", vacio));
  if (C.hayMas) hijos.push(pieza("mas", "", () => el("button", { type: "button", className: "chat-mas", textContent: "Ver mensajes anteriores", onclick: anteriores })));
  let dia = "";
  for (const f of ordenados()) {
    const d = new Date(f.creado).toLocaleDateString("sv-SE");
    if (d !== dia) { dia = d; hijos.push(pieza("dia-" + d, nombreDelDia(d), () => el("p", { className: "chat-dia", textContent: nombreDelDia(d) }))); }
    hijos.push(pieza(f.id, firma(f), () => mensaje(f)));
  }
  // Martita propuso borrar algo (el cerebro no borra sin tu «sí»): bajo su pregunta, los botones para contestarle.
  const ultimo = ordenados().at(-1);
  if (ultimo?.autor === "martita" && ultimo.datos?.por_confirmar?.length && Date.now() - Date.parse(ultimo.creado) < 30 * 60e3) {
    hijos.push(pieza("confirmar-" + ultimo.id, "", () => el("div", { className: "chat-confirmar", role: "group", ariaLabel: "¿Confirmas que Martita borre esto?" },
      el("button", { type: "button", className: "peligro", textContent: "Sí, bórralo", onclick: () => enviar("Sí, bórralo.") }),
      el("button", { type: "button", textContent: "No, déjalo", onclick: () => enviar("No, déjalo.") }))));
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
  for (const [clave, v] of elementos) if (!v.x.isConnected) elementos.delete(clave);
  dibujarEstado();
  // Si estabas abajo, se queda abajo; si estabas leyendo más arriba y llegó algo, aparece «Mensajes nuevos».
  if (estabaAbajo) bajar();
  else if (lista.lastElementChild !== antes) $("chat-bajar").hidden = false;
}

const firma = (f) => [f.estado, f.texto, f.error, f.local, f.canal, f.datos?.herramientas?.length ?? 0].join("|");

function mensaje(f) {
  const suyo = f.autor === "martita";
  const burbuja = el("div", { className: "burbuja" });
  if (suyo) burbuja.append(...bloques(f.texto));
  else burbuja.textContent = f.texto; // lo tuyo, tal cual lo escribiste
  const pie = el("div", { className: "chat-pie" }, el("time", { dateTime: f.creado, textContent: new Date(f.creado).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" }) }));
  if (f.canal && f.canal !== "web") pie.append(el("span", { textContent: "por " + (PUERTAS[f.canal] ?? f.canal) }));
  if (suyo) {
    const hizo = herramientas(f.datos);
    if (hizo) pie.append(el("span", { className: "hizo" + (f.datos?.borrados?.length ? " borro" : ""), textContent: hizo, title: detalle(f.datos) }));
    pie.append(el("button", { type: "button", className: "copiar", textContent: "Copiar", ariaLabel: "Copiar la respuesta", onclick: () => copiar(f.texto) }));
  }
  if (f.estado === "error") {
    pie.append(el("span", { className: "fallo", textContent: f.error || "Martita no pudo responder" }),
      el("button", { type: "button", className: "reintentar", textContent: "Reintentar", onclick: () => reintentar(f) }));
  }
  const x = el("article", { className: `chat-msg ${suyo ? "de-martita" : "mio"}` }, burbuja, pie);
  x.dataset.estado = f.estado;
  x.setAttribute("aria-label", suyo ? "Martita dice" : "Tú dices");
  return x;
}
const PUERTAS = { consola: "consola", whatsapp: "WhatsApp", voz: "voz", robot: "el robot", timer: "su cuenta", sistema: "el sistema" };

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
  return el("div", { className: "chat-hola" }, icono("martita"),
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
  e.target.disabled = true;
  await traer(ordenados()[0]?.creado);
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
