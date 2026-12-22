// Paso 305 (D1): los bloques programados dentro de la web. Por ahora uno solo, de prueba, y de solo lectura: el gráfico de
// hábitos. Aquí se dice qué puede leer cada bloque, se le buscan los datos y se dibuja su marco (título, cargando, error).
// Los permisos de cada persona, crearlos por MCP y compartirlos vienen en D2.
import { el, db, datos, dia } from "./base.js";
import { abrirCaja } from "./caja.js";
import { habitosParaElBloque, TOPES } from "./caja-reglas.js";

const PROGRAMADOS = {
  habitos: { nombre: "Constancia de hábitos", archivo: "../bloques/habitos.js", permisos: ["leer:registros:habito"], usa: "Solo lee tus hábitos. No escribe ni usa internet." },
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

// Un widget (widgets.js) con un bloque programado adentro. Corre solo mientras se ve: fuera de la pantalla se cierra.
// La marca «abierto» se borra al cerrar el bloque o al salir bien de la página. Si sigue ahí al cargar, la página se cayó o se
// pegó con el bloque puesto (nadie puede ponerle tope de memoria): no se abre solo de nuevo, se pregunta.
const marca = (cual) => "caja-abierta:" + cual;
const conSesion = (f) => { try { return f(sessionStorage); } catch { return null; } };
const bloqueProgramado = (cual) => (v) => {
  const b = PROGRAMADOS[cual];
  const estado = el("p", { className: "vacio", role: "status" }), lugar = el("div", { className: "lugar-caja" });
  v.append(lugar, estado, el("small", { className: "usa-bloque", textContent: b.usa }));
  let caja = null, abriendo = false, fallo = false, seVe = false, apagar, vieja = "", letra = "";

  const marcar = () => conSesion((s) => s.setItem(marca(cual), "1"));
  const desmarcar = () => conSesion((s) => s.removeItem(marca(cual)));
  const cerrar = () => { caja?.cerrar(); caja = null; desmarcar(); };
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
  async function abrir() {
    if (caja || abriendo || fallo || !datos.cargado) return;
    abriendo = true;
    estado.textContent = "Cargando…";
    try {
      const r = await fetch(new URL(b.archivo, import.meta.url));
      if (!r.ok) throw new Error("No se encontró su código.");
      const codigo = await r.text();
      if (!seVe || document.hidden) return (estado.textContent = "");
      letra = "";
      marcar();
      caja = abrirCaja(lugar, { nombre: b.nombre, codigo, permisos: b.permisos, servicios: SERVICIOS, estilo: estiloDeLaWeb(), alFallar: fallar,
        alDibujar: () => { estado.textContent = ""; lugar.style.minHeight = ""; } });
      if (fallo) caja = null; else conLetra();
    } catch (e) { fallar(e.message); } finally { abriendo = false; }
  }
  // Al salir de la vista (otro apartado, otra pestaña, cerrar sesión) se cierra a los pocos segundos. Guarda su alto para no saltar al volver.
  const revisar = () => {
    clearTimeout(apagar);
    // Escondida, el celular puede botar la página sin avisar, y eso no es una caída: la marca va solo con la pestaña a la vista.
    if (document.hidden) desmarcar(); else if (caja) marcar();
    if (seVe && !document.hidden) abrir();
    else apagar = setTimeout(() => { if (caja) { lugar.style.minHeight = lugar.offsetHeight ? lugar.offsetHeight + "px" : ""; cerrar(); } }, 3000);
  };
  addEventListener("pagehide", desmarcar);
  if (conSesion((s) => s.getItem(marca(cual)))) fallar("La última vez la página se cerró mal con él abierto.");
  new IntersectionObserver((xs) => { seVe = xs.at(-1).isIntersecting; revisar(); }).observe(v);
  document.addEventListener("visibilitychange", revisar);
  const alEstilo = () => { caja?.estilo(estiloDeLaWeb()); conLetra(); };
  new MutationObserver(alEstilo).observe(document.documentElement, { attributes: true, attributeFilter: ["style", "data-tema", "data-estilo"] });

  return () => {
    // Llega con cada cambio del centro: al bloque se le avisa solo si cambiaron los hábitos.
    const firma = datos.registros.filter((r) => r.clase === "habito").map((r) => r.id + r.fecha + (datos.nodo.get(r.nodo_id)?.titulo ?? "")).join();
    if (firma !== vieja) { vieja = firma; caja?.cambio(); }
    if (seVe) revisar();
  };
};
export const habitosProgramado = bloqueProgramado("habitos");
