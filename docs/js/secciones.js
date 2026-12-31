// Paso 116: las vistas por carpeta, por secciones de arriba hacia abajo. Desde el paso 249 se usan en las páginas (pagina.js).
// En cada sección eliges qué muestra (sus carpetas, lo suelto, todas las tareas de adentro...: pagina.js muestrasDe)
// y cómo se ve (eso está aquí, en COMO). Desde el paso 245 cada sección es un bloque: su receta (receta.js), sus
// cosas (bloque.js) y el dibujo de aquí, con las piezas de piezas.js.
// Se guardan en tu cuenta, en la tabla disposiciones (la misma de los apartados), con la llave carpeta:<id> para
// una carpeta o tipo:<clave> para todas las de una categoría. Una carpeta sin vista propia usa la de su categoría
// y, si tampoco hay, la de fábrica. Todo es genérico: ninguna carpeta tiene código propio, y una manera nueva de
// verse es una entrada más en COMO (y su dibujo, nombre y frase en galeria-formas.js).
// Paso 251: la página es una grilla de bloques (grilla.js) y sus controles solo salen con «Editar página».
import { el, datos, db, escribir, dia, avisar } from "./base.js";
import { hoyTexto } from "./fechas.js";
import { pieza, esCarpeta } from "./piezas.js";
import { legible } from "./panel.js";
import { tabla } from "./vista-tabla.js";
import { numero, anillo as vistaAnillo, grafico } from "./vista-cifras.js";
import { cabecera, notas } from "./vista-cosa.js";
import { marcas } from "./vista-marcas.js";
import { probarValor } from "./vista-probar.js";
import { agruparPorCuando, URGENTES } from "./extras-bloque.js";
import { anchoDe, altoDe, MINIMO, cifraDe, cifrasDe, nombreDeCifra, esPorcentaje, graficoDe, columnasParaRepartir, TIPOS_DE_GRAFICO, POR_TIEMPO } from "./resumenes.js";
import { menuEn } from "./menu.js";
import { columnasDe, columnasDeVista, calculosDe, totalDe, valorEn, propDe, resultadoDe, ordenarPor, esDeResumen, NOMBRE_DE_CALCULO } from "./tabla.js";
import { PERIODOS } from "./receta.js";
import { FORMAS, dibujoDe, elegirForma } from "./galeria-formas.js";
import { conAjuste, FIJA } from "./ajuste-columnas.js";
import { deEstaVista, CON_PROPIEDADES } from "./ajustar.js";
import { limpiarSecciones, topeDeVista, contarCambios, filtrosDe, mismaCondicion, alternarFiltro, nombreDeCondicion, NOMBRE_DE_PERIODO } from "./vista-carpeta.js";

// ---------- Cómo se ve una sección ----------
// dibujar(cosas, extra): extra es lo que la tabla necesita además (vista-tabla.js) y, desde el 251, el tamaño del bloque
// ({ ancho, alto }): el tamaño decide cuánto se muestra. pieza(x) es la tarjeta o la forma de la cosa, y pieza(x, "lista") su fila.
const ESTADOS = ["Inbox", "Por hacer", "En curso", "Esperando", "Hecho"]; // el orden de las columnas del tablero
export const COMO = {
  // Paso 251: la fila que se desliza ya no es una forma aparte: son tarjetas de alto 1.
  tarjetas: { dibujar: (cosas, extra) => {
    const ajuste = extra?.estado?.columnas, una = conDatos("tarjetas", cosas, extra, (x) => pieza(x, undefined, ajuste));
    return extra?.alto === 1 ? el("div", { className: "fila-seccion" }, ...cosas.map(una)) : el("div", { className: "tarjetas-seccion" },
      ...[cosas.filter(esCarpeta), cosas.filter((x) => !esCarpeta(x))].filter((xs) => xs.length)
        .map((xs) => el("div", { className: esCarpeta(xs[0]) ? "carpetas" : "archivos" }, ...xs.map(una))));
  } },
  // Paso 277: con «agrupar: cuando», la lista sale en grupos por cuándo toca (Atrasado, Hoy, Mañana…).
  lista: { dibujar: (cosas, extra) => {
    const una = conDatos("lista", cosas, extra);
    if (extra?.s?.agrupar !== "cuando") return el("div", { className: "lista-archivos" }, ...cosas.map(una));
    return el("div", { className: "lista-archivos por-cuando" }, ...agruparPorCuando(cosas, hoyTexto()).flatMap(([grupo, xs]) =>
      [el("h5", { className: URGENTES.includes(grupo) ? "urgente" : "", textContent: grupo }), ...xs.map(una)]));
  } },
  tabla: { dibujar: tabla },
  tablero: { dibujar: tablero },
  calendario: { dibujar: calendario },
  // Paso 250: las que resumen. Van como tarjeta (con borde) y sus controles abajo. vacio: se dibujan igual sin cosas.
  numero: { dibujar: numero, resume: true, vacio: true },
  anillo: { dibujar: vistaAnillo, resume: true, vacio: true },
  grafico: { dibujar: grafico, resume: true },
  // Paso 259: las de una sola cosa (vista-cosa.js). La cabecera no lleva título: es la portada de la página.
  cabecera: { dibujar: cabecera, sinTitulo: true },
  notas: { dibujar: notas, sinCuenta: true },
  marcas: { dibujar: marcas, sinCuenta: true }, // paso 277: sus sí y no (la asistencia de un ramo)
};

