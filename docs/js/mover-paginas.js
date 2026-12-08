// Paso 252: ordenar las páginas de la barra arrastrándolas, y dejar en ella una carpeta de Archivos.
// - Con el mouse, apenas se mueve. Con el dedo, después de mantenerlo 220 ms quieto (antes, desliza la barra como
//   siempre); si lo levantas sin moverte (o sigues apretando, en Android), sale su menú.
// - Una copia chica sigue al puntero y una línea muestra dónde caería (no sale si quedaría donde está). Lejos de la
//   barra o con Esc, no pasa nada.
// La barra es vertical en el computador y horizontal en el teléfono. Mientras arrastras no se rearma (ocupado()).
// Pointer Events, igual que los bloques de una página (mover-bloques.js).
import { el, enLaWeb } from "./base.js";

export const CARPETA_ARRASTRADA = "application/x-martita-carpeta"; // la pone Archivos al arrastrar una carpeta
const UMBRAL = 5; // px que hay que mover el mouse para que cuente como arrastre
const MANTENER = 220; // ms con el dedo quieto antes de levantar una página
const PARA_MENU = 450; // ms apretando sin moverse para que soltar abra el menú
const LEJOS = 80; // px fuera de la barra: ahí ya no se suelta en ella

// mover(id, lugar): lugar cuenta sin la página que se mueve. menu(id, punto). alTerminar(): se soltó (haya o no cambio).
// recibir(id, lugar): llegó una carpeta de Archivos.
export function hacerOrdenables(dock, { mover, menu, recibir, alTerminar }) {
  let ocupado = false, alzado = false, enGesto = null;
  const botones = () => [...dock.querySelectorAll("[data-pagina]")];
  const vertical = () => getComputedStyle(dock).flexDirection === "column";
  const cerca = ({ x, y }) => {
    const r = dock.getBoundingClientRect();
    return x > r.left - LEJOS && x < r.right + LEJOS && y > r.top - LEJOS && y < r.bottom + LEJOS;
  };
  // Cuántas quedan antes del puntero: entre cuáles caería.
  const huecoEn = (p) => botones().filter((b) => {
    const r = b.getBoundingClientRect();
    return vertical() ? p.y > r.top + r.height / 2 : p.x > r.left + r.width / 2;
  }).length;

  const linea = el("div", { className: "linea-paginas", ariaHidden: "true", hidden: true });
  document.body.append(linea);
  function marcar(hueco) {
    const bs = botones();
    linea.hidden = hueco === null || !bs.length;
    if (linea.hidden) return;
    const v = vertical(), r = (bs[hueco] ?? bs.at(-1)).getBoundingClientRect();
    const en = v ? (hueco < bs.length ? r.top - 1 : r.bottom + 1) : hueco < bs.length ? r.left - 2 : r.right + 2;
    // Dentro de lo que se ve de la lista (si está deslizada, no se dibuja encima de Ajustes).
    const caja = (v ? bs[0].parentElement : dock).getBoundingClientRect();
    const tope = (x, a, b) => Math.max(a, Math.min(x, b));
    linea.dataset.eje = v ? "vertical" : "horizontal";
    Object.assign(linea.style, v
      ? { left: enLaWeb(r.left + 4) + "px", top: enLaWeb(tope(en, caja.top, caja.bottom)) + "px", width: enLaWeb(r.width - 8) + "px", height: "" }
      : { left: enLaWeb(tope(en, caja.left, caja.right)) + "px", top: enLaWeb(r.top + 6) + "px", height: enLaWeb(r.height - 12) + "px", width: "" });
  }
  // Cerca de un borde de la lista, avanza sola.
  function avanzar(p) {
    const v = vertical(), caja = v ? dock.querySelector(".paginas-barra") : dock;
    if (!caja) return;
    const r = caja.getBoundingClientRect(), borde = 36;
    const d = v ? (p.y < r.top + borde ? p.y - r.top - borde : p.y > r.bottom - borde ? p.y - r.bottom + borde : 0)
      : (p.x < r.left + borde ? p.x - r.left - borde : p.x > r.right - borde ? p.x - r.right + borde : 0);
    if (d) caja[v ? "scrollTop" : "scrollLeft"] += d / 5;
  }
  // El toque que termina un arrastre no abre la página.
  function tragarClic() {
    const tragar = (e) => { e.preventDefault(); e.stopPropagation(); };
    addEventListener("click", tragar, { capture: true, once: true });
    setTimeout(() => removeEventListener("click", tragar, true), 80);
  }

  // Con el dedo, una vez levantada la página la barra no se desliza (touchmove tiene que poder cancelarse).
  dock.addEventListener("touchmove", (e) => { if (alzado && e.cancelable) e.preventDefault(); }, { passive: false });
  // Android manda contextmenu con el dedo apretado: sin haberse movido, es el menú; arrastrando, nada.
  dock.addEventListener("contextmenu", (e) => {
    if (!enGesto) return;
    e.preventDefault();
    e.stopPropagation();
    enGesto(e);
  }, true);

  dock.addEventListener("pointerdown", (e) => {
    const boton = e.target.closest("[data-pagina]");
    if (!boton || ocupado || e.button > 0) return;
    const id = boton.dataset.pagina, dedo = e.pointerType !== "mouse", inicio = { x: e.clientX, y: e.clientY }, cuando = Date.now();
    let puntero = inicio, copia = null, cuadro = 0, espera = 0, movido = false;
    const desde = botones().indexOf(boton);
    // El lugar donde quedaría, o null si no cambia nada o está lejos.
    const lugar = () => {
      if (!movido || !cerca(puntero)) return null;
      const h = huecoEn(puntero), l = h > desde ? h - 1 : h;
      return l === desde ? null : { hueco: h, lugar: l };
    };
    const empezar = () => {
      ocupado = true; alzado = dedo;
      if (dedo) navigator.vibrate?.(8);
      copia = el("div", { className: "copia-pagina vidrio", ariaHidden: "true" },
        boton.querySelector(".icono").cloneNode(true), el("span", { textContent: boton.title }));
      if (boton.style.getPropertyValue("--c")) copia.style.setProperty("--c", boton.style.getPropertyValue("--c"));
      document.body.append(copia);
      boton.classList.add("pagina-levantada");
      dock.classList.add("ordenando");
      cuadro = requestAnimationFrame(seguir);
    };
    const seguir = () => {
      copia.style.left = enLaWeb(puntero.x) + "px";
      copia.style.top = enLaWeb(puntero.y) + "px";
      if (movido && cerca(puntero)) avanzar(puntero);
      marcar(lugar()?.hueco ?? null);
      cuadro = requestAnimationFrame(seguir);
    };
    const moverse = (m) => {
      if (m.pointerId !== e.pointerId) return;
      puntero = { x: m.clientX, y: m.clientY };
      if (movido || Math.hypot(puntero.x - inicio.x, puntero.y - inicio.y) <= UMBRAL) return;
      if (dedo && !copia) return terminar(); // moverse antes de tiempo es deslizar
      movido = true;
      if (!copia) empezar();
    };
    const terminar = (fin) => {
      if (fin?.pointerId !== undefined && fin.type !== "contextmenu" && fin.pointerId !== e.pointerId) return;
      clearTimeout(espera);
      enGesto = null;
      removeEventListener("pointermove", moverse);
      removeEventListener("pointerup", terminar);
      removeEventListener("pointercancel", terminar);
      removeEventListener("keydown", tecla, true);
      const pideMenu = dedo && !movido && (fin?.type === "contextmenu" || (copia && fin?.type === "pointerup" && Date.now() - cuando >= PARA_MENU));
      const donde = fin?.type === "pointerup" ? (puntero = { x: fin.clientX, y: fin.clientY }, lugar()) : null;
      if (copia) {
        cancelAnimationFrame(cuadro);
        copia.remove();
        boton.classList.remove("pagina-levantada");
        dock.classList.remove("ordenando");
        marcar(null);
      }
      // Con el dedo, un toque un poco largo sigue siendo un toque: el clic se traga solo si hubo arrastre o menú.
      // Con Esc el botón sigue apretado: el clic que hay que tragar sale recién al soltarlo.
      if (fin?.type === "keydown") addEventListener("pointerup", tragarClic, { capture: true, once: true });
      else if (movido || pideMenu) tragarClic();
      const estaba = !!copia;
      ocupado = false; alzado = false;
      if (donde) mover(id, donde.lugar);
      else if (pideMenu) menu(id, { clientX: inicio.x, clientY: inicio.y });
      if (estaba) alTerminar();
    };
    const tecla = (k) => { if (k.key === "Escape" && copia) { k.preventDefault(); k.stopPropagation(); movido = true; terminar(k); } };
    if (dedo) {
      enGesto = (m) => { if (!movido) terminar(m); };
      espera = setTimeout(empezar, MANTENER);
    }
    addEventListener("keydown", tecla, true);
    addEventListener("pointermove", moverse);
    addEventListener("pointerup", terminar);
    addEventListener("pointercancel", terminar);
  });

  // ---- Una carpeta de Archivos (arrastrar y soltar del navegador: solo con mouse) ----
  const soltarArchivos = () => { dock.classList.remove("recibe", "por-arrastre"); marcar(null); };
  // Con la barra escondida (retraída, «Se esconde sola» o la del teléfono), sale al llevar la carpeta a su borde:
  // durante este arrastre no llegan los eventos de puntero que normalmente la asoman.
  addEventListener("dragover", (e) => {
    if (!e.dataTransfer.types.includes(CARPETA_ARRASTRADA)) return;
    if (vertical() ? e.clientX < 40 : e.clientY > innerHeight - 60) dock.classList.add("por-arrastre");
    else if (!cerca({ x: e.clientX, y: e.clientY })) dock.classList.remove("por-arrastre");
  });
  dock.addEventListener("dragover", (e) => {
    if (!e.dataTransfer.types.includes(CARPETA_ARRASTRADA)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    dock.classList.add("recibe");
    marcar(huecoEn({ x: e.clientX, y: e.clientY }));
  });
  dock.addEventListener("dragleave", (e) => { if (!dock.contains(e.relatedTarget)) { dock.classList.remove("recibe"); marcar(null); } });
  addEventListener("dragend", soltarArchivos);
  dock.addEventListener("drop", (e) => {
    const id = e.dataTransfer.getData(CARPETA_ARRASTRADA);
    if (!id) return;
    e.preventDefault();
    const hueco = huecoEn({ x: e.clientX, y: e.clientY }), antes = botones().findIndex((b) => b.dataset.pagina === id);
    soltarArchivos();
    recibir(id, antes >= 0 && hueco > antes ? hueco - 1 : hueco);
  });

  return { ocupado: () => ocupado };
}
