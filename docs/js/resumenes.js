// Paso 250 (Fase 1, B2): las cuentas de los bloques número, anillo y gráfico, y de las columnas de relación de la
// tabla (lo de adentro y lo conectado, con su resumen). Sin DOM: el dibujo está en vista-cifras.js y vista-tabla.js.
//
// Una cifra es { que, campo }. Un gráfico es { tipo: barras | tiempo | dona, por, que: cuantos | total, campo }.
// Una columna de relación es { id, de: "adentro" | "<relación>" | "entra:<relación>", categoria?, que, campo? }.
import { calcular, cosaDe, diaDe } from "./formulas.js";
import { agrupar, numeroLegible, valorEn, esDeResumen } from "./tabla.js";

// ---------- El tamaño ----------
// Cuántos de los 4 espacios de la cuadrícula ocupa un bloque (ancho 1–4) y cuántas filas (alto 1–3, paso 251): el suyo
// si lo elegiste, o el de su forma. Tabla, tablero y calendario necesitan al menos 2 × 2: más chicos no se leen.
const DE_SIEMPRE = { numero: 1, anillo: 1, grafico: 2, notas: 2 };
const ALTO_DE_SIEMPRE = { numero: 1, anillo: 1, tabla: 3, tablero: 3, calendario: 3 };
export const MINIMO = { tabla: 2, tablero: 2, calendario: 2 };
export const anchoDe = (s) => Math.max(s.ancho ?? DE_SIEMPRE[s.como] ?? 4, MINIMO[s.como] ?? 1);
export const altoDe = (s) => Math.max(s.alto ?? ALTO_DE_SIEMPRE[s.como] ?? 2, MINIMO[s.como] ?? 1);

// ---------- Las cifras ----------
export const QUE = ["cuantos", "hecho", "total", "promedio", "min", "max", "porcentaje", "dias_que_faltan"];
const SOBRE_UN_CAMPO = ["total", "promedio", "min", "max", "porcentaje", "dias_que_faltan"];
export const cifraValida = (c) => !!c && QUE.includes(c.que)
  && (!SOBRE_UN_CAMPO.includes(c.que) || (typeof c.campo === "string" && c.campo.length > 0 && c.campo.length <= 60));

// ¿Tiene sentido preguntarle si está hecha? Si su categoría lleva Estado, o ya tiene uno.
const conEstado = (n, tipoDe) => !!n.estado || !!tipoDe(n.tipos?.clave)?.propiedades?.some((p) => p.clave === "estado" && !p.oculta);
export const hechas = (cosas, tipoDe) => {
  const de = cosas.filter((n) => conEstado(n, tipoDe));
  return { hechas: de.filter((n) => n.estado === "Hecho").length, de: de.length };
};
const numeros = (cosas, campo) => cosas.map((n) => valorEn(n, campo))
  // Un texto con coma también es número («2,5», puede llegar por una IA), como en formulas.js.
  .map((v) => (typeof v === "number" ? v : typeof v === "string" && /^\s*-?\d+([.,]\d+)?\s*$/.test(v) ? Number(v.replace(",", ".")) : NaN)).filter(Number.isFinite);

