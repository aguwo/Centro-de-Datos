// Paso 127: clic derecho (o dejar el dedo apretado) sobre una tarea, un evento o cualquier cosa tuya, en cualquier parte
// de la web: sale un menú con lo que se le puede hacer. Cada vista solo marca sus elementos con conNodo(elemento, n, d)
// (base.js).
// Paso 264: el menú de una cosa es uno solo (menu-cosa.js dice qué sale y en qué orden; aquí, qué hace cada opción).
// Quien lo muestra en un lugar especial (Archivos, la ficha, la barra, un bloque) usa opcionesDe y suma lo suyo.
import { el, datos, avisar, dia, sinHora, flotante, rolEn } from "./base.js";
import { hoyTexto, sinHoraISO } from "./fechas.js";
import { menuEn } from "./menu.js";
import { completar, reabrir, cambiar, cambiarProps, moverA, archivarConDeshacer } from "./acciones.js";
import { mostrarPanel, tienePropiedad } from "./panel.js";
import { editar as editarEvento } from "./calendario.js";
import { abrirFicha, cerrarFicha, fichaAbierta } from "./ficha.js";
import { opcionesDeRegistro } from "./editar-registro.js";
import { menuDeCosa, menuDeVarias } from "./menu-cosa.js";
import { esCarpeta } from "./piezas.js";
import { esPagina, abrirPagina, convertirEnPagina, dejarDeSer, verEnArchivos } from "./pagina.js";
import { editarApariencia } from "./apariencia-pagina.js";
import { moverAEleccion } from "./mover-a.js";
import { opcionesDeSubpaginas } from "./subpaginas.js";
import { madreDe } from "./subpaginas-datos.js";

const copiar = (texto, aviso) => navigator.clipboard?.writeText(texto).then(() => avisar(aviso), () => avisar("No se pudo copiar."));
// El enlace abre su página, si lo es; si no, su ficha (carcasa.js, «#cosa:<id>»).
const enlaceDe = (n) => `${location.origin}${location.pathname}#${esPagina(n.id) ? "pagina" : "cosa"}:${n.id}`;
// Ir a otra parte de la web: si la ficha está abierta, se cierra (si no, taparía a donde vas).
const yendo = (hacer) => () => { cerrarFicha(); hacer(); };

function cambiarNombre(n) {
  const nombre = el("input", { value: n.titulo, maxLength: 200, required: true, ariaLabel: "Nombre" });
  const form = el("form", { className: "apariencia-pagina" }, nombre, el("div", { className: "fila" }, el("button", { className: "principal", textContent: "Guardar" })));
  const d = flotante("Cambiar el nombre", form);
  form.onsubmit = (e) => {
    e.preventDefault();
    const titulo = nombre.value.trim();
    if (!titulo) return nombre.focus();
    d.close();
    const ahora = datos.nodo.get(n.id) ?? n;
    if (titulo !== ahora.titulo) cambiar(ahora, { titulo });
  };
  nombre.focus();
  nombre.select();
}

// lugar: lo que cambia según dónde se muestra. d: el día en que se vio (solo importa en lo que se repite).
// abrirComo: otra manera de «Abrir»; null = no se ofrece (ya está abierta). enArchivos: ahí no va «Ver en Archivos».
// renombrar: otra manera de cambiar el nombre. abrir, organizar, vista: sus opciones, cada una en su grupo.
export function opcionesDe(n, lugar = {}) {
  const hoy = hoyTexto(), de = n.fecha ? dia(n.fecha) : null, carpeta = esCarpeta(n);
  const h = {
    hoy, de, diaVisto: lugar.d, conHora: !!de && !sinHora(new Date(n.fecha)), seRepite: !!n.props?.repite,
    tieneFecha: tienePropiedad(n, "fecha"), tieneEstado: tienePropiedad(n, "estado"), hecha: n.estado === "Hecho",
    carpeta, pagina: carpeta && esPagina(n.id), puede: rolEn(n) !== "lector",
  };
  const hacer = {
    abrir: lugar.abrirComo === null ? null : lugar.abrirComo ?? (() => mostrarPanel(n.id)),
    completar: () => completar(n),
    reabrir: () => reabrir(n),
    ponerFecha: (d) => cambiar(n, { fecha: sinHoraISO(d) }),
    moverA: (d) => moverA(n, de, d),
    quitarHora: () => moverA(n, de, de, null),
    saltarDia: () => cambiarProps(n, { excepto: [...(n.props.excepto?.split(",") ?? []), lugar.d].join(",") }),
    editarEvento: n.tipos.clave === "evento" ? () => editarEvento(n, { d: lugar.d ?? de ?? hoy }) : null,
    renombrar: lugar.renombrar ?? (() => cambiarNombre(n)),
    mover: () => moverAEleccion([n.id]),
    conectar: () => abrirFicha(n.id, fichaAbierta(), { conectarYa: true }), // paso 159
    apariencia: () => editarApariencia(n),
    convertir: yendo(() => convertirEnPagina(n)),
    dejarDeSer: () => dejarDeSer(n),
    copiarNombre: () => copiar(n.titulo, "Nombre copiado"),
    copiarEnlace: () => copiar(enlaceDe(n), "Enlace copiado"),
    archivar: () => archivarConDeshacer([n]),
  };
  return menuDeCosa(h, hacer, { ...lugar, abrir: [
    h.pagina && location.hash.split(":")[1] !== n.id && { texto: "Abrir su página", hacer: yendo(() => abrirPagina(n.id)) },
    carpeta && !lugar.enArchivos && { texto: "Ver en Archivos", hacer: yendo(() => verEnArchivos(n.id)) },
    ...(lugar.abrir ?? []),
  ], organizar: [...(h.pagina || (carpeta && madreDe(datos.disposiciones, n.id)) ? opcionesDeSubpaginas(n.id) : []), ...(lugar.organizar ?? [])] });
}

export function opcionesDeVarias(sel, lugar) {
  const porHacer = sel.filter((n) => tienePropiedad(n, "estado") && n.estado !== "Hecho");
  return menuDeVarias({ cuantas: sel.length, porHacer: porHacer.length, puede: sel.every((n) => rolEn(n) !== "lector") }, {
    completar: () => porHacer.forEach(completar),
    mover: () => moverAEleccion(sel.map((n) => n.id)),
    archivar: () => archivarConDeshacer(sel),
  }, lugar);
}

// Un solo oído para toda la web (las cosas y, desde el paso 166, los registros). Si ya hay otro menú (Archivos tiene el suyo) o se hizo en un campo para escribir,
// se deja tranquilo; si no hay nodo debajo, sigue el menú de siempre (el zoom, menu.js).
document.addEventListener("contextmenu", (e) => {
  if (e.defaultPrevented || e.target.closest?.("input, textarea, select, [contenteditable]")) return;
  const x = e.target.closest?.("[data-nodo]"), n = x && datos.nodo.get(x.dataset.nodo);
  // Paso 166: un registro (un gasto, una comida...) gana si está dentro de la cosa (o si no hay cosa).
  const y = e.target.closest?.("[data-registro]"), r = y && datos.registros.find((z) => z.id === y.dataset.registro);
  if (r && (!x || x.contains(y))) menuEn(e, opcionesDeRegistro(r));
  // Una cosa dentro de un bloque programado: además, pedirle un cambio al bloque.
  else if (n) menuEn(e, opcionesDe(n, { d: x.dataset.dia, vista: x.matches(".caja-bloque") ? x.closest(".programado")?.delBloque?.() : undefined }));
});
