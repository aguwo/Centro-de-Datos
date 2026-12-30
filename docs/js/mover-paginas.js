// Las páginas de la barra se arrastran: para ordenarlas, para traer una de la galería (la tarjeta se transforma en su ícono) y
// para dejar en la barra una carpeta de Archivos. Un solo motor para las tres, portado de la maqueta que aprobó Agustín el 30-dic.
// - La copia sigue la mano. La de una tarjeta se encoge según su distancia a la barra, no según el tiempo: si se aleja, crece.
// - Los demás íconos se apartan y abren el hueco donde va a caer. Los lugares se miden una sola vez y sin el hueco: medidos
//   mientras se mueven, el hueco tirita.
// - Con el mouse, apenas se mueve. Con el dedo, después de mantenerlo 220 ms quieto; moverse antes es deslizar. En la barra,
//   levantarlo sin moverlo (o seguir apretando, en Android) abre el menú de la página.
// - Soltar lejos o Esc cancela. Mientras dura, la barra no se rearma (ocupado()): quien la arma espera a alTerminar.
// La barra es una columna en el computador y una fila en el teléfono. Pointer Events, igual que mover-bloques.js.
import { el, enLaWeb, zoomDeLaWeb } from "./base.js";
import { icono } from "./dibujos.js";

export const CARPETA_ARRASTRADA = "application/x-martita-carpeta"; // la pone Archivos al arrastrar una carpeta
const UMBRAL = 5, UMBRAL_DEDO = 8; // px que hay que moverse para que cuente como arrastre
const MANTENER = 220; // ms con el dedo quieto antes de levantarla
const PARA_MENU = 450; // ms apretando sin moverse para que soltar abra el menú; en la galería, para que se aparte
const CERCA = 40; // px hasta donde la barra recibe
const CHIP = 44; // el ícono en que se convierte
const CURVA = "cubic-bezier(.22,.8,.24,1)", REBOTE = "cubic-bezier(.34,1.56,.64,1)";
const quieto = matchMedia("(prefers-reduced-motion: reduce)");
const entre = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const centro = (x) => { const r = x.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };

let dock, hacer, g = null, vuelo = null, trabajando = false; // g: lo que la mano tiene tomado; vuelo: lo que va llegando solo
export const ocupado = () => !!(g || vuelo || trabajando);

const lista = () => dock.querySelector(".paginas-barra");
const lugares = () => [...lista().querySelectorAll("[data-lugar]:not(.ida)")];
const botonDe = (clave) => lista().querySelector(`[data-lugar="${CSS.escape(clave)}"]`);
const acostada = () => getComputedStyle(dock).flexDirection !== "column";
const corrida = () => (acostada() ? lista().scrollLeft : lista().scrollTop) * zoomDeLaWeb();

