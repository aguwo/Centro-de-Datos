// Paso 305 (D1): los bloques programados dentro de la web: se les buscan los datos y se dibuja su marco (título, cargando,
// error). Paso 306 (D2): los que hace la IA de cada persona (bloques-datos.js), con lo que ella les deja hacer, además del
// que viene con la web (el gráfico de hábitos, de solo lectura).
import { el, db, datos, dia, avisar, dentroDe, colorDeSuCaja, nombreDe, pedirRecarga, sesion, proyectoDe, colorDeProyecto, vaEnTusListas } from "./base.js";
import { abrirCaja } from "./caja.js";
import { abrirDirecto, seQuedoPegado, marcarPegado, olvidarPegado } from "./directo.js";
import { avisarParecido, completar, reabrir, alternarRegistro, cambiar, archivarConDeshacer, agendar, moverA } from "./acciones.js";
import { agendaParaBloque } from "./agenda-bloque.js";
import { productividadParaBloque, fechaParaBloque, toqueDeProductividad, firmaDeProductividad } from "./productividad-bloque.js";
import { planParaBloque, marcarEnPlan, agregarAlPlan, firmaDelPlan } from "./plan-bloque.js";
import { hoyTexto, sumarDias, sinHoraISO } from "./fechas.js";
import { ponerEstrella } from "./tareas.js";
import { delAhorro, categoriaDeSuscripciones, periodoElegido, anotar, elegirPeriodo, ponerCategoria, descartarCobro, descartados, deMasDelRegistro, suscripcionDe } from "./finanzas.js";
import { habitosParaElBloque, TOPES } from "./caja-reglas.js";
import { bloques, esMio, misBloques, deOtros, apagadoGeneral, versionDe, permitir, archivosDe, leerArchivo } from "./bloques-datos.js";
import { serviciosDe, crearInternet, CADA } from "./bloques-servicios.js";
import { abrirBloque, propiedadesDeLaWeb, usoDe } from "./bloques-panel.js";
import { menuEn } from "./menu.js";
import { semanaParaBloque, semanaElegida, elegirSemana } from "./semana.js";
import { formulario, mostrarPanel } from "./panel.js";
import { tiempoParaBloque } from "./clima.js";
import { deSalud, ES_DE_SALUD, temaDe, areaDeSalud, dietaDe, dietaElegida } from "./salud.js";
import { icono } from "./dibujos.js";
import { opcionesDeBloque, editarBloques, historialDe, volverAnterior, volverAlOriginal, volverAlDeLaWeb } from "./menu-bloque.js";
import { anchoEn, filasPara } from "./grilla.js";
import { anchoDe, altoDe } from "./resumenes.js";
import { paginaDeGaleria, dondeViven } from "./conexion-pagina.js";
import { verCarpeta, permisosDeCarpeta, firmaDeCarpeta, fotoDe } from "./carpeta-bloque.js";
import { aparienciaDe, rachaDe, medidaDe } from "./formas.js";
import { cambiarCelda } from "./vista-tabla.js";

// Lo que escribe un bloque puede ser una cosa, un registro o una conexión.
const loEscrito = () => pedirRecarga("escritura", ["nodos", "registros", "conexiones"]);
// Los que vienen con la web. Su código está en docs/bloques/.
export const PROGRAMADOS = {
  habitos: { nombre: "Constancia de hábitos", paraQue: "Cuánto has cumplido cada hábito", lee: "Lee tus hábitos cumplidos", archivo: "../bloques/habitos.js", permisos: ["leer:registros:habito"], usa: "Solo lee tus hábitos. No escribe ni usa internet." },
  // Paso 318: usa todo lo que la caja deja dibujar, con datos inventados. La ve solo la cuenta dueña: sirve para probar en un teléfono.
  muestra: { nombre: "Muestra visual", paraQue: "Probar en un teléfono todo lo que un bloque puede dibujar", lee: "Nada tuyo: usa datos inventados", alto: 3, archivo: "../bloques/muestra.js", permisos: [], usa: "Datos inventados. No lee nada tuyo.", soloDuena: true,
    archivos: [{ nombre: "cerros", tipo: "image/webp", ruta: "../bloques/muestra/cerros.webp" }, { nombre: "gloock", tipo: "font/woff2", ruta: "../bloques/muestra/gloock.woff2" }] },
};

// El selector de pestañas y subpáginas (selector-paginas.js). No se pone ni se quita: viene con la página.
PROGRAMADOS["selector-paginas"] = { nombre: "Selector de subpáginas", paraQue: "Pasar de una subpágina a otra", lee: "Lee el nombre y el dato de las pestañas y subpáginas de esta página", usa: "", permisos: [], delSelector: true, archivo: "../bloques/selector-paginas.js" };

const ESCRIBEN = { "carpeta-contenido": "Marcar, anotar y cambiar datos, solo cuando tú lo tocas", "carpeta-cabecera": "Editar la carpeta, solo cuando tú guardas", "carpeta-notas": "Editar el texto, solo cuando tú guardas" };
// Los que muestran la carpeta de la página (reemplazan a las formas de receta). Solo leen, y solo van en páginas de carpeta.
const DE_CARPETA = [["carpeta-contenido", "Contenido de la carpeta", "Sus carpetas y todo lo que tiene adentro"], ["carpeta-cabecera", "Cabecera", "Sus datos, con su color"],
  ["carpeta-notas", "Notas", "Su texto"], ["carpeta-resumen", "Resumen", "Cuántas cosas tiene, cuánto va hecho y de qué son"]];
