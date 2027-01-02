// Las ventanas de Productividad como bloques programados. La cuenta la hace la web con las mismas funciones de la ventana
// (productividad.js) y el bloque solo dibuja; lo elegido (área y filtro) lo comparten los bloques, como las dos ventanas.
// Aquí llegan también sus toques («prod-…», caja-reglas.js) y el arrastre, que el código del bloque no ve.
import { datos, dia, hora, dentroDe, proyectoDe, colorDeProyecto, colorDe, cajasDe, irA, avisar } from "./base.js";
import { hoyTexto, corto, leerFecha, fechaLeida, hhmm } from "./fechas.js";
import { cambiar, crear, mover } from "./acciones.js";
import { esPrioridad, porFecha, MAX_PRIORIDADES } from "./tareas.js";
import { comoVa } from "./objetivos.js";
import { anidar } from "./arbol.js";
import { ORDENES, comparador } from "./orden.js";
import { menuEn } from "./menu.js";
import { preferencia, cambiar as preferir } from "./apariencia.js";
import { TODAS, SIN, enCaja, nombreDe, deTipo, de, resumen, cuenta, DE_TAREA, DE_PROYECTO, acomodar, reordenar, armarAreas, aporta } from "./productividad.js";

const elegido = { area: null, filtro: null };
let creadas = 0, ultimoTexto = ""; // lo último que se agregó desde un bloque: recién ahí vacía su campo // como ctx en la ventana: vive mientras la web esté abierta
let cambios = 0, ultimo = { x: 0, y: 0 };
/** Para la firma de los bloques: elegir y ordenar no cambian los datos. */
export const firmaDeProductividad = () => cambios + "." + preferencia().ordenTareas + preferencia().ordenProyectos;
const redibujar = () => { cambios++; document.dispatchEvent(new CustomEvent("bloques")); };
const filtro = () => elegido.filtro ?? TODAS;
// El menú de orden sale donde tocaste.
globalThis.document?.addEventListener("pointerdown", (e) => { ultimo = { x: e.clientX, y: e.clientY }; }, true);

function areas() {
  const a = armarAreas((primera) => elegido.area ?? primera);
  // Lo elegido se cerró o se borró: queda el área.
  if (a.area !== (elegido.area ?? a.filas[0].id) || !a.sigue(filtro())) Object.assign(elegido, { area: a.area, filtro: a.area });
  return a;
}