// ---------- La copia ----------
// Va en la capa de más arriba (popover): la galería es un diálogo y taparía cualquier otra cosa.
function copiar(dibujo, color, tarjeta) {
  const caja = el("div", { className: "vuelo-pagina", ariaHidden: "true", popover: "manual" });
  let ancho = CHIP, alto = CHIP, tar;
  if (tarjeta) {
    ancho = tarjeta.offsetWidth; alto = tarjeta.offsetHeight;
    const k = conSombras(tarjeta);
    k.className = ""; k.inert = true;
    tar = el("div", {}, el("div", { className: "fichas-paginas" }, k));
    tar.style.width = ancho + "px";
    caja.append(tar);
  }
  const chip = el("div", { className: "chip" }, dibujo);
  if (color) chip.style.setProperty("--c", color);
  caja.append(chip);
  document.body.append(caja);
  caja.showPopover?.();
  const mover = (x, y, s, que) => { que.style.transform = `translate(${x}px, ${y}px) scale(${s})`; };
  // t: 0 es la tarjeta entera, 1 es el ícono. El chip nace del tamaño de la tarjeta ya encogida: es una sola cosa que cambia.
  const c = { caja, x: 0, y: 0, t: 1,
    escala: (t) => 1 + (CHIP / (ancho + 20) - 1) * t * t * (3 - 2 * t),
    pon(x, y, t) {
      Object.assign(c, { x, y, t });
      const a = enLaWeb(x), b = enLaWeb(y), s = c.escala(t);
      mover(a - CHIP / 2, b - CHIP / 2, tar ? Math.max(1, s * (Math.min(ancho, alto) + 20) / CHIP) : 1, chip);
      if (!tar) return;
      mover(a - ancho / 2, b - alto / 2, s, tar);
      tar.style.opacity = 1 - entre((t - .7) / .12);
      chip.style.opacity = entre((t - .56) / .14);
    } };
  return c;
}
// cloneNode no copia lo que hay en las sombras, y ahí viven los bloques (directo.js): la tarjeta volaría vacía.
function conSombras(x) {
  const copia = x.cloneNode(true), de = [x, ...x.querySelectorAll("*")], a = [copia, ...copia.querySelectorAll("*")];
  de.forEach((d, i) => {
    if (!d.shadowRoot) return;
    const s = a[i].attachShadow({ mode: "open" });
    s.adoptedStyleSheets = d.shadowRoot.adoptedStyleSheets;
    s.append(...[...d.shadowRoot.childNodes].map((n) => n.cloneNode(true)));
  });
  return copia;
}
// Lleva la copia sola hasta un lugar. Si la mano toma otra cosa antes, termina en el acto.
function volar(c, a, ms, fin) {
  const d = { x: c.x, y: c.y, t: c.t }, dura = quieto.matches ? 0 : ms, ini = performance.now();
  let cuadro;
  c.caja.classList.add("baja");
  const acaba = () => { cancelAnimationFrame(cuadro); c.caja.remove(); vuelo = null; fin?.(); hacer.alTerminar(); };
  vuelo = { acaba };
  const paso = (h) => {
    const k = dura ? entre((h - ini) / dura) : 1, q = 1 - (1 - k) ** 3;
    c.pon(d.x + (a.x - d.x) * q, d.y + (a.y - d.y) * q, d.t + (a.t - d.t) * q);
    if (k < 1) cuadro = requestAnimationFrame(paso); else acaba();
  };
  paso(ini);
}
// Los demás se corren: se mide antes, se cambia, y cada uno viaja desde donde estaba.
function correr(cambio) {
  const todos = () => [...lugares(), dock.querySelector(".mas-pagina")], clave = (b) => b.dataset.lugar ?? "mas";
  const era = new Map(todos().map((b) => [clave(b), b.getBoundingClientRect()]));
  for (const b of todos()) for (const a of b.getAnimations()) if (a.id === "corre") a.cancel();
  cambio();
  if (quieto.matches) return;
  for (const b of todos()) {
    const o = era.get(clave(b)), n = b.getBoundingClientRect();
    if (!o) continue;
    const x = enLaWeb(o.left - n.left), y = enLaWeb(o.top - n.top);
    if (Math.abs(x) + Math.abs(y) >= 1) b.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }], { duration: 200, easing: CURVA, id: "corre" });
  }
}

// ---------- El hueco ----------
const nuevoHueco = (dibujo, titulo) => el("button", { className: "hueco", tabIndex: -1, ariaHidden: "true" }, dibujo, el("span", { className: "etiqueta", textContent: titulo }));
// Hasta dónde llega cada lugar, medido sin el hueco y sin la que se mueve.
function medir(ida) {
  const estaba = ida?.classList.contains("ida");
  ida?.classList.add("ida");
  const fines = lugares().map((b) => { const r = b.getBoundingClientRect(); return (acostada() ? r.right : r.bottom) + corrida(); });
  if (!estaba) ida?.classList.remove("ida");
  return fines;
}
const lugarEn = (x) => { const p = (acostada() ? x.x : x.y) + corrida(); return x.fines.filter((f) => f < p).length; };
function abrir(x, lugar) {
  if (lugar === x.lugar) return;
  x.lugar = lugar;
  correr(() => {
    x.hueco.remove();
    if (x.deTarjeta) x.ida?.classList.toggle("ida", lugar !== null); // la que ya tenías se muda de lugar: nunca se ven dos
    if (lugar !== null) lista().insertBefore(x.hueco, lugares()[lugar] ?? null);
  });
}
function lejos({ x, y }) {
  const r = dock.getBoundingClientRect();
  return Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
}
// Cerca del borde de una barra llena, avanza sola.
function deslizar({ x, y }) {
  const l = lista(), r = l.getBoundingClientRect(), a = acostada(), p = a ? x : y, ini = a ? r.left : r.top, fin = a ? r.right : r.bottom;
  if (l[a ? "scrollWidth" : "scrollHeight"] <= l[a ? "clientWidth" : "clientHeight"] + 1 || p > fin + CERCA) return;
  const d = p < ini + 36 ? p - ini - 36 : p > fin - 36 ? p - fin + 36 : 0;
  if (d) l[a ? "scrollLeft" : "scrollTop"] += entre(d / 5, -8, 8);
}

