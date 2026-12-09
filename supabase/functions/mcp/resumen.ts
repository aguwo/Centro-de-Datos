// Paso 261 (Fase 1, B4b): las propiedades de resumen de una categoría. Una propiedad que no se escribe: se calcula
// al dibujar con lo que hay adentro de la cosa (o conectado a ella, o sus registros) y no se guarda. Sirve para
// cualquier categoría: la nota de un ramo, el % de tareas hechas de un proyecto, lo que falta para pagar una cuenta.
// Copia para el MCP de docs/js/resumen.js (el MCP no puede importar docs/js): el mismo código con tipos. Si cambias una
// copia, cambia la otra; tests/resumen.test.ts pasa los mismos casos por las dos y exige que respondan igual.
//
// Una definición es:
//   { clave, nombre, de, categoria?, filtro?, que, campo?, peso?, escala?, meta?, minimo? }
//     de         de dónde salen las cosas que se resumen: «adentro» (todo lo de adentro, a cualquier profundidad),
//                «<relación>» (lo que esta cosa conecta, ej. bloqueado_por), «entra:<relación>» (lo que le llega) o
//                «registros:<clase>» (sus registros, ej. registros:asistencia). Igual que una columna de relación de la tabla.
//     categoria  solo las de esa categoría (en registros: la del nodo no se mira: son los de esta cosa)
//     filtro     condiciones de receta.js (es, no_es, vacio…) contra los campos de cada cosa
//     que        qué se calcula: los de las cifras (cuantos, hecho, total, promedio, min, max, porcentaje,
//                dias_que_faltan) más proxima (la más cercana, con su nombre) y promedio_ponderado (formulas.js ponderar)
//     campo      el campo que se mide (por nombre o clave); peso, escala y meta, solo para el promedio ponderado
//     minimo     { prop?, valor? }: el mínimo para un porcentaje. Si la cosa tiene esa propiedad con un número, manda esa
//                (ej. la asistencia mínima de un ramo, que cambia según su syllabus); si no, valor.
//
// Dónde viven: por cuenta, en disposiciones (llave resumenes:<categoría>): las categorías de todas las cuentas no se
// cambian desde la web (paso 160). Sin esa fila se usan las de fábrica (DE_FABRICA); con una fila vacía, ninguna.
//
// valorDe(def, cosa, { fuente, hoy }) → { valor, texto, sub, tono, cual }
//     valor  el número (o los días que faltan, en proxima); null si no hay con qué
//     texto  como se ve («5,3», «87 %», «Certamen 2 · en 8 días»); «—» si no hay
//     sub    una frase de apoyo (cuánto necesitas, el mínimo…) o null
//     tono   «alerta» si no llega a la meta o al mínimo, o null
//     cual   en proxima, la cosa { id, titulo, dia }
// deno-lint-ignore-file no-explicit-any
import { cosaDe, calcular, diaDe } from "./formulas.ts";
import { preparar, cumple, cosaDeRegistro, numeroDe, campoDe } from "./consulta.ts";

type Obj = Record<string, any>;
export type Definicion = Obj;
export type Resultado = { valor: number | null; texto: string; sub: string | null; tono: "alerta" | null; cual: { id: string; titulo: string; dia: string | null } | null };

// ---------- Lo que se puede definir ----------
export const QUE = ["cuantos", "hecho", "total", "promedio", "min", "max", "porcentaje", "dias_que_faltan", "proxima", "promedio_ponderado"];
const SOBRE_UN_CAMPO = ["total", "promedio", "min", "max", "porcentaje", "dias_que_faltan", "proxima", "promedio_ponderado"];
const OPS = ["es", "no_es", "mayor", "menor", "desde", "hasta", "contiene", "vacio", "con_valor"];
export const TOPES_RESUMEN = { resumenes: 12, filtro: 6, texto: 60 };
const CLAVE = /^[a-z0-9_]{1,40}$/;
const SIN_VALOR = ["vacio", "con_valor"];

const esObjeto = (x: unknown): x is Obj => x !== null && typeof x === "object" && !Array.isArray(x);
const esNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const esTexto = (x: unknown, largo: number): x is string => typeof x === "string" && x.trim().length > 0 && x.length <= largo;

