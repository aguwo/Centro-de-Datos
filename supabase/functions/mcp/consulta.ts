// Paso 244 (Fase 1, A3): la consulta de un bloque, copia para el MCP de docs/js/consulta.js (el MCP no puede importar
// docs/js). Es el mismo código con tipos: si cambias una copia, cambia la otra; tests/consulta.test.ts pasa los mismos
// casos por las dos y exige que respondan igual. En el paso 244 el MCP todavía no la usa: la usará C1 (la vista previa
// de ver_vista y crear_bloque), con lo que el MCP lea con la sesión de la persona.
// Qué hace cada parte de «datos», el orden y lo que responde: está explicado arriba de docs/js/consulta.js.
// deno-lint-ignore-file no-explicit-any

import { validarReceta } from "./receta.ts";
import { cosaDe, type Cosa, diaDe, igual, type Valor } from "./formulas.ts";
import { ocurreEl } from "./dias.ts";

type Obj = Record<string, any>;
export type Conectada = { relacion: string; sentido: "sale" | "entra"; id: string; titulo: string | null; categoria: string | null };
export type Fila = { id: string; nodo?: Obj; registro?: Obj; cosa: Cosa; conectadas: Conectada[] };
export type Consulta = { ok: boolean; errores: string[]; avisos: string[]; de: "cosas" | "registros" | null; filas: Fila[] };
type Rango = [string | null, string | null];
type Condicion = { campo: string; op: string; valor?: unknown };

// ---------- Ayudas ----------
const plano = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const NUMERO_TEXTO = /^\s*-?\d+([.,]\d+)?\s*$/;
const DIA = /^\d{4}-\d{2}-\d{2}$/;
const msDe = (d: string) => Date.parse(d + "T00:00:00Z");
const masDias = (d: string, n: number) => new Date(msDe(d) + n * 864e5).toISOString().slice(0, 10);
const esLista = Array.isArray;
// Un campo de la cosa, tal cual (una lista también): el nombre exacto o, si no, sin tildes ni mayúsculas (como prop()).
function campo(cosa: Cosa, nombre: string): unknown {
  if (Object.hasOwn(cosa, nombre)) return cosa[nombre];
  const buscado = plano(nombre.trim());
  for (const k of Object.keys(cosa)) if (plano(k.trim()) === buscado) return cosa[k];
  return undefined;
}
const vacio = (v: unknown) => v === undefined || v === null || v === "" || (esLista(v) && v.length === 0);
const numeroDe = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && NUMERO_TEXTO.test(v) ? Number(v.replace(",", ".")) : null);
// Lo que se compara con =: número, texto, sí/no o nada (como en las fórmulas). Una lista se mira elemento por elemento.
const simple = (v: unknown): Valor => (v === undefined || v === "" ? null : typeof v === "number" || typeof v === "string" || typeof v === "boolean" ? v : null);