// ---------- Tomar, llevar y soltar ----------
// tarjeta (solo desde la galería): { nombre, icono, ya (la clave si está en la barra), galeria (el diálogo), soltar(lugar) -> clave }
function tomar(e, boton, tarjeta) {
  if (e.button > 0 || !e.isPrimary || trabajando || g) return;
  if (vuelo) { // lo que venía llegando termina ya; eso puede rearmar la barra: se busca de nuevo lo tocado
    const clave = boton.dataset.lugar;
    vuelo.acaba();
    if (!tarjeta && !(boton = botonDe(clave))) return;
  }
  g = { boton, tarjeta, deTarjeta: !!tarjeta, ida: tarjeta ? tarjeta.ya && botonDe(tarjeta.ya) : boton, dedo: e.pointerType !== "mouse", pid: e.pointerId,
    x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, cuando: Date.now(), lugar: null };
  if (g.dedo) {
    g.alzar = setTimeout(alzar, MANTENER);
    if (tarjeta) g.apartar = setTimeout(apartar, PARA_MENU);
  }
}
function alzar() {
  const { boton, tarjeta } = g;
  if (g.copia) return;
  if (g.dedo) navigator.vibrate?.(8);
  const o = centro(boton), dibujo = () => (tarjeta ? icono(tarjeta.icono) : boton.querySelector(".icono").cloneNode(true)), color = boton.style.getPropertyValue("--c");
  g.ox = o.x - g.x0; g.oy = o.y - g.y0; g.t = tarjeta ? 0 : 1;
  g.copia = copiar(dibujo(), color, tarjeta && boton);
  g.hueco = nuevoHueco(dibujo(), tarjeta ? tarjeta.nombre : boton.ariaLabel);
  for (const b of [...lugares(), dock.querySelector(".mas-pagina")]) for (const a of b.getAnimations()) if (a.id === "corre") a.cancel();
  g.fines = medir(g.ida);
  if (tarjeta) boton.classList.add("tomada");
  else {
    g.desde = lugares().indexOf(boton);
    boton.classList.add("ida");
    g.fines = medir(boton);
    lista().insertBefore(g.hueco, lugares()[g.desde] ?? null);
    g.lugar = g.desde;
  }
  g.tramo = entre((lejos(g) - CERCA) * .8, 48, 260);
  document.body.classList.add("arrastrando-pagina");
  g.antes = performance.now();
  seguir(g.antes);
}
function seguir(h) {
  if (!g?.copia) return;
  const d = lejos(g), meta = !g.deTarjeta ? 1 : quieto.matches ? +(d <= CERCA) : 1 - entre((d - CERCA) / g.tramo), dt = Math.max(0, h - g.antes);
  g.antes = h;
  g.t = quieto.matches || Math.abs(meta - g.t) < .002 ? meta : g.t + (meta - g.t) * (1 - Math.exp(-dt / 45));
  // Bajo la mano queda el punto que se tomó; al volverse ícono, su centro. Con el dedo, un poco más arriba para verlo.
  const s = g.copia.escala(g.t) * (1 - g.t), alto = g.dedo && g.movido ? 44 * g.t : 0;
  g.copia.pon(g.x + g.ox * s, g.y + g.oy * s - alto, g.t);
  if (g.movido) {
    if (d <= CERCA) deslizar(g);
    abrir(g, d <= CERCA ? lugarEn(g) : null);
  }
  g.cuadro = requestAnimationFrame(seguir);
}
// La galería deja ver la barra: en el computador se corre al lado; en el teléfono baja.
function apartar() {
  const d = g?.tarjeta?.galeria;
  if (!d || g.apartada) return;
  g.apartada = true;
  d.classList.add("apartada");
  const r = dock.getBoundingClientRect();
  d.style.transform = acostada() ? "translateY(100%)" : `translateX(${enLaWeb(Math.max(0, r.right + 16 - d.getBoundingClientRect().left))}px)`;
}
function limpiar() {
  const x = g;
  clearTimeout(x.alzar); clearTimeout(x.apartar); cancelAnimationFrame(x.cuadro);
  document.body.classList.remove("arrastrando-pagina");
  g = null;
  return x;
}
// Un toque un poco largo sigue siendo un toque: todo vuelve sin animación.
function descartar() {
  const x = limpiar();
  x.copia?.caja.remove(); x.hueco?.remove();
  x.boton.classList.remove("ida", "tomada");
  setTimeout(() => hacer.alTerminar(), 100); // si algo cambió mientras apretabas; después del clic, que va al botón de ahora
}
function volver() {
  abrir(g, g.deTarjeta ? null : g.desde);
  const x = limpiar();
  if (!x.deTarjeta) return volar(x.copia, { ...centro(x.hueco.querySelector(".icono")), t: 1 }, 300, () => { x.hueco.remove(); x.boton.classList.remove("ida"); });
  const d = x.tarjeta.galeria, m = new DOMMatrix(getComputedStyle(d).transform), z = zoomDeLaWeb(), o = centro(x.boton);
  d.style.transform = "";
  d.classList.remove("apartada");
  volar(x.copia, { x: o.x - m.e * z, y: o.y - m.f * z, t: 0 }, 300, () => x.boton.classList.remove("tomada"));
}
function aterrizar(c, clave) {
  const b = botonDe(clave), dibujo = b?.querySelector(".icono");
  if (!dibujo) { c.caja.remove(); return hacer.alTerminar(); }
  b.classList.add("aterriza");
  volar(c, { ...centro(dibujo), t: 1 }, 240, () => {
    b.classList.remove("aterriza");
    if (!quieto.matches) dibujo.animate([{ scale: 1.22 }, { scale: 1 }], { duration: 160, easing: REBOTE });
  });
}
function soltar() {
  if (g.lugar === null || (!g.deTarjeta && g.lugar === g.desde)) return volver();
  const x = limpiar();
  let clave = x.boton.dataset.lugar;
  // Lo que se guarda se ve al tiro (base.js, escribir): la barra se arma ya en su orden nuevo y ahí cae el ícono.
  trabajando = true;
  try { if (x.deTarjeta) clave = x.tarjeta.soltar(x.lugar); else hacer.mover(clave, x.lugar); } finally { trabajando = false; }
  hacer.alTerminar(true);
  aterrizar(x.copia, clave);
}
// La página que no se pudo crear vuelve de la barra a su tarjeta.
export function volverATarjeta(tarjeta, dibujo, desde) {
  const c = copiar(icono(dibujo), "", tarjeta);
  tarjeta.classList.add("tomada");
  c.pon(desde.x, desde.y, 1);
  volar(c, { ...centro(tarjeta), t: 0 }, 300, () => tarjeta.classList.remove("tomada"));
}
export const dondeEsta = (clave) => { const i = botonDe(clave)?.querySelector(".icono"); return i ? centro(i) : null; };

