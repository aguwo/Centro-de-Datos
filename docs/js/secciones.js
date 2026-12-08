// Paso 116: las vistas por carpeta, por secciones de arriba hacia abajo. Desde el paso 249 se usan en las páginas (pagina.js).
// En cada sección eliges qué muestra (sus carpetas, lo suelto, todas las tareas de adentro...: pagina.js muestrasDe)
// y cómo se ve (eso está aquí, en COMO). Desde el paso 245 cada sección es un bloque: su receta (receta.js), sus
// cosas (bloque.js) y el dibujo de aquí, con las piezas de piezas.js.
// Se guardan en tu cuenta, en la tabla disposiciones (la misma de los apartados), con la llave carpeta:<id> para
// una carpeta o tipo:<clave> para todas las de una categoría. Una carpeta sin vista propia usa la de su categoría
// y, si tampoco hay, la de fábrica. Todo es genérico: ninguna carpeta tiene código propio, y una manera nueva de
// verse es una entrada más en COMO.
import { el, datos, db, escribir, dia } from "./base.js";
import { hoyTexto } from "./fechas.js";
import { pieza, esCarpeta } from "./piezas.js";
import { tabla } from "./vista-tabla.js";
import { numero, anillo as vistaAnillo, grafico } from "./vista-cifras.js";
import { anchoDe, NOMBRE_DE_ANCHO, cifraDe, cifrasDe, nombreDeCifra, esPorcentaje, graficoDe, columnasParaRepartir, TIPOS_DE_GRAFICO, POR_TIEMPO } from "./resumenes.js";
import { menuEn } from "./menu.js";
import { columnasDe, calculosDe, totalDe, NOMBRE_DE_CALCULO } from "./tabla.js";
import { PERIODOS } from "./receta.js";
import { limpiarSecciones, filtrosDe, mismaCondicion, alternarFiltro, nombreDeCondicion, NOMBRE_DE_PERIODO } from "./vista-carpeta.js";

// ---------- Cómo se ve una sección ----------
// dibujar(cosas, extra): extra es lo que la tabla necesita además (vista-tabla.js). pieza(x) es la tarjeta o la forma de la cosa, y pieza(x, "lista") su fila.
const ESTADOS = ["Inbox", "Por hacer", "En curso", "Esperando", "Hecho"]; // el orden de las columnas del tablero
export const COMO = {
  tarjetas: { nombre: "Tarjetas", corto: "Tarjetas", dibujar: (cosas) => el("div", { className: "tarjetas-seccion" },
    ...[cosas.filter(esCarpeta), cosas.filter((x) => !esCarpeta(x))].filter((xs) => xs.length)
      .map((xs) => el("div", { className: esCarpeta(xs[0]) ? "carpetas" : "archivos" }, ...xs.map((x) => pieza(x))))) },
  fila: { nombre: "Fila que se desliza", corto: "Fila", dibujar: (cosas) => el("div", { className: "fila-seccion" }, ...cosas.map((x) => pieza(x))) },
  lista: { nombre: "Lista", corto: "Lista", dibujar: (cosas) => el("div", { className: "lista-archivos" }, ...cosas.map((x) => pieza(x, "lista"))) },
  tabla: { nombre: "Tabla", corto: "Tabla", dibujar: tabla },
  tablero: { nombre: "Tablero por estado", corto: "Tablero", dibujar: tablero },
  calendario: { nombre: "Calendario", corto: "Calendario", dibujar: calendario },
  // Paso 250: las que resumen. Van como tarjeta (con borde) y sus controles abajo. vacio: se dibujan igual sin cosas.
  numero: { nombre: "Número", corto: "Número", dibujar: numero, resume: true, vacio: true },
  anillo: { nombre: "Anillo de avance", corto: "Anillo", dibujar: vistaAnillo, resume: true, vacio: true },
  grafico: { nombre: "Gráfico", corto: "Gráfico", dibujar: grafico, resume: true },
};

// Una columna por estado, en el orden de siempre (los estados raros al final).
function tablero(cosas) {
  const grupos = Map.groupBy(cosas, (x) => x.estado ?? "Sin estado");
  const lugar = (e) => (ESTADOS.includes(e) ? ESTADOS.indexOf(e) : ESTADOS.length);
  return el("div", { className: "tablero-seccion" }, ...[...grupos.keys()].sort((a, b) => lugar(a) - lugar(b)).map((e) =>
    el("div", { className: "columna-seccion" }, el("h5", {}, e, el("small", { textContent: grupos.get(e).length })), ...grupos.get(e).map((x) => pieza(x, "lista")))));
}

