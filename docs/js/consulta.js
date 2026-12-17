// Paso 244 (Fase 1, A3): la consulta de un bloque. De receta.datos a la lista de cosas (nodos) o registros que el
// bloque muestra, con lo que la web ya cargó (base.js leerTodo): no lee nada nuevo de la base, así que la RLS y la
// sesión de la persona ya decidieron qué se ve. Cada fila trae sus cosas conectadas, para que las relaciones se
// muestren solas (B2), y la «cosa» que leen las fórmulas (formulas.js calcular).
// Sin DOM: lo usan la web y, copiado en supabase/functions/mcp/consulta.ts, el MCP (C1: la vista previa con datos
// reales). tests/consulta.test.ts pasa los mismos casos por las dos copias: si cambias una, cambia la otra.
//
//   consultar(datos, fuente, { hoy, aqui })
//     datos   receta.datos: { de, clase, categoria, carpeta, profundidad, solo, filtro, periodo } (receta.js)
//     fuente  lo cargado. En la web es «datos» de base.js tal cual:
//               nodos       [{ id, titulo, estado, fecha, props, padre_id, orden, tipos: { clave, nombre } }]
//               todos       (opcional) también lo de proyectos compartidos que no va en tus listas; sirve para
//                           encontrar la carpeta de algo y el nombre de lo conectado
//               tipo        Map clave → { clave, nombre, orden, contiene, propiedades }   (o tipos: la lista)
//               conexiones  [{ origen_id, relacion, destino_id }] (solo las vigentes)
//               registros   [{ id, fecha, clase, titulo, valor, unidad, nodo_id, otro_id, props }]
//               registrosDesde, registrosDeSiempre   desde qué día se trajeron registros y qué clases vienen
//                           completas (base.js: 98 días, salvo asistencia y la plata). Con eso se avisa si un
//                           período pide más de lo que hay, en vez de mostrar menos en silencio.
//     hoy     el día de Chile (AAAA-MM-DD) que pone quien llama: hoyTexto() en la web, hoy() de dias.ts en el MCP
//     aqui    la carpeta donde se abre el bloque (para carpeta: "aqui"); nada = la raíz
//
//   → { ok, errores, avisos, de: "cosas" | "registros", filas: [{ id, nodo | registro, cosa, conectadas }] }
//     cosa        lo que lee una fórmula: calcular(receta.calcular, filas.map((f) => f.cosa), { hoy })
//     conectadas  [{ relacion, sentido: "sale" | "entra", id, titulo, categoria }] — en un registro, su nodo
//                 (relacion "nodo") y su otro (relacion "otro": la categoría de un gasto, la cuenta destino…)
//     errores     la consulta no se pudo hacer (receta mala, carpeta que ya no está, falta hoy): filas vacía
//     avisos      se hizo, pero ojo (una categoría que no tienes, registros que no se trajeron)
//
// Qué hace cada parte de «datos», en este orden:
//   carpeta      el id de una carpeta, o «aqui». Sin carpeta: desde la raíz (todo el centro).
//   profundidad  «directo» (lo que está justo adentro) o «todo» (a cualquier profundidad; es lo de siempre).
//   solo         «carpetas» o «archivos», con la regla de archivos.js: es carpeta lo que su tipo dice que
//                contiene cosas, o lo que ya tiene algo adentro. Solo para cosas. Paso 259: o «esta», la carpeta
//                misma, sin lo de adentro (la cabecera y las notas de una subpágina).
//   categoria    la clave de su tipo (tarea, planta…). En registros, la del nodo del registro.
//   periodo      hoy · semana (lunes a domingo) · mes · año · desde_hoy (de hoy en adelante) · todo · { desde, hasta }, contra su Fecha. Lo que no
//                tiene fecha no entra. Un evento que se repite entra si ocurre algún día del período.
//   filtro       todas las condiciones a la vez, contra los campos de la cosa (los mismos que lee prop()):
//                es, no_es (como = y ≠ de las fórmulas: sin mayúsculas ni tildes; un día calza con una fecha con hora de ese día), mayor, menor (números),
//                desde, hasta (días, incluidos), contiene (texto, o una lista que tenga ese valor), vacio, con_valor, ultimo (paso 259: el valor más reciente).
// El orden es el de Archivos: la Bandeja primero, después por categoría, el orden que elegiste y el nombre, y lo
// de adentro debajo de su carpeta. Los registros, del más viejo al más nuevo (como los trae base.js).

