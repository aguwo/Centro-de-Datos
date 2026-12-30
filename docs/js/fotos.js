// La página «Galería»: las fotos de Immich, que corre en el servidor de la casa. La web nunca ve su clave: le pide
// todo a /v1/fotos (README del servidor, «Galería de fotos»). Las miniaturas, los videos y las bajadas van con un «pase»
// corto, porque <img> y <video> no pueden mandar la sesión.
import { db, el, avisar, avisarError, sesion } from "./base.js";
import { ARCHIVOS_URL } from "../config.js";
import { icono } from "./dibujos.js";
import { cargando } from "./carga.js";
import { elegirArchivos, recibeArchivos } from "./adjuntos.js";
import { TROZO, avisoSinServidor } from "./archivos-carpeta-datos.js";
import { nombreDelMes, fechaDeFoto, duracionDicha, paraVarias } from "./fotos-datos.js";

const BASE = `${ARCHIVOS_URL}/v1/fotos`;
const VISTAS = [["fecha", "Fecha"], ["albumes", "Álbumes"], ["personas", "Personas"]];
let vista = "fecha", dentro = null; // { titulo, filtro: "album=…" | "persona=…" } o { titulo, de: {personas, ciudades, fotos} }
let puesta = false, pase = null, pidiendoPase = null, turno = 0, deQuien = null, raiz = null, cuerpo, barra, subiendo = null, ojo = null;

class SinServidor extends Error {}
async function pedir(ruta, { metodo = "GET", json, bytes, desde, espera = 30_000 } = {}) {
  const token = (await db.auth.getSession()).data.session?.access_token;
  let r;
  try {
    r = await fetch(BASE + ruta, { method: metodo, signal: AbortSignal.timeout(espera), body: json ? JSON.stringify(json) : bytes,
      headers: { Authorization: `Bearer ${token}`, ...(json && { "Content-Type": "application/json" }), ...(desde !== undefined && { "Subida-Desde": String(desde) }) } });
  } catch { throw new SinServidor("No llego al servidor"); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error ?? "El servidor no pudo hacerlo"), j);
  return j;
}
// viejo: el que dio un error, para no pedir uno por cada miniatura que falló con el mismo.
async function conPase(viejo) {
  if (pase && pase !== viejo && pase.hasta - Date.now() > 5 * 60_000) return pase.clave;
  pidiendoPase ??= pedir("/pase", { metodo: "POST" }).then((p) => (pase = { clave: p.pase, hasta: Date.parse(p.vence), desde: Date.now() })).finally(() => { pidiendoPase = null; });
  return (await pidiendoPase).clave;
}
const direccion = (que, id) => `${BASE}/p/${pase?.clave}/${que}/${id}`;
function imagen(que, id, alt = "") {
  const img = el("img", { src: direccion(que, id), alt, loading: "lazy", decoding: "async" });
  // Un pase vencido (la página quedó abierta mucho rato): se pide otro y se prueba una vez más.
  const usado = pase;
  img.onerror = async () => {
    img.onerror = () => img.classList.add("fotos-rota");
    try { await conPase(usado && Date.now() - usado.desde > 60_000 ? usado : undefined); img.src = direccion(que, id); } catch { img.classList.add("fotos-rota"); }
  };
  return img;
}