// La definición revisada, o null si no se entiende (así una mala no rompe a las demás). Solo guarda lo que conoce.
export function limpiarResumen(x: any): Definicion | null {
  if (!esObjeto(x) || !CLAVE.test(x.clave ?? "") || !esTexto(x.nombre, TOPES_RESUMEN.texto) || !QUE.includes(x.que)) return null;
  const registros = typeof x.de === "string" && /^registros:[a-z0-9_]{1,40}$/.test(x.de);
  if (!(x.de === "adentro" || registros || (typeof x.de === "string" && /^(entra:)?[a-z0-9_]{1,40}$/.test(x.de)))) return null;
  if (x.que === "hecho" && registros) return null; // un registro no tiene Estado
  if (SOBRE_UN_CAMPO.includes(x.que) && !esTexto(x.campo, 60)) return null;
  if (x.que === "promedio_ponderado" && !esTexto(x.peso, 60)) return null;
  const d: Obj = { clave: x.clave, nombre: x.nombre.trim(), de: x.de, que: x.que };
  if (x.categoria !== undefined) { if (!CLAVE.test(x.categoria)) return null; d.categoria = x.categoria; }
  if (x.campo !== undefined) { if (!esTexto(x.campo, 60)) return null; d.campo = x.campo; }
  if (x.que === "promedio_ponderado") {
    d.peso = x.peso;
    if (x.escala !== undefined) { if (!Array.isArray(x.escala) || x.escala.length !== 2 || !x.escala.every(esNum) || x.escala[0] >= x.escala[1]) return null; d.escala = [...x.escala]; }
    if (x.meta !== undefined) { if (!esNum(x.meta)) return null; d.meta = x.meta; }
  }
  if (x.minimo !== undefined) {
    if (!esObjeto(x.minimo) || (x.minimo.prop !== undefined && !esTexto(x.minimo.prop, 60)) || (x.minimo.valor !== undefined && !esNum(x.minimo.valor))) return null;
    d.minimo = { ...(x.minimo.prop !== undefined && { prop: x.minimo.prop }), ...(x.minimo.valor !== undefined && { valor: x.minimo.valor }) };
  }
  if (x.filtro !== undefined) {
    if (!Array.isArray(x.filtro) || x.filtro.length > TOPES_RESUMEN.filtro) return null;
    const bien = x.filtro.every((c: any) => esObjeto(c) && esTexto(c.campo, 60) && OPS.includes(c.op)
      && (SIN_VALOR.includes(c.op) ? c.valor === undefined : (typeof c.valor === "string" && c.valor.length <= 100) || esNum(c.valor) || typeof c.valor === "boolean"));
    if (!bien) return null;
    d.filtro = x.filtro.map((c: any) => ({ campo: c.campo, op: c.op, ...(c.valor !== undefined && { valor: c.valor }) }));
  }
  return d;
}

// Lo guardado en la cuenta, revisado: las buenas (sin repetir clave), a lo más las que caben.
export function limpiarResumenes(x: unknown): Definicion[] {
  if (!Array.isArray(x)) return [];
  const vistas = new Set<string>();
  return (x.map(limpiarResumen).filter((d) => d && !vistas.has(d.clave) && vistas.add(d.clave)) as Definicion[]).slice(0, TOPES_RESUMEN.resumenes);
}

// ---------- Los de fábrica ----------
// Cada categoría puede traer sus resúmenes (como las vistas de fábrica, vista-carpeta.js). Son solo definiciones: lo mismo
// se arma desde una columna de la tabla («Guardar como propiedad»). El ramo trae los de la Universidad de antes.
const SIN_REPETIR = { campo: "repite", op: "vacio" };
export const DE_FABRICA: Record<string, Definicion[]> = {
  ramo: [
    // Evaluaciones: los eventos de adentro que no se repiten (las clases sí se repiten). Peso 0 = formativa.
    { clave: "nota", nombre: "Nota", de: "adentro", categoria: "evento", filtro: [SIN_REPETIR], que: "promedio_ponderado", campo: "nota", peso: "peso", escala: [1, 7], meta: 4 },
    // La asistencia mínima es del ramo (su syllabus): la propiedad asistencia_minima, o 75 si no la tiene.
    { clave: "asistencia", nombre: "Asistencia", de: "registros:asistencia", que: "porcentaje", campo: "Valor", minimo: { prop: "asistencia_minima", valor: 75 } },
    { clave: "proxima", nombre: "Próxima evaluación", de: "adentro", categoria: "evento", filtro: [SIN_REPETIR, { campo: "nota", op: "vacio" }], que: "proxima", campo: "Fecha" },
  ].map(limpiarResumen) as Definicion[],
};

