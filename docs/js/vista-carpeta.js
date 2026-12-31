// Paso 248 (Fase 1, B1c): lo que una vista de carpeta guarda y la vista de fábrica. Sin DOM: se prueba en
// tests/vista-carpeta.test.mjs.
//
// Desde el paso 250 también: ancho (1 a 4), cifra, grafico y tabla.rel (resumenes.js); desde el 251, alto (1 a 3).
// Una sección guardada en disposiciones es { muestra, como } (paso 116) y, desde aquí, además lo que se elige
// tocando: periodo, filtro (condiciones de receta.js), calculo ({ que, campo }) y tabla ({ orden: { col, al },
// agrupar: col, calculos: { col: que }, columnas: { orden, ocultas, puestas (paso 265), nombres } (paso 263) }). Lo que no está es «como siempre».
import { libreLimpio } from "./libre-datos.js";
import { deVistaVieja, validarReceta, CALCULOS, TOPES } from "./receta.js";
import { cifraValida, TIPOS_DE_GRAFICO } from "./resumenes.js";
import { esMayorQue } from "./consulta.js";
import { esPropia } from "./propias.js";
import { igual } from "./formulas.js";
import { ajusteLimpio } from "./ajuste-columnas.js";
import { marcasLimpias } from "./marcas-datos.js";
import { resaltarLimpio, probarLimpio } from "./extras-bloque.js";

const esObjeto = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const esColumna = (x) => typeof x === "string" && x.length > 0 && x.length <= 60;

// La receta de una sección, o null si no se entiende (como deVistaVieja).
// Paso 250: número, anillo y gráfico no existían en las vistas de antes (deVistaVieja no las conoce, y así el MCP
// no cambia): lo que muestran se arma igual y se les pone su manera de verse. Paso 259: también cabecera y notas.
const NUEVAS = ["numero", "anillo", "grafico", "cabecera", "notas", "marcas"];
export function recetaDe(s) {
  const nueva = NUEVAS.includes(s?.como);
  const r = deVistaVieja(nueva ? { ...s, como: "lista" } : s);
  if (!r) return null;
  if (nueva) r.como = s.como;
  if (s.periodo !== undefined) r.datos.periodo = s.periodo;
  if (s.filtro !== undefined) r.datos.filtro = s.filtro;
  if (s.calculo !== undefined) r.calcular = s.calculo;
  // Paso 258: solo una categoría de lo que se muestra (en otra carpeta, también lo de sus subcarpetas) y un título propio.
  if (s.categoria !== undefined) {
    r.datos.categoria = s.categoria;
    if (r.datos.carpeta !== "aqui") r.datos.profundidad = "todo";
  }
  if (s.titulo !== undefined) r.titulo = s.titulo;
  return r;
}

const sinHuecos = (x) => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined));
function graficoLimpio(g) {
  if (!esObjeto(g)) return undefined;
  const limpio = sinHuecos({ tipo: Object.hasOwn(TIPOS_DE_GRAFICO, g.tipo) ? g.tipo : undefined, por: esColumna(g.por) ? g.por : undefined,
    que: g.que === "total" || g.que === "cuantos" ? g.que : undefined, campo: esColumna(g.campo) ? g.campo : undefined });
  return Object.keys(limpio).length ? limpio : undefined;
}