import { validarReceta } from "./receta.js";
import { cosaDe, diaDe, igual } from "./formulas.js";
import { ocurreEl } from "./fechas.js";

// ---------- Ayudas ----------
const plano = (t) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const NUMERO_TEXTO = /^\s*-?\d+([.,]\d+)?\s*$/;
const DIA = /^\d{4}-\d{2}-\d{2}$/;
const msDe = (d) => Date.parse(d + "T00:00:00Z");
const masDias = (d, n) => new Date(msDe(d) + n * 864e5).toISOString().slice(0, 10);
const esLista = Array.isArray;
// Un campo de la cosa, tal cual (una lista también): el nombre exacto o, si no, sin tildes ni mayúsculas (como prop()).
function campo(cosa, nombre) {
  if (Object.hasOwn(cosa, nombre)) return cosa[nombre];
  const buscado = plano(nombre.trim());
  for (const k of Object.keys(cosa)) if (plano(k.trim()) === buscado) return cosa[k];
  return undefined;
}
const vacio = (v) => v === undefined || v === null || v === "" || (esLista(v) && v.length === 0);
const numeroDe = (v) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && NUMERO_TEXTO.test(v) ? Number(v.replace(",", ".")) : null);
// Lo que se compara con =: número, texto, sí/no o nada (como en las fórmulas). Una lista se mira elemento por elemento.
const simple = (v) => (v === undefined || v === "" ? null : typeof v === "number" || typeof v === "string" || typeof v === "boolean" ? v : null);

// ---------- La fuente, lista para buscar ----------
// Se arma una vez por cada carga de datos (base.js reemplaza los arreglos al recargar), como el cache de archivos.js.
const preparadas = new WeakMap();
function preparar(fuente) {
  const nodos = esLista(fuente.nodos) ? fuente.nodos : [];
  const todos = esLista(fuente.todos) ? fuente.todos : nodos;
  const conexiones = esLista(fuente.conexiones) ? fuente.conexiones : [];
  const deTipos = fuente.tipo instanceof Map ? fuente.tipo : fuente.tipos; // el Map de base.js, o la lista de tipos
  const guardada = preparadas.get(nodos);
  if (guardada && guardada.todos === todos && guardada.conexiones === conexiones && guardada.deTipos === deTipos && guardada.deFuente === fuente.padre) return guardada;
  const lista = deTipos instanceof Map ? [...deTipos.values()] : esLista(deTipos) ? deTipos : [];

  const tipo = new Map(lista.filter((t) => t && typeof t.clave === "string").map((t) => [t.clave, t]));
  const porId = new Map(todos.map((n) => [n.id, n]));
  for (const n of nodos) if (!porId.has(n.id)) porId.set(n.id, n);
  // La carpeta de cada uno: datos.padre de base.js si viene (ahí se ve al tiro algo recién movido, como en Archivos),
  // o si no su padre_id, si esa carpeta se ve (si no, queda en la raíz, como en base.js).
  const padre = fuente.padre instanceof Map ? fuente.padre : new Map([...porId.values()].filter((n) => porId.has(n.padre_id)).map((n) => [n.id, n.padre_id]));
  const hijos = new Map();
  for (const n of nodos) {
    const p = padre.get(n.id) ?? null;
    if (!hijos.has(p)) hijos.set(p, []);
    hijos.get(p).push(n);
  }
  const tipoDe = (n) => tipo.get(n.tipos?.clave);
  const esBandeja = (n) => n.tipos?.clave === "area" && n.titulo === "Bandeja" && !padre.has(n.id);
  const porOrden = (a, b) => (a.orden ?? Infinity) - (b.orden ?? Infinity) || String(a.titulo ?? "").localeCompare(String(b.titulo ?? ""), "es");
  const enOrden = (a, b) => esBandeja(b) - esBandeja(a) || (tipoDe(a)?.orden ?? 999) - (tipoDe(b)?.orden ?? 999) || porOrden(a, b);
  for (const l of hijos.values()) l.sort(enOrden);
  // Las conexiones de cada nodo, hacia los dos lados.
  const conectadas = new Map();
  const sumar = (id, c) => { if (!conectadas.has(id)) conectadas.set(id, []); conectadas.get(id).push(c); };
  for (const c of conexiones) {
    const o = porId.get(c?.origen_id), d = porId.get(c?.destino_id);
    if (!o || !d) continue; // apunta a algo archivado o que no ves
    sumar(o.id, { relacion: c.relacion, sentido: "sale", id: d.id, titulo: d.titulo ?? null, categoria: d.tipos?.clave ?? null });
    sumar(d.id, { relacion: c.relacion, sentido: "entra", id: o.id, titulo: o.titulo ?? null, categoria: o.tipos?.clave ?? null });
  }
  const p = { todos, conexiones, deTipos, deFuente: fuente.padre, tipo, porId, padre, hijos, conectadas, tipoDe };
  preparadas.set(nodos, p);
  return p;
}
const hijosDe = (p, id) => p.hijos.get(id) ?? [];
// Todo lo de adentro, a cualquier profundidad, cada carpeta seguida de lo suyo (todoDentro de archivos.js).
// «vistos» cuida de un árbol roto (una carpeta dentro de sí misma): no se da vueltas para siempre.
function todoDentro(p, id, vistos = new Set()) {
  const r = [];
  for (const n of hijosDe(p, id)) {
    if (vistos.has(n.id)) continue;
    vistos.add(n.id);
    r.push(n, ...todoDentro(p, n.id, vistos));
  }
  return r;
}
// Regla de archivos.js (esCarpeta): su tipo tiene «contiene», o ya tiene algo adentro.
const esCarpeta = (p, n) => !!p.tipoDe(n)?.contiene || hijosDe(p, n.id).length > 0;

