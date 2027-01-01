// El selector de las pestañas y subpáginas de una página, como bloque programado (docs/bloques/selector-paginas.js): se le puede
// pedir un cambio a la IA como a cualquier otro. Aquí queda lo que no se ve: cuál está elegida, la dirección, el contenido que
// entra de lado, el dedo y las flechas. bloques.js sigue debajo: sus tarjetas salen si el bloque está apagado o falla.
//
// Hay un solo selector por familia (la página de la que cuelgan todas) y viaja con uno de una página a otra: es el mismo
// elemento, así el fondo se desliza también cuando la elegida es otra página.
//   selector:<página>  [{ programado, de }]   la copia que se cambió con la IA; sin fila, el de la web
import { el, db, datos, escribir } from "./base.js";
import { icono } from "./dibujos.js";
import { menuEn } from "./menu.js";
import { piezasDe } from "./vidrio.js";
import { ponerAntes } from "./mover-bloques.js";
import { selectorDeBloques, SUAVE, quieto } from "./bloques.js";
import { tarjetaProgramada, PROGRAMADOS, deLaWeb } from "./programados.js";
import { SELECTOR } from "./vista-carpeta.js";
import { filasPara } from "./grilla.js";
import { bloques } from "./bloques-datos.js";
import { cambiadores } from "./menu-bloque.js";
import { raizDe } from "./subpaginas.js";

const llaveDe = (raiz) => "selector:" + raiz;
const elegido = (raiz) => {
  const id = datos.disposiciones.get(llaveDe(raiz))?.[0]?.programado, b = bloques.todos.get(id);
  return b && !b.archivado ? id : SELECTOR;
};

// Pedir un cambio, volver al original… cambian el bloque de toda la familia, no el de una página.
cambiadores.push((clave, sale, entra) => {
  const raiz = sale === SELECTOR ? raizDe(clave) : [...datos.disposiciones].find(([k, v]) => k.startsWith("selector:") && v?.[0]?.programado === sale)?.[0].slice(9);
  if (!raiz) return null;
  const llave = llaveDe(raiz), fila = [{ programado: entra.programado, de: SELECTOR }];
  return entra.programado === SELECTOR ? escribir(db.from("disposiciones").delete().eq("apartado", llave), () => datos.disposiciones.delete(llave))
    : escribir(db.from("disposiciones").upsert({ apartado: llave, columnas: fila }, { onConflict: "owner_id,apartado" }), () => datos.disposiciones.set(llave, fila));
});

// ---------- El movimiento del contenido ----------
const salir = (xs, lado) => xs.flatMap((x) => {
  const piezas = x.matches(".grupo-carpeta") ? [] : piezasDe(x), como = { duration: 140, easing: "ease-in", fill: "forwards" }, lejos = `translateX(${-lado * 32}px)`;
  if (!piezas.length) return [x.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: lejos }], como)];
  return [x.animate([{ transform: "none" }, { transform: lejos }], como), ...piezas.map((v) => v.animate({ opacity: [1, 0] }, como))]; // vidrio.js
});
export function entrar(xs, lado) {
  if (quieto()) return;
  // Los bloques de una página, uno tras otro (el selector no entra: se queda en su lugar).
  const sueltos = xs.filter((x) => x.matches(".grupo-carpeta"));
  sueltos.forEach((x, n) => x.animate([{ opacity: 0, transform: `translate(${lado * 48}px, 14px) scale(.985)` }, { opacity: 1, transform: "none" }], { duration: 460, delay: 40 + n * 45, easing: SUAVE, fill: "backwards" }));
  for (const x of xs) {
    if (sueltos.includes(x)) continue;
    const piezas = piezasDe(x), nada = piezas.length ? {} : { opacity: 0 }; // si trae piezas, el fundido es de ellas (vidrio.js)
    x.animate([{ ...nada, transform: `translateX(${lado * 48}px)` }, { transform: "none" }], { duration: 420, easing: SUAVE });
    piezas.forEach((v, n) =>
      v.animate([{ opacity: 0, transform: "translateY(14px) scale(.985)" }, { opacity: 1, transform: "none" }], { duration: 460, delay: 40 + n * 45, easing: SUAVE, fill: "backwards" }));
  }
}
/** Saca xs de lado y, cuando ya casi no se ven, hace el cambio. */
export function cambiarDeLado(xs, lado, hacer) {
  if (quieto()) return hacer();
  const van = salir(xs, lado);
  setTimeout(() => { hacer(); setTimeout(() => van.forEach((a) => a.cancel()), 250); }, 130);
}