function tablaLimpia(t) {
  if (!esObjeto(t)) return undefined;
  const limpia = {};
  if (esColumna(t.orden?.col) && (t.orden.al === 1 || t.orden.al === -1)) limpia.orden = { col: t.orden.col, al: t.orden.al };
  if (esColumna(t.agrupar)) limpia.agrupar = t.agrupar;
  // "" es «Nada»: también se guarda, si no el total de siempre volvería solo.
  const calculos = Object.entries(esObjeto(t.calculos) ? t.calculos : {}).filter(([col, que]) => esColumna(col) && (que === "" || CALCULOS.includes(que)));
  if (calculos.length) limpia.calculos = Object.fromEntries(calculos);
  const rel = (Array.isArray(t.rel) ? t.rel : []).filter((r) => Number.isInteger(r?.id) && esColumna(r.de)
    && (r.categoria === undefined || esColumna(r.categoria)) && (r.que === "nombres" || cifraValida(r))).slice(0, 8);
  if (rel.length) limpia.rel = rel.map(({ id, de, categoria, que, campo }) => sinHuecos({ id, de, categoria, que, campo }));
  // Paso 263: el orden, las ocultas y los nombres de las columnas (ajuste-columnas.js), también en tarjetas.
  const columnas = ajusteLimpio(t.columnas);
  if (columnas) limpia.columnas = columnas;
  // Paso 277: resaltar filas y «¿y si me saco…?» (extras-bloque.js).
  const resaltar = resaltarLimpio(t.resaltar), probar = probarLimpio(t.probar);
  if (resaltar) limpia.resaltar = resaltar;
  if (probar) limpia.probar = probar;
  return Object.keys(limpia).length ? limpia : undefined;
}

// El selector de subpáginas es una sección más. Sale solo en una página que tiene entre qué elegir, sin guardar nada, hasta que
// la edites; si lo quitas, queda anotado con «quitado» para que no vuelva solo.
export const SELECTOR = "selector-paginas";
export const esSelector = (s) => s?.programado === SELECTOR;
export const selectorNuevo = () => ({ programado: SELECTOR, ancho: 4, alto: 1, apariencia: { fondo: "nada", titulo: false } });
/** Lo que se dibuja: con su selector (hay: la página tiene subpáginas), salvo que lo hayas quitado. */
export function conSelector(secciones, hay) {
  const suyo = (secciones ?? []).find(esSelector);
  if (!suyo) return hay ? [selectorNuevo(), ...(secciones ?? [])] : secciones;
  return suyo.quitado ? secciones.filter((s) => !esSelector(s)) : secciones;
}
/** Lo que se guarda: si había selector y ya no va, queda anotado. */
export const conSuQuitado = (secciones, hay) => (hay && !secciones.some(esSelector) ? [...secciones, { programado: SELECTOR, quitado: true }] : secciones);
export const esProgramado = (s) => typeof s?.programado === "string" && /^[a-z0-9-]{1,40}$/.test(s.programado);
// Los que dejó la IA para esta página y no están puestos todavía: van al final. Sin ninguna vista (ni de fábrica), solo ellos.
export function conPendientes(secciones, ids) {
  const faltan = ids.filter((id) => !(secciones ?? []).some((s) => s.programado === id));
  // Hasta el tope de la página: si no caben quedan esperando (la página lo avisa), porque pasada del tope no se guarda nada.
  const caben = faltan.slice(0, Math.max(0, TOPES.bloques - (secciones ?? []).filter((s) => !esSelector(s)).length));
  return caben.length ? [...(secciones ?? []), ...caben.map((programado) => ({ programado }))] : secciones;
}
// Paso 306: los bloques que se quitan de una página no se pierden: quedan en la fila quitados:<id>, los últimos 30.
export const llaveDeQuitados = (id) => "quitados:" + id;
export function limpiarQuitados(x) {
  return (Array.isArray(x) ? x : []).flatMap((q) => { const [s] = limpiarSecciones([q?.s]); return s && typeof q.cuando === "string" ? [{ cuando: q.cuando, s }] : []; });
}
export const conQuitados = (antes, nuevos, cuando) => [...nuevos.map((s) => ({ cuando, s })), ...antes].slice(0, 30);

