// Paso 249 («Decisión 2026-12-08: las vistas con bloques van en páginas, no en Archivos»): una carpeta se convierte en
// página con clic derecho, sale en la barra lateral y aquí se arma con bloques: secciones, pestañas, chips, la tabla y
// la vista de fábrica. Archivos queda con Íconos, Lista y Detalles.
// Sin SQL: cada página es una fila de disposiciones (pagina:<id>). Su vista usa las mismas llaves que usaba Archivos
// (carpeta:<id> y tipo:<clave>, secciones.js), así que lo que ya habías armado aparece aquí. Quitar la página no la borra.
import { el, datos, db, escribir, avisar, irA } from "./base.js";
import { hoyTexto } from "./fechas.js";
import { insignia } from "./dibujos.js";
import { iconoDe } from "./formas.js";
import { menuEn } from "./menu.js";
import { opcionesDe } from "./clic-derecho.js";
import { mostrarPanel, formulario } from "./panel.js";
import { cabe } from "./acciones.js";
import { seccion, barraDeBloque, vistaDe, guardarVista, borrarVistaDeCarpeta, editorDeVista } from "./secciones.js";
import { recetaDe, conCambio, vistaDeFabrica, sumarNuevas, sinMarca, llaveDePagina, idsDePaginas } from "./vista-carpeta.js";
import { armarBloque } from "./bloque.js";
import { anchoDe } from "./resumenes.js";
import { esCarpeta, enOrden, carpetasDe, todoDentro, colorDeCarpeta, resumen } from "./piezas.js";

// ---------- Cuáles son páginas ----------
export const esPagina = (id) => datos.disposiciones.has(llaveDePagina(id));
// Las que van en la barra, por nombre. Una carpeta archivada no sale (si la recuperas, vuelve).
export const paginas = () => idsDePaginas(datos.disposiciones).map((id) => datos.nodo.get(id)).filter(Boolean)
  .sort((a, b) => a.titulo.localeCompare(b.titulo, "es"));

export const abrirPagina = (id) => irA("pagina", { carpeta: id });
export const verEnArchivos = (id) => irA("archivos", { carpeta: id, buscar: "", elegidos: new Set() });
function ponerPagina(n) {
  const llave = llaveDePagina(n.id);
  return escribir(db.from("disposiciones").upsert({ apartado: llave, columnas: [] }, { onConflict: "owner_id,apartado" }),
    () => datos.disposiciones.set(llave, []));
}
function quitarPagina(n) {
  const llave = llaveDePagina(n.id);
  return escribir(db.from("disposiciones").delete().eq("apartado", llave), () => datos.disposiciones.delete(llave));
}
function convertir(n) {
  ponerPagina(n);
  abrirPagina(n.id);
}
function dejarDeSer(n) {
  const estabaAhi = location.hash === "#pagina:" + n.id;
  quitarPagina(n);
  if (estabaAhi) verEnArchivos(n.id);
  avisar(`«${n.titulo}» ya no está en la barra`, { texto: "Deshacer", hacer: () => ponerPagina(n) });
}
// Lo que el clic derecho de una carpeta ofrece sobre su página (Archivos, la barra y la propia página).
export const opcionesDePagina = (n) => (esPagina(n.id)
  ? [location.hash !== "#pagina:" + n.id && { texto: "Abrir su página", hacer: () => abrirPagina(n.id) }, { texto: "Dejar de ser página", hacer: () => dejarDeSer(n) }]
  : [{ texto: "Convertir en página", hacer: () => convertir(n) }]);

// ---------- Lo que puede mostrar una sección de una vista (paso 116) ----------
// El título de cada una. Qué cosas trae lo dice su receta (receta.js deVistaVieja) y las busca consulta.js (paso 245).
// Las que llevan algo después de «:» (tipo:tarea, carpeta:<id>) se arman con eso.
const MUESTRA = {
  carpetas: () => "Carpetas",
  archivos: () => "Lo suelto",
  todo: () => "Todo lo de adentro",
  // La categoría de otra persona (proyecto compartido) no está entre las tuyas: su nombre viene en la cosa.
  tipo: (clave) => datos.tipo.get(clave)?.nombre ?? datos.nodos.find((x) => x.tipos.clave === clave)?.tipos.nombre ?? clave,
  carpeta: (otra) => datos.nodo.get(otra)?.titulo ?? "Otra carpeta",
};
function tituloDe(m) {
  const [k, arg] = m.split(/:(.*)/);
  return MUESTRA[k]?.(arg);
}
// Lo que se puede elegir en esta carpeta: lo general, cada categoría que hay adentro y cada carpeta suya.
function muestrasDe(n) {
  const categorias = new Map(todoDentro(n.id).filter((x) => !esCarpeta(x)).map((x) => [x.tipos.clave, x.tipos.nombre]));
  return [["carpetas", "Sus carpetas"], ["archivos", "Lo suelto"], ["todo", "Todo lo de adentro"],
    ...[...categorias].map(([k, nombre]) => ["tipo:" + k, `${nombre}: todas las de adentro`]),
    ...carpetasDe(n.id).map((c) => ["carpeta:" + c.id, `Lo de ${c.titulo}`])];
}
// Paso 248: la vista de fábrica de una carpeta, según lo que tiene adentro.
function fabricaDe(n) {
  const adentro = todoDentro(n.id).filter((x) => !esCarpeta(x));
  const claves = [...new Set(adentro.map((x) => x.tipos.clave))].sort((a, b) => (datos.tipo.get(a)?.orden ?? 99) - (datos.tipo.get(b)?.orden ?? 99));
  return vistaDeFabrica({ carpetas: carpetasDe(n.id).length > 0, categorias: claves });
}
// Para empezar a editar una carpeta vacía.
const DE_SIEMPRE = [{ muestra: "carpetas", como: "tarjetas" }, { muestra: "archivos", como: "tarjetas" }];

