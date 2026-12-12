// La carcasa del escritorio: el dock con un botón por apartado, el cambio de apartado,
// el dock que se esconde solo. (Paso 53: sin barra arriba; cada apartado dice su nombre en su título.)
// Paso 35c: en el computador el dock es una barra lateral fija (estilos.css), y los apartados del
// escritorio (los que tienen "lugar") van juntos en un solo botón, "Escritorio". No sabe nada de ningún apartado en particular:
// todo lo lee de APARTADOS (apartados.js). El lienzo movible está en escritorio.js.
// Paso 99: el escritorio y los apartados no se confunden. En la barra (y en el dock del teléfono) el escritorio es un
// solo botón, separado de los apartados por una rayita; en el teléfono sus secciones se recorren deslizando de lado o
// con las pastillas de arriba. Cada sección que tiene "abre" lleva «Abrir Finanzas ›» junto a su título.
import { $, el, sesion, datos, avisar, NOMBRES } from "./base.js";
import { mostrarPanel } from "./panel.js";
import { icono } from "./dibujos.js";
import { APARTADOS, CAJONES } from "./apartados.js";
import { iniciarEscritorio, enEscritorio, escritorioActivo, alCambiarDeModo, mirar } from "./escritorio.js";
import { montar } from "./widgets.js";
import { preferencia, cambiar, tuCara } from "./apariencia.js";
import { curvaDeResorte } from "./dibujos.js";
import { iman, marcaQueViaja } from "./movimiento.js";
import { iniciarBuscador, abrirBuscador } from "./buscador.js";
import { botonDeMartita } from "./martita.js";
import { asistente, logoDe } from "./asistente.js";
import { paginas, abrirPagina, ponerEnLugar, caminoDe } from "./pagina.js";
import { hacerOrdenables } from "./mover-paginas.js";
import { carpetaWiki } from "./wiki-datos.js";
import { opcionesDe } from "./clic-derecho.js";
import { colorDeCarpeta } from "./piezas.js";
import { iconoDe } from "./formas.js";
import { menuEn } from "./menu.js";

let actual = APARTADOS[0];
let enElEscritorio = APARTADOS.find((a) => a.lugar); // la última sección del escritorio que viste: "Escritorio" vuelve ahí
// El botón "Escritorio" de la barra: lleva a la última sección del escritorio que viste.
const ESCRITORIO = { id: "escritorio", nombre: "Escritorio",
  icono: "escritorio" };
export const apartadoActual = () => actual.id;

// Muestra un apartado y esconde los demás. Queda en la dirección (#mapa) para volver con atrás o recargar.
// Si está en el escritorio, se ven todos los del escritorio y la cámara va hasta él.
const ajeno = (x) => x.soloDueno && sesion.dueno === false; // paso 143: el Servidor, para otra cuenta
// Paso 249: «pagina:<id>» es el apartado de las páginas mostrando esa carpeta.
let porAbrir = null; // paso 264: la cosa de un enlace «#cosa:<id>», hasta que lleguen los datos
function abrirLoDelEnlace() {
  if (!porAbrir || !datos.cargado) return;
  const id = porAbrir;
  porAbrir = null;
  if (datos.nodo.has(id)) mostrarPanel(id);
  else avisar("Eso ya no está (o no es tuyo).");
}
export function ir(destino) {
  let [id, carpeta] = destino.split(":");
  if (id === "cosa" && carpeta) { porAbrir = carpeta; id = actual.id; carpeta = id === "pagina" ? contextos.get("pagina").carpeta : undefined; }
  const pagina = contextos.get("pagina");
  if (id === "pagina" && carpeta) { pagina.carpeta = carpeta; atrasados.add(id); }
  actual = APARTADOS.find((a) => a.id === id && !ajeno(a) && (a.id !== "pagina" || pagina.carpeta)) ?? APARTADOS[0];
  const juntos = enEscritorio(actual);
  for (const a of APARTADOS) $(a.id).classList.toggle("oculto", a !== actual && !(juntos && enEscritorio(a)));
  $("escritorio").classList.toggle("oculto", !actual.lugar);
  if (actual.lugar) enElEscritorio = actual;
  cercano = undefined; // paso 275: la página marcada en la barra de íconos es la del apartado hasta que el minimapa diga otra
  marcar();
  pastillas();
  document.title = ((actual.id === "pagina" && datos.nodo.get(pagina.carpeta)?.titulo) || actual.nombre) + " · Martita";
  // La dirección no se toca si trae la respuesta del inicio de sesión (#access_token=...): la lee Supabase.
  const direccion = actual.id === "pagina" ? "pagina:" + pagina.carpeta : actual.id;
  if (location.hash.slice(1) !== direccion && !location.hash.includes("=")) history.replaceState(null, "", "#" + direccion);
  for (const a of APARTADOS) if (atrasados.has(a.id) && !$(a.id).classList.contains("oculto")) dibujarApartado(a);
  if (juntos) mirar(actual.id);
  actual.alMostrar?.();
  abrirLoDelEnlace();
}

