// Paso 243 (Fase 1, A2): las fórmulas de un bloque, copia para el MCP de docs/js/formulas.js (el MCP no puede
// importar docs/js). Es el mismo código con tipos: si cambias una copia, cambia la otra; tests/formulas.test.ts pasa
// los mismos casos por las dos y exige que respondan igual. Nunca eval ni Function. En el paso 243 el MCP la usa solo
// a través de receta.ts, que todavía no se llama desde ninguna herramienta (eso es C1).
//
// Qué se puede escribir:
//   números       12   3.5   (el punto es el decimal: la coma separa lo que va dentro de una función)
//   textos        "hola"  (también “hola”); \" pone comillas dentro
//   sí y no       verdadero   falso
//   cuentas       +  -  *  /   (o −  ×  ÷)   y paréntesis
//   comparar      =  ≠  <  >  <=  >=   (también ==, !=, <>, ≤, ≥)
//   funciones     prop("Kilos")   si(condición, entonces, si no)   y(a, b, …)   o(a, b, …)   hoy()
//                 dias_entre(desde, hasta)   sumar_dias(día, n)   redondear(n, decimales)   unir(a, b, …)   largo(texto)
// Los nombres de funciones se pueden escribir con tildes o mayúsculas (días_entre, SI).
//
// Los días son texto AAAA-MM-DD ("2026-12-08"): se comparan y ordenan solos. Una fecha guardada con hora usa su
// día en Chile. Comparar con <, >, ≤ o ≥ es para números y días; = y ≠ sirven para todo (los textos sin
// importar mayúsculas ni tildes).
// Lo vacío («nada») pasa de largo: una cuenta con algo vacío da vacío, no un error, así una celda sin dato queda en
// blanco. prop() lee solo la cosa que se está calculando: no puede ver otras cosas ni la base.

export type Valor = number | string | boolean | null;
export type Cosa = Record<string, unknown>;
type Pieza = { t: string; v?: unknown; donde: number };
type Nodo =
  | { n: "numero"; v: number }
  | { n: "texto"; v: string }
  | { n: "si_no"; v: boolean }
  | { n: "op"; op: string; a: Nodo; b: Nodo }
  | { n: "menos"; a: Nodo }
  | { n: "fn"; f: string; args: Nodo[] };
export type Analisis = { ok: boolean; arbol: Nodo | null; props: string[]; errores: string[] };
export type Celda = { ok: true; valor: Valor } | { ok: false; error: string };
export type Calcular = { que?: unknown; campo?: unknown; formula?: unknown; peso?: unknown; escala?: unknown; meta?: unknown };
type Juntar = "suma" | "promedio" | "cuantos" | "porcentaje" | "proximo" | "proxima" | "ponderado" | null;

// ---------- Topes (iguales a TOPES.formula de receta.js; ver «Plan: Fase 1 por etapas») ----------
export const TOPES_FORMULA = { largo: 500, niveles: 12 };

// ---------- Las funciones ----------
// [mínimo, máximo] de cosas que van dentro; máximo null = las que quieras.
export const FUNCIONES: Record<string, [number, number | null]> = {
  prop: [1, 1], si: [2, 3], y: [2, null], o: [2, null], hoy: [0, 0], dias_entre: [2, 2],
  sumar_dias: [2, 2], redondear: [1, 2], unir: [1, null], largo: [1, 1],
};
const EJEMPLO: Record<string, string> = {
  prop: 'prop("Kilos")', si: 'si(prop("Kilos") > 50, "mucho", "poco")', y: "y(a, b)", o: "o(a, b)", hoy: "hoy()",
  dias_entre: 'dias_entre(hoy(), prop("Fecha"))', sumar_dias: 'sumar_dias(hoy(), 7)', redondear: "redondear(3.14159, 2)",
  unir: 'unir(prop("Nombre"), " ", prop("Apellido"))', largo: 'largo(prop("Nombre"))',
};

