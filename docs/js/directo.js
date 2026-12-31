// Los bloques propios y los de la web corren aquí mismo, en la página, sin iframe ni hilo aparte. Los que comparte otra persona
// siguen en la caja aislada (caja.js). No es una muralla: el código de un bloque directo corre con la sesión de su dueño, que
// así lo decidió. Lo de aquí es para que se porte igual que en la caja y no moleste al resto de la web:
//   - Usa el mismo dibujante y el mismo `centro` (caja-marco.js), con la conversación de siempre por MessageChannel: cada
//     respuesta llega copiada y en su propia tarea, así que un bloque no cambia los datos de la web por error.
//   - Dibuja en un shadow DOM: sus estilos no salen y los de la web no entran. Lo que medía la ventana de la caja (@media por
//     ancho, vw) mide el ancho del bloque.
//   - Al cerrarlo no hay hilo que cortar: se sueltan sus relojes, sus cuadros y sus oyentes, y `centro` deja de contestar.
//   - Un ciclo sin fin congela la pestaña entera. Antes de entrar al código del bloque se deja una marca y al salir se borra: si
//     sigue ahí, se quedó pegado, y ese código no se abre solo de nuevo.
import { abrirCaja, BASE, MANDA } from "./caja.js";
import { hilo, marco } from "./caja-marco.js";
import { TOPES } from "./caja-reglas.js";