// En la barra: cuál es el apartado donde estás y qué cajón está abierto.
function marcar() {
  for (const b of barras().flatMap((x) => [...x.querySelectorAll("[data-apartado]")])) b.setAttribute("aria-current", b.dataset.apartado === actual.id ? "page" : "false");
  for (const b of $("pastillas").children) b.setAttribute("aria-current", b.dataset.seccion === actual.id ? "page" : "false");
  // Paso 259: en una subpágina, la marcada es la página de la que cuelga.
  const carpeta = actual.id === "pagina" && contextos.get("pagina").carpeta;
  const abierta = carpeta && (caminoDe(carpeta)?.[0] ?? carpeta);
  for (const b of $("dock").querySelectorAll("[data-pagina]")) b.setAttribute("aria-current", b.dataset.pagina === abierta ? "page" : "false");
  for (const b of barras().flatMap((x) => [...x.querySelectorAll("[data-escritorio]")])) b.setAttribute("aria-current", actual.lugar ? "page" : "false");
  marcarMarco();
  for (const b of document.querySelectorAll("[data-cajon]")) b.setAttribute("aria-expanded", $(b.dataset.cajon).classList.contains("abierto"));
  moverMarca();
}
// Paso 128: el fondo del elegido es una sola pieza (.marca) que se desliza de un botón al otro (movimiento.js).
let moverMarca = () => {};

// ---------- El marco de Lavanda (paso 275) ----------
// En el computador, con Lavanda, la barra lateral se esconde y se arman tres piezas con las mismas fuentes que el dock
// (armarDock las llama al final): arriba, el logo, las secciones en pestañas y las herramientas; a la izquierda, las
// páginas del escritorio y Ajustes (arriba) y claro/oscuro (abajo). En el teléfono y en Libreta no se ven (estilos.css)
// y todo sigue como siempre: el dock manda, y los botones de abajo son los mismos de siempre.
const barras = () => [$("dock"), $("arriba"), $("rail")];
const PESTANAS = ["proyectos", "universidad", "salud", "finanzas"]; // lo demás de la barra va en «Más ▾»
let cercano; // la página del escritorio que el minimapa dice que miras (undefined: la del apartado; null: ninguna, estás lejos)
document.addEventListener("mirando", (e) => { cercano = e.detail; marcarMarco(); });
// Un punto donde abrir un menú de menu.js bajo un botón.
const bajo = (b) => { const r = b.getBoundingClientRect(); return { preventDefault() {}, clientX: r.left, clientY: r.bottom + 6, target: b }; };
const nombreDe = (b) => b.getAttribute("aria-label");