// ---------- La fuente, lista para buscar ----------
type Preparada = {
  todos: Obj[]; conexiones: Obj[]; deTipos: unknown; deFuente: unknown; tipo: Map<string, Obj>; porId: Map<string, Obj>; padre: Map<string, string>;
  hijos: Map<string | null, Obj[]>; conectadas: Map<string, Conectada[]>; tipoDe: (n: Obj) => Obj | undefined;
};
// Se arma una vez por cada carga de datos (base.js reemplaza los arreglos al recargar), como el cache de archivos.js.
const preparadas = new WeakMap<Obj[], Preparada>();
function preparar(fuente: Obj): Preparada {
  const nodos: Obj[] = esLista(fuente.nodos) ? fuente.nodos : [];
  const todos: Obj[] = esLista(fuente.todos) ? fuente.todos : nodos;
  const conexiones: Obj[] = esLista(fuente.conexiones) ? fuente.conexiones : [];
  const deTipos: unknown = fuente.tipo instanceof Map ? fuente.tipo : fuente.tipos; // el Map de base.js, o la lista de tipos
  const guardada = preparadas.get(nodos);
  if (guardada && guardada.todos === todos && guardada.conexiones === conexiones && guardada.deTipos === deTipos && guardada.deFuente === fuente.padre) return guardada;
  const lista: Obj[] = deTipos instanceof Map ? [...deTipos.values()] : esLista(deTipos) ? deTipos : [];

  const tipo = new Map<string, Obj>(lista.filter((t) => t && typeof t.clave === "string").map((t) => [t.clave, t]));
  const porId = new Map<string, Obj>(todos.map((n) => [n.id, n]));
  for (const n of nodos) if (!porId.has(n.id)) porId.set(n.id, n);
  // La carpeta de cada uno: datos.padre de base.js si viene (ahí se ve al tiro algo recién movido, como en Archivos),
  // o si no su padre_id, si esa carpeta se ve (si no, queda en la raíz, como en base.js).
  const padre: Map<string, string> = fuente.padre instanceof Map ? fuente.padre : new Map<string, string>([...porId.values()].filter((n) => porId.has(n.padre_id)).map((n) => [n.id, n.padre_id]));
  const hijos = new Map<string | null, Obj[]>();
  for (const n of nodos) {
    const p = padre.get(n.id) ?? null;
    if (!hijos.has(p)) hijos.set(p, []);
    hijos.get(p)!.push(n);
  }
  const tipoDe = (n: Obj) => tipo.get(n.tipos?.clave);
  const esBandeja = (n: Obj) => Number(n.tipos?.clave === "area" && n.titulo === "Bandeja" && !padre.has(n.id));
  const porOrden = (a: Obj, b: Obj) => (a.orden ?? Infinity) - (b.orden ?? Infinity) || String(a.titulo ?? "").localeCompare(String(b.titulo ?? ""), "es");
  const enOrden = (a: Obj, b: Obj) => esBandeja(b) - esBandeja(a) || (tipoDe(a)?.orden ?? 999) - (tipoDe(b)?.orden ?? 999) || porOrden(a, b);
  for (const l of hijos.values()) l.sort(enOrden);
  // Las conexiones de cada nodo, hacia los dos lados.
  const conectadas = new Map<string, Conectada[]>();
  const sumar = (id: string, c: Conectada) => { if (!conectadas.has(id)) conectadas.set(id, []); conectadas.get(id)!.push(c); };
  for (const c of conexiones) {
    const o = porId.get(c?.origen_id), d = porId.get(c?.destino_id);
    if (!o || !d) continue; // apunta a algo archivado o que no ves
    sumar(o.id, { relacion: c.relacion, sentido: "sale", id: d.id, titulo: d.titulo ?? null, categoria: d.tipos?.clave ?? null });
    sumar(d.id, { relacion: c.relacion, sentido: "entra", id: o.id, titulo: o.titulo ?? null, categoria: o.tipos?.clave ?? null });
  }
  const p: Preparada = { todos, conexiones, deTipos, deFuente: fuente.padre, tipo, porId, padre, hijos, conectadas, tipoDe };
  preparadas.set(nodos, p);
  return p;
}
const hijosDe = (p: Preparada, id: string | null) => p.hijos.get(id) ?? [];
// Todo lo de adentro, a cualquier profundidad, cada carpeta seguida de lo suyo (todoDentro de archivos.js).
// «vistos» cuida de un árbol roto (una carpeta dentro de sí misma): no se da vueltas para siempre.
function todoDentro(p: Preparada, id: string | null, vistos = new Set<string>()): Obj[] {
  const r: Obj[] = [];
  for (const n of hijosDe(p, id)) {
    if (vistos.has(n.id)) continue;
    vistos.add(n.id);
    r.push(n, ...todoDentro(p, n.id, vistos));
  }
  return r;
}
// Regla de archivos.js (esCarpeta): su tipo tiene «contiene», o ya tiene algo adentro.
const esCarpeta = (p: Preparada, n: Obj) => !!p.tipoDe(n)?.contiene || hijosDe(p, n.id).length > 0;