// ---------- La página (widget "pagina-carpeta") ----------
// ctx.carpeta: de qué carpeta es (la pone la barra o la dirección, #pagina:<id>). ctx.editandoVista: el borrador.
export function paginaCarpeta(v, ctx) {
  const cabeza = el("div", { className: "cabeza-carpeta" });
  const cuerpo = el("div", { className: "cuerpo-pagina" });
  v.append(cabeza, cuerpo);
  let armada; // la carpeta que se dibujó la vez anterior

  // Un toque abre: una carpeta, su página (o Archivos, si no es página); lo demás, su ficha.
  const abrir = (x) => x && (!esCarpeta(x) ? mostrarPanel(x.id) : esPagina(x.id) ? abrirPagina(x.id) : verEnArchivos(x.id));
  const nodoDe = (e) => { const item = e.target.closest("[data-id]"); return item && { item, n: datos.nodo.get(item.dataset.id) }; };
  cuerpo.onclick = (e) => {
    const t = nodoDe(e), b = e.target.closest("button");
    // Los botones propios de una forma (marcar hecha, anotar...) hacen lo suyo.
    if (t && !(b && b !== t.item && !b.matches(".abrir-forma"))) abrir(t.n);
  };
  cuerpo.onkeydown = (e) => {
    if (e.key !== "Enter" || e.target.matches("button, input, select, textarea") || !e.target.dataset.id) return;
    e.preventDefault();
    abrir(datos.nodo.get(e.target.dataset.id));
  };
  v.oncontextmenu = (e) => {
    if (e.target.closest("input, textarea, select")) return;
    const n = nodoDe(e)?.n;
    if (!n) return;
    menuEn(e, esCarpeta(n) ? [{ texto: "Ver en Archivos", hacer: () => verEnArchivos(n.id) }, ...opcionesDePagina(n), "-", ...opcionesDe(n)] : opcionesDe(n));
  };

  return function dibujar() {
    if (!datos.cargado) return;
    const n = datos.nodo.get(ctx.carpeta);
    if (ctx.carpeta !== armada) ctx.editandoVista = null;
    // Con una celda a medio escribir no se redibuja (un cambio de afuera la borraría).
    else if (cuerpo.querySelector(".celda-editando")?.contains(document.activeElement)) return;
    armada = ctx.carpeta;
    if (!n || !esPagina(n.id)) {
      cabeza.replaceChildren();
      return cuerpo.replaceChildren(el("p", { className: "vacio entero", textContent: "Esta página ya no está. Haz clic derecho en una carpeta de Archivos para convertirla en página." }),
        el("button", { textContent: "Ir a Archivos", onclick: () => irA("archivos") }));
    }
    if (!v.closest(".oculto")) document.title = n.titulo + " · Martita";

    const guardada = vistaDe(n), fabrica = fabricaDe(n);
    const suya = guardada && { ...guardada, secciones: sumarNuevas(guardada.secciones, fabrica) };
    const secciones = ctx.editandoVista ?? suya?.secciones ?? fabrica;

    cabeza.replaceChildren(
      insignia(iconoDe(n), colorDeCarpeta(n), "grande"),
      el("div", { className: "nombre-carpeta" }, el("h3", { textContent: n.titulo }), el("small", { textContent: [n.tipos.nombre, resumen(n.id)].join(" · ") })),
      el("div", { className: "acciones-carpeta" },
        el("button", { textContent: "Editar vista", ariaPressed: String(!!ctx.editandoVista),
          onclick: () => ctx.cambiar({ editandoVista: ctx.editandoVista ? null : (suya?.secciones ?? fabrica ?? DE_SIEMPRE) }) }),
        el("button", { textContent: "⋯", ariaLabel: "Más de esta página", ariaHasPopup: "menu",
          onclick: (e) => menuEn(e, [{ texto: "Ver en Archivos", hacer: () => verEnArchivos(n.id) }, ...opcionesDePagina(n)]) }),
        el("button", { className: "principal", textContent: "+ Nuevo aquí", onclick: () => nuevoEn(n) })));

    // Paso 248: lo que tocas en un bloque se guarda donde vive la vista (esta carpeta o su categoría). Editando, va al
    // borrador. En la de fábrica, pasa a ser la vista de esta carpeta, y se puede deshacer.
    const guardarCambio = (i, cambio) => {
      // Desde la de fábrica van marcadas, para que sigan sumando lo nuevo (vista-carpeta.js sumarNuevas).
      const nuevas = conCambio(suya || ctx.editandoVista ? secciones : secciones.map((s) => ({ ...s, fabrica: true })), i, cambio);
      if (ctx.editandoVista) return ctx.cambiar({ editandoVista: nuevas });
      guardarVista(n, suya?.de ?? "carpeta", nuevas);
      if (!suya) avisar("Quedó como la vista de esta carpeta", { texto: "Deshacer", hacer: () => borrarVistaDeCarpeta(n) });
    };
    // Paso 245: cada sección es un bloque: su receta y sus cosas.
    const hoy = hoyTexto();
    const bloques = (secciones ?? []).flatMap((s, i) => {
      const receta = recetaDe(s);
      if (!receta) return [];
      const b = armarBloque(receta, datos, { hoy, aqui: n.id });
      const sinChips = s.filtro || s.periodo ? armarBloque(recetaDe({ muestra: s.muestra, como: s.como }), datos, { hoy, aqui: n.id }) : b;
      return [{ ...b, s, i, todas: sinChips.cosas, titulo: tituloDe(s.muestra), calculo: receta.calcular,
        cosas: [...b.cosas].sort((x, y) => esCarpeta(y) - esCarpeta(x) || enOrden(x, y)) }];
    });
    const editor = ctx.editandoVista && editorDeVista(ctx.editandoVista, { muestras: muestrasDe(n), tipo: n.tipos.nombre, actual: suya,
      cambiar: (borrador) => ctx.cambiar({ editandoVista: borrador }),
      guardar: (de, lista = ctx.editandoVista) => { guardarVista(n, de, lista && sinMarca(lista)); ctx.cambiar({ editandoVista: null }); },
      cancelar: () => ctx.cambiar({ editandoVista: null }) });
    // Paso 246: al redibujar, la tabla queda desplazada donde estaba y el teclado en la misma celda.
    const redibujar = () => ctx.cambiar({});
    const corridas = new Map([...cuerpo.querySelectorAll(".tabla-bloque")].map((x) => [x.dataset.llave, x.scrollLeft]));
    const { celda, id: cosa } = cuerpo.contains(document.activeElement) ? document.activeElement.dataset : {};
    cuerpo.replaceChildren(editor || "", ...bloques.map((b) => {
      const llave = `${n.id}:${b.i}:${b.s.muestra}`, cambiar = (cambio) => guardarCambio(b.i, cambio);
      const bloque = seccion(b.titulo, b, { llave, s: b.s, calculo: b.calculo, estado: b.s.tabla, elegir: (tabla) => cambiar({ tabla }), redibujar },
        barraDeBloque(b.s, { todas: b.todas, cosas: b.cosas, llave, cambiar }));
      bloque.dataset.ancho = anchoDe(b.s); // paso 250: cuántos espacios de la cuadrícula ocupa
      return bloque;
    }), secciones || editor ? "" : el("p", { className: "vacio entero", textContent: "Esta página está vacía. Crea lo primero con «+ Nuevo aquí»." }));
    // Aquí no hay cursor de carpeta: cada cosa se alcanza con Tab.
    for (const x of cuerpo.querySelectorAll("[data-id]")) if (!x.querySelector(".abrir-forma")) x.tabIndex = 0;
    for (const x of cuerpo.querySelectorAll(".tabla-bloque")) x.scrollLeft = corridas.get(x.dataset.llave) ?? 0;
    // En un bloque angosto las pestañas son un solo chip: el teclado cae ahí.
    const marcada = (llave) => [...cuerpo.querySelectorAll("[data-celda]")].find((x) => x.dataset.celda === llave);
    if (celda) (marcada(celda) ?? marcada(celda.replace(/\|barra\|[^|]+$/, "|barra|como")))?.focus();
    else if (cosa) cuerpo.querySelector(`[data-id="${CSS.escape(cosa)}"]`)?.focus();
  };
}

// «+ Nuevo aquí»: el formulario de siempre, con los tipos que pueden ir dentro de esta carpeta, y ya metido en ella.
function nuevoEn(n) {
  const tipos = datos.tipos.filter((t) => cabe(t.clave, n.id)).map((t) => t.clave);
  formulario(null, { tipos: tipos.length ? tipos : undefined, dentro: n.id });
}