// Cinco semanas desde el lunes de esta, con cada cosa en su día. Lo que tiene fecha fuera de ellas se cuenta abajo.
const SEMANAS = 5;
function calendario(cosas) {
  const hoy = hoyTexto(), lunes = new Date(hoy + "T12:00:00");
  lunes.setDate(lunes.getDate() - (lunes.getDay() + 6) % 7);
  const dias = Array.from({ length: SEMANAS * 7 }, (_, i) => new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + i).toLocaleDateString("sv-SE"));
  const porDia = Map.groupBy(cosas.filter((x) => dia(x.fecha)), (x) => dia(x.fecha));
  const fuera = [...porDia.keys()].filter((d) => d < dias[0] || d > dias.at(-1)).reduce((k, d) => k + porDia.get(d).length, 0);
  const sinFecha = cosas.filter((x) => !dia(x.fecha)).length;
  return el("div", {}, el("div", { className: "calendario-seccion" },
    ...["lu", "ma", "mi", "ju", "vi", "sá", "do"].map((d) => el("b", { textContent: d })),
    ...dias.map((d) => el("div", { className: "dia-seccion" + (d === hoy ? " hoy" : d < hoy ? " pasado" : "") },
      el("small", { textContent: Number(d.slice(8)) }), ...(porDia.get(d) ?? []).map((x) => pieza(x, "lista"))))),
    fuera ? el("p", { className: "fuera-seccion", textContent: `${fuera} más con fecha fuera de estas ${SEMANAS} semanas` }) : "",
    sinFecha ? el("p", { className: "fuera-seccion", textContent: `${sinFecha} sin fecha: se ven en Lista o Tabla` }) : "");
}

// Un bloque ya armado (bloque.js), con su título y cuántas tiene. Si no se puede dibujar, dice por qué en su lugar.
// barra: sus pestañas y chips (paso 248); van aunque no quede nada, para poder quitar el filtro.
export function seccion(titulo, { cosas, como, problemas, avisos, todas }, extra, barra = "") {
  const nota = (textContent) => el("p", { className: "nada-seccion", textContent });
  const { resume, vacio } = COMO[como] ?? {};
  const dibujo = () => (cosas.length || vacio ? COMO[como].dibujar(cosas, { ...extra, todas: todas ?? cosas }) : nota(todas?.length ? "Nada con el filtro o el período elegido." : "Nada todavía."));
  return el("section", { className: "grupo-carpeta" + (resume ? " de-resumen" : "") },
    el("h4", {}, titulo, problemas.length || resume ? "" : el("small", { textContent: cosas.length })),
    ...(problemas.length ? problemas.map(nota) : resume ? [...avisos.map(nota), dibujo(), barra] : [barra, ...avisos.map(nota), dibujo()]));
}

