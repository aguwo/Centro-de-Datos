// Paso 345: los archivos de cada carpeta (en el disco del servidor, no son nodos). Van en la carpeta abierta de Archivos,
// en su grupo «Archivos» y con la misma forma que los nodos: subir (botón, arrastrar, pegar), ver, renombrar y borrar.
// El bloque dura entre redibujos, y lo que se está subiendo vive aquí: cambiar de carpeta no lo corta.
import { db, el, datos, avisar, avisarError, escribir, flotante } from "./base.js";
import { ARCHIVOS_URL, ARCHIVOS_ABIERTOS_URL } from "../config.js";
import { elegirArchivos, recibeArchivos } from "./adjuntos.js";
import { mostrarPanel } from "./panel.js";
import { menuEn, botonMas } from "./menu.js";
import { icono, insignia } from "./dibujos.js";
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

// ---------- El grupo «Archivos» del explorador ----------
// Se ven como los nodos (la misma tarjeta, fila y tabla), en su propio grupo al final de la carpeta. No son nodos: van con
// data-archivo y no data-id, así nada de lo que se hace con un nodo (cortar, arrastrar, archivar) los toca.
export const cuadro = (a) => el("span", { className: "arch-tipo " + tipoDe(a).color, textContent: extensionDe(a.nombre).slice(0, 4).toUpperCase() || "—", ariaHidden: "true" });
const rotulo = (texto) => el("span", { className: "arch-sec", textContent: texto });
const dibujoDe = (a) => (claseDe(a) === "imagen" ? "imagen" : "documento");
const colorDeArchivo = (a) => `var(--arch-${tipoDe(a).color}-texto)`;
const ORDEN = { titulo: (a) => a.nombre, categoria: (a) => tipoDe(a).nombre, fecha: (a) => a.subido };