// Lo guardado se revisa: solo secciones con qué mostrar y una manera de verse que existe. De lo elegido, lo que no
// se entiende se salta solo eso (la sección se sigue viendo).
export function limpiarSecciones(x) {
  if (!Array.isArray(x)) return [];
  return x.flatMap((s) => {
    // Paso 306: un bloque programado (el id del bloque, o el nombre de uno de la web). No tiene receta: solo su lugar y tamaño.
    if (s?.vacia === true) return [{ vacia: true }]; // quitaste el último bloque: la vista sigue siendo tuya
    // de: la copia de un bloque de la web (su «Volver al original» lo repone).
    // parte: en qué parte de la página va (pagina.js las muestra de a una).
    if (esSelector(s) && s.quitado === true) return [{ programado: SELECTOR, quitado: true }];
    if (esProgramado(s)) return [sinHuecos({ programado: s.programado, parte: typeof s.parte === "string" && /^[a-z]{1,20}$/.test(s.parte) ? s.parte : undefined, de: typeof s.de === "string" && /^[a-z][a-z-]{1,40}$/.test(s.de) ? s.de : undefined, ancho: [1, 2, 3, 4].includes(s.ancho) ? s.ancho : undefined,
      alto: [1, 2, 3].includes(s.alto) ? s.alto : undefined, copia: Number.isInteger(s.copia) && s.copia > 1 && s.copia < 1000 ? s.copia : undefined, ...libreLimpio(s), fabrica: s.fabrica === true ? true : undefined })];
    // Paso 251: la fila que se desliza ya no es una forma aparte: es tarjetas de alto 1.
    const fila = s?.como === "fila";
    const base = { muestra: s?.muestra, como: fila ? "tarjetas" : s?.como };
    if (!recetaDe(base)) {
      // Una muestra que ya no se entiende igual se conserva, para que el editor la muestre como «(ya no está)».
      return typeof base.muestra === "string" && recetaDe({ muestra: "todo", como: base.como }) ? [base] : [];
    }
    for (const k of ["periodo", "filtro", "calculo", "categoria", "titulo"])
      if (s[k] !== undefined && validarReceta(recetaDe({ ...base, [k]: s[k] })).ok) base[k] = s[k];
    if (s.fabrica === true) base.fabrica = true;
    if ([1, 2, 3, 4].includes(s.ancho)) base.ancho = s.ancho;
    if ([1, 2, 3].includes(s.alto)) base.alto = s.alto;
    else if (fila) base.alto = 1;
    if (cifraValida(s.cifra)) base.cifra = sinHuecos({ que: s.cifra.que, campo: s.cifra.campo });
    const grafico = graficoLimpio(s.grafico);
    if (grafico) base.grafico = grafico;
    const tabla = tablaLimpia(s.tabla);
    if (tabla) base.tabla = tabla;
    if (s.agrupar === "cuando") base.agrupar = "cuando"; // paso 277: la lista por cuándo toca
    if (s.nuevo === true) base.nuevo = true; // paso 277: el botón «+ Nuevo aquí» del bloque
    const marcas = marcasLimpias(s.marcas); // paso 277
    if (marcas) base.marcas = marcas;
    return [Object.assign(base, libreLimpio(s))]; // dónde va y cómo se ve (libre-datos.js)
  });
}

// Una vista que nació de la de fábrica (marca «fabrica») sigue sumando lo que aparece después: si no, una categoría o
// una subcarpeta nueva no se vería en ninguna parte. Al guardarla desde el editor se quita la marca: ahí mandas tú.
export function sumarNuevas(guardadas, fabrica) {
  if (!fabrica || !guardadas.some((s) => s.fabrica)) return guardadas;
  // Paso 277: «Asistencia» (esta + marcas) es la única «esta» que se suma aparte; para las demás basta con que haya una
  // «esta» (si no, cambiar la forma de Syllabus o de la cabecera haría reaparecer la de fábrica, duplicada).
  const mismo = (a, b) => (a.de ?? a.programado) === b.programado && a.muestra === b.muestra && (b.como !== "marcas" || a.como === b.como);
  // Una vista nacida de las formas de receta no suma bloques programados, ni al revés: quedaría todo dos veces.
  const delas4 = (s) => BLOQUES_DE_CARPETA.includes(s.de ?? s.programado);
  const eraDeBloques = guardadas.some((s) => s.fabrica && delas4(s)), esDeBloques = fabrica.some(delas4);
  if (eraDeBloques !== esDeBloques) return guardadas;
  const nuevas = fabrica.filter((f) => !guardadas.some((s) => mismo(s, f)));
  return [...guardadas, ...nuevas.map((s) => ({ ...s, fabrica: true }))];
}
/** La lista con los de «orden» (puestos en ella) en ese orden, ocupando los mismos puestos; el resto no se toca. */
export function enSusLugares(lista, orden) {
  const nueva = [...lista];
  [...orden].sort((a, b) => a - b).forEach((puesto, k) => { nueva[puesto] = lista[orden[k]]; });
  return nueva;
}
export const sinMarca = (secciones) => secciones.map(({ fabrica, ...s }) => s);

