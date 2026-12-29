// Paso 305 (D1): los bloques programados dentro de la web: se les buscan los datos y se dibuja su marco (título, cargando,
// error). Paso 306 (D2): los que hace la IA de cada persona (bloques-datos.js), con lo que ella les deja hacer, además del
// que viene con la web (el gráfico de hábitos, de solo lectura).
import { el, db, datos, dia, nombreDe, pedirRecarga, sesion, escribir } from "./base.js";
import { abrirCaja } from "./caja.js";
import { formulario } from "./panel.js";
import { categoriaDeSuscripciones, periodoElegido, anotar } from "./finanzas.js";
import { habitosParaElBloque, TOPES } from "./caja-reglas.js";
import { bloques, esMio, misBloques, deOtros, apagadoGeneral, versionDe, permitir, archivosDe, leerArchivo } from "./bloques-datos.js";
import { serviciosDe, crearInternet, CADA } from "./bloques-servicios.js";
import { abrirBloque, usoDe } from "./bloques-panel.js";
import { menuEn } from "./menu.js";
import { anchoEn } from "./grilla.js";
import { anchoDe, altoDe } from "./resumenes.js";
import { limpiarSecciones, conCambio } from "./vista-carpeta.js";
import { abrirEditarBloque } from "./editar-bloque.js";

// Lo que escribe un bloque puede ser una cosa, un registro o una conexión.
const loEscrito = () => pedirRecarga("escritura", ["nodos", "registros", "conexiones"]);
// Los que vienen con la web. Su código está en docs/bloques/.
export const PROGRAMADOS = {
  habitos: { nombre: "Constancia de hábitos", archivo: "../bloques/habitos.js", permisos: ["leer:registros:habito"], usa: "Solo lee tus hábitos. No escribe ni usa internet." },
  // Paso 318: usa todo lo que la caja deja dibujar, con datos inventados. La ve solo la cuenta dueña: sirve para probar en un teléfono.
  muestra: { nombre: "Muestra visual", alto: 3, archivo: "../bloques/muestra.js", permisos: [], usa: "Datos inventados. No lee nada tuyo.", soloDuena: true,
    archivos: [{ nombre: "cerros", tipo: "image/webp", ruta: "../bloques/muestra/cerros.webp" }, { nombre: "gloock", tipo: "font/woff2", ruta: "../bloques/muestra/gloock.woff2" }] },
};

// Lo que la web sabe entregar. Cada servicio arma su consulta entera: del bloque no llega ningún filtro.
const SERVICIOS = { "leer:registros:habito": leerHabitos };
async function leerHabitos() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) throw new Error("Sin sesión");
  // datos.registros trae solo las últimas 14 semanas: aquí van todos, de a 1000 (el tope de la base).
  const filas = [];
  for (let i = 0; i <= TOPES.filas; i += 1000) {
    const { data, error } = await db.from("registros").select("id, fecha, titulo, nodo_id, nodo:nodos!registros_nodo_id_fkey(titulo)")
      .eq("clase", "habito").eq("owner_id", session.user.id).order("fecha").order("id").range(i, i + 999);
    if (error) throw error;
    filas.push(...data);
    if (data.length < 1000) break;
  }
  return habitosParaElBloque(filas, dia);
}

// El estilo de la web para la caja: las variables de estilos.css que eligió la persona, ya resueltas.
const VARIABLES = ("texto suave tenue linea acento acento-fondo sobre-acento bien alerta alerta-suave aviso aviso-suave sans radio radio-2xs radio-xs radio-s radio-m radio-l pildora " +
  "letra-3xs letra-2xs letra-xs letra-s letra-m letra-l letra-xl letra-2xl letra-3xl letra-4xl letra-5xl interletra-texto interletra-titulo interletra-grande " +
  "espacio-1 espacio-2 espacio-3 espacio-4 espacio-5 espacio-6 rapido normal pausado curva alto-control alto-chico").split(" ").map((v) => "--" + v);