// ---------- Las propiedades de cada cosa (paso 265) ----------
// En tarjetas se ven solos los resúmenes de las carpetas (como desde el 261); todo lo demás se elige en «Ajustar».
export function columnasDelBloque(como, cosas, calculo) {
  const conResumen = new Set(cosas.filter(esCarpeta).map((x) => x.tipos.clave));
  const seVeSola = como === "tabla" ? undefined : (c) => como === "tarjetas" && esDeResumen(c.clave) && conResumen.size > 0;
  const cols = columnasDeVista(cosas, (k) => datos.tipo.get(k), { calculo: como === "tabla" ? calculo : undefined, seVeSola });
  return como === "tabla" ? cols : cols.filter((c) => c.clave !== "_formula");
}
// El texto de una propiedad de una cosa, o "".
function textoDe(x, col) {
  if (col.resumen) return resultadoDe(x, col)?.texto ?? "";
  if (col.clave === "_categoria") return x.tipos.nombre;
  const v = valorEn(x, col.clave);
  // Si su categoría no define esa propiedad (una fecha suelta), se lee según la columna.
  const p = propDe(x, col.clave, (k) => datos.tipo.get(k)) ?? (col.tipo === "fecha" || col.tipo === "fecha_hora" ? col : null);
  return (p ? legible(p, v) : typeof v === "object" ? "" : String(v ?? "")) ?? "";
}
// La pieza de cada cosa con las propiedades elegidas debajo. La tarjeta de una carpeta ya dibuja sus resúmenes.
// Su menú, en «Esta vista», trae lo de la propiedad donde se hizo clic (pagina.js lo pide con opcionesDeAjuste).
function conDatos(como, cosas, extra, hacer = (x) => pieza(x, "lista")) {
  const cols = columnasDelBloque(como, extra?.todas ?? cosas), ajuste = extra?.estado?.columnas;
  const elegidas = conAjuste(cols, ajuste).filter((c) => !c.oculta && c.clave !== FIJA);
  return (x) => {
    const t = hacer(x), yaVan = como === "tarjetas" && esCarpeta(x);
    // Un resumen que «se ve solo» es de las carpetas: en lo que no es carpeta no aparece sin pedirlo.
    const suyas = elegidas.filter((c) => !(como === "tarjetas" && c.resumen && (yaVan || c.porDefecto))).map((c) => [c, textoDe(x, c)]).filter(([, v]) => v);
    if (!suyas.length) return t;
    t.classList.add("con-datos");
    t.append(el("span", { className: "datos-pieza" }, ...suyas.map(([c, v]) => {
      const d = el("span", {}, el("small", { textContent: c.nombre }), el("span", { textContent: v }));
      d.dataset.col = c.clave;
      return d;
    })));
    return t;
  };
}
// El «Esta vista» de una forma que no es tabla (la tabla pone el suyo).
function ajustable(caja, como, cosas, { estado, ajustar, abrirPanel, todas }) {
  if (!ajustar) return caja;
  const cols = columnasDelBloque(como, todas ?? cosas), ajuste = estado?.columnas;
  caja.dataset.ajustable = "";
  caja.opcionesDeAjuste = (x) => {
    const r = x.closest?.("[data-col]"), col = r && conAjuste(cols, ajuste).find((c) => c.clave === r.dataset.col);
    return deEstaVista(col, { cols, ajuste, guardar: ajustar, aqui: r, lados: ["antes", "después"] }, abrirPanel, "Propiedad");
  };
  return caja;
}