// ---------- La grilla ----------
function cuadro(f, lista) {
  const b = el("button", { type: "button", className: "fotos-cuadro", ariaLabel: `${f.video ? "Video" : "Foto"} del ${fechaDeFoto(f)}`, onclick: () => visor(lista(), f.id) }, imagen("mini", f.id));
  if (f.video) b.append(el("span", { className: "fotos-video", textContent: duracionDicha(f.duracion) }));
  return b;
}
async function porMeses(filtro, mio) {
  const { meses } = await pedir(`/meses${filtro ? `?${filtro}` : ""}`);
  await conPase();
  if (mio !== turno) return;
  if (!meses.length) return vacio(filtro ? "No hay fotos aquí todavía." : "Todavía no hay fotos. Sube las primeras con «Subir».");
  const cargadas = new Map(); // mes -> sus fotos; el visor pasa de un mes al siguiente por lo ya cargado
  const todas = () => meses.flatMap((m) => cargadas.get(m.mes) ?? []);
  ojo = new IntersectionObserver((vistos) => { for (const v of vistos) if (v.isIntersecting) { ojo.unobserve(v.target); v.target.cargar(); } }, { rootMargin: "600px" });
  cuerpo.replaceChildren(...meses.map((m) => {
    const grilla = el("div", { className: "fotos-grilla" });
    grilla.style.setProperty("--fotos-cuantas", m.total); // guarda el alto antes de cargar, para no pedir todos los meses
    const s = el("section", {}, el("h4", { textContent: nombreDelMes(m.mes) }), grilla);
    s.cargar = async () => {
      try {
        const { fotos } = await pedir(`/mes/${m.mes}${filtro ? `?${filtro}` : ""}`);
        await conPase();
        if (mio !== turno) return;
        cargadas.set(m.mes, fotos);
        grilla.style.removeProperty("--fotos-cuantas");
        grilla.replaceChildren(...fotos.map((f) => cuadro(f, todas)));
      } catch (e) { if (mio === turno) grilla.replaceChildren(el("button", { type: "button", className: "boton-secundario", textContent: "No cargó. Reintentar", onclick: s.cargar })); }
    };
    ojo.observe(s);
    return s;
  }));
}
async function deUnNodo(de, mio) {
  const r = await pedir("/varias", { metodo: "POST", json: de, espera: 60_000 });
  await conPase();
  if (mio !== turno) return;
  if (!r.fotos.length) return vacio("No hay fotos aquí todavía.");
  cuerpo.replaceChildren(el("div", { className: "fotos-grilla" }, ...r.fotos.map((f) => cuadro(f, () => r.fotos))),
    ...(r.cortado ? [el("p", { className: "vacio", textContent: "Se muestran las más nuevas." })] : []));
}
async function albumesOPersonas(mio) {
  const de = vista === "albumes";
  const r = await pedir(de ? "/albumes" : "/personas");
  await conPase();
  if (mio !== turno) return;
  const lista = de ? r.albumes : r.personas;
  if (!lista.length) return vacio(de ? "Todavía no hay álbumes. Se crean en la aplicación de Immich del celular." : "Todavía no se reconoce a nadie en tus fotos.");
  cuerpo.replaceChildren(el("div", { className: de ? "fotos-albumes" : "fotos-personas" }, ...lista.map((x) => {
    const nombre = x.nombre || "Sin nombre";
    return el("button", { type: "button", onclick: () => abrir({ titulo: nombre, filtro: `${de ? "album" : "persona"}=${x.id}` }) },
      !de ? imagen("cara", x.id) : x.portada ? imagen("mini", x.portada) : el("span", { className: "fotos-sin-portada" }, icono("imagen")),
      el("span", { textContent: nombre }), ...(de ? [el("small", { textContent: x.total === 1 ? "1 foto" : `${x.total} fotos` })] : []));
  })));
}
const vacio = (texto) => cuerpo.replaceChildren(el("p", { className: "vacio entero", textContent: texto }));

async function cargar() {
  const mio = ++turno;
  ojo?.disconnect();
  pintarBarra();
  cuerpo.replaceChildren(cargando());
  try {
    if (dentro?.de) await deUnNodo(dentro.de, mio);
    else if (dentro || vista === "fecha") await porMeses(dentro?.filtro ?? "", mio);
    else await albumesOPersonas(mio);
  } catch (e) {
    if (mio !== turno) return;
    let texto = e.message, boton = "Reintentar";
    if (e instanceof SinServidor) {
      const permiso = await navigator.permissions?.query({ name: "local-network-access" }).then((p) => p.state, () => null) ?? null;
      ({ texto, boton } = avisoSinServidor(permiso, true));
    }
    cuerpo.replaceChildren(el("p", { className: "vacio", textContent: texto }), el("button", { type: "button", className: "boton-secundario", textContent: boton, onclick: cargar }));
  }
}
const abrir = (d) => { dentro = d; cargar(); };

