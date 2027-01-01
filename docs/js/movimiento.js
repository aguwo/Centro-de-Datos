// Paso 107: lo que se mueve solo, para cualquier parte de la web.
//
// Las barras de opciones (.segmento, ej. Íconos | Lista | Detalles): el fondo de la elegida se desliza a la nueva
// en vez de apagarse en una y prenderse en otra. Lo hace solo, para todas las que hay y las que se armen después.
import { conResorte } from "./dibujos.js";
import { enLaWeb, zoomDeLaWeb } from "./base.js";

const sinMovimiento = matchMedia("(prefers-reduced-motion: reduce)");

// ---------- El fondo de la opción elegida se desliza ----------
// Cuando en una .segmento un botón pasa a aria-pressed="true" y otro lo deja, una «píldora» con el mismo fondo
// viaja de uno al otro; mientras viaja, el botón nuevo no pinta su fondo (lo pinta la píldora) y al llegar se va.
// Si la barra se rearma entera (botones nuevos), se recuerda dónde estaba la elegida por su nombre (aria-label).
const antes = new Map(); // aria-label de la barra -> dónde estaba su elegido (relativo a la barra)
// Dónde está un botón dentro de su barra, en px de pantalla, desde adentro del borde de la barra (ahí parte la píldora).
const caja = (b, g) => {
  const r = b.getBoundingClientRect(), o = g.getBoundingClientRect(), z = zoomDeLaWeb();
  return { x: r.left - o.left - g.clientLeft * z, y: r.top - o.top - g.clientTop * z, w: r.width, h: r.height };
};

function deslizar(g, desde, b) {
  if (sinMovimiento.matches || !b.offsetParent) return;
  const hasta = caja(b, g), estilo = getComputedStyle(b);
  if (Math.abs(desde.x - hasta.x) < 1 && Math.abs(desde.y - hasta.y) < 1) return;
  g.querySelector(":scope > .pildora")?.remove();
  const p = document.createElement("i");
  p.className = "pildora";
  Object.assign(p.style, { background: estilo.backgroundColor, boxShadow: estilo.boxShadow, borderRadius: estilo.borderRadius, height: enLaWeb(hasta.h) + "px" });
  g.prepend(p);
  b.classList.add("llegando");
  const en = (c) => ({ transform: `translate(${enLaWeb(c.x)}px, ${enLaWeb(c.y)}px)`, width: enLaWeb(c.w) + "px" });
  const a = p.animate([en(desde), en(hasta)],
    { duration: 380, easing: "cubic-bezier(.3, 1.3, .5, 1)" }); // se pasa apenas y vuelve, como un resorte
  a.onfinish = a.oncancel = () => { p.remove(); b.classList.remove("llegando"); };
}

new MutationObserver((cambios) => {
  const llegaron = new Map(); // barra -> { desde, b }
  for (const c of cambios) {
    const g = c.type === "attributes" ? c.target.closest?.(".segmento") : null;
    if (!g) continue;
    if (c.oldValue === "true" && c.target.getAttribute("aria-pressed") !== "true") llegaron.set(g, { ...llegaron.get(g), desde: caja(c.target, g) });
    if (c.oldValue !== "true" && c.target.getAttribute("aria-pressed") === "true") llegaron.set(g, { ...llegaron.get(g), b: c.target });
  }
  for (const c of cambios) for (const n of c.addedNodes ?? []) {
    if (!(n instanceof Element)) continue;
    for (const g of [...(n.matches(".segmento") ? [n] : []), ...n.querySelectorAll(".segmento")]) {
      const b = g.querySelector('[aria-pressed="true"]'), viejo = antes.get(g.ariaLabel);
      if (b && viejo && !llegaron.has(g)) llegaron.set(g, { desde: viejo, b });
    }
  }
  for (const [g, { desde, b }] of llegaron) if (desde && b) deslizar(g, desde, b);
  // Anotar dónde queda cada elegida, para cuando su barra se rearme (solo si alguna barra cambió).
  if (llegaron.size || cambios.some((c) => [...(c.addedNodes ?? [])].some((n) => n instanceof Element && (n.matches(".segmento") || n.querySelector(".segmento"))))) requestAnimationFrame(() => { for (const g of document.querySelectorAll(".segmento[aria-label]")) { const b = g.querySelector('[aria-pressed="true"]'); if (b?.offsetParent) antes.set(g.ariaLabel, caja(b, g)); } });
}).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-pressed"], attributeOldValue: true });

