// Los bloques de un apartado (paso 70): se ve uno a la vez y se cambia con un selector de tarjetas.
// Cada tarjeta muestra el nombre del bloque, un dato de hoy y un anillo de avance; la marcada lleva un fondo que se desliza.
// Al cambiar, el bloque viejo se va hacia un lado y el nuevo entra desde el otro, con sus ventanas una tras otra.
// En el teléfono también se cambia deslizando el dedo. El que elegiste queda guardado (en este navegador).
//
// Se usa desde widgets.js con los grupos de un apartado: [{ b: la marca del bloque, grilla: su elemento }].
// La marca (apartados.js) es { bloque, icono, color, resumen }; resumen() devuelve { dato, detalle, avance (0 a 1) }.
import { piezasDe } from "./vidrio.js";
import { el } from "./base.js";
import { icono, anillo } from "./dibujos.js";
import { enDireccion } from "./subpaginas-datos.js";

export const SUAVE = "cubic-bezier(.22, 1, .36, 1)";
export const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** f(1 o -1) al deslizar el dedo de lado sobre x. */
export function alDeslizar(x, f) {
  let x0 = null, y0 = null;
  // En una página fija del celular, deslizar de lado pasa de ventana, no de pestaña.
  // Se escucha al bajar: un bloque programado no deja subir sus toques. Lo que ya se desliza de lado (una tabla, un tablero) manda.
  const deLado = (e) => e.composedPath().some((y) => y instanceof Element && y !== x && x.contains(y.getRootNode().host ?? y) && (y.matches("input, textarea, select") || (y.scrollWidth > y.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(y).overflowX))));
  x.addEventListener("touchstart", (e) => { x0 = null; if (e.touches.length > 1 || x.closest('[data-tipo="fija"], .marco-pagina.lienzo') || e.target.closest?.(".marco-pagina.lienzo") || deLado(e)) return; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true, capture: true });
  x.addEventListener("touchend", (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) f(-Math.sign(dx));
  }, { capture: true });
}
// alElegir(i, lado, solo): para quien no usa las grillas (una página con partes) o quiere saberlo; solo: no la tocó nadie, la pidió la dirección.
// Un grupo con ir() es otra página (una subpágina): su tarjeta lleva a ella. pedida: el nombre de la que pide la dirección, que manda
// sobre la última que miraste.
export function selectorDeBloques(id, grupos, { alElegir, alIr = (g) => g.ir(), alDedo, pedida = null, nombre = "Bloques" } = {}) {
  const guardado = "bloque:" + id;
  const leer = () => { try { return localStorage.getItem(guardado); } catch { return null; } };
  const aqui = (f) => grupos.findIndex((g) => !g.ir && f(g.b)), primera = Math.max(0, aqui(() => true));
  let actual = [aqui((b) => pedida && enDireccion(b.bloque) === pedida), aqui((b) => b.bloque === leer())].find((i) => i >= 0) ?? primera;

  const tarjetas = grupos.map((g, i) => {
    const t = el("button", { className: "tarjeta-bloque", role: "tab", onclick: () => ir(i) });
    t.style.setProperty("--c", g.b.color ?? "var(--acento)");
    return t;
  });
  const fondo = el("span", { className: "fondo-bloque", ariaHidden: "true" });
  const selector = el("div", { className: "selector-bloques", role: "tablist", ariaLabel: nombre,
    onkeydown: (e) => { const n = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!n) return;
      e.preventDefault();
      const desde = tarjetas.indexOf(document.activeElement), i = ((desde < 0 ? actual : desde) + n + grupos.length) % grupos.length;
      if (grupos[i].ir || i === actual) tarjetas[i].focus(); else ir(i, true); // a otra página se va con Enter, no de pasada
    } },
  fondo, ...tarjetas);
  selector.classList.toggle("muchas", grupos.length > 4);
  const escena = el("div", { className: "escena-bloques" }, ...grupos.filter((g) => !g.ir).map((g) => g.grilla));
  grupos.forEach((g, i) => { if (g.grilla) g.grilla.hidden = i !== actual; });

  // El fondo de la tarjeta marcada viaja hasta la nueva (se mide al dibujar, porque el ancho cambia con la ventana).
  const moverFondo = () => {
    const t = tarjetas[actual];
    if (!t.offsetWidth) return;
    fondo.style.width = t.offsetWidth + "px";
    fondo.style.height = t.offsetHeight + "px";
    fondo.style.transform = `translate(${t.offsetLeft}px, ${t.offsetTop}px)`;
    fondo.style.setProperty("--c", grupos[actual].b.color ?? "var(--acento)");
  };
  new ResizeObserver(moverFondo).observe(selector);
  marcar();

  function ir(i, enfocar, solo = false, lado = i > actual ? 1 : -1) {
    if (i === actual) return;
    if (grupos[i].ir) return alIr(grupos[i]);
    const viejo = grupos[actual].grilla, nuevo = grupos[i].grilla;
    actual = i;
    try { localStorage.setItem(guardado, grupos[i].b.bloque); } catch {}
    marcar();
    alElegir?.(i, lado, solo);
    if (enfocar) tarjetas[i].focus();
    if (quieto()) { viejo.hidden = true; nuevo.hidden = false; return; }
    // El viejo sale rápido hacia el lado contrario; el nuevo entra deslizándose y sus ventanas suben una tras otra.
    viejo.getAnimations().forEach((x) => x.finish());
    // El fundido va en cada ventana, no en la grilla que las envuelve (vidrio.js).
    const salen = piezasDe(viejo);
    for (const v of salen) v.animate({ opacity: [1, 0] }, { duration: 140, easing: "ease-in" });
    viejo.animate([{ transform: "none" }, { ...(!salen.length && { opacity: 0 }), transform: `translateX(${-lado * 32}px)` }], { duration: 140, easing: "ease-in" })
      .finished.then(() => { if (grupos[actual].grilla !== viejo) viejo.hidden = true; });
    setTimeout(() => {
      if (grupos[actual].grilla !== nuevo) return;
      grupos.forEach((g) => { if (g.grilla) g.grilla.hidden = g.grilla !== nuevo; });
      const entran = piezasDe(nuevo);
      nuevo.animate([{ ...(!entran.length && { opacity: 0 }), transform: `translateX(${lado * 48}px)` }, { transform: "none" }], { duration: 420, easing: SUAVE });
      entran.forEach((v, n) =>
        v.animate([{ opacity: 0, transform: "translateY(14px) scale(.985)" }, { opacity: 1, transform: "none" }], { duration: 460, delay: 40 + n * 45, easing: SUAVE, fill: "backwards" }));
    }, 130);
  }

  // Deslizar el dedo de lado (en el teléfono) pasa al bloque de al lado.
  const vecino = (paso) => { const i = actual + paso; if (grupos[i]) ir(i); };
  alDeslizar(escena, (paso) => (alDedo ?? vecino)(paso)); // alDedo: el orden de quien dibuja las tarjetas (selector-paginas.js)

  // El bloque elegido le da su color a todo lo de adentro (--color-bloque; estilos.css lo aclara en modo oscuro).
  function marcar() {
    tarjetas.forEach((t, i) => { t.ariaSelected = String(i === actual); t.tabIndex = i === actual ? 0 : -1; });
    escena.style.setProperty("--color-bloque", grupos[actual].b.color ?? "var(--acento)");
    moverFondo();
  }

  // Al llegar datos: cada tarjeta con su dato de hoy y su anillo.
  function redibujar() {
    grupos.forEach((g, i) => tarjetas[i].replaceChildren(...contenidoDeTarjeta(g.b)));
    marcar();
  }
  const pestana = () => enDireccion(grupos[actual].b.bloque);
  const abrir = (cual, haciaDonde) => { const i = aqui((b) => enDireccion(b.bloque) === cual); if (i >= 0) ir(i, false, true, haciaDonde?.(grupos[i].clave)); };
  return { selector, escena, redibujar, actual: () => actual, ir, vecino, pestana, abrir };
}

