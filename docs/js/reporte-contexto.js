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

// Lo que la web agrega sola a un reporte, para mostrarlo antes de enviar: [etiqueta, valor] (nunca tus datos).
export function filasDelContexto(c) {
  const filas = [["Versión", c.version ? "v" + c.version : ""], ["Apartado", c.apartado], ["Navegador", c.navegador], ["Pantalla", c.pantalla], ["Tema", c.tema]];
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