// ---------- Ayudas ----------
const plano = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const DIA = /^(\d{4})-(\d{2})-(\d{2})$/;
const CON_HORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/;
export const ZONA = "America/Santiago";
// El día de un texto AAAA-MM-DD, o null si no es un día que existe. Una fecha guardada con hora es su día en Chile;
// a medianoche UTC es «sin hora» (como las de Notion) y vale ese día. La misma regla que diaDe en mcp/dias.ts.
export function diaDe(x: unknown): string | null {
  if (typeof x !== "string") return null;
  if (CON_HORA.test(x)) {
    const f = new Date(x);
    if (Number.isNaN(f.getTime())) return null;
    return f.getUTCHours() === 0 && f.getUTCMinutes() === 0 ? diaDe(x.slice(0, 10)) : f.toLocaleDateString("sv-SE", { timeZone: ZONA });
  }
  const m = DIA.exec(x);
  if (!m) return null;
  const f = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return f.getUTCMonth() === +m[2] - 1 && f.getUTCDate() === +m[3] ? x : null;
}
const msDe = (dia: string) => Date.parse(dia + "T00:00:00Z");
// Un número escrito como texto (lo que a veces trae una propiedad): "52.2" o "52,2".
const NUMERO_TEXTO = /^\s*-?\d+([.,]\d+)?\s*$/;
// Cómo se nombra un valor en un mensaje.
function cual(v: Valor): string {
  if (v === null) return "algo vacío";
  if (typeof v === "string") return `«${v.length > 30 ? v.slice(0, 30) + "…" : v}»`;
  if (typeof v === "boolean") return v ? "verdadero" : "falso";
  return String(v);
}
class ErrorDeFormula extends Error {}
// Un nombre largo se muestra recortado en los mensajes.
const corto = (v: unknown) => { const t = String(v); return [...t].length > 30 ? [...t].slice(0, 30).join("") + "…" : t; };
const falla = (m: string): never => { throw new ErrorDeFormula(m); };

// ---------- 1. Letras → piezas ----------
const OPERADORES: Record<string, string> = { "+": "+", "-": "-", "−": "-", "*": "*", "×": "*", "/": "/", "÷": "/", "=": "=", "≠": "≠", "<": "<", ">": ">", "≤": "<=", "≥": ">=" };
const DOBLES: Record<string, string> = { "==": "=", "!=": "≠", "<>": "≠", "<=": "<=", ">=": ">=" };
const CIERRE: Record<string, string> = { '"': '"', "“": "”", "”": "”" };

function piezas(texto: string): Pieza[] {
  const ps: Pieza[] = [];
  let i = 0;
  while (i < texto.length) {
    const c = texto[i], donde = i + 1;
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(texto[i + 1] ?? ""))) {
      const m = /^\d*\.?\d+(?:[eE][+-]?\d+)?|^\d+\.?/.exec(texto.slice(i))!;
      const n = Number(m[0]);
      if (!Number.isFinite(n)) falla(`El número de la letra ${donde} es demasiado grande.`);
      ps.push({ t: "numero", v: n, donde });
      i += m[0].length;
      continue;
    }
    if (Object.hasOwn(CIERRE, c)) {
      const fin = CIERRE[c];
      let v = "", j = i + 1;
      for (;;) {
        if (j >= texto.length) falla(`Falta cerrar las comillas que abren en la letra ${donde}.`);
        const d = texto[j];
        if (d === "\\" && j + 1 < texto.length) { v += texto[j + 1]; j += 2; continue; }
        if (d === fin || (fin === '"' && d === "”") || (fin === "”" && d === '"')) break;
        v += d;
        j++;
      }
      ps.push({ t: "texto", v, donde });
      i = j + 1;
      continue;
    }
    if (/[\p{L}_]/u.test(c)) {
      const m = /^[\p{L}\p{M}_][\p{L}\p{M}\p{N}_]*/u.exec(texto.slice(i))!;
      ps.push({ t: "nombre", v: m[0], donde });
      i += m[0].length;
      continue;
    }
    const dos = texto.slice(i, i + 2);
    if (Object.hasOwn(DOBLES, dos)) { ps.push({ t: "op", v: DOBLES[dos], donde }); i += 2; continue; }
    if (Object.hasOwn(OPERADORES, c)) { ps.push({ t: "op", v: OPERADORES[c], donde }); i++; continue; }
    if (c === "(" || c === ")" || c === ",") { ps.push({ t: c, donde }); i++; continue; }
    falla(`No entiendo «${String.fromCodePoint(texto.codePointAt(i)!)}» (letra ${donde}).`);
  }
  ps.push({ t: "fin", donde: texto.length + 1 });
  return ps;
}