// El toque que termina un arrastre no abre nada.
function tragarClic() {
  const tragar = (e) => { e.preventDefault(); e.stopPropagation(); };
  addEventListener("click", tragar, { capture: true, once: true });
  setTimeout(() => removeEventListener("click", tragar, true), 80);
}
const pedirMenu = () => { const { boton, x0, y0 } = g; descartar(); tragarClic(); hacer.menu(boton.dataset.lugar, { clientX: x0, clientY: y0 }); };

// Con el dedo, una vez levantada la página nada se desliza (touchmove tiene que poder cancelarse) ni sale otro menú.
function cuidarDedo(caja) {
  caja.addEventListener("touchmove", (e) => { if (g?.copia && e.cancelable) e.preventDefault(); }, { passive: false });
  caja.addEventListener("contextmenu", (e) => {
    if (!g) return;
    e.preventDefault(); e.stopPropagation();
    if (!g.deTarjeta && !g.movido) pedirMenu();
  }, true);
}
// Una ficha de la galería se puede llevar a la barra. datos(): lo de tomar(), leído al apretarla.
export function hacerLlevable(ficha, datos) {
  ficha.addEventListener("pointerdown", (e) => tomar(e, ficha, datos()));
  ficha.addEventListener("dragstart", (e) => e.preventDefault());
}
export function galeriaConDedo(galeria) {
  cuidarDedo(galeria);
  galeria.addEventListener("cancel", (e) => { if (g) { e.preventDefault(); if (g.copia) volver(); else descartar(); } }); // Esc y el botón atrás de Android
}