for (const [id, nombre, para] of DE_CARPETA) PROGRAMADOS[id] = { nombre, para, lee: "Lee lo que hay en la carpeta de esta página", escribe: ESCRIBEN[id], alto: 1, usa: "", permisos: [], soloCarpeta: true, archivo: `../bloques/carpeta/${id.slice(8)}.js` };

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
const VARIABLES = ("texto suave tenue linea borde vidrio vidrio-fuerte desenfoque borde-luz blanco lento sombra-l sombra-s acento acento-fondo sobre-acento bien alerta alerta-suave aviso aviso-suave sans radio radio-2xs radio-xs radio-s radio-m radio-l pildora " +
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
// Corre solo mientras se ve: fuera de la pantalla se cierra. Con desdeElInicio (los puestos en una página), se abre aunque
// todavía no se vea y queda abierto, en pausa: al llegar a él ya está dibujado, como lo que trae la web. fuente() entrega { nombre, codigo, permisos, servicios, directo } o falla;
// directo: corre en la misma página (lo tuyo y lo de la web, directo.js). Sin eso va en la caja aislada (caja.js).
// La marca «abierto» va mientras se ve o se está abriendo, y se borra al cerrar el bloque o al salir bien de la página. Si sigue ahí al cargar, la página se cayó o se
// pegó con el bloque puesto (nadie puede ponerle tope de memoria): no se abre solo de nuevo, se pregunta.
const marca = (cual) => "caja-abierta:" + cual;
const conSesion = (f) => { try { return f(sessionStorage); } catch { return null; } };
// Los que no se ven se abren de a uno, el más cercano a la pantalla primero: así no frenan la web y, si uno la bota, se sabe cuál.
const cola = new Map(), abiertos = new Set(); // motor -> { tarjeta, abrir }, y los abiertos desde el inicio
const cabenAntes = (otro = 1) => abiertos.size + otro <= (matchMedia("(max-width: 700px)").matches ? 12 : 30); // cada uno es un iframe con su hilo
const lejania = ({ tarjeta }) => { const r = tarjeta.getBoundingClientRect(); return r.width ? Math.hypot(r.left + r.width / 2 - innerWidth / 2, r.top + r.height / 2 - innerHeight / 2) : Infinity; };
let atendiendo = false;
async function atenderCola() {
  if (atendiendo) return;
  atendiendo = true;
  while (cola.size) {
    await new Promise((ok) => (self.requestIdleCallback ? requestIdleCallback(ok, { timeout: 500 }) : setTimeout(ok, 50)));
    const [quien, x] = [...cola].map((y) => [y, lejania(y[1])]).sort((a, b) => (a[1] === b[1] ? 0 : a[1] - b[1]))[0]?.[0] ?? []; // pudo vaciarse esperando
    if (!cola.delete(quien)) continue;
    await x.abrir().catch(() => {});
  }
  atendiendo = false;
}
// Sin sesión no queda abierto nada de esa cuenta (main.js avisa).
let hayCuenta = true;
document.addEventListener("cuenta", (e) => { hayCuenta = e.detail; });
// Lo que midió la última vez, para guardarle su lugar mientras carga y que la página no salte.
const enEsteEquipo = (f) => { try { return f(localStorage); } catch { return null; } };
// alMostrar(b): se dibujó b, lo que entregó fuente(). alCaer(texto, b): el bloque b falló andando. alSenalar(parte): la persona señaló una parte (los dos, para el boceto del paso 324).
export function motor(donde, { cual, fuente, tarjeta = donde, puede = () => true, alVerse = () => {}, alCaer = () => {}, alMostrar = () => {}, alFallar = () => {}, alSenalar, confia = () => false, desdeElInicio = false }) {
  const yo = {}, estado = el("p", { className: "vacio", role: "status" }), lugar = el("div", { className: "lugar-caja" });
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
  donde.dataset.cargando = ""; // mientras no dibuje por primera vez, la web sabe que falta (carga.js, listos)
  const yaEsta = () => delete donde.dataset.cargando;
  let caja = null, turno = 0, abriendo = false, fallo = false, seVe = false, apagar, letra = "", vivo = true, senalando = false, puesto = null, cambios = 0, alListo = () => {}, yaDibujo = false;

  const marcar = () => conSesion((s) => s.setItem(marca(cual), "1"));
  const desmarcar = () => conSesion((s) => s.removeItem(marca(cual)));
  const alAbrirse = (dibujado) => { if (dibujado) { yaEsta(); yaDibujo = true; if (!seVe) desmarcar(); alListo(); } };
  const medidas = desdeElInicio && new ResizeObserver(() => { if (caja && !lugar.style.minHeight && lugar.offsetHeight) enEsteEquipo((s) => s.setItem("alto-bloque:" + cual, lugar.offsetHeight)); });
  if (medidas) { lugar.style.minHeight = (Number(enEsteEquipo((s) => s.getItem("alto-bloque:" + cual))) || 0) + "px"; medidas.observe(lugar); }
  const cerrar = () => { turno++; abriendo = false; sinSalida(); abiertos.delete(yo); alListo(); if (caja) { caja.cerrar(); caja = null; desmarcar(); } };
  const conLetra = async () => {
    const nombre = getComputedStyle(document.documentElement).getPropertyValue("--sans").match(/^\s*"([^"]+)"/)?.[1];
    if (!nombre || nombre === letra || !caja || caja.directo) return; // el directo usa la que ya tiene la página
    const suya = caja, bytes = await bytesDeLaLetra(nombre);
    if (bytes && caja === suya) { letra = nombre; caja.letra(nombre, bytes); }
  };
  const fallar = (texto, alInsistir = () => {}) => {
    alFallar(); // también si no alcanzó a abrirse
    yaEsta(); caja = null; fallo = true; desmarcar(); abiertos.delete(yo); alListo();
    lugar.style.minHeight = "";
    estado.replaceChildren("Este bloque se detuvo. " + texto + " ", el("button", { type: "button", textContent: "Volver a abrirlo", onclick: () => { alInsistir(); fallo = false; abrir(); } }));
  };
  const sePuede = () => vivo && hayCuenta && (seVe || desdeElInicio) && !document.hidden && datos.cargado && puede();
  async function abrir() {
    if (caja || abriendo || fallo || !sePuede()) return;
    abriendo = true;
    const mio = ++turno;
    const demora = setTimeout(() => { if (mio === turno && !estado.textContent) estado.textContent = "Cargando…"; }, desdeElInicio ? 600 : 0);
    try {
      const b = await fuente();
      if (mio !== turno) return; // se cerró o cambió mientras se leía
      if (!sePuede()) { estado.textContent = ""; return; }
      // Uno directo que congeló la página no se abre solo, ni en otra pestaña ni al volver a entrar: lo decide la persona.
      if (b.directo && cayo) { cayo = false; marcarPegado(b.codigo); }
      if (b.directo && await seQuedoPegado(b.codigo)) { if (mio === turno) fallar("La última vez se quedó pegado y congeló la página.", () => olvidarPegado(b.codigo)); return; }
      if (mio !== turno) return;
      letra = "";
      puesto = b; marcar(); yaDibujo = false;
      caja = (b.directo ? abrirDirecto : abrirCaja)(lugar, { ...b, estilo: estiloDeLaWeb(), alFallar: (t, elAnterior) => {
        fallar(t);
        if (elAnterior) yo.reabrir(); else alCaer(t, puesto); // se cayó el que ya se iba: el nuevo no tiene la culpa
      }, alSenalar, alEnlace, alMudar: () => yo.reabrir(), alDibujar: () => { clearTimeout(demora); alAbrirse(true); estado.textContent = ""; lugar.style.minHeight = ""; alMostrar(puesto); } });
      if (fallo) caja = null; else { if (desdeElInicio && !b.directo) abiertos.add(yo); caja.ve(seVe); conLetra(); if (senalando) caja.senalar(true); }
    } catch (e) { if (mio === turno) fallar(e.message); } finally { if (mio === turno) abriendo = false; if (!caja) clearTimeout(demora); }
  }
  // Su turno en la cola: termina cuando dibujó, falló o se cerró, y a lo más en 5 segundos.
  async function abrirAntes() {
    if (caja || abriendo || fallo || !sePuede() || !cabenAntes()) return;
    const listo = new Promise((ok) => { alListo = ok; setTimeout(ok, 5000); });
    await Promise.race([abrir().then(() => caja && listo), listo]); // con tope también si el código no llega
  }
  // Al salir de la vista (otro apartado, otra pestaña, cerrar sesión) se cierra a los pocos segundos. Guarda su alto para no saltar al volver.
  const revisar = () => {
    clearTimeout(apagar);
    if (!vivo) return;
    // Escondida, el celular puede botar la página sin avisar, y eso no es una caída: la marca va solo con la pestaña a la vista.
    if (document.hidden || (!seVe && yaDibujo)) desmarcar(); else if (caja) marcar();
    alVerse(seVe && !document.hidden);
    caja?.ve(seVe && !document.hidden); // paso 318: fuera de la vista, las animaciones se detienen al momento
    if (!puede()) { if (bloques.apagados || bloques.falta || bloques.fallo) yaEsta(); cerrar(); estado.textContent = ""; lugar.style.minHeight = ""; } // apagado: al momento
    else if (seVe && !document.hidden) abrir();
    else if (desdeElInicio && !document.hidden && cabenAntes(caja ? 0 : 1)) {
      if (!caja && !abriendo && !fallo) { cola.set(yo, { tarjeta, abrir: abrirAntes }); atenderCola(); }
    }
    // Con algo escrito sin enviar (se fue a copiar un dato a otra app) se espera 10 minutos antes de cerrarlo.
    else if (!caja?.pendiente()) apagar = setTimeout(() => { if (caja) { lugar.style.minHeight = lugar.offsetHeight ? lugar.offsetHeight + "px" : ""; cerrar(); } }, caja?.escrito() || (desdeElInicio && document.hidden) ? 600_000 : 3000);
  };
  addEventListener("pagehide", desmarcar);
  const alCuenta = () => { if (hayCuenta) return revisar(); cola.delete(yo); cerrar(); estado.textContent = ""; };
  document.addEventListener("cuenta", alCuenta);
  let cayo = !!conSesion((s) => s.getItem(marca(cual)));
  if (cayo) fallar("La última vez la página se cerró mal con él abierto.", () => { cayo = false; });
  const mira = new IntersectionObserver((xs) => { seVe = xs.at(-1).isIntersecting; revisar(); });
  mira.observe(tarjeta); // la tarjeta entera: un aviso largo puede dejar el dibujo más abajo
  document.addEventListener("visibilitychange", revisar);
  const alEstilo = new MutationObserver(() => { caja?.estilo(estiloDeLaWeb()); conLetra(); });
  alEstilo.observe(document.documentElement, { attributes: true, attributeFilter: ["style", "data-tema", "data-estilo"] });
  return Object.assign(yo, {
    revisar,
    cambio: () => caja?.cambio(),
    tocar: (accion, valor) => caja?.tocar(accion, valor),
    senalar(si) { senalando = si; caja?.senalar(si); },
    // Lo que ahora entrega fuente(), en la misma caja: cambia solo lo distinto (caja-marco.js). Cerrada o caída, se abre de nuevo:
    // solo para un código nuevo, porque olvida que el de antes falló.
    async reemplazar() {
      if (!caja) return yo.reabrir();
      const suya = caja, mio = ++cambios, vale = () => vivo && mio === cambios; // solo lo último pedido
      try { const b = await fuente(); if (!vale()) return; if (caja !== suya || !!b.directo !== caja.directo) return yo.reabrir(); puesto = b; caja.codigo(b); } catch (e) { if (vale()) { cerrar(); fallar(e.message); } }
    },
    seVe: () => seVe && !document.hidden,
    reabrir() { cerrar(); fallo = false; estado.textContent = ""; revisar(); },
    desmontar() {
      vivo = false; cola.delete(yo); cerrar(); clearTimeout(apagar); medidas?.disconnect?.(); mira.disconnect(); alEstilo.disconnect();
      removeEventListener("pagehide", desmarcar); document.removeEventListener("visibilitychange", revisar); document.removeEventListener("cuenta", alCuenta);
    },
  });
}
// Lo que la ventana de antes dejaba puesto al crear una cosa nueva.
const NUEVAS = { suscripcion: () => ({ valores: { activa: true, periodo: "Mensual" }, dentro: categoriaDeSuscripciones() }),
  // En una página, lo nuevo va en su carpeta; sin carpeta (la ventana de Salud), en el área de Salud.
  habito: (carpeta) => (carpeta ? {} : { dentro: areaDeSalud() }), rutina: (carpeta) => (carpeta ? {} : { dentro: areaDeSalud() }) };