// ---------- 2. Piezas → árbol ----------
// Orden, de lo que se junta último a lo primero: comparar < sumar y restar < multiplicar y dividir < el signo menos.
// El árbol: { n: "numero" | "texto" | "si_no", v } · { n: "op", op, a, b } · { n: "menos", a } · { n: "fn", f, args }
const COMPARAR = ["=", "≠", "<", ">", "<=", ">="];
function arbolDe(ps: Pieza[]): Nodo {
  let i = 0, nivel = 0;
  const ver = () => ps[i];
  const tomar = () => ps[i++];
  const abrir = (p: Pieza) => { if (++nivel > TOPES_FORMULA.niveles) falla(p.t === "op"
    ? `La fórmula tiene más de ${TOPES_FORMULA.niveles} signos seguidos (letra ${p.donde}).`
    : `La fórmula tiene más de ${TOPES_FORMULA.niveles} niveles de paréntesis (letra ${p.donde}).`); };
  const cerrar = (abre: Pieza) => {
    if (ver().t !== ")") falla(`Falta cerrar el paréntesis que abre en la letra ${abre.donde}.`);
    tomar();
    nivel--;
  };

  function comparacion(): Nodo {
    let a = suma();
    while (ver().t === "op" && COMPARAR.includes(ver().v as string)) {
      const op = tomar().v as string;
      a = { n: "op", op, a, b: suma() };
    }
    return a;
  }
  function suma(): Nodo {
    let a = producto();
    while (ver().t === "op" && (ver().v === "+" || ver().v === "-")) {
      const op = tomar().v as string;
      a = { n: "op", op, a, b: producto() };
    }
    return a;
  }
  function producto(): Nodo {
    let a = signo();
    while (ver().t === "op" && (ver().v === "*" || ver().v === "/")) {
      const op = tomar().v as string;
      a = { n: "op", op, a, b: signo() };
    }
    return a;
  }
  function signo(): Nodo {
    if (ver().t === "op" && (ver().v === "-" || ver().v === "+")) {
      const p = tomar();
      abrir(p); // «- - - 1» también cuenta como nivel, así no hay recorridos sin fin
      const a = signo();
      nivel--;
      // «+x» queda como 0 + x: así también exige un número («+"abc"» falla igual que «-"abc"»).
      return p.v === "-" ? { n: "menos", a } : { n: "op", op: "+", a: { n: "numero", v: 0 }, b: a };
    }
    return pieza();
  }
  function pieza(): Nodo {
    const p = tomar();
    if (p.t === "numero") return { n: "numero", v: p.v as number };
    if (p.t === "texto") return { n: "texto", v: p.v as string };
    if (p.t === "(") {
      abrir(p);
      if (ver().t === ")") falla(`Hay un paréntesis vacío en la letra ${p.donde}.`);
      const a = comparacion();
      cerrar(p);
      return a;
    }
    if (p.t === "nombre") {
      const nombre = plano(p.v as string);
      if (ver().t !== "(") {
        if (nombre === "verdadero" || nombre === "falso") return { n: "si_no", v: nombre === "verdadero" };
        if (Object.hasOwn(FUNCIONES, nombre)) falla(`A ${p.v} le faltan los paréntesis: ${EJEMPLO[nombre]}.`);
        falla(`No conozco «${corto(p.v)}». Para leer una propiedad escribe prop("${corto(p.v)}").`);
      }
      if (!Object.hasOwn(FUNCIONES, nombre)) falla(`No conozco la función «${corto(p.v)}». Puede ser: ${Object.keys(FUNCIONES).join(", ")}.`);
      const abre = tomar();
      abrir(abre);
      const args: Nodo[] = [];
      if (ver().t !== ")") {
        args.push(comparacion());
        while (ver().t === ",") { tomar(); args.push(comparacion()); }
      }
      cerrar(abre);
      const [min, max] = FUNCIONES[nombre];
      if (args.length < min || (max !== null && args.length > max)) {
        const cuantas = max === null ? `al menos ${min}` : min === max ? `${min}` : `${min} o ${max}`;
        falla(`${nombre} lleva ${cuantas} ${max === 1 || (max === null && min === 1) ? "cosa" : "cosas"} dentro, como ${EJEMPLO[nombre]}.`);
      }
      if (nombre === "prop" && (args[0].n !== "texto" || !args[0].v.trim()))
        falla('prop lleva el nombre de la propiedad entre comillas, como prop("Kilos").');
      return { n: "fn", f: nombre, args };
    }
    if (p.t === "fin") falla("La fórmula termina antes de tiempo: falta algo al final.");
    if (p.t === ")") falla(`Sobra un «)» en la letra ${p.donde}.`);
    if (p.t === ",") falla(`Sobra una coma en la letra ${p.donde}.`);
    return falla(`Falta algo antes de «${String(p.v)}» (letra ${p.donde}).`);
  }

  const a = comparacion();
  const p = ver();
  if (p.t === ")") falla(`Sobra un «)» en la letra ${p.donde}.`);
  if (p.t === ",") falla(`Sobra una coma en la letra ${p.donde}: solo va dentro de una función.`);
  if (p.t !== "fin") falla(`Falta un signo antes de lo que hay en la letra ${p.donde}.`);
  return a;
}