// ---------- El período ----------
// [desde, hasta] (días incluidos; null = sin límite), o null si no hay período.
function rango(periodo, hoy) {
  if (periodo === undefined || periodo === "todo") return null;
  if (typeof periodo === "object") return [periodo.desde ?? null, periodo.hasta ?? null];
  const [a, m] = hoy.split("-").map(Number);
  if (periodo === "hoy") return [hoy, hoy];
  if (periodo === "desde_hoy") return [hoy, null]; // paso 258: lo que viene (de hoy en adelante, sin fin)
  if (periodo === "semana") { const lunes = masDias(hoy, -((new Date(msDe(hoy)).getUTCDay() + 6) % 7)); return [lunes, masDias(lunes, 6)]; }
  if (periodo === "mes") return [`${hoy.slice(0, 7)}-01`, new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10)];
  return [`${a}-01-01`, `${a}-12-31`]; // año
}
const dentro = (d, [desde, hasta]) => (desde === null || d >= desde) && (hasta === null || d <= hasta);
// Un evento que se repite (props.repite, migración 0011) entra si ocurre algún día del período. Se miran a lo más
// cuatro años de días: cualquier regla vuelve a caer dentro de ese tramo (hasta «Cada año» de un 29 de febrero).
function ocurreEnRango(primero, props, [desde, hasta]) {
  let d = desde === null || desde < primero ? primero : desde;
  const fin = props?.repite_hasta && (hasta === null || props.repite_hasta < hasta) ? props.repite_hasta : hasta;
  for (let i = 0; i < 1462 && (fin === null || d <= fin); i++, d = masDias(d, 1)) if (ocurreEl(primero, props, d)) return true;
  return false;
}