function estiloDeLaWeb() {
  const r = document.documentElement, c = getComputedStyle(r);
  return { variables: Object.fromEntries(VARIABLES.map((v) => [v, c.getPropertyValue(v).trim()])), oscuro: r.dataset.tema === "oscuro" };
}
// La letra: la caja no puede bajarla, así que la web le pasa los bytes. Sin ella se ve con la letra del equipo.
const letras = new Map();
function bytesDeLaLetra(nombre) {
  if (!letras.has(nombre)) letras.set(nombre, (async () => {
    const hoja = [...document.querySelectorAll('link[rel="stylesheet"][href^="https://fonts.googleapis.com/"]')].find((l) => l.href.includes("family=" + nombre.replaceAll(" ", "+")));
    const css = hoja && await (await fetch(hoja.href)).text();
    const url = css && css.split("/* latin */")[1]?.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/)?.[1];
    return url ? (await fetch(url)).arrayBuffer() : null;
  })().catch(() => null));
  return letras.get(nombre);
}

// ---------- Lo que hace correr un bloque ----------
// Corre solo mientras se ve: fuera de la pantalla se cierra. fuente() entrega { nombre, codigo, permisos, servicios } o falla.
// La marca «abierto» se borra al cerrar el bloque o al salir bien de la página. Si sigue ahí al cargar, la página se cayó o se
// pegó con el bloque puesto (nadie puede ponerle tope de memoria): no se abre solo de nuevo, se pregunta.
const marca = (cual) => "caja-abierta:" + cual;
const conSesion = (f) => { try { return f(sessionStorage); } catch { return null; } };
// alMostrar(b): se dibujó b, lo que entregó fuente(). alCaer(texto, b): el bloque b falló andando. alSenalar(parte): la persona señaló una parte (los dos, para el boceto del paso 324).
export function motor(donde, { cual, fuente, tarjeta = donde, puede = () => true, alVerse = () => {}, alCaer = () => {}, alMostrar = () => {}, alSenalar, confia = () => false }) {
  const estado = el("p", { className: "vacio", role: "status" }), lugar = el("div", { className: "lugar-caja" });
  // Paso 358: un enlace se abre afuera de la caja. En un bloque tuyo, al tiro; en los demás, primero se ve adónde lleva.
  const salida = el("div", { className: "aviso-bloque" });
  const sinSalida = () => salida.remove(); // está en la página solo mientras pregunta
  const alEnlace = (url) => {
    if (confia()) return void window.open(url, "_blank", "noopener,noreferrer");
    salida.replaceChildren(el("p", {}, "Este enlace lleva a ", el("b", { textContent: url })),
      el("a", { href: url, target: "_blank", rel: "noopener noreferrer", textContent: "Abrir", onclick: () => setTimeout(sinSalida) }),
      el("button", { type: "button", textContent: "No abrir", onclick: sinSalida }));
    donde.prepend(salida);
    salida.scrollIntoView({ block: "nearest" });
  };
  donde.append(lugar, estado);
  let caja = null, turno = 0, abriendo = false, fallo = false, seVe = false, apagar, letra = "", vivo = true, senalando = false, puesto = null, cambios = 0;

  const marcar = () => conSesion((s) => s.setItem(marca(cual), "1"));
  const desmarcar = () => conSesion((s) => s.removeItem(marca(cual)));
  const cerrar = () => { turno++; abriendo = false; sinSalida(); if (caja) { caja.cerrar(); caja = null; desmarcar(); } };
  const conLetra = async () => {
    const nombre = getComputedStyle(document.documentElement).getPropertyValue("--sans").match(/^\s*"([^"]+)"/)?.[1];
    if (!nombre || nombre === letra || !caja) return;
    const suya = caja, bytes = await bytesDeLaLetra(nombre);
    if (bytes && caja === suya) { letra = nombre; caja.letra(nombre, bytes); }
  };
  const fallar = (texto) => {
    caja = null; fallo = true; desmarcar();
    lugar.style.minHeight = "";
    estado.replaceChildren("Este bloque se detuvo. " + texto + " ", el("button", { type: "button", textContent: "Volver a abrirlo", onclick: () => { fallo = false; abrir(); } }));
  };
  const sePuede = () => vivo && seVe && !document.hidden && datos.cargado && puede();
  async function abrir() {
    if (caja || abriendo || fallo || !sePuede()) return;
    abriendo = true;
    const mio = ++turno;
    estado.textContent = "Cargando…";
    try {
      const b = await fuente();
      if (mio !== turno) return; // se cerró o cambió mientras se leía
      if (!sePuede()) { estado.textContent = ""; return; }
      letra = "";
      marcar(); puesto = b;
      caja = abrirCaja(lugar, { ...b, estilo: estiloDeLaWeb(), alFallar: (t, elAnterior) => {
        fallar(t);
        if (elAnterior) yo.reabrir(); else alCaer(t, puesto); // se cayó el que ya se iba: el nuevo no tiene la culpa
      }, alSenalar, alEnlace, alDibujar: () => { estado.textContent = ""; lugar.style.minHeight = ""; alMostrar(puesto); } });
      if (fallo) caja = null; else { conLetra(); if (senalando) caja.senalar(true); }
    } catch (e) { if (mio === turno) fallar(e.message); } finally { if (mio === turno) abriendo = false; }
  }
  // Al salir de la vista (otro apartado, otra pestaña, cerrar sesión) se cierra a los pocos segundos. Guarda su alto para no saltar al volver.
  const revisar = () => {
    clearTimeout(apagar);
    if (!vivo) return;
    // Escondida, el celular puede botar la página sin avisar, y eso no es una caída: la marca va solo con la pestaña a la vista.
    if (document.hidden) desmarcar(); else if (caja) marcar();
    alVerse(seVe && !document.hidden);
    caja?.ve(seVe && !document.hidden); // paso 318: fuera de la vista, las animaciones se detienen al momento
    if (!puede()) { cerrar(); estado.textContent = ""; lugar.style.minHeight = ""; } // apagado: al momento
    else if (seVe && !document.hidden) abrir();
    // Con algo escrito sin enviar (se fue a copiar un dato a otra app) se espera 10 minutos antes de cerrarlo.
    else apagar = setTimeout(() => { if (caja) { lugar.style.minHeight = lugar.offsetHeight ? lugar.offsetHeight + "px" : ""; cerrar(); } }, caja?.escrito() ? 600_000 : 3000);
  };
  addEventListener("pagehide", desmarcar);
  if (conSesion((s) => s.getItem(marca(cual)))) fallar("La última vez la página se cerró mal con él abierto.");
  const mira = new IntersectionObserver((xs) => { seVe = xs.at(-1).isIntersecting; revisar(); });
  mira.observe(tarjeta); // la tarjeta entera: un aviso largo puede dejar el dibujo más abajo
  document.addEventListener("visibilitychange", revisar);
  const alEstilo = new MutationObserver(() => { caja?.estilo(estiloDeLaWeb()); conLetra(); });
  alEstilo.observe(document.documentElement, { attributes: true, attributeFilter: ["style", "data-tema", "data-estilo"] });
  const yo = {
    revisar,
    cambio: () => caja?.cambio(),
    senalar(si) { senalando = si; caja?.senalar(si); },
    // Lo que ahora entrega fuente(), en la misma caja: cambia solo lo distinto (caja-marco.js). Cerrada o caída, se abre de nuevo:
    // solo para un código nuevo, porque olvida que el de antes falló.
    async reemplazar() {
      if (!caja) return yo.reabrir();
      const suya = caja, mio = ++cambios, vale = () => vivo && mio === cambios; // solo lo último pedido
      try { const b = await fuente(); if (!vale()) return; if (caja !== suya) return yo.reabrir(); puesto = b; caja.codigo(b); } catch (e) { if (vale()) { cerrar(); fallar(e.message); } }
    },
    seVe: () => seVe && !document.hidden,
    reabrir() { cerrar(); fallo = false; estado.textContent = ""; revisar(); },
    desmontar() {
      vivo = false; cerrar(); clearTimeout(apagar); mira.disconnect(); alEstilo.disconnect();
      removeEventListener("pagehide", desmarcar); document.removeEventListener("visibilitychange", revisar);
    },
  };
  return yo;
}
// Lo que la ventana de antes dejaba puesto al crear una cosa nueva.
const NUEVAS = { suscripcion: () => ({ valores: { activa: true, periodo: "Mensual" }, dentro: categoriaDeSuscripciones() }) };
// Solo cosas que el bloque leyó, y nuevas solo de un tipo que declaró leer. La persona ve el formulario y lo guarda ella.
const conFormulario = (cosaDe, permisos, carpeta) => (cual) => {
  if (cual.startsWith("anotar:")) { const clase = cual.slice(7); if (permisos.includes(`leer:registros:${clase}`)) anotar(clase); return; }
  if (!cual.startsWith("nuevo:")) { const n = datos.nodo.get(cosaDe(cual)); if (n) formulario(n); return; }
  const tipo = cual.slice(6);
  if (permisos.includes(`leer:nodos:${tipo}`) && datos.tipo.has(tipo)) formulario(null, { tipo, dentro: carpeta ?? undefined, ...NUEVAS[tipo]?.() }); // como centro.crear: en la página del bloque
};
const deLaWeb = (cual) => async () => {
  const b = PROGRAMADOS[cual], r = await fetch(new URL(b.archivo, import.meta.url));
  if (!r.ok) throw new Error("No se encontró su código.");
  return { nombre: b.nombre, codigo: await r.text(), permisos: b.permisos, servicios: SERVICIOS, archivos: { lista: b.archivos ?? [], leer: async (nombre) => {
    const x = await fetch(new URL(b.archivos.find((a) => a.nombre === nombre).ruta, import.meta.url));
    if (!x.ok) throw new Error("No se encontró.");
    return x.arrayBuffer();
  } } };
};
// Los de la web también obedecen al apagado de todos. Si la base todavía no lo tiene corren igual; si no se pudo leer, esperan.
const deLaWebPuede = () => bloques.falta || (!!bloques.apagados && !bloques.apagados.has("todos"));
const firmaDeHabitos = () => datos.registros.filter((r) => r.clase === "habito").map((r) => r.id + r.fecha + (datos.nodo.get(r.nodo_id)?.titulo ?? "")).join();

