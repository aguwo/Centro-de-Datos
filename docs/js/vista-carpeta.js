// Paso 248 (Fase 1, B1c): lo que una vista de carpeta guarda y la vista de fábrica. Sin DOM: se prueba en
// tests/vista-carpeta.test.mjs.
//
// Una sección guardada en disposiciones es { muestra, como } (paso 116) y, desde aquí, además lo que se elige
// tocando: periodo, filtro (condiciones de receta.js), calculo ({ que, campo }) y tabla ({ orden: { col, al },
// agrupar: col, calculos: { col: que } }). Lo que no está es «como siempre».
import { deVistaVieja, validarReceta, CALCULOS } from "./receta.js";

const esObjeto = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const esColumna = (x) => typeof x === "string" && x.length > 0 && x.length <= 60;

// La receta de una sección, o null si no se entiende (como deVistaVieja).
export function recetaDe(s) {
  const r = deVistaVieja(s);
  if (!r) return null;
  if (s.periodo !== undefined) r.datos.periodo = s.periodo;
  if (s.filtro !== undefined) r.datos.filtro = s.filtro;
  if (s.calculo !== undefined) r.calcular = s.calculo;
  return r;
}

function tablaLimpia(t) {
  if (!esObjeto(t)) return undefined;
  const limpia = {};
  if (esColumna(t.orden?.col) && (t.orden.al === 1 || t.orden.al === -1)) limpia.orden = { col: t.orden.col, al: t.orden.al };
  if (esColumna(t.agrupar)) limpia.agrupar = t.agrupar;
  // "" es «Nada»: también se guarda, si no el total de siempre volvería solo.
  const calculos = Object.entries(esObjeto(t.calculos) ? t.calculos : {}).filter(([col, que]) => esColumna(col) && (que === "" || CALCULOS.includes(que)));
  if (calculos.length) limpia.calculos = Object.fromEntries(calculos);
  return Object.keys(limpia).length ? limpia : undefined;
}

// Lo guardado se revisa: solo secciones con qué mostrar y una manera de verse que existe. De lo elegido, lo que no
// se entiende se salta solo eso (la sección se sigue viendo).
export function limpiarSecciones(x) {
  if (!Array.isArray(x)) return [];
  return x.flatMap((s) => {
    const base = { muestra: s?.muestra, como: s?.como };
    if (!deVistaVieja(base)) {
      // Una muestra que ya no se entiende igual se conserva, para que el editor la muestre como «(ya no está)».
      return typeof base.muestra === "string" && deVistaVieja({ muestra: "todo", como: base.como }) ? [base] : [];
    }
    for (const k of ["periodo", "filtro", "calculo"])
      if (s[k] !== undefined && validarReceta(recetaDe({ ...base, [k]: s[k] })).ok) base[k] = s[k];
    if (s.fabrica === true) base.fabrica = true;
    const tabla = tablaLimpia(s.tabla);
    if (tabla) base.tabla = tabla;
    return [base];
  });
}

// Una vista que nació de la de fábrica (marca «fabrica») sigue sumando lo que aparece después: si no, una categoría o
// una subcarpeta nueva no se vería en ninguna parte. Al guardarla desde el editor se quita la marca: ahí mandas tú.
export function sumarNuevas(guardadas, fabrica) {
  if (!fabrica || !guardadas.some((s) => s.fabrica)) return guardadas;
  const nuevas = fabrica.filter((f) => !guardadas.some((s) => s.muestra === f.muestra));
  return [...guardadas, ...nuevas.map((s) => ({ ...s, fabrica: true }))];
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
  return `${nombre} ${c.op.replace("_", " ")}${c.valor === undefined ? "" : ` ${c.valor}`}`;
}

export const NOMBRE_DE_PERIODO = { todo: "Todo", hoy: "Hoy", semana: "Esta semana", mes: "Este mes", año: "Este año" };

// ---------- Las páginas (paso 249) ----------
// Una carpeta es página si hay una fila pagina:<id> en disposiciones. Es una fila por página (no una lista): marcar
// una en el celular no pisa las que marcaste en el computador. Su vista va aparte (carpeta:<id>), así no se pierde.
export const llaveDePagina = (id) => "pagina:" + id;
export const idsDePaginas = (disposiciones) => [...disposiciones.keys()].filter((k) => k.startsWith("pagina:")).map((k) => k.slice("pagina:".length));

// ---------- La vista de fábrica ----------
// Cada categoría trae cómo se ve; la que no está aquí (también las tuyas), en lista.
const DE_FABRICA = { tarea: "tablero", evento: "calendario", nota: "tarjetas", planta: "tarjetas", receta: "tarjetas", cuenta: "tarjetas",
  ejercicio: "tabla", alimento: "tabla", suscripcion: "tabla", recurso: "tabla", objetivo: "tabla" };
// carpetas: si hay carpetas adentro. categorias: las claves de lo que no es carpeta, en su orden.
// Sin nada que mostrar, null.
export function vistaDeFabrica({ carpetas, categorias }) {
  const secciones = [...(carpetas ? [{ muestra: "carpetas", como: "tarjetas" }] : []),
    ...categorias.map((c) => ({ muestra: "tipo:" + c, como: Object.hasOwn(DE_FABRICA, c) ? DE_FABRICA[c] : "lista" }))];
  return secciones.length ? secciones : null;
}