function armarMarco(botones, tuyo, suyas) {
  // Rearmarlas (cada ajuste lo pide) no te saca el teclado de donde estaba: el mismo botón de la misma barra.
  const foco = ["arriba", "rail"].map((id) => [id, [...$(id).querySelectorAll("button")].indexOf(document.activeElement)]).find(([, i]) => i >= 0);
  const visibles = botones.filter((b) => !b.hidden);
  const pestana = (b) => {
    const numero = b.dataset.atajo ? ` (${atajo(b.dataset.atajo)})` : "";
    const t = el("button", { type: "button", className: "pestana", title: nombreDe(b) + numero, onclick: () => b.click() }, el("span", { className: "etiqueta" }, nombreDe(b)));
    if (b.dataset.apartado) t.dataset.apartado = b.dataset.apartado;
    if (b.dataset.escritorio) t.dataset.escritorio = b.dataset.escritorio;
    return t;
  };
  const principales = visibles.filter((b) => b.dataset.escritorio || PESTANAS.includes(b.dataset.apartado));
  const mas = visibles.filter((b) => b.dataset.apartado && !PESTANAS.includes(b.dataset.apartado) && b.dataset.apartado !== "ajustes");
  const masBoton = el("button", { type: "button", className: "pestana mas", ariaHasPopup: "menu", title: "Más secciones" }, el("span", { className: "etiqueta" }, "Más"), el("span", { className: "flechita", ariaHidden: "true", textContent: "▾" }));
  masBoton.hidden = !mas.length && !suyas.length;
  masBoton.onclick = () => {
    const paginasAbiertas = suyas.length ? ["-", ...suyas.map((n) => ({ texto: n.titulo, hacer: () => abrirPagina(n.id), marcado: actual.id === "pagina" && contextos.get("pagina").carpeta === n.id ? true : undefined })),
      // El menú de cada página (cambiar nombre, color, archivar y Subir / Bajar en la barra): el mismo del clic derecho en el dock.
      { texto: "Opciones de una página", sub: suyas.map((n) => ({ texto: n.titulo, hacer: () => menuDePagina(n.id, bajo(masBoton)) })) }] : [];
    menuEn(bajo(masBoton), [...mas.map((b) => ({ texto: nombreDe(b), atajo: b.dataset.atajo ? atajo(b.dataset.atajo) : undefined,
      marcado: b.dataset.apartado === actual.id ? true : undefined, hacer: () => b.click() })), ...paginasAbiertas]);
    masBoton.ariaExpanded = "true";
    const vigilar = new MutationObserver(() => { if (!document.querySelector(".menu-contextual")) { masBoton.ariaExpanded = "false"; vigilar.disconnect(); } });
    vigilar.observe(document.body, { childList: true });
  };
  masBoton.ariaExpanded = "false";
  masBoton.dataset.mas = mas.map((b) => b.dataset.apartado).join(" ");
  const herramienta = (nombre, dibujo, accion) => el("button", { type: "button", className: "herramienta", title: nombre, ariaLabel: nombre, onclick: accion }, icono(dibujo));
  const campana = botonDeMartita(el("button", { type: "button", className: "herramienta campana", title: "Avisos de " + tuyo.nombre, ariaLabel: "Avisos de " + tuyo.nombre, onclick: () => cajon("martita") },
    icono("alerta"), el("span", { className: "punto", ariaHidden: "true" })));
  const pildoraMartita = botonDeMartita(el("button", { type: "button", className: "pildora-martita", title: "Hablar con " + tuyo.nombre, onclick: () => cajon("martita") }, logoDe(tuyo.logo), el("span", { textContent: tuyo.nombre })));
  for (const b of [campana, pildoraMartita]) b.setAttribute("aria-expanded", "false");
  const avatar = el("button", { type: "button", className: "avatar", title: "Tu cuenta y Ajustes", ariaLabel: "Tu cuenta y Ajustes", onclick: () => ir("ajustes") }, tuCara());
  const logo = el("button", { type: "button", className: "logo", title: "Escritorio", ariaLabel: "Escritorio", textContent: "M", onclick: () => ir(enElEscritorio.id) });
  $("arriba").replaceChildren(logo, el("nav", { className: "bandeja", ariaLabel: "Secciones" }, ...principales.map(pestana), masBoton),
    el("div", { className: "herramientas" }, herramienta("Buscar", "lupa", abrirBuscador), pildoraMartita, campana, avatar));

  // La barra de íconos: las páginas del escritorio y Ajustes; abajo, claro / oscuro.
  const paginaDelEscritorio = (a) => { const b = el("button", { type: "button", title: a.nombre, ariaLabel: a.nombre, onclick: () => ir(a.id) }, icono(a.icono)); b.dataset.seccion = a.id; return b; };
  const ajustes = APARTADOS.find((a) => a.id === "ajustes");
  const tema = document.documentElement.dataset.tema;
  const modo = (valor, nombre, dibujo) => el("button", { type: "button", title: nombre, ariaLabel: nombre, ariaPressed: String(tema === valor), onclick: () => cambiar({ tema: valor }) }, icono(dibujo));
  $("rail").replaceChildren(
    el("div", { className: "caja-rail" }, ...secciones.map(paginaDelEscritorio), ...(ajustes ? [(() => { const b = el("button", { type: "button", title: "Ajustes", ariaLabel: "Ajustes", onclick: () => ir("ajustes") }, icono("ajustes")); b.dataset.apartado = "ajustes"; return b; })()] : [])),
    el("div", { className: "caja-rail", role: "group", ariaLabel: "Modo" }, modo("claro", "Claro", "sol"), modo("oscuro", "Oscuro", "luna")));
  if (foco) $(foco[0]).querySelectorAll("button")[foco[1]]?.focus();
}
// En la barra de íconos, la página que miras; en las pestañas, «Más» se marca si estás en una de sus secciones.
function marcarMarco() {
  const id = actual.lugar ? (cercano === undefined ? actual.id : cercano) : null;
  for (const b of $("rail").querySelectorAll("[data-seccion]")) b.setAttribute("aria-current", b.dataset.seccion === id ? "page" : "false");
  const mas = $("arriba").querySelector(".mas");
  if (mas) mas.setAttribute("aria-current", mas.dataset.mas.split(" ").includes(actual.id) || actual.id === "pagina" ? "page" : "false");
}