// El dibujo de un hábito (el elegido o el que se adivina por su nombre): el bloque no trae los íconos de la web.
// De una tarea, además: dentro de qué está y el color de su proyecto (el punto de sus filas).
const dibujoDe = (n) => {
  if (n.tipos.clave === "habito") return { dibujo: { trazo: icono(temaDe(n)[0]).innerHTML } };
  if (n.tipos.clave !== "tarea") return null;
  const proyecto = proyectoDe(n.id);
  return { dentro: dentroDe(n.id) ?? null, punto: proyecto ? colorDeProyecto(proyecto) : null, mia: vaEnTusListas(n) };
};
// Solo cosas que el bloque leyó, y nuevas solo de un tipo que declaró leer. La persona ve el formulario y lo guarda ella.
// En una página de la galería, lo nuevo va donde ya viven las cosas de ese tipo. En las demás carpetas, en la suya.
export const dondeVaEn = (carpeta) => (tipo) => (paginaDeGaleria(datos.disposiciones, carpeta) ? dondeViven(tipo, { nodos: datos.nodos, nodo: datos.nodo, tipos: datos.tipo, conexiones: datos.conexiones, yo: datos.yo }) : null);
/** El formulario de una cosa nueva desde una página (o desde una ventana fija, sin carpeta). */
export function formularioNuevo(tipo, carpeta, mas) {
  const { dentro, ...nueva } = NUEVAS[tipo]?.(carpeta) ?? {}, deGaleria = paginaDeGaleria(datos.disposiciones, carpeta);
  formulario(null, { tipo, ...nueva, ...(mas && { valores: mas }), dentro: (deGaleria ? dondeVaEn(carpeta)(tipo) : dentro) ?? carpeta ?? undefined });
}
const conFormulario = (cosaDe, permisos, carpeta, o = {}) => Object.assign(formularioDe(cosaDe, permisos, carpeta, o), { agenda: agendaDe(cosaDe, permisos, o.deLaWeb), productividad: () => ({ cosaDe, permisos, deAqui: o.deLaWeb }) });
// Lo que el arrastre de una agenda puede cambiar: lo de la web, o en una copia tuya lo que su permiso deja y no es compartido.
const agendaDe = (cosaDe, permisos, deAqui) => {
  const puede = (n) => n && (deAqui || (permisos.includes("cambiar:nodos:" + n.tipos.clave) && n.owner_id === datos.yo && !n.compartido_en));
  if (!deAqui && !permisos.some((p) => p === "cambiar:nodos:tarea" || p === "cambiar:nodos:evento")) return undefined;
  return {
    // Solo una tarea por hacer: soltar otra cosa (un proyecto, un evento que se repite) le cambiaría la fecha.
    soltar(id, d, h) { const n = datos.nodo.get(id); if (n?.tipos.clave === "tarea" && n.estado !== "Hecho" && puede(n)) agendar(n, d, h); },
    mover(ref, de, a, h) { const n = datos.nodo.get(cosaDe(ref)); if (puede(n)) moverA(n, de, a, h); else if (n) avisar("Este bloque no puede mover eso."); },
  };
};
const formularioDe = (cosaDe, permisos, carpeta, { deLaWeb: deAqui, registroDe = () => null, ctx, alGuardar } = {}) => (cual) => {
  const elRegistro = (ref) => { const id = registroDe(ref); return datos.registros.find((r) => r.id === id); };
  if (cual.startsWith("periodo:")) { const [, tipo, desde] = cual.split(":"); if (!desde || !Number.isNaN(Date.parse(desde))) elegirPeriodo(tipo, desde, ctx); return; }
  // La categoría de un gasto que no tiene: con el mismo permiso que anotar uno.
  if (cual.startsWith("categoria:")) { const [, ref, cat] = cual.split(":"), r = elRegistro(ref); if (r && permisos.includes("anotar:registros:gasto")) ponerCategoria(r, cosaDe(cat)); return; }
  if (/^(objetivo-ahorro|crear-cuenta:|apartar:|usar-ahorro:)/.test(cual)) { delAhorro(cual, { cosaDe, permisos, carpeta }); return; }
  // Al terminar de guardar se le avisa: una copia en una página lee de la base, y antes pudo leer lo viejo.
  if (ES_DE_SALUD.test(cual)) { Promise.resolve(deSalud(cual, { cosaDe, registroDe, permisos, ctx, carpeta, alCambiar: alGuardar })).then(() => alGuardar?.()); return; }
  if (cual.startsWith("semana:")) { elegirSemana(Number(cual.slice(7)) || 0); return; }
  // Abrir una cosa en el panel de al lado, como al tocarla en una ventana de la web.
  if (cual.startsWith("panel:")) { const id = cosaDe(cual.slice(6)); if (id) mostrarPanel(id); return; }
  // Regar una planta (o borrar el riego de hoy). Una copia tuya pide anotar:registros:riego y no toca lo compartido.
  if (cual.startsWith("riego:")) {
    const n = datos.nodo.get(cosaDe(cual.slice(6)));
    if (n && (deAqui || (permisos.includes("anotar:registros:riego") && n.owner_id === datos.yo && !n.compartido_en)))
      Promise.resolve(alternarRegistro("riego", n, datos.registros.find((r) => r.clase === "riego" && r.nodo_id === n.id && dia(r.fecha) === new Date().toLocaleDateString("sv-SE")))).then(() => alGuardar?.());
    else if (n) avisar("Este bloque no anota en lo compartido. Hazlo desde la planta.");
    return;
  }
  if (cual.startsWith("no-es:")) { const r = elRegistro(cual.slice(6)); if (r) descartarCobro(r, ctx); return; }
  if (cual.startsWith("anotar:")) { const clase = cual.slice(7); if (permisos.includes(`leer:registros:${clase}`)) anotar(clase); return; }
  // Abrir una cosa: su ficha, o su página si es una carpeta.
  if (cual.startsWith("abrir:")) { const id = cosaDe(cual.slice(6)); if (id) document.dispatchEvent(new CustomEvent("abrir-cosa", { detail: id })); return; }
  // Los otros botones de una fila de tareas (☆, Hoy, Mañana, Archivar): solo en lo tuyo o de la web, como su ventana de siempre.
  const boton = /^(prioridad|mover-hoy|mover-manana|archivar):(c\d+)$/.exec(cual);
  if (boton) {
    const n = datos.nodo.get(cosaDe(boton[2]));
    // En una copia tuya vale lo mismo que al marcarla hecha: con su permiso de cambiar tareas y fuera de lo compartido.
    if (n?.tipos.clave !== "tarea") return;
    if (!(deAqui || (permisos.includes("cambiar:nodos:tarea") && n.owner_id === datos.yo && !n.compartido_en))) return avisar("Este bloque no puede cambiar esa tarea.");
    if (boton[1] === "prioridad") ponerEstrella(n);
    else if (boton[1] === "archivar") archivarConDeshacer([n]);
    else cambiar(n, { fecha: sinHoraISO(sumarDias(hoyTexto(), boton[1] === "mover-manana" ? 1 : 0)) });
    return;
  }
  // Productividad: elegir, ordenar, agregar y cerrar (productividad-bloque.js).
  if (cual.startsWith("prod-")) { Promise.resolve(toqueDeProductividad(cual.slice(5), { cosaDe, permisos, deAqui })).then(() => alGuardar?.()); return; }
  // «Plan de hoy»: agregar algo para hoy, y marcar o desmarcar una tarea o un hábito suyo.
  if (cual === "agregar-hoy") { agregarAlPlan(); return; }
  const plan = /^plan-(marcar|desmarcar):(c\d+)$/.exec(cual);
  if (plan) {
    const marcar = plan[1] === "marcar", n = datos.nodo.get(cosaDe(plan[2]));
    if (!n || !["tarea", "habito"].includes(n.tipos.clave)) return;
    const puede = () => deAqui || (n.owner_id === datos.yo && !n.compartido_en && (n.tipos.clave === "tarea" ? permisos.includes("cambiar:nodos:tarea")
      : marcar && permisos.includes("anotar:registros:habito"))); // en una copia, un hábito solo se anota: no se borra
    if (!marcarEnPlan(n, marcar, puede) && !puede()) avisar("Este bloque no puede cambiar eso.");
    return;
  }
  // Marcarla hecha (o no), como su botón de siempre: con «Deshacer» y también en proyectos compartidos.
  if (cual.startsWith("hecha:")) {
    const n = datos.nodo.get(cosaDe(cual.slice(6))); // Un bloque de una persona necesita su permiso de cambiar ese tipo, y no toca lo compartido: como al escribir con centro.
    if (n && (deAqui || (permisos.includes("cambiar:nodos:" + n.tipos.clave) && n.owner_id === datos.yo && !n.compartido_en))) (n.estado === "Hecho" ? reabrir : completar)(n);
    return;
  }
  // El botón de su tarjeta (el anillo de un hábito, «Regué» de una planta): anota lo de hoy, o lo borra.
  if (cual.startsWith("registro:")) {
    const n = datos.nodo.get(cosaDe(cual.slice(9))), r = n && (aparienciaDe(n).forma === "medidor" ? medidaDe(n) : rachaDe(n));
    if (r && (deAqui || (!r.deHoy && (permisos.includes("anotar:registros:" + r.clase) && n.owner_id === datos.yo && !n.compartido_en)))) alternarRegistro(r.clase, n, deAqui ? r.deHoy : null); // uno propio solo anota: no borra
    return;
  }
  // Cambiar un dato desde una tabla: solo en los de la web. Lo que no se cambia en una línea, en su ficha.
  if (cual.startsWith("celda:")) {
    const [, ref, ...clave] = cual.split(":"), n = datos.nodo.get(cosaDe(ref));
    if (n && !(deAqui && cambiarCelda(n, clave.join(":")))) formulario(n); // en una copia tuya, su formulario
    return;
  }
  if (!cual.startsWith("nuevo:")) { const n = datos.nodo.get(cosaDe(cual)); if (n) formulario(n); return; }
  const [, tipo, deCual] = cual.split(":"), cobro = tipo === "suscripcion" && deCual ? elRegistro(deCual) : null;
  if (permisos.includes(`leer:nodos:${tipo}`) && datos.tipo.has(tipo)) formularioNuevo(tipo, carpeta, cobro && suscripcionDe(cobro));
};
export const deLaWeb = (cual) => async () => {
  const b = PROGRAMADOS[cual], r = await fetch(new URL(b.archivo, import.meta.url));
  if (!r.ok) throw new Error("No se encontró su código.");
  return { directo: true, nombre: b.nombre, codigo: await r.text(), permisos: b.permisos, servicios: SERVICIOS, archivos: { lista: b.archivos ?? [], leer: async (nombre) => {
    const x = await fetch(new URL(b.archivos.find((a) => a.nombre === nombre).ruta, import.meta.url));
    if (!x.ok) throw new Error("No se encontró.");
    return x.arrayBuffer();
  } } };
};
// Uno que muestra la carpeta: lee lo que hay en ella, con la sesión de quien mira.
const deCarpeta = (cual, carpeta) => async () => {
  const b = PROGRAMADOS[cual], r = await fetch(new URL(b.archivo, import.meta.url));
  if (!r.ok) throw new Error("No se encontró su código.");
  const permisos = permisosDeCarpeta(carpeta), refs = serviciosDe({ manifiesto: { permisos, sitios: [] }, db, datos, dia, carpeta, puedeEscribir: async () => false,
    internet: () => null, verCarpeta: (ps, refDe) => verCarpeta(carpeta, ps, refDe, { deLaWeb: true }) });
  return { directo: true, nombre: b.nombre, codigo: await r.text(), ...refs, alFormulario: conFormulario(refs.cosaDe, permisos, carpeta, { deLaWeb: true }), foto: (ref) => fotoDe(refs.cosaDe(ref)) };
};
// Los de la web también obedecen al apagado de todos. Si la base todavía no lo tiene corren igual; si no se pudo leer, esperan.
const deLaWebPuede = () => bloques.falta || (!!bloques.apagados && !bloques.apagados.has("todos"));
const firmaDeHabitos = () => datos.registros.filter((r) => r.clase === "habito").map((r) => r.id + r.fecha + (datos.nodo.get(r.nodo_id)?.titulo ?? "")).join();

