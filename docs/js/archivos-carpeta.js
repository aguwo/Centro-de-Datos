// Paso 345: los archivos de cada carpeta (en el disco del servidor, no son nodos). Un bloque «Archivos» que se pone en la
// carpeta abierta de Archivos y en las páginas: subir (botón, arrastrar, pegar), ver, renombrar y borrar.
// El bloque dura entre redibujos, y lo que se está subiendo vive aquí: cambiar de carpeta no lo corta.
import { db, el, datos, avisar, avisarError, escribir, flotante } from "./base.js";
import { ARCHIVOS_URL, ARCHIVOS_ABIERTOS_URL } from "../config.js";
import { elegirArchivos, recibeArchivos } from "./adjuntos.js";
import { mostrarPanel } from "./panel.js";
import { verPapelera, elegirCarpeta } from "./archivos-ordenar.js";
import { tiposDe, filtrarArchivos, moverArchivo, espacioDicho } from "./archivos-carpeta-datos.js";
import { TROZO, claseDe, tamanoDicho, partesDelNombre, avisoSinServidor, SIN_RESPALDO, extensionDe, tipoDe, fechaCorta, detalleHallado } from "./archivos-carpeta-datos.js";

const PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/";
const carpetas = new Map(); // id de la carpeta -> { archivos, error, sinServidor, oculta, leida, leyendo }
const subidas = [];         // { n, nodo, archivo, id, recibido, error, cortar }
let cuantasSubidas = 0;
const bloques = new Set();
let espacio = null; // lo usado en la cuenta (GET /v1/espacio)
const pintarTodos = () => { for (const b of bloques) b.pintar(); };

// Por dónde entra esta cuenta. La del dueño del servidor (tiene fila en adjuntos_estado, SQL 0055), por Tailscale: basta que
// la fila exista, porque con el servidor apagado hay que avisarlo, no esconder el bloque. Las demás, por la entrada abierta.
let deQuien = null, tiene = null, base = ARCHIVOS_URL, preguntando = null, noAntesDe = 0;
let sinRespaldo = false; // esta cuenta sube, pero sus archivos no se copian a ninguna parte
const abierta = () => base !== ARCHIVOS_URL;
async function hayServidor() {
  const yo = (await db.auth.getSession()).data.session?.user.id;
  if (!yo) return false;
  if (yo !== deQuien) { deQuien = yo; tiene = null; preguntando = null; noAntesDe = 0; sinRespaldo = false; base = ARCHIVOS_URL; carpetas.clear(); espacio = null; }
  if (tiene !== null) return tiene;
  if (Date.now() < noAntesDe) return false;
  const esta = preguntando ??= averiguar(yo).finally(() => { if (preguntando === esta) preguntando = null; });
  return esta;
}
async function averiguar(yo) {
  const { data, error } = await db.from("adjuntos_estado").select("visto").maybeSingle();
  if (error || yo !== deQuien) return false; // se pregunta de nuevo la próxima vez
  if (data) return (tiene = true);
  if (!ARCHIVOS_ABIERTOS_URL) return (tiene = false);
  base = ARCHIVOS_ABIERTOS_URL;
  try {
    const r = await pedir("/v1/espacio", { espera: 8_000 });
    if (yo !== deQuien) return false;
    sinRespaldo = r.respaldo !== true;
    return (tiene = true);
  } catch (e) {
    if (yo !== deQuien) return false;
    if (e.codigo === "cuenta") return (tiene = false);
    // No contesta: solo se le avisa a quien ya tiene archivos ahí (sus fichas están en Supabase). A los demás, nada.
    noAntesDe = Date.now() + 60_000;
    const { data: fichas } = await db.from("archivos_fichas").select("id").limit(1);
    if (yo !== deQuien || !fichas?.length) return false;
    sinRespaldo = true;
    return (tiene = true);
  }
}

// ---------- Hablar con el servidor ----------
class SinServidor extends Error { constructor(texto, tardo) { super(texto); this.tardo = tardo; } }
const sesion = async () => (await db.auth.getSession()).data.session?.access_token;
async function pedir(ruta, { metodo = "GET", cuerpo, espera = 20_000 } = {}) {
  let r;
  try {
    r = await fetch(base + ruta, { method: metodo, signal: AbortSignal.timeout(espera),
      headers: { Authorization: `Bearer ${await sesion()}`, ...(cuerpo && { "Content-Type": "application/json" }) }, body: cuerpo && JSON.stringify(cuerpo) });
  } catch (e) { throw new SinServidor("No llego al servidor", e.name === "TimeoutError"); }
  const j = r.status === 204 ? {} : await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error ?? "El servidor no pudo hacerlo"), { estado: r.status, ...j });
  return j;
}
// Solo hacia Tailscale: la entrada abierta es una dirección de internet como cualquiera.
const permisoDeRed = () => (abierta() ? null : navigator.permissions?.query({ name: "local-network-access" }).then((p) => p.state, () => null)) ?? Promise.resolve(null);
const sinLlegar = async (intentado) => avisoSinServidor(await permisoDeRed(), intentado, abierta());