// ---------- El filtro ----------
// ¿La cosa cumple la condición { campo, op, valor }? (receta.js ya revisó que estén bien escritas)
function cumple(cosa, { campo: nombre, op, valor }) {
  const v = campo(cosa, nombre);
  if (op === "vacio") return vacio(v);
  if (op === "con_valor") return !vacio(v);
  const vs = esLista(v) ? v : [v]; // en una lista (varias opciones), basta con una
  const alguno = (f) => vs.some((x) => !vacio(x) && f(x));
  switch (op) {
    // Un día («2026-12-08») también calza con una fecha con hora de ese día en Chile (la Fecha de una cosa viene con hora).
    case "es": return vacio(v) ? simple(valor) === null : alguno((x) => igual(simple(x), simple(valor)) || (DIA.test(String(valor)) && diaDe(x) === valor));
    case "no_es": return !cumple(cosa, { campo: nombre, op: "es", valor });
    case "mayor": return alguno((x) => numeroDe(x) !== null && numeroDe(x) > valor);
    case "menor": return alguno((x) => numeroDe(x) !== null && numeroDe(x) < valor);
    case "desde": return alguno((x) => { const d = diaDe(x); return !!d && d >= valor; });
    case "hasta": return alguno((x) => { const d = diaDe(x); return !!d && d <= valor; });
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
const mas = (a, b) => (numeroDe(a) !== null && numeroDe(b) !== null ? numeroDe(a) > numeroDe(b) : String(a).localeCompare(String(b), "es", { numeric: true }) > 0);
// Para que las vistas de fábrica elijan «el último» igual que el filtro (vista-carpeta.js, lasUltimas).
export { mas as esMayorQue };
// Paso 261: lo que resumen.js (las propiedades de resumen de una categoría) necesita para juntar lo de una carpeta con
// lo mismo que ve consultar: la fuente preparada, lo de adentro, un campo por su nombre, una condición del filtro y la
// cosa de un registro.
export { preparar, todoDentro, cumple, cosaDeRegistro, numeroDe, campo as campoDe };
function alUltimo(filas, filtro) {
  let quedan = filas;
  for (const { campo: nombre } of filtro.filter((c) => c.op === "ultimo")) {
    const valor = (f) => { const v = simple(campo(f.cosa, nombre)); return typeof v === "boolean" ? null : v; };
    const vs = quedan.map(valor).filter((v) => v !== null);
    if (!vs.length) return [];
    const mayor = vs.reduce((a, b) => (mas(b, a) ? b : a));
    quedan = quedan.filter((f) => valor(f) !== null && igual(valor(f), mayor));
  }
  return quedan;
}

// ---------- La cosa de un registro ----------
// Lo que lee una fórmula de un registro: sus columnas con nombre, el nombre de su nodo y de su otro, y sus props.
function cosaDeRegistro(r, p) {
  const cosa = Object.create(null);
  const props = r.props && typeof r.props === "object" && !esLista(r.props) ? r.props : {};
  for (const k of Object.keys(props)) cosa[k] = props[k];
  const nombre = (id) => (id ? p.porId.get(id)?.titulo ?? null : null);
  for (const [k, x] of [["Título", r.titulo], ["Valor", r.valor], ["Unidad", r.unidad], ["Fecha", r.fecha], ["Clase", r.clase],
    ["Nodo", nombre(r.nodo_id)], ["Otro", nombre(r.otro_id)]]) if (cosa[k] == null) cosa[k] = x ?? null;
  return cosa;
}
function conectadasDeRegistro(r, p) {
  return [["nodo", r.nodo_id], ["otro", r.otro_id]].flatMap(([relacion, id]) => {
    const n = id && p.porId.get(id);
    return n ? [{ relacion, sentido: "sale", id: n.id, titulo: n.titulo ?? null, categoria: n.tipos?.clave ?? null }] : [];
  });
}

// ---------- Consultar ----------
const mal = (errores) => ({ ok: false, errores, avisos: [], de: null, filas: [] });
export function consultar(datos, fuente, { hoy, aqui } = {}) {
  const v = validarReceta({ datos, como: "lista" }); // revisa «datos» con la misma lista cerrada y topes de la receta
  if (!v.ok) return mal(v.errores);
  if (!fuente || typeof fuente !== "object") return mal(["No hay datos cargados para consultar."]);
  const de = datos.de ?? "cosas";
  if (typeof datos.periodo === "string" && datos.periodo !== "todo" && (typeof hoy !== "string" || diaDe(hoy) !== hoy))
    return mal([`Para el período «${datos.periodo}» falta saber qué día es hoy.`]);
  const periodo = rango(datos.periodo, hoy);
  if (de === "registros" && datos.solo !== undefined) return mal(["«datos.solo» es para cosas, no para registros."]);

  const p = preparar(fuente), avisos = [];
  // Desde dónde se busca: la raíz, la carpeta abierta («aqui») o una carpeta por su id.
  let desde = null;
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
  const universo = esta ? (desde === null || !p.porId.has(desde) ? [] : [p.porId.get(desde)]) : directo ? hijosDe(p, desde) : todoDentro(p, desde);
  if (datos.categoria !== undefined && p.tipo.size && !p.tipo.has(datos.categoria)) avisos.push(`No tienes la categoría «${datos.categoria}».`);
  const filtro = datos.filtro ?? [];

  if (de === "cosas") {
    const filas = [];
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
  const traidos = fuente.registrosDesde, completas = esLista(fuente.registrosDeSiempre) ? fuente.registrosDeSiempre : [];
  if (typeof traidos === "string" && !completas.includes(datos.clase) && (!periodo || periodo[0] === null || periodo[0] < traidos))
    avisos.push(`Solo están los registros de «${datos.clase}» desde el ${traidos}; los de antes no se cargaron.`);
  const filas = [];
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
