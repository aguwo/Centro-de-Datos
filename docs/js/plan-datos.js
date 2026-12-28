// Paso 298: el plan del modo plan, sacado de su nota. Sin nada de la página, para poder probarlo (tests/plan-datos.test.mjs).
// La nota («Plan AAAA-MM-DD: tema») la escribe Martita con títulos fijos y una línea por idea:
//   - Texto de la idea. Motivo: por qué (tema: Compras; paso: 2)
// El motivo, el tema y el paso pueden faltar (las notas viejas también se leen). El estado lo da el título.

export const ESTADOS = { propuesta: "Propuesta", duda: "En duda", pregunta: "Pregunta", decidida: "Decidido", descartada: "Descartado", despues: "Para después" };
export const ABIERTAS = ["propuesta", "duda", "pregunta"];

const TITULOS = [
  ["idea", /^idea/], ["propuesta", /^propuestas?/], ["decidida", /^decidid[oa]s?|^decisiones/], ["duda", /^en dudas?/],
  ["descartada", /^descartad[oa]s?/], ["despues", /^para despues/], ["pregunta", /^preguntas?( abiertas?)?/], ["pasos", /^pasos/],
];
const plano = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const limpio = (t) => t.replace(/\*\*|__|`/g, "").replace(/\s+/g, " ").trim();
// Se pide miles de veces para los mismos textos (cada paso contra cada encargo): se recuerda.
const claves = new Map();
export function clave(texto) {
  let k = claves.get(texto);
  if (k === undefined) {
    if (claves.size > 5000) claves.clear();
    claves.set(texto, (k = plano(texto).replace(/[^\p{L}\p{N}]+/gu, " ").trim()));
  }
  return k;
}

// ¿La línea es un título? Devuelve [sección, lo que sigue en la misma línea] o null. Un título desconocido cierra la sección.
function titulo(linea) {
  const conMarca = /^\s{0,3}#{1,6}\s+(.*)$/.exec(linea);
  const t = limpio(conMarca ? conMarca[1] : linea);
  if (!conMarca && /^([-*•+]|\d+[.)])\s/.test(t)) return null;
  const p = plano(t);
  for (const [seccion, re] of TITULOS) {
    const m = re.exec(p);
    if (!m) continue;
    // Después de la palabra: nada, un paréntesis o «:». Con «#» se admite cualquier cola.
    const cola = /^\s*(\([^)]*\))?\s*(:\s*(.*))?$/.exec(t.slice(m[0].length));
    if (cola) return [seccion, cola[3] ?? ""];
    if (conMarca) return [seccion, ""];
  }
  if (!conMarca) return null;
  return /^\s{0,3}###/.test(linea) ? [undefined, ""] : [null, ""];
}

const VACIAS = /^(nada|ningun[oa]s?|vacio|sin (ideas|preguntas|pasos|nada)|por ahora (nada|ninguna)|todavia (nada|ninguna|no hay))( por ahora| todavia| aun)?$/;

// «Texto. Motivo: … (tema: X; paso: 2)» → { texto, motivo, tema, paso }
function idea(linea) {
  let t = limpio(linea.replace(/^\[[ xX]\]\s*/, "")), tema = "", paso = null;
  t = t.replace(/\s*[([]\s*((?:tema|paso)\s*:[^()[\]]*)[)\]]\s*\.?/gi, (_, dentro) => {
    tema = /tema\s*:\s*([^;,)\]]+)/i.exec(dentro)?.[1].trim() ?? tema;
    const n = /paso\s*:\s*(\d+)/i.exec(dentro)?.[1];
    if (n) paso = Number(n);
    return "";
  }).trim();
  const [texto, ...resto] = t.split(/\s*(?:[—–-]\s*)?\bmotivo\s*:\s*/i);
  return { texto: texto.replace(/\s*[—–;,-]+$/, "").trim(), motivo: resto.join(" ").trim(), tema, paso };
}

export function leerPlan(contenido) {
  const bloques = []; // { seccion, texto, numero }
  let seccion = null, abierto = null;
  const sumar = (texto, numero) => { abierto = { seccion, texto, numero }; bloques.push(abierto); };
  for (const linea of String(contenido ?? "").split(/\r?\n/)) {
    if (!linea.trim() || /^\s*([-*_]\s*){3,}$/.test(linea)) { abierto = null; continue; }
    const t = titulo(linea);
    if (t) { if (t[0] !== undefined) seccion = t[0]; abierto = null; if (t[1]) sumar(t[1], null); continue; }
    if (!seccion) continue;
    const item = /^(\s*)(?:[-*•+]|(\d+)[.)])\s+(.*)$/.exec(linea);
    if (item) sumar(item[3], item[2] ? Number(item[2]) : null);
    else if (abierto && (/^\s/.test(linea) || seccion === "idea")) abierto.texto += ` ${linea.trim()}`;
    else sumar(linea.trim(), null);
  }
  const plan = { idea: "", ideas: [], pasos: [] };
  for (const b of bloques) {
    if (!b.seccion) continue;
    if (b.seccion === "idea") { plan.idea = `${plan.idea} ${limpio(b.texto)}`.trim(); continue; }
    if (VACIAS.test(clave(b.texto))) continue;
    if (b.seccion === "pasos") { const t = limpio(b.texto); if (t) plan.pasos.push(t); continue; }
    const i = idea(b.texto);
    if (i.texto) plan.ideas.push({ ...i, estado: b.seccion });
  }
  return plan;
}

// Paso 336: un paso puede traer su título corto y el detalle: «Título corto. Detalle: lo demás». Sin la palabra «Detalle:»
// es un paso de siempre y se muestra entero: nunca se corta ni se inventa un título. Solo para mostrar; el texto del paso no
// cambia (con él se reconoce en la nota, en su tarea y en sus encargos).
export function partirPaso(texto) {
  const t = String(texto ?? "").trim(), m = /^(.{2,80}?)\s*[.—–]\s*Detalle:\s*(\S.*)$/s.exec(t);
  return m ? { titulo: m[1].replace(/[.:\s—–-]+$/, ""), detalle: m[2].charAt(0).toUpperCase() + m[2].slice(1) } : { titulo: t, detalle: "" };
}

export const PLAN_VACIO = Object.freeze({ idea: "", ideas: [], pasos: [] });

// Lo que cambió entre dos lecturas: las claves de las ideas nuevas o distintas, de los pasos nuevos y si cambió la idea.
export function cambios(antes, ahora) {
  const firma = (i) => [i.estado, i.motivo, i.tema, i.paso].join("|");
  const habia = new Map(antes.ideas.map((i) => [clave(i.texto), firma(i)]));
  const pasos = new Set(antes.pasos.map(clave));
  return new Set([
    ...ahora.ideas.filter((i) => habia.get(clave(i.texto)) !== firma(i)).map((i) => clave(i.texto)),
    ...ahora.pasos.filter((p) => !pasos.has(clave(p))).map((p) => `paso ${clave(p)}`),
    ...(antes.idea !== ahora.idea && ahora.idea ? ["idea"] : []),
  ]);
}

// El plan en curso, según la conversación (del mensaje más viejo al más nuevo): su nota, o ninguna todavía (un plan nuevo no
// muestra el anterior). Fuera del modo plan, null: se muestra la lista (paso 302).
export function planDe(filas) {
  const marcadas = filas.filter((f) => f.autor === "martita" && typeof f.datos?.plan === "boolean");
  if (!marcadas.at(-1)?.datos.plan) return null;
  let nota = null;
  for (let i = marcadas.length - 1; i >= 0 && marcadas[i].datos.plan && !nota; i--) nota = marcadas[i].datos.plan_nota ?? null;
  return { activo: true, nota };
}

// Paso 302: todos los planes, del más nuevo al más antiguo. notas: { id, titulo, creado_en }; filas: las respuestas en modo
// plan y los encargos enviados { creado, texto, plan, nota, encargado, info, planDeEncargo }. Aprobado = de ese plan salió un encargo: el
// mensaje del envío dice que salieron del modo plan (encargos.mjs del cerebro) o, si
// ya habían salido, es el primer encargo después del plan y nombra su nota. Otro que solo la cita no cuenta.
const TITULO_PLAN = /^plan (\d{4}-\d{2}-\d{2})(?!\d)/i;
export function listaDePlanes(notas, filas) {
  const aprobados = new Set();
  let actual = null;
  for (const f of [...filas].sort((a, b) => Date.parse(a.creado) - Date.parse(b.creado))) {
    if (f.encargado) {
      if (f.planDeEncargo) aprobados.add(f.planDeEncargo); // paso 309: el encargo dice de qué plan es
      if (actual && (/salimos del modo plan/i.test(f.texto ?? "") || f.info?.includes(actual))) aprobados.add(actual);
      actual = null;
    } else if (f.plan === true) actual = f.nota ?? null;
  }
  return notas.filter((n) => TITULO_PLAN.test(n.titulo))
    .map((n) => ({ id: n.id, titulo: n.titulo, fecha: TITULO_PLAN.exec(n.titulo)[1], creado: n.creado_en, aprobado: aprobados.has(n.id) }))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || Date.parse(b.creado) - Date.parse(a.creado));
}

// Las diferencias entre lecturas de la nota. turno: el último mensaje de Agustín; lo que cambie dentro de un mismo turno se
// acumula (por voz la respuesta puede llegar antes que la nota, o la nota cambiar dos veces).
export function seguir(estado, { nota, contenido, turno }) {
  const plan = leerPlan(contenido);
  // Primera lectura de la página: nada se destaca. Una nota que aparece mientras mirabas el plan vacío: todo es nuevo.
  if (!estado || (estado.nota !== nota && !estado.vacio)) return { nota, contenido, plan, base: plan, turno: null, nuevas: new Set(), vacio: false };
  if (estado.nota === nota && estado.contenido === contenido) {
    // Turno nuevo sin cambios en la nota: lo del anterior ya no es nuevo.
    return estado.turno === turno || !estado.nuevas.size ? estado : { ...estado, base: estado.plan, turno, nuevas: new Set() };
  }
  const base = estado.vacio ? PLAN_VACIO : estado.turno === turno ? estado.base : estado.plan;
  return { nota, contenido, plan, base, turno, nuevas: cambios(base, plan), vacio: false };
}
export const SIN_NOTA = Object.freeze({ nota: null, contenido: "", plan: PLAN_VACIO, base: PLAN_VACIO, turno: null, nuevas: new Set(), vacio: true });

// Lo que se manda por el chat desde «Me gusta» / «No me convence». Sin signos que partan la frase: el cerebro mira cada
// trozo para saber si pides entrar o salir del modo plan.
export function respuestaSobre(texto, gusta) {
  let t = texto.replace(/[.,:;!?¿¡\n"«»()]+/g, " ").replace(/\s+/g, " ").trim();
  if (t.length > 120) t = `${t.slice(0, 120).replace(/\s+\S*$/, "")}…`;
  return `${gusta ? "Me gusta" : "No me convence"} esta idea «${t}»`;
}

// Paso 301: la última vista usada en cada plan (id de la nota → vista). Se guardan los 50 más recientes.
export const recordarVista = (vistas, id, vista) => {
  const { [id]: _, ...resto } = vistas;
  return Object.fromEntries([...Object.entries(resto).slice(-49), [id, vista]]);
};