// Lo que un bloque tuyo pone junto a su título: textos y botones que abren un formulario de la web. Los dibuja la web.
const alLado = ({ lado }, alFormulario, alTocar) => [...conSegmento(lado.filter((x) => x.accion), alTocar), ...lado.filter((x) => !x.accion).map((x) => (x.formulario ? el("button", { type: "button", className: x.como === "orden" ? "pildora orden" : x.como ?? "enlace", textContent: x.texto, ...(x.como === "orden" && { ariaHasPopup: "menu" }), ...(x.formulario.startsWith("anotar:") && { ariaHasPopup: "dialog" }), onclick: () => alFormulario(x.formulario) })
  : x.aviso ? el("span", { className: "etiqueta-dieta" + (x.bien ? " bien" : ""), textContent: x.texto }) : x.texto))];
// Los botones con «accion» van juntos, como «30 días | 90 días»: al tocar uno, le llega al bloque.
const conSegmento = (xs, alTocar) => (xs.length ? [el("span", { className: "segmento", role: "group" }, ...xs.map((x) =>
  el("button", { type: "button", textContent: x.texto, ariaPressed: String(!!x.marcado), onclick: () => alTocar?.(x.accion, x.valor) })))] : []);

// ---------- Como widget de un apartado (widgets.js) ----------
export function habitosProgramado(v, ctx) {
  const m = motor(v, { cual: "habitos", fuente: deLaWeb("habitos"), puede: deLaWebPuede, desdeElInicio: true });
  v.oncontextmenu = (e) => menuEn(e, [{ texto: "Propiedades", hacer: () => propiedadesDeLaWeb(PROGRAMADOS.habitos) }]);
  document.addEventListener("bloques", m.revisar);
  (ctx.alDesarmar ??= []).push(() => { document.removeEventListener("bloques", m.revisar); m.desmontar(); });
  let vieja = "";
  return () => {
    // Llega con cada cambio del centro: al bloque se le avisa solo si cambiaron los hábitos.
    const firma = firmaDeHabitos();
    if (firma !== vieja) { vieja = firma; m.cambio(); }
    m.revisar();
  };
}

