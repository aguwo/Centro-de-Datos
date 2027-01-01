// Paso 103: el menú del clic derecho (o de dejar el dedo apretado en el celular), para cualquier parte de la web.
// opciones = [{ texto, icono?, atajo?, marcado?, peligro?, hacer }, { texto, sub: [opciones] }, "-", ...]: "-" es una rayita;
// marcado (true/false) la vuelve una opción con ✓ (la elegida); peligro la pinta de rojo; sub abre otra lista en el
// mismo menú, con «‹» para volver (paso 264); lo que sea falso (ej. una opción que no aplica) se salta.
// Sale donde se hizo clic, sin salirse de la pantalla. Se maneja con las flechas y Enter, y se cierra al elegir,
// con Esc o tocando fuera; al cerrarse, el foco vuelve a donde estaba.
import { el, enLaWeb } from "./base.js";
import { icono } from "./dibujos.js";
import { preferencia, cambiar, ZOOMS } from "./apariencia.js";

// Lo que va al pie de todo menú de clic derecho (o de dedo apretado): «Reportar esto». Lo pone reportes.js.
let alPie = () => null;
export const sumarAlMenu = (f) => { alPie = f; };

// sinPie: solo esas opciones, sin «Reportar esto».
export function menuEn(e, opciones, { sinPie = false } = {}) {
  e.preventDefault();
  const pie = !sinPie && e.type === "contextmenu" && alPie(e);
  if (pie) opciones = [...opciones, "-", pie];
  if (!opciones.some((o) => o && o !== "-" && !o.rotulo)) return; // nada que ofrecer: ni una caja vacía
  document.querySelector(".menu-contextual")?.remove();
  const antes = document.activeElement;
  const m = el("div", { className: "menu-contextual vidrio", role: "menu" });
  m.dataset.teclas = "";
  // Paso 222: una ventana modal (la ficha) está en la capa de arriba del navegador y deja todo lo demás inerte: un menú
  // en <body> quedaba detrás y sin poder tocarse. Ahí va dentro de la ventana y como popover, que se dibuja encima de ella.
  const ventana = e.target?.closest?.("dialog[open]");
  if (ventana && m.showPopover) { m.popover = "manual"; ventana.append(m); m.showPopover(); ventana.addEventListener("close", () => cerrar(), { once: true }); }
  else document.body.append(m);

  // Con el teclado (tecla Menú o Shift+F10) no hay mouse: sale junto a lo que tiene el foco.
  const r = e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : (({ left, bottom }) => ({ x: left + 16, y: bottom }))(e.target.getBoundingClientRect());
  const ubicar = () => {
    const { width, height } = m.getBoundingClientRect();
    m.style.left = enLaWeb(Math.max(8, Math.min(r.x, innerWidth - width - 8))) + "px"; // con zoom, se mide en pantalla y se escribe en la web
    m.style.top = enLaWeb(Math.max(8, Math.min(r.y, innerHeight - height - 8))) + "px";
  };
  const botones = () => [...m.querySelectorAll("button")];
  let volver = null; // dentro de una sublista: cómo se vuelve a la de antes
  // Sin rayitas al principio, al final ni dos seguidas.
  const limpias = (xs) => xs.filter(Boolean).filter((o, i, ys) => o !== "-" || (i > 0 && i < ys.length - 1 && ys[i + 1] !== "-"));
  const boton = (o, lista) => {
    if (o.rotulo) return el("b", { className: "rotulo-menu", textContent: o.rotulo });
    const b = el("button", { type: "button", role: o.marcado === undefined ? "menuitem" : "menuitemradio", ariaChecked: o.marcado === undefined ? null : String(!!o.marcado),
      className: o.peligro ? "peligro" : o.sub ? "con-sub" : "", onclick: () => { if (o.sub) return abrirSub(o, lista); cerrar(); o.hacer(); } },
    o.icono ? icono(o.icono) : "", el("span", { textContent: o.texto }), o.atajo ? el("kbd", { textContent: o.atajo }) : "");
    if (o.sub) b.ariaHasPopup = "menu";
    return b;
  };
  const pintar = (lista, ...arriba) => {
    m.replaceChildren(...arriba, ...limpias(lista).map((o) => (o === "-" ? el("hr") : boton(o, lista))));
    ubicar();
  };
  function abrirSub(o, lista) {
    const antesDeSub = volver;
    volver = () => {
      volver = antesDeSub;
      pintar(lista);
      botones().find((b) => b.querySelector("span")?.textContent === o.texto)?.focus();
    };
    pintar(o.sub, el("button", { type: "button", role: "menuitem", className: "volver-menu", ariaLabel: `Volver (${o.texto})`, onclick: () => volver() },
      el("span", { textContent: o.texto })), el("hr"));
    botones()[1]?.focus();
  }
  pintar(opciones);
  botones()[0]?.focus();
  m.onkeydown = (k) => {
    const paso = { ArrowDown: 1, ArrowUp: -1 }[k.key], todos = botones();
    if (paso) { k.preventDefault(); todos[(todos.indexOf(document.activeElement) + paso + todos.length) % todos.length].focus(); }
    if (k.key === "ArrowRight" && document.activeElement.classList.contains("con-sub")) { k.preventDefault(); document.activeElement.click(); }
    if (volver && (k.key === "ArrowLeft" || k.key === "Escape")) { k.preventDefault(); k.stopPropagation(); return volver(); }
    if (k.key === "Escape" || k.key === "Tab") { k.preventDefault(); k.stopPropagation(); cerrar(); antes?.focus?.(); }
  };
  // Tocar una opción con sublista la cambia antes de que llegue este aviso: por eso se mira el camino del toque.
  const fuera = (x) => { if (!x.composedPath().includes(m)) cerrar(); };
  // Un toque dentro de un bloque programado (otro documento) no llega aquí: se nota porque se lleva el foco (paso 329).
  const alBloque = () => { if (document.activeElement?.tagName === "IFRAME") cerrar(); };
  setTimeout(() => { if (m.isConnected) { addEventListener("pointerdown", fuera, true); addEventListener("blur", alBloque); } });
  function cerrar() { m.remove(); removeEventListener("pointerdown", fuera, true); removeEventListener("blur", alBloque); }
}