// Una columna por estado, en el orden de siempre (los estados raros al final).
function tablero(cosas, extra) {
  const una = conDatos("tablero", cosas, extra);
  const grupos = Map.groupBy(cosas, (x) => x.estado ?? "Sin estado");
  const lugar = (e) => (ESTADOS.includes(e) ? ESTADOS.indexOf(e) : ESTADOS.length);
  return el("div", { className: "tablero-seccion" }, ...[...grupos.keys()].sort((a, b) => lugar(a) - lugar(b)).map((e) =>
    el("div", { className: "columna-seccion" }, el("h5", {}, e, el("small", { textContent: grupos.get(e).length })), ...grupos.get(e).map(una))));
}

// Desde el lunes de esta semana, con cada cosa en su día: 2 semanas en un bloque de alto 2 y 4 en uno de alto 3
// (antes del 251 eran 5). Lo que tiene fecha fuera de ellas se cuenta abajo.
function calendario(cosas, extra) {
  const SEMANAS = extra?.alto === 2 ? 2 : 4;
  const hoy = hoyTexto(), lunes = new Date(hoy + "T12:00:00");
  lunes.setDate(lunes.getDate() - (lunes.getDay() + 6) % 7);
  const dias = Array.from({ length: SEMANAS * 7 }, (_, i) => new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + i).toLocaleDateString("sv-SE"));
  const una = conDatos("calendario", cosas, extra);
  const porDia = Map.groupBy(cosas.filter((x) => dia(x.fecha)), (x) => dia(x.fecha));
  const fuera = [...porDia.keys()].filter((d) => d < dias[0] || d > dias.at(-1)).reduce((k, d) => k + porDia.get(d).length, 0);
  const sinFecha = cosas.filter((x) => !dia(x.fecha)).length;
  return el("div", {}, el("div", { className: "calendario-seccion" },
    ...["lu", "ma", "mi", "ju", "vi", "sá", "do"].map((d) => el("b", { textContent: d })),
    ...dias.map((d) => el("div", { className: "dia-seccion" + (d === hoy ? " hoy" : d < hoy ? " pasado" : "") },
      el("small", { textContent: Number(d.slice(8)) }), ...(porDia.get(d) ?? []).map(una)))),
    fuera ? el("p", { className: "fuera-seccion", textContent: `${fuera} más con fecha fuera de estas ${SEMANAS} semanas` }) : "",
    sinFecha ? el("p", { className: "fuera-seccion", textContent: `${sinFecha} sin fecha: se ven en Lista o Tabla` }) : "");
}

// Un bloque ya armado (bloque.js), con su título y cuántas tiene. Si no se puede dibujar, dice por qué en su lugar.
// barra: sus pestañas y chips (paso 248); van aunque no quede nada, para poder quitar el filtro.
// Paso 251: el dibujo va en su propio espacio (.dibujo-bloque), que se desliza si no cabe en el tamaño del bloque.
export function seccion(titulo, { cosas, como, problemas, avisos, todas }, extra, barra = "") {
  const nota = (textContent) => el("p", { className: "nada-seccion", textContent });
  const forma = COMO[como] ?? COMO.tarjetas, { resume, vacio, sinTitulo, sinCuenta } = forma;
  const con = { ...extra, todas: todas ?? cosas };
  // Paso 265: en el orden elegido en «Ajustar» (la tabla ordena sola).
  const col = como !== "tabla" && CON_PROPIEDADES.includes(como) && extra?.estado?.orden
    && columnasDelBloque(como, con.todas).find((c) => c.clave === extra.estado.orden.col);
  const ordenadas = col ? ordenarPor(cosas, col, extra.estado.orden.al) : cosas;
  const dibujada = () => {
    const x = forma.dibujar(ordenadas, con);
    return como !== "tabla" && CON_PROPIEDADES.includes(como) ? ajustable(x, como, ordenadas, con) : x;
  };
  const dibujo = () => el("div", { className: "dibujo-bloque" }, cosas.length || vacio ? dibujada() : nota(todas?.length ? "Nada con el filtro o el período elegido." : "Nada todavía."));
  // Paso 265: «⋯» del bloque, también cuando quedó vacío (si el filtro lo escondió todo, por aquí se quita).
  // Paso 277: «+ Nuevo aquí» del bloque (sale con `nuevo` en su sección): el formulario ya con lo de este bloque.
  // Paso 277: con tabla.probar, bajo la tabla (fuera de lo que se desplaza) va «¿Y si en … me saco…?».
  const probar = como === "tabla" && !problemas.length && extra?.estado?.probar && probarValor(cosas, extra.estado.probar, extra.aqui);
  const nuevo = extra?.s?.nuevo && extra.nuevoAqui && !problemas.length && el("button", { type: "button", className: "nuevo-bloque", textContent: "+ Nuevo aquí", onclick: extra.nuevoAqui });
  const mas = extra?.menu && el("button", { type: "button", className: "mas-bloque", textContent: "⋯", ariaLabel: `Opciones de «${titulo}»`, title: "Opciones del bloque",
    ariaHasPopup: "menu", onclick: (e) => { e.stopPropagation(); extra.menu(e); } });
  if (mas) mas.dataset.celda = `${extra.llave}|barra|mas`;
  if (mas && sinTitulo && !problemas.length) mas.classList.add("suelto"); // sin título, «⋯» va en la esquina
  return el("section", { className: "grupo-carpeta" + (resume ? " de-resumen" : "") + (sinTitulo ? " sin-titulo" : ""), ariaLabel: sinTitulo ? titulo : null },
    sinTitulo && !problemas.length ? mas || "" : el("h4", {}, titulo, problemas.length || resume || sinCuenta ? "" : el("small", { textContent: cosas.length }), mas || ""),
    ...(problemas.length ? problemas.map(nota) : resume ? [...avisos.map(nota), dibujo(), barra] : [barra, ...avisos.map(nota), dibujo(), probar || "", nuevo || ""]));
}