// Las propiedades que lee una fórmula, sin repetir y en orden (para saber qué datos pedir).
function propsDe(a: Nodo, lista: string[] = []): string[] {
  if (a.n === "fn" && a.f === "prop") { const v = (a.args[0] as { v: string }).v; if (!lista.includes(v)) lista.push(v); }
  const hijos = a.n === "op" ? [a.a, a.b] : a.n === "menos" ? [a.a] : a.n === "fn" ? a.args : [];
  for (const h of hijos) propsDe(h, lista);
  return lista;
}

// ---------- Revisar ----------
// { ok, arbol, props, errores: ["mensaje simple"] }. Nunca arregla en silencio.
export function analizar(texto: unknown): Analisis {
  if (typeof texto !== "string") return { ok: false, arbol: null, props: [], errores: ["La fórmula tiene que ser texto."] };
  if (texto.length > TOPES_FORMULA.largo)
    return { ok: false, arbol: null, props: [], errores: [`La fórmula tiene ${texto.length} letras; el máximo es ${TOPES_FORMULA.largo}.`] };
  if (!texto.trim()) return { ok: false, arbol: null, props: [], errores: ["La fórmula está vacía."] };
  try {
    const arbol = arbolDe(piezas(texto));
    return { ok: true, arbol, props: propsDe(arbol), errores: [] };
  } catch (e) {
    if (!(e instanceof ErrorDeFormula)) throw e;
    return { ok: false, arbol: null, props: [], errores: [e.message] };
  }
}
export const validarFormula = (texto: unknown): { ok: boolean; errores: string[] } => { const { ok, errores } = analizar(texto); return { ok, errores }; };