async function leer(nodo, { pedido = false } = {}) {
  const c = carpetas.get(nodo) ?? carpetas.set(nodo, {}).get(nodo);
  if (c.leyendo) return;
  const turno = (c.turno = (c.turno ?? 0) + 1);
  c.leyendo = true;
  c.leida = Date.now();
  pintarTodos();
  try {
    const permiso = await permisoDeRed();
    // Sin el permiso dado, se pregunta recién cuando la persona toca «Conectar».
    if (!pedido && (permiso === "prompt" || permiso === "denied")) c.sinServidor = avisoSinServidor(permiso);
    else {
      // Con la pregunta del navegador abierta no hay que cortar: se le da tiempo a contestar.
      const r = await pedir(`/v1/nodos/${nodo}/archivos`, { espera: permiso === "prompt" ? 120_000 : 12_000 });
      if (turno !== c.turno) return;
      Object.assign(c, { archivos: r.archivos, error: null, sinServidor: null, oculta: false });
      // Sin esperarlo ni fallar por él: la lista no depende de cuánto hay usado.
      const yo = deQuien;
      pedir("/v1/espacio").then((e) => { if (yo === deQuien) { espacio = e; pintarTodos(); } }, () => {});
    }
  } catch (e) {
    if (turno !== c.turno) return;
    if (e instanceof SinServidor) c.sinServidor = await sinLlegar(true);
    // Una cuenta sin archivos todavía, o una carpeta que no es tuya (compartida): aquí no va el bloque.
    else if (e.codigo === "cuenta" || e.codigo === "no_existe") c.oculta = true;
    else c.error = e.message;
  }
  c.leyendo = false;
  pintarTodos();
}