// Los apartados con widgets se arman aquí (widgets.js) y se ponen en la página.
const redibujar = new Map(); // id del apartado -> cómo se redibuja
const contextos = new Map(); // id del apartado -> lo que comparten sus ventanas (ctx)
function montarApartados() {
  for (const a of APARTADOS.filter((a) => a.columnas || a.vistas)) {
    const { seccion, dibujar, ctx } = montar(a, a.abre && botonAbrir(a.abre));
    $("app").append(seccion); // paso 275: la ficha (#panel) ya no está dentro de main
    redibujar.set(a.id, dibujar);
    contextos.set(a.id, ctx);
  }
  // irA("proyectos", { caja }) desde cualquier parte: cambia lo que muestra ese apartado y va a él.
  document.addEventListener("ir", ({ detail: { apartado, ctx } }) => {
    if (ctx) contextos.get(apartado)?.cambiar(ctx);
    ir(apartado);
  });
}
// «Abrir Finanzas ›»: de una sección del escritorio a su apartado completo.
function botonAbrir(id) {
  const destino = APARTADOS.find((a) => a.id === id);
  return el("button", { className: "abrir-apartado", onclick: () => ir(id) }, "Abrir " + destino.nombre, el("span", { ariaHidden: "true", textContent: " ›" }));
}