// ---------- 3. Calcular ----------
// La cosa es un objeto { "Nombre de la propiedad": valor }: cosaDe() la arma desde un nodo. prop() busca el nombre
// tal cual y, si no está, sin fijarse en tildes ni mayúsculas. Un nombre que no está da vacío.
function leerProp(cosa: unknown, nombre: string): Valor {
  if (cosa === null || typeof cosa !== "object") return null;
  const c = cosa as Cosa;
  if (Object.hasOwn(c, nombre)) return limpio(c[nombre]);
  const buscado = plano(nombre.trim());
  for (const k of Object.keys(c)) if (plano(k.trim()) === buscado) return limpio(c[k]);
  return null;
}
// Lo que entra a una fórmula es número, texto, sí/no o nada. Una lista o un objeto (una relación) no se calcula.
function limpio(v: unknown): Valor {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string" || typeof v === "boolean") return v;
  return null;
}
function numero(v: Valor, para?: string): number {
  if (typeof v === "number") return v;
  if (typeof v === "string" && NUMERO_TEXTO.test(v)) return Number(v.replace(",", "."));
  return falla(`No se puede ${para} ${cual(v)}: no es un número.`);
}
function dia(v: Valor, para?: string): string {
  return diaDe(v) ?? falla(`${cual(v)} no es un día AAAA-MM-DD${para ? ` (en ${para})` : ""}.`);
}
const siEs = (v: Valor): boolean => v === true || (typeof v === "number" && v !== 0) || (typeof v === "string" && v !== "");
export function igual(a: Valor, b: Valor): boolean {
  if (typeof a === "string" && typeof b === "string") return plano(a) === plano(b) || a === b;
  if (typeof a === "number" && typeof b === "string" && NUMERO_TEXTO.test(b)) return a === numero(b);
  if (typeof b === "number" && typeof a === "string" && NUMERO_TEXTO.test(a)) return b === numero(a);
  return a === b;
}
function comparar(op: string, a: Valor, b: Valor): Valor {
  if (op === "=") return igual(a, b);
  if (op === "≠") return !igual(a, b);
  if (a === null || b === null) return null; // ¿5 es mayor que nada? No se sabe: queda vacío
  let x: number | string, y: number | string;
  const da = diaDe(a), db = diaDe(b);
  if (typeof a === "string" && typeof b === "string" && da && db) { x = da; y = db; }
  else { x = numero(a, "comparar"); y = numero(b, "comparar"); }
  return op === "<" ? x < y : op === ">" ? x > y : op === "<=" ? x <= y : x >= y;
}
const PARA: Record<string, string> = { "+": "sumar", "-": "restar", "*": "multiplicar", "/": "dividir" };
function cuenta(op: string, a: Valor, b: Valor): Valor {
  if (a === null || b === null) return null;
  if (op === "+" && (typeof a === "string" || typeof b === "string") && !(NUMERO_TEXTO.test(String(a)) && NUMERO_TEXTO.test(String(b))))
    falla(`No se puede sumar ${cual(typeof a === "string" ? a : b)}: no es un número. Para juntar textos usa unir(…).`);
  const x = numero(a, PARA[op]), y = numero(b, PARA[op]);
  if (op === "/" && y === 0) falla("No se puede dividir por cero.");
  const r = op === "+" ? x + y : op === "-" ? x - y : op === "*" ? x * y : x / y;
  return Number.isFinite(r) ? r : falla("El resultado es demasiado grande.");
}
const aTexto = (v: Valor): string => (v === null ? "" : typeof v === "boolean" ? (v ? "verdadero" : "falso")
  : typeof v === "number" ? String(Number(v.toPrecision(15))) : String(v)); // 0.1 + 0.2 → "0.3"

function valor(a: Nodo, cosa: unknown, hoy: string): Valor {
  const v = (h: Nodo): Valor => valor(h, cosa, hoy);
  switch (a.n) {
    case "numero": case "texto": case "si_no": return a.v;
    case "menos": { const x = v(a.a); return x === null ? null : -numero(x, "cambiar el signo de"); }
    case "op": return COMPARAR.includes(a.op) ? comparar(a.op, v(a.a), v(a.b)) : cuenta(a.op, v(a.a), v(a.b));
  }
  const [x, y, z] = a.args;
  switch (a.f) {
    case "prop": return leerProp(cosa, (x as { v: string }).v);
    case "si": return siEs(v(x)) ? v(y) : z ? v(z) : null; // solo se calcula el lado que toca
    case "y": return a.args.every((h) => siEs(v(h)));
    case "o": return a.args.some((h) => siEs(v(h)));
    case "hoy": return hoy;
    case "dias_entre": {
      const d1 = v(x), d2 = v(y);
      if (d1 === null || d2 === null) return null;
      return Math.round((msDe(dia(d2, "dias_entre")) - msDe(dia(d1, "dias_entre"))) / 864e5);
    }
    case "sumar_dias": {
      const d = v(x), n = v(y);
      if (d === null || n === null) return null;
      const k = numero(n, "sumar días con");
      if (!Number.isInteger(k)) falla("sumar_dias necesita un número entero de días.");
      const r = new Date(msDe(dia(d, "sumar_dias")) + k * 864e5), a = r.getUTCFullYear();
      return Number.isNaN(a) || a < 1 || a > 9999 ? falla("Ese día queda demasiado lejos.") : r.toISOString().slice(0, 10);
    }
    case "redondear": {
      const n = v(x);
      if (n === null) return null;
      const d = y ? numero(v(y) ?? 0, "redondear con") : 0;
      if (!Number.isInteger(d) || d < 0 || d > 10) falla("redondear acepta de 0 a 10 decimales.");
      const k = 10 ** d, m = numero(n, "redondear");
      // toPrecision(15) quita el error de coma flotante (1.005 × 100 = 100.49999…) antes de redondear.
      return Math.sign(m) * Math.round(Number((Math.abs(m) * k).toPrecision(15))) / k || 0; // -2.5 → -3; nunca -0
    }
    case "unir": return a.args.map((h) => aTexto(v(h))).join("");
    case "largo": { const t = v(x); return t === null ? 0 : typeof t === "string" ? [...t].length : falla(`largo cuenta las letras de un texto, y ${cual(t)} no es texto.`); }
  }
  return falla(`No conozco la función «${a.f}».`);
}