// ---------- Los controles de un bloque ----------
// Se configura tocando: cada chip abre su menú (filtro, período, qué se calcula). Paso 251: fuera de «Editar página»
// solo quedan los chips que están puestos (para ver qué filtro tiene o el total); editando están todos, más el botón
// de forma (abre la galería en chico), qué muestra y quitar el bloque.
// todas: lo que muestra la sección sin filtro ni período (de ahí salen las opciones). cosas: lo que quedó.
// cambiar(cambio) guarda. llave: para devolverle el teclado al mismo botón al redibujar.
// editando: { muestras, quitar } (muestras: [[valor, nombre]]), o nada si no se está editando.
export function barraDeBloque(s, { todas, cosas, llave, cambiar, editando }) {
  const cols = columnasDe(todas, (clave) => datos.tipo.get(clave));
  const conNombre = columnasDeVista(todas, (clave) => datos.tipo.get(clave)); // también las de cada categoría
  const nombreDe = (clave) => conNombre.find((c) => c.clave === (clave === "Título" ? FIJA : clave))?.nombre ?? clave;
  const marcar = (boton, que) => { boton.dataset.celda = `${llave}|barra|${que}`; return boton; };

  const chip = (que, texto, puesto, opciones) => marcar(el("button", { type: "button", className: "chip-bloque" + (puesto ? " puesto" : ""),
    textContent: texto, ariaHasPopup: "menu", onclick: (e) => {
      // El menú se lleva el teclado al cerrarse: vuelve al chip antes de redibujar, para quedar en el mismo.
      const chip = e.currentTarget;
      menuEn(e, opciones().map((o) => (o?.hacer ? { ...o, hacer: () => { chip.focus(); o.hacer(); } } : o)));
    } }), que);

  const filtro = s.filtro ?? [];
  const posibles = cols.map(filtrosDe).filter((xs) => xs.length);
  const conFiltro = posibles.length || filtro.length ? chip("filtro",
    filtro.length ? filtro.map((c) => nombreDeCondicion(c, nombreDe(c.campo))).join(" · ") : "Filtro", filtro.length, () => [
      filtro.length && { texto: "Quitar el filtro", hacer: () => cambiar({ filtro: null }) },
      ...posibles.flatMap((xs) => ["-", ...xs.map((c) => ({ texto: nombreDeCondicion(c, nombreDe(c.campo)),
        marcado: filtro.some((p) => mismaCondicion(p, c)), hacer: () => cambiar({ filtro: alternarFiltro(filtro, c) }) }))]),
    ]) : "";

  const periodo = s.periodo ?? "todo";
  const conFecha = s.periodo !== undefined || todas.some((x) => x.fecha);
  const conPeriodo = conFecha ? chip("periodo", periodo === "todo" ? "Período" : NOMBRE_DE_PERIODO[periodo] ?? "Entre fechas", periodo !== "todo",
    () => PERIODOS.map((p) => ({ texto: NOMBRE_DE_PERIODO[p], marcado: periodo === p, hacer: () => cambiar({ periodo: p === "todo" ? null : p }) }))) : "";

  // «Cuántas hay» ya sale en el título: aquí, totales, promedios, porcentajes y días que faltan.
  const calculables = COMO[s.como].resume ? [] : cols.flatMap((col) => calculosDe(col).filter((que) => que !== "cuantos").map((que) => ({ col, que })));
  const col = cols.find((c) => c.clave === s.calculo?.campo);
  const resultado = col ? totalDe(s.calculo.que, col, cosas, (clave) => datos.tipo.get(clave), hoyTexto()) : "";
  const conCalculo = !COMO[s.como].resume && (calculables.length || s.calculo) ? chip("calculo", resultado ? `${col.nombre}: ${resultado}` : "Calcular", !!resultado, () => [
    { texto: "Nada", marcado: !s.calculo, hacer: () => cambiar({ calculo: null }) },
    ...calculables.map(({ col, que }) => ({ texto: `${NOMBRE_DE_CALCULO[que]}: ${col.nombre}`, marcado: s.calculo?.que === que && s.calculo.campo === col.clave,
      hacer: () => cambiar({ calculo: { que, campo: col.clave } }) })),
  ]) : "";

  const chips = [conFiltro, conPeriodo, conCalculo, ...chipsDeResumen(s, { todas, chip, cambiar })].filter(Boolean);
  const barra = editando
    ? el("div", { className: "barra-bloque" }, botonDeForma(s, { marcar, cambiar }),
      el("div", { className: "chips-bloque" }, chipDeMuestra(s, { chip, cambiar, muestras: editando.muestras }), ...chips),
      el("button", { type: "button", className: "boton-icono quitar-bloque", textContent: "×", title: "Quitar el bloque", ariaLabel: "Quitar el bloque", onclick: editando.quitar }))
    : chips.some((c) => c.classList.contains("puesto")) ? el("div", { className: "barra-bloque" }, el("div", { className: "chips-bloque" }, ...chips.filter((c) => c.classList.contains("puesto")))) : null;
  if (!barra) return "";
  // Como en la tabla: sus botones no le pasan el toque ni el teclado a la carpeta (Enter abriría la ficha).
  for (const e of ["click", "dblclick", "contextmenu", "keydown"]) barra.addEventListener(e, (ev) => {
    if (!(ev.type === "keydown" && ev.altKey)) ev.stopPropagation();
  });
  return barra;
}