// Lo elegido en Productividad cambia lo que lee un bloque sin cambiar los datos: solo importa a los que leen sus tipos.
// usado: se anota cuando el bloque la pide por primera vez.
function loDeProductividad() {
  const x = (refDe) => { x.usado = true; return productividadParaBloque(refDe); };
  x.firma = () => (x.usado ? firmaDeProductividad() : "");
  return x;
}
// Paso 360: una ventana fija de un apartado que ahora es un bloque programado. Corre el mismo código que se ofrece en la
// galería, con lo que declara (leer y, también escribir) sobre lo mismo que la ventana de antes (tus listas). Si apagaste todos los bloques,
// vuelve la de antes (deAntes). Devuelve { dibujar, cerrar }.
export function fijoProgramado(v, { id, nombre, permisos, lugar, deAntes, periodo = periodoElegido, ctx, deLaWeb: deAqui = false }) {
  const suyoDeProductividad = loDeProductividad();
  // Las mismas cosas que veía la ventana fija, siempre las de ahora (datos las reemplaza en cada carga).
  const vista = { get yo() { return datos.yo; }, get todos() { return datos.nodos; }, get nodo() { return datos.nodo; }, get tipo() { return datos.tipo; },
    get registros() { return datos.registros; }, get registrosDeSiempre() { return datos.registrosDeSiempre && [...datos.registrosDeSiempre, "habito", "medida", "comida", "riego"]; } };
  const dibujo = el("div", { className: "dibujo-bloque" });
  const m = motor(dibujo, { cual: `fijo:${id}@${lugar}`, tarjeta: v, puede: deLaWebPuede, desdeElInicio: true, fuente: async () => {
    const r = await fetch(new URL(`../bloques/galeria/${id}.js`, import.meta.url));
    if (!r.ok) throw new Error("No se encontró su código.");
    const suyo = serviciosDe({ agenda: agendaParaBloque, plan: planParaBloque, productividad: suyoDeProductividad, fecha: fechaParaBloque, clima: tiempoParaBloque, manifiesto: { permisos, sitios: [] }, db, datos: vista, dia, carpeta: null, puedeEscribir: async () => deLaWebPuede(), internet: () => null, alEscribir: loEscrito, alParecido: avisarParecido, periodo, dieta: () => dietaElegida(ctx), deMas: deMasDelRegistro, adorno: dibujoDe, semana: (refDe) => semanaParaBloque(refDe, { conBarra: false }) });
    const alFormulario = conFormulario(suyo.cosaDe, permisos, undefined, { registroDe: suyo.registroDe, ctx, deLaWeb: deAqui });
    dicho = "";
    return { directo: true, nombre, codigo: await r.text(), ...suyo, alFormulario, alTitular: (t) => {
      if (dibujo.parentElement !== v || !cabeza || dicho === JSON.stringify(t)) return;
      dicho = JSON.stringify(t);
      if (t.texto) cabeza.firstChild.textContent = t.texto;
      v.sub?.replaceChildren(...alLado(t, alFormulario, m.tocar));
    } };
  } });
  let dicho = "";
  let antes = null, vieja = "";
  // El título de la ventana queda; lo que la de antes escribe a su lado se borra al volver al bloque.
  const cabeza = v.querySelector(":scope > h3");
  const poner = (...x) => { if (v.sub) v.sub.textContent = ""; v.replaceChildren(...(cabeza ? [cabeza] : []), ...x); };
  const dibujar = () => {
    // También si no se pudo revisar el apagado: la de antes es de la web y no queda la ventana en blanco.
    if (!bloques.falta && (bloques.apagados?.has("todos") || (!bloques.apagados && bloques.fallo))) {
      if (!antes) poner();
      (antes ??= deAntes(v))();
      return m.revisar();
    }
    if (dibujo.parentElement !== v) { antes = null; poner(dibujo); }
    const firma = new Date().toDateString() + JSON.stringify(periodo()) + semanaElegida() + firmaDelPlan() + suyoDeProductividad.firma() + firmaDe(permisos) + firmaDeDieta(permisos, ctx); // con el día: pasada la medianoche «hoy» es otro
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
// con: solo en el selector de una página: { verPaginas(), irA(ref), alMostrar(), alFallar() }.
export function tarjetaProgramada(id, lugar, con = null) {
  const propio = Object.hasOwn(PROGRAMADOS, id), suyoDeProductividad = loDeProductividad();
  const titulo = el("h4"), aviso = el("div", { className: "aviso-bloque", hidden: true }), dibujo = el("div", { className: "dibujo-bloque" });
  const pie = el("small", { className: "usa-bloque" }), lado = el("small"); // lado: lo que el bloque pone junto a su nombre
  const seccion = el("section", { className: "grupo-carpeta programado" }, titulo, aviso, dibujo);
  let carpeta = null, editando = false, clave = "", vieja = "", pregunta = null, dijoNo = false, reloj = null, version = null, mirando = "", bajado = 0;

  let apodo = null; // el nombre que le pusiste en esta página (Apariencia); el del bloque no cambia
  const suNombre = () => apodo ?? (propio ? PROGRAMADOS[id].nombre : b()?.nombre ?? "Bloque programado");
  const b = () => bloques.todos.get(id), mio = () => bloques.permisos.get(id);
  // Paso 358: un bloque tuyo no pide permisos: lo que declaró vale mientras esté encendido. El de otra persona, como antes.
  const propioMio = () => !!b() && esMio(b());
  const conInternet = () => propioMio() || !!mio()?.internet;
  const corre = () => (propio ? deLaWebPuede() : !!b() && !b().archivado && !!mio()?.encendido && !apagadoGeneral(id));
  const responder = (si) => { pregunta?.(si); pregunta = null; };
  // La primera escritura: se pregunta aquí, fuera de la caja, donde el bloque no puede dibujar ni tapar nada.
  async function puedeEscribir() {
    if (!corre()) return false;
    if (mio().escribir || propioMio()) return true;
    if (dijoNo || editando) return false; // editando la página no se pregunta
    if (pregunta) return false; // ya hay una pregunta puesta: las demás esperan a otra vez
    const si = await new Promise((ok) => { pregunta = ok; pintarAviso(); });
    if (!si) { if (si === false) dijoNo = true; pintarAviso(); return false; } // null: se cortó la pregunta, no dijo que no
    const p = mio();
    return !!p && await permitir(id, p.version, { ...p, escribir: true }) && corre();
  }
  const conPaginas = (f) => async () => { const b = await f(); return !con || !b.directo ? b : { ...b, permisos: [...b.permisos, "leer:paginas"], servicios: { ...b.servicios, "leer:paginas": async () => con.verPaginas() },
    alFormulario: Object.assign((cual) => (cual.startsWith("ir:") ? con.irA(cual.slice(3)) : b.alFormulario?.(cual)), { agenda: b.alFormulario?.agenda }) }; };
  const m = motor(dibujo, {
    alMostrar: con?.alMostrar, alFallar: con?.alFallar,
    cual: `${id}@${lugar}`, puede: corre, tarjeta: seccion, desdeElInicio: true, confia: () => !propio && propioMio(),
    // Los sitios se bajan mientras la tarjeta se ve, pida lo que pida el bloque y aunque se haya caído (bloques-servicios.js).
    alVerse: (seVe) => {
      const sitios = seVe && corre() && conInternet() && version ? version.manifiesto.sitios : null;
      if (!sitios?.length) { clearInterval(reloj); reloj = null; return; }
      if (reloj) return;
      const bajar = () => { bajado = Date.now(); return internet.bajarTodos(sitios).then(() => m.cambio()); };
      if (Date.now() - bajado > CADA) bajar(); // estuvo abierto sin verse: lo de internet ya es viejo
      reloj = setInterval(bajar, CADA + 1000);
    },
    fuente: conPaginas(propio ? (...x) => (PROGRAMADOS[id].soloCarpeta ? deCarpeta(id, carpeta) : deLaWeb(id))(...x) : async () => {
      const p = mio(), v = version = await versionDe(id, p.version);
      const manifiesto = { ...v.manifiesto, sitios: conInternet() ? v.manifiesto.sitios : [] };
      if (manifiesto.sitios.length) { bajado = Date.now(); internet.bajarTodos(manifiesto.sitios); } // también si se abre antes de verse
      m.revisar(); // ya se sabe de qué sitios baja
      vieja = firmaDeAhora(); // parte con lo de ahora: si no, el primer cambio después de abrirse no se le avisaría
      const { cosaDe, registroDe, ...suyo } = serviciosDe({ agenda: agendaParaBloque, plan: planParaBloque, productividad: propioMio() ? suyoDeProductividad : undefined, fecha: fechaParaBloque, manifiesto, db, datos, dia, carpeta, dondeVa: dondeVaEn(carpeta), puedeEscribir, internet: internet.ultimo, alEscribir: loEscrito, alParecido: avisarParecido, periodo: periodoElegido, clima: propioMio() ? tiempoParaBloque : undefined, semana: (refDe) => semanaParaBloque(refDe), dieta: propioMio() ? () => dietaElegida() : undefined, deMas: propioMio() ? deMasDelRegistro : undefined, adorno: propioMio() ? dibujoDe : undefined,
        verCarpeta: propioMio() && carpeta ? (permisos, refDe) => verCarpeta(carpeta, permisos, refDe) : undefined });
      // El menú de una cosa, solo en los tuyos: el de otra persona podría mostrar un nombre y abrir el de otra cosa.
      // Lo tuyo corre directo en la página; lo de otra persona, siempre en la caja aislada.
      const alFormulario = propioMio() ? conFormulario(cosaDe, manifiesto.permisos, carpeta, { registroDe, alGuardar: () => m.cambio() }) : undefined;
      return { directo: propioMio(), registroDe: propioMio() ? registroDe : undefined, alTitular: propioMio() ? (t) => lado.replaceChildren(...alLado(t, alFormulario, m.tocar)) : undefined, nombre: b()?.nombre ?? "Bloque", codigo: v.codigo, archivos: { lista: archivosDe(id), leer: (nombre) => leerArchivo(id, nombre) }, ...suyo, cosaDe: propioMio() ? cosaDe : undefined, alFormulario, foto: propioMio() && carpeta ? (ref) => fotoDe(cosaDe(ref)) : undefined };
    }),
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
  function pintar() {
    const x = b(), nombre = suNombre();
    seccion.ariaLabel = nombre;
    titulo.replaceChildren(nombre, lado, editando ? "" : el("button", { type: "button", className: "mas-bloque", textContent: "⋯", ariaLabel: `Opciones de «${nombre}»`, ariaHasPopup: "menu", onclick: (e) => { e.stopPropagation(); menuEn(e, opciones()); } }));
    const p = mio();
    // Al pie solo va lo que hay que hacer; qué lee y qué escribe está en «Propiedades».
    pie.textContent = propio ? ""
      : !x ? (bloques.hay ? "Este bloque ya no está, o dejaron de compartirlo contigo." : "")
      : x.archivado ? "Este bloque está archivado. Lo recuperas en Ajustes, Bloques programados." : "";
    if (corre() && !propio && !propioMio()) versionDe(id, p.version).then(({ manifiesto }) => {
      const falta = [!p.escribir && usoDe(manifiesto).escribe && "escribir", !conInternet() && manifiesto.sitios.length && "usar internet"].filter(Boolean);
      if (mio() === p && corre()) pie.textContent = falta.length ? `Falta tu permiso para ${falta.join(" y ")}: clic derecho, «Propiedades».` : "";
    }).catch(() => {});
    pintarAviso();
  }
  // Lo que pone la página donde está: clave (su nombre fijo o el id de la carpeta), mover, quitar, cambiar («Pedir un
  // cambio») y de (el bloque de la web del que es copia). Va también en uno que ya no existe, para poder quitarlo.
  let mover = null, quitarlo = null, cambiar = null, de = null, clavePagina = null, historial = null, libre = null;
  const mioYVivo = () => !!b() && esMio(b()) && !b().archivado;
  // Cambiar: lo tuyo y lo que viene con la web (ese primero hace tu copia, y solo Martita sabe hacerlo así).
  const pedirlo = () => (cambiar && (mioYVivo() || (DE_LA_WEB.includes(id) && sesion.dueno === true)) ? cambiar : null);
  const propiedades = () => (propio ? () => propiedadesDeLaWeb(PROGRAMADOS[id]) : b() ? () => abrirBloque(id) : null);
  // «Propiedades» y «Pedir un cambio» salen también en el menú de una cosa del bloque (clic-derecho.js).
  const sueltas = (x) => opcionesDeBloque(x).filter((o) => o && o !== "-" && !("rotulo" in o));
  seccion.delBloque = () => (mover ? editarBloques(mover) : sueltas({ pedir: pedirlo(), propiedades: propiedades() }));
  // Lo que va entre los íconos del bloque al editar (libre.js), además de moverlo y vestirlo.
  const acciones = () => ({ pedir: pedirlo(), propiedades: propiedades(), original: original(), anterior: mioYVivo() && historial?.anterior ? () => volverAnterior(id, historial.anterior) : null });
  const original = () => (!mioYVivo() ? null : de ? () => volverAlDeLaWeb(clavePagina, id, de) : historial?.original ? () => volverAlOriginal(id, historial.original) : null);
  const opciones = () => opcionesDeBloque({ nombre: suNombre(), pedir: pedirlo(), mover, libre: libre?.(), propiedades: propiedades(), quitar: quitarlo, original: original(),
    anterior: mioYVivo() && historial?.anterior ? () => volverAnterior(id, historial.anterior) : null });
  // Se mira al cambiar de versión, para que el menú ya lo sepa al abrirse.
  let historiada = "";
  function mirarHistorial() {
    const k = mioYVivo() ? id + ":" + b().version : "";
    if (k === historiada) return;
    historiada = k; historial = null;
    if (k) historialDe(id, b().version).then((h) => { if (historiada === k) historial = h; }, () => { historiada = ""; });
  }

  const firmaDeAhora = () => suyoDeProductividad.firma() + (con ? JSON.stringify(con.verPaginas()) : "") + (PROGRAMADOS[id]?.soloCarpeta ? (carpeta ? firmaDeCarpeta(carpeta) : "") : propio ? firmaDeHabitos() : version ? JSON.stringify(periodoElegido()) + semanaElegida() + firmaDelPlan() + new Date().toDateString() + firmaDe(version.manifiesto.permisos) + firmaDeDieta(version.manifiesto.permisos) + (carpeta && propioMio() ? firmaDeCarpeta(carpeta) : "") : "");
  function actualizar(nuevo = {}) {
    if (nuevo.carpeta !== undefined) carpeta = nuevo.carpeta;
    if (nuevo.editando !== undefined) editando = nuevo.editando;
    if (nuevo.clave) ({ clave: clavePagina, mover = null, quitar: quitarlo = null, cambiar = null, de = null, apodo = null, libre = null } = nuevo);
    mirarHistorial();
    const p = mio(), nueva = JSON.stringify([corre(), p?.version, p?.internet, carpeta, ...(propio ? [] : archivosDe(id).map((a) => a.nombre + a.peso)), PROGRAMADOS[id]?.soloCarpeta && carpeta ? permisosDeCarpeta(carpeta) : null]);
    if (!corre() || editando) responder(null);
    if (nueva !== clave) { clave = nueva; clearInterval(reloj); reloj = null; version = null; dijoNo = false; responder(false); lado.replaceChildren(); m.reabrir(); }
    const visto = JSON.stringify([editando, apodo, b(), p, bloques.hay, [...bloques.apagados ?? ["?"]]]);
    if (visto !== mirando) { mirando = visto; pintar(); }
    // Al bloque se le avisa solo si cambió algo de lo que puede leer.
    const firma = firmaDeAhora();
    if (firma !== vieja) { if (vieja) m.cambio(); vieja = firma; }
  }
  // El alto sale del contenido (el pie es lo último): con el tamaño guardado como mínimo y un tope para las listas largas.
  let minimo = 1;
  const px = (x) => parseFloat(x) || 0;
  // Libre, el alto lo pones tú; en el celular, mientras no lo cambies, sale del contenido (libre.js).
  const altoDelContenido = () => {
    const s = getComputedStyle(seccion), barra = seccion.querySelector(":scope > .barra-bloque");
    return pie.offsetTop + pie.offsetHeight + (barra ? barra.offsetHeight + px(s.rowGap) : 0) + px(s.paddingBottom) + px(s.borderTopWidth) + px(s.borderBottomWidth) + 1;
  };
  seccion.altoDelContenido = altoDelContenido;
  seccion.acomodar = (alMenos = minimo) => {
    const grilla = seccion.parentElement;
    if (grilla?.matches(".libre")) return void grilla.dispatchEvent(new CustomEvent("alto-de-bloque"));
    if (!grilla?.matches(".cuerpo-pagina") || !seccion.offsetHeight) return; // escondida no mide nada: se queda como estaba
    const g = getComputedStyle(grilla), alto = altoDelContenido();
    seccion.filas = filasPara(alto, { fila: px(g.gridAutoRows) || 120, gap: px(g.rowGap), minimo: alMenos });
    seccion.style.gridRow = `span ${seccion.filas}`;
  };
  seccion.conMinimo = (n) => { minimo = n; seccion.style.gridColumn = ""; seccion.acomodar(); };
  // En el cuadro siguiente: cambiar tamaños dentro del observador hace que el navegador avise de un ciclo.
  let porMedir = 0;
  const alMedir = new ResizeObserver(() => { porMedir ||= requestAnimationFrame(() => { porMedir = 0; seccion.acomodar(seccion.classList.contains("estirando") ? seccion.alEstirar : undefined); }); });
  for (const x of [dibujo.querySelector(".lugar-caja"), pie, aviso]) alMedir.observe(x);
  const alCambiar = () => actualizar();
  document.addEventListener("bloques", alCambiar);
  return { id, seccion, actualizar, opciones, acciones, corre, alClicDerecho: (e) => (mover ? menuEn(e, editarBloques(mover), { sinPie: true }) : menuEn(e, opciones())),
    desmontar() { document.removeEventListener("bloques", alCambiar); responder(false); clearInterval(reloj); alMedir.disconnect(); m.desmontar(); seccion.remove(); } };
}
// Los que vienen con la web a los que se les puede pedir un cambio (la muestra es para probar un teléfono).
export const DE_LA_WEB = ["habitos", "selector-paginas", ...DE_CARPETA.map(([id]) => id)];
/** Lo que necesita «Pedir un cambio» de uno de la web para partir: su código y lo que lee aquí. */
export async function copiaDeLaWeb(id, carpeta) {
  const b = PROGRAMADOS[id], r = await fetch(new URL(b.archivo, import.meta.url));
  if (!r.ok) throw new Error("No se encontró su código.");
  return { nombre: b.nombre, para_que: b.para ?? b.paraQue ?? "", codigo: await r.text(), permisos: b.soloCarpeta ? conMarcar(id, permisosDeCarpeta(carpeta)) : b.permisos, sitios: [] };
}
// El contenido de una carpeta también marca y anota: su copia lo pide, y la persona lo ve antes de aprobarla.
const conMarcar = (id, permisos) => (id !== "carpeta-contenido" ? permisos : [...permisos,
  ...permisos.flatMap((p) => (p.startsWith("leer:nodos:") && datos.tipo.get(p.slice(11))?.estados?.includes("Hecho") ? ["cambiar:nodos:" + p.slice(11)] : p.startsWith("leer:registros:") ? ["anotar:registros:" + p.slice(15)] : []))]);
// Los que se pueden poner en una página: los de la web, los tuyos y los que te comparten, menos los que ya están en ella.
export const programadosQueHay = (puesto, { enCarpeta } = {}) => [...Object.entries(PROGRAMADOS).filter(([, b]) => !b.delSelector && (!b.soloDuena || sesion.dueno) && (enCarpeta || !b.soloCarpeta)).map(([id, b]) => ({ id, nombre: b.nombre, detalle: b.para ?? b.usa })),
  ...misBloques().filter((b) => !b.archivado).map((b) => ({ id: b.id, nombre: b.nombre, detalle: b.para_que || "Lo programó tu IA" })),
  ...deOtros().map((b) => ({ id: b.id, nombre: b.nombre, detalle: "Compartido contigo: te pide permiso antes de correr" }))].filter((b) => !puesto(b.id));
// Deja la tarjeta con el tamaño y el lugar de su sección y, editando, con sus controles. La usan pagina.js y franja.js.
// libre: sin esos controles (los pone libre.js en el bloque elegido).
export function ponerTarjeta(t, s, i, { clave, editando, quitar, libre }) {
  const x = t.seccion;
  Object.assign(x.dataset, { pieza: s.programado, ancho: anchoDe(s), anchoCelular: anchoEn(2, s), alto: altoDe({ alto: PROGRAMADOS[s.programado]?.alto, ...s }), i, clave });
  for (const b of x.querySelectorAll(":scope > .esquina-bloque, :scope > .barra-bloque")) b.remove();
  x.toggleAttribute("tabindex", editando);
  if (editando) x.tabIndex = 0;
  if (editando && !libre) {
    x.append(el("div", { className: "barra-bloque" }, el("div", { className: "chips-bloque" }), el("button", { type: "button", className: "boton-icono quitar-bloque", textContent: "×", title: "Quitar el bloque", ariaLabel: "Quitar el bloque", onclick: quitar })),
      el("button", { type: "button", className: "esquina-bloque", tabIndex: -1, ariaHidden: "true", title: "Estirar" }));
  }
  x.querySelector(".dibujo-bloque").inert = editando; // se ve andando, pero el puntero mueve y estira la tarjeta
  x.conMinimo(s.alto ?? PROGRAMADOS[s.programado]?.alto ?? 1);
  return x;
}
// El día que se mira y las metas: solo a quien lee comidas.
const firmaDeDieta = (permisos, ctx) => (permisos.includes("leer:registros:comida") ? JSON.stringify(dietaDe(ctx)) : "");
export function firmaDe(permisos) {
  const lee = (que) => new Set(permisos.filter((p) => p.startsWith(`leer:${que}:`)).map((p) => p.split(":")[2]));
  const tipos = lee("nodos"), clases = lee("registros");
  return JSON.stringify([datos.todos.filter((n) => tipos.has(n.tipos.clave))// Quien lee la semana muestra además dónde está cada cosa y su color, que salen de lo que la contiene.
    .map((n) => [n.id, n.actualizado_en, n.titulo, n.estado, n.fecha, ...(tipos.has("evento") && tipos.has("tarea") ? [dentroDe(n.id), colorDeSuCaja(n.id)] : [])]),
    datos.registros.filter((r) => clases.has(r.clase)).map((r) => [r.id, r.fecha, r.valor, r.titulo, r.nodo_id, r.otro_id, r.props?.notas, r.unidad, r.props?.comida]), clases.has("gasto") && descartados()]);
}