// ---------- El selector de una familia ----------
const vistas = new Map(), instancias = new Set();
let ultima = null; // la que está a la vista: la usa también el boceto de un cambio
const deColor = (c) => { const v = /^var\((--[\w-]+)\)$/.exec(c ?? "")?.[1]; return v ? getComputedStyle(document.documentElement).getPropertyValue(v).trim() : c ?? null; };
function comoPaginas(grupos, marcada, refDe) {
  const iconos = {};
  return { paginas: grupos.map(({ clave, b }) => {
    const r = b.resumen?.() ?? {};
    if (b.icono) iconos[b.icono] ??= icono(b.icono).innerHTML;
    return { ref: refDe(clave), nombre: b.bloque, icono: b.icono ?? null, color: deColor(b.color), dato: r.dato ?? "", detalle: r.detalle ?? "", avance: r.avance ?? null, aqui: clave === marcada };
  }), iconos };
}
/** El mismo bloque, solo para mirarlo (la galería de páginas): cuales() da las marcas de sus partes, la primera elegida. */
export const fuenteDeMuestra = (cuales) => async () => ({ ...await deLaWeb(SELECTOR)(), permisos: ["leer:paginas"], alFormulario() {},
  servicios: { "leer:paginas": async () => { const bs = cuales(); return comoPaginas(bs.map((b, i) => ({ clave: i, b })), 0, (i) => "p" + (i + 1)); } } });
function crearVista(raiz) {
  const nodo = el("div", { className: "selector-vivo" }), refs = new Map();
  let tarjeta = null, listo = false;
  const refDe = (clave) => { if (!refs.has(clave)) refs.set(clave, "p" + (refs.size + 1)); return refs.get(clave); };
  const sombra = () => nodo.querySelector(".caja-bloque")?.shadowRoot;
  const v = { nodo, raiz, grupos: [], marcada: null, mostrada: null, y: null, yo: null,
    /** Lo que recibe el bloque con centro.paginas(). */
    dar: () => comoPaginas(v.grupos, v.marcada, refDe),
    // El orden es el que se ve: si la IA lo cambió o dejó algunas afuera, el dedo y las flechas lo siguen.
    orden() {
      const claves = new Map([...refs].map(([clave, ref]) => ["ir:" + ref, clave]));
      const vistas = listo ? [...sombra()?.querySelectorAll('[data-formulario^="ir:"]') ?? []].map((x) => claves.get(x.dataset.formulario)).filter((c) => v.grupos.some((g) => g.clave === c)) : [];
      return vistas.includes(v.marcada) ? [...new Set(vistas)] : v.grupos.map((g) => g.clave);
    },
    lado: (de, a) => { const o = v.orden(), i = o.indexOf(de), j = o.indexOf(a); return i < 0 || j >= i ? 1 : -1; },
    marcar(clave) { v.marcada = clave; tarjeta?.actualizar(); },
    pintar() { nodo.parentElement?.classList.toggle("con-bloque", listo); },
    enfocada: () => !!sombra()?.activeElement,
    enfocar() { sombra()?.querySelector(`[data-formulario="ir:${refDe(v.marcada)}"]`)?.focus({ preventScroll: true }); },
    poner({ cambiar, bloque }) {
      const id = elegido(raiz);
      if (tarjeta?.id !== id) {
        tarjeta?.desmontar();
        listo = false;
        tarjeta = tarjetaProgramada(id, "selector:" + raiz, { verPaginas: v.dar, irA: (ref) => v.yo?.elegir([...refs].find(([, r]) => r === ref)?.[0]),
          alMostrar: () => { listo = true; v.pintar(); }, alFallar: () => { listo = false; v.pintar(); } });
        tarjeta.seccion.classList.remove("grupo-carpeta"); // en una página, el bloque es el de afuera (bloqueSelector)
        nodo.replaceChildren(tarjeta.seccion);
      }
      tarjeta.actualizar({ carpeta: datos.nodo.has(raiz) ? raiz : null, clave: raiz, cambiar: cambiar ? () => cambiar(id) : null, de: id === SELECTOR ? null : SELECTOR, ...bloque });
      if (!tarjeta.corre()) listo = false; // apagado: las de siempre
      v.pintar();
    },
    opciones: () => tarjeta?.opciones() ?? [],
    acciones: () => tarjeta?.acciones() ?? {},
    // Fija o Lienzo: ahí no se edita con íconos, así que el menú va entero.
    clicDerecho: (e, entero) => (entero ? menuEn(e, tarjeta?.opciones() ?? []) : tarjeta?.alClicDerecho(e)),
    // Se cerró la sesión: nada de esa cuenta queda dibujado.
    soltar() { tarjeta?.desmontar(); tarjeta = null; listo = false; v.pintar(); Object.assign(v, { grupos: [], marcada: null, mostrada: null }); },
  };
  return v;
}
/** ¿El cambio que se está pidiendo es del selector (el de la web o tu copia)? */
export const esDelSelector = (b) => !!b && (b.deLaWeb === SELECTOR || (!!b.id && [...datos.disposiciones].some(([k, v]) => k.startsWith("selector:") && v?.[0]?.programado === b.id)));
/** Las páginas del selector que se está viendo, para el boceto de un cambio. */
export const paginasALaVista = () => ultima?.dar() ?? { paginas: [], iconos: {} };
const seVe = (x) => x.isConnected && !x.closest(".oculto, [hidden]");
document.addEventListener("apartado", () => { for (const i of instancias) i.hueco.isConnected ? i.tomar() : instancias.delete(i); });
document.addEventListener("cuenta", ({ detail }) => { if (!detail) { ultima = null; for (const v of vistas.values()) v.soltar(); } });
document.addEventListener("bloques", () => { for (const i of instancias) if (seVe(i.hueco)) i.tomar(); });