// ---------- Subir: en trozos, y si se corta sigue donde quedó ----------
function mandarTrozo(s, desde, token, alAvanzar) {
  return new Promise((ok, mal) => {
    const x = new XMLHttpRequest(), parte = s.archivo.slice(desde, desde + TROZO);
    let reloj;
    const vivo = () => { clearTimeout(reloj); reloj = setTimeout(() => x.abort(), 45_000); }; // 45 s sin avanzar: cortado
    const fin = (f, v) => { clearTimeout(reloj); s.cortar = null; f(v); };
    x.open("PATCH", `${base}/v1/subidas/${s.id}`);
    x.setRequestHeader("Authorization", `Bearer ${token}`);
    x.setRequestHeader("Subida-Desde", String(desde));
    x.upload.onprogress = (e) => { vivo(); alAvanzar(desde + e.loaded); };
    x.onload = () => {
      let j = {};
      try { j = JSON.parse(x.responseText); } catch { /* sin cuerpo */ }
      if (x.status === 200 || x.status === 409) fin(ok, j);
      else fin(mal, Object.assign(new Error(j.error ?? "El servidor no pudo recibirlo"), { estado: x.status, codigo: j.codigo }));
    };
    x.onerror = x.onabort = () => fin(mal, new SinServidor("Se cortó la subida"));
    s.cortar = () => x.abort();
    vivo();
    x.send(parte);
  });
}
async function subirUno(s) {
  s.error = null;
  let cortes = 0;
  while (!s.cancelada) {
    try {
      let r;
      if (!s.id) r = await pedir(`/v1/nodos/${s.nodo}/subidas`, { metodo: "POST", cuerpo: { nombre: s.archivo.name || "imagen pegada.png", tamano: s.archivo.size } });
      else r = await pedir(`/v1/subidas/${s.id}`);
      s.id = r.id;
      // Cancelada mientras el servidor la creaba: recién ahora hay id para borrarla (si no, ocupa cupo 7 días).
      if (s.cancelada) await pedir(`/v1/subidas/${s.id}`, { metodo: "DELETE" }).catch(() => {});
      while (!r.terminada && !s.cancelada) {
        s.recibido = r.recibido;
        pintarTodos();
        const antes = r.recibido;
        r = await mandarTrozo(s, antes, await sesion(), (n) => { s.recibido = n; avanzar(s); });
        if (r.recibido === undefined) r = await pedir(`/v1/subidas/${s.id}`);
        if (r.recibido > antes) cortes = 0;
        else if (++cortes > 3) throw new Error("La subida no avanza");
      }
      break;
    } catch (e) {
      if (s.cancelada) break;
      // Ocupado un momento: no es culpa del archivo.
      if ((e instanceof SinServidor || ["ocupado", "muchos"].includes(e.codigo)) && ++cortes <= 3) { await new Promise((ok) => setTimeout(ok, e.codigo === "muchos" ? 61_000 : 1500 * cortes)); continue; }
      s.error = e instanceof SinServidor ? "Se cortó: no llego al servidor" : e.message;
      avisarError(`No se subió «${s.archivo.name}»: ${s.error}.`); // puede que ya estés en otra carpeta
      return pintarTodos();
    }
  }
  quitarSubida(s);
  if (!s.cancelada) await releer(s.nodo);
}
// Solo la barra y su texto: redibujar el bloque entero a cada paso haría saltar los botones.
const avance = (s) => `${tamanoDicho(s.recibido)} de ${tamanoDicho(s.archivo.size)}`;
function avanzar(s) {
  for (const li of document.querySelectorAll(`[data-subida="${s.n}"]`)) {
    li.querySelector("progress").value = s.recibido;
    li.querySelector("small").textContent = avance(s);
  }
}
const quitarSubida = (s) => { const i = subidas.indexOf(s); if (i >= 0) subidas.splice(i, 1); pintarTodos(); };
async function cancelar(s) {
  s.cancelada = true;
  s.cortar?.();
  quitarSubida(s);
  if (s.id) await pedir(`/v1/subidas/${s.id}`, { metodo: "DELETE" }).catch(() => {});
}
let fila = Promise.resolve(); // de a una: en el celular varias a la vez se estorban
// La primera vez en este equipo, a quien no tiene respaldo se le dice antes de que suba nada.
const llaveSinRespaldo = () => "archivos-sin-respaldo:" + deQuien;
function subir(nodo, archivos) {
  if (!sinRespaldo || recordado(llaveSinRespaldo())) return encolar(nodo, archivos);
  const d = flotante("Tus archivos no tienen respaldo", el("p", { textContent: SIN_RESPALDO }),
    el("div", { className: "acciones" }, el("button", { type: "button", textContent: "Cancelar", onclick: () => d.close() }),
      el("button", { type: "button", className: "principal", textContent: "Entiendo, subir", onclick: () => { recordar(llaveSinRespaldo()); d.close(); encolar(nodo, archivos); } })));
}
const recordado = (k) => { try { return !!localStorage.getItem(k); } catch { return false; } };
const recordar = (k) => { try { localStorage.setItem(k, "1"); } catch { /* se pregunta de nuevo */ } };
function encolar(nodo, archivos) {
  for (const archivo of archivos) {
    const s = { n: ++cuantasSubidas, nodo, archivo, recibido: 0 };
    subidas.push(s);
    fila = fila.then(() => (s.cancelada ? null : subirUno(s)));
  }
  pintarTodos();
}
let moviendo = 0; // cerrar a medias dejaría el archivo en la papelera
addEventListener("beforeunload", (e) => { if (subidas.length || moviendo) e.preventDefault(); });
const releer = (nodo) => { const c = carpetas.get(nodo); if (c) c.leyendo = false; return leer(nodo, { pedido: true }); };

// ---------- Ver, bajar, renombrar y borrar ----------
const enlaceDe = (a, copia) => pedir(`/v1/nodos/${a.nodo}/archivos/${a.id}/enlace${copia ? "?copia=1" : ""}`, { metodo: "POST", espera: !copia ? 20_000 : abierta() ? 110_000 : 120_000 });
async function descargar(a) {
  try {
    const { ruta } = await enlaceDe(a);
    el("a", { href: base + ruta, target: "_blank", rel: "noopener noreferrer" }).click(); // el servidor lo manda para bajar
  } catch (e) { avisarError(`No se pudo descargar: ${e.message}.`); }
}