// La sección i con ese cambio. Un valor vacío quita la clave.
export function conCambio(secciones, i, cambio) {
  return secciones.map((s, j) => {
    if (j !== i) return s;
    const nueva = { ...s, ...cambio };
    for (const [k, v] of Object.entries(nueva)) if (v === undefined || v === null || (Array.isArray(v) && !v.length)) delete nueva[k];
    return nueva;
  });
}

// Paso 294: cuántas veces cambió cada vista en esta pestaña. sello(llave) da una función que dice si sigue igual desde
// ahí. No se comparan las vistas: al recargar llegan otras copias, y la base puede cambiar el orden de sus claves.
export function contarCambios() {
  const veces = new Map(), de = (llave) => veces.get(llave) ?? 0;
  return {
    anotar: (llave) => void veces.set(llave, de(llave) + 1),
    sello: (llave) => { const antes = de(llave); return () => de(llave) === antes; },
  };
}

// ---------- El filtro que se arma tocando ----------
// Por Estado, por una lista de opciones o por sí/no: una condición por columna.
const ESTADOS = ["Inbox", "Por hacer", "En curso", "Esperando", "Hecho"];
export function filtrosDe(col) {
  if (col.tipo === "booleano") return [{ campo: col.clave, op: "es", valor: true }, { campo: col.clave, op: "no_es", valor: true }];
  const valores = col.tipo === "estado" ? ESTADOS : col.tipo === "seleccion" ? col.opciones ?? [] : [];
  return valores.map((valor) => ({ campo: col.clave, op: "es", valor }));
}
export const mismaCondicion = (a, b) => a.campo === b.campo && a.op === b.op && a.valor === b.valor;
// Tocar la condición puesta la quita; tocar otra de la misma columna la cambia.
export function alternarFiltro(filtro = [], condicion) {
  const resto = filtro.filter((c) => c.campo !== condicion.campo);
  return filtro.some((c) => mismaCondicion(c, condicion)) ? resto : [...resto, condicion];
}
export function nombreDeCondicion(c, nombre) {
  if (c.valor === true) return `${nombre}: ${c.op === "no_es" ? "No" : "Sí"}`;
  if (c.op === "es") return `${nombre}: ${c.valor}`;
  if (c.op === "ultimo") return `${nombre}: el último`;
  if (c.op === "vacio") return `${nombre}: vacío`;
  if (c.op === "con_valor") return `${nombre}: con valor`;
  return `${nombre} ${PALABRA_DE_OP[c.op] ?? c.op}${c.valor === undefined ? "" : ` ${c.valor}`}`;
}
const PALABRA_DE_OP = { no_es: "no es", mayor: "mayor que", menor: "menor que", desde: "desde", hasta: "hasta", contiene: "contiene" };