// Calcula una fórmula (texto, o el resultado de analizar) para una cosa. { ok, valor } o { ok: false, error }: el error
// es de esa celda y se muestra en ella; las demás celdas siguen. hoy es el día de Chile (AAAA-MM-DD) que pone quien llama.
export function evaluar(formula: string | Analisis, cosa: unknown, { hoy }: { hoy?: string } = {}): Celda {
  const a: Analisis | null = typeof formula === "string" ? analizar(formula) : formula;
  if (!a || !a.ok) return { ok: false, error: a?.errores?.[0] ?? "La fórmula no se puede leer." };
  if (!diaDe(hoy)) return { ok: false, error: "Falta el día de hoy para calcular." };
  try {
    return { ok: true, valor: valor(a.arbol!, cosa, diaDe(hoy)!) };
  } catch (e) {
    if (e instanceof ErrorDeFormula) return { ok: false, error: e.message };
    if (e instanceof RangeError) return { ok: false, error: "La fórmula es demasiado larga para calcularla." };
    throw e;
  }
}

// ---------- La cosa que se calcula ----------
// Desde un nodo y las propiedades de su tipo ([{ clave, nombre }]): sus campos por nombre y por clave, más Título,
// Estado y Fecha (el día). Solo lo de ese nodo: prop() no puede llegar a nada más.
// deno-lint-ignore no-explicit-any
export function cosaDe(nodo: any, propiedades: unknown = []): Cosa {
  const cosa: Cosa = Object.create(null);
  if (!nodo || typeof nodo !== "object") return cosa;
  const props = nodo.props && typeof nodo.props === "object" ? nodo.props : {};
  for (const k of Object.keys(props)) cosa[k] = props[k];
  for (const p of Array.isArray(propiedades) ? propiedades : []) {
    if (p && typeof p.clave === "string" && typeof p.nombre === "string" && Object.hasOwn(props, p.clave)) cosa[p.nombre] = props[p.clave];
  }
  // Título, Estado y Fecha del nodo, salvo que el tipo tenga un campo propio con ese nombre y lleno.
  for (const [k, x] of [["Título", nodo.titulo], ["Estado", nodo.estado], ["Fecha", nodo.fecha]]) if (cosa[k] == null) cosa[k] = x ?? null;
  return cosa;
}