// Los resúmenes de una categoría: los de su cuenta (guardado = la fila resumenes:<clave> de disposiciones) o, si no tiene
// fila, los de fábrica. Se revisan una vez por cada fila (el mismo arreglo da las mismas definiciones, así el caché los reconoce).
const revisadas = new WeakMap<object, Definicion[]>();
export function resumenesDe(clave: string, guardado: unknown): Definicion[] {
  if (!Array.isArray(guardado)) return Object.hasOwn(DE_FABRICA, clave) ? DE_FABRICA[clave] : [];
  if (!revisadas.has(guardado)) revisadas.set(guardado, limpiarResumenes(guardado));
  return revisadas.get(guardado) as Definicion[];
}

// ---------- «Guardar como propiedad» ----------
const sinTildes = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
// La clave de un nombre («Próxima evaluación» → proxima_evaluacion), que no choque con las que ya hay.
export function claveNueva(nombre: string, existentes: Definicion[]): string {
  const base = sinTildes(nombre).replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 36) || "resumen";
  let clave = base;
  for (let i = 2; existentes.some((d) => d.clave === clave); i++) clave = `${base}_${i}`;
  return clave;
}
// La propiedad que sale de una columna de relación de la tabla ({ de, categoria?, que, campo? } y el nombre que mostraba),
// o null si la columna solo lista nombres (no hay nada que calcular).
export function resumenDeColumna(rel: any, nombre: unknown, existentes: Definicion[]): Definicion | null {
  if (!esObjeto(rel) || rel.que === "nombres") return null;
  const corto = String(nombre).slice(0, TOPES_RESUMEN.texto);
  return limpiarResumen({ clave: claveNueva(corto, existentes), nombre: corto, de: rel.de, categoria: rel.categoria, que: rel.que, campo: rel.campo });
}
// Las definiciones con esta agregada (si ya hay una igual, no se repite) y si caben.
export function conResumen(actuales: Definicion[], d: Definicion): { ok: boolean; lista?: Definicion[]; repetida?: boolean; error?: string } {
  const igual = (a: Definicion, b: Definicion) => JSON.stringify([a.de, a.categoria, a.que, a.campo]) === JSON.stringify([b.de, b.categoria, b.que, b.campo]);
  if (actuales.some((a) => igual(a, d))) return { ok: true, lista: actuales, repetida: true };
  if (actuales.length >= TOPES_RESUMEN.resumenes) return { ok: false, error: `Una categoría lleva hasta ${TOPES_RESUMEN.resumenes} resúmenes.` };
  return { ok: true, lista: [...actuales, d], repetida: false };
}

// ---------- Juntar lo que se resume ----------
// Se arma una vez por cada carga de datos (consulta.js preparar): lo de adentro contando también lo de otras personas de un
// proyecto compartido (todos), y los registros de cada cosa.
const extras = new WeakMap<object, any>();
function arreglos(p: any, fuente: Obj): any {
  const guardado = extras.get(p);
  if (guardado && guardado.registros === fuente.registros) return guardado;
  const hijos = new Map<string, Obj[]>();
  for (const n of p.porId.values() as Iterable<Obj>) {
    const padre = p.padre.get(n.id) ?? null;
    if (padre === null) continue;
    if (!hijos.has(padre)) hijos.set(padre, []);
    hijos.get(padre)!.push(n);
  }
  const deCosa = new Map<string, Obj[]>();
  for (const r of Array.isArray(fuente.registros) ? fuente.registros : []) {
    if (!r || !r.nodo_id) continue;
    if (!deCosa.has(r.nodo_id)) deCosa.set(r.nodo_id, []);
    deCosa.get(r.nodo_id)!.push(r);
  }
  const nuevo = { hijos, registros: fuente.registros, deCosa };
  extras.set(p, nuevo);
  return nuevo;
}
function dentroDe(hijos: Map<string, Obj[]>, id: string, vistos = new Set<string>()): Obj[] {
  const r: Obj[] = [];
  for (const n of hijos.get(id) ?? []) {
    if (vistos.has(n.id)) continue;
    vistos.add(n.id);
    r.push(n, ...dentroDe(hijos, n.id, vistos));
  }
  return r;
}
const SIN_LADO = "relacionado_con"; // se lee igual hacia los dos lados (resumenes.js)