// Lo que va dentro de la tarjeta de un bloque: marca de agua, insignia, nombre, dato, detalle y anillo.
function contenidoDeTarjeta(b) {
  const r = b.resumen?.() ?? {};
  return [el("span", { className: "marca-agua", ariaHidden: "true" }, icono(b.icono)),
    el("span", { className: "insignia" }, icono(b.icono)),
    el("span", { className: "texto-bloque" }, el("b", { textContent: b.bloque }),
      el("span", { className: "dato-bloque", textContent: r.dato ?? "" }), el("small", { textContent: r.detalle ?? "" })),
    r.avance === undefined ? "" : anillo(r.avance)];
}

// Paso 213: el menú de bloques (Ajustes). En el PC, una lista a la izquierda (ícono, nombre y un detalle) y a la
// derecha solo el bloque elegido, en una columna, con su título. En el teléfono (hasta 700 px) primero se ve la lista
// y al tocar uno su página, con «‹ Ajustes» para volver (la clase en-pagina; estilos.css). El elegido queda guardado
// (en este navegador), como en el selector de tarjetas.
export function menuDeBloques(a, grupos) {
  const guardado = "bloque:" + a.id;
  const leer = () => { try { return localStorage.getItem(guardado); } catch { return null; } };
  // Sin nada guardado, abre el bloque marcado con inicio: true (en Ajustes, Apariencia: lo que más se cambia).
  const guardadoAhi = grupos.findIndex((g) => g.b.bloque === leer());
  let actual = guardadoAhi >= 0 ? guardadoAhi : Math.max(0, grupos.findIndex((g) => g.b.inicio));

  const opciones = grupos.map((g, i) => el("button", { type: "button", className: "opcion-menu", onclick: () => ir(i) }));
  const lista = el("nav", { className: "lista-menu vidrio", ariaLabel: a.nombre }, ...opciones);
  const titulo = el("h2", { className: "titulo-pagina sobre-foto" });
  const volver = el("button", { type: "button", className: "volver-menu sobre-foto", onclick: () => {
    menu.classList.remove("en-pagina");
    opciones[actual].focus();
  } }, "‹ " + a.nombre);
  const pagina = el("div", { className: "pagina-menu" }, volver, titulo, ...grupos.map((g) => g.grilla));
  const menu = el("div", { className: "menu-bloques" }, lista, pagina);

  function ir(i) {
    const otro = i !== actual;
    actual = i;
    try { localStorage.setItem(guardado, grupos[i].b.bloque); } catch {}
    marcar();
    menu.classList.add("en-pagina");
    menu.closest(".con-widgets")?.scrollTo({ top: 0 });
    pagina.scrollTo({ top: 0 }); // paso 214: en el PC la que se desplaza es la página, no Ajustes entero
    if (otro && !quieto()) grupos[i].grilla.querySelectorAll(".ventana").forEach((v, n) =>
      v.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 380, delay: n * 45, easing: SUAVE, fill: "backwards" }));
  }
  function marcar() {
    opciones.forEach((o, i) => o.setAttribute("aria-current", i === actual ? "page" : "false"));
    grupos.forEach((g, i) => { g.grilla.hidden = i !== actual; });
    titulo.replaceChildren(icono(grupos[actual].b.icono), grupos[actual].b.bloque);
  }
  // Al llegar datos: cada opción con su detalle de ahora (ej. tu @usuario o el nombre de tu asistente).
  function redibujar() {
    grupos.forEach((g, i) => {
      const r = g.b.resumen?.() ?? {};
      opciones[i].replaceChildren(el("span", { className: "insignia-menu" }, icono(g.b.icono)),
        el("span", { className: "texto-menu" }, el("b", { textContent: g.b.bloque }), r.detalle ? el("small", { textContent: r.detalle }) : ""));
    });
    marcar();
  }
  marcar();
  // Paso 215: abrir un grupo desde otra parte (ej. el aviso «Arreglado en vX» abre Ajustes → Reportes):
  // document.dispatchEvent(new CustomEvent("bloque", { detail: { apartado: "ajustes", bloque: "Reportes" } })).
  document.addEventListener("bloque", ({ detail }) => {
    const i = detail.apartado === a.id ? grupos.findIndex((g) => g.b.bloque === detail.bloque) : -1;
    if (i >= 0) ir(i);
  });
  return { menu, redibujar };
}
