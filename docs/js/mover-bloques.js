// Paso 251 (Fase 1, B2b): mover y estirar los bloques de una página mientras la editas. Las cuentas (adónde cae,
// cuánto mide) están en grilla.js; aquí, el puntero y el dibujo.
// - Arrastrar: con el mouse, apenas se mueve; con el dedo, después de mantenerlo 220 ms quieto (antes, desliza la
//   página como siempre). Sale una copia que sigue al puntero y el bloque queda como hueco, que se corre a donde
//   caería; los demás se acomodan solos (la grilla fluye). Al soltar se guarda el orden nuevo, una sola vez.
// - Estirar: desde la esquina de abajo a la derecha, de a celdas, con el tamaño (o el mínimo de su forma) al lado.
// Mientras tanto la página no se redibuja (ocupado()): solo se mueven los bloques que ya están.
// Pointer Events, no el arrastrar y soltar de HTML5 (que no anda con el dedo).
import { el, enLaWeb } from "./base.js";
import { conViaje } from "./editar.js";
import { medidaEn, mejorLugar, estirar, cambioDeTamano, sinAltoIgual, ALTO_MAXIMO } from "./grilla.js";
import { MINIMO } from "./resumenes.js";
import { FORMAS } from "./galeria-formas.js";

const UMBRAL = 5; // px que hay que mover el mouse para que cuente como arrastre
const MANTENER = 220; // ms con el dedo quieto antes de levantar un bloque
const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// La grilla tal como se ve: cuántas columnas tiene y cuánto mide un paso de celda (en px de pantalla).
export function rejilla(cuerpo) {
  const r = cuerpo.getBoundingClientRect(), cs = getComputedStyle(cuerpo);
  const cols = cs.gridTemplateColumns.split(" ").filter(Boolean).length || 1;
  const escala = r.width / (cuerpo.offsetWidth || r.width || 1);
  const gap = (parseFloat(cs.columnGap) || 0) * escala, fila = (parseFloat(cs.gridAutoRows) || 120) * escala;
  return { r, cols, paso: { x: (r.width + gap) / cols, y: fila + (parseFloat(cs.rowGap) || 0) * escala } };
}
// Pone x antes de aqui (null: al final). Con moveBefore un iframe sigue andando; donde no existe se recarga y su bloque se abre de nuevo (caja.js).
export function ponerAntes(caja, x, aqui) {
  if (caja.moveBefore && caja.isConnected && x.isConnected) caja.moveBefore(x, aqui); else caja.insertBefore(x, aqui);
}
// Lo que se desliza (para avanzar solo cerca de un borde mientras arrastras).
export function deslizable(x) {
  for (let p = x.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if ((o === "auto" || o === "scroll") && p.scrollHeight > p.clientHeight) return p;
  }
  return document.scrollingElement;
}