// El botón de forma: su dibujo y su nombre. Al elegir otra, el bloque crece hasta el mínimo de esa forma.
function botonDeForma(s, { marcar, cambiar }) {
  const f = FORMAS[s.como] ?? FORMAS.tarjetas;
  return marcar(el("button", { type: "button", className: "boton-forma", ariaHasPopup: "dialog", title: "Cambiar la forma",
    ariaLabel: `Forma: ${f.nombre}. Cambiarla`, onclick: (e) => elegirForma(e.currentTarget, { actual: s.como, elegir: (como) => {
      const minimo = MINIMO[como] ?? 1;
      cambiar({ como, ...(anchoDe(s) < minimo && { ancho: minimo }), ...(altoDe(s) < minimo && { alto: minimo }) });
    } }) }, dibujoDe(s.como), el("span", { textContent: f.nombre }), el("span", { className: "flecha-chip", textContent: "▾", ariaHidden: "true" })), "forma");
}
// Qué muestra el bloque. Al cambiarlo se quitan su filtro, su cálculo y lo demás: eran de las otras columnas.
function chipDeMuestra(s, { chip, cambiar, muestras }) {
  const nombre = muestras.find(([v]) => v === s.muestra)?.[1] ?? "(ya no está)";
  return chip("muestra", nombre, false, () => muestras.map(([v, texto]) => ({ texto, marcado: v === s.muestra,
    hacer: () => v !== s.muestra && cambiar({ muestra: v, filtro: null, periodo: null, calculo: null, cifra: null, grafico: null, tabla: null, categoria: null, titulo: null }) })));
}