// ---------- En el teléfono, el escritorio son sus secciones una al lado de la otra ----------
// Arriba, una pastilla por sección (la elegida, marcada); deslizar el dedo de lado pasa a la de al lado.
const secciones = APARTADOS.filter((a) => a.lugar);
function pastillas() {
  const p = $("pastillas"), ver = !!actual.lugar && !escritorioActivo();
  p.hidden = !ver;
  $("app").classList.toggle("con-pastillas", ver); // las secciones bajan para no quedar debajo (estilos.css)
  const b = p.querySelector('[aria-current="page"]');
  if (ver && b) p.scrollTo({ left: b.offsetLeft - (p.clientWidth - b.offsetWidth) / 2, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); // la elegida, al medio
}
function armarPastillas() {
  $("pastillas").replaceChildren(...secciones.map((a) => {
    const b = el("button", { textContent: a.nombre, onclick: () => ir(a.id) });
    b.dataset.seccion = a.id;
    return b;
  }));
}
// Un deslizón cuenta si es más de lado que hacia abajo y largo (60 px). No cuenta si empezó en algo que ya se
// desliza de lado (una fila de pastillas o de tarjetas), en un campo o con un diálogo abierto.
function deslizar() {
  let desde = null;
  const seDeslizaDeLado = (x) => { for (; x && x !== document.body; x = x.parentElement) if (x.scrollWidth > x.clientWidth + 2 && getComputedStyle(x).overflowX !== "hidden") return true; return false; };
  $("app").addEventListener("touchstart", (e) => {
    const t = e.touches[0];
    desde = e.touches.length === 1 && actual.lugar && !escritorioActivo() && !document.querySelector("dialog[open]")
      && !e.target.closest("input, textarea, select") && !seDeslizaDeLado(e.target) ? { x: t.clientX, y: t.clientY } : null;
  }, { passive: true });
  $("app").addEventListener("touchend", (e) => {
    if (!desde) return;
    const t = e.changedTouches[0], dx = t.clientX - desde.x, dy = t.clientY - desde.y;
    desde = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const i = secciones.indexOf(actual) + (dx < 0 ? 1 : -1);
    if (secciones[i]) { $(secciones[i].id).dataset.entra = dx < 0 ? "derecha" : "izquierda"; ir(secciones[i].id); }
  }, { passive: true });
  // La animación de entrada (estilos.css) se borra al terminar, para que la próxima vuelva a correr.
  addEventListener("animationend", (e) => delete e.target.dataset?.entra);
}

// Cuando llegan datos se dibuja lo que se ve; los cajones cerrados no hacen nada. Paso 89: lo escondido (el mapa,
// otro apartado) queda "atrasado" y se dibuja al ir a él, así marcar una tarea no rearma el mapa entero por detrás.
const atrasados = new Set();
function dibujarApartado(a) {
  atrasados.delete(a.id);
  (redibujar.get(a.id) ?? a.dibujar)();
}
export function dibujarTodo() {
  abrirLoDelEnlace();
  for (const a of APARTADOS) $(a.id).classList.contains("oculto") ? atrasados.add(a.id) : dibujarApartado(a);
  for (const c of CAJONES) c.dibujar();
}

// Lo que va en la barra: Escritorio, los apartados y los cajones, en tu orden (Ajustes) o el de siempre.
// Lo nuevo que no está en tu orden va al final, y lo que va "abajo" (Ajustes), después de todo. Cada uno: { x (el apartado o cajón), clase, accion }.
// Las secciones del escritorio también vienen (Ajustes las necesita), pero la barra no les pone botón: van en "Escritorio".
export function entradasDeLaBarra() {
  const lista = APARTADOS.filter((a) => !ajeno(a) && !a.sinBoton).map((a) => ({ x: a, clase: "apartado", accion: () => ir(a.id) }));
  const conLugar = APARTADOS.findIndex((a) => a.lugar);
  if (conLugar >= 0) lista.splice(conLugar, 0, { x: ESCRITORIO, clase: "escritorio", accion: () => ir(enElEscritorio.id) });
  lista.push(...CAJONES.map((c) => ({ x: c, clase: "cajon", accion: () => cajon(c.id) })));
  const { orden } = preferencia(), puesto = (e, i) => (orden.includes(e.x.id) ? orden.indexOf(e.x.id) : orden.length + i);
  return lista.map((e, i) => [puesto(e, i), e]).sort((a, b) => !!a[1].x.abajo - !!b[1].x.abajo || a[0] - b[0]).map(([, e]) => e);
}

// Paso 93: atajos de teclado. Alt + número (en Mac, ⌥ + número) aprieta el botón de ese puesto en la barra.
const EN_MAC = /Mac|iPhone|iPad/.test(navigator.platform);
const atajo = (n) => (EN_MAC ? "⌥" : "Alt ") + n; // cómo se lee en el globo

// El dock: un botón por entrada, con su ícono y su nombre (y su atajo, que se ve en el globo). Los que escondiste en
// Ajustes no salen. Paso 124: tres grupos separados por una rayita: Martita y Escritorio arriba, los apartados al medio
// y lo que va "abajo" (Archivos y Ajustes) al pie, con el botón para retraerla. Los cajones (Calendario) no van en la
// barra: tienen su botón redondo abajo a la derecha, sobre «+ Nuevo» (y el buscador también los encuentra).
function armarDock() {
  if (ordenables?.ocupado()) { firmaDePaginas = ""; return; } // se rearma al soltar
  // Rearmarla no te saca de la página donde está el teclado ni devuelve la lista arriba.
  const conFoco = $("dock").contains(document.activeElement) ? document.activeElement.dataset.pagina : null;
  const corrida = $("dock").querySelector(".paginas-barra")?.scrollTop ?? 0;
  const { ocultos } = preferencia();
  let puesto = 0; // los atajos cuentan lo que se ve: sin lo escondido
  const entradas = entradasDeLaBarra().filter(({ x }) => !x.lugar);
  const botones = entradas.filter(({ clase }) => clase !== "cajon").map(({ x, clase, accion }, i) => {
    const escondido = !x.abajo && ocultos.includes(x.id);
    const numero = !escondido && puesto < 9 ? ++puesto : null;
    const b = boton(x.nombre, x.icono, accion, numero && atajo(numero));
    b.dataset[clase] = x.id;
    if (numero) { b.dataset.atajo = numero; b.setAttribute("aria-keyshortcuts", "Alt+" + numero); }
    b.hidden = escondido;
    b.style.setProperty("--i", i); // su turno al aparecer (estilos.css: aparecen uno tras otro)
    b.abajo = x.abajo;
    return b;
  });
  // Paso 123: brilla si tiene algo que decirte. Paso 140: abre su cajón (avisos y chat).
  // Paso 145: con el nombre y el logo de tu asistente (asistente.js); para la cuenta dueña del servidor, Martita.
  const tuyo = asistente();
  const martita = botonDeMartita(boton(tuyo.nombre, null, () => cajon("martita")));
  martita.prepend(logoDe(tuyo.logo));
  martita.setAttribute("aria-expanded", "false");
  const retraer = el("button", { className: "retraer", textContent: "‹", title: "Retraer la barra", ariaLabel: "Retraer la barra", onclick: () => cambiar({ retraida: true }) });
  const separador = () => el("span", { className: "separador", ariaHidden: "true" });
  // Paso 249: un botón por carpeta convertida en página, después de los apartados y con su propia rayita.
  firmaDePaginas = firma();
  const suyas = paginas().map((n) => {
    const b = boton(n.titulo, iconoDe(n), () => abrirPagina(n.id));
    b.dataset.pagina = n.id;
    b.title = n.titulo; // la lista se desliza: el globo de la barra quedaría cortado
    // Paso 252: el color que le elegiste tiñe su ícono (sin elegir, va como los demás).
    if (NOMBRES.includes(n.props?.color)) { b.classList.add("con-color"); b.style.setProperty("--c", colorDeCarpeta(n)); }
    b.oncontextmenu = (e) => menuDePagina(n.id, e);
    b.setAttribute("aria-description", "Alt y flechas para moverla");
    return b;
  });
  // Escritorio sube junto a Martita; la rayita va después de él (o de Martita, si no hay escritorio).
  const escritorio = botones.filter((b) => b.dataset.escritorio), medio = botones.filter((b) => !b.abajo && !b.dataset.escritorio);
  $("dock").replaceChildren(el("div", { className: "marca", ariaHidden: "true" }), martita, ...escritorio, separador(),
    ...medio, ...(suyas.length ? [separador(), el("div", { className: "paginas-barra", onscroll: () => moverMarca() }, ...suyas)] : []), el("div", { className: "pie" }, separador(), ...botones.filter((b) => b.abajo), retraer));
  $("cajones").replaceChildren(...entradas.filter(({ x, clase }) => clase === "cajon" && !x.propio).map(({ x, accion }) => {
    const b = el("button", { className: "boton-cajon", title: x.nombre, ariaLabel: x.nombre, onclick: accion }, icono(x.icono));
    b.dataset.cajon = x.id;
    b.setAttribute("aria-expanded", "false");
    return b;
  }));
  armarMarco(botones, tuyo, paginas());
  const lista = $("dock").querySelector(".paginas-barra");
  if (lista) lista.scrollTop = corrida;
  if (conFoco) enfocarPagina(conFoco);
  marcar();
  insignias();
}

// ---------- Ordenar las páginas (paso 252) ----------
let ordenables; // el arrastre (mover-paginas.js)
const anuncio = el("p", { className: "para-lector", ariaLive: "polite" });
const enfocarPagina = (id) => $("dock").querySelector(`[data-pagina="${CSS.escape(id)}"]`)?.focus();
// Con el teclado o el menú: la lleva a ese lugar, el teclado se queda en ella y se dice dónde quedó.
function llevarPagina(id, lugar) {
  const n = paginas();
  if (lugar < 0 || lugar >= n.length) return;
  ponerEnLugar(id, lugar);
  enfocarPagina(id);
  anuncio.textContent = `«${datos.nodo.get(id)?.titulo}» en el lugar ${lugar + 1} de ${n.length}`;
}
function menuDePagina(id, e) {
  const n = datos.nodo.get(id), todas = paginas(), i = todas.findIndex((p) => p.id === id);
  if (!n) return;
  const boton = $("dock").querySelector(`[data-pagina="${CSS.escape(id)}"]`);
  const punto = e.preventDefault ? e : { ...e, target: boton, preventDefault() {} };
  menuEn(punto, opcionesDe(n, { vista: [
    i > 0 && { texto: "Subir en la barra", hacer: () => llevarPagina(id, i - 1) },
    i < todas.length - 1 && { texto: "Bajar en la barra", hacer: () => llevarPagina(id, i + 1) },
  ] }));
}
function ordenarPaginas() {
  const dock = $("dock");
  document.body.append(anuncio);
  ordenables = hacerOrdenables(dock, { mover: ponerEnLugar, recibir: ponerEnLugar, menu: menuDePagina,
    alTerminar: () => { if (firma() !== firmaDePaginas) armarDock(); } });
  // Alt + flechas sobre una página: ↑ ↓ en la barra del computador, ← → también en la del teléfono.
  dock.addEventListener("keydown", (e) => {
    const id = e.target.dataset?.pagina;
    if (!id || !e.altKey || e.ctrlKey || e.metaKey) return;
    const echado = getComputedStyle(dock).flexDirection !== "column";
    const paso = { ArrowUp: -1, ArrowDown: 1, ...(echado && { ArrowLeft: -1, ArrowRight: 1 }) }[e.key];
    if (!paso) return;
    e.preventDefault();
    llevarPagina(id, paginas().findIndex((p) => p.id === id) + paso);
  });
}

// La barra se rearma solo si cambiaron las páginas (convertiste una, la renombraste o la archivaste).
let firmaDePaginas = "";
// Paso 272: y cuando aparece o desaparece tu Wiki (su botón depende de eso).
const firma = () => JSON.stringify([!!carpetaWiki(datos.nodos, datos.yo), paginas().map((n) => [n.id, n.titulo, iconoDe(n), n.props?.color])]);

// Paso 120: insignias vivas. Un apartado puede traer pendiente() (apartados.js), que dice cuánto pide tu atención:
// { n, tono, texto } o nada. Su botón muestra el número sobre el ícono (tono: "alerta" rojo, "aviso" amarillo o
// "acento") y el texto en el globo. Los del escritorio (los que tienen "lugar") se suman en el botón Escritorio,
// con el tono más urgente. Se recalcula cada vez que llegan datos y cada 10 minutos (por si cambió el día).
const URGENCIA = ["acento", "aviso", "alerta"];
function juntar(lista) {
  const p = lista.filter(Boolean);
  return p.length ? { n: p.reduce((t, x) => t + x.n, 0), texto: p.map((x) => x.texto).join(" · "),
    tono: URGENCIA[Math.max(...p.map((x) => URGENCIA.indexOf(x.tono)))] } : null;
}
// Lo que pide cada apartado ahora: id -> { n, tono, texto } o null. Lo usan las insignias y Martita (martita.js).
export function pendientesDeApartados() {
  const pedir = (a) => { try { return a.pendiente?.() ?? null; } catch (e) { console.error(e); return null; } }; // una que falle no apaga las demás
  return new Map(APARTADOS.map((a) => [a.id, pedir(a)]));
}
function insignias() {
  const de = pendientesDeApartados();
  de.set(ESCRITORIO.id, juntar(APARTADOS.filter((a) => a.lugar).map((a) => de.get(a.id))));
  for (const b of [$("dock"), $("arriba")].flatMap((x) => [...x.querySelectorAll("[data-apartado], [data-escritorio]")])) ponerInsignia(b, de.get(b.dataset.apartado ?? b.dataset.escritorio));
}
// El número aparece con un saltito y, si cambia, salta de nuevo; el texto va en el globo, antes del atajo.
function ponerInsignia(b, p) {
  let i = b.querySelector(".pendiente"), d = b.querySelector(".detalle");
  if (!p) { i?.remove(); d?.remove(); b.removeAttribute("aria-description"); return; }
  const n = p.n > 9 ? "9+" : String(p.n);
  if (!i) b.append(i = el("span", { className: "pendiente llega", ariaHidden: "true" }));
  else if (i.textContent !== n) { i.classList.remove("llega", "salta"); void i.offsetWidth; i.classList.add("salta"); }
  i.textContent = n;
  i.dataset.tono = p.tono;
  if (!d) { const e = b.querySelector(".etiqueta"); d = el("span", { className: "detalle" }); e.insertBefore(d, e.querySelector("kbd")); }
  d.textContent = p.texto;
  b.setAttribute("aria-description", p.texto);
}
// Un botón de la barra: su ícono (por su nombre en dibujos.js) y el globo con su nombre y, si tiene, su atajo.
function boton(nombre, dibujo, accion, tecla) {
  const b = el("button", { ariaLabel: nombre, onclick: accion },
    el("span", { className: "etiqueta" }, nombre, tecla ? el("kbd", { textContent: tecla }) : ""));
  if (dibujo) b.prepend(icono(dibujo));
  return b;
}
// Paso 98: el primer globo espera un momento (pasar el mouse de camino a otra cosa no lo enciende); mientras sigas
// en la barra, los siguientes salen al tiro y sin deslizarse, como en las barras de los sistemas operativos.
function globos() {
  const dock = $("dock");
  let espera;
  dock.addEventListener("pointerover", (e) => {
    if (e.pointerType === "mouse" && e.target.closest("button")) { clearTimeout(espera); espera = setTimeout(() => dock.classList.add("globos"), 450); }
  });
  dock.addEventListener("pointerleave", () => { clearTimeout(espera); dock.classList.remove("globos"); });
}
// Alt + 1…9 (e.code dice la tecla de verdad: sirve con el teclado numérico y en Mac, donde ⌥ cambia la letra).
function atajos() {
  addEventListener("keydown", (e) => {
    const n = e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
    const b = n && $("dock").querySelector(`[data-atajo="${n}"]`);
    if (b) { e.preventDefault(); b.click(); }
  });
}

// Abre o cierra un cajón (si = true / false; sin decir, lo alterna). Se ve uno a la vez.
export function cajon(id, si) {
  for (const c of CAJONES) {
    const abrir = c.id === id && (si ?? !$(c.id).classList.contains("abierto"));
    $(c.id).classList.toggle("abierto", abrir);
    for (const b of document.querySelectorAll(`[data-cajon="${c.id}"]`)) b.setAttribute("aria-expanded", abrir); // paso 275: la barra de arriba tiene los suyos
    if (abrir) { c.dibujar?.(); c.alAbrir?.(); }
  }
}
function cajones() {
  for (const c of CAJONES) {
    c.iniciar?.();
    for (const b of $(c.id).querySelectorAll("[data-cerrar]")) b.onclick = () => cajon(c.id, false);
  }
  // Escape cierra el cajón abierto (si no hay un diálogo encima, que se cierra primero).
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) cajon(null, false); });
}