// zona: la ventana de la carpeta (ahí también se puede soltar y pegar).
// alElegir: se eligió un archivo (los nodos elegidos se sueltan). alCambiar: cambió cuántos hay a la vista.
// mostrar(nodo, { vista, orden, buscar }) lo llena como se ve la carpeta; mostrar(null) lo esconde.
export function archivosDeCarpeta(zona, { alElegir = () => {}, alCambiar: alContar = () => {} } = {}) {
  const lista = el("div", { className: "archivos-cosas" }), colas = el("ul", { className: "archivos-subidas", ariaLive: "polite" });
  const aviso = el("div", { className: "archivos-aviso", role: "status" });
  const pie = el("p", { className: "arch-espacio", hidden: true });
  const boton = el("button", { type: "button", textContent: "Subir archivo", hidden: true, onclick: () => pedirArchivos() });
  const cuenta = el("small", {});
  const tipos = el("div", { className: "arch-tipos", role: "group", ariaLabel: "Filtrar archivos por tipo" });
  const basura = el("button", { type: "button", className: "arch-papelera", textContent: "Papelera", onclick: () => papelera() });
  const ficha = el("aside", { className: "ficha-archivo", hidden: true, ariaLabel: "Propiedades del archivo" });
  const nodo = el("section", { className: "grupo-carpeta de-archivos", hidden: true },
    el("div", { className: "cabeza-archivos" }, el("h4", {}, "Archivos", cuenta), tipos, basura), aviso, colas, lista, pie);
  let carpeta = null, elegido = null, tipo = "", firma = "", como = { vista: "iconos", orden: null, buscar: "" }, aLaVista = [], cuantos = -1;
  const estado = () => carpeta && carpetas.get(carpeta);
  // Hay dónde subir: esta cuenta tiene archivos, la carpeta es suya y el servidor contesta.
  const puede = () => { const c = estado(); return !!c && !c.oculta && !c.sinServidor; };
  const agregar = (archivos) => { if (!archivos.length) return; if (puede()) subir(carpeta, archivos); else avisarError("Ahora no se pueden subir archivos en esta carpeta."); };
  function pedirArchivos() { const donde = carpeta; elegirArchivos((a) => { if (a.length) subir(donde, a); }); }
  const papelera = () => verPapelera(carpeta, { pedir, cuadro, recuperado: (n) => alCambiar(n) });
  recibeArchivos(zona, agregar, () => !!carpeta);
  // Pegar, con la carpeta activa (no en un campo, que es para escribir).
  zona.addEventListener("paste", (e) => { const a = [...(e.clipboardData?.files ?? [])]; if (a.length && puede() && !e.target.closest("input, textarea, [contenteditable]")) { e.preventDefault(); agregar(a); } });
  // Al irse a otro apartado o página, la ficha no se queda encima.
  const fuera = new AbortController();
  document.addEventListener("ir", () => elegir(null), { signal: fuera.signal });
  addEventListener("hashchange", () => elegir(null), { signal: fuera.signal });
  let reloj; // la columna aparece o se va un poco después del aviso
  addEventListener("resize", () => { clearTimeout(reloj); reloj = setTimeout(() => { if (!ficha.hidden) ubicarFicha(); }, 200); }, { signal: fuera.signal });
  ficha.onclick = ficha.oncontextmenu = (e) => e.stopPropagation();
  ficha.onkeydown = (e) => { e.stopPropagation(); if (e.key === "Escape") elegir(null); };

  // Las propiedades van en la columna de la derecha de Archivos; donde no la hay (celular), flotan sueltas en la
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

  // Elegir solo vuelve a marcar (como con los nodos): redibujar partiría el doble clic y se perdería el foco.
  function elegir(a) {
    elegido = a?.id ?? null;
    if (a) alElegir();
    marcar();
    pintarFicha(a && aLaVista.find((x) => x.id === a.id));
  }
  function marcar() {
    for (const x of lista.querySelectorAll("[data-archivo]")) x.ariaSelected = String(x.dataset.archivo === elegido);
  }
  const abrirlo = (a) => { elegir(a); ver(a); };
  const moverlo = (a) => elegirCarpeta(a, (destino) => { elegir(null); mover(a, destino); });
  const menu = (e, a) => {
    e.stopPropagation();
    elegir(a);
    menuEn(e, [
      claseDe(a) !== "otro" && { texto: "Abrir", atajo: "Enter", hacer: () => ver(a) },
      { texto: "Descargar", hacer: () => descargar(a) },
      "-",
      { texto: "Cambiar el nombre", atajo: "F2", hacer: () => renombrar(a, elegir) },
      { texto: "Mover a…", hacer: () => moverlo(a) },
      { texto: "Propiedades", hacer: () => elegir(a) },
      "-",
      { texto: "Borrar el archivo…", atajo: "Supr", peligro: true, hacer: () => borrar(a, () => elegir(null)) },
    ]);
  };
  const tactil = matchMedia("(hover: none)");
  const TECLAS = { Enter: abrirlo, F2: (a) => renombrar(a, elegir), Delete: (a) => borrar(a, () => elegir(null)), Escape: () => elegir(null) };
  // Lo que comparten las tres maneras de verlo: elegir, abrir, su menú y sus teclas.
  function conducta(x, a) {
    x.dataset.archivo = a.id;
    x.role = "option";
    x.title = a.nombre;
    x.onclick = (e) => { e.stopPropagation(); (x.querySelector("button") ?? x).focus({ preventScroll: true }); if (!tactil.matches) return elegir(a); if (claseDe(a) === "otro") elegir(a); else { elegir(null); ver(a); } }; // al cerrar el visor no queda la ficha encima
    x.ondblclick = (e) => { e.stopPropagation(); abrirlo(a); };
    x.oncontextmenu = (e) => menu(e, a);
    // Las teclas de un archivo no son de la carpeta: Supr archivaría el nodo elegido. Subir y el historial sí.
    x.onkeydown = (e) => {
      if (e.altKey || e.key === "Backspace" || e.key === "Tab") return;
      e.stopPropagation();
      if (TECLAS[e.key]) { e.preventDefault(); return TECLAS[e.key](a); }
      const paso = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!paso) return;
      e.preventDefault();
      const todos = [...lista.querySelectorAll("[data-archivo]")], i = todos.findIndex((y) => y.dataset.archivo === a.id);
      const otro = todos[i + paso];
      if (otro) { (otro.querySelector("button") ?? otro).focus(); elegir(aLaVista.find((y) => y.id === otro.dataset.archivo)); }
    };
    return x;
  }
  const detalle = (a) => `${tipoDe(a).nombre} · ${tamanoDicho(a.tamano)}`;
  function tarjeta(a) {
    const t = el("div", { className: "forma f-tarjeta" }, insignia(dibujoDe(a), colorDeArchivo(a)),
      el("button", { type: "button", className: "abrir-forma" }, el("span", { className: "texto-forma" }, el("b", { textContent: a.nombre }), el("small", { textContent: detalle(a) }))), botonMas());
    t.style.setProperty("--c", colorDeArchivo(a));
    return conducta(t, a);
  }
  function renglon(a) {
    const f = el("button", { type: "button", className: "fila-lista" }, icono(dibujoDe(a)), el("span", { textContent: a.nombre }), botonMas());
    f.style.setProperty("--c", colorDeArchivo(a));
    return conducta(f, a);
  }
  function tabla(archivos) {
    return el("table", { className: "detalles-archivos" }, el("thead", {}, el("tr", {}, ...["Nombre", "Tipo", "Tamaño", "Subido"].map((t) => el("th", { textContent: t })))),
      el("tbody", {}, ...archivos.map((a) => {
        const f = el("tr", {}, el("td", {}, el("span", { className: "nombre-detalle" }, icono(dibujoDe(a)), el("button", { type: "button", textContent: a.nombre }), botonMas())),
          el("td", { textContent: tipoDe(a).nombre }), el("td", { textContent: tamanoDicho(a.tamano) }), el("td", { textContent: fechaCorta(a.subido) }));
        f.style.setProperty("--c", colorDeArchivo(a));
        return conducta(f, a);
      })));
  }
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
        el("button", { type: "button", textContent: "Mover", onclick: () => moverlo(a) }),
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
  function contar(n) { if (n !== cuantos) { cuantos = n; alContar(); } }
  function pintar() {
    const c = estado();
    boton.hidden = !puede();
    if (!carpeta || !c || c.oculta) { nodo.hidden = true; aLaVista = []; contar(0); return void pintarFicha(null); }
    const van = subidas.filter((s) => s.nodo === carpeta);
    const todos = c.archivos ?? [], hay = tiposDe(todos);
    if (!hay.includes(tipo)) tipo = "";
    let archivos = c.sinServidor ? [] : filtrarArchivos(todos, como.buscar, tipo);
    const por = ORDEN[como.orden?.por];
    if (por) archivos = [...archivos].sort((a, b) => como.orden.al * por(a).localeCompare(por(b), "es", { numeric: true }));
    const nueva = JSON.stringify([carpeta, archivos, c.error, c.sinServidor, !!c.leyendo, !!c.archivos, como.vista, como.buscar, tipo, hay, espacio, sinRespaldo, van.map((s) => [s.archivo.name, s.id, s.error])]);
    if (nueva === firma) return void (ficha.hidden || ubicarFicha()); // cambió el ancho: la columna pudo aparecer o irse
    firma = nueva;
    aLaVista = archivos;
    const avisos = c.sinServidor ? [el("p", { textContent: c.sinServidor.texto }), el("button", { type: "button", className: "pildora", textContent: c.leyendo ? "Probando…" : c.sinServidor.boton, disabled: !!c.leyendo, onclick: () => leer(carpeta, { pedido: true }) })]
      : c.error ? [el("p", { textContent: c.error }), el("button", { type: "button", className: "pildora", textContent: "Reintentar", onclick: () => releer(carpeta) })] : [];
    aviso.replaceChildren(...avisos);
    colas.replaceChildren(...van.map(fila1));
    // Sin nada que mostrar, el grupo no está: una carpeta sin archivos se ve como siempre.
    nodo.hidden = !archivos.length && !avisos.length && !van.length && !(tipo && todos.length);
    cuenta.textContent = c.sinServidor ? "" : archivos.length < todos.length ? `${archivos.length} de ${todos.length}` : String(todos.length);
    tipos.replaceChildren(...(c.sinServidor || hay.length < 2 ? [] : ["", ...hay].map((t) => el("button", { type: "button", textContent: t || "Todos", ariaPressed: String(t === tipo), onclick: () => {
      tipo = t; pintar();
      [...tipos.children].find((b) => b.ariaPressed === "true")?.focus(); // se redibujan: el foco no se pierde
    } }))));
    basura.hidden = !!c.sinServidor || !c.archivos;
    pie.hidden = !!c.sinServidor || !c.archivos || (!espacio && !sinRespaldo);
    if (!pie.hidden) pie.textContent = [espacio && espacioDicho(espacio, todos.reduce((n, a) => n + a.tamano, 0)), sinRespaldo && "Sin respaldo: guarda también tu copia."].filter(Boolean).join(" · ");
    // Redibujar no le quita el teclado al archivo que lo tenía.
    const conFoco = lista.contains(document.activeElement) && document.activeElement.closest("[data-archivo]")?.dataset.archivo;
    lista.replaceChildren(...(!archivos.length ? [] : como.vista === "detalles" ? [tabla(archivos)]
      : [el("div", { className: como.vista === "lista" ? "lista-archivos" : "archivos" }, ...archivos.map(como.vista === "lista" ? renglon : tarjeta))]));
    if (conFoco) { const x = lista.querySelector(`[data-archivo="${conFoco}"]`); (x?.querySelector("button") ?? x)?.focus(); }
    const visto = archivos.find((a) => a.id === elegido);
    if (!visto && c.archivos) elegido = null;
    marcar();
    contar(archivos.length);
    pintarFicha(visto);
  }
  const yo = { pintar, nodo, soltar: () => { fuera.abort(); mira.disconnect(); mide.disconnect(); ficha.remove(); } };
  return { nodo, boton,
    // Lo que se puede hacer desde lo vacío de la carpeta, haya o no archivos.
    opciones: () => (puede() ? [{ texto: "Subir archivo", hacer: pedirArchivos }, { texto: "Papelera de archivos", hacer: papelera }] : []),
    cuantos: () => (nodo.hidden ? 0 : aLaVista.length),
    soltarElegido: () => { if (elegido) elegir(null); },
    mostrar: async (id, comoSeVe = como) => {
      // Los que ya no están en la página se sueltan.
      for (const b of bloques) if (b !== yo && !b.nodo.isConnected) { b.soltar(); bloques.delete(b); }
      bloques.add(yo);
      como = comoSeVe;
      if (id !== carpeta) { carpeta = id; elegido = null; firma = ""; tipo = ""; nodo.hidden = true; boton.hidden = true; aLaVista = []; cuantos = -1; contar(0); pintarFicha(null); }
      if (!id || !(await hayServidor())) { nodo.hidden = true; boton.hidden = true; pintarFicha(null); return; }
      if (id !== carpeta) return;
      const c = carpetas.get(id);
      if (!c || (!c.sinServidor && Date.now() - c.leida > 30_000)) leer(id);
      else pintar();
    } };
}