// ---------- El período ----------
// [desde, hasta] (días incluidos; null = sin límite), o null si no hay período.
function rango(periodo: unknown, hoy: string): Rango | null {
  if (periodo === undefined || periodo === "todo") return null;
  if (typeof periodo === "object" && periodo !== null) { const r = periodo as Obj; return [r.desde ?? null, r.hasta ?? null]; }
  const [a, m] = hoy.split("-").map(Number);
  if (periodo === "hoy") return [hoy, hoy];
  if (periodo === "desde_hoy") return [hoy, null]; // paso 258: lo que viene (de hoy en adelante, sin fin)
  if (periodo === "semana") { const lunes = masDias(hoy, -((new Date(msDe(hoy)).getUTCDay() + 6) % 7)); return [lunes, masDias(lunes, 6)]; }
  if (periodo === "mes") return [`${hoy.slice(0, 7)}-01`, new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10)];
  return [`${a}-01-01`, `${a}-12-31`]; // año
}
const dentro = (d: string, [desde, hasta]: Rango) => (desde === null || d >= desde) && (hasta === null || d <= hasta);
// Un evento que se repite (props.repite, migración 0011) entra si ocurre algún día del período. Se miran a lo más
// cuatro años de días: cualquier regla vuelve a caer dentro de ese tramo (hasta «Cada año» de un 29 de febrero).
function ocurreEnRango(primero: string, props: Obj, [desde, hasta]: Rango): boolean {
  let d = desde === null || desde < primero ? primero : desde;
  const fin = props?.repite_hasta && (hasta === null || props.repite_hasta < hasta) ? props.repite_hasta : hasta;
  for (let i = 0; i < 1462 && (fin === null || d <= fin); i++, d = masDias(d, 1)) if (ocurreEl(primero, props, d)) return true;
  return false;
}

// ---------- El filtro ----------
// ¿La cosa cumple la condición { campo, op, valor }? (receta.ts ya revisó que estén bien escritas)
function cumple(cosa: Cosa, { campo: nombre, op, valor }: Condicion): boolean {
  const v = campo(cosa, nombre);
  if (op === "vacio") return vacio(v);
  if (op === "con_valor") return !vacio(v);
  const vs: unknown[] = esLista(v) ? v : [v]; // en una lista (varias opciones), basta con una
  const alguno = (f: (x: unknown) => boolean) => vs.some((x) => !vacio(x) && f(x));
  switch (op) {
    // Un día («2026-12-08») también calza con una fecha con hora de ese día en Chile (la Fecha de una cosa viene con hora).
    case "es": return vacio(v) ? simple(valor) === null : alguno((x) => igual(simple(x), simple(valor)) || (DIA.test(String(valor)) && diaDe(x) === valor));
    case "no_es": return !cumple(cosa, { campo: nombre, op: "es", valor });
    case "mayor": return alguno((x) => numeroDe(x) !== null && numeroDe(x)! > (valor as number));
    case "menor": return alguno((x) => numeroDe(x) !== null && numeroDe(x)! < (valor as number));
    case "desde": return alguno((x) => { const d = diaDe(x); return !!d && d >= (valor as string); });
    case "hasta": return alguno((x) => { const d = diaDe(x); return !!d && d <= (valor as string); });
    case "ultimo": return true; // se mira después, entre todas (alUltimo)
    case "contiene": {
      if (simple(valor) === null) return false;
      const buscado = plano(String(valor));
      return alguno((x) => (typeof x === "string" ? plano(x).includes(buscado) : igual(simple(x), simple(valor))));
    }
  }
  return false;
}

