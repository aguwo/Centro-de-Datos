// Paso 296: las notas de la ficha, con formato. Se leen dibujadas (títulos, negritas, listas, casillas, enlaces, tablas) y
// al tocarlas se escriben, con una barra de formato arriba. Se guardan solas al salir. Nunca se arma HTML con el texto:
// todo se dibuja con textContent y solo se enlazan direcciones http(s) (nota-texto.js y texto.js).
import { el, datos } from "./base.js";
import { avisarEnFicha } from "./ficha.js";
import { avisoLargo } from "./revisar.js";
import { cambiar } from "./acciones.js";
import { leerLinea } from "./texto.js";
import { leerNota, marcarCasilla, darFormato, alEnter } from "./nota-texto.js";

const piezas = (lista) => lista.map((p) => {
  // Adentro de una negrita puede ir un enlace o una cursiva: se lee de nuevo (siempre es más corto, así que termina).
  if (p.tipo === "negrita" || p.tipo === "cursiva") return el(p.tipo === "negrita" ? "strong" : "em", {}, ...piezas(leerLinea(p.texto)));
  if (p.tipo === "codigo") return el("code", { textContent: p.texto });
  if (p.tipo === "enlace") return el("a", { href: p.url, target: "_blank", rel: "noopener noreferrer", textContent: p.texto });
  return p.texto;
});

function dibujarLista(b, alMarcar) {
  const l = el(b.numerada ? "ol" : "ul", {}, ...b.items.map((i) => {
    const adentro = i.dentro.map((d) => dibujarLista(d, alMarcar));
    const li = i.hecho === null ? el("li", {}, ...piezas(i.piezas), ...adentro)
      : el("li", { className: "casilla" + (i.hecho ? " hecha" : "") }, el("label", {},
        el("input", { type: "checkbox", checked: i.hecho, disabled: !alMarcar, onchange: (e) => alMarcar(i.linea, e.target.checked) }), el("span", {}, ...piezas(i.piezas))), ...adentro);
    li.dataset.linea = i.linea;
    return li;
  }));
  if (b.numerada && b.desde !== 1) l.start = b.desde;
  return l;
}
export function dibujarNota(texto, alMarcar) {
  return leerNota(texto).map((b) => {
    const e = b.tipo === "titulo" ? el("h" + Math.min(6, b.nivel + 2), {}, ...piezas(b.piezas))
      : b.tipo === "lista" ? dibujarLista(b, alMarcar)
      : b.tipo === "codigo" ? el("pre", {}, el("code", { textContent: b.texto }))
      : b.tipo === "raya" ? el("hr")
      : b.tipo === "tabla" ? el("div", { className: "tabla-nota" }, el("table", {}, el("thead", {}, el("tr", {}, ...b.cabeza.map((c) => el("th", {}, ...piezas(c))))),
        el("tbody", {}, ...b.filas.map((f) => el("tr", {}, ...f.map((c) => el("td", {}, ...piezas(c))))))))
      : el(b.tipo === "cita" ? "blockquote" : "p", {}, ...piezas(b.piezas));
    e.dataset.linea = b.linea;
    return e;
  });
}

const BOTONES = [["negrita", "B", "Negrita (Ctrl+B)"], ["cursiva", "I", "Cursiva (Ctrl+I)"], ["titulo", "Título", "Título"], ["lista", "Lista", "Lista con viñetas"],
  ["numerada", "1. 2. 3.", "Lista numerada"], ["casilla", "Casillas", "Lista de casillas"], ["enlace", "Enlace", "Enlace (Ctrl+K)"]];
const ATAJOS = { b: "negrita", i: "cursiva", k: "enlace" };