function pintarBarra() {
  const izquierda = dentro
    ? [el("button", { type: "button", className: "boton-secundario", textContent: "‹ Volver", onclick: () => abrir(null) }), el("strong", { textContent: dentro.titulo })]
    : [el("div", { className: "fotos-vistas", role: "group", ariaLabel: "Cómo ver las fotos" }, ...VISTAS.map(([id, nombre]) =>
      el("button", { type: "button", textContent: nombre, ariaPressed: String(vista === id), onclick: () => { vista = id; cargar(); } })))];
  const subir = el("button", { type: "button", className: "fotos-subir", textContent: subiendo ?? "Subir", disabled: Boolean(subiendo), onclick: () => elegirArchivos(mandar) });
  barra.replaceChildren(...izquierda, subir);
}

// ---------- El visor ----------
function visor(lista, id) {
  let i = lista.findIndex((f) => f.id === id);
  const foto = el("div", { className: "fotos-foto" }), datos = el("p"), bajar = el("a", { className: "boton-secundario", textContent: "Descargar original", download: "" });
  const flecha = (texto, paso, nombre) => el("button", { type: "button", className: `fotos-flecha ${nombre}`, textContent: texto, ariaLabel: nombre === "antes" ? "Anterior" : "Siguiente", onclick: () => mover(paso) });
  const antes = flecha("‹", -1, "antes"), despues = flecha("›", 1, "despues");
  const d = el("dialog", { className: "fotos-visor", ariaLabel: "Foto", onclose: () => d.remove() },
    el("button", { type: "button", className: "fotos-cerrar", textContent: "×", ariaLabel: "Cerrar", onclick: () => d.close() }),
    foto, antes, despues, el("footer", {}, datos, bajar));
  async function mover(paso) {
    if (!lista[i + paso]) return;
    i += paso;
    const f = lista[i];
    try { await conPase(); } catch (e) { return avisarError(e.message); }
    if (lista[i] !== f) return;
    foto.replaceChildren(f.video
      ? el("video", { src: direccion("video", f.id), poster: direccion("grande", f.id), controls: true, playsInline: true })
      : imagen("grande", f.id, `Foto del ${fechaDeFoto(f)}`));
    antes.hidden = !lista[i - 1];
    despues.hidden = !lista[i + 1];
    bajar.href = direccion("original", f.id);
    datos.textContent = fechaDeFoto(f);
    pedir(`/foto/${f.id}`).then((x) => {
      if (lista[i] !== f) return;
      datos.textContent = [fechaDeFoto(f), x.ciudad, x.personas.map((p) => p.nombre).join(", "), x.descripcion].filter(Boolean).join(" · ");
    }, () => {});
  }
  d.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") mover(-1); if (e.key === "ArrowRight") mover(1); });
  let x0 = null;
  foto.addEventListener("pointerdown", (e) => { x0 = e.target.tagName === "VIDEO" ? null : e.clientX; }); // en un video, el dedo mueve su barra
  foto.addEventListener("pointerup", (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 50) mover(e.clientX < x0 ? 1 : -1); x0 = null; });
  document.body.append(d);
  d.showModal();
  mover(0);
}

