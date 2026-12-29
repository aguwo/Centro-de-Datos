// Paso 311: «Crear bloque», en cada página donde cabe un bloque programado (franja.js y pagina.js). Sale con clic derecho en
// la página (paso 329, menu.js) y abre, donde va a quedar el bloque, un cuadro para escribir qué se quiere.
// «Copiar pedido» deja el texto completo, con la página incluida (pedido-bloque.js), para pegarlo en la IA de cada persona.
// Paso 331: a las demás cuentas además les abre su IA (Claude, ChatGPT o Gemini) con ese pedido, ya copiado.
// Paso 333: una sola caja (el campo y, abajo, elegir la IA y abrirla) con un botón principal; el pedido entero solo se muestra si no se pudo copiar.
// Paso 324: en la cuenta dueña el pedido le llega a Martita, que lo programa y lo muestra aquí mismo como boceto (boceto.js).
// Se dibuja aparte de los bloques y dura entre dibujos: un cambio de afuera no borra lo escrito.
// Paso 338: el mismo cuadro sirve para «Pedir un cambio» a un bloque puesto (menú del bloque, programados.js).
import { el, datos, sesion, avisar, irA, ocupado } from "./base.js";
import { bloques } from "./bloques-datos.js";
import { armarPedido, armarCambio, enlaceIA, IAS_PEDIDO, LARGO } from "./pedido-bloque.js";
import { TOPES } from "./receta.js";
import { vistaBoceto } from "./boceto.js";
import { abrirGaleria } from "./galeria-bloques.js";
import { abrirGaleriaDePaginas } from "./galeria-paginas.js";
import { bocetos, pedir, pedirSobreBloque } from "./bocetos.js";

// Cosas que un bloque puede hacer hoy: mostrar datos y tocar botones (sin campos, enlaces ni fotos).
const EJEMPLOS = ["Mis gastos del mes, por categoría", "Mis tareas de la semana, para marcarlas", "Cuántos días seguidos llevo con cada hábito"];
let cuantos = 0;
const borradores = []; // lo escrito en cada cuadro de la web, para pedidoAMedias
// La última IA que abriste en este aparato queda elegida.
const ultimaIA = () => { try { const id = localStorage.getItem("ia-pedido"); if (IAS_PEDIDO.some((i) => i.id === id)) return id; } catch {} return IAS_PEDIDO[0].id; };

