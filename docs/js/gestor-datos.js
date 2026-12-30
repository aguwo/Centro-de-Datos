// Paso 328: lo que muestra el gestor de planes y sesiones a pantalla completa (gestor.js). Funciones puras, con pruebas
// (tests/gestor-datos.test.mjs). Una «sesión» es el área.tema de Claude Code con sus encargos, del más nuevo al más viejo.
import { repartir, leerAvance } from "./avance-datos.js";
import { clave } from "./plan-datos.js";
import { puedeFaltarUnir } from "./abiertos.js";

export const nombreDePlan = (titulo = "") => titulo.replace(/^plan \d{4}-\d{2}-\d{2}\s*:?\s*/i, "") || "El plan";
export const claveDeSesion = (e) => e.sesion || e.id;
const fecha = (e) => e.hasta ?? e.desde ?? "";
const ORDEN = ["espera", "fallo", "perdido", "curso", "duda", "listo"];

export function sesionesDe(encargos) {
  const van = new Map();
  for (const e of [...encargos].sort((a, b) => fecha(b).localeCompare(fecha(a)))) {
    const k = claveDeSesion(e), s = van.get(k) ?? { clave: k, encargos: [] };
    s.encargos.push(e);
    van.set(k, s);
  }
  // La que espera tu «sí» o está trabajando manda sobre la fecha: es lo que pasa ahora en esa sesión.
  return [...van.values()].map((s) => {
    const ahora = s.encargos.find((e) => e.estado === "espera") ?? s.encargos.find((e) => e.estado === "curso") ?? s.encargos.find((e) => e.estado === "duda") ?? s.encargos[0];
    return { ...s, ultimo: ahora, estado: ahora.estado, hasta: fecha(s.encargos[0]) };
  }).sort((a, b) => ORDEN.indexOf(a.estado) - ORDEN.indexOf(b.estado) || b.hasta.localeCompare(a.hasta));
}

// «area.tema» → el área, para la línea chica, y el tema como título (el título viejo «Web - menu» la repetía). Las de un
// plan («plan-1a2b3c4d.paso-3») son un código: no se muestran.
export function partesDeSesion(claveSesion, titulo) {
  const m = /^([a-z0-9-]+)\.[a-z0-9-]+$/.exec(claveSesion);
  if (!m || /^plan-[0-9a-f]{6,}$/.test(m[1])) return { area: "", tema: titulo };
  const area = m[1].charAt(0).toUpperCase() + m[1].slice(1), sin = titulo.replace(new RegExp(`^${area}\\s+-\\s+`, "i"), "");
  return { area, tema: sin.charAt(0).toUpperCase() + sin.slice(1) };
}

// Como los anota el cerebro (avance.mjs): del más viejo al más nuevo, porque el último es el que manda.
export const idsEnOrden = (s) => s.encargos.map((e) => e.id).reverse().join(", ");

// Dónde está cada encargo: Map id → { plan, paso } (paso null: del plan, sin paso). planes: { id, pasos, contenido }, del más
// nuevo al más antiguo; gana el primero que lo nombra.
export function lugaresDe(planes, encargos) {
  const van = new Map();
  for (const p of planes) {
    const { porPaso, sueltos } = repartir(p.id, p.pasos, leerAvance(p.contenido), encargos);
    porPaso.forEach((lista, i) => { for (const e of lista) if (!van.get(e.id)?.paso) van.set(e.id, { plan: p.id, paso: i + 1 }); });
    for (const e of sueltos) if (!van.has(e.id)) van.set(e.id, { plan: p.id, paso: null });
  }
  return van;
}
export const lugarDeSesion = (s, lugares) => [s.ultimo, ...s.encargos].map((e) => lugares.get(e.id)).find(Boolean) ?? null;