// ---------- «Mostrar solo», en el panel «Ajustar» (paso 265) ----------
// Por qué se puede filtrar: las propiedades y el nombre (los resúmenes y la fórmula se calculan después de filtrar).
export const paraFiltrar = (cols) => cols.filter((c) => c.clave === "_titulo" || esPropia(c.clave) || !c.clave.startsWith("_"));
const CON_Y_SIN = [["vacio", "está vacío"], ["con_valor", "tiene algo"]];
// [[op, cómo se dice]]. En sí/no, «si» y «no» ya traen su valor.
export function operadoresDe(col) {
  if (col.tipo === "booleano") return [["si", "es Sí"], ["no", "es No"]];
  if (col.tipo === "estado" || col.tipo === "seleccion") return [["es", "es"], ["no_es", "no es"], ...CON_Y_SIN];
  if (col.tipo === "numero") return [["es", "es"], ["mayor", "es mayor que"], ["menor", "es menor que"], ...CON_Y_SIN];
  if (col.tipo === "fecha" || col.tipo === "fecha_hora") return [["desde", "es desde"], ["hasta", "es hasta"], ["es", "es"], ...CON_Y_SIN];
  return [["contiene", "contiene"], ["es", "es"], ["no_es", "no es"], ...CON_Y_SIN];
}
export const pideValor = (op) => !["si", "no", "vacio", "con_valor"].includes(op);
// La condición de receta.js, o null si falta el valor.
export function condicionDe(col, op, escrito = "") {
  const campo = col.clave === "_titulo" ? "Título" : col.clave;
  if (op === "si" || op === "no") return { campo, op: op === "si" ? "es" : "no_es", valor: true };
  if (!pideValor(op)) return { campo, op };
  const texto = String(escrito).trim();
  if (!texto) return null;
  if (col.tipo !== "numero") return { campo, op, valor: texto };
  const valor = Number(texto.replace(",", "."));
  return Number.isFinite(valor) ? { campo, op, valor } : null;
}

export const NOMBRE_DE_PERIODO = { todo: "Todo", hoy: "Hoy", semana: "Esta semana", mes: "Este mes", año: "Este año", desde_hoy: "De hoy en adelante" };

// ---------- Las páginas (paso 249) ----------
// Una carpeta es página si hay una fila pagina:<id> en disposiciones. Es una fila por página (no una lista): marcar
// una en el celular no pisa las que marcaste en el computador. Su vista va aparte (carpeta:<id>), así no se pierde.
export const llaveDePagina = (id) => "pagina:" + id;
export const idsDePaginas = (disposiciones) => [...disposiciones.keys()].filter((k) => k.startsWith("pagina:")).map((k) => k.slice("pagina:".length));

// Paso 252: el orden de la barra va en una sola fila aparte (la lista de ids). Si dos aparatos la guardan a la vez
// se pierde un orden, nunca una página: cuáles son páginas lo sigue diciendo cada fila pagina:<id>.
export const LLAVE_DE_ORDEN = "orden-paginas";
// Las que tienen lugar guardado, en ese orden; las demás al final, por nombre.
export function enSuOrden(nodos, orden = []) {
  const lugar = new Map(orden.map((id, i) => [id, i]));
  return [...nodos].sort((a, b) => (lugar.get(a.id) ?? Infinity) - (lugar.get(b.id) ?? Infinity) || a.titulo.localeCompare(b.titulo, "es"));
}
// En la barra van juntas las páginas de carpeta y los apartados que todavía no son páginas (su clave es «apartado:<id>»). Mientras
// nadie los haya ordenado juntos, como siempre: primero los apartados. Lo nuevo va al final.
export const deApartado = (id) => "apartado:" + id;
const mezclado = (orden) => orden.some((x) => x.startsWith("apartado:"));
export function enLaBarra(apartados, paginas, orden = []) {
  const todas = [...apartados, ...paginas], lugar = new Map(mezclado(orden) ? orden.map((x, i) => [x, i]) : []);
  return todas.sort((a, b) => (lugar.get(a) ?? Infinity) - (lugar.get(b) ?? Infinity) || 0);
}
/** Lo que se guarda al ordenar la barra. todas: también lo escondido, para que vuelva a su lugar. */
export const ordenDeBarra = (orden, todas, visibles) => ordenNuevo(mezclado(orden) ? orden : [...todas, ...orden.filter((x) => !todas.includes(x))], visibles);
// visibles con id puesto en ese lugar (contando sin él).
export function conPagina(visibles, id, lugar) {
  const sin = visibles.filter((x) => x !== id);
  sin.splice(Math.max(0, Math.min(lugar, sin.length)), 0, id);
  return sin;
}
// Lo que se guarda: lo que se ve, y lo que no (archivada, o quitada de la barra) detrás de la misma que antes, para
// que al volver quede en su lugar.
export function ordenNuevo(orden, visibles) {
  const seVe = new Set(visibles), nuevo = [...visibles];
  orden.forEach((id, i) => { if (!seVe.has(id)) nuevo.splice(i ? nuevo.indexOf(orden[i - 1]) + 1 : 0, 0, id); });
  return nuevo;
}

