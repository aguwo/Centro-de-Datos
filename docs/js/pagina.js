// Paso 249 («Decisión 2026-12-08: las vistas con bloques van en páginas, no en Archivos»): una carpeta se convierte en
// página con clic derecho, sale en la barra lateral y aquí se arma con bloques: secciones, pestañas, chips, la tabla y
// la vista de fábrica. Archivos queda con Íconos, Lista y Detalles.
// Sin SQL: cada página es una fila de disposiciones (pagina:<id>). Su vista usa las mismas llaves que usaba Archivos
// (carpeta:<id> y tipo:<clave>, secciones.js), así que lo que ya habías armado aparece aquí. Quitar la página no la borra.
import { el, datos, db, escribir, avisar, irA, flotante } from "./base.js";
import { hoyTexto } from "./fechas.js";
import { insignia } from "./dibujos.js";
import { iconoDe } from "./formas.js";
import { menuEn } from "./menu.js";
import { opcionesDe } from "./clic-derecho.js";
import { mostrarPanel, formulario } from "./panel.js";
import { cabe } from "./acciones.js";
import { seccion, barraDeBloque, vistaDe, guardarVista, deshacerVistaDeCarpeta, columnasDelBloque } from "./secciones.js";
import { abrirAjustar } from "./ajustar.js";
import { columnasDeRelacion } from "./vista-tabla.js";
import { FORMAS, galeriaNueva } from "./galeria-formas.js";
import { hacerMovibles, rejilla } from "./mover-bloques.js";
import { anchoEn, medidaEn, tamanoConTecla } from "./grilla.js";
import { recetaDe, conCambio, vistaDeFabrica, sumarNuevas, sinMarca, llaveDePagina, idsDePaginas,
  esProgramado, conPendientes, llaveDeQuitados, limpiarQuitados, conQuitados, LLAVE_DE_ORDEN, enSuOrden, conPagina, ordenNuevo, caminoDePagina } from "./vista-carpeta.js";
import { tarjetaProgramada, ponerTarjeta, programadosQueHay } from "./programados.js";
import { pendientesDe, yaPuesto } from "./bloques-datos.js";
import { armarBloque } from "./bloque.js";
import { crearBloque } from "./crear-bloque.js";
import { TOPES } from "./receta.js";
import { anchoDe, altoDe } from "./resumenes.js";
import { bloqueArchivos } from "./archivos-carpeta.js";
import { esCarpeta, enOrden, carpetasDe, todoDentro, colorDeCarpeta, resumen } from "./piezas.js";

// ---------- Cuáles son páginas ----------
export const esPagina = (id) => datos.disposiciones.has(llaveDePagina(id));
// Las que van en la barra, en tu orden (paso 252) o por nombre. Una carpeta archivada no sale (si la recuperas, vuelve).
export const paginas = () => enSuOrden(idsDePaginas(datos.disposiciones).map((id) => datos.nodo.get(id)).filter(Boolean),
  datos.disposiciones.get(LLAVE_DE_ORDEN));
// Guarda el orden de la barra. visibles: los ids de las páginas que se ven, ya como quedan.
function ordenar(visibles) {
  const orden = ordenNuevo(datos.disposiciones.get(LLAVE_DE_ORDEN) ?? [], visibles);
  return escribir(db.from("disposiciones").upsert({ apartado: LLAVE_DE_ORDEN, columnas: orden }, { onConflict: "owner_id,apartado" }),
    () => datos.disposiciones.set(LLAVE_DE_ORDEN, orden));
}
// Pone la carpeta en ese lugar de la barra (contando sin ella). Si no era página, la convierte (se puede deshacer).
export function ponerEnLugar(id, lugar) {
  const n = datos.nodo.get(id);
  if (!n || !esCarpeta(n)) return;
  const nueva = !esPagina(id);
  if (nueva) ponerPagina(n);
  const visibles = paginas().map((p) => p.id), quedan = conPagina(visibles, id, lugar);
  if (quedan.join() !== visibles.join()) ordenar(quedan);
  if (nueva) avisar(`«${n.titulo}» está en la barra`, { texto: "Deshacer", hacer: () => quitarPagina(n) });
}