// Paso 259: «ultimo» deja las que tienen el valor más reciente de ese campo (el semestre que va, el último año…),
// entre las que pasan lo demás. Números como números; textos en orden natural («2026-2» va después de «2026-1»).
const mas = (a: unknown, b: unknown): boolean => (numeroDe(a) !== null && numeroDe(b) !== null ? numeroDe(a)! > numeroDe(b)! : String(a).localeCompare(String(b), "es", { numeric: true }) > 0);
// Para que las vistas de fábrica elijan «el último» igual que el filtro (vista-carpeta.js, lasUltimas).
export { mas as esMayorQue };
// Paso 261: lo que resumen.js (las propiedades de resumen de una categoría) necesita para juntar lo de una carpeta con
// lo mismo que ve consultar: la fuente preparada, lo de adentro, un campo por su nombre, una condición del filtro y la
// cosa de un registro.
export { preparar, todoDentro, cumple, cosaDeRegistro, numeroDe, campo as campoDe };
function alUltimo(filas: Fila[], filtro: Condicion[]): Fila[] {
  let quedan = filas;
  for (const { campo: nombre } of filtro.filter((c) => c.op === "ultimo")) {
    const valor = (f: Fila) => { const v = simple(campo(f.cosa, nombre)); return typeof v === "boolean" ? null : v; };
    const vs = quedan.map(valor).filter((v) => v !== null);
    if (!vs.length) return [];
    const mayor = vs.reduce((a, b) => (mas(b, a) ? b : a));
    quedan = quedan.filter((f) => valor(f) !== null && igual(valor(f), mayor));
  }
  return quedan;
}

// ---------- La cosa de un registro ----------
// Lo que lee una fórmula de un registro: sus columnas con nombre, el nombre de su nodo y de su otro, y sus props.
function cosaDeRegistro(r: Obj, p: Preparada): Cosa {
  const cosa: Cosa = Object.create(null);
  const props: Obj = r.props && typeof r.props === "object" && !esLista(r.props) ? r.props : {};
  for (const k of Object.keys(props)) cosa[k] = props[k];
  const nombre = (id: unknown) => (id ? p.porId.get(id as string)?.titulo ?? null : null);
  for (const [k, x] of [["Título", r.titulo], ["Valor", r.valor], ["Unidad", r.unidad], ["Fecha", r.fecha], ["Clase", r.clase],
    ["Nodo", nombre(r.nodo_id)], ["Otro", nombre(r.otro_id)]] as [string, unknown][]) if (cosa[k] == null) cosa[k] = x ?? null;
  return cosa;
}
function conectadasDeRegistro(r: Obj, p: Preparada): Conectada[] {
  return ([["nodo", r.nodo_id], ["otro", r.otro_id]] as [string, unknown][]).flatMap(([relacion, id]): Conectada[] => {
    const n = id ? p.porId.get(id as string) : undefined;
    return n ? [{ relacion, sentido: "sale", id: n.id, titulo: n.titulo ?? null, categoria: n.tipos?.clave ?? null }] : [];
  });
}