// ---------- La marca del que se pega ----------
// Va por código (no por bloque): una copia o la vista previa del mismo también se pegaría, y uno corregido ya es otro.
// En localStorage: la pestaña congelada se cierra, y en la nueva hay que acordarse. El valor cambia en cada entrada.
const enEquipo = (f) => { try { return f(localStorage); } catch { return null; } };
const huella = (t) => { let a = 5381, b = 52711; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const llave = (codigo) => "bloque-corriendo:" + huella(codigo);
/** ¿Quedó corriendo la última vez? Otra pestaña puede estar usándolo justo ahora: se pega solo si un segundo después sigue igual. */
export async function seQuedoPegado(codigo) {
  const k = llave(codigo), leer = () => enEquipo((s) => s.getItem(k)), antes = leer();
  if (!antes) return false;
  await new Promise((ok) => setTimeout(ok, 1000));
  return leer() === antes;
}
/** Para el que estaba abierto cuando la página se cayó sin decir cuál fue. */
export const marcarPegado = (codigo) => enEquipo((s) => s.setItem(llave(codigo), "se-cayo"));
export const olvidarPegado = (codigo) => enEquipo((s) => s.removeItem(llave(codigo)));

const esta = Math.random().toString(36).slice(2);
let entradas = 0, adentro = null; // adentro: el que tiene la marca puesta
const salidas = new MessageChannel();
salidas.port1.onmessage = ({ data }) => { if (data === entradas) soltarMarca(); };
function soltarMarca() { const k = adentro; adentro = null; if (k) enEquipo((s) => s.removeItem(k)); }
if (typeof addEventListener === "function") addEventListener("pagehide", soltarMarca); // salir bien de la página no es quedarse pegado (uno pegado no llega hasta aquí)
// Corre f con la marca puesta. Se borra en la tarea siguiente: para entonces ya corrió lo que siguió a los «await» de centro. Lo que
// sigue a una espera del navegador (ej. un Blob) no pasa por aquí: de eso queda la marca de siempre, la de programados.js.
function conMarca(k, f) {
  if (adentro !== k) { soltarMarca(); adentro = k; }
  entradas++;
  enEquipo((s) => s.setItem(k, esta + entradas));
  try { return f(); } finally { salidas.port2.postMessage(entradas); }
}

// ---------- El hilo de mentira ----------
// Lo que dentro de un Worker no existía sigue sin existir: un bloque que lo use no serviría al compartirlo.
const NO_HAY = ("window document parent top frames opener fetch XMLHttpRequest WebSocket WebSocketStream EventSource WebTransport importScripts Worker SharedWorker BroadcastChannel " +
  "localStorage sessionStorage indexedDB caches cookieStore FontFace RTCPeerConnection Notification GPU alert confirm prompt open close print history postMessage").split(" ");
const vivos = new Set();
let cuantos = 0;
// Una promesa rechazada que el bloque no atendió: es una falla suya, no de la web. Va antes que reportes.js.
if (typeof addEventListener === "function") addEventListener("unhandledrejection", (e) => {
  for (const v of vivos) if (v.suyos.has(e.reason) || String(e.reason?.stack ?? "").includes(v.archivo)) { e.preventDefault(); e.stopImmediatePropagation(); return v.fallo(e.reason); }
}, true);

function hiloAqui({ codigo, variables, menos, familia }) {
  const { port1: aqui, port2: alla } = new MessageChannel(), k = llave(codigo);
  const w = { onmessage: null, onerror: null, postMessage: (m, pasar = []) => aqui.postMessage(m, pasar), terminate };
  const oyentes = [], relojes = new Set(), cuadros = new Set(), letras = [];
  const yo = { archivo: `bloque-directo-${++cuantos}-.js`, suyos: new WeakSet(), fallo: () => {} };
  let vivo = true;
  function terminate() {
    if (!vivo) return;
    vivo = false; vivos.delete(yo);
    aqui.close(); alla.close();
    for (const r of relojes) { clearTimeout(r); clearInterval(r); }
    for (const c of cuadros) cancelAnimationFrame(c);
    for (const l of letras) document.fonts.delete(l);
  }
  const correr = (f) => { if (vivo) conMarca(k, () => { try { f(); } catch (e) { yo.fallo(e); } }); };
  aqui.onmessage = (e) => { if (vivo) w.onmessage?.(e); };
  alla.onmessage = (e) => correr(() => { for (const f of oyentes) f(e); });

  Object.assign(yo, {
    postMessage: (m, pasar = []) => { if (vivo) alla.postMessage(m, pasar); },
    addEventListener: (t, f) => { if (t === "message") oyentes.push(f); },
    requestAnimationFrame: (f) => { if (!vivo) return 0; const c = requestAnimationFrame((t) => { cuadros.delete(c); correr(() => f(t)); }); cuadros.add(c); return c; },
    FontFace: function (nombre, bytes) { return new FontFace(familia(nombre), bytes); },
    fonts: { add: (l) => { if (vivo) { letras.push(l); document.fonts.add(l); } } },
    traer: (p) => new Promise((bien, mal) => p.then((x) => correr(() => bien(x)), (e) => correr(() => mal(e)))), // lo que espera de centro vuelve con la marca puesta
    suyo: (e) => { yo.suyos.add(e); return e; },
    // En un lienzo la letra se nombra en x.font: se cambia ahí por el nombre que tiene en la página.
    alContexto: (x) => {
      const de = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(x), "font");
      Object.defineProperty(x, "font", { configurable: true, get: () => de.get.call(x), set: (v) => de.set.call(x, w.conSusLetras(String(v))) });
      return x;
    },
  });
  hilo(variables, menos, yo);
  vivos.add(yo);

  const reloj = (poner, unaVez) => (f, ms, ...con) => {
    if (!vivo) return 0;
    const r = poner(() => { if (unaVez) relojes.delete(r); correr(() => f(...con)); }, ms);
    relojes.add(r);
    return r;
  };
  const quitar = (r) => { relojes.delete(r); clearTimeout(r); };
  const suyo = {
    centro: yo.centro, setTimeout: reloj(setTimeout.bind(window), true), setInterval: reloj(setInterval.bind(window)), clearTimeout: quitar, clearInterval: quitar,
    requestAnimationFrame: (f) => yo.requestAnimationFrame(f), cancelAnimationFrame: (c) => { cuadros.delete(c); cancelAnimationFrame(c); },
    addEventListener() {}, removeEventListener() {},
  };
  suyo.self = suyo.globalThis = suyo;
  const nombres = [...Object.keys(suyo), ...NO_HAY];
  // En su propia tarea, como partía el hilo. La función de adentro deja que el bloque use cualquiera de esos nombres para lo suyo.
  setTimeout(() => {
    if (!vivo) return;
    let f;
    try { f = new Function(...nombres, `return (async () => { "use strict";\n${codigo}\n})();\n//# sourceURL=${yo.archivo}`); } catch (e) { return w.onerror?.({ message: e.message }); }
    correr(() => { f(...Object.keys(suyo).map((n) => suyo[n])).catch(yo.fallo); });
  });
  return w;
}

// ---------- Donde se dibuja ----------
// <html> y <body> de verdad adentro de la sombra: el CSS de un bloque que los nombra sigue sirviendo.
const AFUERA = `:host{display:block!important;height:auto!important;min-height:${TOPES.alto[0]}px;max-height:${TOPES.alto[1]}px;overflow:hidden!important;contain:content!important;container:bloque/inline-size!important}
html{all:initial;display:block;visibility:inherit;pointer-events:inherit}`;