// { nodos, cosas }: lo que se resume (en el mismo orden). Los registros no son nodos: nodos trae null en su lugar.
function reunir(def: Definicion, nodo: Obj, p: any, fuente: Obj): { nodos: (Obj | null)[]; cosas: Obj[] } {
  const nodos: (Obj | null)[] = [], cosas: Obj[] = [];
  if (def.de.startsWith("registros:")) {
    const clase = def.de.slice("registros:".length);
    for (const r of (arreglos(p, fuente).deCosa.get(nodo.id) ?? []) as Obj[]) {
      if (r.clase !== clase) continue;
      const cosa = cosaDeRegistro(r, p);
      // El valor llega a veces como texto («1»): un «0» escrito sería «verdadero» al contar sí y no.
      cosa.Valor = numeroDe(cosa.Valor) ?? cosa.Valor;
      nodos.push(null);
      cosas.push(cosa);
    }
  } else {
    let candidatas: Obj[];
    if (def.de === "adentro") candidatas = dentroDe(arreglos(p, fuente).hijos, nodo.id);
    else {
      const entra = def.de.startsWith("entra:"), relacion = entra ? def.de.slice(6) : def.de, ids = new Set<string>();
      for (const c of (p.conectadas.get(nodo.id) ?? []) as Obj[]) {
        if (c.relacion !== relacion || (entra ? c.sentido !== "entra" && relacion !== SIN_LADO : c.sentido !== "sale" && relacion !== SIN_LADO)) continue;
        ids.add(c.id);
      }
      candidatas = [...ids].map((id) => p.porId.get(id)).filter(Boolean) as Obj[];
    }
    for (const n of candidatas) {
      if (def.categoria !== undefined && n.tipos?.clave !== def.categoria) continue;
      const cosa = cosaDe(n, p.tipoDe(n)?.propiedades);
      if (def.filtro && !def.filtro.every((c) => cumple(cosa, c))) continue;
      nodos.push(n);
      cosas.push(cosa);
    }
  }
  return { nodos, cosas };
}

// ---------- Calcular y decir ----------
const nf = (x: number, decimales = 2) => x.toLocaleString("es-CL", { minimumFractionDigits: decimales === 1 ? 1 : 0, maximumFractionDigits: decimales });
const cuandoFalta = (d: number) => (d === 0 ? "hoy" : d === 1 ? "mañana" : `en ${nf(d)} días`);
const conEstado = (n: Obj, p: any) => !!n.estado || !!p.tipoDe(n)?.propiedades?.some((x) => x.clave === "estado" && !x.oculta);
const aNumero = (v: unknown) => numeroDe(v);

// Cómo se dice un número según lo que se calculó.
export function legible(que: string, valor: number | null): string {
  if (valor === null) return "—";
  if (que === "hecho" || que === "porcentaje") return `${Math.round(valor)} %`;
  if (que === "dias_que_faltan") return cuandoFalta(valor);
  return nf(valor);
}

function calcularDe(def: Definicion, nodos: (Obj | null)[], cosas: Obj[], p: any, hoy: string): Obj {
  if (def.que === "hecho") {
    const con = nodos.filter((n) => n && conEstado(n, p));
    return { junto: con.length ? (100 * con.filter((n) => n.estado === "Hecho").length) / con.length : null };
  }
  if (def.que === "min" || def.que === "max") {
    const nums = cosas.map((c) => aNumero(campoDe(c, def.campo))).filter((x) => x !== null) as number[];
    return { junto: nums.length ? Math[def.que](...nums) : null };
  }
  return calcular({ que: def.que, campo: def.campo, peso: def.peso, escala: def.escala, meta: def.meta }, cosas, { hoy });
}