// ---------- Como widget de un apartado (widgets.js) ----------
export function habitosProgramado(v) {
  const m = motor(v, { cual: "habitos", fuente: deLaWeb("habitos"), puede: deLaWebPuede });
  v.append(el("small", { className: "usa-bloque", textContent: PROGRAMADOS.habitos.usa }));
  document.addEventListener("bloques", m.revisar);
  let vieja = "";
  return () => {
    // Llega con cada cambio del centro: al bloque se le avisa solo si cambiaron los hábitos.
    const firma = firmaDeHabitos();
    if (firma !== vieja) { vieja = firma; m.cambio(); }
    if (m.seVe()) m.revisar();
  };
}

// Paso 360: una ventana fija de un apartado que ahora es un bloque programado. Corre el mismo código que se ofrece en la
// galería, con lo que declara (leer y, también escribir) sobre lo mismo que la ventana de antes (tus listas). Si apagaste todos los bloques,
// vuelve la de antes (deAntes). Devuelve { dibujar, cerrar }.
// El nombre y los ajustes que les pones van en una fila tuya, con la misma forma que una sección. Su lugar y su tamaño siguen
// siendo de «Editar apartado».
const VENTANAS = "ajustes-ventanas";
const deVentana = (id) => limpiarSecciones(datos.disposiciones.get(VENTANAS)).find((s) => s.programado === id) ?? { programado: id };
function guardarVentana(id, cambio) {
  const otras = limpiarSecciones(datos.disposiciones.get(VENTANAS)).filter((s) => s.programado !== id), [suya] = conCambio([deVentana(id)], 0, cambio);
  const van = suya.titulo || suya.ajustes ? [...otras, suya] : otras;
  return van.length
    ? escribir(db.from("disposiciones").upsert({ apartado: VENTANAS, columnas: van }, { onConflict: "owner_id,apartado" }), () => datos.disposiciones.set(VENTANAS, van))
    : escribir(db.from("disposiciones").delete().eq("apartado", VENTANAS), () => datos.disposiciones.delete(VENTANAS));
}
export function fijoProgramado(v, { id, nombre, permisos, ajustes, lugar, deAntes, periodo = periodoElegido }) {
  // Las mismas cosas que veía la ventana fija, siempre las de ahora (datos las reemplaza en cada carga).
  const vista = { get yo() { return datos.yo; }, get todos() { return datos.nodos; }, get nodo() { return datos.nodo; }, get tipo() { return datos.tipo; } };
  const dibujo = el("div", { className: "dibujo-bloque" });
  const m = motor(dibujo, { cual: `fijo:${id}@${lugar}`, tarjeta: v, puede: deLaWebPuede, fuente: async () => {
    const r = await fetch(new URL(`../bloques/galeria/${id}.js`, import.meta.url));
    if (!r.ok) throw new Error("No se encontró su código.");
    const suyo = serviciosDe({ manifiesto: { permisos, sitios: [], ajustes }, ajustes: () => deVentana(id).ajustes, db, datos: vista, dia, carpeta: null, puedeEscribir: async () => deLaWebPuede(), internet: () => null, alEscribir: loEscrito, periodo });
    return { nombre, codigo: await r.text(), ...suyo, alFormulario: conFormulario(suyo.cosaDe, permisos) };
  } });
  let antes = null, vieja = "";
  // El título de la ventana queda; lo que la de antes escribe a su lado se borra al volver al bloque.
  const cabeza = v.querySelector(":scope > h3");
  const letrero = [...cabeza?.childNodes ?? []].find((x) => x.nodeType === 3), original = letrero?.data ?? nombre;
  const titular = (t) => { if (letrero && letrero.data !== t) letrero.data = t; };
  const editar = { texto: "Editar bloque…", hacer: () => abrirEditarBloque({ nombre: original, tarjeta: v, seccion: () => deVentana(id), ajustes: Promise.resolve(ajustes), cambiar: (cambio) => guardarVentana(id, cambio), conNombre: !!letrero, conAncho: false }) };
  const nada = !letrero && !ajustes?.length; // sin título a la vista ni ajustes («Suscripciones este mes») no hay qué editar
  if (!nada) v.dataset.menuBloque = ""; // el dedo apretado (menu.js)
  v.opcionesDeBloque = () => (antes || nada ? [] : [editar]); // con la de antes puesta no hay bloque que editar
  v.addEventListener("contextmenu", (e) => {
    // Sobre una cosa del bloque sale el menú de esa cosa, con esto adentro (clic-derecho.js).
    if (e.defaultPrevented || antes || nada || e.target.matches("iframe[data-nodo]") || e.target.closest("input, textarea, select, .editando")) return;
    menuEn(e, [editar]);
  });
  const poner = (...x) => { if (v.sub) v.sub.textContent = ""; v.replaceChildren(...(cabeza ? [cabeza] : []), ...x); };
  const dibujar = () => {
    // También si no se pudo revisar el apagado: la de antes es de la web y no queda la ventana en blanco.
    if (!bloques.falta && (bloques.apagados?.has("todos") || (!bloques.apagados && bloques.fallo))) {
      if (!antes) poner();
      titular(original);
      (antes ??= deAntes(v))();
      return m.revisar();
    }
    if (dibujo.parentElement !== v) { antes = null; poner(dibujo); }
    const suya = deVentana(id);
    titular(suya.titulo ?? original);
    const firma = new Date().toDateString() + JSON.stringify([periodo(), suya.ajustes]) + firmaDe(permisos); // con el día: pasada la medianoche «hoy» es otro
    if (firma !== vieja) { if (vieja) m.cambio(); vieja = firma; }
    m.revisar();
  };
  document.addEventListener("bloques", dibujar);
  return { dibujar, cerrar() { document.removeEventListener("bloques", dibujar); m.desmontar(); } };
}

