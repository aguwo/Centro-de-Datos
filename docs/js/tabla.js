// Paso 246 (Fase 1, B1b): las cuentas de la vista tabla: qué columnas lleva, cómo se ordena, cómo se agrupa y qué
// dice el total de cada columna (con los cálculos de formulas.js). Sin DOM: el dibujo está en vista-tabla.js.
//
// Una columna es { clave, nombre, tipo, opciones? }. «_titulo», «_categoria» y «_formula» no son propiedades.
import { seUsa } from "./opcionales.js";
import { analizar, calcular, cosaDe, diaDe, evaluar, CALCULOS_HECHOS } from "./formulas.js";
import { PROPIAS, GRUPO, esPropia, valorPropio } from "./propias.js";

const ESTADOS = ["Inbox", "Por hacer", "En curso", "Esperando", "Hecho"];
const EN_COLUMNA = ["estado", "fecha"]; // viven en el nodo; el resto, en props (como panel.js)
// Paso 261: las propiedades de resumen (resumen.js) se calculan con datos que este archivo no ve (la base, el día de hoy):
// resumen-vista.js le dice cómo con usarResumenes({ defs(categoría), resultado(cosa, clave) }). Sin eso no hay ninguna.
// Una columna «_res:<clave>» se ordena, agrupa y mide como cualquier otra, con el número del resumen.
let resumenes = { defs: () => [], resultado: () => null };
export const usarResumenes = (r) => { resumenes = r; };
const DE_RESUMEN = "_res:";
export const esDeResumen = (clave) => typeof clave === "string" && clave.startsWith(DE_RESUMEN);
// Paso 283: las propiedades propias de cada cosa («_pp:…», propias.js) necesitan los nombres y las conexiones cargadas:
// base.js se los pasa con usarPropias(() => contexto). Son de solo lectura y no se calculan en el total.
let contextoPropias = () => ({});
// Si un grupo de opcionales se usa lo dicen todas las cosas de ese tipo, no solo las filas de esta tabla: base.js lo conecta.
let enUso = (clave, cosas) => [cosas];
export const usarEnUso = (f) => { enUso = f; };
export const usarPropias = (f) => { contextoPropias = f; };
export const valorEn = (n, clave) => (clave === "_titulo" ? n.titulo : clave === "_categoria" ? n.tipos?.nombre
  : esPropia(clave) ? valorPropio(n, clave, contextoPropias())
  : esDeResumen(clave) ? resumenes.resultado(n, clave.slice(DE_RESUMEN.length))?.valor ?? null
  : EN_COLUMNA.includes(clave) ? n[clave] : n.props?.[clave]);
// Lo que dice el resumen de esa cosa en esa columna ({ valor, texto, sub, tono, cual }), o null.
export const resultadoDe = (n, col) => (col.resumen ? resumenes.resultado(n, col.resumen.clave) : null);

// La propiedad de ESA cosa para esa columna (su categoría manda), o nada: ahí la celda no se puede cambiar.
export const propDe = (n, clave, tipoDe) => tipoDe(n.tipos?.clave)?.propiedades?.find((p) => p.clave === clave && !p.oculta);

const plano = (t) => String(t).normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

// Con una sola categoría, todas sus propiedades. Con varias, solo lo que comparten casi todas (categoría, estado y
// fecha): si no, saldría una tabla de decenas de columnas casi vacías.
export function columnasDe(cosas, tipoDe, calculo) {
  // Las opcionales que no usas están para elegirlas, pero no se ven solas.
  const claves = [...new Set(cosas.map((n) => n.tipos?.clave))];
  const deTipo = (c) => (tipoDe(c)?.propiedades ?? []).filter((p) => !p.oculta);
  const cols = [{ clave: "_titulo", nombre: "Nombre", tipo: "titulo" }];
  if (claves.length === 1) {
    const props = deTipo(claves[0]);
    cols.push(...props.map((p) => ({ clave: p.clave, nombre: p.nombre, tipo: p.tipo, opciones: p.opciones, ...(!seUsa(p, props, ...enUso(claves[0], cosas)) && { porDefecto: false }) })));
    // Paso 261: lo que esa categoría resume (nota, asistencia…): números, salvo la más próxima, que dice cuál es.
    cols.push(...resumenes.defs(claves[0]).map((d) => ({ clave: DE_RESUMEN + d.clave, nombre: d.nombre, tipo: "numero", resumen: d })));
  }
  else {
    cols.push({ clave: "_categoria", nombre: "Categoría", tipo: "texto" });
    for (const [clave, nombre, tipo] of [["estado", "Estado", "estado"], ["fecha", "Fecha", "fecha"]]) {
      const p = claves.flatMap(deTipo).find((x) => x.clave === clave);
      if (p) cols.push({ clave, nombre: p.nombre, tipo: p.tipo });
      else if (cosas.some((n) => n[clave])) cols.push({ clave, nombre, tipo });
    }
  }
  if (calculo?.que === "formula") cols.push({ clave: "_formula", nombre: "Fórmula", tipo: "formula", formula: calculo.formula });
  return cols;
}

