// Paso 263: ajustar cómo se ve una vista (tabla o tarjetas) desde ella misma. Clic derecho (en el celular, mantener el
// dedo; con teclado, la tecla Menú o Mayús+F10) sobre un título de columna, una celda o una tarjeta: cambiar el nombre
// ahí mismo, esconder, mover, o «Más opciones…», que abre el panel «Ajustar». Las cuentas están en ajuste-columnas.js;
// aquí solo el menú, el campo para el nombre, el panel y el dedo apretado.
import { el, enLaWeb, flotante } from "./base.js";
import { FIJA, LARGO_NOMBRE, conAjuste, esconder, mostrar, renombrar, mover, sePuedeMover, ordenar } from "./ajuste-columnas.js";

// Las opciones de una columna para un menú (menu.js). En una celda o una tarjeta van con su nombre («Esconder «Nota»»),
// porque ahí no se ve el título (en el celular, la tabla puede quedar corrida y el título fuera de la vista).
//   col: la columna ya ajustada ({ clave, nombre, deSiempre }); cols: las de siempre; ajuste: lo guardado;
//   guardar(ajuste nuevo); ajustar(): abre el panel con esa columna; aqui: dónde poner el campo del nombre;
//   lados: los nombres de mover (["a la izquierda", "a la derecha"] o, en tarjetas, ["antes", "después"]).
export function opcionesDeColumna(col, { cols, ajuste, guardar, ajustar, aqui, conNombre = false, lados = ["a la izquierda", "a la derecha"], antesDeEsconder }) {
  const de = conNombre ? ` «${col.nombre}»` : "";
  const moverA = (paso, lado) => sePuedeMover(ajuste, cols, col.clave, paso) && { texto: `Mover${de} ${lado}`, hacer: () => guardar(mover(ajuste, cols, col.clave, paso)) };
  return [
    { texto: conNombre ? `Cambiar el nombre de${de}` : "Cambiar el nombre", hacer: () => renombrarAqui(aqui, col, (nombre) => guardar(renombrar(ajuste, col.clave, nombre, col.deSiempre))) },
    col.clave !== FIJA && { texto: `Esconder${de}`, hacer: () => { antesDeEsconder?.(); guardar(esconder(ajuste, col.clave)); } },
    moverA(-1, lados[0]),
    moverA(1, lados[1]),
    "-",
    { texto: conNombre ? `Más opciones de${de}…` : "Más opciones…", hacer: ajustar },
  ];
}