// ---------- «⋯» (paso 264) ----------
// El botón a la vista de cada cosa: abre el mismo menú que el clic derecho sobre ella. Es un adorno que se toca (va
// dentro de tarjetas que ya son botones); con teclado, el menú sale con Mayús+F10 sobre la cosa.
export const botonMas = () => el("span", { className: "mas-cosa", ariaHidden: "true", title: "Más opciones" });

// ---------- Dejar el dedo apretado (paso 263; desde el 264, en todas partes) ----------
// Mantener el dedo sobre una cosa abre su menú, como el clic derecho. Android ya lo hace solo; iPhone no.
// Si el navegador ya mandó su clic derecho, no se manda otro; si lo mandamos nosotros, el suyo (y el toque al soltar)
// se ignoran, para que salga un solo menú. El toque al soltar se ignora aunque caiga en el menú (sale bajo el dedo): si
// no, elegiría su primera opción. Un toque nuevo ya cuenta.
const ESPERA = 550, TEMBLOR = 10;
// Un data-id a secas no basta (los mensajes del chat y las listas de Ajustes también lo llevan).
const CON_MENU = "[data-nodo], [data-registro], .cuerpo-pagina [data-id], .cuerpo-carpeta [data-id], .cuerpo-carpeta [data-archivo], th[data-col], td[data-col], .nombre-arbol:not(.raiz), button.nodo-grafo";
// Paso 329: y en lo vacío de una página, para «Crear bloque» (tiene que ser el fondo mismo, no algo que va encima).
const FONDO = ".cuerpo-carpeta, .cuerpo-carpeta > .vacio, [data-menu-pagina], .apartado:has([data-menu-pagina]), .marco-pagina, .mundo-pagina, .cuerpo-pagina > .vacio.entero, [data-menu-pagina] :is(.columnas, .columna, .cuerpo-pagina, .franja-bloques), .cuerpo-pagina > .grupo-carpeta, .cuerpo-pagina > .grupo-carpeta > :is(h4, .dibujo-bloque), .programado, .programado > :is(h4, .aviso-bloque, .dibujo-bloque), .aviso-bloque p, .programado .usa-bloque";
// La barra (mover-paginas.js), los bloques en edición y lo que se arrastra (calendario, agenda: movimiento.js)
// tienen su propio dedo apretado.
const SIN_MENU = "input, select, textarea, [contenteditable], .celda-editando, .mas-cosa, #dock, .editando-pagina, .editando, .arrastrable, .caja-bloque";
if (typeof document !== "undefined") {
  let tragar = 0, reloj = null, x0 = 0, y0 = 0;
  const parar = () => { clearTimeout(reloj); reloj = null; };
  const ignorar = (e) => {
    if (Date.now() > tragar || !e.isTrusted) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === "click") tragar = 0; // el toque al soltar ya pasó
  };
  addEventListener("contextmenu", ignorar, true);
  addEventListener("click", ignorar, true);
  addEventListener("click", (e) => {
    const mas = e.target.closest?.(".mas-cosa");
    if (!mas) return;
    e.preventDefault();
    e.stopImmediatePropagation(); // ni abre la cosa ni la elige
    const { left, bottom } = mas.getBoundingClientRect();
    mas.parentElement.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: left, clientY: bottom, button: 2 }));
  }, true);
  addEventListener("dblclick", (e) => { if (e.target.closest?.(".mas-cosa")) e.stopImmediatePropagation(); }, true);
  addEventListener("pointerdown", (e) => {
    tragar = 0;
    parar();
    if (e.pointerType !== "touch" || !e.isPrimary || !(e.target.closest?.(CON_MENU) || e.target.matches?.(FONDO)) || e.target.closest(SIN_MENU)) return;
    x0 = e.clientX; y0 = e.clientY;
    const blanco = e.target;
    reloj = setTimeout(() => {
      reloj = null;
      if (!blanco.isConnected) return;
      blanco.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: x0, clientY: y0, button: 2 }));
      tragar = Date.now() + 10000; // aunque el dedo siga apretado un rato
    }, ESPERA);
  }, true);
  addEventListener("pointermove", (e) => { if (reloj && Math.hypot(e.clientX - x0, e.clientY - y0) > TEMBLOR) parar(); }, true);
  for (const t of ["pointerup", "pointercancel", "contextmenu", "scroll"]) addEventListener(t, (e) => { if (e.isTrusted) parar(); }, true);
}