function decir(def: Definicion, r: Obj, nodo: Obj, nodos: (Obj | null)[], cosas: Obj[]): Resultado {
  const vacio: Resultado = { valor: null, texto: "—", sub: null, tono: null, cual: null };
  const junto = r.junto ?? null;
  if (def.que === "promedio_ponderado") {
    const d = r.detalle, [min, max] = def.escala ?? [null, null];
    if (junto === null) return { ...vacio, sub: "Sin notas todavía" };
    const sub = d.sin_peso ? `Falta la ponderación de ${d.sin_peso}`
      : d.necesitas === null ? (d.falta > 0 ? null : "Todo evaluado")
      : max !== null && d.necesitas > max ? `Ni con ${nf(max, 1)} llegas a ${nf(def.meta, 1)}`
      : min !== null && d.necesitas <= min ? `Llegas a ${nf(def.meta, 1)} aunque te saques un ${nf(min, 1)}`
      : `Necesitas ${nf(d.necesitas, 1)} en lo que falta`;
    const alerta = (def.meta !== undefined && Math.round(junto * 10) / 10 < def.meta) || (max !== null && d.necesitas !== null && d.necesitas > max);
    return { valor: junto, texto: nf(junto, 1), sub, tono: alerta ? "alerta" : null, cual: null };
  }
  if (def.que === "proxima") {
    if (junto === null || r.cual === null) return { ...vacio, sub: "Nada pendiente con fecha" };
    const n = nodos[r.cual];
    return { valor: junto, texto: n ? `${n.titulo} · ${cuandoFalta(junto)}` : cuandoFalta(junto), sub: null, tono: null,
      cual: n ? { id: n.id, titulo: n.titulo, dia: diaDe(campoDe(cosas[r.cual], def.campo)) } : null };
  }
  if (junto === null) return vacio;
  // El mínimo de esta cosa (su propiedad, si tiene un número) o el de la definición.
  const suyo = def.minimo?.prop !== undefined ? aNumero(nodo.props?.[def.minimo.prop]) : null;
  const minimo = suyo ?? def.minimo?.valor ?? null;
  const bajo = minimo !== null && Math.round(junto) < minimo; // se compara lo que se ve («75 %»), no el 74,6 de atrás
  return { valor: junto, texto: legible(def.que, junto), sub: minimo !== null ? `Mínimo ${nf(minimo)} %` : null, tono: bajo ? "alerta" : null, cual: null };
}

// ---------- El caché ----------
// Una ficha, una tarjeta y una tabla piden lo mismo muchas veces: se calcula una vez por cada carga de datos (base.js reemplaza
// los arreglos en cada cambio) y por cada día. La clave es la cosa; las definiciones se reconocen por ser el mismo objeto
// (resumenesDe devuelve siempre los mismos).
const guardados = new WeakMap<object, any>();
function guardadoDe(fuente: Obj, hoy: string): any {
  const g = guardados.get(fuente.nodos);
  if (g && g.hoy === hoy && g.registros === fuente.registros && g.conexiones === fuente.conexiones && g.tipo === (fuente.tipo ?? fuente.tipos)) return g;
  const nuevo = { hoy, registros: fuente.registros, conexiones: fuente.conexiones, tipo: fuente.tipo ?? fuente.tipos, defs: new WeakMap() };
  if (Array.isArray(fuente.nodos)) guardados.set(fuente.nodos, nuevo);
  return nuevo;
}

// El resumen de una cosa. Si algo no se puede calcular, dice por qué en sub y no rompe a los demás.
export function valorDe(def: Definicion, nodo: Obj, { fuente, hoy }: { fuente: Obj; hoy: string }): Resultado {
  const g = guardadoDe(fuente, hoy);
  if (!g.defs.has(def)) g.defs.set(def, new Map());
  const porCosa = g.defs.get(def);
  if (porCosa.has(nodo.id)) return porCosa.get(nodo.id);
  const p = preparar(fuente);
  const { nodos, cosas } = reunir(def, nodo, p, fuente);
  const r = calcularDe(def, nodos, cosas, p, hoy);
  const hecho: Resultado = r.errores?.length ? { valor: null, texto: "—", sub: r.errores[0], tono: null, cual: null } : decir(def, r, nodo, nodos, cosas);
  porCosa.set(nodo.id, hecho);
  return hecho;
}

// Todos los resúmenes de una cosa, en el orden de sus definiciones.
export const valoresDe = (defs: Definicion[], nodo: Obj, ctx: { fuente: Obj; hoy: string }) => defs.map((def) => ({ def, ...valorDe(def, nodo, ctx) }));
