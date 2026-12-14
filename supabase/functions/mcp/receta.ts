// Paso 242 (Fase 1, A1): la receta de un bloque, copia para el MCP de docs/js/receta.js (el MCP no puede importar
// docs/js). Es el mismo código con tipos: si cambias una copia, cambia la otra; tests/receta.test.ts pasa los mismos
// casos por las dos y exige que respondan igual. En el paso 242 el MCP todavía no la usa (eso es C1).
//
// Forma de una receta (solo «datos» y «como» son obligatorias):
//   id        texto corto para encontrar el bloque dentro de su página
//   titulo    texto
//   datos     { de: "cosas" | "registros", clase, categoria, carpeta, profundidad, solo, filtro, periodo }
//   como      lista | tabla | tablero | calendario | tarjetas | fila | grafico | numero | anillo
//   calcular  { que: total | promedio | cuantos | porcentaje | dias_que_faltan | formula, campo, formula }
//   version   1, 2, 3… · origen: propia | paquete:<nombre> | biblioteca:<id>
//   autor     tu | martita | claude | chatgpt | paquete · necesita: conectores (["correo"])
//   entradas  preguntas al instalar: [{ clave, tipo: categoria | numero | dia | conector, pregunta, defecto }]

import { validarFormula } from "./formulas.ts";

// deno-lint-ignore no-explicit-any
type Obj = Record<string, any>;
export type Receta = Obj;
export type Resultado = { ok: boolean; errores: string[] };

// ---------- Topes (iguales en la web y en el MCP; ver «Plan: Fase 1 por etapas») ----------
export const TOPES = { bloque: 8 * 1024, pagina: 64 * 1024, bloques: 30, condiciones: 20, texto: 120, formula: 500, entradas: 20 };

// ---------- La lista cerrada ----------
// «fila» (la fila que se desliza) no estaba en el plan, pero ya existe en las vistas por carpeta (secciones.js):
// está para que deVistaVieja no pierda ninguna.
// Paso 259: «cabecera» (una cosa en grande con sus datos) y «notas» (su texto, plegable).
export const COMOS = ["lista", "tabla", "tablero", "calendario", "tarjetas", "fila", "grafico", "numero", "anillo", "cabecera", "notas", "marcas"];
export const CALCULOS = ["total", "promedio", "cuantos", "porcentaje", "dias_que_faltan", "formula"];
export const AUTORES = ["tu", "martita", "claude", "chatgpt", "paquete"];
export const CONECTORES = ["correo"];
export const TIPOS_DE_ENTRADA = ["categoria", "numero", "dia", "conector"];
export const CLASES = ["gasto", "ingreso", "transferencia", "habito", "medida", "comida", "riego", "asistencia"];
export const OPERADORES = ["es", "no_es", "mayor", "menor", "desde", "hasta", "contiene", "vacio", "con_valor", "ultimo"];
export const PERIODOS = ["hoy", "semana", "mes", "año", "desde_hoy", "todo"];

const CLAVES = ["id", "titulo", "datos", "como", "calcular", "version", "origen", "autor", "necesita", "entradas"];
const CLAVES_DATOS = ["de", "clase", "categoria", "carpeta", "profundidad", "solo", "filtro", "periodo"];
const CLAVES_CALCULAR = ["que", "campo", "formula"];
const CLAVES_CONDICION = ["campo", "op", "valor"];
const CLAVES_ENTRADA = ["clave", "tipo", "pregunta", "defecto"];
const CLAVES_RANGO = ["desde", "hasta"];
// Para estos cálculos hay que decir sobre qué campo (total de «monto», días que faltan para «fecha»).
const CON_CAMPO = ["total", "promedio", "porcentaje", "dias_que_faltan"];
const UN: Record<string, string> = { categoria: "una categoría", numero: "un número", dia: "un día AAAA-MM-DD", conector: `un conector (${CONECTORES.join(", ")})` };