// ---------- Como bloque de una página (pagina.js) ----------
// La tarjeta dura entre dibujos: un iframe que sale de la página se recarga, así que pagina.js la deja en su lugar.
export const internet = crearInternet();
const boton = (textContent, onclick, className = "") => el("button", { type: "button", textContent, className, onclick });

// lugar: la página donde está. El mismo bloque puede estar abierto en dos, y cada uno lleva su marca de caída.
export function tarjetaProgramada(id, lugar) {
  const propio = Object.hasOwn(PROGRAMADOS, id);
  const titulo = el("h4"), aviso = el("div", { className: "aviso-bloque", hidden: true }), dibujo = el("div", { className: "dibujo-bloque" });
  const pie = el("small", { className: "usa-bloque" });
  const seccion = el("section", { className: "grupo-carpeta programado" }, titulo, aviso, dibujo);
  let carpeta = null, editando = false, clave = "", vieja = "", suya = {}, pregunta = null, dijoNo = false, reloj = null, version = null, mirando = "";

  const b = () => bloques.todos.get(id), mio = () => bloques.permisos.get(id);
  // Paso 358: un bloque tuyo no pide permisos: lo que declaró vale mientras esté encendido. El de otra persona, como antes.
  const propioMio = () => !!b() && esMio(b());
  const conInternet = () => propioMio() || !!mio()?.internet;
  const corre = () => !editando && (propio ? deLaWebPuede() : !!b() && !b().archivado && !!mio()?.encendido && !apagadoGeneral(id));
  const responder = (si) => { pregunta?.(si); pregunta = null; };
  // La primera escritura: se pregunta aquí, fuera de la caja, donde el bloque no puede dibujar ni tapar nada.
  async function puedeEscribir() {
    if (!corre()) return false;
    if (mio().escribir || propioMio()) return true;
    if (dijoNo) return false;
    if (pregunta) return false; // ya hay una pregunta puesta: las demás esperan a otra vez
    const si = await new Promise((ok) => { pregunta = ok; pintarAviso(); });
    if (!si) { dijoNo = true; pintarAviso(); return false; }
    const p = mio();
    return !!p && await permitir(id, p.version, { ...p, escribir: true }) && corre();
  }
  const m = motor(dibujo, {
    cual: `${id}@${lugar}`, puede: corre, tarjeta: seccion, confia: () => !propio && propioMio(),
    // Los sitios se bajan mientras la tarjeta se ve, pida lo que pida el bloque y aunque se haya caído (bloques-servicios.js).
    alVerse: (seVe) => {
      const sitios = seVe && corre() && conInternet() && version ? version.manifiesto.sitios : null;
      if (!sitios?.length) { clearInterval(reloj); reloj = null; return; }
      if (reloj) return;
      internet.bajarTodos(sitios);
      reloj = setInterval(() => internet.bajarTodos(sitios).then(() => m.cambio()), CADA + 1000);
    },
    fuente: propio ? deLaWeb(id) : async () => {
      const p = mio(), v = version = await versionDe(id, p.version);
      const manifiesto = { ...v.manifiesto, sitios: conInternet() ? v.manifiesto.sitios : [] };
      m.revisar(); // ya se sabe de qué sitios baja
      vieja = firmaDeAhora(); // parte con lo de ahora: si no, el primer cambio después de abrirse no se le avisaría
      const { cosaDe, ...suyo } = serviciosDe({ manifiesto, ajustes: () => suya.ajustes, db, datos, dia, carpeta, puedeEscribir, internet: internet.ultimo, alEscribir: loEscrito, periodo: periodoElegido });
      // El menú de una cosa, solo en los tuyos: el de otra persona podría mostrar un nombre y abrir el de otra cosa.
      return { nombre: b()?.nombre ?? "Bloque", codigo: v.codigo, archivos: { lista: archivosDe(id), leer: (nombre) => leerArchivo(id, nombre) }, ...suyo, cosaDe: propioMio() ? cosaDe : undefined, alFormulario: propioMio() ? conFormulario(cosaDe, manifiesto.permisos, carpeta) : undefined };
    },
  });
  dibujo.append(pie);

  const mostrar = (...x) => { aviso.replaceChildren(...x); aviso.hidden = !x.length; };
  async function pintarAviso() {
    if (propio || editando || !b() || b().archivado) return mostrar();
    const x = b(), p = mio(), nuevaParaMi = !esMio(x) && p && p.version !== x.version;
    if (apagadoGeneral(id)) return mostrar(el("p", { textContent: bloques.apagados ? "Este bloque está apagado para todos por ahora." : "No se pudo revisar si este bloque está apagado. Se intenta de nuevo solo." }));
    if (p?.encendido && (esMio(x) || (p.visto && !nuevaParaMi && !pregunta))) return mostrar();
    if (p && !p.encendido && !nuevaParaMi) return mostrar(el("p", { textContent: "Está apagado." }), boton("Encender", () => abrirBloque(id)));
    const cual = !p || nuevaParaMi ? x.version : p.version;
    let v;
    try { v = await versionDe(id, cual); } catch (e) { return mostrar(el("p", { textContent: e.message })); }
    if (b()?.version !== x.version || mio() !== p) return; // cambió mientras se leía: ya viene otro dibujo
    const uso = usoDe(v.manifiesto);
    if (pregunta) return mostrar(el("p", {}, el("b", { textContent: `«${x.nombre}» quiere escribir en tu centro. ` }), `${uso.escribe}. Si lo dejas, después lo hace sin preguntar. Puede archivar, pero no borrar.`),
      boton("Dejar que escriba", () => responder(true), "principal"), boton("Ahora no", () => responder(false)));
    if (!esMio(x)) return mostrar(el("p", {}, el("b", { textContent: nuevaParaMi ? `${nombreDe(x.owner_id)} cambió este bloque. ` : `Este bloque lo hizo ${nombreDe(x.owner_id)}, no tú. ` }),
      nuevaParaMi ? "Sigues con la versión que aceptaste. " : "Corre solo si lo aceptas, con tus permisos y tus datos. ", uso.lee ? uso.lee + "." : "No lee tus datos."),
      boton(nuevaParaMi ? "Ver la nueva" : "Revisarlo", () => abrirBloque(id), "principal"));
    // Queda uno tuyo sin fila de permisos: no corre hasta encenderlo.
    mostrar(el("p", { textContent: "Está apagado." }), boton("Encender", () => abrirBloque(id), "principal"));
  }
  const deSiempre = () => (propio ? PROGRAMADOS[id].nombre : b()?.nombre ?? "Bloque programado");
  function pintar() {
    const x = b(), nombre = suya.titulo ?? deSiempre();
    seccion.ariaLabel = nombre;
    titulo.replaceChildren(nombre, editando ? "" : el("button", { type: "button", className: "mas-bloque", textContent: "⋯", ariaLabel: `Ajustar «${nombre}»`, onclick: (e) => { e.stopPropagation(); menuEn(e, opciones()); } }));
    const p = mio();
    pie.textContent = editando ? "Se detiene mientras editas la página." : propio ? PROGRAMADOS[id].usa
      : !x ? (bloques.hay ? "Este bloque ya no está, o dejaron de compartirlo contigo." : "")
      : x.archivado ? "Este bloque está archivado. Lo recuperas en Ajustes, Bloques programados." : "";
    if (!editando && corre() && !propio) versionDe(id, p.version).then(({ manifiesto }) => {
      const { lee, escribe } = usoDe(manifiesto), n = manifiesto.sitios.length;
      if (mio() === p && corre()) pie.textContent = [lee || "No lee tus datos", escribe && (p.escribir || propioMio() ? escribe : `${escribe} (falta tu permiso)`), n ? (conInternet() ? `Internet: ${n === 1 ? "1 sitio" : n + " sitios"}` : "Internet: falta tu permiso, en «⋯»") : "Sin internet"].filter(Boolean).join(" · ");
    }).catch(() => {});
    pintarAviso();
  }
  // editar: cómo se editan los bloques de la página donde está (paso 329). Va también en uno que ya no existe, para poder quitarlo.
  // cambiar: «Pedir un cambio» (paso 338), solo en los tuyos: el de otra persona lo cambia su dueño.
  // panel: { cambiar(cambio), quitar() }, lo que «Editar bloque» hace en la página donde está. suya: su sección guardada.
  let editar = null, cambiar = null, panel = null;
  const pedible = () => !!cambiar && !!b() && esMio(b()) && !b().archivado;
  // Los ajustes son los de la versión que corre aquí: en uno compartido, la que aceptaste.
  const susAjustes = async () => (propio ? PROGRAMADOS[id].ajustes : (await versionDe(id, mio()?.version ?? b().version)).manifiesto.ajustes);
  const editarlo = () => (panel && (propio || b()) ? [{ texto: "Editar bloque…", hacer: () => abrirEditarBloque({ nombre: deSiempre(), tarjeta: seccion, seccion: () => (seccion.isConnected ? suya : null),
    ajustes: susAjustes(), cambiar: panel.cambiar, quitar: panel.quitar, pedirCambio: pedible() ? cambiar : undefined }) }] : []);
  seccion.opcionesDeBloque = editarlo; // también en el menú de una cosa del bloque (clic-derecho.js)
  const opciones = () => [...editarlo(), ...(pedible() ? [{ texto: "Pedir un cambio", hacer: () => cambiar() }] : []), ...(propio || !b() ? [] : [{ texto: "Permisos y código…", hacer: () => abrirBloque(id) },
    mio()?.encendido && { texto: "Apagar este bloque", hacer: () => permitir(id, mio().version, { ...mio(), encendido: false }) }]), "-", editar];

  const firmaDeAhora = () => (propio ? firmaDeHabitos() : version ? JSON.stringify([periodoElegido(), suya.ajustes]) + firmaDe(version.manifiesto.permisos) : "");
  function actualizar(con = {}) {
    if (con.carpeta !== undefined) carpeta = con.carpeta;
    if (con.editando !== undefined) editando = con.editando;
    if (con.editar) editar = con.editar;
    if (con.cambiar) cambiar = con.cambiar;
    if (con.panel) panel = con.panel;
    if (con.seccion) suya = con.seccion;
    const p = mio(), nueva = JSON.stringify([corre(), p?.version, p?.internet, carpeta, ...(propio ? [] : archivosDe(id).map((a) => a.nombre + a.peso))]);
    if (!corre()) responder(false);
    if (nueva !== clave) { clave = nueva; clearInterval(reloj); reloj = null; version = null; dijoNo = false; responder(false); m.reabrir(); }
    const visto = JSON.stringify([editando, suya.titulo, b(), p, bloques.hay, [...bloques.apagados ?? ["?"]]]);
    if (visto !== mirando) { mirando = visto; pintar(); }
    // Al bloque se le avisa solo si cambió algo de lo que puede leer.
    const firma = firmaDeAhora();
    if (firma !== vieja) { if (vieja) m.cambio(); vieja = firma; }
  }
  const alCambiar = () => actualizar();
  document.addEventListener("bloques", alCambiar);
  return { id, seccion, actualizar, opciones,
    desmontar() { document.removeEventListener("bloques", alCambiar); responder(false); clearInterval(reloj); m.desmontar(); seccion.remove(); } };
}
// Los que se pueden poner en una página: los de la web, los tuyos y los que te comparten, menos los que ya están en ella.
export const programadosQueHay = (puesto) => [...Object.entries(PROGRAMADOS).filter(([, b]) => !b.soloDuena || sesion.dueno).map(([id, b]) => ({ id, nombre: b.nombre, detalle: b.usa })),
  ...misBloques().filter((b) => !b.archivado).map((b) => ({ id: b.id, nombre: b.nombre, detalle: b.para_que || "Lo programó tu IA" })),
  ...deOtros().map((b) => ({ id: b.id, nombre: b.nombre, detalle: "Compartido contigo: te pide permiso antes de correr" }))].filter((b) => !puesto(b.id));