// La caja de notas de n. alTerminar se llama al salir de escribir (la ficha se vuelve a dibujar con lo que haya llegado).
export function cajaDeNotas(n, { lector = false, alTerminar }) {
  const caja = el("section", { className: "caja-notas", ariaLabel: "Notas" });
  const ahora = () => datos.nodo.get(n.id) ?? n;

  function leer() {
    const texto = ahora().contenido ?? "";
    caja.classList.remove("editando");
    const marcar = lector ? null : (linea, hecho) => {
      // Si la nota cambió desde que se dibujó, esa línea puede ser otra: se muestra la de ahora y no se marca nada.
      const nuevo = (ahora().contenido ?? "") === texto ? marcarCasilla(texto, linea, hecho) : null;
      if (nuevo === null) leer(); else cambiar(ahora(), { contenido: nuevo });
    };
    const hoja = el("div", { className: "nota-leida" }, ...(texto.trim() ? dibujarNota(texto, marcar) : [el("p", { className: "vacio", textContent: lector ? "Sin notas" : "Escribe una nota, una idea o un enlace…" })]));
    if (!lector) hoja.onclick = (e) => {
      if (e.target.closest("a, label") || !getSelection().isCollapsed) return; // un enlace, una casilla o copiar un trozo
      escribir(Number(e.target.closest("[data-linea]")?.dataset.linea ?? -1));
    };
    caja.replaceChildren(hoja, lector ? "" : el("button", { type: "button", className: "editar-notas", textContent: "Editar", ariaLabel: "Editar las notas", onclick: () => escribir(-1) }));
  }

  // linea = la que se tocó: el cursor queda al final de ella (-1: al final de la nota).
  function escribir(linea) {
    const cuadro = el("textarea", { className: "notas-ficha", value: ahora().contenido ?? "", placeholder: "Escribe una nota, una idea o un enlace…", ariaLabel: "Notas" });
    const crecer = () => {
      if (CSS.supports("field-sizing", "content")) return;
      const hoja = caja.closest(".hoja-ficha"), y = hoja?.scrollTop; // al encogerlo para medirlo, la hoja no salta
      cuadro.style.height = "auto"; cuadro.style.height = cuadro.scrollHeight + "px";
      if (hoja) hoja.scrollTop = y;
    };
    const poner = (c) => {
      if (!c) return;
      cuadro.focus();
      cuadro.setSelectionRange(c.desde, c.hasta);
      // execCommand deja que Ctrl+Z lo deshaga; donde no exista, se cambia directo.
      if (!document.execCommand(c.nuevo ? "insertText" : "delete", false, c.nuevo) && cuadro.value.slice(c.desde, c.desde + c.nuevo.length) !== c.nuevo) cuadro.setRangeText(c.nuevo, c.desde, c.hasta);
      cuadro.setSelectionRange(c.ini, c.fin);
      crecer();
    };
    const formato = (accion) => poner(darFormato(cuadro.value, cuadro.selectionStart, cuadro.selectionEnd, accion));
    let guardado = cuadro.value;
    const guardar = () => { // a mano y no con «change»: lo que pone la barra no siempre lo dispara
      if (cuadro.value === guardado) return;
      const aviso = avisoLargo(ahora().titulo, guardado.length, cuadro.value.length);
      if (aviso) avisarEnFicha(n.id, aviso); // solo al pasar un tope (revisar.js): no frena el guardado
      guardado = cuadro.value;
      cambiar(ahora(), { contenido: guardado.trim() ? guardado.trimEnd() : null });
    };
    const terminar = (igual = false) => {
      if (!caja.isConnected || !caja.classList.contains("editando") || (!igual && caja.contains(document.activeElement))) return;
      leer();
      alTerminar?.();
    };
    cuadro.oninput = crecer;
    const salir = (e) => {
      guardar();
      if (caja.contains(e.relatedTarget) || caja.contains(document.activeElement)) return; // va a la barra, o cambió de ventana
      // Se cierra después del clic que la sacó: si la hoja cambia de alto antes, el toque caería en otra cosa.
      const fin = () => { clearTimeout(espera); document.removeEventListener("click", fin); terminar(); }, espera = setTimeout(fin, 350);
      document.addEventListener("click", fin);
    };
    cuadro.onblur = salir;
    const listo = () => { // la ficha se dibuja de nuevo: el foco va al «Editar» de la nueva
      const ventana = caja.closest("dialog");
      guardar();
      terminar(true);
      ventana?.querySelector(".editar-notas")?.focus({ preventScroll: true });
    };
    cuadro.onkeydown = (e) => {
      if (e.isComposing) return;
      const atajo = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && ATAJOS[e.key.toLowerCase()];
      const enter = e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.metaKey && cuadro.selectionStart === cuadro.selectionEnd && alEnter(cuadro.value, cuadro.selectionStart);
      if (atajo) formato(atajo);
      else if (enter) poner(enter);
      else if (e.key === "Escape") listo(); // deja de escribir (queda guardado), no cierra la ficha
      else return;
      e.preventDefault(); e.stopPropagation();
    };
    const barra = el("div", { className: "barra-formato", role: "toolbar", ariaLabel: "Formato", onmousedown: (e) => e.preventDefault(), // el cuadro no pierde el foco
      onkeydown: (e) => { // con teclado: Mayús+Tab llega a la barra y las flechas la recorren
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return cuadro.focus(); }
        const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key], botones = [...barra.children], i = botones.indexOf(document.activeElement);
        if (!paso || i < 0) return;
        e.preventDefault();
        const otro = botones[(i + paso + botones.length) % botones.length];
        botones.forEach((b) => { b.tabIndex = b === otro ? 0 : -1; });
        otro.focus();
      } },
      ...BOTONES.map(([accion, texto, titulo]) => el("button", { type: "button", className: "formato-" + accion, textContent: texto, title: titulo, ariaLabel: titulo, tabIndex: -1, onclick: () => formato(accion) })),
      el("button", { type: "button", className: "listo", textContent: "Listo", tabIndex: -1, onclick: listo }));
    barra.firstChild.tabIndex = 0;
    barra.addEventListener("focusout", salir);
    caja.classList.add("editando");
    caja.replaceChildren(barra, cuadro);
    crecer();
    const fin = linea < 0 ? cuadro.value.length : cuadro.value.split("\n").slice(0, linea + 1).join("\n").length;
    cuadro.focus({ preventScroll: linea >= 0 });
    cuadro.setSelectionRange(fin, fin);
  }

  leer();
  return caja;
}