/** alCambiar(): se abrió o se cerró. Devuelve { caja, dibujar(pagina, { ver, cuantosHay }), opciones(), cambiar(idDelBloque) }. opciones: lo que suma al menú de la página. */
export function crearBloque({ alCambiar = () => {} } = {}) {
  const id = "pedido-bloque-" + ++cuantos, escrito = new Map(), cambio = new Map(); // página -> lo que se iba escribiendo (el pedido, y el cambio a un boceto)
  borradores.push(escrito, cambio);
  let cambiando = null; // el bloque al que se le pide un cambio; null: se crea uno
  let pagina = null, puestos = 0, abierto = false, yo = null, seVe = false, elegida = ultimaIA();
  const boceto = vistaBoceto({ escrito: cambio, alAprobar: () => { abierto = false; } });
  boceto.caja.hidden = true;
  const conMartita = () => sesion.dueno === true, suyo = () => (conMartita() && bocetos.get(clave())) || null;
  const clave = () => pagina?.fija ?? pagina?.carpeta;
  const llave = () => (cambiando ? `${clave()}:${cambiando}` : clave()); // lo escrito va aparte en cada caso

  const campo = el("textarea", { id, rows: 3, maxLength: LARGO, placeholder: "Descríbelo con tus palabras" });
  const estado = el("p", { className: "estado-pedido", role: "status" });
  const entero = el("pre", { tabIndex: 0 });
  const detalle = el("details", { hidden: true }, el("summary", { textContent: "Ver el pedido completo" }), entero);
  const ejemplos = EJEMPLOS.map((t) => el("button", { type: "button", textContent: t, onclick: () => { campo.value = t; alEscribir(); campo.focus({ preventScroll: true }); } }));
  const filaEjemplos = el("div", { className: "ejemplos-pedido", role: "group", ariaLabel: "Ejemplos" }, ...ejemplos);
  const pista = el("p", { className: "pista" });
  const martita = el("button", { type: "button", className: "principal", textContent: "Pedírselo a Martita", onclick: aMartita });
  const copia = el("button", { type: "button", textContent: "Copiar pedido", onclick: copiar });
  const abre = el("button", { type: "button", className: "principal", onclick: () => abrirEn(laIA()) });
  const laIA = () => IAS_PEDIDO.find((ia) => ia.id === elegida);
  const ias = IAS_PEDIDO.map((ia) => el("button", { type: "button", textContent: ia.nombre, onclick: () => { if (elegida === ia.id) return; elegida = ia.id; estado.replaceChildren(); pintar(); } }));
  const filaIA = el("div", { className: "segmento ias-pedido", role: "group", ariaLabel: "Tu IA", hidden: true }, ...ias);
  const pregunta = el("label", { htmlFor: id });
  const aLaGaleria = el("button", { type: "button", className: "enlace ir-galeria", textContent: "O elige uno ya hecho en la galería", onclick: () => { cerrar(); galeria(); } });
  const cuadro = el("section", { className: "pedir-bloque cuadro-pedido", hidden: true },
    el("header", {}, pregunta,
      el("button", { type: "button", className: "cerrar", textContent: "×", title: "Cerrar (Esc)", ariaLabel: "Cerrar", onclick: () => cerrar() })),
    el("div", { className: "caja-pedido" }, campo, el("div", { className: "barra-pedido" }, filaIA, copia, abre, martita)),
    estado, pista, detalle, filaEjemplos, aLaGaleria);
  cuadro.dataset.teclas = ""; // las flechas son del cuadro, no del escritorio
  const caja = el("div", { className: "crear-bloque", hidden: true }, cuadro, boceto.caja);

  const nombreDelBloque = () => bloques.todos.get(cambiando)?.nombre ?? "Bloque";
  const pedido = () => (cambiando ? armarCambio(campo.value, pagina, { id: cambiando, nombre: nombreDelBloque() }) : armarPedido(campo.value, pagina));
  function pintarPedido() {
    const hay = !!campo.value.trim(), propio = hay && !EJEMPLOS.includes(campo.value);
    filaEjemplos.hidden = propio || !!cambiando; // un ejemplo no pisa lo que escribiste
    if (!hay) detalle.open = false;
    detalle.hidden = !detalle.open; // solo sale si no se pudo copiar
    if (hay) entero.textContent = pedido();
  }
  function alEscribir() {
    escrito.set(llave(), campo.value);
    estado.replaceChildren();
    pintarPedido();
  }
  campo.oninput = alEscribir;
  function pintar() {
    const b = suyo(), mio = conMartita();
    if (b && seVe) { boceto.caja.hidden = false; boceto.dibujar(b, pagina, puestos); } else { boceto.caja.hidden = true; boceto.quitar(); }
    caja.hidden = !seVe || !(abierto || b); // cerrado y sin boceto no ocupa nada
    cuadro.hidden = !abierto || !!b;
    aLaGaleria.hidden = !!cambiando;
    pregunta.textContent = cambiando ? `¿Qué le cambiarías a «${nombreDelBloque()}»?` : "¿Qué quieres ver o hacer aquí?";
    cuadro.ariaLabel = cambiando ? `Pedir un cambio a «${nombreDelBloque()}»` : `Crear un bloque en «${pagina?.nombre ?? ""}»`;
    campo.placeholder = cambiando ? "Ej. más grande el total, y sin los que ya están hechos" : "Descríbelo con tus palabras";
    martita.hidden = !mio;
    const conIA = sesion.dueno === false; // mientras no se sabe quién eres, no se ofrecen: a la cuenta dueña le parpadearían
    filaIA.hidden = abre.hidden = !conIA;
    abre.textContent = `Abrir en ${laIA().nombre}`;
    ias.forEach((b, i) => { b.setAttribute("aria-pressed", IAS_PEDIDO[i].id === elegida); });
    copia.className = mio || conIA ? "" : "principal";
    const despues = cambiando ? "Cuando tu IA guarde el cambio, se ve en el bloque." : null;
    pista.textContent = mio ? (cambiando ? "Martita te muestra el cambio aquí abajo. El bloque sigue igual hasta que lo apruebes." : "Martita te lo muestra aquí mismo. No queda puesto hasta que lo apruebes.")
      : conIA ? `Se abre con el pedido copiado. ${despues ?? "Cuando tu IA cree el bloque, aparece al final de esta página."}`
      : `Pega el pedido en tu IA. ${despues ?? "Cuando cree el bloque, aparece al final de esta página."}`;
  }
  // El pedido se guarda hasta que Martita lo recibe: si no se pudo mandar, lo escrito sigue ahí.
  async function aMartita() {
    if (!campo.value.trim()) { estado.replaceChildren("Escribe primero qué quieres."); return campo.focus(); }
    const texto = campo.value.trim(), de = llave(), bloque = cambiando;
    if (!await ocupado(martita, () => (bloque ? pedirSobreBloque(pagina, bloque, texto) : pedir(pagina, texto)))) return;
    escrito.delete(de);
    if (llave() === de) { campo.value = ""; estado.replaceChildren(); abierto = false; cambiando = null; pintar(); alCambiar(); }
  }
  // Llegó algo de un boceto. Al cancelar el primer pedido, lo escrito vuelve al cuadro.
  let habia = null, avisada = false;
  const alBoceto = () => {
    if (!pagina) return;
    const b = suyo();
    if (!b && !habia && avisada) return; // lo que llegó es de otra página: esta no cambia
    avisada = true;
    if (!b && habia?.clave === clave() && !habia.versiones.length && (habia.bloque || !campo.value)) { cambiando = habia.bloque?.id ?? null; campo.value = habia.pedidos[0].texto; escrito.set(llave(), campo.value); abierto = true; pintarPedido(); }
    habia = b;
    pintar(); alCambiar();
  };
  document.addEventListener("bocetos", alBoceto);
  document.addEventListener("dueno", () => { if (pagina) pintar(); });
  const lleno = () => puestos >= TOPES.bloques && (avisar(`Una página lleva hasta ${TOPES.bloques} bloques. Quita uno para crear otro.`), true);
  const galeria = () => { if (!lleno()) abrirGaleria(pagina); };
  function abrir(bloque = null) {
    if (!bloque && lleno()) return;
    cambiando = bloque; campo.value = escrito.get(llave()) ?? ""; estado.replaceChildren(); detalle.open = false;
    abierto = true; elegida = ultimaIA(); // pudo cambiar en otra página
    pintar(); pintarPedido(); alCambiar();
    campo.focus({ preventScroll: true });
    aLaVista();
  }
  // Se desliza solo la página: scrollIntoView movería también lo que la rodea (el escritorio).
  // En el cuadro siguiente: la franja recién mide ahí el alto de la página (franja.js), y antes no habría dónde deslizar.
  const aLaVista = () => void requestAnimationFrame(deslizar);
  function deslizar() {
    let p = caja.parentElement;
    while (p && !(p.scrollHeight > p.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement;
    if (!p) return;
    const c = (cuadro.hidden ? boceto.caja : cuadro).getBoundingClientRect(), r = p.getBoundingClientRect(), escala = r.height / p.offsetHeight || 1;
    const falta = Math.min((c.bottom - r.bottom) / escala + 88, (c.top - r.top) / escala - 16); // 88: lo que tapan los botones de abajo
    if (falta > 0 || c.top < r.top) p.scrollBy({ top: falta, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  // Cerrar no borra lo escrito: al volver a abrir, sigue ahí.
  function cerrar() {
    abierto = detalle.open = false; detalle.hidden = true;
    estado.replaceChildren();
    pintar(); alCambiar();
    const t = [...caja.closest(".apartado")?.querySelectorAll("h2, h3") ?? []].find((x) => x.checkVisibility()); // el teclado vuelve al título de la página
    if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); }
  }
  cuadro.onkeydown = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cerrar(); } };
  for (const t of ["touchstart", "touchend"]) cuadro.addEventListener(t, (e) => e.stopPropagation(), { passive: true }); // deslizar aquí no cambia de sección

  // Se copia directo en el toque, sin esperar nada antes: el iPhone solo deja copiar así.
  const alPortapapeles = (texto) => navigator.clipboard?.writeText(texto) ?? Promise.reject(new Error("sin portapapeles"));
  // Si no se pudo copiar, el pedido queda a la vista y marcado. Lo que se diga llega solo si sigues en la misma página.
  function alCopiar(va, de, dicho, fallo = []) {
    va.then(() => { if (llave() !== de) return; detalle.open = false; detalle.hidden = true; estado.replaceChildren(el("b", { textContent: "Pedido copiado. " }), ...dicho, " ", conectar()); aLaVista(); },
      () => { if (llave() !== de) return; detalle.hidden = false; detalle.open = true; getSelection().selectAllChildren(entero); estado.replaceChildren("No se pudo copiar solo. Copia el texto marcado de abajo. ", ...fallo); aLaVista(); });
  }
  const sinTexto = () => { if (campo.value.trim()) return false; estado.replaceChildren("Escribe primero qué quieres."); campo.focus(); return true; };
  function copiar() {
    if (sinTexto()) return;
    alCopiar(alPortapapeles(pedido()), llave(), ["Pégalo en tu IA."]);
  }
  function abrirEn(ia) {
    if (sinTexto()) return;
    const texto = pedido(), { url, escrito: va } = enlaceIA(ia, texto);
    const copiado = alPortapapeles(texto); // antes de abrir: con la otra pestaña al frente ya no deja copiar
    window.open(url, "_blank", "noopener,noreferrer"); // con noopener no se sabe si se abrió: queda el enlace
    try { localStorage.setItem("ia-pedido", ia.id); } catch {}
    pintar();
    const enlace = el("a", { href: url, target: "_blank", rel: "noopener noreferrer", textContent: `Abrir ${ia.nombre} ↗` });
    alCopiar(copiado, llave(), [va ? "Revísalo y envíalo; si no aparece escrito, pégalo. " : `Pégalo en ${ia.nombre} y envíalo. `, enlace], [enlace]);
  }
  const conectar = () => el("button", { type: "button", className: "enlace", textContent: "Conectar tu IA",
    onclick: () => { irA("ajustes"); document.dispatchEvent(new CustomEvent("bloque", { detail: { apartado: "ajustes", bloque: "Tu IA" } })); } });

  return {
    caja, opciones: () => (seVe ? [...(suyo() ? [] : [{ texto: "Crear bloque", hacer: () => abrir() }, { texto: "Elegir de la galería", hacer: galeria }]),
      { texto: "Galería de páginas", hacer: abrirGaleriaDePaginas }] : []),
    // texto: lo que ya escribió en «Editar bloque».
    cambiar(bloque, texto = "") {
      if (!seVe) return;
      if (suyo()) { avisar("Aquí ya hay un boceto: apruébalo o descártalo primero."); return aLaVista(); }
      if (texto) escrito.set(`${clave()}:${bloque}`, texto);
      abrir(bloque);
    },
    /** nueva: { nombre, fija } o { nombre, carpeta }. ver: false mientras se edita la página. */
    dibujar(nueva, { ver = true, cuantosHay = 0 } = {}) {
      if (yo !== datos.yo) { yo = datos.yo; escrito.clear(); cambio.clear(); habia = null; pagina = null; } // otra cuenta: lo escrito no es suyo
      const otra = clave() !== (nueva?.fija ?? nueva?.carpeta), renombrada = pagina?.nombre !== nueva?.nombre;
      pagina = nueva; puestos = cuantosHay;
      if (otra) { abierto = false; cambiando = null; estado.replaceChildren(); detalle.open = false; campo.value = escrito.get(clave()) ?? ""; habia = suyo(); }
      if ((otra || renombrada) && nueva) pintarPedido();
      seVe = !!nueva && ver && !!bloques.hay; // sin las tablas de bloques (o sin haberlas leído) no hay dónde crearlo
      pintar();
    },
  };
}
/** ¿Hay un pedido escrito, aunque su cuadro esté cerrado? La web no se recarga sola encima de él (main.js). */
export const pedidoAMedias = () => borradores.some((b) => [...b.values()].some((t) => t.trim()));
