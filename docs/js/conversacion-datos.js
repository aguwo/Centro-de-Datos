// Paso 335: funciones puras de las conversaciones guardadas (conversacion.js y gestor.js), con pruebas.
export const claveDeConversacion = (c) => c.sesion || c.id;

// «Leyó x, y 3 acciones más», como en el boceto.
export const resumenDeHizo = (hizo) => `${hizo[0]}${hizo.length > 2 ? `, y ${hizo.length - 1} acciones más` : hizo.length > 1 ? ", y otra acción" : ""}`;

// A las sesiones de los encargos se suman las conversaciones sin encargo (las que abres tú) de los últimos días.
export function sumarConversaciones(sesiones, conversaciones, ahora = Date.now(), dias = 3) {
  const ya = new Set(sesiones.map((s) => s.clave)), sueltas = new Map();
  for (const c of [...conversaciones].sort((a, b) => String(b.hasta).localeCompare(String(a.hasta)))) {
    const k = claveDeConversacion(c);
    if (ya.has(k) || sueltas.has(k) || !(ahora - Date.parse(c.hasta) < dias * 864e5)) continue;
    sueltas.set(k, sueltaDe(c));
  }
  return [...sesiones, ...sueltas.values()];
}
export const sueltaDe = (c) => ({ clave: claveDeConversacion(c), suelta: true, titulo: c.titulo, estado: "listo", hasta: c.hasta,
  encargos: [], ultimo: { id: c.id, estado: "listo", modelo: c.modelo } });
// «claude-sonnet-5-6» y «sonnet» se dicen «Sonnet».
export const nombreDeModelo = (m) => { const t = String(m ?? "").replace(/^claude-/, "").split("-")[0]; return t && t[0].toUpperCase() + t.slice(1); };

// En qué va, en pocas palabras: la última acción o, si solo habló Claude, el comienzo de lo que dijo.
export function diceDe({ quien, texto, hizo }) {
  const t = String(hizo?.at(-1) ?? (quien === "yo" ? "" : texto) ?? "").replace(/[*`#]+/g, "").replace(/\s+/g, " ").trim();
  const corto = t.length > 80 ? `${t.slice(0, 80).replace(/\s+\S*$/, "")}…` : t;
  return /^\p{Lu}\p{Ll}/u.test(corto) ? corto[0].toLowerCase() + corto.slice(1) : corto;
}

// Junta lo recién leído con lo que había (un mensaje a medias vuelve con el mismo id y lo reemplaza), en orden.
export function juntarMensajes(antes, nuevos) {
  const van = new Map(antes.map((m) => [`${m.conversacion} ${m.id}`, m]));
  for (const m of nuevos) van.set(`${m.conversacion} ${m.id}`, m);
  return [...van.values()].sort((a, b) => Date.parse(a.hora) - Date.parse(b.hora) || a.orden - b.orden);
}