// cuerpo: la grilla (.cuerpo-pagina). Sus bloques son los hijos .grupo-carpeta con data-i (su lugar en la lista).
// activo(): si se está editando. seccionDe(i): la receta del bloque i. Guardan: mover(orden, i) con el orden nuevo
// (los data-i, de arriba abajo; i es el que se movió) y tamano(i, cambio).
// redibujar: cuando se suelta sin cambio o se cancela (el navegador corta el gesto, o Esc). Mientras se arrastra no se
// redibuja (pagina.js mira ocupado), así que también trae lo que haya cambiado afuera y devuelve el orden de antes.
export function hacerMovibles(cuerpo, { activo, seccionDe, mover, tamano, redibujar }) {
  let ocupado = false, alzado = false;
  const bloqueDe = (t) => { const b = t.closest?.(".grupo-carpeta"); return b?.parentElement === cuerpo ? b : null; };

  // Con el dedo, una vez levantado el bloque la página no se desliza (touchmove tiene que poder cancelarse).
  cuerpo.addEventListener("touchmove", (e) => { if (alzado && e.cancelable) e.preventDefault(); }, { passive: false });

  cuerpo.addEventListener("pointerdown", (e) => {
    if (!activo() || ocupado || e.button > 0) return;
    const esquina = e.target.closest(".esquina-bloque");
    const bloque = bloqueDe(e.target);
    if (!bloque) return;
    if (esquina) return estirarDesde(e, bloque);
    if (e.target.closest("button, input, select, textarea, a, [contenteditable]")) return;
    levantarDesde(e, bloque);
  });

  function levantarDesde(e, bloque) {
    const dedo = e.pointerType === "touch", inicio = { x: e.clientX, y: e.clientY };
    let puntero = inicio, fantasma = null, cuadro = 0, espera = 0;
    const orden = [...cuerpo.querySelectorAll(":scope > .grupo-carpeta:not([hidden])")]; // los de otra parte no se ven ni se corren
    const desde = orden.indexOf(bloque);
    let aqui = desde;

    const empezar = () => {
      ocupado = true; alzado = dedo;
      if (dedo) navigator.vibrate?.(8);
      const r = bloque.getBoundingClientRect();
      fantasma = bloque.cloneNode(true);
      fantasma.classList.add("fantasma", "bloque-alzado");
      fantasma.removeAttribute("data-clave");
      for (const f of fantasma.querySelectorAll(".caja-bloque")) f.remove(); // copiado sale vacío: el de verdad se ve en el hueco
      fantasma.inert = true;
      Object.assign(fantasma.style, { left: enLaWeb(r.left) + "px", top: enLaWeb(r.top) + "px", width: enLaWeb(r.width) + "px", height: enLaWeb(r.height) + "px" });
      document.body.append(fantasma);
      bloque.classList.add("bloque-hueco");
      cuerpo.classList.add("arrastrando");
      cuadro = requestAnimationFrame(seguir);
    };
    // Cada cuadro: la copia sigue al puntero, el hueco va a donde caería y, cerca de un borde, la página avanza.
    const seguir = () => {
      fantasma.style.translate = `${enLaWeb(puntero.x - inicio.x)}px ${enLaWeb(puntero.y - inicio.y)}px`;
      const caja = deslizable(cuerpo), alto = caja === document.scrollingElement ? innerHeight : caja.getBoundingClientRect().bottom;
      const arriba = caja === document.scrollingElement ? 0 : caja.getBoundingClientRect().top, borde = 60;
      if (puntero.y < arriba + borde) caja.scrollTop -= (arriba + borde - puntero.y) / 4;
      else if (puntero.y > alto - borde) caja.scrollTop += (puntero.y - alto + borde) / 4;
      const g = rejilla(cuerpo), f = fantasma.getBoundingClientRect();
      const punto = { x: (f.left - g.r.left) / g.paso.x, y: (f.top - g.r.top) / g.paso.y };
      const medidas = orden.map((b) => { const m = medidaEn(g.cols, seccionDe(Number(b.dataset.i))); return { w: m.w, h: b.filas ?? m.h }; });
      const j = mejorLugar(medidas, aqui, punto, g.cols);
      if (j !== aqui) {
        conViaje(cuerpo, () => {
          orden.splice(j, 0, ...orden.splice(aqui, 1));
          ponerAntes(cuerpo, bloque, orden[j + 1] ?? orden[j - 1].nextSibling);
        });
        aqui = j;
      }
      cuadro = requestAnimationFrame(seguir);
    };
    const moverse = (m) => {
      if (m.pointerId !== e.pointerId) return;
      puntero = { x: m.clientX, y: m.clientY };
      const lejos = Math.hypot(puntero.x - inicio.x, puntero.y - inicio.y) > UMBRAL;
      if (!fantasma && lejos) { if (dedo) terminar(); else empezar(); } // con el dedo, moverse antes de tiempo es deslizar
    };
    const terminar = (fin) => {
      if (fin?.pointerId !== undefined && fin.pointerId !== e.pointerId) return;
      clearTimeout(espera);
      removeEventListener("pointermove", moverse);
      removeEventListener("pointerup", terminar);
      removeEventListener("pointercancel", terminar);
      removeEventListener("keydown", tecla, true);
      if (!fantasma) return;
      cancelAnimationFrame(cuadro);
      const cancelado = fin?.type === "pointercancel" || fin?.type === "keydown";
      alzado = false;
      const listo = () => {
        fantasma.remove();
        bloque.classList.remove("bloque-hueco");
        cuerpo.classList.remove("arrastrando");
        ocupado = false;
        if (aqui !== desde && !cancelado) mover(orden.map((b) => Number(b.dataset.i)), Number(bloque.dataset.i));
        else redibujar();
      };
      if (quieto() || cancelado) return listo();
      // La copia aterriza en el hueco y recién ahí se guarda.
      const de = fantasma.getBoundingClientRect(), a = bloque.getBoundingClientRect();
      const [tx, ty] = fantasma.style.translate.split(" ").map((v) => parseFloat(v) || 0);
      fantasma.animate([{ translate: `${tx}px ${ty}px` }, { translate: `${tx + enLaWeb(a.left - de.left)}px ${ty + enLaWeb(a.top - de.top)}px`, transform: "none" }],
        { duration: 200, easing: "cubic-bezier(.22,.8,.24,1)", fill: "forwards" }).finished.then(listo, listo);
    };
    // Esc suelta el bloque donde estaba.
    const tecla = (k) => { if (k.key === "Escape" && fantasma) { k.preventDefault(); k.stopPropagation(); terminar(k); } };
    if (dedo) espera = setTimeout(empezar, MANTENER);
    addEventListener("keydown", tecla, true);
    addEventListener("pointermove", moverse);
    addEventListener("pointerup", terminar);
    addEventListener("pointercancel", terminar);
  }

  function estirarDesde(e, bloque) {
    e.preventDefault();
    e.stopPropagation();
    const i = Number(bloque.dataset.i), s = seccionDe(i), g = rejilla(cuerpo), suya = medidaEn(g.cols, s);
    const antes = { w: suya.w, h: Math.min(ALTO_MAXIMO, bloque.filas ?? suya.h) };
    const medida = el("span", { className: "medida", role: "status" });
    let ahora = antes;
    ocupado = true; alzado = true;
    bloque.classList.add("estirando");
    bloque.append(medida);
    const decir = (m) => (medida.textContent = m.corto ? `${FORMAS[s.como]?.nombre ?? "Este"}: mínimo ${MINIMO[s.como]} de ancho` : `${m.w} × ${bloque.filas ?? m.h}`);
    bloque.alEstirar = antes.h;
    decir(antes);
    const moverse = (m) => {
      if (m.pointerId !== e.pointerId) return;
      const nuevo = estirar(antes, (m.clientX - e.clientX) / g.paso.x, (m.clientY - e.clientY) / g.paso.y, g.cols, s.como);
      if (nuevo.w === ahora.w && nuevo.h === ahora.h) return decir(nuevo);
      ahora = nuevo;
      bloque.style.gridColumn = `span ${nuevo.w}`;
      if (bloque.acomodar) bloque.acomodar((bloque.alEstirar = nuevo.h)); else bloque.style.gridRow = `span ${nuevo.h}`; // uno programado nunca baja de su contenido
      decir(nuevo);
    };
    const soltar = (fin) => {
      if (fin.pointerId !== e.pointerId) return;
      removeEventListener("pointermove", moverse);
      removeEventListener("pointerup", soltar);
      removeEventListener("pointercancel", soltar);
      medida.remove();
      bloque.classList.remove("estirando");
      ocupado = false; alzado = false;
      if (fin.type === "pointerup" && (ahora.w !== antes.w || ahora.h !== antes.h)) return tamano(i, sinAltoIgual(s, cambioDeTamano(s, ahora, g.cols), ahora.h === antes.h));
      bloque.style.gridColumn = bloque.style.gridRow = "";
      redibujar();
    };
    addEventListener("pointermove", moverse);
    addEventListener("pointerup", soltar);
    addEventListener("pointercancel", soltar);
  }

  return { ocupado: () => ocupado };
}
