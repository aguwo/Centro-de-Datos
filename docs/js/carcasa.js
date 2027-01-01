// La carcasa del escritorio: el dock con un botón por apartado, el cambio de apartado,
// el dock que se esconde solo. (Paso 53: sin barra arriba; cada apartado dice su nombre en su título.)
// Paso 35c: en el computador el dock es una barra lateral fija (estilos.css), y los apartados del
// escritorio (los que tienen "lugar") van juntos en un solo botón, "Escritorio". No sabe nada de ningún apartado en particular:
// todo lo lee de APARTADOS (apartados.js). El lienzo movible está en escritorio.js.
// Paso 99: el escritorio y los apartados no se confunden. En la barra (y en el dock del teléfono) el escritorio es un
// solo botón, separado de los apartados por una rayita; en el teléfono sus secciones se recorren deslizando de lado o
// con las pastillas de arriba. Cada sección que tiene "abre" lleva «Abrir Finanzas ›» junto a su título.
import { listos } from "./carga.js";
import { $, el, sesion, datos, avisar, NOMBRES } from "./base.js";
import { mostrarPanel } from "./panel.js";
import { icono } from "./dibujos.js";
import { APARTADOS, CAJONES } from "./apartados.js";
import { iniciarEscritorio, enEscritorio, escritorioActivo, alCambiarDeModo, mirar } from "./escritorio.js";
import { montar, pestanasDe } from "./widgets.js";
import { preferencia, cambiar } from "./apariencia.js";
import { curvaDeResorte } from "./dibujos.js";
import { iniciarBuscador } from "./buscador.js";
import { abrirGaleriaDePaginas, conBarra } from "./galeria-paginas.js";
import { carpetaMarcada, llaveDeGaleria, sinMarcar } from "./conexion-pagina.js";
import { conPagina, deApartado, enLaBarra, ordenDeBarra } from "./vista-carpeta.js";
import { abrirLado, ladoAbierto } from "./lados.js";
import { botonDeMartita } from "./martita.js";
import { asistente, logoDe } from "./asistente.js";
import { paginas, abrirPagina, abrirSubpagina, esPagina, sumarALaBarra, ordenDePaginas, guardarOrden, caminoDe } from "./pagina.js";
import { hacerOrdenables, ocupado, dondeEsta } from "./mover-paginas.js";
import { carpetaWiki } from "./wiki-datos.js";
import { opcionesDe } from "./clic-derecho.js";
import { colorDeCarpeta, esCarpeta } from "./piezas.js";
import { iconoDe } from "./formas.js";
import { menuEn } from "./menu.js";
import { FIJAS, subpaginas, opcionesDeSubpaginas } from "./subpaginas.js";
import { deFija, fijaDe, madreDe } from "./subpaginas-datos.js";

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
  let [id, carpeta, pestana] = destino.split(":"); // «salud:dieta», «pagina:<id>:ahorro»: una pestaña es una subpágina, con su dirección
  if (id !== "pagina" && id !== "cosa") pestana = carpeta;
  if (id === "cosa" && carpeta) { porAbrir = carpeta; id = actual.id; carpeta = id === "pagina" ? contextos.get("pagina").carpeta : undefined; }
  const pagina = contextos.get("pagina");
  if (id === "pagina" && carpeta) { pagina.carpeta = carpeta; atrasados.add(id); }
  const suyo = contextos.get(id);
  if (suyo) suyo.pedida = pestana ?? null;
  actual = APARTADOS.find((a) => a.id === id && !ajeno(a) && (a.id !== "pagina" || pagina.carpeta)) ?? APARTADOS[0];
  const juntos = enEscritorio(actual);
  for (const a of APARTADOS) $(a.id).classList.toggle("oculto", a !== actual && !(juntos && enEscritorio(a)));
  $("escritorio").classList.toggle("oculto", !actual.lugar);
  if (actual.lugar) enElEscritorio = actual;
  marcar();
  pastillas();
  document.title = ((actual.id === "pagina" && datos.nodo.get(pagina.carpeta)?.titulo) || actual.nombre) + " · Martita";
  ponerAtrasados();
  entero($(actual.id));
  if (pestana && suyo?.abrirPestana) { suyo.abrirPestana(pestana); if (datos.cargado) suyo.pedida = null; } // ya se abrió: no vuelve a mandar
  ponerDireccion(id, pestana);
  if (juntos) mirar(actual.id);
  actual.alMostrar?.();
  document.dispatchEvent(new Event("apartado")); // selector-paginas.js: el selector viaja a la que se ve
  abrirLoDelEnlace();
}
function ponerDireccion(id, pestana) {
  // La dirección no se toca si trae la respuesta del inicio de sesión (#access_token=...): la lee Supabase.
  const abierta = contextos.get(actual.id)?.pestana?.() ?? (datos.cargado || actual.id !== id ? null : pestana);
  const direccion = [actual.id, actual.id === "pagina" && contextos.get("pagina").carpeta, abierta].filter(Boolean).join(":");
  if (location.hash.slice(1) !== direccion && !location.hash.includes("=")) history.replaceState(history.state, "", "#" + direccion);
}