// ---------- Arrastrar con el mouse o el dedo (paso 126) ----------
// arrastrable(cosa, { mover, soltar, desplaza }): hace que algo se pueda agarrar y llevar a otra parte.
//   Con el mouse empieza al moverlo unos px; con el dedo, al dejarlo apretado un momento (así deslizar sigue siendo
//   desplazar la página). Un toque sin arrastrar sigue siendo un clic normal.
//   Con el dedo, apretar y soltar sin moverlo abre su menú (paso 264).
//   mover(p) se llama mientras se arrastra y soltar(p) al soltar. p = { x, y, arriba }: dónde está el puntero y dónde
//   quedaría el borde de arriba de lo agarrado (para que no salte a la punta del puntero).
//   desplaza: la caja con barra que se desplaza sola cuando el puntero se acerca a su borde de arriba o de abajo.
const UMBRAL = 5, ESPERA_DEDO = 350, PARA_MENU = 550, BORDE = 50; // px para que cuente como arrastre; ms apretando con el dedo; px del borde
export function arrastrable(cosa, { mover, soltar, desplaza }) {
  let arrastrando = false;
  cosa.classList.add("arrastrable"); // apretar es levantarla, no abrir su menú (menu.js)
  // Mientras se arrastra con el dedo, la página no se desplaza ni sale el menú de mantener apretado.
  cosa.addEventListener("touchmove", (t) => arrastrando && t.preventDefault(), { passive: false });
  cosa.addEventListener("contextmenu", (e) => e.isTrusted && e.pointerType !== "mouse" && e.preventDefault());
  cosa.addEventListener("pointerdown", (e) => {
    if (e.button > 0) return;
    const inicio = { x: e.clientX, y: e.clientY }, dedo = e.pointerType !== "mouse";
    let listo = false; // ¿ya puede desplazar la caja? (ver abajo)
    const cuando = Date.now();
    let movido = false;
    const agarre = e.clientY - cosa.getBoundingClientRect().top;
    const punto = (m) => ({ x: m.clientX, y: m.clientY, arriba: m.clientY - agarre });
    const empezar = () => { arrastrando = true; cosa.classList.add("moviendo"); document.body.classList.add("arrastrando-algo"); if (dedo) navigator.vibrate?.(12); };
    const espera = dedo && setTimeout(empezar, ESPERA_DEDO);
    const alMover = (m) => {
      const lejos = Math.hypot(m.clientX - inicio.x, m.clientY - inicio.y) > UMBRAL;
      if (!arrastrando) return lejos && (dedo ? terminar() : empezar()); // con el dedo, moverse antes de tiempo es desplazar
      m.preventDefault();
      movido ||= lejos;
      if (desplaza) {
        // Recién se desplaza después de haber salido de los bordes (si se agarró algo pegado a un borde, no se va solo).
        const r = desplaza.getBoundingClientRect(), arriba = m.clientY < r.top + BORDE, abajo = m.clientY > r.bottom - BORDE;
        if (!arriba && !abajo) listo = true;
        else if (listo) desplaza.scrollTop += arriba ? -12 : 12;
      }
      mover?.(punto(m));
    };
    const terminar = (m) => {
      clearTimeout(espera);
      removeEventListener("pointermove", alMover);
      removeEventListener("pointerup", terminar, true);
      removeEventListener("pointercancel", terminar, true);
      if (!arrastrando) return;
      arrastrando = false;
      cosa.classList.remove("moviendo");
      document.body.classList.remove("arrastrando-algo");
      // El clic que viene después de soltar no cuenta (no abre lo que se arrastró).
      const sinClic = (c) => { c.stopPropagation(); c.preventDefault(); };
      addEventListener("click", sinClic, { capture: true, once: true });
      setTimeout(() => removeEventListener("click", sinClic, { capture: true }), 0);
      const pideMenu = dedo && !movido && m?.type === "pointerup" && Date.now() - cuando >= PARA_MENU;
      if (pideMenu) cosa.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: inicio.x, clientY: inicio.y, button: 2 }));
      soltar?.(m?.type === "pointerup" && !pideMenu ? punto(m) : null); // null: se canceló
    };
    addEventListener("pointermove", alMover);
    addEventListener("pointerup", terminar, true); // en la bajada: un bloque no deja subir su pointerup (directo.js)
    addEventListener("pointercancel", terminar, true); // en la bajada: un bloque no deja subir su pointerup (directo.js)
  });
}
