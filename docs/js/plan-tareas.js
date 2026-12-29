// Paso 322: los pasos de un plan aprobado son tareas de su proyecto. En la nota, «## Pasos» solo dice cuáles y en qué orden
// («1. tarea <id>»); el texto es el título de la tarea, y su hito, sus PR y sus encargos van en ella. Aquí se arma con eso la nota
// de siempre (Pasos, Hitos y Avance): lo demás (plan-datos.js, avance-datos.js) la lee como antes. Un plan que todavía es texto
// queda igual. Es la misma lógica del cerebro (tareas.mjs): si cambias una, cambia la otra. Pruebas: tests/plan-tareas.test.mjs.
import { clave } from "./plan-datos.js";

const TITULO = /^\s{0,3}#{1,6}\s+(.*)$/, ITEM = /^(?:\d+[.)]|[-*•])\s+(.*?)\s*$/;
const REF = /^tarea ([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\b/;
const RE = { pasos: /^pasos\b/, hitos: /^hitos?\b/, avance: /^avance\b/, hito: /^hito del plan$/, suAvance: /^avance del plan$/ };
const plano = (t) => String(t ?? "").replace(/[|*`\s]+/g, " ").trim().slice(0, 1000).trim();
const nombre = (c) => clave(/^([^:]{1,30}):/.exec(c)?.[1] ?? "");
const valor = (campos, k) => campos.find((c) => nombre(c) === k)?.replace(/^[^:]*:\s*/, "");
const sin = (campos, ...ks) => campos.filter((c) => !ks.includes(nombre(c)));
const terminado = (campos) => /^(terminad|list|hech|complet)[oa]\b/.test(clave(valor(campos, "estado") ?? ""));

export function seccion(renglones, re) {
  const desde = renglones.findIndex((l) => re.test(clave(TITULO.exec(l)?.[1] ?? "")));
  if (desde < 0) return null;
  const n = renglones.slice(desde + 1).findIndex((l) => TITULO.test(l));
  return { desde, hasta: n < 0 ? renglones.length : desde + 1 + n };
}
export function itemsDe(contenido) {
  const r = String(contenido ?? "").split("\n"), s = seccion(r, RE.pasos);
  if (!s) return [];
  return r.slice(s.desde + 1, s.hasta).flatMap((l, k) => { const m = ITEM.exec(l.replace(/\r$/, "")); return m ? [{ i: s.desde + 1 + k, id: REF.exec(m[1])?.[1] ?? null, texto: m[1] }] : []; });
}
// Las tareas que son pasos de esta nota, en orden.
export const tareasDe = (contenido) => [...new Set(itemsDe(contenido).map((x) => x.id).filter(Boolean))];

export function leerTarea(contenido) {
  const r = String(contenido ?? "").split("\n"), de = (re) => { const s = seccion(r, re); return s ? r.slice(s.desde + 1, s.hasta).flatMap((l) => /^\s*[-*•]\s+(.*?)\s*$/.exec(l)?.[1] ?? []) : []; };
  return { hito: de(RE.hito)[0] ?? null, lineas: de(RE.suAvance).map((l) => l.split("|").map((c) => c.trim()).filter(Boolean)) };
}
// Si está Hecho, el plan le cree; si la reabriste («hecha: sí» y ya no lo está), deja de estar terminada.
function lineasSegun(tarea) {
  const { lineas } = leerTarea(tarea.contenido), ultima = lineas.findLast((c) => valor(c, "estado")) ?? lineas.at(-1), hecho = tarea.estado === "Hecho";
  if (hecho && !(ultima && terminado(ultima))) {
    const cierra = ["estado: terminado", "confirmado: Agustín"];
    return ultima ? lineas.map((c) => (c === ultima ? [...sin(c, "estado", "confirmado", "reabierta"), ...cierra] : c)) : [cierra];
  }
  if (!hecho && ultima && valor(ultima, "hecha")) return lineas.map((c) => (c === ultima ? [...sin(c, "estado", "confirmado", "hecha", "reabierta", "ya hizo"), "estado: falta que confirmes si quedó listo", "reabierta: sí"] : c));
  return lineas;
}

// La tarea de cada paso como queda en la lista (null: el paso es texto): una archivada no cuenta.
export function idsDePasos(contenido, tareas) {
  const vistos = new Set();
  return itemsDe(contenido).filter((x) => !x.id || (tareas.has(x.id) && !vistos.has(x.id) && vistos.add(x.id))).map((x) => x.id);
}
// tareas: Map id → { titulo, estado, contenido }. Una que ya no está (archivada o borrada) deja de ser un paso.
export function componer(contenido, tareas) {
  const nota = String(contenido ?? ""), items = itemsDe(nota);
  if (!items.some((x) => x.id)) return nota;
  const vistos = new Set(), van = items.filter((x) => !x.id || (tareas.has(x.id) && !vistos.has(x.id) && vistos.add(x.id)));
  const num = new Map(van.map((x, k) => [x.i, k])), todos = new Set(items.map((x) => x.i)), hitos = [], avance = [];
  for (const [k, x] of van.entries()) {
    const t = x.id && tareas.get(x.id);
    if (!t) continue;
    const { hito } = leerTarea(t.contenido);
    if (hito) hitos.push(`- Paso ${k + 1}: ${hito}`);
    for (const c of lineasSegun(t)) avance.push(`- ${[`Paso ${k + 1}: ${plano(t.titulo)}`, ...c].join(" | ")}`);
  }
  let va = nota.split("\n").flatMap((l, i) => {
    if (!todos.has(i)) return [l];
    const x = van[num.get(i)];
    return x ? [`${num.get(i) + 1}. ${plano(x.id ? tareas.get(x.id).titulo : x.texto)}`] : [];
  });
  for (const [re, titulo, lineas] of [[RE.hitos, "Hitos", hitos], [RE.avance, "Avance", avance]]) {
    if (!lineas.length) continue;
    const s = seccion(va, re);
    if (s) va.splice(s.desde + 1, 0, ...lineas); else va = [...va.join("\n").trimEnd().split("\n"), "", `## ${titulo}`, ...lineas];
  }
  return va.join("\n");
}

// En un proyecto, las tareas de un plan van plegadas bajo él, en el orden de sus pasos: { planes: [{ plan, tareas }], sueltas }.
// Una que está en dos planes sale una sola vez, en el más nuevo (la fecha va en el título).
export function porPlan(tareas, conexiones, nodo) {
  const de = new Map(), van = new Map();
  for (const c of conexiones) {
    const plan = c.relacion === "paso_de" && nodo.get(c.destino_id);
    if (plan && !plan.archivado && !(de.get(c.origen_id)?.titulo.localeCompare(plan.titulo) >= 0)) de.set(c.origen_id, plan);
  }
  for (const t of tareas) { const p = de.get(t.id); if (p) van.set(p.id, [...(van.get(p.id) ?? []), t]); }
  const planes = [...van].map(([id, suyas]) => {
    const orden = tareasDe(nodo.get(id).contenido), lugar = (t) => (orden.indexOf(t.id) + 1 || Infinity);
    return { plan: nodo.get(id), tareas: suyas.sort((a, b) => lugar(a) - lugar(b)) };
  }).sort((a, b) => b.plan.titulo.localeCompare(a.plan.titulo));
  return { planes, sueltas: tareas.filter((t) => !de.has(t.id)) };
}