// El nombre se cambia ahí mismo: un campo encima del título. Enter o salir guarda; Escape no. Después el teclado vuelve.
export function renombrarAqui(aqui, col, guardar) {
  const r = aqui.getBoundingClientRect();
  const campo = el("input", { className: "renombrar-aqui", value: col.nombre, placeholder: col.deSiempre, maxLength: LARGO_NOMBRE,
    ariaLabel: `Nombre de la columna «${col.deSiempre}»` });
  Object.assign(campo.style, { left: enLaWeb(r.left) + "px", top: enLaWeb(r.top) + "px", width: enLaWeb(Math.max(r.width, 140)) + "px", height: enLaWeb(Math.max(r.height, 32)) + "px" });
  (aqui.closest("dialog[open]") ?? document.body).append(campo);
  let listo = false;
  const terminar = (seGuarda) => {
    if (listo) return;
    listo = true;
    const nuevo = campo.value.trim();
    campo.remove();
    if (aqui.isConnected) (aqui.closest("button, [tabindex]") ?? aqui).focus();
    if (seGuarda && nuevo !== col.nombre) guardar(nuevo);
  };
  campo.onkeydown = (e) => {
    if (e.key !== "Enter" && e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    terminar(e.key === "Enter");
  };
  campo.onblur = () => document.activeElement !== campo && terminar(true);
  campo.focus();
  campo.select();
  return campo;
}

// El panel «Ajustar» de una vista: Propiedades (mostrar o esconder, el nombre, el orden y «Volver a las de siempre»).
// Mostrar solo y Destacar llegan en el paso 264: ya tienen su pestaña, escondida.
//   titulo: el del bloque; cols: las columnas de siempre; ajuste: lo guardado; guardar(ajuste nuevo); foco: la clave
//   de la columna desde donde se abrió (su fila queda con el teclado).
export function abrirAjustar({ titulo, cols, ajuste, guardar, foco, vacio = "Esta vista no tiene propiedades para ajustar." }) {
  let a = ajuste;
  const cambiar = (nuevo, enfocar) => {
    a = nuevo;
    guardar(a);
    pintar(enfocar);
  };
  const lista = el("ul", { className: "ajustar-columnas" });
  const deSiempre = el("button", { type: "button", textContent: "Volver a las de siempre", onclick: () => cambiar(undefined, "siempre") });
  const fila = (c, i, todas) => {
    const fija = c.clave === FIJA, nombre = c.deSiempre;
    const ver = el("input", { type: "checkbox", className: "check", checked: !c.oculta, disabled: fija, ariaLabel: `Mostrar «${nombre}»`,
      title: fija ? "El nombre se ve siempre: es por donde se abre cada cosa" : "",
      onchange: () => cambiar((ver.checked ? mostrar : esconder)(a, c.clave), `${c.clave}|ver`) });
    const campo = el("input", { value: c.nombre === nombre ? "" : c.nombre, placeholder: nombre, maxLength: LARGO_NOMBRE, ariaLabel: `Nombre de «${nombre}»`,
      onchange: () => cambiar(renombrar(a, c.clave, campo.value, nombre), `${c.clave}|nombre`),
      onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); campo.blur(); campo.focus(); } } });
    const claves = todas.map((x) => x.clave);
    const correr = (paso) => () => {
      const nuevas = [...claves];
      nuevas.splice(i + paso, 0, ...nuevas.splice(i, 1));
      cambiar(ordenar(a, nuevas), `${c.clave}|${paso < 0 ? "antes" : "despues"}`);
    };
    // El nombre va siempre primero: no se mueve, ni se pasa por encima.
    const primera = todas[0]?.clave === FIJA ? 1 : 0;
    const subir = el("button", { type: "button", className: "chico", textContent: "↑", ariaLabel: `Mover «${nombre}» antes`, disabled: fija || i <= primera, onclick: correr(-1) });
    const bajar = el("button", { type: "button", className: "chico", textContent: "↓", ariaLabel: `Mover «${nombre}» después`, disabled: fija || i >= todas.length - 1, onclick: correr(1) });
    for (const [x, que] of [[ver, "ver"], [campo, "nombre"], [subir, "antes"], [bajar, "despues"]]) x.dataset.ajuste = `${c.clave}|${que}`;
    const li = el("li", { className: c.oculta ? "oculta" : "" }, ver, campo, subir, bajar);
    li.dataset.col = c.clave;
    return li;
  };
  function pintar(enfocar) {
    const todas = conAjuste(cols, a);
    lista.replaceChildren(...todas.map(fila));
    deSiempre.disabled = !a;
    if (!enfocar) return;
    if (enfocar === "siempre") return void (deSiempre.disabled ? lista.querySelector("input:not(:disabled)") : deSiempre)?.focus();
    // Un botón que quedó apagado (llegó arriba de todo) le pasa el teclado a la casilla de su fila.
    const x = [...lista.querySelectorAll("[data-ajuste]")].find((y) => y.dataset.ajuste === enfocar);
    (x && !x.disabled ? x : x?.closest("li")?.querySelector("input"))?.focus();
  }

  // Las tres partes, como pestañas. Por ahora solo se ve la primera.
  const partes = [["propiedades", "Propiedades"], ["mostrar-solo", "Mostrar solo"], ["destacar", "Destacar"]];
  const id = "ajustar-" + Math.random().toString(36).slice(2, 8);
  const paneles = partes.map(([k], i) => el("div", { className: "parte-ajustar", role: "tabpanel", id: `${id}-${k}`, hidden: i > 0, tabIndex: -1 }));
  const pestanas = partes.map(([k, nombre], i) => {
    const p = el("button", { type: "button", role: "tab", id: `${id}-tab-${k}`, textContent: nombre, ariaSelected: String(!i), tabIndex: i ? -1 : 0, hidden: i > 0 });
    p.setAttribute("aria-controls", paneles[i].id);
    paneles[i].setAttribute("aria-labelledby", p.id);
    return p;
  });
  paneles[0].append(cols.length ? lista : el("p", { className: "pista", textContent: vacio }), cols.length ? el("div", { className: "pie-ajustar" }, deSiempre) : "");
  const d = flotante(`Ajustar «${titulo}»`, el("div", { className: "segmento pestanas-ajustar", role: "tablist", ariaLabel: "Qué ajustar" }, ...pestanas), ...paneles);
  d.classList.add("dialogo-ajustar");
  pintar(foco && `${foco}|ver`);
  if (foco) {
    const li = [...lista.children].find((x) => x.dataset.col === foco);
    li?.querySelector("input:not(:disabled)")?.focus();
    li?.scrollIntoView({ block: "nearest" });
  }
  return d;
}

// En el celular, mantener el dedo sobre algo abre su menú, como el clic derecho. Android ya lo hace solo; iPhone no.
// Si el navegador ya mandó su clic derecho, no se manda otro; si lo mandamos nosotros, el suyo (y el toque al soltar)
// se ignoran, para que salga un solo menú. El toque al soltar se ignora aunque caiga en el menú (sale bajo el dedo): si
// no, elegiría su primera opción. Un toque nuevo ya cuenta.
const ESPERA = 550, TEMBLOR = 10;
let tragar = 0;
if (typeof addEventListener === "function") {
  const ignorar = (e) => {
    if (Date.now() > tragar || !e.isTrusted) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === "click") tragar = 0; // el toque al soltar ya pasó
  };
  addEventListener("contextmenu", ignorar, true);
  addEventListener("click", ignorar, true);
  addEventListener("pointerdown", () => (tragar = 0), true);
}
export function presionLarga(caja) {
  let reloj = null, x0 = 0, y0 = 0;
  const parar = () => { clearTimeout(reloj); reloj = null; };
  caja.addEventListener("pointerdown", (e) => {
    parar();
    if (e.pointerType !== "touch" || !e.isPrimary || e.target.closest("input, select, textarea, .celda-editando")) return;
    x0 = e.clientX; y0 = e.clientY;
    const blanco = e.target;
    reloj = setTimeout(() => {
      reloj = null;
      if (!blanco.isConnected) return;
      blanco.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: x0, clientY: y0, button: 2 }));
      tragar = Date.now() + 10000; // aunque el dedo siga apretado un rato
    }, ESPERA);
  });
  caja.addEventListener("pointermove", (e) => { if (reloj && Math.hypot(e.clientX - x0, e.clientY - y0) > TEMBLOR) parar(); });
  for (const t of ["pointerup", "pointercancel", "contextmenu"]) caja.addEventListener(t, (e) => { if (e.isTrusted) parar(); });
}