// ---------- Los cálculos ya hechos ----------
// Cada uno es una fórmula con nombre (se elige sin escribir) más cómo se juntan las celdas en un solo número:
//   total             prop(campo) en cada cosa, sumado
//   promedio          prop(campo) en cada cosa, el promedio de las que tienen número
//   cuantos           cuántas cosas hay (con campo: cuántas lo tienen lleno)
//   porcentaje        qué parte de las cosas tiene campo en sí (marcado, un número distinto de 0, un texto), de 0 a 100
//   dias_que_faltan   dias_entre(hoy(), prop(campo)) en cada cosa; junto: lo que falta para la más próxima (0 = hoy)
//   proxima           lo mismo, y además cuál es: cual = su lugar en la lista (la primera si dos caen el mismo día)
//   promedio_ponderado  prop(campo) con su peso prop(peso) en cada cosa (paso 261; las reglas, junto a ponderar)
// «formula» es la que escribe la persona: una celda por cosa, sin juntar.
const conProp = (campo: unknown) => `prop("${String(campo).replace(/["\\]/g, "\\$&")}")`;
export const CALCULOS_HECHOS: Record<string, { nombre: string; formula: (campo: unknown) => string; juntar: Juntar }> = {
  total: { nombre: "Total", formula: conProp, juntar: "suma" },
  promedio: { nombre: "Promedio", formula: conProp, juntar: "promedio" },
  cuantos: { nombre: "Cuántos", formula: (campo: unknown) => (campo === undefined ? "1" : conProp(campo)), juntar: "cuantos" },
  porcentaje: { nombre: "Porcentaje", formula: conProp, juntar: "porcentaje" },
  dias_que_faltan: { nombre: "Días que faltan", formula: (campo: unknown) => `dias_entre(hoy(), ${conProp(campo)})`, juntar: "proximo" },
  proxima: { nombre: "Más próxima", formula: (campo: unknown) => `dias_entre(hoy(), ${conProp(campo)})`, juntar: "proxima" },
  promedio_ponderado: { nombre: "Promedio ponderado", formula: conProp, juntar: "ponderado" },
};

// La fórmula de un «calcular» de receta ({ que, campo, formula }) y cómo se junta. null si no se entiende.
export function formulaDe(calcular: unknown): { formula: string; juntar: Juntar } | null {
  if (!calcular || typeof calcular !== "object") return null;
  const c = calcular as Calcular;
  if (c.que === "formula") return typeof c.formula === "string" ? { formula: c.formula, juntar: null } : null;
  if (typeof c.que !== "string" || !Object.hasOwn(CALCULOS_HECHOS, c.que)) return null;
  const h = CALCULOS_HECHOS[c.que];
  if (c.que !== "cuantos" && typeof c.campo !== "string") return null;
  if (c.campo !== undefined && typeof c.campo !== "string") return null;
  if (c.que === "promedio_ponderado" && typeof c.peso !== "string") return null;
  return { formula: h.formula(c.campo), juntar: h.juntar };
}

// Paso 261: el promedio ponderado de notas (escala chilena 1–7, meta 4) con la misma regla de la Universidad (notas.js).
// notas y pesos van en el mismo orden: una nota (o nada) y su peso, en % o como sea (solo importa lo que pesa uno frente a otro).
//   peso 0            formativa: se ve pero no cuenta (formativas)
//   nota que falta    no entra al promedio y su peso queda por evaluar (sin_nota)
//   nota fuera de la escala (un 9 en una escala 1–7)   no entra (fuera_de_escala); un error de tipeo no sube el promedio
//   peso que falta    si a una evaluación que cuenta le falta el peso (o no es un número mayor que 0), no se puede ponderar:
//                     el promedio es el simple de las notas y no se calcula lo que necesitas (sin_peso dice cuántas)
//   nada con nota     junto es null
// necesitas: el promedio que hay que sacar en lo que falta para llegar a la meta; null si no hay meta o no falta nada.
export type Detalle = { con_nota: number; sin_nota: number; formativas: number; sin_peso: number; fuera_de_escala: number;
  peso_total: number; peso_evaluado: number; falta: number; necesitas: number | null };
const esNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const comoNumero = (v: unknown): number | null => (esNum(v) ? v : typeof v === "string" && NUMERO_TEXTO.test(v) ? Number(v.replace(",", ".")) : null);
export function ponderar(notas: unknown[], pesos: unknown[], { escala, meta }: { escala?: unknown; meta?: unknown } = {}): { junto: number | null; detalle: Detalle } {
  const [min, max] = Array.isArray(escala) && escala.length === 2 && escala.every(esNum) && escala[0] < escala[1] ? escala : [-Infinity, Infinity];
  const objetivo = esNum(meta) ? meta : null;
  const d: Detalle = { con_nota: 0, sin_nota: 0, formativas: 0, sin_peso: 0, fuera_de_escala: 0, peso_total: 0, peso_evaluado: 0, falta: 0, necesitas: null };
  const buenas: [number, number | null][] = []; // [nota, peso | null] de lo que cuenta y tiene nota
  notas.forEach((v, i) => {
    const peso = comoNumero(pesos[i]), nota = comoNumero(v);
    if (peso === 0) { d.formativas++; return; }
    const conPeso = peso !== null && peso > 0;
    if (!conPeso) d.sin_peso++;
    else d.peso_total += peso;
    if (nota === null) { d.sin_nota++; return; }
    if (nota < min || nota > max) { d.fuera_de_escala++; d.sin_nota++; return; }
    d.con_nota++;
    buenas.push([nota, conPeso ? peso : null]);
    if (conPeso) d.peso_evaluado += peso;
  });
  if (!buenas.length) return { junto: null, detalle: d };
  if (d.sin_peso) return { junto: buenas.reduce((s, [n]) => s + n, 0) / buenas.length, detalle: d };
  const puntos = buenas.reduce((s, [n, p]) => s + n * (p as number), 0);
  d.falta = d.peso_total - d.peso_evaluado;
  if (objetivo !== null && d.falta > 0) d.necesitas = (objetivo * d.peso_total - puntos) / d.falta;
  return { junto: puntos / d.peso_evaluado, detalle: d };
}

// Calcula un «calcular» para una lista de cosas: { celdas: [{ ok, valor } | { ok: false, error }], junto, errores }.
// junto es el número del bloque (null si no se junta o no hay con qué). errores: si la fórmula misma no se lee.
// Paso 261: «proxima» suma cual (qué cosa de la lista es, o null) y «promedio_ponderado» (con peso, escala y meta) suma detalle (ponderar).
export function calcular(calc: unknown, cosas: unknown, { hoy }: { hoy?: string } = {}): { celdas: Celda[]; junto: number | null; errores: string[]; cual?: number | null; detalle?: Detalle } {
  const f = formulaDe(calc);
  if (!f) return { celdas: [], junto: null, errores: ["No se entiende qué calcular."] };
  const a = analizar(f.formula);
  if (!a.ok) return { celdas: [], junto: null, errores: a.errores };
  const lista = Array.isArray(cosas) ? cosas : [];
  const celdas = lista.map((c) => evaluar(a, c, { hoy }));
  const buenas = celdas.flatMap((c) => (c.ok ? [c.valor] : []));
  const nums = buenas.flatMap((v) => (typeof v === "number" ? [v] : typeof v === "string" && NUMERO_TEXTO.test(v) ? [Number(v.replace(",", "."))] : []));
  let junto: number | null = null;
  if (f.juntar === "suma") junto = nums.reduce((s, n) => s + n, 0);
  else if (f.juntar === "promedio") junto = nums.length ? nums.reduce((s, n) => s + n, 0) / nums.length : null;
  else if (f.juntar === "cuantos") junto = buenas.filter((v) => v !== null).length;
  else if (f.juntar === "porcentaje") junto = lista.length ? (100 * buenas.filter(siEs).length) / lista.length : null;
  else if (f.juntar === "proximo") { const futuros = nums.filter((n) => n >= 0); junto = futuros.length ? Math.min(...futuros) : null; }
  const extra: { cual?: number | null; detalle?: Detalle } = {};
  if (f.juntar === "proxima") {
    // El lugar de la primera con el día más cercano (de hoy en adelante).
    const dias = celdas.map((c) => (c.ok ? comoNumero(c.valor) : null));
    let cual: number | null = null;
    dias.forEach((n, i) => { if (n !== null && n >= 0 && (cual === null || n < (dias[cual] as number))) cual = i; });
    junto = cual === null ? null : dias[cual];
    extra.cual = cual;
  } else if (f.juntar === "ponderado") {
    const c = calc as Calcular;
    const ap = analizar(conProp(c.peso));
    const pesos = lista.map((x) => { const r = evaluar(ap, x, { hoy }); return r.ok ? r.valor : null; });
    const r = ponderar(celdas.map((x) => (x.ok ? x.valor : null)), pesos, { escala: c.escala, meta: c.meta });
    junto = r.junto;
    extra.detalle = r.detalle;
  }
  return { celdas, junto, errores: [], ...extra };
}