/** centro.productividad(): { tareas, proyectos }, lo que dibujan los dos bloques. */
export function productividadParaBloque(refDe) {
  const a = areas(), f = filtro(), hoy = hoyTexto(), p = preferencia();
  const ref = (id) => (id === TODAS || id === SIN ? id : refDe(id));
  const ts = de(f).sort(comparador(p.ordenTareas, p.misTareas, DE_TAREA)), abiertas = ts.filter((n) => n.estado !== "Hecho");
  const cuando = (n) => (dia(n.fecha) ? (dia(n.fecha) < hoy ? "atrasadas" : dia(n.fecha) === hoy ? "hoy" : "proximas") : "sinFecha");
  const sinCaja = datos.nodo.get(f)?.tipos.clave === "proyecto";
  const fila = (n, { atrasada = false, conFecha = true } = {}) => {
    const d = dia(n.fecha), proyecto = !sinCaja && proyectoDe(n.id);
    return { ref: refDe(n.id), titulo: n.titulo, hecha: n.estado === "Hecho", destacada: esPrioridad(n), atrasada, dia: d,
      meta: [!sinCaja && dentroDe(n.id), (atrasada || conFecha) && d && corto(d), hora(n.fecha)].filter(Boolean).join(" · "),
      punto: proyecto ? colorDeProyecto(proyecto) : null };
  };
  const grupo = (g, titulo, o, clase = "") => ({ titulo, clase, filas: abiertas.filter((n) => cuando(n) === g).map((n) => fila(n, o)) });
  const hechas = ts.filter((n) => n.estado === "Hecho").map((n) => fila(n));

  const proyecto = (x, hijos) => ({ ref: refDe(x.id), tipo: x.nodo.tipos.clave, nombre: x.nombre, color: colorDeProyecto(x.id), activo: x.id === f, atrasada: !!x.atrasadas,
    meta: [x.nodo.tipos.clave !== "proyecto" && x.nodo.tipos.nombre, cuenta(x)].filter(Boolean).join(" · "), avance: x.total ? (x.hechas / x.total) * 100 : 0,
    proxima: x.proxima ? `Próxima: ${x.proxima.titulo}${x.proxima.fecha ? " · " + corto(dia(x.proxima.fecha)) : ""}` : "",
    cerrar: !x.abiertas && x.nodo.tipos.clave === "proyecto", hijos });
  const arbol = (lista) => {
    const { raices, hijosDe } = anidar(lista, cajasDe);
    const rama = (x) => proyecto(x, hijosDe(x.id).map(rama));
    return raices.map(rama);
  };
  const objetivo = (o) => {
    const va = comoVa(o);
    return { ref: refDe(o.id), titulo: o.titulo, activo: o.id === f, atrasado: !!va.atrasado, texto: va.texto, color: colorDe("objetivo"),
      avance: Math.min(1, Math.max(0, va.avance ?? 0)) * 100, tiempo: va.tiempo === null ? null : va.tiempo * 100,
      title: va.tiempo === null ? va.texto : `${va.texto} · pasó el ${Math.round(va.tiempo * 100)} % del tiempo`,
      suyos: arbol(a.visibles.filter((x) => aporta(x, o))) };
  };
  return {
    tareas: {
      creada: { vez: creadas, texto: ultimoTexto },
      sub: `${nombreDe(f)} · ${cuenta(resumen(f))}`, abrir: datos.nodo.get(f)?.tipos.clave === "proyecto",
      ayuda: enCaja(f) ? `Agregar tarea a ${nombreDe(f)}…` : "Agregar tarea…", orden: ORDENES[p.ordenTareas] ?? ORDENES.fecha,
      lleno: datos.nodos.filter(esPrioridad).length >= MAX_PRIORIDADES,
      grupos: [grupo("atrasadas", "Atrasadas", { atrasada: true }, "alerta"), grupo("hoy", "Hoy", { conFecha: false }), grupo("proximas", "Próximas"), grupo("sinFecha", "Sin fecha")],
      hechas,
    },
    proyectos: {
      chips: a.filas.map((c) => ({ ref: ref(c.id), nombre: c.nombre, title: cuenta(c), activo: c.id === a.area, atrasadas: !!c.atrasadas, area: !!c.nodo })),
      orden: ORDENES[p.ordenProyectos] ?? ORDENES.fecha, mio: p.ordenProyectos === "mio",
      metas: a.metas.map(objetivo), sueltos: arbol(a.sueltos),
      vacio: a.visibles.length || a.metas.length ? "" : a.area === SIN ? "Aquí están las tareas que no son de ningún proyecto." : "Esta área no tiene proyectos, tópicos ni ramos activos.",
    },
  };
}

/** ¿Qué bloque no tiene nada que mostrar? Para que su ventana se encoja (widgets.js). */
export function vaciasDeProductividad() {
  const a = areas();
  return { tareas: !de(filtro()).length, proyectos: !a.visibles.length && !a.metas.length };
}

/** centro.fecha(texto): lo que se entendió de una fecha escrita, como bajo «Agregar tarea». */
export function fechaParaBloque({ texto } = {}) {
  const l = leerFecha(String(texto ?? "").slice(0, 200));
  return l.dia ? "Fecha: " + new Date(l.dia + "T12:00").toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" }) + (l.hora === null ? "" : " · " + hhmm(l.hora)) : "";
}

// Una copia tuya cambia solo lo que su permiso deja y no es compartido; los bloques de la web, como su ventana.
const puede = (n, permisos, deAqui) => n && (deAqui || (permisos.includes("cambiar:nodos:" + n.tipos.clave) && n.owner_id === datos.yo && !n.compartido_en));

/** Un toque de uno de los dos bloques. cual: lo que sigue a «prod-». */
export function toqueDeProductividad(cual, { cosaDe, permisos, deAqui }) {
  const i = cual.indexOf(":"), que = i < 0 ? cual : cual.slice(0, i), valor = i < 0 ? "" : cual.slice(i + 1);
  const id = valor === TODAS || valor === SIN ? valor : cosaDe(valor), n = datos.nodo.get(id);
  if (que === "area") { if (id) { Object.assign(elegido, { area: id, filtro: id }); redibujar(); } return; }
  // Tocar el filtro puesto vuelve al área.
  if (que === "filtro") { if (id) { const a = areas().area; Object.assign(elegido, { area: a, filtro: filtro() === id ? a : id }); redibujar(); } return; }
  if (que === "abrir") { if (datos.nodo.get(filtro())?.tipos.clave === "proyecto") irA("proyectos", { caja: filtro() }); return; }
  if (que === "orden") {
    const llave = valor === "proyectos" ? "ordenProyectos" : "ordenTareas";
    menuEn({ preventDefault() {}, type: "click", clientX: ultimo.x, clientY: ultimo.y }, Object.entries(ORDENES).map(([o, texto]) => ({ texto, marcado: preferencia()[llave] === o,
      hacer: () => { preferir({ [llave]: o }); redibujar(); } })));
    return;
  }
  if (que === "cerrar") { if (n?.tipos.clave === "proyecto" && puede(n, permisos, deAqui)) cambiar(n, { estado: "Hecho" }); return; }
  if (que === "agregar") {
    const l = leerFecha(valor.trim()), titulo = l.titulo || valor.trim(), dentro = enCaja(filtro()) ? filtro() : undefined, caja = datos.nodo.get(dentro);
    if (!titulo) return;
    if (!(deAqui || (permisos.includes("crear:nodos:tarea") && !caja?.compartido_en))) return avisar("Este bloque no puede crear tareas aquí.");
    return Promise.resolve(crear("tarea", { titulo, estado: "Por hacer", fecha: fechaLeida(l) }, { dentro, enfocar: false, revisar: true }))
      .then((hecha) => { if (hecha) { creadas++; ultimoTexto = valor; redibujar(); } });
  }
}