// ---------- Pestañas y chips ----------
// Se configura tocando: las pestañas cambian cómo se ve y cada chip abre su menú (filtro, período, qué se calcula).
// todas: lo que muestra la sección sin filtro ni período (de ahí salen las opciones). cosas: lo que quedó.
// cambiar(cambio) guarda. llave: para devolverle el teclado al mismo botón al redibujar.
export function barraDeBloque(s, { todas, cosas, llave, cambiar }) {
  const cols = columnasDe(todas, (clave) => datos.tipo.get(clave));
  const nombreDe = (clave) => cols.find((c) => c.clave === clave)?.nombre ?? clave;
  const marcar = (boton, que) => { boton.dataset.celda = `${llave}|barra|${que}`; return boton; };

  const chip = (que, texto, puesto, opciones) => marcar(el("button", { type: "button", className: "chip-bloque" + (puesto ? " puesto" : ""),
    textContent: texto, ariaHasPopup: "menu", onclick: (e) => {
      // El menú se lleva el teclado al cerrarse: vuelve al chip antes de redibujar, para quedar en el mismo.
      const chip = e.currentTarget;
      menuEn(e, opciones().map((o) => (o?.hacer ? { ...o, hacer: () => { chip.focus(); o.hacer(); } } : o)));
    } }), que);

  // En un bloque angosto las pestañas no caben: son un chip con la lista.
  const ancho = anchoDe(s);
  const pestanas = ancho < 4
    ? chip("como", `${COMO[s.como].corto} ▾`, false, () => Object.entries(COMO).map(([k, c]) => ({ texto: c.nombre, marcado: s.como === k, hacer: () => s.como !== k && cambiar({ como: k }) })))
    : el("div", { className: "pestanas-bloque", role: "group", ariaLabel: "Cómo se ve" }, ...Object.entries(COMO).map(([k, c]) =>
      marcar(el("button", { type: "button", textContent: c.corto, ariaPressed: String(s.como === k), onclick: () => s.como !== k && cambiar({ como: k }) }), k)));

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

  const conAncho = chip("ancho", `Ancho ${ancho}/4`, false, () => [1, 2, 3, 4].map((a) => ({ texto: NOMBRE_DE_ANCHO[a], marcado: ancho === a, hacer: () => cambiar({ ancho: a }) })));
  conAncho.classList.add("chip-ancho");

  const barra = el("div", { className: "barra-bloque" }, pestanas,
    el("div", { className: "chips-bloque" }, conFiltro, conPeriodo, conCalculo, ...chipsDeResumen(s, { todas, chip, cambiar }), conAncho));
  // Como en la tabla: sus botones no le pasan el toque ni el teclado a la carpeta (Enter abriría la ficha).
  for (const e of ["click", "dblclick", "contextmenu", "keydown"]) barra.addEventListener(e, (ev) => {
    if (!(ev.type === "keydown" && ev.altKey)) ev.stopPropagation();
  });
  return barra;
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
export function guardarVista(n, de, secciones) {
  if (de === "tipo") borrar(LLAVE.carpeta(n));
  const llave = LLAVE[de](n);
  if (!secciones?.length) return borrar(llave);
  return escribir(db.from("disposiciones").upsert({ apartado: llave, columnas: secciones }, { onConflict: "owner_id,apartado" }),
    () => datos.disposiciones.set(llave, secciones));
}
export const borrarVistaDeCarpeta = (n) => borrar(LLAVE.carpeta(n));
const borrar = (llave) => datos.disposiciones.has(llave) && escribir(db.from("disposiciones").delete().eq("apartado", llave), () => datos.disposiciones.delete(llave));

// ---------- Editar la vista ----------
// Cada sección con qué muestra, cómo se ve, subir, bajar y quitar; abajo «+ Sección» y dónde guardarla.
// muestras: [[valor, nombre]] lo que puede mostrar esta carpeta. cambiar(borrador) redibuja con el borrador nuevo.
export function editorDeVista(borrador, { muestras, tipo, actual, cambiar, guardar, cancelar }) {
  const selector = (nombre, opciones, valor, alCambiar) => el("label", {}, el("span", { textContent: nombre }),
    el("select", { onchange: (e) => alCambiar(e.target.value) },
      ...(opciones.some(([v]) => v === valor) ? opciones : [[valor, "(ya no está)"], ...opciones]).map(([v, t]) => el("option", { value: v, textContent: t, selected: v === valor }))));
  const con = (i, cambio) => cambiar(borrador.map((s, j) => (j === i ? { ...s, ...cambio } : s)));
  const mover = (i, a) => { const b = [...borrador]; [b[i], b[i + a]] = [b[i + a], b[i]]; cambiar(b); };
  const boton = (texto, titulo, hacer, apagado) => el("button", { type: "button", className: "boton-icono", textContent: texto, title: titulo, ariaLabel: titulo, disabled: !!apagado, onclick: hacer });
  return el("div", { className: "editor-vista" },
    ...borrador.map((s, i) => el("div", { className: "seccion-editada" },
      el("span", { className: "numero-seccion", textContent: i + 1 }),
      selector("Muestra", muestras, s.muestra, (v) => cambiar(borrador.map((x, j) => (j === i ? { muestra: v, como: x.como, ...(x.ancho && { ancho: x.ancho }) } : x)))),
      selector("Cómo", Object.entries(COMO).map(([k, c]) => [k, c.nombre]), s.como, (v) => con(i, { como: v })),
      el("span", { className: "mover-seccion" }, boton("↑", "Subir", () => mover(i, -1), i === 0),
        boton("↓", "Bajar", () => mover(i, 1), i === borrador.length - 1), boton("×", "Quitar", () => cambiar(borrador.filter((_, j) => j !== i)))))),
    el("button", { type: "button", className: "mas-seccion", textContent: "+ Sección", onclick: () => cambiar([...borrador, { muestra: muestras[0][0], como: "tarjetas" }]) }),
    el("footer", {},
      el("span", { textContent: "Guardar para" }),
      el("button", { type: "button", className: "principal", textContent: "Solo esta carpeta", disabled: !borrador.length, onclick: () => guardar("carpeta") }),
      tipo ? el("button", { type: "button", textContent: `Todas: ${tipo}`, disabled: !borrador.length, onclick: () => guardar("tipo") }) : "",
      el("span", { className: "relleno" }),
      actual ? el("button", { type: "button", textContent: actual.de === "tipo" ? `Quitarla de todas: ${tipo}` : "Volver a la de fábrica", onclick: () => guardar(actual.de, null) }) : "",
      el("button", { type: "button", textContent: "Cancelar", onclick: cancelar })));
}