// ---------- Los topes de una página (paso 252) ----------
// Los mismos de la receta (receta.js TOPES), contados sobre lo que se guarda. Nada se recorta solo: no se guarda.
export function topeDeVista(todas) {
  const secciones = todas.filter((s) => !esSelector(s)); // el selector viene con la página: no le quita el lugar a otro
  const sobran = secciones.length - TOPES.bloques;
  if (sobran > 0) return `Una página lleva hasta ${TOPES.bloques} bloques y esta tiene ${secciones.length}. Quita ${sobran} para guardarla.`;
  const peso = new TextEncoder().encode(JSON.stringify(secciones)).length;
  if (peso > TOPES.pagina) return `Esta página pesa ${Math.ceil(peso / 1024)} KB y el máximo es ${TOPES.pagina / 1024} KB. Quita algún bloque para guardarla.`;
  return null;
}

// ---------- La vista de fábrica ----------
// Cada categoría trae cómo se ve; la que no está aquí (también las tuyas), en lista.
export const DE_FABRICA = { tarea: "tablero", evento: "calendario", nota: "tarjetas", planta: "tarjetas", receta: "tarjetas", cuenta: "tarjetas",
  ejercicio: "tabla", alimento: "tabla", suscripcion: "tabla", recurso: "tabla", objetivo: "tabla" };
// carpetas: si hay carpetas adentro. categorias: las claves de lo que no es carpeta, en su orden.
// Sin nada que mostrar, null.
// Paso 259: además, la categoría de la carpeta misma (clave) y las carpetas que tiene adentro a cualquier profundidad
// (adentro: [{ id, titulo, clave, props }], en su orden). Si alguna categoría tiene su fábrica (FABRICAS), manda esa.
export function vistaDeFabrica({ carpetas, categorias, clave, adentro = [] }) {
  const propia = Object.hasOwn(FABRICAS, clave) && FABRICAS[clave].propia;
  if (propia) return propia({ carpetas, categorias });
  for (const [k, f] of Object.entries(FABRICAS)) {
    const suyas = adentro.filter((c) => c.clave === k);
    if (f.reune && suyas.length) return f.reune(suyas, { carpetas, categorias });
  }
  return deSiempre({ carpetas, categorias });
}
function deSiempre({ carpetas, categorias }) {
  const secciones = [...(carpetas ? [{ muestra: "carpetas", como: "tarjetas" }] : []),
    ...categorias.map((c) => ({ muestra: "tipo:" + c, como: Object.hasOwn(DE_FABRICA, c) ? DE_FABRICA[c] : "lista" }))];
  return secciones.length ? secciones : null;
}

// ---------- Con bloques programados ----------
// Las carpetas que se convierten en página desde ahora parten con estos, no con las formas de receta. Lo dice su fila
// pagina:<id> (MARCA): las de antes siguen como estaban. Una categoría con su propia fábrica (un ramo) manda igual.
export const MARCA = [{ bloques: 1 }];
export const conMarca = (fila) => !!fila?.[0]?.bloques;
export const BLOQUES_DE_CARPETA = ["carpeta-cabecera", "carpeta-resumen", "carpeta-contenido", "carpeta-notas"];
export function fabricaConBloques({ clave, adentro = [] }) {
  const suya = Object.entries(FABRICAS).some(([k, f]) => (k === clave && f.propia) || (f.reune && adentro.some((c) => c.clave === k)));
  return suya ? null : BLOQUES_DE_CARPETA.map((programado) => ({ programado }));
}