// El número de una cifra, o null si no hay con qué calcularlo.
export function medir({ que, campo }, cosas, tipoDe, hoy) {
  if (que === "cuantos") return cosas.length;
  if (que === "hecho") {
    const r = hechas(cosas, tipoDe);
    return r.de ? (100 * r.hechas) / r.de : null;
  }
  const nums = numeros(cosas, campo);
  if (que === "min") return nums.length ? Math.min(...nums) : null;
  if (que === "max") return nums.length ? Math.max(...nums) : null;
  if (que === "total") return nums.reduce((a, b) => a + b, 0);
  if (que === "promedio") return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
  const leidas = cosas.map((n) => cosaDe(n, tipoDe(n.tipos?.clave)?.propiedades));
  return calcular({ que, campo }, leidas, { hoy }).junto;
}
export const esPorcentaje = (que) => que === "hecho" || que === "porcentaje";
export function cifraLegible(que, valor) {
  if (valor === null) return "—";
  if (esPorcentaje(que)) return `${Math.round(valor)} %`;
  if (que === "dias_que_faltan") return valor === 0 ? "hoy" : valor === 1 ? "1 día" : `${numeroLegible(valor)} días`;
  return numeroLegible(valor);
}
const NOMBRE = { total: "Total", promedio: "Promedio", min: "Mínimo", max: "Máximo", porcentaje: "Porcentaje", dias_que_faltan: "Faltan para" };
export function nombreDeCifra({ que, campo }, cols) {
  if (que === "cuantos") return "Cuántas hay";
  if (que === "hecho") return "% Hecho";
  return `${NOMBRE[que]}: ${cols.find((c) => c.clave === campo)?.nombre ?? campo}`;
}
// Lo que se puede elegir con estas cosas y sus columnas (tabla.js columnasDe).
export function cifrasDe(cosas, cols, tipoDe) {
  // Paso 261: los resúmenes de la categoría (nota, asistencia…) también se pueden promediar, sumar o comparar.
  const de = (tipo, ques) => cols.filter((c) => (!c.clave.startsWith("_") || (esDeResumen(c.clave) && c.resumen?.que !== "proxima")) && tipo.includes(c.tipo)).flatMap((c) => ques.map((que) => ({ que, campo: c.clave })));
  return [{ que: "cuantos" }, ...(cosas.some((n) => conEstado(n, tipoDe)) ? [{ que: "hecho" }] : []),
    ...de(["numero"], ["total", "promedio", "min", "max"]), ...de(["booleano"], ["porcentaje"]), ...de(["fecha", "fecha_hora"], ["dias_que_faltan"])];
}
// La que muestra un bloque: la elegida; si no, la del chip «Calcular» que ya tenía; si no, la de su tipo. El anillo
// solo puede mostrar porcentajes: sin Estado ni sí/no, no hay ninguna (null).
export function cifraDe(s, cosas, cols, tipoDe) {
  const sirve = (c) => cifraValida(c) && (s.como !== "anillo" || esPorcentaje(c.que));
  if (sirve(s.cifra)) return { que: s.cifra.que, campo: s.cifra.campo };
  if (sirve(s.calculo)) return { que: s.calculo.que, campo: s.calculo.campo };
  if (s.como !== "anillo") return { que: "cuantos" };
  return cifrasDe(cosas, cols, tipoDe).find((c) => esPorcentaje(c.que)) ?? null;
}

// ---------- El gráfico ----------
export const TIPOS_DE_GRAFICO = { barras: "Barras por columna", tiempo: "Barras en el tiempo", dona: "Dona" };
export const POR_TIEMPO = { mes: "Por mes", semana: "Por semana" };
const SE_REPARTE = ["estado", "seleccion", "booleano"];
// Por qué columna se puede repartir.
export const columnasParaRepartir = (cols) => cols.filter((c) => c.clave === "_categoria" || SE_REPARTE.includes(c.tipo)
  || (c.tipo === "texto" && !c.clave.startsWith("_")));
// Con una sola categoría no hay columna «Categoría»: se agrega para que siempre haya por dónde repartir.
const CATEGORIA = { clave: "_categoria", nombre: "Categoría", tipo: "texto" };
// Lo elegido, completado con lo de siempre.
export function graficoDe(s, cols) {
  const g = s.grafico ?? {};
  const tipo = Object.hasOwn(TIPOS_DE_GRAFICO, g.tipo) ? g.tipo : "barras";
  const suma = g.que === "total" && cols.some((c) => c.clave === g.campo && c.tipo === "numero");
  const base = { tipo, que: suma ? "total" : "cuantos", campo: suma ? g.campo : undefined };
  if (tipo === "tiempo") return { ...base, por: Object.hasOwn(POR_TIEMPO, g.por) ? g.por : "mes" };
  const posibles = columnasParaRepartir(cols);
  const col = posibles.find((c) => c.clave === g.por) ?? posibles.find((c) => c.tipo === "estado")
    ?? posibles.find((c) => c.tipo === "seleccion") ?? posibles.find((c) => c.clave === "_categoria") ?? CATEGORIA;
  return { ...base, por: col.clave, col };
}
const valorDeGrupo = (xs, { que, campo }) => (que === "total" ? medir({ que, campo }, xs) : xs.length);