// ---------- Consultar ----------
const mal = (errores: string[]): Consulta => ({ ok: false, errores, avisos: [], de: null, filas: [] });
export function consultar(datos: any, fuente: any, { hoy, aqui }: { hoy?: string; aqui?: string | null } = {}): Consulta {
  const v = validarReceta({ datos, como: "lista" }); // revisa «datos» con la misma lista cerrada y topes de la receta
  if (!v.ok) return mal(v.errores);
  if (!fuente || typeof fuente !== "object") return mal(["No hay datos cargados para consultar."]);
  const de: "cosas" | "registros" = datos.de ?? "cosas";
  if (typeof datos.periodo === "string" && datos.periodo !== "todo" && (typeof hoy !== "string" || diaDe(hoy) !== hoy))
    return mal([`Para el período «${datos.periodo}» falta saber qué día es hoy.`]);
  const periodo = rango(datos.periodo, hoy as string);
  if (de === "registros" && datos.solo !== undefined) return mal(["«datos.solo» es para cosas, no para registros."]);

  const p = preparar(fuente), avisos: string[] = [];
  // Desde dónde se busca: la raíz, la carpeta abierta («aqui») o una carpeta por su id.
  let desde: string | null = null;
  if (datos.carpeta === "aqui") {
    if (aqui !== undefined && aqui !== null && !p.porId.has(aqui)) return mal(["La carpeta donde está este bloque ya no está (¿la archivaste?)."]);
    desde = aqui ?? null;
  } else if (datos.carpeta !== undefined) {
    if (!p.porId.has(datos.carpeta)) return mal(["La carpeta de este bloque ya no está (¿la archivaste?)."]);
    desde = datos.carpeta;
  }
  const directo = datos.profundidad === "directo";
  // Paso 259: «solo esta» es la carpeta misma (lo que dibujan la cabecera y las notas de una subpágina).
  const esta = datos.solo === "esta";
  const universo = esta ? (desde === null || !p.porId.has(desde) ? [] : [p.porId.get(desde)!]) : directo ? hijosDe(p, desde) : todoDentro(p, desde);
  if (datos.categoria !== undefined && p.tipo.size && !p.tipo.has(datos.categoria)) avisos.push(`No tienes la categoría «${datos.categoria}».`);
  const filtro: Condicion[] = datos.filtro ?? [];

  if (de === "cosas") {
    const filas: Fila[] = [];
    for (const n of universo) {
      if (datos.solo === "carpetas" && !esCarpeta(p, n)) continue;
      if (datos.solo === "archivos" && esCarpeta(p, n)) continue;
      if (datos.categoria !== undefined && n.tipos?.clave !== datos.categoria) continue;
      if (periodo) {
        const d = diaDe(n.fecha);
        if (!d) continue;
        if (!(n.props?.repite ? ocurreEnRango(d, n.props, periodo) : dentro(d, periodo))) continue;
      }
      const cosa = cosaDe(n, p.tipoDe(n)?.propiedades);
      // Paso 283: las propiedades propias de cada cosa («_pp:…»), si la fuente las sabe (en la web, datos.propias).
      if (typeof fuente.propias === "function") Object.assign(cosa, fuente.propias(n));
      if (!filtro.every((c) => cumple(cosa, c))) continue;
      filas.push({ id: n.id, nodo: n, cosa, conectadas: p.conectadas.get(n.id) ?? [] });
    }
    return { ok: true, errores: [], avisos, de, filas: alUltimo(filas, filtro) };
  }

  // Registros: los de esa clase cuyo nodo está en la carpeta (o es la carpeta: la asistencia de un ramo). Desde la
  // raíz y a cualquier profundidad, todos los de la clase, también los que no cuelgan de ningún nodo.
  const enCarpeta = desde === null && !directo ? null : new Set([...universo.map((n) => n.id), ...(desde ? [desde] : [])]);
  const traidos = fuente.registrosDesde, completas: string[] = esLista(fuente.registrosDeSiempre) ? fuente.registrosDeSiempre : [];
  if (typeof traidos === "string" && !completas.includes(datos.clase) && (!periodo || periodo[0] === null || periodo[0] < traidos))
    avisos.push(`Solo están los registros de «${datos.clase}» desde el ${traidos}; los de antes no se cargaron.`);
  const filas: Fila[] = [];
  for (const r of esLista(fuente.registros) ? fuente.registros : []) {
    if (!r || r.clase !== datos.clase) continue;
    if (enCarpeta && !enCarpeta.has(r.nodo_id)) continue;
    if (datos.categoria !== undefined && p.porId.get(r.nodo_id)?.tipos?.clave !== datos.categoria) continue;
    if (periodo) { const d = diaDe(r.fecha); if (!d || !dentro(d, periodo)) continue; }
    const cosa = cosaDeRegistro(r, p);
    if (!filtro.every((c) => cumple(cosa, c))) continue;
    filas.push({ id: r.id, registro: r, cosa, conectadas: conectadasDeRegistro(r, p) });
  }
  return { ok: true, errores: [], avisos, de, filas: alUltimo(filas, filtro) };
}