// Paso 122: la barra del computador según cómo se porta (Ajustes). Mira dónde está el mouse y le pone a la barra:
//   .cerca  (Respira) el mouse está a menos de CERCA px de ella: crece; lejos se achica (estilos.css)
//   .asoma  (Se esconde sola) llegaste al borde izquierdo: sale; al irte, se vuelve a esconder después de un rato
// Con el teclado (Tab hasta un botón) se ve siempre: eso lo dice estilos.css con :focus-visible.
const CERCA = 110, BORDE = 8, ESPERA_AL_IRSE = 600;
function barraViva() {
  const dock = $("dock"), orilla = el("div", { className: "orilla-barra", ariaHidden: "true" });
  document.body.append(orilla);
  let irse;
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || !document.body.classList.contains("con-escritorio")) return;
    const como = document.documentElement.dataset.comportamiento, r = dock.getBoundingClientRect();
    const encima = !!e.target.closest?.(".dock");
    if (como === "respira") dock.classList.toggle("cerca", encima || (e.clientX - r.right < CERCA && e.clientY > r.top - CERCA && e.clientY < r.bottom + CERCA));
    if (como !== "sola") return;
    orilla.classList.toggle("cerca", e.clientX < 60 && !dock.classList.contains("asoma"));
    if (e.clientX <= BORDE || encima) { clearTimeout(irse); irse = null; dock.classList.add("asoma"); }
    else if (dock.classList.contains("asoma") && !irse) irse = setTimeout(() => { dock.classList.remove("asoma"); irse = null; }, ESPERA_AL_IRSE);
  });
}

