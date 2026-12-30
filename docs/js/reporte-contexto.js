// Paso 215: lo que se calcula para los reportes sin tocar la página ni la base (así se prueba con node --test,
// tests/reportes.test.mjs). Lo usa reportes.js.
import { compararVersiones } from "./version.js";

// El navegador y el sistema en pocas palabras («Chrome 131 · Android»), sin el texto largo del user-agent.
export function navegador(ua = "") {
  const sistema = /Android/.test(ua) ? "Android" : /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Windows/.test(ua) ? "Windows"
    : /Mac OS X|Macintosh/.test(ua) ? "macOS" : /CrOS/.test(ua) ? "ChromeOS" : /Linux/.test(ua) ? "Linux" : "otro sistema";
  const buscar = [["Edge", /Edg(?:A|iOS)?\/(\d+)/], ["Opera", /OPR\/(\d+)/], ["Samsung Internet", /SamsungBrowser\/(\d+)/],
    ["Firefox", /(?:Firefox|FxiOS)\/(\d+)/], ["Chrome", /(?:Chrome|CriOS)\/(\d+)/], ["Safari", /Version\/(\d+)[\d.]* .*Safari/]];
  for (const [nombre, re] of buscar) { const m = ua.match(re); if (m) return `${nombre} ${m[1]} · ${sistema}`; }
  return "Otro navegador · " + sistema;
}

export const aparato = (ua = "") => (/iPad|Tablet|Android(?!.*Mobile)/.test(ua) ? "Tableta" : /Mobi|iPhone/.test(ua) ? "Celular" : "Computador");

export function nombraAjeno(nombre, ajenos) {
  const cortado = nombre.endsWith("…") ? nombre.slice(0, -1) : null;
  return ajenos.some((a) => { const t = String(a ?? "").replace(/\s+/g, " ").trim(); return !!t && (nombre === t || (t.length >= 4 && nombre.includes(t)) || (!!cortado && t.includes(cortado))); });
}

// Qué cosa se tocó al pedir «Reportar esto», en pocas palabras: su nombre, el botón y en qué parte estaba. Nunca lo escrito
// en un campo ni el texto suelto (un mensaje del chat, una nota). nodo(id) → la cosa, si es tuya.
export function queSeToco(x, { nodo = () => null, ajenos = [] } = {}) {
  if (!x?.closest) return "";
  // Un nombre que escribió otra cuenta (algo compartido) no sale: el reporte puede terminar en un encargo.
  const limpio = (t) => { const n = resumenDe(t, 60); return nombraAjeno(n, ajenos) ? "" : n; };
  const texto = (e) => limpio(e?.getAttribute("aria-label") || e?.textContent);
  const partes = [];
  const control = x.closest("button, [role=button], [role=tab], summary, a, th, label, h1, h2, h3, h4, input, textarea, select");
  if (control) {
    const campo = control.matches("input, textarea, select");
    const nombre = campo ? limpio(control.getAttribute("aria-label")) : texto(control);
    const clase = campo ? "Campo" : control.matches("h1, h2, h3, h4") ? "Título" : control.matches("th") ? "Columna" : control.matches("a") ? "Enlace" : "Botón";
    partes.push(nombre ? `${clase} «${nombre}»` : clase);
  }
  const cosa = x.closest("[data-nodo]"), n = cosa && nodo(cosa.dataset.nodo);
  if (x.closest("[data-registro]")) partes.push("un registro");
  else if (n) partes.push(n.compartido_en ? "algo compartido" : `${n.tipos?.nombre ?? "Cosa"} «${resumenDe(n.titulo, 60)}»`);
  const zona = x.closest(".programado, dialog, section[aria-label], aside[aria-label], nav[aria-label], [role=region][aria-label]");
  const donde = zona && limpio(zona.matches(".programado") ? zona.querySelector("h4")?.textContent : zona.getAttribute("aria-label"));
  if (donde) partes.push(zona.matches(".programado") ? `bloque «${donde}»` : `zona «${donde}»`);
  return partes.join(", en ") || "El fondo";
}

// Lo que la web agrega sola a un reporte, para mostrarlo antes de enviar: [etiqueta, valor] (nunca tus datos).
export function filasDelContexto(c) {
  const filas = [["Versión", c.version ? "v" + c.version : ""], ["Apartado", c.apartado], ["Página", c.pagina], ["Tocaste", c.cosa], ["Aparato", c.aparato],
    ["Navegador", c.navegador], ["Pantalla", c.pantalla], ["Tema", c.tema], ["Fecha", c.fecha]];
  for (const e of c.errores ?? []) filas.push(["Error", e.texto]);
  return filas.filter(([, v]) => v);
}

// Las primeras palabras de lo que se reportó, para un aviso o una lista.
export const resumenDe = (texto, largo = 60) => {
  const t = String(texto ?? "").replace(/\s+/g, " ").trim();
  return t.length > largo ? t.slice(0, largo - 1).trimEnd() + "…" : t;
};

// Los reportes tuyos que quedaron arreglados y todavía no te avisamos. Solo si tu web ya tiene esa versión:
// si el arreglo llega en una más nueva, el aviso espera a que la tengas.
export function arregladosPorAvisar(lista, avisados, version) {
  const ya = new Set(avisados ?? []);
  return lista.filter((r) => r.estado === "arreglado" && !ya.has(r.id) && (!r.arreglado_en || compararVersiones(r.arreglado_en, version) <= 0));
}