// Paso 265: todo lo que una vista puede mostrar. Con varias categorías, además de lo común, las propiedades y resúmenes
// de cada una (grupo: el nombre de su categoría, para listarlas así en «Ajustar»); no se ven salvo que se pidan.
// Una clave repetida entre categorías sale una vez: la celda lee la de cada cosa.
// seVeSola(col): si se ve sin haberla elegido (en una tabla, las de siempre; en tarjetas, solo los resúmenes).
export function columnasDeVista(cosas, tipoDe, { calculo, seVeSola } = {}) {
  const claves = [...new Set(cosas.map((n) => n.tipos?.clave))];
  const base = columnasDe(cosas, tipoDe, calculo).map((c) => ({ ...c, porDefecto: c.porDefecto !== false && (seVeSola ? seVeSola(c) : true) }));
  // Paso 283: las propias de cada cosa, en su grupo, ocultas hasta que se elijan.
  const propias = PROPIAS.map(({ clave, nombre, tipo }) => ({ clave, nombre, tipo, grupo: GRUPO, porDefecto: false }));
  if (claves.length < 2) return [...base, ...propias];
  const vistas = new Set(base.map((c) => c.clave));
  const extras = claves.flatMap((k) => {
    const grupo = tipoDe(k)?.nombre ?? k;
    return columnasDe(cosas.filter((n) => n.tipos?.clave === k), tipoDe).filter((c) => !vistas.has(c.clave) && vistas.add(c.clave))
      // Un resumen que en esta forma se ve solo (en tarjetas) también, aunque venga de una categoría entre varias.
      .map((c) => ({ ...c, grupo, porDefecto: !!(seVeSola && esDeResumen(c.clave) && seVeSola(c)) }));
  });
  return [...base, ...extras, ...propias];
}

const vacio = (v) => v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length);
// Con qué se compara una celda: un número (estados y opciones, en su orden) o un texto. null = vacía (va al final).
// Una columna de relación (resumenes.js) trae su propio valor.
const enColumna = (n, col) => (col.valor ? col.valor(n) : valorEn(n, col.clave));
function peso(n, col) {
  const v = enColumna(n, col);
  if (col.tipo === "booleano") return v ? 1 : 0; // sin marcar es «No»: la casilla se ve así
  if (vacio(v)) return null;
  if (col.tipo === "estado" || col.tipo === "seleccion") {
    const lista = col.tipo === "estado" ? ESTADOS : col.opciones ?? [], i = lista.indexOf(v);
    return i < 0 ? lista.length : i;
  }
  if (col.tipo === "numero" && Number.isFinite(Number(v))) return Number(v);
  if (col.tipo === "fecha" || col.tipo === "fecha_hora") return (diaDe(v) ?? "") + String(v);
  return String(v);
}
function comparar(a, b, col) {
  const x = peso(a, col), y = peso(b, col);
  if (x === null || y === null) return (x === null) - (y === null);
  const r = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "es", { numeric: true });
  return r || String(enColumna(a, col)).localeCompare(String(enColumna(b, col)), "es", { numeric: true });
}
// al: 1 de menor a mayor, -1 al revés. Las vacías quedan al final en los dos sentidos; los empates, como venían.
export function ordenarPor(cosas, col, al = 1) {
  return [...cosas].sort((a, b) => (peso(a, col) === null || peso(b, col) === null ? comparar(a, b, col) : al * comparar(a, b, col)));
}