// El dock vive escondido para dejarle la pantalla al contenido. Aparece al llevar el mouse
// al borde de abajo (o al tocar la manilla en el teléfono) y se esconde al alejarse.
function dockEscondido() {
  const dock = $("dock");
  let espera;
  const ver = (si) => {
    clearTimeout(espera);
    if (si) dock.classList.add("visible");
    else espera = setTimeout(() => dock.classList.remove("visible"), 600);
  };
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") ver(innerHeight - e.clientY < 90 || !!e.target.closest(".dock"));
  });
  $("asa").onclick = () => ver(!dock.classList.contains("visible"));
  // En el teléfono se va al elegir (paso 98: soltando el foco, que si no lo deja fijo por :focus-within).
  dock.addEventListener("click", () => { if (matchMedia("(hover: none)").matches) { document.activeElement.blur(); ver(false); } });
}

const RIGIDEZ_BARRA = 14; // el resorte de las transiciones de CSS de la barra: más rígido = llega más rápido
export function iniciarCarcasa() {
  // Paso 98: las transiciones de CSS de la barra (retraer, cambiar de estilo) usan un resorte (estilos.css: --resorte).
  if (CSS.supports("transition-timing-function", "linear(0, 1)")) {
    const { curva, tiempo } = curvaDeResorte(RIGIDEZ_BARRA);
    document.documentElement.style.setProperty("--resorte", curva);
    document.documentElement.style.setProperty("--resorte-t", tiempo);
  }
  montarApartados();
  armarDock();
  ordenarPaginas();
  armarPastillas();
  alCambiarDeModo(pastillas); // se ven solo en el teléfono
  new ResizeObserver(pastillas).observe($("pastillas")); // al aparecer la app (entraste) o girar el teléfono, la elegida vuelve al medio
  deslizar();
  document.addEventListener("barra", armarDock); // cambiaste la barra en Ajustes (apariencia.js avisa)
  document.addEventListener("dueno", () => { armarDock(); if (ajeno(actual)) ir(APARTADOS[0].id); }); // paso 143
  document.addEventListener("asistente", armarDock); // paso 145: cambiaste su nombre o su logo
  document.addEventListener("datos", () => { if (firma() !== firmaDePaginas) armarDock(); });
  document.addEventListener("datos", insignias);
  document.addEventListener("insignias", insignias); // paso 137: lo que cambia sin recargar datos (el servidor dejó de responder)
  setInterval(insignias, 10 * 60e3);
  iman($("dock")); // paso 107: el ícono bajo el mouse se estira hacia él y se infla al apretarlo
  moverMarca = marcaQueViaja($("dock"));
  new ResizeObserver(moverMarca).observe($("dock")); // cambió el estilo o el tamaño: la marca se acomoda
  atajos();
  iniciarBuscador();
  globos();
  // Con la barra retraída queda esta pestaña en el borde izquierdo para volver a sacarla.
  document.body.append(el("button", { className: "sacar-barra", textContent: "›", title: "Mostrar la barra", ariaLabel: "Mostrar la barra", onclick: () => cambiar({ retraida: false }) }));
  for (const a of APARTADOS) a.iniciar?.();
  cajones();
  dockEscondido();
  barraViva();
  iniciarEscritorio(ir, apartadoActual);
  addEventListener("hashchange", () => ir(location.hash.slice(1)));
  ir(location.hash.slice(1));
}