async function dibujarPdf(url, caja, abierto) {
  const pdfjs = await import(PDFJS + "pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.mjs";
  const tarea = pdfjs.getDocument({ url, isEvalSupported: false });
  abierto.cerrar = () => { abierto.mira?.disconnect(); tarea.destroy(); };
  const doc = await tarea.promise, primera = (await doc.getPage(1)).getViewport({ scale: 1 });
  const hojas = Array.from({ length: doc.numPages }, (_, i) => {
    const h = el("div", { className: "hoja-pdf", role: "img", ariaLabel: `Página ${i + 1} de ${doc.numPages}` });
    h.style.aspectRatio = `${primera.width} / ${primera.height}`;
    h.dataset.pagina = i + 1;
    return h;
  });
  caja.replaceChildren(...hojas);
  // Cada página se dibuja al acercarse: un libro entero de una vez no cabe en la memoria del celular.
  abierto.mira = new IntersectionObserver((vistas) => vistas.forEach(async ({ isIntersecting, target: h }) => {
    if (!isIntersecting) return h.replaceChildren();
    if (h.firstChild) return;
    const lienzo = el("canvas");
    h.append(lienzo);
    const p = await doc.getPage(Number(h.dataset.pagina)), base = p.getViewport({ scale: 1 });
    const v = p.getViewport({ scale: Math.min(3, (h.clientWidth / base.width) * devicePixelRatio) });
    Object.assign(lienzo, { width: v.width, height: v.height });
    h.style.aspectRatio = `${base.width} / ${base.height}`;
    await p.render({ canvasContext: lienzo.getContext("2d"), viewport: v }).promise.catch(() => {});
  }), { root: caja, rootMargin: "600px 0px" });
  hojas.forEach((h) => abierto.mira.observe(h));
}

// ---------- El buscador (paso 354) ----------
// Los archivos que calzan por nombre o por lo que dicen adentro. Nunca pide el permiso de red local ni avisa si no se
// llega: eso lo hace la carpeta. Sin respuesta, se deja en paz un minuto para no esperar en cada letra.
let sinSenal = 0;
export async function buscarArchivos(texto) {
  if (Date.now() < sinSenal || !(await hayServidor()) || ["prompt", "denied"].includes(await permisoDeRed())) return [];
  try { return (await pedir(`/v1/buscar?q=${encodeURIComponent(texto)}`, { espera: 5_000 })).archivos ?? []; }
  catch { sinSenal = Date.now() + 60_000; return []; }
}
// Paso 364: lo mismo, ya listo para una fila: con su dibujo, su carpeta y la página (Ctrl K y el @ del chat).
export const archivosHallados = async (texto) => (await buscarArchivos(texto)).map((a) =>
  ({ archivo: a, dibujo: cuadro(a), titulo: a.nombre, detalle: detalleHallado(a, datos.nodo.get(a.nodo)?.titulo) }));
// Lo que se puede ver se abre (en su página); lo demás, su carpeta.
export const abrirHallado = (a) => (claseDe(a) === "otro" ? mostrarPanel(a.nodo) : ver(a, a.partes?.[0]?.pagina));

async function ver(a, pagina = 1) {
  const clase = claseDe(a), abierto = {};
  if (clase === "otro") return descargar(a);
  const caja = el("div", { className: "visor-cuerpo" }, el("p", { className: "visor-aviso", textContent: clase === "word" ? "Haciendo la copia en PDF…" : "Abriendo…" }));
  const d = flotante(a.nombre, caja, el("div", { className: "acciones" }, el("button", { type: "button", textContent: "Descargar", onclick: () => descargar(a) })));
  d.classList.add("visor");
  d.addEventListener("close", () => { abierto.cerrar?.(); caja.replaceChildren(); });
  const fallo = (texto) => caja.replaceChildren(el("p", { className: "visor-aviso", role: "alert", textContent: texto }),
    el("button", { type: "button", className: "principal", textContent: "Descargar", onclick: () => descargar(a) }));
  const direccion = async () => {
    const r = await enlaceDe(a, clase === "word");
    if (clase === "word" && !r.copia) throw new Error("El servidor todavía no convierte documentos de Word; puedes descargarlo");
    return base + r.ruta + "?ver=1";
  };
  try {
    const url = await direccion();
    if (!d.isConnected) return;
    if (clase === "pdf" || clase === "word") {
      await dibujarPdf(url, caja, abierto);
      if (pagina > 1) caja.children[pagina - 1]?.scrollIntoView();
      return;
    }
    const x = el(clase === "imagen" ? "img" : clase, { src: url, ...(clase === "imagen" ? { alt: a.nombre } : { controls: true, autoplay: true }) });
    let reintentado = 0;
    x.onerror = async () => {
      // El enlace dura una hora: si venció a mitad del video, otro y sigue donde iba.
      if (Date.now() - reintentado > 60_000) {
        reintentado = Date.now();
        const donde = x.currentTime;
        try { x.src = await direccion(); if (donde) x.currentTime = donde; return; } catch { /* abajo */ }
      }
      fallo(`Este navegador no puede mostrar este ${extensionDe(a.nombre).toUpperCase()}. Puedes descargarlo.`);
    };
    caja.replaceChildren(x);
  } catch (e) {
    if (e.tardo && clase === "word") return fallo("La copia en PDF está tardando. Prueba de nuevo en un momento.");
    fallo(e instanceof SinServidor ? (await sinLlegar(true)).texto : e.message);
  }
}

function renombrar(a, listo) {
  const [base, ext] = partesDelNombre(a.nombre);
  const campo = el("input", { value: base, ariaLabel: "Nombre nuevo", required: true });
  const d = flotante("Renombrar", el("form", { onsubmit: async (e) => {
    e.preventDefault();
    const nombre = campo.value.trim() + ext;
    if (!campo.value.trim() || nombre === a.nombre) return d.close();
    try { const n = await pedir(`/v1/nodos/${a.nodo}/archivos/${a.id}`, { metodo: "PATCH", cuerpo: { nombre } }); d.close(); await releer(a.nodo); listo(n); }
    catch (x) { avisarError(`No se pudo renombrar: ${x.message}.`); }
  } }, el("label", { className: "nombre-archivo" }, campo, el("span", { textContent: ext })),
  el("div", { className: "acciones" }, el("button", { type: "button", textContent: "Cancelar", onclick: () => d.close() }), el("button", { className: "principal", textContent: "Guardar" }))));
  campo.focus();
  campo.select();
}
function borrar(a, listo) {
  const si = el("button", { type: "button", className: "peligro", textContent: "Borrar", onclick: async () => {
    si.disabled = true;
    try {
      await pedir(`/v1/nodos/${a.nodo}/archivos/${a.id}`, { metodo: "DELETE" });
      d.close();
      listo();
      await releer(a.nodo);
      avisar(`«${a.nombre}» está en la papelera`, { texto: "Deshacer", hacer: async () => {
        try { await pedir(`/v1/papelera/${a.id}/recuperar`, { metodo: "POST", cuerpo: {} }); await releer(a.nodo); }
        catch (e) { avisarError(`No se pudo recuperar: ${e.message}.`); }
      } });
    } catch (e) { si.disabled = false; avisarError(`No se pudo borrar: ${e.message}.`); }
  } });
  const d = flotante("¿Borrar este archivo?", el("p", { textContent: `«${a.nombre}» se va a la papelera y se borra para siempre a los 30 días.` }),
    el("div", { className: "acciones" }, el("button", { type: "button", textContent: "Cancelar", onclick: () => d.close() }), si));
}

// ---------- Ordenar (paso 365) ----------
// Lo que cambió en una carpeta que no está a la vista se vuelve a leer al entrar.
const alCambiar = (...nodos) => { for (const n of new Set(nodos)) if (carpetas.has(n)) releer(n); };
async function mover(a, destino, { vuelta = false } = {}) {
  const de = a.nodo;
  moviendo++;
  try {
    const n = await moverArchivo(pedir, a, destino);
    avisar(`«${a.nombre}» ${vuelta ? "volvió a" : "movido a"} «${datos.nodo.get(destino)?.titulo}»`, vuelta ? undefined : { texto: "Deshacer", hacer: () => mover({ ...a, ...n, nodo: destino }, de, { vuelta: true }) });
  } catch (e) { avisarError(`No se pudo mover: ${e.message}.`); }
  finally { moviendo--; }
  alCambiar(de, destino);
}

// ---------- El bloque ----------
const llaveDeVista = (nodo) => "archivos-vista:" + nodo;
export const cuadro = (a) => el("span", { className: "arch-tipo " + tipoDe(a).color, textContent: extensionDe(a.nombre).slice(0, 4).toUpperCase() || "—", ariaHidden: "true" });
const rotulo = (texto) => el("span", { className: "arch-sec", textContent: texto });

// zona: donde también se puede soltar (la carpeta entera). mostrar(nodo) lo llena; mostrar(null) lo esconde.
export function bloqueArchivos(zona) {
  const lista = el("div", { className: "archivos-lista" }), colas = el("ul", { className: "archivos-subidas", ariaLive: "polite" });
  const aviso = el("div", { className: "archivos-aviso", role: "status" });
  const respaldo = el("p", { className: "arch-sin-respaldo", hidden: true, textContent: "Sin respaldo: guarda también tu copia." });
  const titulo = rotulo("Archivos");
  const vistas = [["iconos", "Cuadrícula"], ["lista", "Lista"]].map(([v, texto]) => el("button", { type: "button", textContent: texto, onclick: () => cambiarVista(v) }));
  const cambiar = el("div", { className: "arch-cambiar", role: "group", ariaLabel: "Cómo ver los archivos" }, ...vistas);
  const boton = el("button", { type: "button", className: "arch-verde", textContent: "+ Subir archivo", onclick: () => elegirArchivos((a) => agregar(a)) });
  const ficha = el("aside", { className: "ficha-archivo", hidden: true, ariaLabel: "Propiedades del archivo" });
  let tipo = "";
  const buscar = el("input", { type: "search", placeholder: "Buscar en esta carpeta…", ariaLabel: "Buscar en esta carpeta por nombre", oninput: () => pintar() });
  const tipos = el("div", { className: "arch-tipos", role: "group", ariaLabel: "Filtrar por tipo" });
  const filtros = el("div", { className: "arch-filtros", hidden: true }, buscar, tipos);
  const usado = el("p", { className: "arch-espacio", hidden: true });
  const basura = el("button", { type: "button", className: "arch-papelera", textContent: "Papelera", onclick: () => verPapelera(carpeta, { pedir, cuadro, recuperado: (n) => alCambiar(n) }) });
  const limpiarFiltros = () => { buscar.value = ""; tipo = ""; };
  const nodo = el("section", { className: "bloque-archivos", tabIndex: -1, hidden: true },
    el("header", {}, el("h4", {}, titulo), el("span", { className: "arch-raya" }), el("span", { className: "arch-pista", textContent: "Arrastra aquí para subir" }), cambiar, basura, boton), respaldo, aviso, colas, filtros, lista, usado);
  let carpeta = null, elegido = null, firma = "";
  const agregar = (archivos) => { if (carpeta && !nodo.hidden && archivos.length) subir(carpeta, archivos); };
  recibeArchivos(zona, agregar, () => !nodo.hidden);
  // Las teclas de aquí no son de la carpeta (Supr archivaría el nodo elegido, Ctrl+V pegaría nodos).
  nodo.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key !== "Escape") return;
    if (e.target === buscar && buscar.value) { e.preventDefault(); buscar.value = ""; return pintar(); }
    elegir(null);
  };
  // Pegar, con la carpeta activa (no en un campo, que es para escribir).
  zona.addEventListener("paste", (e) => { const a = [...(e.clipboardData?.files ?? [])]; if (a.length && !nodo.hidden && !e.target.closest("input, textarea, [contenteditable]")) { e.preventDefault(); agregar(a); } });
  ficha.onkeydown = nodo.onkeydown;
  // Tocar las notas y tareas suelta el archivo elegido: la columna vuelve a ser de ellas.
  // En captura: el clic redibuja las notas, y después lo tocado ya no está en la página. (En Archivos, también archivos.js al elegir.)
  zona.addEventListener("click", (e) => { if (elegido && (e.target === zona || e.target.closest(".cuerpo-carpeta, .cuerpo-pagina"))) elegir(null); }, { capture: true });
  // Al irse a otro apartado o página, la ficha no se queda encima.
  const fuera = new AbortController();
  document.addEventListener("ir", () => elegir(null), { signal: fuera.signal });
  addEventListener("hashchange", () => elegir(null), { signal: fuera.signal });
  let reloj; // la columna aparece o se va un poco después del aviso
  addEventListener("resize", () => { clearTimeout(reloj); reloj = setTimeout(() => { if (!ficha.hidden) ubicarFicha(); }, 200); }, { signal: fuera.signal });
  nodo.onclick = nodo.oncontextmenu = nodo.ondblclick = (e) => e.stopPropagation();
  ficha.onclick = ficha.oncontextmenu = nodo.onclick;

  // Las propiedades van en la columna de la derecha de Archivos; donde no la hay (página, celular), flotan sueltas en la
  // página (dentro de la ventana de la carpeta quedarían recortadas). La columna se redibuja sola: se vuelve a poner.
  const columna = () => {
    const c = document.body.classList.contains("con-escritorio") && zona.closest("#archivos")?.querySelector(".w-propiedades-carpeta");
    return c && c.offsetParent ? c : null;
  };
  const mira = new MutationObserver(() => { if (!ficha.hidden && !ficha.isConnected) ubicarFicha(); });
  const mide = new ResizeObserver(() => { if (!ficha.hidden && ficha.isConnected && !ficha.offsetParent && !ficha.classList.contains("flota")) ubicarFicha(); }); // se escondió la columna
  function ubicarFicha() {
    const c = columna(), casa = c || document.body;
    ficha.classList.toggle("flota", !c);
    if (ficha.parentElement !== casa) casa.append(ficha);
    mira.disconnect(); mide.disconnect();
    if (c) { mira.observe(c, { childList: true }); mide.observe(c); }
  }

  const comoLista = () => datos.disposiciones.get(llaveDeVista(carpeta))?.[0] === "lista";
  function cambiarVista(vista) {
    if (vista === (comoLista() ? "lista" : "iconos")) return;
    const llave = llaveDeVista(carpeta), columnas = [vista];
    escribir(db.from("disposiciones").upsert({ apartado: llave, columnas }, { onConflict: "owner_id,apartado" }), () => datos.disposiciones.set(llave, columnas));
    datos.disposiciones.set(llave, columnas);
    pintar();
  }
  function elegir(a) {
    elegido = a?.id ?? null;
    pintar();
  }
  function abrirlo(a) { elegir(a); ver(a); }
  const tocar = (a) => ({ type: "button", ariaPressed: String(a.id === elegido), title: a.nombre, onclick: () => elegir(a), ondblclick: () => abrirlo(a) });
  const tarjeta = (a) => el("button", { ...tocar(a), className: "archivo-tarjeta" }, cuadro(a),
    el("span", {}, el("b", { textContent: a.nombre }), el("small", { textContent: `${tamanoDicho(a.tamano)} · ${fechaCorta(a.subido)}` })));
  const tabla = (archivos) => el("table", {}, el("thead", {}, el("tr", {}, ...["Nombre", "Tipo", "Tamaño", "Subido"].map((t) => el("th", { textContent: t })))),
    el("tbody", {}, ...archivos.map((a) => el("tr", { className: a.id === elegido ? "elegida" : "", onclick: () => elegir(a), ondblclick: () => abrirlo(a) },
      el("td", {}, el("button", { ...tocar(a), onclick: null, ondblclick: null, className: "archivo-fila" }, cuadro(a), el("span", { textContent: a.nombre }))),
      el("td", { textContent: tipoDe(a).nombre }), el("td", { textContent: tamanoDicho(a.tamano) }), el("td", { textContent: fechaCorta(a.subido) })))));
  const pie = () => el("div", { className: "arch-soltar", textContent: `Arrastra archivos aquí para guardarlos en ${datos.nodo.get(carpeta)?.titulo ?? "esta carpeta"}` });
  function pintarFicha(a) {
    ficha.hidden = !a;
    if (!a) { mira.disconnect(); mide.disconnect(); ficha.remove(); return ficha.replaceChildren(); }
    const deQue = datos.nodo.get(a.nodo);
    const dato = (t, v) => el("div", {}, el("dt", { textContent: t }), el("dd", {}, v));
    ficha.replaceChildren(el("header", {}, rotulo("Propiedades"), el("button", { type: "button", className: "cerrar", ariaLabel: "Cerrar", textContent: "×", onclick: () => elegir(null) })),
      el("h4", { textContent: a.nombre }),
      el("dl", {}, dato("Tipo", tipoDe(a).nombre), dato("Tamaño", tamanoDicho(a.tamano)), dato("Subido", fechaCorta(a.subido)),
        dato("Carpeta", deQue ? el("button", { type: "button", textContent: deQue.titulo, onclick: () => { elegir(null); mostrarPanel(deQue.id); } }) : "—")),
      el("div", { className: "acciones" },
        claseDe(a) === "otro" ? "" : el("button", { type: "button", className: "principal", textContent: "Abrir", onclick: () => ver(a) }),
        el("button", { type: "button", textContent: "Descargar", onclick: () => descargar(a) })),
      el("div", { className: "acciones otras" },
        el("button", { type: "button", textContent: "Renombrar", onclick: () => renombrar(a, elegir) }),
        el("button", { type: "button", textContent: "Mover", onclick: () => elegirCarpeta(a, (destino) => { elegir(null); mover(a, destino); }) }),
        el("button", { type: "button", className: "peligro", textContent: "Borrar", onclick: () => borrar(a, () => elegir(null)) })));
    ubicarFicha();
  }
  function fila1(s) {
    const li = el("li", { className: s.error ? "con-error" : "" }, el("span", { textContent: s.archivo.name || "imagen pegada" }),
      el("progress", { max: s.archivo.size || 1, value: s.recibido }), el("small", { textContent: s.error ?? (s.id ? avance(s) : "En espera") }),
      s.error ? el("button", { type: "button", textContent: "Reintentar", onclick: () => { s.error = null; fila = fila.then(() => subirUno(s)); pintarTodos(); } }) : "",
      el("button", { type: "button", textContent: "Cancelar", onclick: () => cancelar(s) }));
    li.dataset.subida = s.n;
    return li;
  }
  function pintar() {
    const c = carpeta && carpetas.get(carpeta);
    nodo.hidden = !carpeta || !c || !!c.oculta;
    if (nodo.hidden) return void pintarFicha(null);
    const van = subidas.filter((s) => s.nodo === carpeta);
    const todos = c.archivos ?? [], hay = tiposDe(todos);
    if (!hay.includes(tipo)) tipo = "";
    if (todos.length < 2) buscar.value = "";
    const archivos = filtrarArchivos(todos, buscar.value, tipo);
    const nueva = JSON.stringify([carpeta, datos.nodo.get(carpeta)?.titulo, c.archivos, c.error, c.sinServidor, !!c.leyendo, elegido, comoLista(), van.map((s) => [s.archivo.name, s.id, s.error]), buscar.value, tipo, espacio]);
    if (nueva === firma) return void (ficha.hidden || ubicarFicha()); // cambió el ancho: la columna pudo aparecer o irse
    firma = nueva;
    const comoTabla = comoLista(), filtrando = archivos.length < todos.length;
    titulo.textContent = todos.length && !c.sinServidor ? `Archivos · ${filtrando ? `${archivos.length} de ` : ""}${todos.length}` : "Archivos";
    filtros.hidden = !!c.sinServidor || todos.length < 2;
    tipos.replaceChildren(...(hay.length < 2 ? [] : ["", ...hay].map((t) => el("button", { type: "button", textContent: t || "Todos", ariaPressed: String(t === tipo), onclick: () => {
      tipo = t; pintar();
      [...tipos.children].find((b) => b.ariaPressed === "true")?.focus(); // se redibujan: el foco no se pierde
    } }))));
    basura.hidden = !!c.sinServidor || !c.archivos;
    usado.hidden = !!c.sinServidor || !c.archivos || !espacio;
    if (!usado.hidden) usado.textContent = espacioDicho(espacio, todos.reduce((n, a) => n + a.tamano, 0));
    vistas.forEach((b, i) => { b.ariaPressed = String(!!i === comoTabla); });
    cambiar.hidden = !todos.length;
    boton.disabled = !!c.sinServidor;
    respaldo.hidden = !sinRespaldo || !!c.sinServidor;
    aviso.replaceChildren(...(c.sinServidor ? [el("p", { textContent: c.sinServidor.texto }), el("button", { type: "button", className: "pildora", textContent: c.leyendo ? "Probando…" : c.sinServidor.boton, disabled: !!c.leyendo, onclick: () => leer(carpeta, { pedido: true }) })]
      : c.error ? [el("p", { textContent: c.error }), el("button", { type: "button", className: "pildora", textContent: "Reintentar", onclick: () => releer(carpeta) })]
      : !c.archivos ? [el("p", { textContent: "Buscando tus archivos…" })]
      : !todos.length && !van.length ? [el("p", { textContent: "Arrastra aquí un PDF, un Word, fotos o videos." })]
      : todos.length && !archivos.length ? [el("p", { textContent: "Ningún archivo calza." }), el("button", { type: "button", className: "pildora", textContent: "Ver todos", onclick: () => { limpiarFiltros(); pintar(); } })] : []));
    colas.replaceChildren(...van.map(fila1));
    lista.className = "archivos-lista" + (comoTabla ? " en-tabla" : "");
    lista.replaceChildren(...(c.sinServidor || !archivos.length ? [] : comoTabla ? [tabla(archivos), pie()] : archivos.map(tarjeta)));
    const visto = c.sinServidor ? null : archivos.find((a) => a.id === elegido);
    if (!visto && c.archivos) elegido = null;
    pintarFicha(visto);
  }
  const yo = { pintar, nodo, soltar: () => { fuera.abort(); mira.disconnect(); mide.disconnect(); ficha.remove(); } };
  return { nodo, soltarElegido: () => { if (elegido) elegir(null); }, mostrar: async (id) => {
    // Los que ya no están en la página se sueltan.
    for (const b of bloques) if (b !== yo && !b.nodo.isConnected) { b.soltar(); bloques.delete(b); }
    bloques.add(yo);
    if (id !== carpeta) { carpeta = id; elegido = null; firma = ""; limpiarFiltros(); }
    if (!id || !(await hayServidor())) { nodo.hidden = true; pintarFicha(null); return; }
    if (id !== carpeta) return;
    const c = carpetas.get(id);
    if (!c || (!c.sinServidor && Date.now() - c.leida > 30_000)) leer(id);
    else pintar();
  } };
}