/**
 * Lo mismo que selectorDeBloques (bloques.js), con el bloque a la vista. grupos: [{ clave, b, grilla o ir }].
 * bloque: { mover, quitar }, lo que se le puede hacer si es un bloque de la página. contenido(): lo que se mueve de lado al pasar a otra página. cambiar(id): abre «Pedir un cambio» de ese bloque.
 */
export function selectorDePaginas(id, grupos, { raiz, alElegir, pedida, nombre, contenido = () => [], cambiar, bloque } = {}) {
  const vista = vistas.get(raiz) ?? vistas.set(raiz, crearVista(raiz)).get(raiz);
  let turno = 0, pendiente = false;
  const indice = (clave) => grupos.findIndex((g) => g.clave === clave), aLaVista = () => contenido().filter((x) => x?.offsetWidth);
  const base = selectorDeBloques(id, grupos, { pedida, nombre, alIr: (g) => aOtraPagina(g), alDedo: (paso) => vecino(paso),
    alElegir: (i, lado, solo) => { vista.mostrada = grupos[i].clave; vista.marcar(grupos[i].clave); alElegir?.(i, lado, solo); } });
  const hueco = el("div", { className: "hueco-selector" }, base.selector);
  hueco.addEventListener("contextmenu", (e) => { e.stopPropagation(); vista.clicDerecho(e, bloque?.entero()); });

  function aOtraPagina(g) {
    const mio = ++turno, estaba = location.hash, lado = vista.lado(vista.mostrada, g.clave);
    vista.y = hueco.getBoundingClientRect().top;
    vista.marcar(g.clave); // el fondo parte al tiro, mientras el contenido sale
    cambiarDeLado(aLaVista(), lado, () => { if (mio === turno && location.hash === estaba) g.ir(); }); // si entretanto fuiste a otra parte, manda eso
  }
  const vecino = (paso) => {
    if (!hueco.isConnected) { const i = base.actual() + paso; if (grupos[i]) base.ir(i); return; } // lo quitaste de la página: el dedo sigue sirviendo
    const o = vista.orden(), clave = o[o.indexOf(vista.marcada) + paso]; if (clave && vista.yo === yo) yo.elegir(clave); };
  const yo = { hueco, tomar,
    elegir(clave) {
      const i = indice(clave);
      if (i < 0) return;
      if (grupos[i].ir) return aOtraPagina(grupos[i]);
      turno++; // si iba saliendo hacia otra página, manda esta
      if (i === base.actual()) return vista.marcar(clave);
      base.ir(i, false, false, vista.lado(vista.mostrada, clave));
    } };
  // Al final del turno: para entonces ya se sabe qué pestaña pide la dirección.
  function tomar() {
    if (pendiente) return;
    pendiente = true;
    queueMicrotask(() => { pendiente = false; if (seVe(hueco)) ponerAqui(); });
  }
  function ponerAqui() {
    const { nodo } = vista, clave = grupos[base.actual()].clave, viene = vista.mostrada, foco = vista.enfocada();
    if (nodo.parentElement !== hueco) {
      ponerAntes(hueco, nodo, null);
      nodo.offsetWidth; // parte desde como estaba: si no, el fondo saltaría en vez de deslizarse
    }
    Object.assign(vista, { grupos, yo, marcada: clave });
    ultima = vista;
    vista.poner({ cambiar, bloque });
    if (foco) vista.enfocar();
    if (!viene || viene === clave || !vista.grupos.some((g) => g.clave === viene)) { vista.mostrada = clave; vista.y = null; return; }
    const dy = vista.y === null ? 0 : vista.y - hueco.getBoundingClientRect().top;
    if (Math.abs(dy) > 1 && Math.abs(dy) < 300 && !quieto()) nodo.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 420, easing: SUAVE });
    entrar(aLaVista(), vista.lado(viene, clave));
    vista.mostrada = clave; vista.y = null;
  }
  instancias.add(yo);
  return { ...base, selector: hueco, opciones: vista.opciones, acciones: vista.acciones,
    /** Las mismas tarjetas como un menú, para cuando el selector no está en la página. */
    menu: () => grupos.map((g, i) => ({ texto: g.b.bloque, marcado: i === base.actual(), hacer: () => base.ir(i) })),
    redibujar() { base.redibujar(); tomar(); },
    vecino,
    abrir(cual) { base.abrir(cual, (clave) => (vista.mostrada && vista.mostrada !== clave ? vista.lado(vista.mostrada, clave) : undefined)); tomar(); },
  };
}