// El nombre del grupo de una cosa.
function grupoDe(n, col) {
  const v = enColumna(n, col);
  if (col.tipo === "booleano") return `${col.nombre}: ${v ? "Sí" : "No"}`;
  if (vacio(v)) return `Sin ${col.nombre.toLowerCase()}`;
  if (col.tipo === "fecha" || col.tipo === "fecha_hora") return diaDe(v)?.split("-").reverse().join("-") ?? String(v);
  return String(v);
}
// [[nombre, cosas]], en el orden de la columna (los sin valor al final); dentro de cada grupo, como venían.
export function agrupar(cosas, col) {
  return [...Map.groupBy(ordenarPor(cosas, col), (n) => grupoDe(n, col))]
    .map(([nombre, xs]) => [nombre, cosas.filter((n) => xs.includes(n))]);
}

// ---------- Lo que se escribe al cambiar una fecha ----------
// ¿Tiene hora? Un día solo, o la medianoche UTC en que se guarda, es «sin hora» (como sinHora de base.js).
export const conHora = (f) => typeof f === "string" && f.includes("T") && !(new Date(f).getUTCHours() === 0 && new Date(f).getUTCMinutes() === 0);
// Algo con hora de inicio y de término se corre entero: el término nuevo, o nada si no se toca. Los días sueltos
// (Inicio y Fin de un proyecto, Fecha y Hasta de una tarea) son independientes, como en la ficha.
export function terminoNuevo(antes, nuevo, fin) {
  if (![antes, nuevo, fin].every(conHora)) return undefined;
  return new Date(Date.parse(fin) + Date.parse(nuevo) - Date.parse(antes)).toISOString();
}
// El campo de día y hora muestra 00:00 en lo de todo el día: si no tenía hora y sigue así, se guarda solo el día.
export const soloElDia = (antes, escrito) => (!conHora(antes) && escrito.endsWith("T00:00") ? escrito.slice(0, 10) : null);

// ---------- Los totales ----------
// Qué se puede calcular en una columna, según su tipo, y qué sale sin elegir nada.
export function calculosDe(col) {
  if (col.clave.startsWith("_")) return [];
  if (col.tipo === "numero") return ["total", "promedio", "cuantos"];
  if (col.tipo === "booleano") return ["porcentaje", "cuantos"];
  if (col.tipo === "fecha" || col.tipo === "fecha_hora") return ["dias_que_faltan", "cuantos"];
  return ["cuantos"];
}
export function calculoDeSiempre(col, calculo) {
  const suyo = calculo?.campo && [col.clave, col.nombre].some((x) => plano(x) === plano(calculo.campo));
  if (suyo && calculosDe(col).includes(calculo.que)) return calculo.que;
  return col.tipo === "numero" ? "total" : col.tipo === "booleano" ? "porcentaje" : "";
}
export const NOMBRE_DE_CALCULO = Object.fromEntries(Object.entries(CALCULOS_HECHOS).map(([k, c]) => [k, c.nombre]));

export const numeroLegible = (x) => x.toLocaleString("es-CL", { maximumFractionDigits: 2 });
// El texto del total de una columna («Total 1.200»), o "" si no se calcula.
export function totalDe(que, col, cosas, tipoDe, hoy) {
  if (!calculosDe(col).includes(que)) return "";
  const leidas = cosas.map((n) => cosaDe(n, tipoDe(n.tipos?.clave)?.propiedades));
  const { junto } = calcular({ que, campo: col.clave }, leidas, { hoy });
  const valor = junto === null ? "—" : que === "porcentaje" ? `${Math.round(junto)} %`
    : que === "dias_que_faltan" ? (junto === 0 ? "hoy" : junto === 1 ? "1 día" : `${numeroLegible(junto)} días`) : numeroLegible(junto);
  return `${que === "dias_que_faltan" ? "Faltan" : NOMBRE_DE_CALCULO[que]} ${valor}`;
}

// La columna «Fórmula»: lo que dice cada celda. Un error es de esa celda y se ve en ella.
export function celdasDeFormula(formula, cosas, tipoDe, hoy) {
  const a = analizar(formula);
  return new Map(cosas.map((n) => {
    const r = evaluar(a, cosaDe(n, tipoDe(n.tipos?.clave)?.propiedades), { hoy });
    const texto = !r.ok ? r.error : r.valor === null ? "" : typeof r.valor === "boolean" ? (r.valor ? "Sí" : "No")
      : typeof r.valor === "number" ? numeroLegible(r.valor) : String(r.valor);
    return [n.id, { texto, error: !r.ok }];
  }));
}