// Paso 250: qué muestra un número o un anillo, y cómo se arma un gráfico.
// Las opciones salen de todas (sin filtro ni período), igual que el dibujo.
function chipsDeResumen(s, { todas, chip, cambiar }) {
  const tipoDe = (clave) => datos.tipo.get(clave), cols = columnasDe(todas, tipoDe);
  if (s.como === "numero" || s.como === "anillo") {
    const actual = cifraDe(s, todas, cols, tipoDe);
    const opciones = cifrasDe(todas, cols, tipoDe).filter((c) => s.como === "numero" || esPorcentaje(c.que));
    if (!actual) return [];
    return [chip("cifra", nombreDeCifra(actual, cols), false, () => opciones.map((c) => ({ texto: nombreDeCifra(c, cols),
      marcado: c.que === actual.que && c.campo === actual.campo, hacer: () => cambiar({ cifra: c }) })))];
  }
  if (s.como !== "grafico") return [];
  const g = graficoDe(s, cols);
  const poner = (cambio) => () => cambiar({ grafico: { tipo: g.tipo, por: g.por, que: g.que, ...(g.campo && { campo: g.campo }), ...cambio } });
  const tipo = chip("tipo", TIPOS_DE_GRAFICO[g.tipo], false, () => Object.entries(TIPOS_DE_GRAFICO).map(([k, texto]) =>
    // «por» no es lo mismo en el tiempo (mes) que por columna: al cambiar de tipo vuelve a lo de siempre.
    ({ texto, marcado: g.tipo === k, hacer: poner({ tipo: k, por: (k === "tiempo") === (g.tipo === "tiempo") ? g.por : undefined }) })));
  const porNombre = g.tipo === "tiempo" ? POR_TIEMPO[g.por] : `Por ${g.col.nombre.toLowerCase()}`;
  const por = chip("por", porNombre, false, () => (g.tipo === "tiempo" ? Object.entries(POR_TIEMPO) : columnasParaRepartir(cols).map((c) => [c.clave, `Por ${c.nombre.toLowerCase()}`]))
    .map(([k, texto]) => ({ texto, marcado: g.por === k, hacer: poner({ por: k }) })));
  const sumables = cols.filter((c) => c.tipo === "numero");
  const que = sumables.length ? chip("que", g.que === "total" ? `Suma ${sumables.find((c) => c.clave === g.campo).nombre}` : "Cuenta", false, () => [
    { texto: "Contar cosas", marcado: g.que === "cuantos", hacer: poner({ que: "cuantos", campo: undefined }) },
    ...sumables.map((c) => ({ texto: `Sumar ${c.nombre}`, marcado: g.campo === c.clave, hacer: poner({ que: "total", campo: c.clave }) }))]) : "";
  return [tipo, por, que];
}

// ---------- Dónde se guarda ----------
const LLAVE = { carpeta: (n) => "carpeta:" + (n?.id ?? "todo"), tipo: (n) => "tipo:" + n?.tipos.clave };
// La vista de una carpeta y de dónde sale ({ secciones, de: "carpeta" | "tipo" }), o null: la de siempre.
export function vistaDe(n) {
  for (const de of n ? ["carpeta", "tipo"] : ["carpeta"]) {
    const secciones = limpiarSecciones(datos.disposiciones.get(LLAVE[de](n)));
    if (secciones.length) return { secciones, de };
  }
  return null;
}
// Guarda la vista para esta carpeta o para todas las de su categoría. Al guardarla para la categoría se quita la
// propia de esta carpeta (si no, la taparía). Sin secciones, se borra: vuelve a la de siempre (o a la de su categoría).
// Paso 252: si pasa los topes no guarda nada, avisa y devuelve false.
export function guardarVista(n, de, secciones) {
  const tope = secciones?.length && topeDeVista(secciones);
  if (tope) { avisar(tope); return false; }
  if (de === "tipo") borrar(LLAVE.carpeta(n));
  const llave = LLAVE[de](n);
  if (!secciones?.length) return borrar(llave);
  cambios.anotar(llave);
  return escribir(db.from("disposiciones").upsert({ apartado: llave, columnas: secciones }, { onConflict: "owner_id,apartado" }),
    () => datos.disposiciones.set(llave, secciones));
}
// Paso 294 (#234): «Deshacer» de lo recién guardado en esta carpeta. Se pide justo después de guardar; si al tocarlo la
// vista ya cambió otra vez, no borra nada: se llevaría también lo que hiciste después.
export function deshacerVistaDeCarpeta(n) {
  const llave = LLAVE.carpeta(n), sigueIgual = cambios.sello(llave);
  return () => (sigueIgual() ? borrar(llave) : avisar("Cambiaste algo más después, así que la vista queda como está."));
}
const cambios = contarCambios();
const borrar = (llave) => datos.disposiciones.has(llave) && (cambios.anotar(llave), true) && escribir(db.from("disposiciones").delete().eq("apartado", llave), () => datos.disposiciones.delete(llave));