/**
 * El selector como un bloque más de la página: la tarjeta que se mueve, se estira, se viste y se quita. Por dentro lleva el de
 * la familia, que viaja de una página a otra. Tiene lo mismo que una tarjetaProgramada (programados.js).
 */
export function bloqueSelector() {
  const titulo = el("h4"), dibujo = el("div", { className: "dibujo-bloque" }), seccion = el("section", { className: "grupo-carpeta programado bloque-selector" }, titulo, dibujo);
  let selector = null, minimo = 1;
  const px = (x) => parseFloat(x) || 0;
  // Lo que mide por su contenido: sin el alto que le diste, que las tarjetas llenan (--alto-bloque).
  const natural = () => {
    const c = getComputedStyle(seccion), puesto = seccion.style.getPropertyValue("--alto-bloque");
    seccion.style.removeProperty("--alto-bloque");
    const alto = dibujo.firstElementChild?.offsetHeight ?? 0;
    if (puesto) seccion.style.setProperty("--alto-bloque", puesto);
    const h = getComputedStyle(titulo), conTitulo = h.display !== "none" && h.position !== "absolute" ? titulo.offsetHeight + px(c.rowGap) : 0;
    return alto + conTitulo + px(c.paddingTop) + px(c.paddingBottom) + px(c.borderTopWidth) + px(c.borderBottomWidth);
  };
  function llenar() {
    const estirado = seccion.parentElement?.matches(".libre") || minimo > 1;
    seccion.classList.toggle("apretado", !!seccion.offsetHeight && natural() > seccion.offsetHeight + 1);
    estirado && dibujo.clientHeight ? seccion.style.setProperty("--alto-bloque", dibujo.clientHeight + "px") : seccion.style.removeProperty("--alto-bloque");
  }
  Object.assign(seccion, {
    altoDelContenido: natural,
    acomodar(alMenos = minimo) {
      const grilla = seccion.parentElement;
      seccion.classList.remove("arriba");
      if (grilla?.matches(".libre")) { llenar(); return void grilla.dispatchEvent(new CustomEvent("alto-de-bloque")); }
      if (!grilla?.matches(".cuerpo-pagina") || !seccion.offsetHeight) return;
      const g = getComputedStyle(grilla), alto = natural();
      seccion.filas = filasPara(alto, { fila: px(g.gridAutoRows) || 120, gap: px(g.rowGap), minimo: alMenos });
      // Arriba y a todo el ancho mide justo lo suyo, sin el aire que sobra de la fila.
      const justo = alMenos <= 1 && seccion === grilla.firstElementChild && seccion.dataset.ancho === "4" && !grilla.matches(".editando-pagina");
      seccion.classList.toggle("arriba", justo);
      seccion.style.gridRow = `span ${justo ? 1 : seccion.filas}`;
      llenar();
    },
    conMinimo(n) { minimo = n; seccion.style.gridColumn = ""; seccion.acomodar(); },
    delBloque: () => [],
  });
  // En el cuadro que sigue: acomodar cambia lo mismo que se está midiendo.
  let espera = 0;
  const mide = new ResizeObserver(() => { espera ||= requestAnimationFrame(() => { espera = 0; if (seccion.isConnected) seccion.acomodar(seccion.classList.contains("estirando") ? seccion.alEstirar : undefined); }); });
  mide.observe(dibujo); mide.observe(seccion);
  return { id: SELECTOR, seccion, opciones: () => selector?.opciones() ?? [], acciones: () => ({ ...selector?.acciones(), unico: true }),
    actualizar({ de, apodo }) {
      selector = de;
      if (dibujo.firstChild !== de.selector) { dibujo.replaceChildren(de.selector); mide.observe(de.selector); }
      const nombre = apodo ?? PROGRAMADOS[SELECTOR].nombre;
      if (titulo.textContent !== nombre) titulo.textContent = seccion.ariaLabel = nombre;
    },
    desmontar() { mide.disconnect(); seccion.remove(); } };
}