// Deja la tarjeta con el tamaño y el lugar de su sección y, editando, con sus controles. La usan pagina.js y franja.js.
export function ponerTarjeta(t, s, i, { clave, editando, quitar }) {
  const x = t.seccion;
  Object.assign(x.dataset, { ancho: anchoDe(s), anchoCelular: anchoEn(2, s), alto: altoDe({ alto: PROGRAMADOS[s.programado]?.alto, ...s }), i, clave });
  for (const b of x.querySelectorAll(":scope > .esquina-bloque, :scope > .barra-bloque")) b.remove();
  x.toggleAttribute("tabindex", editando);
  if (editando) {
    x.tabIndex = 0;
    x.append(el("div", { className: "barra-bloque" }, el("div", { className: "chips-bloque" }), el("button", { type: "button", className: "boton-icono quitar-bloque", textContent: "×", title: "Quitar el bloque", ariaLabel: "Quitar el bloque", onclick: quitar })),
      el("button", { type: "button", className: "esquina-bloque", tabIndex: -1, ariaHidden: "true", title: "Estirar" }));
  }
  return x;
}
export function firmaDe(permisos) {
  const lee = (que) => new Set(permisos.filter((p) => p.startsWith(`leer:${que}:`)).map((p) => p.split(":")[2]));
  const tipos = lee("nodos"), clases = lee("registros");
  return JSON.stringify([datos.todos.filter((n) => tipos.has(n.tipos.clave)).map((n) => [n.id, n.actualizado_en, n.titulo, n.estado, n.fecha]),
    datos.registros.filter((r) => clases.has(r.clase)).map((r) => [r.id, r.fecha, r.valor, r.titulo, r.nodo_id, r.otro_id])]);
}
