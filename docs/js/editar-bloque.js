// «Editar bloque»: el panel de un bloque programado, con clic derecho en él. Nombre, sus ajustes (los que declaró en su
// manifiesto), ancho, pedir un cambio, volver al original y quitarlo. Todo queda en la página donde está: no cambia el
// código ni lo que ven otros. No sabe dónde se guarda: se lo dice quien lo abre (pagina.js, franja.js, programados.js).
import { el, avisar, flotante } from "./base.js";
import { valoresDe } from "./manifiesto.js";
import { anchoDe } from "./resumenes.js";

const ANCHOS = [[1, "Chico"], [2, "Medio"], [3, "Grande"], [4, "Completo"]];
const angosto = () => matchMedia("(max-width: 700px)").matches;

// En el celular el panel tapa la mitad de abajo: el bloque sube para que se vea cambiar. Se desliza solo la página
// (scrollIntoView movería también el escritorio que la rodea). Devuelve cómo dejarla como estaba.
function subir(tarjeta) {
  let p = tarjeta.parentElement;
  while (p && !(p.scrollHeight > p.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement;
  p ??= document.scrollingElement; // en el celular se desliza la página entera
  // El último bloque no tendría hacia dónde subir: mientras el panel está abierto, la página tiene ese espacio de más.
  const largo = p === document.scrollingElement ? document.body : p, antes = largo.style.paddingBottom;
  largo.style.paddingBottom = "60dvh";
  const r = p.getBoundingClientRect(), escala = r.height / p.offsetHeight || 1;
  p.scrollBy({ top: (tarjeta.getBoundingClientRect().top - Math.max(0, r.top)) / escala - 16, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  return () => { largo.style.paddingBottom = antes; };
}

/**
 * nombre: el que trae el bloque. tarjeta: su elemento en la página. seccion(): lo guardado ahora ({ titulo, ajustes, ancho }), o null si ya no está.
 * ajustes: una promesa con los que declara. cambiar(cambio) lo guarda (null quita la clave). quitar() y pedirCambio(texto): si se puede.
 */
export function abrirEditarBloque({ nombre, tarjeta, seccion, ajustes, cambiar, conNombre = true, conAncho = true, quitar, pedirCambio }) {
  let declara = [];
  const partes = el("div", { className: "partes-bloque" });
  const poner = (cambio) => {
    if (!seccion()) { d.close(); return avisar("Ese bloque ya no está en esta página."); }
    cambiar(cambio);
    pintar();
  };
  const campo = el("input", { type: "text", maxLength: 80, placeholder: nombre, value: seccion()?.titulo ?? nombre });
  campo.onchange = () => {
    const t = campo.value.trim();
    if (!t) campo.value = nombre;
    if ((t || nombre) !== (seccion()?.titulo ?? nombre)) poner({ titulo: t && t !== nombre ? t : null });
  };
  campo.onkeydown = (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); campo.onchange(); } };

  // Los botones duran mientras el panel está abierto: al elegir cambia solo cuál está marcado, y el teclado no se pierde.
  const segmentos = [];
  const segmento = (titulo, opciones, cual, elegir) => {
    const botones = opciones.map(([valor, texto]) => el("button", { type: "button", textContent: texto, onclick: () => { if (cual() !== valor) elegir(valor); } }));
    segmentos.push(() => botones.forEach((b, i) => { b.ariaPressed = String(opciones[i][0] === cual()); }));
    return el("div", { className: "parte-bloque" }, el("span", { textContent: titulo }), el("div", { className: "segmento", role: "group", ariaLabel: titulo }, ...botones));
  };
  const elegidos = () => valoresDe(declara, seccion()?.ajustes);
  const deAjuste = ({ clave, nombre: titulo, opciones }) => segmento(titulo, opciones.map((o) => [o, o]), () => elegidos()[clave], (valor) => {
    // La de fábrica no se guarda: si mañana el bloque trae otra, la sigue.
    const nuevos = { ...seccion()?.ajustes, [clave]: valor };
    if (valor === opciones[0]) delete nuevos[clave];
    poner({ ajustes: Object.keys(nuevos).length ? nuevos : null });
  });

  const original = el("button", { type: "button", textContent: "Volver al original", onclick: () => {
    const { titulo = null, ajustes: suyos = null, ancho = null } = seccion() ?? {}, sin = { titulo: null, ajustes: null, ...(conAncho && { ancho: null }) };
    d.close();
    cambiar(sin);
    avisar(`«${nombre}» volvió al original`, { texto: "Deshacer", hacer: () => cambiar({ titulo, ajustes: suyos, ...(conAncho && { ancho }) }) });
  } });
  const pintar = () => {
    for (const f of segmentos) f();
    const s = seccion() ?? {};
    original.disabled = !(s.titulo || s.ajustes || (conAncho && s.ancho));
  };

  const pedido = pedirCambio && el("textarea", { rows: 2, placeholder: "Ej. que avise si paso los $50.000 en comida" });
  const pie = el("footer", { className: "pie-bloque" }, original, quitar ? el("button", { type: "button", className: "peligro", textContent: "Quitar", ariaLabel: "Quitar el bloque de esta página", onclick: () => { d.close(); quitar(); } }) : "");
  const d = flotante("Editar bloque", el("div", { className: "cuerpo-editar" },
    conNombre ? el("label", { className: "parte-bloque" }, el("span", { textContent: "Nombre" }), campo) : "",
    partes,
    conAncho ? segmento("Ancho", ANCHOS, () => anchoDe(seccion() ?? {}), (ancho) => poner({ ancho })) : "",
    pedido ? el("div", { className: "parte-bloque" }, el("label", {}, el("span", { textContent: "¿Quieres otra cosa?" }), pedido),
      el("button", { type: "button", textContent: "Pedir un cambio", onclick: () => { d.close(); pedirCambio(pedido.value.trim()); } })) : ""), pie);
  d.classList.add("panel-bloque");
  const r = tarjeta.getBoundingClientRect();
  d.classList.toggle("a-la-izquierda", r.left > innerWidth / 3); // al otro lado del bloque, para verlo cambiar
  const bajar = angosto() ? subir(tarjeta) : null;
  // Atrás del navegador con el panel abierto: ya es otra página.
  const irse = () => d.close();
  addEventListener("hashchange", irse);
  d.addEventListener("close", () => { removeEventListener("hashchange", irse); bajar?.(); }, { once: true });
  pintar();
  ajustes.then((xs) => { declara = xs ?? []; partes.replaceChildren(...declara.map(deAjuste)); pintar(); },
    () => partes.replaceChildren(el("p", { className: "pista", textContent: "No se pudieron leer sus ajustes. Cierra y prueba de nuevo." })));
}