// En la barra: cuál es el apartado donde estás y qué cajón está abierto.
function marcar() {
  for (const b of $("pastillas").children) b.setAttribute("aria-current", b.dataset.seccion === actual.id ? "page" : "false");
  // Paso 259: en una subpágina, la marcada es la página de la que cuelga.
  const carpeta = actual.id === "pagina" && contextos.get("pagina").carpeta;
  const abierta = carpeta && (caminoDe(carpeta)?.[0] ?? carpeta), fija = fijaDe(madreDe(datos.disposiciones, abierta)); // la de una fija marca la fija
  for (const b of $("dock").querySelectorAll("[data-apartado]")) b.setAttribute("aria-current", b.dataset.apartado === actual.id || (fija && b.dataset.apartado === fija) ? "page" : "false");
  for (const b of $("dock").querySelectorAll("[data-pagina]")) b.setAttribute("aria-current", b.dataset.pagina === abierta ? "page" : "false");
  $("dock").querySelector("[data-escritorio]")?.setAttribute("aria-current", actual.lugar || fija === "escritorio" ? "page" : "false");
  for (const b of document.querySelectorAll("[data-cajon]")) b.setAttribute("aria-expanded", $(b.dataset.cajon).classList.contains("abierto"));
  const elegido = $("dock").querySelector('.paginas-barra [aria-current="page"]');
  if (elegido && elegido.dataset.lugar !== aLaVista) asomar(elegido);
  aLaVista = elegido?.dataset.lugar;
}
// En una barra llena, la página donde estás queda a la vista. (scrollIntoView movería también lo que la rodea.)
let aLaVista = null;
function asomar(b) {
  const l = b.parentElement, r = b.getBoundingClientRect(), c = l.getBoundingClientRect();
  l.scrollTop += Math.min(0, r.top - c.top) + Math.max(0, r.bottom - c.bottom);
  l.scrollLeft += Math.min(0, r.left - c.left - 28) + Math.max(0, r.right - c.right + 28); // 28: el borde que se desvanece
}

