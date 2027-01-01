// Paso 249 («Decisión 2026-12-08: las vistas con bloques van en páginas, no en Archivos»): una carpeta se convierte en
// página con clic derecho, sale en la barra lateral y aquí se arma con bloques: secciones, pestañas, chips, la tabla y
// la vista de fábrica. Archivos queda con Íconos, Lista y Detalles.
// Sin SQL: cada página es una fila de disposiciones (pagina:<id>). Su vista usa las mismas llaves que usaba Archivos
// (carpeta:<id> y tipo:<clave>, secciones.js), así que lo que ya habías armado aparece aquí. Quitar la página no la borra.
import { el, datos, db, escribir, avisar, irA, flotante } from "./base.js";
import { hoyTexto } from "./fechas.js";
import { menuEn } from "./menu.js";
import { opcionesDe } from "./clic-derecho.js";
import { mostrarPanel, formulario } from "./panel.js";
import { cabe } from "./acciones.js";
import { recibeArchivos } from "./adjuntos.js";
import { seccion, barraDeBloque, vistaDe, guardarVista, deshacerVistaDeCarpeta } from "./secciones.js";
import { FORMAS } from "./galeria-formas.js";
import { opcionesDeBloque, editarBloques, paginasVivas, conCambiado } from "./menu-bloque.js";
import { alDeslizar } from "./bloques.js";
import { PARTES, familiaDe, partesDe, paginaDe, tipoDePagina, opcionesDeSubpaginas } from "./subpaginas.js";
import { caminoCon, madreDe, fijaDe, conPestana } from "./subpaginas-datos.js";
import { cambiarDeLado, entrar, bloqueSelector } from "./selector-paginas.js";
import { escenario } from "./tipo-pagina.js";
import { hacerMovibles, rejilla, ponerAntes } from "./mover-bloques.js";
import { anchoEn, medidaEn, tamanoConTecla } from "./grilla.js";
import { bloquesLibres, vestirBloque } from "./libre.js";
import { idDe, correrPartes } from "./libre-datos.js";
import { GALERIA } from "./galeria-datos.js";
import { copiar } from "./galeria-bloques.js";
import { recetaDe, conCambio, vistaDeFabrica, sumarNuevas, sinMarca, llaveDePagina, idsDePaginas,
  esProgramado, esSelector, SELECTOR, selectorNuevo, conSelector, conSuQuitado, conPendientes, MARCA, conMarca, fabricaConBloques, llaveDeQuitados, limpiarQuitados, conQuitados, LLAVE_DE_ORDEN, enSuOrden, enSusLugares } from "./vista-carpeta.js";
import { tarjetaProgramada, ponerTarjeta, programadosQueHay, formularioNuevo, PROGRAMADOS } from "./programados.js";
import { pendientesDe, yaPuesto, esperanEn, yaPuestoEn, misBloques, recargarBloques, bloques as programadosDeTodos } from "./bloques-datos.js";
import { armarBloque } from "./bloque.js";
import { crearBloque } from "./crear-bloque.js";
import { TOPES } from "./receta.js";
import { anchoDe, altoDe } from "./resumenes.js";
import { paginaDeGaleria, loQueFalta } from "./conexion-pagina.js";
import { PAGINAS } from "./galeria-paginas-datos.js";
import { esCarpeta, enOrden, carpetasDe, todoDentro } from "./piezas.js";

// ---------- Cuáles son páginas ----------
export const esPagina = (id) => datos.disposiciones.has(llaveDePagina(id));
// Las que van en la barra, en tu orden (paso 252) o por nombre. Una carpeta archivada no sale (si la recuperas, vuelve).
export const paginas = () => enSuOrden(idsDePaginas(datos.disposiciones).map((id) => datos.nodo.get(id)).filter(Boolean),
  datos.disposiciones.get(LLAVE_DE_ORDEN));
export const ordenDePaginas = () => datos.disposiciones.get(LLAVE_DE_ORDEN) ?? [];
export const guardarOrden = (orden) => escribir(db.from("disposiciones").upsert({ apartado: LLAVE_DE_ORDEN, columnas: orden }, { onConflict: "owner_id,apartado" }),
  () => datos.disposiciones.set(LLAVE_DE_ORDEN, orden));
document.addEventListener("abrir-cosa", ({ detail: id }) => {
  const x = datos.nodo.get(id);
  if (x) !esCarpeta(x) ? mostrarPanel(x.id) : caminoDe(x.id) ? abrirSubpagina(x.id) : verEnArchivos(x.id);
});
// Una carpeta que llega a la barra (la arrastraste desde Archivos). Se puede deshacer.
export function sumarALaBarra(n) {
  ponerPagina(n, marcaPara(n));
  avisar(`«${n.titulo}» está en la barra`, { texto: "Deshacer", hacer: () => quitarPagina(n) });
}