/** El arrastre sobre la sombra de un bloque tuyo: una tarea sobre un área o proyecto (la mueve) o sobre otra tarea (a mi
 *  manera), un área sobre otra y, a mi manera, un proyecto sobre otro. quien(): { cosaDe, permisos, deAqui } o nada. */
export function arrastreDeProductividad(sombra, quien) {
  const en = (e, atributo) => e.composedPath().find((x) => x.dataset?.[atributo]);
  const ORDEN = "application/x-orden";
  const blanco = (e) => {
    const q = quien();
    if (!q) return null;
    const ordena = e.dataTransfer.types.includes(ORDEN);
    if (ordena) { const x = en(e, "ordena"); return x && { q, x, ordena: x.dataset.ordena }; }
    const x = en(e, "recibe");
    if (x) return { q, x, recibe: x.dataset.recibe };
    const t = preferencia().ordenTareas === "mio" && en(e, "tarea");
    return t ? { q, x: t, tarea: t.dataset.tarea } : null;
  };
  const marcar = (b, si) => { if (b.recibe || b.ordena) b.x.classList.toggle("soltar", si); };
  sombra.addEventListener("dragstart", (e) => { const x = en(e, "ordena"); if (x && quien()) e.dataTransfer.setData(ORDEN, x.dataset.ordena); }, true);
  sombra.addEventListener("dragover", (e) => { const b = blanco(e); if (b) { e.preventDefault(); e.stopPropagation(); marcar(b, true); } }, true);
  sombra.addEventListener("dragleave", (e) => { const b = blanco(e); if (b) marcar(b, false); }, true);
  sombra.addEventListener("drop", (e) => {
    const b = blanco(e);
    if (!b) return;
    e.preventDefault(); e.stopPropagation(); marcar(b, false);
    const { cosaDe, permisos, deAqui } = b.q;
    if (b.ordena) {
      const id = cosaDe(e.dataTransfer.getData(ORDEN)), sobre = cosaDe(b.ordena);
      if (id && sobre) acomodar("misProyectos", armarAreas((p) => elegido.area ?? p).proyectos, DE_PROYECTO, id, sobre, redibujar);
      return;
    }
    const n = datos.nodo.get(e.dataTransfer.getData("text/plain"));
    if (b.tarea) {
      const sobre = cosaDe(b.tarea);
      if (n?.tipos.clave === "tarea" && sobre) acomodar("misTareas", deTipo("tarea").filter((x) => x.estado !== "Hecho"), DE_TAREA, n.id, sobre, redibujar);
      return;
    }
    const destino = b.recibe === SIN || b.recibe === TODAS ? b.recibe : cosaDe(b.recibe), d = datos.nodo.get(destino);
    if (!d) return; // un data-recibe que no es de nada no la saca de donde está
    if (n?.tipos.clave === "tarea" && ["area", "proyecto", "topico", "ramo", "objetivo"].includes(d.tipos.clave) && puede(n, permisos, deAqui) && datos.padre.get(n.id) !== destino && (deAqui || !d?.compartido_en)) mover(n, destino);
    if (n?.tipos.clave === "area" && d?.tipos.clave === "area" && n !== d && puede(n, permisos, deAqui)) reordenar(n, d);
  }, true);
  // Los proyectos que se ordenan a mano se pueden arrastrar (el bloque no puede ponerlo él).
  const preparar = () => { for (const x of sombra.querySelectorAll("[data-ordena]")) if (!x.draggable) x.draggable = true; };
  new MutationObserver(preparar).observe(sombra, { childList: true, subtree: true, attributes: true, attributeFilter: ["draggable", "data-ordena"] });
  preparar();
}