// Paso 106: clic derecho en cualquier parte que no tenga su propio menú: el zoom de toda la web. Paso 329: en una página, antes
// va lo suyo («Crear bloque»): lo entrega opcionesDePagina de su [data-menu-pagina]. Con el escritorio de lejos, no.
// Con la tecla Menú y nada elegido, el clic llega a <body>: cuenta la página que se ve.
const dePagina = (x) => (x.closest(".escritorio.lejos") ? null : x.closest("[data-menu-pagina]") ?? (x === document.body ? document.querySelector("#pagina:not(.oculto)") : x.closest(".apartado"))?.querySelector("[data-menu-pagina]"))?.opcionesDePagina?.() ?? [];
// Donde sirve el menú del navegador (escribir, un enlace, una imagen o con texto pintado para copiar) se deja ese.
const zoomA = (z) => `${Math.round(z * 100)} %`;
addEventListener("contextmenu", (e) => {
  if (e.defaultPrevented || e.target.closest("input, textarea, select, a, img, [contenteditable]") || String(getSelection())) return;
  const z = preferencia().zoom, i = ZOOMS.indexOf(z), mas = ZOOMS[i + 1], menos = ZOOMS[i - 1];
  menuEn(e, [
    ...dePagina(e.target), "-",
    mas && { texto: `Acercar la web (${zoomA(mas)})`, hacer: () => cambiar({ zoom: mas }) },
    menos && { texto: `Alejar la web (${zoomA(menos)})`, hacer: () => cambiar({ zoom: menos }) },
    ![z, mas, menos].includes(1) && { texto: `Tamaño normal (100 %)`, hacer: () => cambiar({ zoom: 1 }) },
  ]);
});