// [{ nombre, valor, lugar }] en el orden de la columna. lugar es el de la columna con TODAS las cosas (sin filtro):
// así un color sigue a su grupo aunque el filtro saque a otros.
export function porColumna(cosas, todas, g) {
  const lugares = new Map(agrupar(todas.length ? todas : cosas, g.col).map(([nombre], i) => [nombre, i]));
  return agrupar(cosas, g.col).map(([nombre, xs]) => ({ nombre, valor: valorDeGrupo(xs, g), lugar: lugares.get(nombre) ?? lugares.size }));
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const enUTC = (d) => new Date(d + "T00:00:00Z");
const iso = (f) => f.toISOString().slice(0, 10);
const inicioDe = (d, por) => (por === "mes" ? d.slice(0, 7) + "-01" : iso(new Date(enUTC(d).getTime() - ((enUTC(d).getUTCDay() + 6) % 7) * 864e5)));
function corrido(d, por, n) {
  const f = enUTC(d);
  if (por === "mes") f.setUTCMonth(f.getUTCMonth() + n);
  else f.setUTCDate(f.getUTCDate() + 7 * n);
  return iso(f);
}
export const TRAMOS = 12;
// Una barra por mes o semana según la Fecha, seguidas (las vacías también), a lo más las últimas 12.
export function enElTiempo(cosas, g) {
  const conFecha = cosas.map((n) => [n, diaDe(n.fecha)]).filter(([, d]) => d);
  const sinFecha = cosas.length - conFecha.length;
  if (!conFecha.length) return { barras: [], sinFecha, antes: 0 };
  const grupos = Map.groupBy(conFecha, ([, d]) => inicioDe(d, g.por));
  const llaves = [...grupos.keys()].sort(), ultimo = llaves.at(-1);
  let d = corrido(ultimo, g.por, -(TRAMOS - 1));
  if (d < llaves[0]) d = llaves[0];
  const antes = llaves.filter((k) => k < d).reduce((n, k) => n + grupos.get(k).length, 0);
  const barras = [];
  for (; d <= ultimo; d = corrido(d, g.por, 1)) {
    const [a, m, dd] = d.split("-").map(Number);
    barras.push({ nombre: g.por === "mes" ? `${MESES[m - 1]} ${String(a).slice(2)}` : `${dd} ${MESES[m - 1]}`,
      valor: valorDeGrupo((grupos.get(d) ?? []).map(([n]) => n), g) });
  }
  return { barras, sinFecha, antes };
}

// ---------- Las columnas de relación ----------
// Cómo se llama una conexión mirada desde la cosa: la que sale de ella y la que le llega.
const SALE = { relacionado_con: "Relacionadas", bloqueado_por: "Bloqueada por", depende_de: "Depende de", aporta_a: "Aporta a",
  trata_sobre: "Trata sobre", usa: "Usa", sigue_a: "Va después de", inspirado_en: "Se inspira en" };
const ENTRA = { bloqueado_por: "Bloquea a", depende_de: "Dependen de ella", aporta_a: "Le aportan", trata_sobre: "Tratan sobre ella",
  usa: "La usan", sigue_a: "Van antes", inspirado_en: "Inspiró a" };
const SIN_LADO = "relacionado_con"; // se lee igual hacia los dos lados
const partes = (de) => (de.startsWith("entra:") ? { relacion: de.slice(6), entra: true } : { relacion: de, entra: false });
export function nombreDeRelacion({ de, categoria }, nombreDeTipo = (c) => c) {
  if (de === "adentro") return categoria ? `Adentro: ${nombreDeTipo(categoria)}` : "Adentro";
  const { relacion, entra } = partes(de), propio = relacion.replaceAll("_", " ");
  return (entra ? ENTRA[relacion] ?? `← ${propio}` : SALE[relacion] ?? propio[0].toUpperCase() + propio.slice(1));
}
// Lo relacionado con una cosa. de = { dentro(id): todo lo de adentro, conexiones, nodo(id) }.
export function relacionadas(n, { de, categoria }, { dentro, conexiones, nodo }) {
  if (de === "adentro") return dentro(n.id).filter((x) => !categoria || x.tipos?.clave === categoria);
  const { relacion, entra } = partes(de), ids = new Set();
  for (const c of conexiones) {
    if (c.relacion !== relacion) continue;
    if (c.origen_id === n.id && (!entra || relacion === SIN_LADO)) ids.add(c.destino_id);
    if (c.destino_id === n.id && (entra || relacion === SIN_LADO)) ids.add(c.origen_id);
  }
  return [...ids].map(nodo).filter(Boolean);
}
// Las relaciones que estas cosas tienen: [{ de, categoria? }].
export function relacionesDe(cosas, { dentro, conexiones }) {
  const ids = new Set(cosas.map((n) => n.id));
  const categorias = [...new Set(cosas.flatMap((n) => dentro(n.id)).map((x) => x.tipos?.clave))];
  const conectadas = new Set();
  for (const c of conexiones) {
    if (ids.has(c.origen_id)) conectadas.add(c.relacion);
    if (ids.has(c.destino_id)) conectadas.add(c.relacion === SIN_LADO ? c.relacion : "entra:" + c.relacion);
  }
  return [...categorias.map((categoria) => ({ de: "adentro", categoria })), ...(categorias.length > 1 ? [{ de: "adentro" }] : []),
    ...[...conectadas].map((de) => ({ de }))];
}
// La columna de la tabla (tabla.js): con su valor por cosa, para ordenar y agrupar como las demás.
export function columnaDeRelacion(rel, cosas, fuente, tipoDe, hoy) {
  const suyas = new Map(cosas.map((n) => [n.id, relacionadas(n, rel, fuente)]));
  const campos = [...new Set([...suyas.values()].flat().map((x) => x.tipos?.clave))]
    .flatMap((c) => tipoDe(c)?.propiedades ?? []).filter((p) => !p.oculta && p.tipo === "numero");
  const nombreDeCampo = (clave) => campos.find((p) => p.clave === clave)?.nombre ?? clave;
  const nombres = (n) => suyas.get(n.id).map((x) => x.titulo).join(", ");
  const que = rel.que === "nombres" || !cifraValida(rel) ? "nombres" : rel.que;
  const valor = (n) => {
    if (que === "nombres") return nombres(n);
    // Sin nada relacionado no hay resumen que dar (0 solo al contar).
    return suyas.get(n.id).length || que === "cuantos" ? medir(rel, suyas.get(n.id), tipoDe, hoy) : null;
  };
  const resumen = que === "nombres" ? "" : que === "cuantos" ? "cuántas" : que === "hecho" ? "% hecho"
    : `${NOMBRE[que].toLowerCase()} ${nombreDeCampo(rel.campo)}`;
  const base = nombreDeRelacion(rel, (c) => tipoDe(c)?.nombre ?? c);
  return { clave: "_rel" + rel.id, nombre: resumen ? `${base} · ${resumen}` : base, tipo: que === "nombres" ? "texto" : "numero",
    rel, que, valor, suyas: (n) => suyas.get(n.id), campos: campos.map((p) => ({ clave: p.clave, nombre: p.nombre })) };
}
// Los resúmenes que se pueden elegir en una columna de relación: [{ que, campo, nombre }].
export function resumenesDe(col, cosas, tipoDe) {
  const hay = cosas.flatMap(col.suyas);
  return [{ que: "nombres", nombre: "Los nombres" }, { que: "cuantos", nombre: "Cuántas" },
    ...(hay.some((n) => conEstado(n, tipoDe)) ? [{ que: "hecho", nombre: "% Hecho" }] : []),
    ...col.campos.flatMap((p) => ["total", "promedio", "min", "max"].map((que) => ({ que, campo: p.clave, nombre: `${NOMBRE[que]}: ${p.nombre}` })))];
}
// Una columna nueva: lo de adentro de una categoría con Estado parte en % hecho; el resto de lo de adentro, contando.
export function relacionNueva({ de, categoria }, actuales, tipoDe) {
  const id = Math.max(0, ...actuales.map((r) => r.id)) + 1;
  const hecho = categoria && tipoDe(categoria)?.propiedades?.some((p) => p.clave === "estado" && !p.oculta);
  return { id, de, ...(categoria && { categoria }), que: de !== "adentro" ? "nombres" : hecho ? "hecho" : "cuantos" };
}
