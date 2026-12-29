// Paso 330: editar los pasos de un plan en la web, y marcar uno como hecho. Funciones puras, con pruebas
// (tests/plan-editar.test.mjs). Se trabaja sobre la nota como está escrita, nunca sobre la compuesta: los pasos de un plan
// aprobado son tareas («1. tarea <id>») y en ellas se cambia el texto. Lo que apunta a un número de paso (hitos, avance e
// ideas) lo sigue. Los encargos de un paso quedan nombrados en sus líneas de avance, para que no cambien de paso al moverlo.
import { partirCosas, cosasQueFaltan } from "./cosas.js";
import { itemsDe, leerTarea, seccion } from "./plan-tareas.js";
import { clave } from "./plan-datos.js";
import { leerAvance, pasoDe, repartir } from "./avance-datos.js";

export const HITO_A_MANO = "lo confirmas tú";
const MAX = 1000; // lo que admite el cerebro
const TITULO = /^\s{0,3}#{1,6}\s+(.*)$/;
const VINETA = /^\s*[-*•]\s+/;
const ID = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/g;
export const limpiarPaso = (t) => String(t ?? "").replace(/[|*`\s]+/g, " ").trim().slice(0, MAX).trim();

// Los pasos que se ven, en orden, como los arma componer(): { id (tarea o null), texto, renglones } y los de tareas que ya no están.
function pasosDeNota(nota, tareas) {
  const r = String(nota ?? "").split("\n"), items = itemsDe(nota), vistos = new Set(), van = [], fuera = [];
  for (const x of items) {
    if (x.id && (!tareas.has(x.id) || vistos.has(x.id))) { fuera.push(x.id); continue; }
    if (x.id) vistos.add(x.id);
    // Un paso escrito puede seguir en el renglón de abajo, con sangría.
    let texto = x.texto, hasta = x.i + 1;
    while (!x.id && hasta < r.length && /^\s+\S/.test(r[hasta]) && !VINETA.test(r[hasta])) texto += ` ${r[hasta++].trim()}`;
    let fin = hasta;
    while (fin < r.length && /^\s+\S/.test(r[fin])) fin++;
    van.push({ id: x.id, texto: x.id ? limpiarPaso(tareas.get(x.id).titulo) : limpiarPaso(texto), extra: r.slice(hasta, fin) });
  }
  return { van, fuera: fuera.filter((id) => !vistos.has(id)) };
}

// El borrador que se edita. De cada paso: de dónde salió (null: nuevo) y su texto.
export function borradorDe(nota, tareas) {
  const base = pasosDeNota(nota, tareas).van;
  return { base, pasos: base.map((x, i) => ({ de: i, texto: x.texto })) };
}

const identidad = (x) => x.id ?? `t:${clave(x.texto)}`;
// Los números que van en los títulos «## Hitos» y «## Avance», y en «(…; paso: 2)» de las ideas.
function renumerar(renglones, nuevo, textos) {
  let dentro = "";
  return renglones.flatMap((l) => {
    const t = TITULO.exec(l);
    if (t) { const k = clave(t[1]); dentro = /^hitos?\b/.test(k) ? "hitos" : /^avance\b/.test(k) ? "avance" : ""; return [l]; }
    const m = dentro && /^(\s*[-*•]\s+(?:\*\*)?)paso\s+(\d+)(\s*[:.—-]?(?:\*\*)?\s*)(.*)$/i.exec(l);
    if (m) {
      const [, marca, numero, punto, resto] = m, viejo = Number(numero) - 1;
      let campos = resto.split("|"), i = viejo;
      // El avance se reconoce primero por el texto, como al leerlo.
      if (dentro === "avance") { const por = pasoDe(textos.antes, { texto: campos[0], numero: viejo + 1 }); i = por ?? viejo; }
      if (!(i in nuevo)) return [l];
      const va = nuevo[i];
      if (va === null) return dentro === "hitos" ? [] : [`${marca.replace(/\*\*$/, "")}Quitado: ${campos.join("|")}`];
      if (dentro === "avance" && textos.cambio.has(i) && campos[0].trim()) campos = [`${textos.cambio.get(i)}${campos.length > 1 ? " " : ""}`, ...campos.slice(1)];
      return [`${marca}Paso ${va + 1}${punto}${campos.join("|")}`];
    }
    return [l.replace(/[([][^()[\]]*\bpaso\s*:\s*\d+[^()[\]]*[)\]]/gi, (g) => {
      let sin = g.replace(/(\s*;\s*)?\bpaso\s*:\s*(\d+)(\s*;\s*)?/i, (todo, a, n, b) => {
        const i = Number(n) - 1;
        if (!(i in nuevo)) return todo;
        return nuevo[i] === null ? (a && b ? "; " : "") : todo.replace(/\d+/, String(nuevo[i] + 1));
      });
      return /^[([]\s*[)\]]$/.test(sin) ? "" : sin;
    }).replace(/\s+$/, "")];
  });
}

// Deja nombrados los encargos de un paso en su última línea de avance (los viejos antes: manda el último).
function nombrar(campos, ids) {
  const ya = new Set(campos.flatMap((c) => c.match(ID) ?? [])), faltan = ids.filter((x) => !ya.has(x));
  if (!faltan.length) return campos;
  const i = campos.findIndex((c) => /^\s*encargos?\s*:/i.test(c));
  if (i < 0) return [...campos, `encargo: ${faltan.join(", ")}`];
  return campos.map((c, k) => (k === i ? c.replace(/^(\s*encargos?\s*:\s*)/i, `$1${faltan.join(", ")}, `) : c));
}

// Qué hay que escribir para dejar el plan como el borrador. { error } o { nota, tareas: [{ id, titulo?, contenido? }], quitadas: [id] }.
// nota: como está ahora en la base; borrador: el de borradorDe (con los cambios hechos); encargos: los de encargosDe.
export function guardarPasos({ planId, nota, tareas, borrador, encargos = [], aMano = false }) {
  const { van, fuera } = pasosDeNota(nota, tareas), { base } = borrador;
  if (van.length !== base.length || van.some((x, i) => identidad(x) !== identidad(base[i]))) return { error: "El plan cambió mientras lo editabas. Toca «Cancelar» y vuelve a editar." };
  const pasos = borrador.pasos.map((x) => ({ ...x, texto: limpiarPaso(x.texto) })).filter((x) => x.de !== null || x.texto);
  if (pasos.some((x) => !x.texto)) return { error: "Hay un paso sin texto. Escríbelo o quítalo." };
  if (pasos.some((x) => /^tarea [0-9a-f-]{36}/.test(x.texto))) return { error: "Un paso no puede empezar con «tarea» y un código." };
  if (new Set(pasos.map((x) => clave(x.texto))).size < pasos.length) return { error: "Hay dos pasos con el mismo texto. Cambia uno." };
  // (Si un guardado anterior alcanzó a cambiar el título, ya dice lo mismo que el borrador: se puede reintentar.)
  if (pasos.some((x) => x.de !== null && x.texto !== base[x.de].texto && base[x.de].id && ![base[x.de].texto, x.texto].includes(van[x.de].texto))) return { error: "Ese paso cambió mientras lo editabas. Toca «Cancelar» y vuelve a editar." };

  const nuevo = {};
  base.forEach((_, i) => { nuevo[i] = null; });
  pasos.forEach((x, i) => { if (x.de !== null) nuevo[x.de] = i; });
  const cambio = new Map(pasos.filter((x) => x.de !== null && x.texto !== base[x.de].texto).map((x) => [x.de, x.texto]));
  const antes = van.map((x) => x.texto);
  const { porPaso } = repartir(planId, antes, leerAvance(componerAvance(nota, van, tareas)), encargos);
  const vivo = (i) => porPaso[i].some((e) => ["curso", "duda", "espera"].includes(e.estado));
  // Tampoco se mueve: el cerebro reconoce el paso en curso por su número.
  const tocado = base.findIndex((_, i) => vivo(i) && (nuevo[i] !== i || cambio.has(i)));
  if (tocado >= 0) return { error: `El paso ${tocado + 1} tiene un encargo en marcha: no se puede mover, quitar ni cambiar todavía.` };

  // Los encargos de cada paso que se mueve o cambia, del más viejo al más nuevo.
  // En un paso ya terminado no se nombran los que no pudieron: el cerebro creería que es lo último y lo reabriría.
  const avance = leerAvance(componerAvance(nota, van, tareas));
  const terminado = (i) => avance.filter((f) => f.estado && pasoDe(antes, f) === i).at(-1)?.estado === "terminado";
  const atras = (i, e) => terminado(i) && (e.estado === "fallo" || e.estado === "perdido");
  const movido = (i) => nuevo[i] !== null && (nuevo[i] !== i || cambio.has(i));
  const idsDe = (i, cuales) => porPaso[i].filter((e) => e.estado !== "espera" && cuales(e)).map((e) => e.id).reverse();
  const sujetar = base.map((_, i) => (movido(i) ? idsDe(i, (e) => !atras(i, e)) : []));
  const viejos = base.map((_, i) => (movido(i) ? idsDe(i, (e) => atras(i, e)) : []));
  const deTareas = [];
  van.forEach((x, i) => {
    if (!x.id) return;
    const t = tareas.get(x.id), titulo = cambio.get(i), { lineas } = leerTarea(t.contenido);
    const sinNombre = (ids) => ids.filter((id) => !lineas.some((c) => c.join(" ").includes(id)));
    const faltan = sinNombre(sujetar[i]), antiguos = sinNombre(viejos[i]);
    let contenido;
    if (nuevo[i] !== null && faltan.length) contenido = sumarAvance(t.contenido, faltan);
    if (nuevo[i] !== null && antiguos.length) contenido = sumarAtras(contenido ?? t.contenido, antiguos);
    if (titulo || contenido !== undefined) deTareas.push({ id: x.id, ...(titulo && { titulo }), ...(contenido !== undefined && { contenido }) });
  });

  let r = String(nota ?? "").split("\n");
  // Los pasos escritos, en su lugar de siempre.
  const linea = (x) => (x.de !== null && base[x.de].id ? `tarea ${base[x.de].id}` : x.texto);
  const lista = [...pasos.map((x) => [linea(x), ...(x.de !== null ? van[x.de].extra : [])]), ...fuera.map((id) => [`tarea ${id}`])]
    .flatMap(([t, ...extra], i) => [`${i + 1}. ${t}`, ...extra]);
  const s = seccion(r, /^pasos\b/);
  if (!s) r = [...String(nota ?? "").trimEnd().split("\n"), "", "## Pasos", ...lista];
  else {
    const dentro = r.slice(s.desde + 1, s.hasta), primero = dentro.findIndex((l) => /^(?:\d+[.)]|[-*•])\s+/.test(l));
    const otros = primero < 0 ? dentro.filter((l) => l.trim()) : dentro.slice(0, primero).filter((l) => l.trim());
    // Lo que escribiste después de la lista (un párrafo, una aclaración) se queda ahí.
    let cola = dentro.length;
    for (let k = Math.max(primero, 0); primero >= 0 && k < dentro.length; k++) if (dentro[k].trim() && !/^\s|^(?:\d+[.)]|[-*•])\s+/.test(dentro[k])) { cola = k; break; }
    const despues = dentro.slice(cola).filter((l) => !/^(?:\d+[.)]|[-*•])\s+|^\s/.test(l) && l.trim());
    r.splice(s.desde + 1, s.hasta - s.desde - 1, ...otros, ...lista, ...(despues.length ? ["", ...despues] : []), ...(s.hasta < r.length ? [""] : []));
  }
  r = renumerar(r, nuevo, { antes, cambio });

  // Los encargos de un paso escrito, nombrados en su línea; y el hito de los nuevos en un plan que se hace a mano.
  van.forEach((x, i) => {
    if (x.id || !sujetar[i].length) return;
    const n = nuevo[i] + 1, de = r.findLastIndex((l) => new RegExp(`^\\s*[-*•]\\s+(?:\\*\\*)?paso\\s+${n}\\b`, "i").test(l) && l.includes("|"));
    if (de >= 0) r[de] = nombrar(r[de].split("|").map((c) => c.trim()), sujetar[i]).join(" | ");
    else r = sumarLinea(r, /^avance\b/, "Avance", `- Paso ${n}: ${pasos[nuevo[i]].texto} | encargo: ${sujetar[i].join(", ")}`);
  });
  van.forEach((x, i) => {
    const ids = x.id || nuevo[i] === null ? [] : viejos[i].filter((id) => !r.some((l) => l.includes(id)));
    if (!ids.length) return;
    const n = nuevo[i] + 1, primera = r.findIndex((l) => new RegExp(`^\\s*[-*•]\\s+(?:\\*\\*)?paso\\s+${n}\\b.*\\|`, "i").test(l));
    if (primera >= 0) r.splice(primera, 0, `- Paso ${n}: ${pasos[nuevo[i]].texto} | ${QUEDO_ATRAS} | encargo: ${ids.join(", ")}`);
  });
  // Los de un paso quitado quedan nombrados sin número: si no, por el número caerían en el paso que sube a su lugar.
  base.forEach((x, i) => {
    const ids = nuevo[i] === null ? porPaso[i].filter((e) => e.estado !== "espera").map((e) => e.id).reverse() : [];
    if (ids.length) r = sumarLinea(r, /^avance\b/, "Avance", `- Quitado: ${x.texto} | estado: terminado | confirmado: Agustín | encargo: ${ids.join(", ")}`);
  });
  if (aMano) pasos.forEach((x, i) => { if (x.de === null) r = sumarLinea(r, /^hitos?\b/, "Hitos", `- Paso ${i + 1}: ${HITO_A_MANO}`); });

  return { nota: r.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd(), tareas: deTareas, quitadas: base.flatMap((x, i) => (x.id && nuevo[i] === null ? [x.id] : [])) };
}

const QUEDO_ATRAS = "estado: no pudo, quedó atrás";
// En una tarea: la línea de lo que no pudo va primera, para que siga mandando la última.
function sumarAtras(contenido, ids) {
  const r = String(contenido ?? "").split("\n"), s = seccion(r, /^avance del plan$/);
  const linea = `- ${QUEDO_ATRAS} | encargo: ${ids.join(", ")}`;
  if (!s) return sumarLinea(r, /^avance del plan$/, "Avance del plan", linea).join("\n");
  r.splice(s.desde + 1, 0, linea);
  return r.join("\n");
}
// Para saber de qué paso es cada encargo hace falta el avance de las tareas, con su número.
function componerAvance(nota, van, tareas) {
  const lineas = van.flatMap((x, i) => (x.id ? leerTarea(tareas.get(x.id).contenido).lineas.map((c) => `- Paso ${i + 1}: ${x.texto} | ${c.join(" | ")}`) : []));
  return lineas.length ? sumarLinea(String(nota ?? "").split("\n"), /^avance\b/, "Avance", lineas.join("\n")).join("\n") : String(nota ?? "");
}
// Al final de una sección (la crea si no está). Devuelve los renglones.
function sumarLinea(renglones, re, titulo, linea) {
  const s = seccion(renglones, re);
  if (!s) return [...renglones.join("\n").trimEnd().split("\n"), "", `## ${titulo}`, ...linea.split("\n")];
  let fin = s.hasta;
  while (fin > s.desde + 1 && !renglones[fin - 1].trim()) fin--;
  return [...renglones.slice(0, fin), ...linea.split("\n"), ...renglones.slice(fin)];
}
function sumarAvance(contenido, ids) {
  const r = String(contenido ?? "").split("\n"), s = seccion(r, /^avance del plan$/);
  if (s) for (let i = s.hasta - 1; i > s.desde; i--) {
    const m = /^(\s*[-*•]\s+)(.*)$/.exec(r[i]);
    if (m) { r[i] = m[1] + nombrar(m[2].split("|").map((c) => c.trim()), ids).join(" | "); return r.join("\n"); }
  }
  return sumarLinea(r, /^avance del plan$/, "Avance del plan", `- encargo: ${ids.join(", ")}`).join("\n");
}

// Marcar un paso escrito (todavía sin tarea) como hecho: una línea en «## Avance», como la que deja Martita.
// «Ya lo hice» en una cosa: sale de lo que falta en la línea del paso y queda anotada en «ya hizo». Si era lo último, el paso
// queda terminado. suya(línea): ¿es de ese paso? Devuelve { contenido, quedan } o null si esa cosa ya no está pendiente.
const campoDe = (c) => clave(/^([^:]{1,30}):/.exec(c)?.[1] ?? ""), valorDe = (c) => c.replace(/^[^:]*:\s*/, "");
export function quitarCosa(contenido, cosa, suya = () => true, resta = []) {
  const renglones = String(contenido ?? "").split("\n"), k = clave(cosa);
  let en = false, i = -1;
  renglones.forEach((l, n) => {
    const t = TITULO.exec(l);
    if (t) en = /^avance\b/.test(clave(t[1]));
    else if (en && VINETA.test(l) && suya(l) && l.replace(VINETA, "").split("|").some((c) => campoDe(c.trim()) === "estado")) i = n;
  });
  if (i < 0) return null;
  const marca = VINETA.exec(renglones[i])[0], campos = renglones[i].slice(marca.length).split("|").map((c) => c.trim());
  const e = campos.findIndex((c) => campoDe(c) === "estado"), h = campos.findIndex((c) => campoDe(c) === "ya hizo");
  const dicho = valorDe(campos[e]), antes = /^(falta|pendiente)\b/.test(clave(dicho)) ? cosasQueFaltan(dicho) : [], quedan = antes.filter((c) => clave(c) !== k);
  if (quedan.length === antes.length) return null;
  if (!quedan.length) quedan.push(...resta); // lo suyo está, pero falta algo que se comprueba: el paso no termina
  const ya = `ya hizo: ${[...(h < 0 ? [] : partirCosas(valorDe(campos[h]))), antes.find((c) => clave(c) === k)].join(", ")}`;
  campos[e] = quedan.length ? `estado: falta ${quedan.join(", ")}` : "estado: terminado";
  if (h < 0) campos.push(ya); else campos[h] = ya;
  if (!quedan.length && !campos.some((c) => campoDe(c) === "confirmado")) campos.push("confirmado: Agustín");
  renglones[i] = marca + campos.join(" | ");
  return { contenido: renglones.join("\n"), quedan };
}
export const marcarEnNota = (nota, numero, texto) =>
  sumarLinea(String(nota ?? "").trimEnd().split("\n"), /^avance\b/, "Avance", `- Paso ${numero}: ${limpiarPaso(texto)} | estado: terminado | confirmado: Agustín`).join("\n");