// ---------- Subir: el original, sin tocarlo, en trozos ----------
async function subirUna(archivo, alAvanzar) {
  let s = await pedir("/subidas", { metodo: "POST", json: { nombre: archivo.name, tamano: archivo.size, fecha: archivo.lastModified } });
  const id = s.id;
  let fallas = 0, mirar = false, entero = false; // entero: el último trozo ya salió
  try {
    while (!s.terminada) {
      try {
        if (mirar) { s = await pedir(`/subidas/${id}`); mirar = false; continue; } // se sigue desde donde quedó
        const desde = s.recibido;
        entero ||= desde + TROZO >= archivo.size;
        s = await pedir(`/subidas/${id}`, { metodo: "PATCH", bytes: archivo.slice(desde, desde + TROZO), desde, espera: 10 * 60_000 });
        fallas = 0;
      } catch (e) {
        // La respuesta del final se perdió y el servidor ya la guardó (o se reinició): no se puede saber desde aquí.
        if (e.codigo === "no_existe" && entero) throw new Error("se cortó al final: mira si quedó en la galería antes de subirla otra vez");
        // «ocupada»: Immich todavía la está recibiendo; se espera más.
        if (++fallas > (e.codigo === "ocupada" ? 30 : 6) || e.codigo === "no_existe") throw e;
        await new Promise((ok) => setTimeout(ok, Math.min(fallas * 2000, 10_000)));
        mirar = true;
      }
      alAvanzar(s.recibido / s.tamano);
    }
  } catch (e) {
    pedir(`/subidas/${id}`, { metodo: "DELETE" }).catch(() => {}); // que no quede ocupando cupo
    throw e;
  }
  return s;
}
async function mandar(archivos) {
  if (subiendo || !archivos.length) return;
  let van = 0, repetidas = 0;
  const falladas = [];
  for (const a of archivos) {
    const decir = (parte) => { subiendo = `Subiendo ${van + 1} de ${archivos.length} · ${Math.round(parte * 100)} %`; pintarBarra(); };
    decir(0);
    try { if ((await subirUna(a, decir)).repetida) repetidas++; } catch (e) { falladas.push(`${a.name}: ${e.message}`); }
    van++;
  }
  subiendo = null;
  if (falladas.length) avisarError(`No se pudo subir ${falladas.length === 1 ? falladas[0] : `${falladas.length} archivos (${falladas[0]})`}`);
  else avisar(repetidas === van ? "Ya estaba en la galería" : repetidas ? `Listo; ${repetidas} ya estaban` : "Listo, en la galería");
  cargar();
}
addEventListener("beforeunload", (e) => { if (subiendo) e.preventDefault(); });
export const subiendoFotos = () => Boolean(subiendo); // que la web no se recargue sola a la mitad (main.js)

// ---------- El widget y el grupo «Imágenes» ----------
export function galeriaDeFotos(v) {
  v.classList.add("fotos");
  barra = el("div", { className: "fotos-barra" });
  cuerpo = el("div", { className: "fotos-cuerpo" }, el("p", { className: "vacio entero", textContent: "Aquí aparecen tus fotos." }));
  v.append(barra, cuerpo);
  recibeArchivos(v, mandar);
  raiz = v;
  puesta = false;
  return () => {
    // Se carga al verla, no al abrir la web: sin el servidor no tiene que molestar en otras páginas.
    if (puesta || sesion.dueno === false) return;
    puesta = true;
    new IntersectionObserver((a, o) => { if (a.some((x) => x.isIntersecting)) { o.disconnect(); cargar(); } }).observe(v);
  };
}
db.auth.onAuthStateChange((_e, s) => { // otra cuenta: nada de la anterior queda a la vista
  const yo = s?.user.id ?? null;
  if (deQuien && yo !== deQuien) { turno++; unidas.clear(); pase = null; dentro = null; vista = "fecha"; cuerpo?.replaceChildren(); document.querySelector(".fotos-visor")?.remove(); barra?.replaceChildren(); puesta = false; }
  deQuien = yo;
});

// La ficha se redibuja seguido: lo unido se pregunta a lo más una vez por minuto.
const unidas = new Map();
function unidasA(id) {
  const antes = unidas.get(id);
  if (antes && Date.now() - antes.cuando < 60_000) return antes.pedido;
  const pedido = Promise.resolve(db.from("galeria_vinculos").select("clase, immich_id, quitado").eq("nodo_id", id).eq("quitado", false)).then((x) => x.data, () => null);
  unidas.set(id, { cuando: Date.now(), pedido });
  return pedido;
}

// Un solo grupo «Imágenes» en la ficha de lo que está unido a la galería (decidido en el plan de archivos).
export function grupoImagenes(nodo, alIr) {
  const caja = el("section", { className: "fotos-de-nodo", hidden: true });
  if (sesion.dueno === false) return caja;
  unidasA(nodo.id).then((data) => {
    if (!data?.length) return;
    caja.append(el("button", { type: "button", className: "boton-secundario", onclick: () => {
      alIr?.();
      dentro = { titulo: `Imágenes de ${nodo.titulo}`, de: paraVarias(data) };
      document.dispatchEvent(new CustomEvent("ir", { detail: { apartado: "fotos" } }));
      if (raiz) cargar();
    } }, icono("imagen"), "Imágenes"));
    caja.hidden = false;
  });
  return caja;
}