// Los apartados con widgets se arman aquí (widgets.js) y se ponen en la página.
const redibujar = new Map(); // id del apartado -> cómo se redibuja
const contextos = new Map(); // id del apartado -> lo que comparten sus ventanas (ctx)
function montarApartados() {
  for (const a of APARTADOS.filter((a) => a.columnas || a.vistas)) {
    const { seccion, dibujar, ctx } = montar(a, a.abre && botonAbrir(a.abre));
    $("panel").before(seccion);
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
let enPastillas = "";
function pastillas(medir) {
  const p = $("pastillas"), ver = !!actual.lugar && !escritorioActivo();
  // El Escritorio y el Mapa ocupan toda la pantalla: sus subpáginas van aquí arriba.
  const subs = actual.lugar ? subpaginas(deFija("escritorio")) : actual.id === "mapa" ? subpaginas(deFija("mapa")) : [];
  const ahora = JSON.stringify([actual.id, ver, subs.map((n) => [n.id, n.titulo])]);
  if (ahora === enPastillas && medir !== true && !p.hidden) return; // solo si cambió: no pierde el foco ni se corre bajo el dedo
  enPastillas = ahora;
  for (const b of p.children) if (b.dataset.seccion) b.hidden = !ver;
  for (const b of p.querySelectorAll("[data-subpagina]")) b.remove();
  p.append(...subs.map((n) => { const b = el("button", { textContent: n.titulo, onclick: () => abrirSubpagina(n.id) }); b.dataset.subpagina = n.id; return b; }));
  p.classList.toggle("solo-subpaginas", !ver && subs.length > 0);
  p.hidden = !ver && !subs.length;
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
function dibujarApartado(a, cambios) {
  if (atrasados.delete(a.id)) cambios = undefined; // se perdió cambios anteriores: entero
  (redibujar.get(a.id) ?? a.dibujar)(cambios);
}
// El gestor de planes ocupa la pantalla entera: lo que tapa queda atrasado y se dibuja al cerrarlo.
export const tapada = () => { const m = $("martita"); return m.classList.contains("gestor") && m.classList.contains("abierto"); };
export function alDestapar(hacer) {
  let antes = tapada();
  new MutationObserver(() => { const ahora = tapada(); if (antes && !ahora) hacer(); antes = ahora; }).observe($("martita"), { attributes: true, attributeFilter: ["class"] });
}
const ponerAtrasados = () => { for (const a of APARTADOS) if (atrasados.has(a.id) && !$(a.id).classList.contains("oculto")) dibujarApartado(a); };
// Ya cargada la web, en los ratos libres se dibuja lo que no se ve de Hoy, Salud y Finanzas: sus bloques quedan
// listos y al entrar no aparecen ventanas vacías.
const DE_ANTEMANO = ["hoy", "semana", "productividad", "salud-hoy", "finanzas-hoy", "salud", "finanzas"];
const enUnRato = (f) => (self.requestIdleCallback ? requestIdleCallback(f, { timeout: 2000 }) : setTimeout(f, 300));
function adelantar(faltan = [...DE_ANTEMANO]) {
  const id = faltan.shift(), a = APARTADOS.find((x) => x.id === id);
  if (a && datos.cargado && !tapada() && atrasados.has(a.id)) dibujarApartado(a);
  if (faltan.length) enUnRato(() => adelantar(faltan));
}
// Al entrar a un apartado con bloques sin dibujar, se muestra entero cuando están (tope 1,2 s).
function entero(seccion) {
  if (!datos.cargado || !seccion.querySelector("[data-cargando]")) return;
  seccion.classList.add("armando");
  listos(seccion, 1200, { deLado: false }).then(() => seccion.classList.remove("armando"));
}
// cambios: qué cambió (evento «datos»); sin decirlo, se dibuja todo.
export function dibujarTodo(cambios) {
  abrirLoDelEnlace();
  if (tapada()) { for (const a of APARTADOS) atrasados.add(a.id); for (const c of CAJONES) c.dibujar(); return; }
  for (const a of APARTADOS) $(a.id).classList.contains("oculto") ? atrasados.add(a.id) : dibujarApartado(a, cambios);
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

// La barra, igual al boceto que aprobó Agustín el 29-dic: tus páginas en una sola lista (que se desliza si no caben), «Agregar
// página» y, al pie, Archivos y Ajustes. Arriba, lo decidido después: el chat siempre a mano y, en la cuenta dueña, el gestor de
// planes. En el teléfono esos dos van con el calendario, en botones redondos (#cajones), para dejarle la barra a las páginas.
// Los apartados que todavía no son páginas van en la misma lista y se ordenan igual; los que escondiste no salen.
let naciendo = null; // la página que se está creando: { nombre, icono, lugar, id }. Late en su lugar hasta que llega
const NACE = "naciendo";
const apartadosDeLaBarra = () => entradasDeLaBarra().filter(({ x, clase }) => !x.lugar && !x.abajo && clase !== "cajon");
function clavesDeLaBarra() {
  const { ocultos } = preferencia();
  const claves = enLaBarra(apartadosDeLaBarra().filter(({ x }) => !ocultos.includes(x.id)).map(({ x }) => deApartado(x.id)),
    paginas().map((n) => n.id).filter((id) => id !== naciendo?.id), ordenDePaginas());
  return naciendo ? conPagina(claves, NACE, naciendo.lugar) : claves;
}
function botonesDeLaBarra() {
  const apartados = new Map(apartadosDeLaBarra().map((e) => [deApartado(e.x.id), e]));
  return clavesDeLaBarra().map((clave) => {
    let b;
    if (clave === NACE) {
      b = boton(naciendo.nombre, naciendo.icono);
      b.classList.add("creando");
      b.ariaBusy = "true";
    } else if (apartados.has(clave)) {
      const { x, clase, accion } = apartados.get(clave);
      b = boton(x.nombre, x.icono, accion);
      b.dataset[clase] = x.id;
    } else {
      const n = datos.nodo.get(clave);
      b = boton(n.titulo, iconoDe(n), () => abrirPagina(n.id));
      b.dataset.pagina = n.id;
      // Paso 252: el color que le elegiste tiñe su ícono (sin elegir, va como los demás).
      if (NOMBRES.includes(n.props?.color)) { b.classList.add("con-color"); b.style.setProperty("--c", colorDeCarpeta(n)); }
    }
    b.dataset.lugar = clave;
    if (clave !== NACE) b.oncontextmenu = (e) => menuDeLaBarra(clave, e);
    return b;
  });
}
function armarDock() {
  if (ocupado()) { firmaDeLaBarra = ""; return; } // se rearma al soltar
  firmaDeLaBarra = firma();
  // Rearmarla no te saca de donde está el teclado ni devuelve la lista al principio.
  const vieja = $("dock").querySelector(".paginas-barra"), conFoco = $("dock").contains(document.activeElement) ? document.activeElement.dataset.lugar : null;
  const corrida = [vieja?.scrollLeft ?? 0, vieja?.scrollTop ?? 0];
  // Paso 123: con el nombre y el logo de tu asistente (asistente.js). Su cajón trae los avisos y el chat.
  const tuyo = asistente();
  const chat = () => {
    const b = botonDeMartita(boton(tuyo.nombre, null, () => cajon("martita")));
    b.prepend(logoDe(tuyo.logo));
    b.setAttribute("aria-expanded", "false");
    return b;
  };
  const planes = () => (sesion.dueno === true ? [Object.assign(boton("Planes", "lista", abrirGestor), { className: "ir-planes" })] : []);
  const lista = el("div", { className: "paginas-barra", role: "group", ariaLabel: "Páginas. Alt y las flechas mueven la elegida", onscroll: desvanecer }, ...botonesDeLaBarra());
  const mas = boton("Agregar página", "mas", () => abrirGaleriaDePaginas());
  mas.classList.add("mas-pagina");
  mas.querySelector(".etiqueta").replaceChildren("Agregar", el("span", { textContent: " página" }));
  const abajo = entradasDeLaBarra().filter(({ x }) => x.abajo).map(({ x, accion }) => { const b = boton(x.nombre, x.icono, accion); b.dataset.apartado = x.id; return b; });
  $("dock").replaceChildren(el("div", { className: "arriba" }, chat(), ...planes()), lista, mas, el("div", { className: "pie" }, ...abajo));
  // Los atajos cuentan lo que se ve, de arriba abajo.
  [...lista.children, ...abajo].filter((b) => !b.ariaBusy).slice(0, 9).forEach((b, i) => {
    b.dataset.atajo = i + 1;
    b.title += ` (${atajo(i + 1)})`;
    b.setAttribute("aria-keyshortcuts", "Alt+" + (i + 1));
  });
  const redondo = (b) => { b.classList.add("boton-cajon", "solo-telefono"); return b; };
  $("cajones").replaceChildren(...[...planes(), chat()].map(redondo), ...CAJONES.filter((c) => !c.propio).map((x) => {
    const b = el("button", { className: "boton-cajon", title: x.nombre, ariaLabel: x.nombre, onclick: () => cajon(x.id) }, icono(x.icono));
    b.dataset.cajon = x.id;
    b.setAttribute("aria-expanded", "false");
    return b;
  }));
  [lista.scrollLeft, lista.scrollTop] = corrida;
  if (conFoco) enfocar(conFoco);
  marcar();
  desvanecer();
  insignias();
}
// En el teléfono, si hay más páginas a la derecha, el borde se desvanece.
function desvanecer() {
  const l = $("dock").querySelector(".paginas-barra");
  l?.classList.toggle("sigue", l.scrollWidth > l.clientWidth + l.scrollLeft + 4);
}
// El gestor de planes ocupa la pantalla: es el cajón de Martita con el plan abierto (gestor.js).
function abrirGestor() {
  cajon("martita", true);
  // Recién entrando, su pestaña aparece cuando llegan los planes: se abre ahí, si no cerraste el chat ni pasó mucho.
  const hasta = Date.now() + 15e3;
  const abrir = () => {
    if ($("martita").classList.contains("abierto") && Date.now() < hasta) abrirLado("chat-plan"); else return parar();
    if (ladoAbierto() === "chat-plan") parar();
  };
  const parar = () => document.removeEventListener("plan-pintado", abrir);
  document.addEventListener("plan-pintado", abrir);
  abrir();
}

// ---------- Ordenar la barra ----------
const anuncio = el("p", { className: "para-lector", ariaLive: "polite" });
const enfocar = (clave) => $("dock").querySelector(`[data-lugar="${CSS.escape(clave)}"]`)?.focus();
const nombreEnLaBarra = (clave) => $("dock").querySelector(`[data-lugar="${CSS.escape(clave)}"]`)?.ariaLabel ?? datos.nodo.get(clave)?.titulo;
// Se guarda recién cuando alguien ordena o agrega. Lo escondido y lo quitado conservan su lugar.
function guardarClaves(claves) {
  if (naciendo && claves.includes(NACE)) naciendo.lugar = claves.indexOf(NACE);
  const orden = ordenDePaginas(), visibles = claves.filter((c) => c !== NACE);
  const todas = enLaBarra(apartadosDeLaBarra().map(({ x }) => deApartado(x.id)), paginas().map((n) => n.id), orden);
  const nuevo = ordenDeBarra(orden, todas, visibles);
  if (nuevo.join() !== orden.join()) guardarOrden(nuevo);
}
// La pone en ese lugar (contando sin ella). Una carpeta de Archivos que no era página se convierte.
function ponerEnLugar(clave, lugar) {
  const antes = clavesDeLaBarra(), n = datos.nodo.get(clave), quedan = conPagina(antes, clave, lugar);
  if (!antes.includes(clave)) {
    if (!n || !esCarpeta(n)) return;
    sumarALaBarra(n);
  }
  if (quedan.join() !== antes.join()) guardarClaves(quedan);
}
// Con el teclado o el menú: la lleva a ese lugar, el teclado se queda en ella y se dice dónde quedó.
function llevar(clave, lugar) {
  const n = clavesDeLaBarra().length;
  if (lugar < 0 || lugar >= n) return;
  ponerEnLugar(clave, lugar);
  enfocar(clave);
  anuncio.textContent = `«${nombreEnLaBarra(clave)}» en el lugar ${lugar + 1} de ${n}`;
}
function menuDeLaBarra(clave, e) {
  const claves = clavesDeLaBarra(), i = claves.indexOf(clave), n = datos.nodo.get(clave), b = $("dock").querySelector(`[data-lugar="${CSS.escape(clave)}"]`);
  if (i < 0) return;
  const mover = [i > 0 && { texto: "Subir en la barra", hacer: () => llevar(clave, i - 1) }, i < claves.length - 1 && { texto: "Bajar en la barra", hacer: () => llevar(clave, i + 1) }];
  const punto = e.preventDefault ? e : { ...e, target: b, preventDefault() {} };
  if (n) return menuEn(punto, opcionesDe(n, { vista: [...mover, { texto: "Agregar página", hacer: () => abrirGaleriaDePaginas() }] }));
  menuEn(punto, [...mover, "-", ...opcionesDeSubpaginas(deFija(b.dataset.apartado ?? b.dataset.escritorio)), "-", { texto: "Esconder de la barra", hacer: () => esconder(b.dataset.apartado ?? b.dataset.escritorio, b.ariaLabel) }].filter(Boolean));
}
// Un apartado de siempre no se borra: se esconde, y vuelve desde aquí o desde Ajustes.
function esconder(id, nombre) {
  const sin = (xs) => xs.filter((x) => x !== id);
  cambiar({ ocultos: [...sin(preferencia().ocultos), id] });
  avisar(`Escondiste «${nombre}». Vuelve cuando quieras desde Ajustes.`, { texto: "Deshacer", hacer: () => cambiar({ ocultos: sin(preferencia().ocultos) }) });
}
function ordenarLaBarra() {
  const dock = $("dock");
  document.body.append(anuncio);
  hacerOrdenables(dock, { mover: ponerEnLugar, recibir: ponerEnLugar, menu: menuDeLaBarra, alTerminar: (ya) => { if (ya || firma() !== firmaDeLaBarra) armarDock(); } });
  conBarra({
    // La carpeta de esta página, si ya está en la barra.
    yaEsta: (p) => { const id = carpetaMarcada(datos.disposiciones.get(llaveDeGaleria(p.id))) ?? sinMarcar(p, datos); return id && esPagina(id) && datos.nodo.has(id) ? id : null; },
    mudar: ponerEnLugar,
    nacer: (x) => { naciendo = x; armarDock(); return NACE; },
    esEsta: (id) => { if (naciendo) naciendo.id = id; },
    llego: (id) => { const claves = clavesDeLaBarra().map((c) => (c === NACE ? id : c)); naciendo = null; guardarClaves(claves); armarDock(); },
    noNacio: () => { const desde = dondeEsta(NACE); naciendo = null; armarDock(); return desde; },
  });
  // Alt + flechas sobre una página: ↑ ↓ en la barra del computador, ← → también en la del teléfono.
  dock.addEventListener("keydown", (e) => {
    const clave = e.target.dataset?.lugar;
    if (!clave || !e.altKey || e.ctrlKey || e.metaKey) return;
    const echado = getComputedStyle(dock).flexDirection !== "column";
    const paso = { ArrowUp: -1, ArrowDown: 1, ...(echado && { ArrowLeft: -1, ArrowRight: 1 }) }[e.key];
    if (!paso) return;
    e.preventDefault();
    llevar(clave, clavesDeLaBarra().indexOf(clave) + paso);
  });
}
// La barra se rearma sola si cambió algo de lo que muestra (una página nueva, renombrada o archivada, tu Wiki, el orden).
let firmaDeLaBarra = "";
const firma = () => JSON.stringify([clavesDeLaBarra(), naciendo, paginas().map((n) => [n.titulo, iconoDe(n), n.props?.color])]);

// Paso 120: insignias vivas. Un apartado puede traer pendiente() (apartados.js), que dice cuánto pide tu atención:
// { n, tono, texto } o nada. Su botón muestra el número sobre el ícono (tono: "alerta" rojo, "aviso" amarillo o
// "acento") y el texto en su title. Los del escritorio (los que tienen "lugar") se suman en el botón Escritorio,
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
  for (const b of $("dock").querySelectorAll("[data-apartado], [data-escritorio]")) ponerInsignia(b, de.get(b.dataset.apartado ?? b.dataset.escritorio));
}
// El número aparece con un saltito y, si cambia, salta de nuevo; el texto va en el globo (title).
function ponerInsignia(b, p) {
  let i = b.querySelector(".pendiente");
  const nombre = b.title.split(" · ")[0];
  b.title = p ? `${nombre} · ${p.texto}` : nombre;
  if (!p) { i?.remove(); b.removeAttribute("aria-description"); return; }
  const n = p.n > 9 ? "9+" : String(p.n);
  if (!i) b.append(i = el("span", { className: "pendiente llega", ariaHidden: "true" }));
  else if (i.textContent !== n) { i.classList.remove("llega", "salta"); void i.offsetWidth; i.classList.add("salta"); }
  i.textContent = n;
  i.dataset.tono = p.tono;
  b.setAttribute("aria-description", p.texto);
}
// Un botón de la barra: su ícono (por su nombre en dibujos.js) y su nombre.
function boton(nombre, dibujo, accion) {
  const b = el("button", { type: "button", ariaLabel: nombre, title: nombre, onclick: accion ?? null }, el("span", { className: "etiqueta" }, nombre));
  if (dibujo) b.prepend(icono(dibujo));
  return b;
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
    for (const b of document.querySelectorAll(`[data-cajon="${c.id}"]`)) b.setAttribute("aria-expanded", abrir);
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

const RIGIDEZ = 24; // el resorte de las transiciones de CSS (estilos.css, --resorte): más rígido = llega más rápido; con 24, en .38 s
export function iniciarCarcasa() {
  // Paso 98: las transiciones de CSS grandes usan un resorte (estilos.css: --resorte).
  if (CSS.supports("transition-timing-function", "linear(0, 1)")) {
    const { curva, tiempo } = curvaDeResorte(RIGIDEZ);
    document.documentElement.style.setProperty("--resorte", curva);
    document.documentElement.style.setProperty("--resorte-t", tiempo);
  }
  for (const a of APARTADOS) if (!a.lugar && !a.abajo && a.id !== "pagina") FIJAS.set(a.id, { nombre: a.nombre, icono: a.icono, sinTipo: !(a.columnas || a.vistas),
    pestanas: () => pestanasDe(a), ir: (p) => { location.hash = p ? `${a.id}:${p}` : a.id; } });
  FIJAS.set(ESCRITORIO.id, { nombre: ESCRITORIO.nombre, icono: ESCRITORIO.icono, sinTipo: true, pestanas: () => [], ir: () => { location.hash = enElEscritorio.id; } });
  montarApartados();
  armarDock();
  ordenarLaBarra();
  armarPastillas();
  alCambiarDeModo(pastillas); // se ven solo en el teléfono
  new ResizeObserver(() => pastillas(true)).observe($("pastillas")); // al aparecer la app (entraste) o girar el teléfono, la elegida vuelve al medio
  deslizar();
  document.addEventListener("barra", armarDock); // cambiaste la barra en Ajustes (apariencia.js avisa)
  document.addEventListener("dueno", () => { armarDock(); if (ajeno(actual)) ir(APARTADOS[0].id); }); // paso 143
  document.addEventListener("asistente", armarDock); // paso 145: cambiaste su nombre o su logo
  document.addEventListener("datos", () => { if (firma() !== firmaDeLaBarra) armarDock(); });
  document.addEventListener("datos", insignias);
  document.addEventListener("datos", () => { marcar(); pastillas(); if (datos.cargado) ponerDireccion(actual.id); }); // una subpágina recién creada o que se fue
  document.addEventListener("insignias", insignias); // paso 137: lo que cambia sin recargar datos (el servidor dejó de responder)
  setInterval(insignias, 10 * 60e3);
  addEventListener("resize", desvanecer);
  atajos();
  iniciarBuscador();
  for (const a of APARTADOS) a.iniciar?.();
  cajones();
  alDestapar(ponerAtrasados);
  document.addEventListener("intentado", () => setTimeout(enUnRato, 1500, () => adelantar()), { once: true });
  iniciarEscritorio(ir, apartadoActual);
  addEventListener("hashchange", () => ir(location.hash.slice(1)));
  ir(location.hash.slice(1));
}
