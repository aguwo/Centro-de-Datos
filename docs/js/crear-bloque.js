// Paso 311: «Crear bloque», al final de cada página donde cabe un bloque programado (franja.js y pagina.js). Es un hueco
// punteado en el lugar donde va a quedar el bloque; al tocarlo se abre ahí mismo un cuadro para escribir qué se quiere.
// «Copiar pedido» deja el texto completo, con la página incluida (pedido-bloque.js), para pegarlo en la IA de cada persona.
// Se dibuja aparte de los bloques y dura entre dibujos: un cambio de afuera no borra lo escrito.
import { el, datos, avisar, irA } from "./base.js";
import { icono } from "./dibujos.js";
import { bloques } from "./bloques-datos.js";
import { armarPedido, LARGO } from "./pedido-bloque.js";
import { TOPES } from "./receta.js";

// Cosas que un bloque puede hacer hoy: mostrar datos y tocar botones (sin campos, enlaces ni fotos).
const EJEMPLOS = ["Mis gastos del mes, por categoría", "Mis tareas de la semana, para marcarlas", "Cuántos días seguidos llevo con cada hábito"];
let cuantos = 0;
const borradores = []; // lo escrito en cada cuadro de la web, para pedidoAMedias

/** alCambiar(): se abrió o se cerró. Devuelve { caja, dibujar(pagina, { ver, cuantosHay }), abierto() }. */
export function crearBloque({ alCambiar = () => {} } = {}) {
  const id = "pedido-bloque-" + ++cuantos, escrito = new Map(); // página -> lo que se iba escribiendo
  borradores.push(escrito);
  let pagina = null, puestos = 0, abierto = false, yo = null;
  const clave = () => pagina?.fija ?? pagina?.carpeta;

  const hueco = el("button", { type: "button", className: "hueco-bloque", onclick: () => abrir() }, icono("bloques"), "Crear bloque");
  const campo = el("textarea", { id, rows: 3, maxLength: LARGO, placeholder: "Escríbelo con tus palabras" });
  const estado = el("p", { className: "estado-pedido", role: "status" });
  const entero = el("pre", { tabIndex: 0 });
  const detalle = el("details", { hidden: true }, el("summary", { textContent: "Ver el pedido completo" }), entero);
  const ejemplos = EJEMPLOS.map((t) => el("button", { type: "button", textContent: t, onclick: () => { campo.value = t; alEscribir(); campo.focus({ preventScroll: true }); } }));
  const cuadro = el("section", { className: "pedir-bloque", hidden: true },
    el("label", { htmlFor: id, textContent: "¿Qué quieres ver o hacer aquí?" }), campo,
    el("div", { className: "ejemplos-pedido", role: "group", ariaLabel: "Ejemplos" }, ...ejemplos),
    el("p", { className: "pista", textContent: "Copia el pedido y pégalo en tu IA. Cuando ella lo cree, el bloque aparece al final de esta página." }),
    el("div", { className: "botones-bloque" }, el("button", { type: "button", className: "principal", textContent: "Copiar pedido", onclick: copiar }),
      el("button", { type: "button", textContent: "Cerrar", onclick: () => cerrar() })),
    estado, detalle);
  cuadro.dataset.teclas = ""; // las flechas son del cuadro, no del escritorio
  const caja = el("div", { className: "crear-bloque", hidden: true }, hueco, cuadro);

  const pedido = () => armarPedido(campo.value, pagina);
  function pintarPedido() {
    const hay = !!campo.value.trim(), propio = hay && !EJEMPLOS.includes(campo.value);
    for (const b of ejemplos) b.disabled = propio; // un ejemplo no pisa lo que escribiste
    detalle.hidden = !hay;
    if (hay) entero.textContent = pedido(); else detalle.open = false;
  }
  function alEscribir() {
    escrito.set(clave(), campo.value);
    estado.replaceChildren();
    pintarPedido();
  }
  campo.oninput = alEscribir;
  function pintar() {
    hueco.hidden = abierto;
    cuadro.hidden = !abierto;
  }
  function abrir() {
    if (puestos >= TOPES.bloques) return avisar(`Una página lleva hasta ${TOPES.bloques} bloques. Quita uno para crear otro.`);
    abierto = true;
    pintar(); pintarPedido(); alCambiar();
    campo.focus({ preventScroll: true });
    aLaVista();
  }
  // Se desliza solo la página: scrollIntoView movería también lo que la rodea (el escritorio).
  function aLaVista() {
    let p = caja.parentElement;
    while (p && !(p.scrollHeight > p.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement;
    if (!p) return;
    const c = cuadro.getBoundingClientRect(), r = p.getBoundingClientRect(), escala = r.height / p.offsetHeight || 1;
    const falta = Math.min((c.bottom - r.bottom) / escala + 88, (c.top - r.top) / escala - 16); // 88: lo que tapan los botones de abajo
    if (falta > 0 || c.top < r.top) p.scrollBy({ top: falta, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  // Cerrar no borra lo escrito: al volver a abrir, sigue ahí.
  function cerrar() {
    abierto = false;
    estado.replaceChildren();
    pintar(); alCambiar();
    hueco.focus({ preventScroll: true });
  }
  cuadro.onkeydown = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cerrar(); } };
  for (const t of ["touchstart", "touchend"]) cuadro.addEventListener(t, (e) => e.stopPropagation(), { passive: true }); // deslizar aquí no cambia de sección

  function copiar() {
    if (!campo.value.trim()) { estado.replaceChildren("Escribe primero qué quieres."); return campo.focus(); }
    const texto = pedido(), de = clave();
    // Directo en el toque, sin esperar nada antes: el iPhone solo deja copiar así.
    const va = navigator.clipboard?.writeText(texto) ?? Promise.reject(new Error("sin portapapeles"));
    va.then(() => { if (clave() === de) estado.replaceChildren(el("b", { textContent: "Pedido copiado. " }), "Pégalo en tu IA. Si todavía no la conectas, hazlo en ", conectar(), "."); },
      () => { if (clave() !== de) return; detalle.open = true; getSelection().selectAllChildren(entero); estado.replaceChildren("No se pudo copiar solo. Copia el texto marcado de abajo."); });
  }
  const conectar = () => el("button", { type: "button", className: "enlace", textContent: "Ajustes, Tu IA",
    onclick: () => { irA("ajustes"); document.dispatchEvent(new CustomEvent("bloque", { detail: { apartado: "ajustes", bloque: "Tu IA" } })); } });

  return {
    caja, abierto: () => abierto && !caja.hidden,
    /** nueva: { nombre, fija } o { nombre, carpeta }. ver: false mientras se edita la página. */
    dibujar(nueva, { ver = true, cuantosHay = 0 } = {}) {
      if (yo !== datos.yo) { yo = datos.yo; escrito.clear(); pagina = null; } // otra cuenta: lo escrito no es suyo
      const otra = clave() !== (nueva?.fija ?? nueva?.carpeta), renombrada = pagina?.nombre !== nueva?.nombre;
      pagina = nueva; puestos = cuantosHay;
      if (otra) { abierto = false; estado.replaceChildren(); detalle.open = false; campo.value = escrito.get(clave()) ?? ""; pintar(); }
      if (otra || renombrada) { cuadro.ariaLabel = `Crear un bloque en «${nueva?.nombre ?? ""}»`; if (nueva) pintarPedido(); }
      caja.hidden = !nueva || !ver || !bloques.hay; // sin las tablas de bloques (o sin haberlas leído) no hay dónde crearlo
    },
  };
}
/** ¿Hay un pedido escrito, aunque su cuadro esté cerrado? La web no se recarga sola encima de él (main.js). */
export const pedidoAMedias = () => borradores.some((b) => [...b.values()].some((t) => t.trim()));