// ---------- Ayudas ----------
const esObjeto = (x: unknown): x is Obj => x !== null && typeof x === "object" && !Array.isArray(x);
// Un día que existe: el 2026-02-31 calza con la forma, pero Date lo corre al 3 de marzo.
function esDia(x: unknown): x is string {
  if (typeof x !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return false;
  const [a, m, d] = x.split("-").map(Number), f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}
const ID = /^[A-Za-z0-9_-]{1,60}$/;
const CLAVE = /^[a-z0-9_]{1,40}$/;
const kb = (n: number) => `${Math.ceil(n / 1024)} KB`;
const opciones = (xs: readonly string[]) => xs.join(", ");
// Bytes del JSON, que es lo que se guarda. Si no se puede pasar a JSON (un ciclo), no se puede guardar.
function peso(x: unknown): number | null {
  try {
    return new TextEncoder().encode(JSON.stringify(x)).length;
  } catch {
    return null;
  }
}

// Revisores chicos: cada uno suma sus mensajes a «errores».
function soloClaves(obj: Obj, permitidas: readonly string[], donde: string, errores: string[]) {
  for (const k of Object.keys(obj)) if (!permitidas.includes(k)) errores.push(`«${k}» no va en ${donde}.`);
}
function texto(x: unknown, nombre: string, errores: string[], { tope = TOPES.texto, vacio = false } = {}) {
  if (typeof x !== "string") return errores.push(`${nombre} tiene que ser texto.`);
  if (!vacio && !x.trim()) return errores.push(`${nombre} está vacío.`);
  if (x.length > tope) errores.push(`${nombre} tiene ${x.length} letras; el máximo es ${tope}.`);
}
function deLista(x: unknown, lista: readonly string[], nombre: string, errores: string[]) {
  if (!lista.includes(x as string)) errores.push(`${nombre} no puede ser «${String(x)}». Puede ser: ${opciones(lista)}.`);
}

function revisarDatos(d: unknown, errores: string[]) {
  if (!esObjeto(d)) return errores.push("«datos» tiene que decir de dónde salen las cosas.");
  soloClaves(d, CLAVES_DATOS, "«datos»", errores);
  const de = d.de === undefined ? "cosas" : d.de; // null no es «cosas»: se rechaza
  deLista(de, ["cosas", "registros"], "«datos.de»", errores);
  if (de === "registros") {
    if (d.clase === undefined) errores.push(`Para registros falta «datos.clase». Puede ser: ${opciones(CLASES)}.`);
    else deLista(d.clase, CLASES, "«datos.clase»", errores);
  } else if (d.clase !== undefined) errores.push("«datos.clase» solo va con registros.");
  if (d.categoria !== undefined) texto(d.categoria, "«datos.categoria»", errores);
  // carpeta: el id de una carpeta, o «aqui» (la carpeta donde se abre el bloque). Sin carpeta: todo el centro.
  if (d.carpeta !== undefined) texto(d.carpeta, "«datos.carpeta»", errores);
  if (d.profundidad !== undefined) deLista(d.profundidad, ["directo", "todo"], "«datos.profundidad»", errores);
  if (d.solo !== undefined) deLista(d.solo, ["carpetas", "archivos", "esta"], "«datos.solo»", errores);
  if (d.filtro !== undefined) revisarFiltro(d.filtro, errores);
  if (d.periodo !== undefined) revisarPeriodo(d.periodo, errores);
}

function revisarFiltro(f: unknown, errores: string[]) {
  if (!Array.isArray(f)) return errores.push("«datos.filtro» tiene que ser una lista de condiciones.");
  if (f.length > TOPES.condiciones) return errores.push(`El filtro tiene ${f.length} condiciones; el máximo es ${TOPES.condiciones}.`);
  Array.from(f).forEach((c: Obj, i: number) => {
    const n = `La condición ${i + 1}`;
    if (!esObjeto(c)) return errores.push(`${n} tiene que tener campo, op y valor.`);
    soloClaves(c, CLAVES_CONDICION, n.toLowerCase(), errores);
    texto(c.campo, `El campo de ${n.toLowerCase()}`, errores);
    deLista(c.op, OPERADORES, `El op de ${n.toLowerCase()}`, errores);
    const sinValor = c.op === "vacio" || c.op === "con_valor" || c.op === "ultimo";
    if (sinValor && c.valor !== undefined) errores.push(`${n} («${c.op}») no lleva valor.`);
    if (!sinValor && OPERADORES.includes(c.op)) {
      if (c.valor === undefined) errores.push(`${n} no tiene valor.`);
      else if ((c.op === "desde" || c.op === "hasta") && !esDia(c.valor)) errores.push(`${n} («${c.op}») necesita un día AAAA-MM-DD.`);
      else if ((c.op === "mayor" || c.op === "menor") && !(typeof c.valor === "number" && Number.isFinite(c.valor))) errores.push(`${n} («${c.op}») necesita un número.`);
      else if (typeof c.valor === "string") texto(c.valor, `El valor de ${n.toLowerCase()}`, errores, { vacio: true });
      else if (!(typeof c.valor === "number" && Number.isFinite(c.valor)) && typeof c.valor !== "boolean" && c.valor !== null)
        errores.push(`El valor de ${n.toLowerCase()} tiene que ser texto, número, sí/no o nada.`);
    }
  });
}

function revisarPeriodo(p: unknown, errores: string[]) {
  if (typeof p === "string") return deLista(p, PERIODOS, "«datos.periodo»", errores);
  if (!esObjeto(p)) return errores.push(`«datos.periodo» tiene que ser ${opciones(PERIODOS)} o { desde, hasta }.`);
  soloClaves(p, CLAVES_RANGO, "«datos.periodo»", errores);
  if (p.desde === undefined && p.hasta === undefined) errores.push("«datos.periodo» necesita desde, hasta o los dos.");
  for (const k of CLAVES_RANGO) if (p[k] !== undefined && !esDia(p[k])) errores.push(`«datos.periodo.${k}» tiene que ser un día AAAA-MM-DD.`);
  if (esDia(p.desde) && esDia(p.hasta) && p.desde > p.hasta) errores.push("En «datos.periodo», desde va antes que hasta.");
}

function revisarCalcular(c: unknown, errores: string[]) {
  if (!esObjeto(c)) return errores.push("«calcular» tiene que decir qué se calcula.");
  soloClaves(c, CLAVES_CALCULAR, "«calcular»", errores);
  deLista(c.que, CALCULOS, "«calcular.que»", errores);
  if (c.campo !== undefined) texto(c.campo, "«calcular.campo»", errores);
  else if (CON_CAMPO.includes(c.que)) errores.push(`Para «${c.que}» falta «calcular.campo».`);
  // La fórmula se guarda como texto y la lee formulas.ts (paso 243): el largo, los niveles, las funciones y los signos.
  if (c.que === "formula") {
    if (c.formula === undefined) errores.push("Falta la fórmula en «calcular.formula».");
    else errores.push(...validarFormula(c.formula).errores);
  } else if (c.formula !== undefined) errores.push("«calcular.formula» solo va con que: «formula».");
}

function revisarEntradas(es: unknown, errores: string[]) {
  if (!Array.isArray(es)) return errores.push("«entradas» tiene que ser una lista de preguntas.");
  if (es.length > TOPES.entradas) return errores.push(`Hay ${es.length} entradas; el máximo es ${TOPES.entradas}.`);
  const vistas = new Set<string>();
  Array.from(es).forEach((e: Obj, i: number) => {
    const n = `la entrada ${i + 1}`;
    if (!esObjeto(e)) return errores.push(`${n[0].toUpperCase() + n.slice(1)} tiene que tener clave y tipo.`);
    soloClaves(e, CLAVES_ENTRADA, n, errores);
    if (typeof e.clave !== "string" || !CLAVE.test(e.clave)) errores.push(`La clave de ${n} va en minúsculas, sin tildes ni espacios (máximo 40).`);
    else if (vistas.has(e.clave)) errores.push(`La clave «${e.clave}» está repetida en las entradas.`);
    else vistas.add(e.clave);
    deLista(e.tipo, TIPOS_DE_ENTRADA, `El tipo de ${n}`, errores);
    if (e.pregunta !== undefined) texto(e.pregunta, `La pregunta de ${n}`, errores);
    if (e.defecto === undefined || e.defecto === null) return;
    const bien: Record<string, unknown> = { categoria: typeof e.defecto === "string" && e.defecto.trim() && e.defecto.length <= TOPES.texto,
      numero: typeof e.defecto === "number" && Number.isFinite(e.defecto), dia: esDia(e.defecto), conector: CONECTORES.includes(e.defecto) };
    if (Object.hasOwn(bien, e.tipo) && !bien[e.tipo]) errores.push(`El valor por defecto de ${n} no es ${UN[e.tipo]}.`);
  });
}

// ---------- Revisar ----------
// { ok, errores: ["mensaje simple"] }. Nunca recorta ni arregla en silencio: si algo sobra, se dice.
export function validarReceta(r: unknown): Resultado {
  const errores: string[] = [];
  if (!esObjeto(r)) return { ok: false, errores: ["La receta tiene que ser un objeto con datos y como."] };
  const p = peso(r);
  if (p === null) return { ok: false, errores: ["La receta no se puede guardar (no se puede pasar a JSON)."] };
  // Si pasa el tope no se revisa lo demás: una receta gigante no se recorre.
  if (p > TOPES.bloque) return { ok: false, errores: [`La receta pesa ${kb(p)}; el máximo es ${kb(TOPES.bloque)}.`] };
  soloClaves(r, CLAVES, "una receta", errores);
  if (r.id !== undefined && (typeof r.id !== "string" || !ID.test(r.id))) errores.push("«id» va con letras sin tildes, números, - o _ (máximo 60).");
  if (r.titulo !== undefined) texto(r.titulo, "El título", errores);
  if (r.datos === undefined) errores.push("Falta «datos»: de dónde salen las cosas.");
  else revisarDatos(r.datos, errores);
  if (r.como === undefined) errores.push(`Falta «como». Puede ser: ${opciones(COMOS)}.`);
  else deLista(r.como, COMOS, "«como»", errores);
  if (r.calcular !== undefined) revisarCalcular(r.calcular, errores);
  if (r.version !== undefined && !(Number.isInteger(r.version) && r.version >= 1)) errores.push("«version» tiene que ser un número entero desde 1.");
  if (r.origen !== undefined && !(r.origen === "propia" || (typeof r.origen === "string" && r.origen.length <= TOPES.texto && /^(paquete|biblioteca):[A-Za-z0-9_-]+$/.test(r.origen))))
    errores.push("«origen» puede ser: propia, paquete:<nombre> o biblioteca:<id>.");
  if (r.autor !== undefined) deLista(r.autor, AUTORES, "«autor»", errores);
  if (r.necesita !== undefined) {
    if (!Array.isArray(r.necesita)) errores.push("«necesita» tiene que ser una lista de conectores.");
    else {
      for (const c of r.necesita) deLista(c, CONECTORES, "Un conector de «necesita»", errores);
      if (new Set(r.necesita).size !== r.necesita.length) errores.push("«necesita» tiene un conector repetido.");
    }
  }
  if (r.entradas !== undefined) revisarEntradas(r.entradas, errores);
  return { ok: !errores.length, errores };
}

// Una página es la lista de sus bloques (la columna bloques de la tabla paginas, en B3).
export function validarPagina(bloques: unknown): Resultado {
  if (!Array.isArray(bloques)) return { ok: false, errores: ["Una página es una lista de bloques."] };
  const p = peso(bloques);
  if (p === null) return { ok: false, errores: ["La página no se puede guardar (no se puede pasar a JSON)."] };
  if (bloques.length > TOPES.bloques) return { ok: false, errores: [`La página tiene ${bloques.length} bloques; el máximo es ${TOPES.bloques}.`] };
  if (p > TOPES.pagina) return { ok: false, errores: [`La página pesa ${kb(p)}; el máximo es ${kb(TOPES.pagina)}.`] };
  const errores: string[] = [], ids = new Set<string>();
  Array.from(bloques).forEach((b: Obj, i: number) => {
    for (const e of validarReceta(b).errores) errores.push(`Bloque ${i + 1}: ${e}`);
    if (typeof b?.id === "string") {
      if (ids.has(b.id)) errores.push(`Bloque ${i + 1}: el id «${b.id}» ya lo usa otro bloque.`);
      ids.add(b.id);
    }
  });
  return { ok: !errores.length, errores };
}

// ---------- Las vistas por carpeta de antes (paso 116, secciones.js) ----------
// Cada sección guardada en disposiciones (llaves carpeta:<id> y tipo:<clave>) es { muestra, como }. Lo que
// muestra es relativo a la carpeta que se abre, así que casi todo queda con carpeta «aqui» (vale igual para las
// dos llaves). Es lo mismo que hace MUESTRA en archivos.js:
//   carpetas       sus carpetas                 → aqui, directo, solo carpetas
//   archivos       lo suelto                    → aqui, directo, solo archivos
//   todo           todo lo de adentro           → aqui, todo, solo archivos
//   tipo:<clave>   esa categoría, a fondo       → aqui, todo, categoría
//   carpeta:<id>   lo de otra carpeta           → esa carpeta, directo
//   esta           la carpeta abierta misma     → aqui, solo esta (paso 259)
// Devuelve una receta válida, o null si la sección no se entiende (la misma que limpia() en secciones.js salta).
const DE_MUESTRA: Record<string, (arg: string) => Obj | "" | false | undefined> = {
  carpetas: () => ({ carpeta: "aqui", profundidad: "directo", solo: "carpetas" }),
  archivos: () => ({ carpeta: "aqui", profundidad: "directo", solo: "archivos" }),
  todo: () => ({ carpeta: "aqui", profundidad: "todo", solo: "archivos" }),
  tipo: (clave) => clave && { carpeta: "aqui", profundidad: "todo", categoria: clave },
  esta: () => ({ carpeta: "aqui", solo: "esta" }), // paso 259: la carpeta abierta misma (su cabecera, sus notas)
  carpeta: (id) => id && id !== "aqui" && { carpeta: id, profundidad: "directo" }, // «aqui» es la carpeta abierta: ninguna se llama así
};
const COMOS_VIEJOS = ["tarjetas", "fila", "lista", "tabla", "tablero", "calendario"]; // «tabla»: paso 246
export function deVistaVieja(seccion: unknown): Receta | null {
  if (!esObjeto(seccion) || typeof seccion.muestra !== "string" || !COMOS_VIEJOS.includes(seccion.como)) return null;
  const i = seccion.muestra.indexOf(":"), k = i < 0 ? seccion.muestra : seccion.muestra.slice(0, i), arg = i < 0 ? "" : seccion.muestra.slice(i + 1);
  if (!Object.hasOwn(DE_MUESTRA, k)) return null;
  const datos = DE_MUESTRA[k](arg);
  if (!datos) return null;
  const r: Receta = { datos: { de: "cosas", ...datos }, como: seccion.como, version: 1, origen: "propia", autor: "tu" };
  return validarReceta(r).ok ? r : null;
}
// Todas las secciones de una vista guardada, en orden; las que no se entienden se saltan (como hoy).
export const deVistasViejas = (secciones: unknown): Receta[] => (Array.isArray(secciones) ? secciones.map(deVistaVieja).filter((r): r is Receta => r !== null) : []);