// ---------- Fábricas por categoría (paso 259) ----------
// Una categoría puede traer cómo se ve la página de una carpeta suya (propia) y la de una carpeta que tiene carpetas
// suyas adentro (reune). Son solo bloques: lo mismo se puede armar a mano con «Editar página». La Universidad (paso
// 258) quedó así: un Ramo y la carpeta que reúne ramos.
const SIN_REPETIR = { campo: "repite", op: "vacio" }, SIN_NOTA = { campo: "nota", op: "vacio" };
const PENDIENTE = [{ campo: "Estado", op: "no_es", valor: "Hecho" }, { campo: "Estado", op: "no_es", valor: "Inbox" }];
// El valor más reciente de un campo entre varias (el semestre que va), con la misma comparación que «ultimo» en consulta.js.
function lasUltimas(cosas, campo) {
  const valor = (c) => { const v = c.props?.[campo]; return typeof v === "number" || (typeof v === "string" && v !== "") ? v : null; };
  const vs = cosas.map(valor).filter((v) => v !== null);
  if (!vs.length) return [];
  const ultimo = vs.reduce((a, b) => (esMayorQue(b, a) ? b : a));
  return cosas.filter((c) => valor(c) !== null && igual(valor(c), ultimo));
}
const FABRICAS = {
  ramo: {
    // Como el ramo de la Universidad de antes: arriba el ramo, sus evaluaciones, lo pendiente, el syllabus y el resto.
    propia: ({ carpetas, categorias }) => [
      { muestra: "esta", como: "cabecera", titulo: "El ramo", ancho: 4, alto: 3 },
      { muestra: "tipo:evento", como: "tabla", titulo: "Evaluaciones", filtro: [SIN_REPETIR], nuevo: true, ancho: 4, alto: 3,
        tabla: { orden: { col: "fecha", al: 1 }, resaltar: [{ campo: "nota", op: "menor", valor: 4 }], probar: { campo: "nota" } } },
      { muestra: "tipo:tarea", como: "lista", titulo: "Tareas", filtro: PENDIENTE, agrupar: "cuando", nuevo: true, ancho: 2, alto: 3 },
      { muestra: "esta", como: "marcas", titulo: "Asistencia", ancho: 2, marcas: { minimo: 75 } },
      { muestra: "esta", como: "notas", titulo: "Syllabus", ancho: 2 },
      ...(deSiempre({ carpetas, categorias: categorias.filter((c) => c !== "tarea" && c !== "evento") }) ?? []),
    ],
    // Tus ramos (los del último semestre), lo que viene, las próximas evaluaciones, las tareas de cada ramo y, después,
    // lo de siempre (sin tareas ni eventos, que ya salen arriba): la carpeta no pierde sus otras secciones.
    reune: (ramos, { carpetas, categorias }) => [
      { muestra: "tipo:ramo", como: "tarjetas", titulo: "Tus ramos", filtro: [{ campo: "semestre", op: "ultimo" }], alto: 3 },
      { muestra: "todo", como: "tabla", titulo: "Lo que viene", periodo: "desde_hoy", filtro: [SIN_REPETIR, SIN_NOTA, ...PENDIENTE],
        tabla: { orden: { col: "fecha", al: 1 } } },
      { muestra: "tipo:evento", como: "calendario", titulo: "Próximas evaluaciones", periodo: "desde_hoy", filtro: [SIN_REPETIR, SIN_NOTA] },
      ...lasUltimas(ramos, "semestre").map((r) => ({ muestra: "carpeta:" + r.id, categoria: "tarea", como: "lista",
        titulo: ("Tareas de " + r.titulo).slice(0, TOPES.texto), filtro: PENDIENTE })),
      ...(deSiempre({ carpetas, categorias: categorias.filter((c) => c !== "tarea" && c !== "evento") }) ?? []),
    ],
  },
};

// ---------- Subpáginas (paso 259) ----------
// Una carpeta que cuelga de una página se abre como página hija. El camino va de la página más cercana hacia arriba
// hasta la carpeta (las dos incluidas); si no cuelga de ninguna, null (se abre en Archivos).
export function caminoDePagina(id, { padreDe, esPagina }) {
  const camino = [];
  for (let x = id; x && camino.length < 100 && !camino.includes(x); x = padreDe(x)) {
    camino.unshift(x);
    if (esPagina(x)) return camino;
  }
  return null;
}