// mover(clave, lugar): lugar cuenta sin la que se mueve. menu(clave, punto). recibir(id, lugar): llegó una carpeta de Archivos.
// alTerminar(ya): la barra se puede volver a armar; con ya, hay que hacerlo ahora si cambió algo.
export function hacerOrdenables(caja, acciones) {
  dock = caja; hacer = acciones;
  cuidarDedo(dock);
  dock.addEventListener("dragstart", (e) => e.preventDefault());
  dock.addEventListener("pointerdown", (e) => { const b = e.target.closest(".paginas-barra [data-lugar]"); if (b && !b.ariaBusy) tomar(e, b); });
  addEventListener("pointermove", (e) => {
    if (!g || e.pointerId !== g.pid) return;
    g.x = e.clientX; g.y = e.clientY;
    if (g.movido || Math.hypot(g.x - g.x0, g.y - g.y0) <= (g.dedo ? UMBRAL_DEDO : UMBRAL)) return;
    if (g.dedo && !g.copia) return descartar(); // moverse antes de tiempo es deslizar
    g.movido = true;
    try { (g.tarjeta?.galeria ?? dock).setPointerCapture(g.pid); } catch { /* ya se soltó */ }
    alzar(); apartar();
  });
  addEventListener("pointerup", (e) => {
    if (!g || e.pointerId !== g.pid) return;
    if (!g.movido) {
      if (g.apartada) { tragarClic(); return volver(); }
      if (g.copia && !g.deTarjeta && Date.now() - g.cuando >= PARA_MENU) return pedirMenu();
      return descartar();
    }
    tragarClic();
    g.x = e.clientX; g.y = e.clientY;
    abrir(g, lejos(g) <= CERCA ? lugarEn(g) : null);
    soltar();
  });
  const cancelar = () => { if (g?.copia) volver(); else if (g) descartar(); };
  addEventListener("pointercancel", (e) => { if (g?.pid === e.pointerId) cancelar(); });
  addEventListener("blur", cancelar);
  // Arrastrando, el teclado no hace otra cosa. Con Esc el botón sigue apretado: el clic que hay que tragar sale al soltarlo.
  addEventListener("keydown", (e) => {
    if (!g?.copia) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.key !== "Escape") return;
    addEventListener("pointerup", tragarClic, { capture: true, once: true });
    volver();
  }, true);

  // ---- Una carpeta de Archivos (arrastrar y soltar del navegador: solo con mouse) ----
  let carpeta = null; // el hueco mientras pasa por encima
  const dejar = (fin) => { if (!carpeta) return; abrir(carpeta, null); if (fin) { carpeta = null; hacer.alTerminar(); } };
  dock.addEventListener("dragover", (e) => {
    if (!e.dataTransfer.types.includes(CARPETA_ARRASTRADA) || g) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (carpeta?.lugar != null && !carpeta.hueco.isConnected) carpeta = null; // la barra se rearmó por debajo
    carpeta ??= { hueco: nuevoHueco(icono("carpeta"), "Aquí"), lugar: null, fines: medir() };
    carpeta.x = e.clientX; carpeta.y = e.clientY;
    deslizar(carpeta);
    abrir(carpeta, lugarEn(carpeta));
  });
  dock.addEventListener("dragleave", (e) => { if (!dock.contains(e.relatedTarget)) dejar(); });
  addEventListener("dragend", () => dejar(true));
  dock.addEventListener("drop", (e) => {
    const id = e.dataTransfer.getData(CARPETA_ARRASTRADA);
    if (!id || !carpeta) return;
    e.preventDefault();
    const lugar = lugarEn(carpeta), antes = lugares().findIndex((b) => b.dataset.lugar === id);
    dejar(true);
    hacer.recibir(id, antes >= 0 && lugar > antes ? lugar - 1 : lugar);
  });
}