// El PR que falta unir en una sesión suelta (las de un plan lo dicen en su paso). A la semana deja de avisar.
export function prPorUnir(s, lugares, unidos = new Set(), ahora = Date.now()) {
  const e = s.ultimo;
  if (e.estado !== "listo" || lugarDeSesion(s, lugares) || ahora - Date.parse(fecha(e)) >= 7 * 24 * 3600e3) return null;
  return (e.prs ?? []).find((n) => !unidos.has(n) && puedeFaltarUnir(n, Date.parse(fecha(e)))) ?? null;
}

// Ctrl K: planes, pasos y sesiones que tienen todas las palabras, sin importar tildes.
export function buscarEn(texto, { planes, sesiones, titulo }, tope = 12) {
  const palabras = clave(texto).split(" ").filter(Boolean);
  const todo = [
    ...planes.map((p) => ({ tipo: "plan", que: nombreDePlan(p.titulo), dice: "Plan", plan: p.id })),
    ...sesiones.map((s) => ({ tipo: "sesion", que: titulo(s), dice: "Sesión", sesion: s.clave })),
    ...planes.flatMap((p) => p.pasos.map((x, i) => ({ tipo: "paso", que: x, dice: `Paso ${i + 1} de ${nombreDePlan(p.titulo)}`, plan: p.id, paso: i + 1 }))),
  ];
  return todo.filter((x) => { const k = clave(`${x.que} ${x.dice} ${x.sesion ?? ""}`); return palabras.every((w) => k.includes(w)); }).slice(0, tope);
}

// Sumar una línea al final de una sección «## Título» (la crea si no está), sin tocar lo demás.
export function sumarEnSeccion(contenido, titulo, linea) {
  const r = String(contenido ?? "").trimEnd().split("\n"), es = (l) => /^\s{0,3}#{1,6}\s+/.test(l);
  const desde = r.findIndex((l) => es(l) && clave(l) === clave(titulo));
  if (desde < 0) return [...r, "", `## ${titulo}`, linea].join("\n");
  let fin = r.findIndex((l, i) => i > desde && es(l));
  if (fin < 0) fin = r.length;
  while (fin > desde + 1 && !r[fin - 1].trim()) fin--;
  r.splice(fin, 0, linea);
  return r.join("\n");
}

// Paso 7: el cupo, como se muestra. Pasada la hora en que se renueva, el número de antes ya no se dice. La semana solo
// aparece cuando va alta. ahora en milisegundos; `renueva` y `visto` vienen en segundos.
export const SEMANA_ALTA = 80, MEDIDA_VIEJA = 30 * 60e3;
const hora = (ms) => new Date(ms).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const dia = (ms, ahora) => (new Date(ms).toDateString() === new Date(ahora).toDateString() ? "" : `el ${new Date(ms).toLocaleDateString("es-CL", { weekday: "long" })} `);
export function cupoParaVer(cupo, trabajando = 0, ahora = Date.now()) {
  const vale = (c) => (c && c.renueva * 1000 > ahora ? c : null);
  const cinco = vale(cupo?.cinco), semana = vale(cupo?.semana), alta = semana && semana.usado >= SEMANA_ALTA ? semana : null;
  if (!cinco && !alta) return null;
  const cuando = (c) => `${dia(c.renueva * 1000, ahora)}a las ${hora(c.renueva * 1000)}`;
  const viejo = cupo.visto * 1000 < ahora - MEDIDA_VIEJA ? `Medido ${dia(cupo.visto * 1000, ahora)}a las ${hora(cupo.visto * 1000)}.` : "";
  return {
    nombre: cinco ? "Cupo de 5 horas" : "Cupo de la semana", usado: (cinco ?? alta).usado,
    dice: [`Se renueva ${cuando(cinco ?? alta)}.`, trabajando ? (trabajando === 1 ? "Una sesión trabajando." : `${trabajando} sesiones trabajando.`) : "", viejo].filter(Boolean).join(" "),
    semana: cinco && alta ? `De la semana vas en ${alta.usado} %. Se renueva ${cuando(alta)}.` : "",
  };
}