// «(max-width:370px)» → el ancho del bloque. Devuelve [condición del bloque, lo demás] por cada alternativa, o null si no mira el ancho.
export function mediaDelBloque(texto) {
  if (!/width/i.test(texto) || /device-width/i.test(texto)) return null;
  const partes = [];
  for (const una of texto.split(",")) {
    const x = una.trim().replace(/^only\s+/i, "");
    if (!/width/i.test(x)) { partes.push(["(min-width:0px)", x]); continue; }
    const ys = x.split(/\s+and\s+/i).filter((y) => !/^(screen|all)$/i.test(y)), mide = ys.filter((y) => /width/i.test(y));
    if (mide.some((y) => !/^(not\s*)?\(.*\)$/is.test(y))) return null;
    partes.push([mide.join(" and "), ys.filter((y) => !/width/i.test(y)).join(" and ")]);
  }
  return partes;
}

function crearDirecto(foto) {
  let f, dibujante, oscuro = false;
  const mio = ++cuantos, familia = (n) => `bloque${mio}-${n}`;
  return {
    crear(estilo) {
      oscuro = estilo.oscuro;
      f = document.createElement("div");
      f.attachShadow({ mode: "open" });
      return f;
    },
    partir(puerto, datos) {
      const sombra = f.shadowRoot, html = document.createElement("html"), cuerpo = document.createElement("body"), raiz = document.createElement("div"), estilo = document.createElement("style");
      raiz.id = "bloque"; raiz.style.display = "flow-root";
      estilo.textContent = `@layer c${crypto.randomUUID()}{${MANDA}}${AFUERA}${BASE}`;
      cuerpo.append(raiz); html.append(cuerpo); sombra.append(estilo, html);
      const conSusLetras = (t) => datos.letras.reduce((x, n) => x.replace(new RegExp(`(^|[\\s,"'])${n}(?=$|[\\s,"'])`, "gi"), (_, antes) => antes + familia(n)), t);
      dibujante = marco(TOPES, {
        sombra, html, familia, media: mediaDelBloque, foto,
        hilo: (codigo, variables, menos) => Object.assign(hiloAqui({ codigo, variables, menos, familia }), { conSusLetras }),
        cuidar: (dibujar) => conMarca(llave(datos.codigo), dibujar),
        // vw medía el ancho de la caja. El modo claro u oscuro es el de la web, que puede no ser el del equipo.
        medidas: (css) => css.replace(/(\d)[sld]?vw\b/gi, "$1cqw").replace(/\(\s*prefers-color-scheme\s*:\s*(dark|light)\s*\)/gi, (_, x) => ((x.toLowerCase() === "dark") === oscuro ? "(min-color:0)" : "(max-color:0)")),
        cambioElTema: (ahora) => { const cambio = ahora !== oscuro; oscuro = ahora; return cambio; },
        // Dentro de una sombra @property no vale: se anota en la página, salvo que la web ya use ese nombre.
        propiedad: ({ name, syntax, inherits, initialValue }) => {
          if (getComputedStyle(document.documentElement).getPropertyValue(name)) return;
          try { CSS.registerProperty({ name, syntax, inherits, ...(initialValue != null && { initialValue }) }); } catch { /* ya estaba */ }
        },
      });
      // Lo que pasa adentro es del bloque, como en un iframe: escribir en un campo no dispara los atajos de la web.
      const parar = (e) => e.stopPropagation(), escribe = (x) => x.matches?.("input, textarea, select");
      for (const t of ["keyup", "keypress", "beforeinput", "input", "change", "paste", "cut", "copy", "click", "dblclick", "mousedown", "mouseup", "pointerdown", "pointerup", "touchstart", "touchmove", "touchend", "dragstart"]) sombra.addEventListener(t, parar, { passive: true });
      sombra.addEventListener("keydown", (e) => { if (escribe(e.target) || !(e.ctrlKey || e.metaKey || e.altKey || e.key === "Escape")) e.stopPropagation(); });
      dibujante.partir(puerto, datos);
    },
    cerrar: () => dibujante?.soltar(),
  };
}

/** Lo mismo que abrirCaja, pero en esta página. */
export const abrirDirecto = (donde, o) => abrirCaja(donde, o, crearDirecto(o.foto));