export const abrirPagina = (id) => irA("pagina", { carpeta: id });
// Paso 259: las subpáginas. Una carpeta que cuelga de una página se abre como página hija (la dirección queda
// #pagina:<hija>, y atrás del navegador vuelve). Su camino va de la página hasta ella; sin página arriba, null.
export const caminoDe = (id) => caminoDePagina(id, { padreDe: (x) => datos.padre.get(x) ?? null, esPagina });
export function abrirSubpagina(id) {
  const desde = location.hash.slice(1);
  if (desde !== "pagina:" + id) history.pushState({ desde }, "", "#pagina:" + id);
  abrirPagina(id);
}
// «← Volver»: si llegaste desde la de arriba, es atrás del navegador; si no (un enlace, recargar), ir a ella.
const volverA = (id) => (history.state?.desde === "pagina:" + id ? history.back() : abrirSubpagina(id));
export const verEnArchivos = (id) => irA("archivos", { carpeta: id, buscar: "", elegidos: new Set() });
function ponerPagina(n) {
  const llave = llaveDePagina(n.id);
  return escribir(db.from("disposiciones").upsert({ apartado: llave, columnas: [] }, { onConflict: "owner_id,apartado" }),
    () => datos.disposiciones.set(llave, []));
}
// Para la galería de páginas: hay que saber si quedó antes de abrirla.
export const guardarPagina = (id) => ponerPagina({ id });
function quitarPagina(n) {
  const llave = llaveDePagina(n.id);
  return escribir(db.from("disposiciones").delete().eq("apartado", llave), () => datos.disposiciones.delete(llave));
}
export function convertirEnPagina(n) {
  ponerPagina(n);
  abrirPagina(n.id);
}
export function dejarDeSer(n) {
  const estabaAhi = location.hash === "#pagina:" + n.id;
  quitarPagina(n);
  if (estabaAhi) verEnArchivos(n.id);
  avisar(`«${n.titulo}» ya no está en la barra`, { texto: "Deshacer", hacer: () => ponerPagina(n) });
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
// Lo que se puede elegir en esta carpeta: lo general, cada categoría que hay adentro y cada carpeta suya.
function muestrasDe(n) {
  const categorias = new Map(todoDentro(n.id).filter((x) => !esCarpeta(x)).map((x) => [x.tipos.clave, x.tipos.nombre]));
  return [["carpetas", "Sus carpetas"], ["archivos", "Lo suelto"], ["todo", "Todo lo de adentro"], ["esta", "Esta carpeta (su cabecera, sus notas)"],
    ...[...categorias].map(([k, nombre]) => ["tipo:" + k, `${nombre}: todas las de adentro`]),
    ...carpetasDe(n.id).map((c) => ["carpeta:" + c.id, `Lo de ${c.titulo}`])];
}
// Paso 258: más lo que ya muestran sus bloques aunque no esté en la lista (los ramos de la Universidad, que son
// carpetas, o una carpeta más adentro); una carpeta que ya no existe sigue saliendo «(ya no está)».
function conLasPuestas(muestras, secciones) {
  const existe = (m) => !m.startsWith("carpeta:") || datos.nodo.has(m.slice("carpeta:".length));
  const puestas = [...new Set(secciones.map((s) => s.muestra))].filter((m) => typeof m === "string" && !muestras.some(([v]) => v === m) && existe(m) && tituloDe(m));
  return [...muestras, ...puestas.map((m) => [m, tituloDe(m)])];
}
// Paso 248: la vista de fábrica de una carpeta, según lo que tiene adentro.
function fabricaDe(n) {
  const cosas = todoDentro(n.id).filter((x) => !esCarpeta(x));
  const claves = [...new Set(cosas.map((x) => x.tipos.clave))].sort((a, b) => (datos.tipo.get(a)?.orden ?? 99) - (datos.tipo.get(b)?.orden ?? 99));
  // Paso 259: y las carpetas de adentro, por si alguna categoría trae su fábrica (un ramo, la carpeta de los ramos).
  const carpetas = todoDentro(n.id).filter(esCarpeta).sort(enOrden).map((c) => ({ id: c.id, titulo: c.titulo, clave: c.tipos.clave, props: c.props }));
  return vistaDeFabrica({ carpetas: carpetasDe(n.id).length > 0, categorias: claves, clave: n.tipos.clave, adentro: carpetas });
}
// Para empezar a editar una carpeta vacía.
const DE_SIEMPRE = [{ muestra: "carpetas", como: "tarjetas" }, { muestra: "archivos", como: "tarjetas" }];

// ---------- La página (widget "pagina-carpeta") ----------
// ctx.carpeta: de qué carpeta es (la pone la barra o la dirección, #pagina:<id>). ctx.editandoVista: el borrador.
// Paso 251 (B2b): la página es una grilla de bloques que fluye (4 columnas; 2 en el celular). Con «Editar página»
// aparecen los controles de cada bloque, se arrastran para moverlos y se estiran desde la esquina; «Listo» guarda y
// «Volver a como estaba» descarta. Fuera de ese modo los bloques no se mueven.
const claveDe = new WeakMap(); // cada sección del borrador, una clave fija (para animar al moverla)
let claves = 0;
const clave = (s) => { if (!claveDe.has(s)) claveDe.set(s, "b" + ++claves); return claveDe.get(s); };

export function paginaCarpeta(v, ctx) {
  const cabeza = el("div", { className: "cabeza-carpeta" });
  const cuerpo = el("div", { className: "cuerpo-pagina" });
  const anuncio = el("p", { className: "para-lector", ariaLive: "polite" });
  const crear = crearBloque(); // paso 311: después de los bloques, fuera de la grilla
  const archivos = bloqueArchivos(v); // paso 345: debajo de los bloques
  v.append(cabeza, cuerpo, archivos.nodo, crear.caja, anuncio);
  v.dataset.menuPagina = ""; v.opcionesDePagina = () => crear.opciones(); // paso 329: el clic derecho en lo vacío (menu.js)
  let armada; // la carpeta que se dibujó la vez anterior
  let antes = null; // cómo estaba la vista al empezar a editar
  let enfocar = null; // el bloque (su lugar) que se queda con el teclado después de redibujar
  let secciones = []; // las del último dibujo
  let mover = () => {}, tamano = () => {}; // los pone cada dibujo (dependen de la carpeta)
  let ajustarColumnas = () => {}; // paso 263: el panel «Ajustar» queda abierto entre dibujos; guarda con lo del último
  let guardar = () => {}; // el guardarCambio del último dibujo
  let quitarUno = () => {}; // lo de «Editar bloque», del último dibujo
  const lugarDe = (id) => secciones.findIndex((s) => s.programado === id);
  // Lo de «Editar bloque» queda siempre en esta carpeta, aunque su vista venga de la categoría. También con otra página a la
  // vista: el «Deshacer» del aviso sigue ahí después de irte.
  const cambiarUno = (carpeta, id, cambio) => {
    const n = datos.nodo.get(carpeta), aqui = ctx.carpeta === carpeta, suya = n && vistaDe(n);
    if (!n) return;
    if (aqui && editando()) return avisar("Termina de editar la página primero.");
    const todas = aqui ? secciones : suya?.secciones ?? [], i = todas.findIndex((s) => s.programado === id);
    if (i < 0) return avisar("Ese bloque ya no está en su página.");
    guardarVista(n, "carpeta", conCambio(suya ? todas : todas.map((s) => ({ ...s, fabrica: true })), i, cambio));
  };
  let abrirPanel = () => {}; // paso 265: (i, parte, foco), con las secciones del último dibujo
  // Lo que ofrece un bloque entero: su «⋯» y el clic derecho fuera de las cosas.
  const delBloque = (i) => esProgramado(secciones[i]) ? tarjetas.get(secciones[i].programado)?.opciones() ?? [] : [{ texto: "Ajustar la vista…", hacer: () => abrirPanel(i, "diseno") },
    { texto: "Mostrar solo…", hacer: () => abrirPanel(i, "mostrar-solo") }, { texto: "Ordenar…", hacer: () => abrirPanel(i, "ordenar") },
    // Paso 277: lo que se enciende o apaga en cualquier bloque.
    ...(secciones[i] ? ["-",
      secciones[i].como === "lista" && { texto: "Agrupar por cuándo toca", marcado: secciones[i].agrupar === "cuando", hacer: () => guardar(i, { agrupar: secciones[i].agrupar === "cuando" ? null : "cuando" }) },
      !["numero", "anillo", "grafico", "cabecera", "notas", "marcas"].includes(secciones[i].como) && { texto: "Botón «+ Nuevo aquí»", marcado: !!secciones[i].nuevo, hacer: () => guardar(i, { nuevo: secciones[i].nuevo ? null : true }) },
    ].filter(Boolean) : [])];
  const editando = () => !!ctx.editandoVista;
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
    const bloque = e.target.parentElement === cuerpo && e.target.matches(".grupo-carpeta") ? e.target : null;
    if (editando() && bloque && e.key.startsWith("Arrow") && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      const i = Number(bloque.dataset.i);
      if (e.shiftKey) return tamano(i, tamanoConTecla(secciones[i], e.key, rejilla(cuerpo).cols), true);
      const j = i + (e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1);
      if (j < 0 || j >= secciones.length) return;
      const orden = secciones.map((_, k) => k);
      orden.splice(j, 0, ...orden.splice(i, 1));
      return mover(orden, i, true);
    }
    if (editando() || e.key !== "Enter" || e.target.matches("button, input, select, textarea") || !e.target.dataset.id) return;
    e.preventDefault();
    abrir(datos.nodo.get(e.target.dataset.id));
  };
  v.oncontextmenu = (e) => {
    if (e.target.closest("input, textarea, select")) return;
    if (e.target.matches("iframe[data-nodo]")) return; // una cosa dentro de un bloque programado: su menú (clic-derecho.js)
    if (editando() && cuerpo.contains(e.target)) return e.preventDefault(); // mantener el dedo levanta el bloque
    const n = nodoDe(e)?.n, i = e.target.closest(".grupo-carpeta[data-i]")?.dataset.i;
    if (!n) return i !== undefined && cuerpo.contains(e.target) ? menuEn(e, delBloque(Number(i))) : undefined;
    // Paso 264: el menú de la cosa. Paso 265: en todo bloque, «Esta vista» (con lo de la propiedad donde se hizo clic).
    const suyas = e.target.closest("[data-ajustable]")?.opcionesDeAjuste?.(e.target);
    menuEn(e, opcionesDe(n, { vista: suyas?.length ? suyas : i === undefined ? undefined : [{ texto: "Ajustar la vista…", hacer: () => abrirPanel(Number(i)) }] }));
  };
  const movibles = hacerMovibles(cuerpo, { activo: editando, seccionDe: (i) => secciones[i],
    mover: (orden, i) => mover(orden, i), tamano: (i, cambio) => tamano(i, cambio), redibujar: () => ctx.cambiar({}) });

  return dibujar;
  function dibujar() {
    if (!datos.cargado || movibles.ocupado()) return;
    const n = datos.nodo.get(ctx.carpeta);
    if (ctx.carpeta !== armada) { ctx.editandoVista = null; soltar(); }
    // Con una celda a medio escribir no se redibuja (un cambio de afuera la borraría).
    else if (cuerpo.querySelector(".celda-editando")?.contains(document.activeElement)) return;
    armada = ctx.carpeta;
    const camino = n && caminoDe(n.id);
    if (!camino) {
      cabeza.replaceChildren();
      soltar();
      crear.dibujar(null);
      archivos.mostrar(null);
      return cuerpo.replaceChildren(el("p", { className: "vacio entero", textContent: "Esta página ya no está. Haz clic derecho en una carpeta de Archivos para convertirla en página." }),
        el("button", { textContent: "Ir a Archivos", onclick: () => irA("archivos") }));
    }
    if (!v.closest(".oculto")) document.title = n.titulo + " · Martita";

    const guardada = vistaDe(n), fabrica = fabricaDe(n);
    const suya = guardada && { ...guardada, secciones: sumarNuevas(guardada.secciones, fabrica) };
    // Paso 306: al final, los que dejó tu IA para esta página (hasta que la guardes con ellos en su lugar).
    const actual = conPendientes(suya?.secciones ?? fabrica, pendientesDe(n.id).map((b) => b.id));
    for (const b of pendientesDe(n.id)) if (!(actual ?? []).some((s) => s.programado === b.id) && !sinLugar.has(b.id)) {
      sinLugar.add(b.id);
      avisar(`«${b.nombre}» no cabe: una página lleva hasta ${TOPES.bloques} bloques. Quita uno y aparece.`);
    }
    secciones = ctx.editandoVista ?? actual ?? [];
    const enEdicion = editando();
    cuerpo.classList.toggle("editando-pagina", enEdicion);

    // Se guardó la vista: los pendientes que ya van en ella, o que quitaste, dejan de estar pendientes.
    const guardarlaEn = (de, nuevas, viejas) => {
      const espera = pendientesDe(n.id).filter((b) => [...nuevas, ...viejas].some((s) => s.programado === b.id));
      const r = guardarVista(n, de, nuevas);
      if (r === false) return false;
      Promise.resolve(r).then((ok) => { if (ok) for (const b of espera) yaPuesto(b.id, n.id); });
      return r;
    };
    const guardarQuitados = () => {
      if (!quitados.length) return;
      const llave = llaveDeQuitados(n.id), lista = conQuitados(limpiarQuitados(datos.disposiciones.get(llave)), sinMarca(quitados), new Date().toISOString());
      escribir(db.from("disposiciones").upsert({ apartado: llave, columnas: lista }, { onConflict: "owner_id,apartado" }), () => datos.disposiciones.set(llave, lista));
      quitados = [];
    };
    const empezar = () => { quitados = []; antes = actual ?? DE_SIEMPRE; ctx.cambiar({ editandoVista: antes }); };
    const salir = () => { antes = null; ctx.cambiar({ editandoVista: null }); };
    // «Listo» guarda solo para esta carpeta, aunque la vista venga de su categoría: para todas está «⋯». Sin bloques no
    // se guarda (una vista vacía es borrarla); para eso está «Volver a la de fábrica».
    const listo = () => {
      const borrador = ctx.editandoVista;
      if (!borrador.length) return;
      // Si no se pudo guardar (un tope), se sigue editando: el borrador no se pierde.
      if (JSON.stringify(borrador) !== JSON.stringify(antes) && guardarlaEn("carpeta", sinMarca(borrador), antes) === false) return;
      guardarQuitados();
      salir();
    };
    const muestras = conLasPuestas(muestrasDe(n), secciones);
    const agregar = (s) => {
      enfocar = secciones.length;
      ctx.cambiar({ editandoVista: [...secciones, s] });
    };
    const quitar = (i) => { quitados.push(secciones[i]); enfocar = Math.min(i, secciones.length - 2); ctx.cambiar({ editandoVista: secciones.filter((_, k) => k !== i) }); };
    // Los programados que se pueden poner aquí: los de la web, los tuyos y los que te comparten. Uno por página.
    const puesto = (id) => secciones.some((s) => s.programado === id);
    const programados = () => programadosQueHay(puesto);
    const nombreDelBloque = (s) => (esProgramado(s) ? s.titulo ?? programados().find((b) => b.id === s.programado)?.nombre ?? "Bloque programado" : s.titulo ?? tituloDe(s.muestra) ?? "Bloque");
    const verQuitados = () => {
      const lista = [...quitados.map((s) => ({ s })).reverse(), ...limpiarQuitados(datos.disposiciones.get(llaveDeQuitados(n.id)))].filter(({ s }) => !esProgramado(s) || !puesto(s.programado));
      const d = flotante("Bloques quitados", lista.length ? el("ul", { className: "lista-quitados" }, ...lista.map(({ s, cuando }) => el("li", {},
        el("span", {}, el("b", { textContent: nombreDelBloque(s) }), el("small", { textContent: [FORMAS[s.como]?.nombre ?? "Programado", cuando ? cuando.slice(0, 10) : "recién"].join(" · ") })),
        el("button", { type: "button", textContent: "Volver a ponerlo", disabled: secciones.length >= TOPES.bloques, onclick: () => { d.close(); quitados = quitados.filter((x) => x !== s); agregar(s); } }))))
        : el("p", { className: "vacio", textContent: "No has quitado ningún bloque de esta página." }));
    };
    const masOpciones = (e) => menuEn(e, [
      { texto: "Bloques quitados…", hacer: verQuitados },
      secciones.length && { texto: `Usarla en todas las carpetas «${n.tipos.nombre}»`, hacer: () => { if (guardarlaEn("tipo", sinMarca(ctx.editandoVista), antes) === false) return; guardarQuitados(); salir(); avisar(`Guardada para todas las «${n.tipos.nombre}»`); } },
      suya && { texto: suya.de === "tipo" ? `Quitarla de todas las «${n.tipos.nombre}»` : "Volver a la de fábrica", 
        // Lo que no trae la de fábrica no se pierde: queda en «Bloques quitados».
        hacer: () => { quitados = suya.secciones.filter((s) => !(fabrica ?? []).some((f) => f.muestra === s.muestra && f.como === s.como)); guardarVista(n, suya.de, null); guardarQuitados(); salir(); } },
    ].filter(Boolean));
    // Paso 259: en una subpágina, arriba «← Volver» y el camino desde la página (cada una se puede tocar). Editando
    // quedan apagados: salir de la página bota el borrador sin preguntar.
    const arriba = camino.slice(0, -1).map((id) => datos.nodo.get(id)).filter(Boolean);
    const migas = arriba.length ? el("nav", { className: "migas-pagina ruta-carpeta", ariaLabel: "Dónde estás" },
      el("button", { type: "button", className: "volver-pagina", textContent: "← Volver", disabled: enEdicion, onclick: () => volverA(arriba.at(-1).id) }),
      ...arriba.flatMap((x) => [el("button", { type: "button", textContent: x.titulo, disabled: enEdicion, onclick: () => abrirSubpagina(x.id) }), el("span", { ariaHidden: "true", textContent: "›" })]),
      el("b", { ariaCurrent: "page", textContent: n.titulo })) : "";
    cabeza.replaceChildren(migas,
      insignia(iconoDe(n), colorDeCarpeta(n), "grande"),
      el("div", { className: "nombre-carpeta" }, el("h3", { textContent: n.titulo }),
        el("small", { textContent: enEdicion ? "Editando: arrastra un bloque para moverlo o estíralo desde la esquina" : [n.tipos.nombre, resumen(n.id)].join(" · ") })),
      enEdicion
        ? el("div", { className: "acciones-carpeta" },
          el("button", { textContent: "+ Bloque", disabled: secciones.length >= TOPES.bloques,
            title: secciones.length >= TOPES.bloques ? `Una página lleva hasta ${TOPES.bloques} bloques` : "", onclick: () => galeriaNueva({ muestras, agregar, programados: programados(),
            previa: (s) => bloqueDe(s, -1, { previa: true }) || el("p", { className: "nada-seccion", textContent: "Esto no se puede mostrar así." }) }) }),
          el("button", { textContent: "⋯", ariaLabel: "Más opciones de la vista", ariaHasPopup: "menu", onclick: masOpciones }),
          el("button", { textContent: "Volver a como estaba", onclick: salir }),
          el("button", { className: "principal", textContent: "Listo", onclick: listo, disabled: !secciones.length,
            title: secciones.length ? "" : "Suma un bloque, o vuelve a como estaba" }))
        : el("div", { className: "acciones-carpeta" },
          el("button", { textContent: "Editar página", onclick: empezar }),
          el("button", { textContent: "⋯", ariaLabel: "Más de esta página", ariaHasPopup: "menu",
            onclick: (e) => menuEn(e, opcionesDe(n)) }),
          el("button", { className: "principal", textContent: "+ Nuevo aquí", onclick: () => nuevoEn(n) })));

    // Paso 248: lo que tocas en un bloque se guarda donde vive la vista (esta carpeta o su categoría). Editando, va al
    // borrador. En la de fábrica, pasa a ser la vista de esta carpeta, y se puede deshacer.
    const guardarCambio = (i, cambio) => {
      // Desde la de fábrica van marcadas, para que sigan sumando lo nuevo (vista-carpeta.js sumarNuevas).
      const nuevas = conCambio(suya || enEdicion ? secciones : secciones.map((s) => ({ ...s, fabrica: true })), i, cambio);
      if (enEdicion) return ctx.cambiar({ editandoVista: nuevas });
      // Con guardarVista y no guardarlaEn: el pendiente sigue anotado, así «Deshacer» no lo pierde.
      if (guardarVista(n, suya?.de ?? "carpeta", nuevas) === false) return;
      if (!suya) avisar("Quedó como la vista de esta carpeta", { texto: "Deshacer", hacer: deshacerVistaDeCarpeta(n) });
    };
    // Paso 263: el ajuste de las columnas va dentro de tabla (con el orden y los grupos). Sin nada, tabla se va.
    ajustarColumnas = (i, columnas, mas = {}) => {
      if (!secciones[i]) return; // una muestra de la galería no se guarda
      const resto = { ...secciones[i].tabla };
      delete resto.columnas;
      for (const [k, v] of Object.entries(mas)) if (v == null) delete resto[k]; else resto[k] = v;
      const tabla = columnas ? { ...resto, columnas } : resto;
      guardarCambio(i, { tabla: Object.keys(tabla).length ? tabla : null });
    };
    abrirPanel = (i, parte, foco) => {
      const s = secciones[i];
      if (!s || esProgramado(s)) return;
      // Las columnas salen de lo que muestra sin filtro ni período, para que no cambien al filtrar.
      const info = (x) => {
        const receta = recetaDe({ muestra: x.muestra, como: x.como, categoria: x.categoria });
        const todas = receta ? [...armarBloque(receta, datos, { hoy: hoyTexto(), aqui: n.id }).cosas] : [];
        const rel = x.como === "tabla" ? columnasDeRelacion(x.tabla?.rel, todas) : [];
        return { titulo: x.titulo ?? tituloDe(x.muestra), todas, cols: [...columnasDelBloque(x.como, todas, x.calculo), ...rel] };
      };
      // guardarCambio es el del último dibujo: se pide de nuevo cada vez.
      // Con el panel abierto se puede ir atrás a otra página: ahí no se guarda nada, se cierra.
      const carpeta = n.id;
      const d = abrirAjustar({ s, info, parte, foco, cambiar: (cambio) => (ctx.carpeta === carpeta ? guardar(i, cambio) : d.close()) });
    };
    guardar = guardarCambio;
    // Quitar un bloque sin pasar por «Editar página». Como «Listo», queda solo para esta carpeta. Va también a «Bloques quitados».
    quitarUno = (id) => {
      const i = lugarDe(id), s = secciones[i], nombre = tarjetas.get(id)?.seccion.ariaLabel;
      if (!s || editando()) return;
      const conMarca = (xs) => (suya ? xs : xs.map((x) => ({ ...x, fabrica: true }))); // desde la de fábrica sigue sumando lo nuevo
      const quedan = conMarca(secciones.filter((x) => x !== s));
      // Sin ninguno la vista de la carpeta se borra y manda la de su categoría, donde el bloque puede seguir puesto.
      if (!quedan.length && datos.disposiciones.has("tipo:" + n.tipos.clave)) return avisar(`Es el único bloque, y sin él volvería la vista de todas las «${n.tipos.nombre}». Cámbiala en «Editar página».`);
      // Sin ninguno la vista se borra; si nunca se guardó no hay qué borrar, y basta con que el bloque deje de esperar aquí.
      if (!quedan.length && !suya) yaPuesto(id, n.id);
      else if (guardarlaEn("carpeta", quedan, secciones) === false) return;
      // Si venía de la vista de la categoría, deshacer borra la que se acaba de crear: la carpeta la sigue de nuevo.
      const alaDeLaCategoria = suya?.de === "tipo" && suya.secciones.some((x) => x.programado === id) && deshacerVistaDeCarpeta(n);
      quitados = [s];
      guardarQuitados();
      const carpeta = n.id;
      avisar(`«${nombre}» ya no está en «${n.titulo}»`, { texto: "Deshacer", hacer: () => {
        const ahora = datos.nodo.get(carpeta);
        if (!ahora) return;
        if (ctx.carpeta === carpeta && editando()) return avisar("Termina de editar la página primero: el bloque está en «Bloques quitados».");
        if (alaDeLaCategoria) return alaDeLaCategoria();
        const hay = quedan.length ? vistaDe(ahora)?.secciones ?? quedan : [];
        if (!hay.some((x) => x.programado === id)) guardarVista(ahora, "carpeta", [...hay.slice(0, i), suya ? s : { ...s, fabrica: true }, ...hay.slice(i)]);
      } });
    };
    // Moverlo y estirarlo (con el puntero o el teclado) solo pasa editando: va al borrador.
    mover = (orden, i, conTeclado) => {
      const nuevas = orden.map((k) => secciones[k]);
      const j = nuevas.indexOf(secciones[i]);
      if (conTeclado) { enfocar = j; anuncio.textContent = `Bloque en el lugar ${j + 1} de ${nuevas.length}`; }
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
    function bloqueDe(s, i, { previa } = {}) {
      if (esProgramado(s)) return previa || i !== secciones.findIndex((x) => x.programado === s.programado) ? null : programadoDe(s, i);
      const receta = recetaDe(s);
      if (!receta) return null;
      const b = armarBloque(receta, datos, { hoy, aqui: n.id });
      const sinChips = s.filtro || s.periodo ? armarBloque(recetaDe({ muestra: s.muestra, como: s.como, categoria: s.categoria }), datos, { hoy, aqui: n.id }) : b;
      const cosas = [...b.cosas].sort((x, y) => esCarpeta(y) - esCarpeta(x) || enOrden(x, y));
      const llave = `${n.id}:${i}:${s.muestra}`, cambiar = (cambio) => guardarCambio(i, cambio);
      const barra = previa ? "" : barraDeBloque(s, { todas: sinChips.cosas, cosas, llave, cambiar,
        editando: enEdicion && { muestras, quitar: () => quitar(i) } });
      const bloque = seccion((s.titulo ?? tituloDe(s.muestra)), { ...b, cosas, todas: sinChips.cosas },
        { llave, s, aqui: n.id, nuevoAqui: previa ? null : () => nuevoAqui(s, n), calculo: receta.calcular, estado: s.tabla, elegir: (tabla) => cambiar({ tabla }), redibujar, ancho: anchoDe(s), alto: altoDe(s),
          ajustar: previa ? false : (columnas, mas) => ajustarColumnas(i, columnas, mas),
          abrirPanel: (parte, foco) => abrirPanel(i, parte, foco), menu: previa || enEdicion ? null : (e) => menuEn(e, delBloque(i)) }, barra);
      Object.assign(bloque.dataset, { ancho: anchoDe(s), anchoCelular: anchoEn(2, s), alto: altoDe(s), i, clave: clave(s) });
      if (enEdicion && !previa) {
        bloque.tabIndex = 0;
        bloque.ariaLabel = `${(s.titulo ?? tituloDe(s.muestra))}, ${FORMAS[s.como]?.nombre ?? ""}. Flechas para moverlo, Mayús y flechas para cambiar su tamaño`;
        bloque.querySelector(".dibujo-bloque")?.setAttribute("inert", "");
        bloque.append(el("button", { type: "button", className: "esquina-bloque", tabIndex: -1, ariaHidden: "true", title: "Estirar" }));
      }
      return bloque;
    }

    // Paso 306: un bloque programado. Editando se detiene (al moverlo, su caja se recargaría) y muestra solo su nombre.
    function programadoDe(s, i) {
      const t = tarjetas.get(s.programado) ?? tarjetas.set(s.programado, tarjetaProgramada(s.programado, n.id)).get(s.programado);
      t.actualizar({ carpeta: n.id, editando: enEdicion, editar: { texto: "Editar página", hacer: empezar }, cambiar: (texto) => crear.cambiar(s.programado, texto),
        seccion: s, panel: { cambiar: (cambio) => cambiarUno(n.id, s.programado, cambio), quitar: () => { if (ctx.carpeta === n.id) quitarUno(s.programado); } } });
      return ponerTarjeta(t, s, i, { clave: clave(s), editando: enEdicion, quitar: () => quitar(i) });
    }

    // Paso 246: al redibujar, la tabla queda desplazada donde estaba y el teclado en la misma celda.
    const corridas = new Map([...cuerpo.querySelectorAll(".tabla-bloque")].map((x) => [x.dataset.llave, x.scrollLeft]));
    const { celda, id: cosa } = cuerpo.contains(document.activeElement) ? document.activeElement.dataset : {};
    const bloques = secciones.map((s, i) => bloqueDe(s, i)).filter(Boolean);
    soltar(new Set(secciones.map((s) => s.programado)));
    ponerSinMover(cuerpo, bloques.length ? bloques : [el("p", { className: "vacio entero",
      textContent: enEdicion ? "Sin bloques. Suma uno con «+ Bloque»." : "Esta página está vacía. Crea lo primero con «+ Nuevo aquí»." })]);
    // Aquí no hay cursor de carpeta: cada cosa se alcanza con Tab (editando, los bloques mismos).
    if (!enEdicion) for (const x of cuerpo.querySelectorAll("[data-id]")) if (!x.querySelector(".abrir-forma")) x.tabIndex = 0;
    for (const x of cuerpo.querySelectorAll(".tabla-bloque")) x.scrollLeft = corridas.get(x.dataset.llave) ?? 0;
    const marcada = (llave) => [...cuerpo.querySelectorAll("[data-celda]")].find((x) => x.dataset.celda === llave);
    if (enfocar !== null) cuerpo.querySelector(`:scope > [data-i="${enfocar}"]`)?.focus();
    else if (celda) (marcada(celda) ?? marcada(celda.replace(/\|barra\|[^|]+$/, "|barra|forma")))?.focus();
    else if (cosa) cuerpo.querySelector(`[data-id="${CSS.escape(cosa)}"]`)?.focus();
    enfocar = null;
    archivos.mostrar(enEdicion ? null : n.id);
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
    else caja.insertBefore(x, aqui);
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