export const abrirPagina = (id) => irA("pagina", { carpeta: id });
// Paso 259: las subpáginas. Una carpeta que cuelga de una página se abre como página hija (la dirección queda
// #pagina:<hija>, y atrás del navegador vuelve). Su camino va de la página hasta ella; sin página arriba, null.
export const caminoDe = (id) => caminoCon(id, { disposiciones: datos.disposiciones, padreDe: (x) => datos.padre.get(x) ?? null, esPagina });
export function abrirSubpagina(id) {
  const desde = location.hash.slice(1);
  if (desde.split(":")[1] !== id) history.pushState({ desde }, "", "#pagina:" + id);
  abrirPagina(id);
}
// «← Volver»: si llegaste desde la de arriba, es atrás del navegador; si no (un enlace, recargar), ir a ella.
const volverA = (id) => (history.state?.desde?.split(":")[1] === id ? history.back() : abrirSubpagina(id));
export const verEnArchivos = (id) => irA("archivos", { carpeta: id, buscar: "", elegidos: new Set() });
function ponerPagina(n, columnas = []) {
  const llave = llaveDePagina(n.id);
  return escribir(db.from("disposiciones").upsert({ apartado: llave, columnas }, { onConflict: "owner_id,apartado" }),
    () => datos.disposiciones.set(llave, columnas));
}
// Una carpeta sin vista guardada parte con los bloques programados.
const marcaPara = (n) => (esPagina(n.id) ? datos.disposiciones.get(llaveDePagina(n.id)) : vistaDe(n) ? [] : MARCA);
// Para la galería de páginas: hay que saber si quedó antes de abrirla.
export const guardarPagina = (id) => ponerPagina({ id });
function quitarPagina(n) {
  const llave = llaveDePagina(n.id);
  return escribir(db.from("disposiciones").delete().eq("apartado", llave), () => datos.disposiciones.delete(llave));
}
export function convertirEnPagina(n) {
  ponerPagina(n, marcaPara(n));
  abrirPagina(n.id);
}
export function dejarDeSer(n) {
  const estabaAhi = location.hash.startsWith("#pagina:" + n.id), tenia = datos.disposiciones.get(llaveDePagina(n.id));
  quitarPagina(n);
  if (estabaAhi) verEnArchivos(n.id);
  avisar(`«${n.titulo}» ya no está en la barra`, { texto: "Deshacer", hacer: () => ponerPagina(n, tenia) });
}
// ---------- Lo que puede mostrar una sección de una vista (paso 116) ----------
// El título de cada una. Qué cosas trae lo dice su receta (receta.js deVistaVieja) y las busca consulta.js (paso 245).
// Las que llevan algo después de «:» (tipo:tarea, carpeta:<id>) se arman con eso.
const MUESTRA = {
  esta: () => "Esta carpeta",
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
// Paso 248: la vista de fábrica de una carpeta, según lo que tiene adentro.
function fabricaDe(n) {
  const cosas = todoDentro(n.id).filter((x) => !esCarpeta(x));
  const claves = [...new Set(cosas.map((x) => x.tipos.clave))].sort((a, b) => (datos.tipo.get(a)?.orden ?? 99) - (datos.tipo.get(b)?.orden ?? 99));
  // Paso 259: y las carpetas de adentro, por si alguna categoría trae su fábrica (un ramo, la carpeta de los ramos).
  const carpetas = todoDentro(n.id).filter(esCarpeta).sort(enOrden).map((c) => ({ id: c.id, titulo: c.titulo, clave: c.tipos.clave, props: c.props }));
  const de = { carpetas: carpetasDe(n.id).length > 0, categorias: claves, clave: n.tipos.clave, adentro: carpetas };
  // Una subpágina hereda la manera de su página. Con todos los bloques apagados, las formas de siempre.
  const arriba = caminoDe(n.id)?.[0];
  const apagados = !programadosDeTodos.falta && (programadosDeTodos.apagados?.has("todos") || (!programadosDeTodos.apagados && programadosDeTodos.fallo));
  return (!apagados && conMarca(datos.disposiciones.get(llaveDePagina(arriba ?? n.id))) && fabricaConBloques(de)) || vistaDeFabrica(de);
}
// Los que esperan su lugar en esta carpeta: los que dejó tu IA y los que pusiste desde «Propiedades».
const esperanAqui = (id) => [...new Set([...pendientesDe(id).map((b) => b.id), ...esperanEn(id)])];
// Para empezar a editar una carpeta vacía.
const DE_SIEMPRE = [{ muestra: "carpetas", como: "tarjetas" }, { muestra: "archivos", como: "tarjetas" }];

// ---------- La página (widget "pagina-carpeta") ----------
// ctx.carpeta: de qué carpeta es (la pone la barra o la dirección, #pagina:<id>). ctx.editandoVista: el borrador.
// En una página Normal los bloques van libres: donde los dejes y del tamaño que quieras (libre.js). Mientras no muevas
// nada se ve en la grilla de siempre (4 columnas; 2 en el celular), que es también la de las páginas Fija y Lienzo.
// «Listo» guarda. Fuera de «Editar página» los bloques no se mueven.
const claveDe = new WeakMap(); // cada sección del borrador, una clave fija (para animar al moverla)
let claves = 0;
const clave = (s) => { if (!claveDe.has(s)) claveDe.set(s, "b" + ++claves); return claveDe.get(s); };
const heredar = (nueva, vieja) => { claveDe.set(nueva, clave(vieja)); return nueva; }; // la misma sección, cambiada

export function paginaCarpeta(v, ctx) {
  const cabeza = el("div", { className: "cabeza-carpeta" });
  const cuerpo = el("div", { className: "cuerpo-pagina" });
  const anuncio = el("p", { className: "para-lector", ariaLive: "polite" });
  const crear = crearBloque(); // paso 311: después de los bloques, fuera de la grilla
  const inicio = el("section", { className: "inicio-pagina", ariaLabel: "Para empezar", hidden: true }); // si a una página de la galería le falta algo
  const partes = el("div", { className: "partes-pagina", hidden: true }); // en una página Fija o Lienzo, el selector va aquí: fijo arriba, fuera del marco
  v.append(cabeza, inicio, partes, cuerpo, crear.caja, anuncio);
  // Soltar un archivo aquí no lo sube, pero tampoco deja que el navegador lo abra y se vaya de la web.
  recibeArchivos(v, () => avisar("Los archivos se suben desde Archivos", { texto: "Ver en Archivos", hacer: () => verEnArchivos(ctx.carpeta) }));
  v.dataset.menuPagina = ""; v.opcionesDePagina = () => (editando() ? [] : [...deLaPagina().antes, ...crear.opciones(), ...deLaPagina().despues]); v.pedirBloque = () => crear.abrir(); // paso 329: el clic derecho en lo vacío (menu.js)
  let armada; // la carpeta que se dibujó la vez anterior
  const SIN_OPCIONES = () => ({ antes: [], despues: [] });
  let deLaPagina = SIN_OPCIONES; // lo de la página en el menú de lo vacío (no hay botones arriba): lo pone cada dibujo
  let selector = null, llaveDePartes = "", partesDeAhora = [];
  const escena = escenario({ redibujar: () => dibujar(), hijos: () => [cuerpo], pagina: () => v.closest(".con-widgets") });
  // La dirección dice en qué pestaña estás (carcasa.js): la lee de aquí y, al volver atrás, la pide.
  ctx.pestana = () => (partesDeAhora.length && selector ? selector.pestana() : null);
  ctx.abrirPestana = (p) => selector?.abrir(p);
  const claveDePagina = () => conPestana(ctx.carpeta, ctx.pestana());
  function ponerTipo() {
    ubicarSelector();
    escena.poner(editando() ? "normal" : tipoDePagina(claveDePagina()), claveDePagina());
  }
  alDeslizar(cuerpo, (paso) => { if (!editando()) selector?.vecino(paso); }); // una sola vez: la vista pasa de carpeta en carpeta
  // La parte elegida es la que se ve y la que se edita; las demás se esconden (un bloque escondido no corre).
  let parteEditada = null; // la parte en que empezaste a editar: manda hasta salir, aunque la dejes sin bloques
  const parteVista = () => (selector ? partesDeAhora[selector.actual()] ?? null : null);
  // Lo que cambia de lado al pasar de una a otra: todo menos el selector.
  const losDeAqui = () => [...cuerpo.children].filter((x) => !x.hidden && !x.matches(".bloque-selector, .de-edicion"));
  const enMarco = () => !editando() && tipoDePagina(claveDePagina()) !== "normal";
  function ubicarSelector() {
    const x = tarjetas.get(SELECTOR)?.seccion, va = x && enMarco();
    if (x && va !== (x.parentElement === partes)) {
      if (va) ponerAntes(partes, x, null); else ponerAntes(cuerpo, x, [...cuerpo.children].find((y) => Number(y.dataset.i) > Number(x.dataset.i)) ?? null);
      if (va) { x.classList.remove("mini", "micro", "apretado"); for (const p of ["translate", "width", "height", "z-index", "--alto-bloque"]) x.style.removeProperty(p); } // lo que le puso la página libre
      x.acomodar();
    }
    partes.hidden = !partes.childElementCount;
  }
  const verParte = (lista, lado) => {
    const parte = editando() ? parteEditada : parteVista();
    // Lo que no es de ninguna parte (va en todas) se ve al mirar, pero no al editar una: moverlo o quitarlo cambiaría las demás.
    for (const x of cuerpo.children) if (!x.matches(".de-edicion, .bloque-selector")) x.hidden = !!parte && (editando() || !!x.dataset.parte) && x.dataset.parte !== parte;
    if (!editando()) libre.colocar();
    if (lado) entrar(losDeAqui(), lado);
  };
  function armarSelector(n, suyas, enEdicion) {
    const lista = partesDeAhora = partesDe(suyas), familia = familiaDe(n.id, lista.map((p) => ({ b: PARTES[p], grilla: el("div") })));
    const llave = familia?.firma ?? "";
    if (!enEdicion && llave !== llaveDePartes) {
      llaveDePartes = llave;
      selector = familia ? familia.armar({ contenido: () => losDeAqui(), cambiar: (id) => crear.cambiar(id), bloque: { entero: () => enMarco(), mover: () => editarBloque(SELECTOR), quitar: () => quitarYa(secciones.findIndex(esSelector)) }, pedida: ctx.pedida, alElegir: (_, lado, solo) => {
        ctx.pedida = null;
        cambiarDeLado(losDeAqui(), lado, () => { verParte(lista, lado); ponerTipo(); });
        if (!solo) history.pushState(null, "", `#pagina:${n.id}:${selector.pestana()}`);
      } }) : null;
      ctx.pedida = null;
    }
  }
  let antes = null; // cómo estaba la vista al empezar a editar
  let enfocar = null; // el bloque (su lugar) que se queda con el teclado después de redibujar
  let secciones = []; // las del último dibujo
  let mover = () => {}, tamano = () => {}, moverConTecla = () => {}; // los pone cada dibujo (dependen de la carpeta)
  let empezarAEditar = () => {}, quitarYa = () => {}; // los pone cada dibujo (con las secciones y la carpeta de ese momento)
  // Lo que ofrece un bloque entero: su «⋯», el clic derecho fuera de las cosas y el dedo apretado. El mismo menú en todos.
  const delBloque = (i) => (esProgramado(secciones[i]) ? tarjetas.get(idDe(secciones[i]))?.opciones() ?? []
    : opcionesDeBloque({ nombre: secciones[i]?.apariencia?.nombre ?? secciones[i]?.titulo ?? tituloDe(secciones[i]?.muestra) ?? "Bloque", libre: secciones[i] ? deLibre(secciones[i]) : [], mover: () => editarSeccion(secciones[i]), quitar: () => quitarYa(i) }));
  const editando = () => !!ctx.editandoVista;
  // Libre: la página es Normal (el tipo guardado; editando, todas se dibujan como normales).
  let tipoEditado = null;
  const esNormal = () => (editando() ? tipoEditado : tipoDePagina(claveDePagina())) === "normal";
  let paraLibre = {}; // lo que depende de la carpeta; lo pone cada dibujo
  const libre = bloquesLibres(cuerpo, { secciones: () => secciones, normal: esNormal, editando: () => editando() && esNormal(), clave, heredar, tope: TOPES.bloques,
    cambiar: (nuevas, i) => { enfocar = i; ctx.cambiar({ editandoVista: nuevas }); }, redibujar: () => ctx.cambiar({}), listo: () => paraLibre.listo(),
    nombre: (s) => paraLibre.nombre(s), nombreDeSiempre: (s) => paraLibre.nombreDeSiempre(s), nuevos: () => paraLibre.nuevos(), nueva: (id) => (id === SELECTOR ? selectorNuevo() : { programado: id, ...(parteEditada && { parte: parteEditada }) }), acciones: (i) => paraLibre.acciones(i) });
  // Desde el menú de un bloque, sin estar editando: entra a editar con ese bloque.
  const mismo = (a, b) => (idDe(a) ?? [a.muestra, a.como, a.titulo].join("|")) === (idDe(b) ?? [b.muestra, b.como, b.titulo].join("|"));
  // «Editar bloques»: entra a editar con ese elegido, con sus íconos a la vista.
  function editarSeccion(s) {
    empezarAEditar();
    const x = s && esNormal() && (secciones.find((y) => clave(y) === clave(s)) ?? secciones.find((y) => mismo(y, s))); // con el menú abierto la página pudo redibujarse
    if (x) libre.con(clave(x));
  }
  const editarBloque = (id) => editarSeccion(secciones.find((s) => idDe(s) === id));
  const deLibre = (s) => (esSelector(s) || escena.modo() === "lienzo" || !esNormal() ? [] : [["Apariencia", "pincel", "apariencia"], ["Duplicar", "duplicar", "duplicar"]].map(([texto, icono, que]) => ({ texto, icono, hacer: () => {
    empezarAEditar();
    const x = secciones.find((y) => clave(y) === clave(s)) ?? secciones.find((y) => mismo(y, s)); // con el menú abierto la página pudo redibujarse
    if (x) libre.con(clave(x), que);
  } })));
  // Paso 306: las tarjetas de los bloques programados duran entre dibujos (id del bloque -> tarjeta).
  const tarjetas = new Map();
  const soltar = (menos = new Set()) => { for (const [id, t] of tarjetas) if (!menos.has(id)) { t.desmontar(); tarjetas.delete(id); } };
  const sinLugar = new Set(); // los que no cupieron, para avisarlo una vez
  let quitados = []; // los bloques que se quitaron en esta edición; se guardan con «Listo»
  document.addEventListener("bloques", () => { if (!editando()) dibujar(); }); // llegó uno nuevo para esta página

  // Un toque abre: una carpeta, su página (o su subpágina, paso 259; o Archivos, si no cuelga de ninguna página); lo
  // demás, su ficha.
  // Siempre con su entrada en el historial: el atrás vuelve a esta página, también si la tocada es otra página.
  const abrir = (x) => x && (!esCarpeta(x) ? mostrarPanel(x.id) : caminoDe(x.id) ? abrirSubpagina(x.id) : verEnArchivos(x.id));
  const nodoDe = (e) => { const item = e.target.closest("[data-id]"); return item && { item, n: datos.nodo.get(item.dataset.id) }; };
  cuerpo.onclick = (e) => {
    if (editando()) return; // editando, el contenido no se abre (los bloques se mueven)
    const t = nodoDe(e), b = e.target.closest("button");
    // Los botones propios de una forma (marcar hecha, anotar...) hacen lo suyo.
    if (t && !(b && b !== t.item && !b.matches(".abrir-forma"))) abrir(t.n);
  };
  cuerpo.onkeydown = (e) => {
    if (editando() && esNormal()) return; // sus teclas están en libre.js
    const bloque = e.target.parentElement === cuerpo && e.target.matches(".grupo-carpeta") ? e.target : null;
    if (editando() && bloque && e.key.startsWith("Arrow") && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      const i = Number(bloque.dataset.i);
      if (e.shiftKey) return tamano(i, tamanoConTecla(secciones[i], e.key, rejilla(cuerpo).cols), true);
      return moverConTecla(i, e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1);
    }
    if (editando() || e.key !== "Enter" || e.target.matches("button, input, select, textarea") || !e.target.dataset.id) return;
    e.preventDefault();
    abrir(datos.nodo.get(e.target.dataset.id));
  };
  v.oncontextmenu = (e) => {
    if (e.target.closest("input, textarea, select")) return;
    if (e.target.matches(".caja-bloque:is([data-nodo], [data-registro])")) return; // una cosa dentro de un bloque programado: su menú (clic-derecho.js)
    if (editando() && cuerpo.contains(e.target)) return esNormal() ? libre.menu(e) : e.preventDefault(); // mantener el dedo levanta el bloque
    const n = nodoDe(e)?.n, i = e.target.closest(".grupo-carpeta[data-i]")?.dataset.i;
    if (!n) return i !== undefined && cuerpo.contains(e.target) ? menuEn(e, editarBloques(() => editarSeccion(secciones[i])), { sinPie: true }) : undefined;
    // Paso 264: el menú de la cosa.
    menuEn(e, opcionesDe(n));
  };
  const movibles = hacerMovibles(cuerpo, { activo: () => editando() && !esNormal(), seccionDe: (i) => secciones[i],
    mover: (orden, i) => mover(orden, i), tamano: (i, cambio) => tamano(i, cambio), redibujar: () => ctx.cambiar({}) });

  return dibujar;
  function dibujar() {
    if (!datos.cargado || movibles.ocupado() || libre.ocupado() || escena.ocupado()) return;
    const n = datos.nodo.get(ctx.carpeta);
    if (ctx.carpeta !== armada) { ctx.editandoVista = null; soltar(); }
    // Con una celda a medio escribir no se redibuja (un cambio de afuera la borraría).
    else if (cuerpo.querySelector(".celda-editando")?.contains(document.activeElement)) return;
    armada = ctx.carpeta;
    const camino = n && caminoDe(n.id);
    const lista = camino && PAGINAS.find((p) => p.id === paginaDeGaleria(datos.disposiciones, n.id)), falta = lista && !editando() ? loQueFalta(lista, datos.nodos) : null;
    inicio.hidden = !falta;
    if (inicio.dataset.falta !== (falta?.boton ?? "")) { // solo si cambió: el botón no pierde el foco
      inicio.dataset.falta = falta?.boton ?? "";
      inicio.replaceChildren(...(falta ? [el("p", { textContent: falta.texto }), el("button", { type: "button", className: "principal", textContent: falta.boton, onclick: () => formularioNuevo(falta.alguno[0], ctx.carpeta) })] : []));
    }
    if (!camino) {
      escena.quitar();
      selector = null; llaveDePartes = ""; partesDeAhora = [];
      cabeza.replaceChildren(); cabeza.hidden = true;
      deLaPagina = SIN_OPCIONES;
      soltar();
      crear.dibujar(null);
      ctx.editandoVista = null; secciones = [];
      libre.alDia(); // si estabas editando, la barra de abajo se va
      partes.hidden = true;
      return cuerpo.replaceChildren(el("p", { className: "vacio entero", textContent: "Esta página ya no está. Haz clic derecho en una carpeta de Archivos para convertirla en página." }),
        el("button", { textContent: "Ir a Archivos", onclick: () => irA("archivos") }));
    }
    if (!v.closest(".oculto")) document.title = n.titulo + " · Martita";

    const guardada = vistaDe(n), fabrica = fabricaDe(n);
    const suya = guardada && { ...guardada, secciones: sumarNuevas(guardada.secciones, fabrica) };
    // Paso 306: al final, los que dejó tu IA para esta página (hasta que la guardes con ellos en su lugar).
    const suyas = conPendientes(suya?.secciones ?? fabrica, esperanAqui(n.id));
    armarSelector(n, (ctx.editandoVista ?? suyas ?? []).filter((s) => !s.vacia), editando());
    const conCual = !!selector, actual = conSelector(suyas, conCual), conMarca = conCual || !!suyas?.some((s) => s.quitado);
    const sinSelector = conCual && !(actual ?? []).some(esSelector); // lo quitaste: a las demás se va desde el menú de la página
    for (const b of pendientesDe(n.id)) if (!(actual ?? []).some((s) => s.programado === b.id) && !sinLugar.has(b.id)) {
      sinLugar.add(b.id);
      avisar(`«${b.nombre}» no cabe: una página lleva hasta ${TOPES.bloques} bloques. Quita uno y aparece.`);
    }
    secciones = ctx.editandoVista ?? (actual ?? []).filter((s) => !s.vacia); // «vacia»: quitaste el último bloque
    const enEdicion = editando(), enLibre = enEdicion && esNormal();
    cuerpo.classList.toggle("editando-pagina", enEdicion);

    // Se guardó la vista: los pendientes que ya van en ella, o que quitaste, dejan de estar pendientes.
    const guardarlaEn = (de, nuevas, viejas) => {
      const va = (id) => [...nuevas, ...viejas].some((s) => s.programado === id);
      const espera = pendientesDe(n.id).filter((b) => va(b.id)), puestos = esperanEn(n.id).filter(va);
      const r = guardarVista(n, de, conSuQuitado(nuevas, conMarca));
      if (r === false) return false;
      Promise.resolve(r).then((ok) => { if (!ok) return; for (const b of espera) yaPuesto(b.id, n.id); if (puestos.length) yaPuestoEn(n.id, puestos); });
      return r;
    };
    const guardarQuitados = () => {
      if (!quitados.length) return;
      const llave = llaveDeQuitados(n.id), lista = conQuitados(limpiarQuitados(datos.disposiciones.get(llave)), sinMarca(quitados), new Date().toISOString());
      escribir(db.from("disposiciones").upsert({ apartado: llave, columnas: lista }, { onConflict: "owner_id,apartado" }), () => datos.disposiciones.set(llave, lista));
      quitados = [];
    };
    const aqui = (s) => !parteEditada || s.parte === parteEditada || esSelector(s);
    const empezar = () => {
      parteEditada = parteVista(); quitados = []; tipoEditado = tipoDePagina(claveDePagina());
      // Uno recién pedido, que aún no tiene lugar guardado, es de la parte que estás mirando.
      const nuevos = new Set(parteEditada ? esperanAqui(n.id) : []);
      antes = (actual?.filter((s) => !s.vacia) ?? DE_SIEMPRE).map((s) => (nuevos.has(s.programado) && !s.parte ? heredar({ ...s, parte: parteEditada }, s) : s));
      antes = libre.medidas(antes, aqui);
      ctx.cambiar({ editandoVista: antes });
    };
    const salir = () => { antes = null; ctx.cambiar({ editandoVista: null }); };
    // «Listo» guarda solo para esta carpeta, aunque la vista venga de su categoría: para todas está «⋯». Sin bloques no
    // se guarda (una vista vacía es borrarla); para eso está «Volver a la de fábrica».
    // Si moviste el selector, las otras partes le hacen espacio.
    const conEspacio = (borrador) => correrPartes(sinMarca(borrador), actual ?? [], parteEditada, tarjetas.get(SELECTOR)?.seccion.filas);
    const listo = () => {
      const borrador = ctx.editandoVista;
      if (!borrador.length && !(esNormal() && !antes.length)) return false; // una página que ya estaba vacía se puede dejar así
      if (esNormal()) { const quedan = new Set(borrador.map(clave)); quitados = antes.filter((s) => !quedan.has(clave(s)) && !(s.copia && borrador.some((x) => x.programado === s.programado))); } // con deshacer, lo que cuenta es cómo quedó
      // Si no se pudo guardar (un tope), se sigue editando: el borrador no se pierde.
      if (JSON.stringify(borrador) !== JSON.stringify(antes) && guardarlaEn("carpeta", conEspacio(borrador), antes) === false) return false;
      guardarQuitados();
      salir();
    };
    // «Quitar» del menú: se guarda al tiro en esta carpeta, queda en «Bloques quitados» y se puede deshacer.
    const filaDeQuitados = llaveDeQuitados(n.id);
    const anotarQuitados = (lista) => escribir(db.from("disposiciones").upsert({ apartado: filaDeQuitados, columnas: lista }, { onConflict: "owner_id,apartado" }), () => datos.disposiciones.set(filaDeQuitados, lista));
    // Lo que se ve ahora (con lo nuevo de fábrica y lo que espera), leído de nuevo: pudo cambiar desde el último dibujo.
    const loDeAhora = () => {
      const g = vistaDe(n);
      return (conSelector(conPendientes(g ? sumarNuevas(g.secciones, fabrica) : fabrica, esperanAqui(n.id)), conCual) ?? []).filter((s) => !s.vacia);
    };
    const quitarAlTiro = async (i) => {
      const fue = secciones[i];
      if (!fue) return;
      const nombre = nombreDelBloque(fue), viejas = sinMarca(secciones), quedan = viejas.filter((_, k) => k !== i);
      // Uno que esperaba su lugar todavía no está en la vista guardada: «Deshacer» repone lo que se veía.
      const habia = esperanAqui(n.id).length ? conSuQuitado(viejas, conMarca) : suya?.de === "carpeta" ? suya.secciones : null;
      const nuevas = quedan.length ? quedan : [{ vacia: true }], guardado = guardarlaEn("carpeta", nuevas, viejas);
      if (guardado === false) return;
      const quitado = { s: sinMarca([fue])[0], cuando: new Date().toISOString() };
      if (await guardado === false) return;
      anotarQuitados([quitado, ...limpiarQuitados(datos.disposiciones.get(filaDeQuitados))].slice(0, 30));
      const firma = JSON.stringify(datos.disposiciones.get("carpeta:" + n.id));
      avisar(`Quitaste «${nombre}»`, { texto: "Deshacer", hacer: () => {
        anotarQuitados(limpiarQuitados(datos.disposiciones.get(filaDeQuitados)).filter((q) => q.cuando !== quitado.cuando));
        if (JSON.stringify(datos.disposiciones.get("carpeta:" + n.id)) === firma) return guardarVista(n, "carpeta", habia);
        // Cambiaste algo más después: solo vuelve el que quitaste, a su lugar.
        const ahora = sinMarca(loDeAhora());
        if (!ahora.some((s) => JSON.stringify(s) === JSON.stringify(quitado.s))) guardarVista(n, "carpeta", conSuQuitado([...ahora.slice(0, i), quitado.s, ...ahora.slice(i)], conMarca));
      } });
    };
    empezarAEditar = empezar;
    quitarYa = quitarAlTiro;
    paginasVivas.set(n.id, async (sale, entra, soloSiEsta) => {
      // Uno nuevo (no reemplaza a otro) va en la parte que estás mirando, no en todas.
      const ahora = loDeAhora(), parte = ctx.carpeta === n.id && !ahora.some((s) => s.programado === sale) ? parteVista() : null;
      const nuevas = conCambiado(ahora, sale, parte ? { ...entra, parte } : entra, soloSiEsta);
      if (!nuevas) return true;
      const ok = guardarlaEn("carpeta", nuevas, ahora);
      return ok !== false && await ok !== false;
    });
    const agregar = (s) => {
      enfocar = secciones.length;
      ctx.cambiar({ editandoVista: [...secciones, parteEditada && !s.parte && !esSelector(s) ? { ...s, parte: parteEditada } : s] });
    };
    const quitar = (i) => {
      const quedan = secciones.filter((_, k) => k !== i), vecinos = quedan.flatMap((s, k) => (aqui(s) ? [k] : []));
      quitados.push(secciones[i]);
      enfocar = vecinos.find((k) => k >= i) ?? vecinos.at(-1) ?? null;
      ctx.cambiar({ editandoVista: quedan });
    };
    // Con las flechas se cambia de puesto solo entre los que se ven.
    moverConTecla = (i, paso) => {
      const orden = secciones.flatMap((s, k) => (aqui(s) ? [k] : [])), p = orden.indexOf(i), j = p + paso;
      if (p < 0 || j < 0 || j >= orden.length) return;
      orden.splice(j, 0, ...orden.splice(p, 1));
      mover(orden, i, true);
    };
    // Los programados que se pueden poner aquí: los de la web, los tuyos y los que te comparten. Uno por página.
    const puesto = (id) => secciones.some((s) => s.programado === id || s.de === id);
    const programados = () => programadosQueHay(() => false, { enCarpeta: true });
    const nombreDelBloque = (s) => s.apariencia?.nombre ?? nombreDeSiempre(s);
    const nombreDeSiempre = (s) => (esSelector(s) ? PROGRAMADOS[SELECTOR].nombre : esProgramado(s) ? programados().find((b) => b.id === s.programado)?.nombre ?? "Bloque programado" : s.titulo ?? tituloDe(s.muestra) ?? "Bloque");
    // Lo que se puede agregar: los de la web, los tuyos y los que te comparten que no están; y los de la galería, que al
    // elegirlos dejan una copia tuya (la misma de siempre: queda en «Bloques programados» aunque no toques «Listo»).
    const DIBUJO = { marcas: "marcas", lista: "lista", calendario: "calendario" };
    const nuevos = () => {
      const mios = new Set(misBloques().map((b) => b.nombre)), de = new Map(GALERIA.map((b) => [b.nombre, b]));
      return [...(conCual && !puesto(SELECTOR) ? [{ id: SELECTOR, nombre: PROGRAMADOS[SELECTOR].nombre, detalle: PROGRAMADOS[SELECTOR].paraQue, dibujo: "tarjetas", tomar: async () => SELECTOR }] : []),
        ...programadosQueHay(puesto, { enCarpeta: true }).map((b) => ({ ...b, dibujo: DIBUJO[de.get(b.nombre)?.dibujo] ?? (de.has(b.nombre) ? "grafico" : "tarjetas"), tomar: async () => b.id })),
        ...GALERIA.filter((b) => !mios.has(b.nombre)).map((b) => ({ id: "galeria:" + b.id, nombre: b.nombre, detalle: b.para_que, dibujo: DIBUJO[b.dibujo] ?? "grafico", tomar: async () => { const { id } = await copiar(b, null); await recargarBloques(); return id; } }))];
    };
    const accionesDe = (i) => {
      const suyas = tarjetas.get(idDe(secciones[i]))?.acciones() ?? {}, fuera = (hacer) => hacer && (() => { if (listo() !== false) hacer(); }); // es fuera de la edición: antes se guarda
      return { ...suyas, pedir: fuera(suyas.pedir), anterior: fuera(suyas.anterior), original: fuera(suyas.original) };
    };
    paraLibre = { listo, nombre: nombreDelBloque, nombreDeSiempre, nuevos, acciones: accionesDe };
    const verQuitados = () => {
      if (enLibre) { const quedan = new Set(secciones.map(clave)); quitados = antes.filter((s) => !quedan.has(clave(s))); }
      const lista = [...quitados.map((s) => ({ s })).reverse(), ...limpiarQuitados(datos.disposiciones.get(llaveDeQuitados(n.id)))].filter(({ s }) => !s.parte || aqui(s) || !secciones.some((x) => x.parte === s.parte)).filter(({ s }) => !esProgramado(s) || !secciones.some((x) => idDe(x) === idDe(s) || x.de === s.programado));
      const d = flotante("Bloques quitados", lista.length ? el("ul", { className: "lista-quitados" }, ...lista.map(({ s, cuando }) => el("li", {},
        el("span", {}, el("b", { textContent: nombreDelBloque(s) }), el("small", { textContent: [FORMAS[s.como]?.nombre ?? "Programado", cuando ? cuando.slice(0, 10) : "recién"].join(" · ") })),
        el("button", { type: "button", textContent: "Volver a ponerlo", disabled: !esSelector(s) && secciones.filter((x) => !esSelector(x)).length >= TOPES.bloques, onclick: () => { d.close(); quitados = quitados.filter((x) => x !== s); agregar(s); if (s.parte && !aqui(s)) avisar(`Vuelve a «${PARTES[s.parte]?.bloque ?? s.parte}» al tocar «Listo»`); } }))))
        : el("p", { className: "vacio", textContent: "No has quitado ningún bloque de esta página." }));
    };
    const masOpciones = (e) => menuEn(e, [
      { texto: "Bloques quitados…", hacer: verQuitados },
      secciones.length && { texto: `Usarla en todas las carpetas «${n.tipos.nombre}»`, hacer: () => { if (guardarlaEn("tipo", conEspacio(ctx.editandoVista), antes) === false) return; guardarQuitados(); salir(); avisar(`Guardada para todas las «${n.tipos.nombre}»`); } },
      suya && !parteEditada && { texto: suya.de === "tipo" ? `Quitarla de todas las «${n.tipos.nombre}»` : "Volver a la de fábrica", 
        // Lo que no trae la de fábrica no se pierde: queda en «Bloques quitados».
        hacer: () => { quitados = suya.secciones.filter((s) => !s.quitado && !(fabrica ?? []).some((f) => f.programado === s.programado && f.muestra === s.muestra && f.como === s.como)); guardarVista(n, suya.de, null); guardarQuitados(); salir(); } },
    ].filter(Boolean));
    // Paso 259: en una subpágina, arriba «← Volver» y el camino desde la página (cada una se puede tocar). Editando
    // quedan apagados: salir de la página bota el borrador sin preguntar.
    const fija = paginaDe(fijaDe(madreDe(datos.disposiciones, camino[0])) && madreDe(datos.disposiciones, camino[0]));
    const arriba = [fija && { titulo: fija.nombre, volver: fija.ir, abrir: fija.ir }, ...camino.slice(0, -1).map((id) => datos.nodo.get(id)).filter(Boolean).map((x) => ({ titulo: x.titulo, volver: () => volverA(x.id), abrir: () => abrirSubpagina(x.id) }))].filter(Boolean);
    const migas = arriba.length ? el("nav", { className: "migas-pagina ruta-carpeta", ariaLabel: "Dónde estás" },
      el("button", { type: "button", className: "volver-pagina", textContent: "← Volver", disabled: enEdicion, onclick: arriba.at(-1).volver }),
      ...arriba.flatMap((x) => [el("button", { type: "button", textContent: x.titulo, disabled: enEdicion, onclick: x.abrir }), el("span", { ariaHidden: "true", textContent: "›" })]),
      el("b", { ariaCurrent: "page", textContent: n.titulo })) : "";
    // Mirando no hay título ni botones (lo pidió Agustín, 31-dic): solo el camino, en una subpágina. Lo que se hace con la
    // página está en el clic derecho (o el dedo apretado) en lo vacío.
    cabeza.hidden = !enEdicion && !migas;
    cabeza.replaceChildren(migas, ...(enEdicion ? [
      el("div", { className: "nombre-carpeta" },
        el("small", { textContent: (parteEditada ? `Editando solo «${PARTES[parteEditada].bloque}»: ` : "Editando: ") + (enLibre ? (libre.celular() ? "mueve un bloque desde sus puntos; tócalo para estirarlo desde abajo" : "arrastra un bloque a cualquier parte y estíralo desde sus bordes") : "arrastra un bloque para moverlo o estíralo desde la esquina") })),
      el("div", { className: "acciones-carpeta" },
        el("button", { textContent: "⋯", ariaLabel: "Más opciones de la vista", ariaHasPopup: "menu", onclick: masOpciones }),
        ...(enLibre ? [] : [el("button", { textContent: "Volver a como estaba", onclick: salir }), // libre, van en la barra de abajo
        el("button", { className: "principal", textContent: "Listo", onclick: listo, disabled: !secciones.length,
          title: secciones.length ? "" : "Vuelve a como estaba" })])),
    ] : []));
    deLaPagina = () => {
      // Con la pestaña que se ve: el tipo es de cada una. Lo que ya va aquí no se repite en «Más de esta página».
      const suyas = opcionesDeSubpaginas(claveDePagina()).filter(Boolean), van = new Set(suyas.map((o) => o.texto));
      return {
        antes: [{ texto: "Editar página", hacer: empezar }, { texto: "Nuevo aquí", hacer: () => nuevoEn(n) }, { texto: "Ver en Archivos", hacer: () => verEnArchivos(n.id) }],
        despues: ["-", sinSelector && { texto: "Ir a otra subpágina", sub: selector.menu() }, ...suyas,
          { texto: "Más de esta página", sub: opcionesDe(n).filter((o) => !van.has(o?.texto)) }],
      };
    };

    // Paso 248: lo que tocas en un bloque se guarda donde vive la vista (esta carpeta o su categoría). Editando, va al
    // borrador. En la de fábrica, pasa a ser la vista de esta carpeta, y se puede deshacer.
    const guardarCambio = (i, cambio) => {
      // Desde la de fábrica van marcadas, para que sigan sumando lo nuevo (vista-carpeta.js sumarNuevas).
      const nuevas = conCambio(suya || enEdicion ? secciones : secciones.map((s) => ({ ...s, fabrica: true })), i, cambio);
      if (enEdicion) return ctx.cambiar({ editandoVista: nuevas });
      // Con guardarVista y no guardarlaEn: el pendiente sigue anotado, así «Deshacer» no lo pierde.
      if (guardarVista(n, suya?.de ?? "carpeta", conSuQuitado(nuevas, conMarca)) === false) return;
      if (!suya) avisar("Quedó como la vista de esta carpeta", { texto: "Deshacer", hacer: deshacerVistaDeCarpeta(n) });
    };
    // Moverlo y estirarlo (con el puntero o el teclado) solo pasa editando: va al borrador.
    // orden: solo los que se ven (los de la parte que editas); los demás se quedan en su puesto.
    mover = (orden, i, conTeclado) => {
      const nuevas = enSusLugares(secciones, orden);
      if (conTeclado) { enfocar = nuevas.indexOf(secciones[i]); anuncio.textContent = `Bloque en el lugar ${orden.indexOf(i) + 1} de ${orden.length}`; }
      ctx.cambiar({ editandoVista: nuevas });
    };
    tamano = (i, cambio, conTeclado) => {
      if (!cambio) return;
      if (conTeclado) enfocar = i;
      const nuevas = conCambio(secciones, i, cambio);
      const { w, h } = medidaEn(rejilla(cuerpo).cols, nuevas[i]);
      anuncio.textContent = `${w} de ancho por ${h} de alto`;
      ctx.cambiar({ editandoVista: nuevas });
    };

    // Paso 245: cada sección es un bloque: su receta y sus cosas.
    const hoy = hoyTexto();
    const redibujar = () => ctx.cambiar({});
    function bloqueDe(s, i) {
      if (esSelector(s)) return selector ? selectorDe(s, i) : null; // sin subpáginas no hay qué elegir
      if (esProgramado(s)) return i !== secciones.findIndex((x) => idDe(x) === idDe(s)) ? null : programadoDe(s, i);
      const receta = recetaDe(s);
      if (!receta) return null;
      const b = armarBloque(receta, datos, { hoy, aqui: n.id });
      const sinChips = s.filtro || s.periodo ? armarBloque(recetaDe({ muestra: s.muestra, como: s.como, categoria: s.categoria }), datos, { hoy, aqui: n.id }) : b;
      const cosas = [...b.cosas].sort((x, y) => esCarpeta(y) - esCarpeta(x) || enOrden(x, y));
      const llave = `${n.id}:${i}:${s.muestra}`, cambiar = (cambio) => guardarCambio(i, cambio);
      // Editando, cada bloque se mueve, se estira o se quita; lo que muestra se cambia pidiéndoselo a la IA.
      const barra = enLibre ? "" : !enEdicion ? barraDeBloque(s, { todas: sinChips.cosas, cosas, llave, cambiar })
        : el("div", { className: "barra-bloque" }, el("div", { className: "chips-bloque" }), el("button", { type: "button", className: "boton-icono quitar-bloque", textContent: "×", title: "Quitar el bloque", ariaLabel: "Quitar el bloque", onclick: () => quitar(i) }));
      const bloque = seccion(s.apariencia?.nombre ?? s.titulo ?? tituloDe(s.muestra), { ...b, cosas, todas: sinChips.cosas },
        { llave, s, aqui: n.id, nuevoAqui: () => nuevoAqui(s, n), calculo: receta.calcular, estado: s.tabla, elegir: (tabla) => cambiar({ tabla }), redibujar, ancho: anchoDe(s), alto: altoDe(s),
          ajustar: false, menu: enEdicion ? null : (e) => menuEn(e, delBloque(i)) }, barra);
      Object.assign(bloque.dataset, { ancho: anchoDe(s), anchoCelular: anchoEn(2, s), alto: altoDe(s), i, clave: clave(s), pieza: [s.muestra, s.como, s.titulo, s.categoria].filter(Boolean).join("|") });
      if (enEdicion) {
        bloque.tabIndex = 0;
        bloque.ariaLabel = `${(s.titulo ?? tituloDe(s.muestra))}, ${FORMAS[s.como]?.nombre ?? ""}. Flechas para moverlo, Mayús y flechas para cambiar su tamaño`;
        bloque.querySelector(".dibujo-bloque")?.setAttribute("inert", "");
        if (!enLibre) bloque.append(el("button", { type: "button", className: "esquina-bloque", tabIndex: -1, ariaHidden: "true", title: "Estirar" }));
      }
      return bloque;
    }

    function selectorDe(s, i) {
      const t = tarjetas.get(SELECTOR) ?? tarjetas.set(SELECTOR, bloqueSelector()).get(SELECTOR);
      t.actualizar({ de: selector, apodo: s.apariencia?.nombre });
      return ponerTarjeta(t, s, i, { clave: clave(s), editando: enEdicion, libre: enLibre, quitar: () => quitar(i) });
    }

    // Paso 306: un bloque programado. Editando sigue andando, para verlo mientras cambia de tamaño, pero no se toca.
    function programadoDe(s, i) {
      const id = idDe(s), t = tarjetas.get(id) ?? tarjetas.set(id, tarjetaProgramada(s.programado, n.id + (s.copia ? "." + s.copia : ""))).get(id);
      t.actualizar({ carpeta: n.id, editando: enEdicion, clave: n.id, mover: () => editarBloque(id), quitar: () => quitarAlTiro(secciones.indexOf(s)), cambiar: () => crear.cambiar(s.programado), de: s.de, apodo: s.apariencia?.nombre ?? null, libre: () => deLibre(s) });
      return ponerTarjeta(t, s, i, { clave: clave(s), editando: enEdicion, libre: enLibre, quitar: () => quitar(i) });
    }

    // Paso 246: al redibujar, la tabla queda desplazada donde estaba y el teclado en la misma celda.
    const corridas = new Map([...cuerpo.querySelectorAll(".tabla-bloque")].map((x) => [x.dataset.llave, x.scrollLeft]));
    const { celda, id: cosa } = cuerpo.contains(document.activeElement) ? document.activeElement.dataset : {};
    const bloques = secciones.map((s, i) => bloqueDe(s, i)).filter(Boolean);
    soltar(new Set(secciones.map(idDe)));
    for (const b of bloques) { const s = secciones[b.dataset.i]; if (s?.parte) b.dataset.parte = s.parte; else delete b.dataset.parte; vestirBloque(b, s); }
    const deSelector = bloques.filter((b) => b.matches(".bloque-selector")), enCuerpo = bloques.filter((b) => !enMarco() || !deSelector.includes(b));
    ponerSinMover(cuerpo, bloques.length > deSelector.length || (deSelector.length && enLibre) ? [...enCuerpo, ...libre.extras()] : [...enCuerpo, el("p", { className: "vacio entero",
      textContent: enLibre ? "Sin bloques. Agrega uno con «Bloque», abajo." : enEdicion ? "Sin bloques. «Volver a como estaba» los trae de vuelta." : "Esta página está vacía. Haz clic derecho aquí (o deja el dedo apretado) para crear lo primero." })]);
    // Aquí no hay cursor de carpeta: cada cosa se alcanza con Tab (editando, los bloques mismos).
    if (!enEdicion) for (const x of cuerpo.querySelectorAll("[data-id]")) if (!x.querySelector(".abrir-forma")) x.tabIndex = 0;
    for (const x of cuerpo.querySelectorAll(".tabla-bloque")) x.scrollLeft = corridas.get(x.dataset.llave) ?? 0;
    const marcada = (llave) => [...cuerpo.querySelectorAll("[data-celda]")].find((x) => x.dataset.celda === llave);
    if (enfocar !== null) cuerpo.querySelector(`:scope > [data-i="${enfocar}"]`)?.focus({ preventScroll: enLibre });
    else if (celda) (marcada(celda) ?? marcada(celda.replace(/\|barra\|[^|]+$/, "|barra|forma")))?.focus();
    else if (cosa) cuerpo.querySelector(`[data-id="${CSS.escape(cosa)}"]`)?.focus();
    enfocar = null;
    // En una Fija o un Lienzo se queda donde estaba: moverlo a cada dibujo cortaría su animación.
    selector?.redibujar(); // el dato y el anillo de cada tarjeta, al día
    verParte(partesDeAhora);
    ponerTipo();
    libre.alDia();
    crear.dibujar({ nombre: n.titulo, carpeta: n.id }, { ver: !enEdicion, cuantosHay: secciones.length });
  }
}
// Paso 306: deja en caja esos hijos y en ese orden sin sacar de la página los que ya estaban en su lugar (replaceChildren
// los saca y los vuelve a poner, y un iframe que sale se recarga). Los que cambiaron de orden sí se mueven.
export function ponerSinMover(caja, hijos) {
  const quedan = new Set(hijos);
  for (const x of [...caja.childNodes]) if (!quedan.has(x)) x.remove();
  let aqui = caja.firstChild;
  for (const x of hijos) {
    if (x === aqui) aqui = aqui.nextSibling;
    else ponerAntes(caja, x, aqui);
  }
}

// Paso 277: el «+ Nuevo aquí» de un bloque: lo de la categoría que muestra (si muestra una sola), y ya dentro de la carpeta.
function nuevoAqui(s, n) {
  const una = s.categoria ?? (s.muestra?.startsWith("tipo:") ? s.muestra.slice(5) : null);
  if (una && datos.tipo.has(una) && cabe(una, n.id)) return formulario(null, { tipos: [una], dentro: n.id });
  nuevoEn(n);
}
// «+ Nuevo aquí»: el formulario de siempre, con los tipos que pueden ir dentro de esta carpeta, y ya metido en ella.
function nuevoEn(n) {
  const tipos = datos.tipos.filter((t) => cabe(t.clave, n.id)).map((t) => t.clave);
  formulario(null, { tipos: tipos.length ? tipos : undefined, dentro: n.id });
}
