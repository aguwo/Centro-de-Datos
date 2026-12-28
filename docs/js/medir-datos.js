// Paso 363: lo que se mide del gestor y cómo se resume, sin tocar la página (tests/medir.test.mjs).
// Cada número guardado es { n, suma, tramos } por día, versión, aparato, navegador y medida. Nunca textos.
import { compararVersiones } from "./version.js";

export const LIMITES = {
  respuesta: [100, 200, 350, 500, 1000, 2000], // ms
  mensaje: [1000, 3000, 5000, 10000, 20000, 30000],
  abrir: [500, 1000, 2000, 3000, 5000, 10000],
  redibujo: [16, 50, 100, 200, 500, 1000],
  toques: [1, 2, 3, 5],
  pantallas: [0, 1, 2],
  cuadro: [18, 25, 34, 50, 100],
};
// La lista cerrada de medidas (la misma del SQL 0058) y, si la medida reparte en tramos, sus límites.
export const MEDIDAS = {
  clic: "respuesta", clic_web: "respuesta", teclado: "respuesta", congelon: null, abrir: "abrir", abrir_gestor: "abrir",
  mensaje: "mensaje", toques: "toques", pantallas: "pantallas", boton: null, error: null, uso: null, reposo: null, escondida: null,
  consulta_uso: null, consulta_reposo: null, consulta_escondida: null, propio: null, redibujo: "redibujo", redibujo_gestor: "redibujo", lectura: "redibujo",
  rec_inicio: null, rec_real: null, rec_vuelta: null, rec_escritura: null, rec_otra: null, vidrio_con: "cuadro", vidrio_sin: "cuadro",
};
export const MINIMO = { muestras: 20, pendientes: 5, horas: 1 }; // con menos, «faltan datos»
const PARTE = 0.75; // «3 de cada 4»

// Suma una muestra (valor) o solo una cuenta (n y suma) a una celda.
export function sumar(celda, medida, { valor, n = 1, suma } = {}) {
  if (!(medida in MEDIDAS)) return celda;
  const limites = LIMITES[MEDIDAS[medida]];
  const x = celda ?? { n: 0, suma: 0, tramos: limites ? Array(limites.length + 1).fill(0) : null };
  const v = Number.isFinite(valor) ? Math.max(0, valor) : null;
  x.n += n;
  x.suma = Math.round((x.suma + (suma ?? v ?? 0)) * 10) / 10;
  if (limites && v !== null) x.tramos[tramoDe(limites, v)] += n;
  return x;
}
export const tramoDe = (limites, v) => { const i = limites.findIndex((l) => v <= l); return i < 0 ? limites.length : i; };
export function juntar(a, b) {
  if (!a) return { n: b.n, suma: b.suma, tramos: b.tramos ? [...b.tramos] : null };
  a.n += b.n;
  a.suma += b.suma;
  if (b.tramos) a.tramos = (a.tramos ?? b.tramos.map(() => 0)).map((x, i) => x + (b.tramos[i] ?? 0));
  return a;
}
export const clave = (f) => `${f.dia}|${f.version}|${f.aparato}|${f.metrica}`;

// Las filas de un aparato, juntas por versión: Map versión → { medida: celda }, de la más vieja a la más nueva.
export function porVersion(filas, aparato) {
  const m = new Map();
  for (const f of filas) {
    if (f.aparato !== aparato || !(f.metrica in MEDIDAS)) continue;
    const v = m.get(f.version) ?? {};
    v[f.metrica] = juntar(v[f.metrica], f);
    m.set(f.version, v);
  }
  return new Map([...m].sort(([a], [b]) => compararVersiones(a, b)));
}

const parteHasta = (c, medida, meta) => c.tramos.slice(0, tramoDe(LIMITES[MEDIDAS[medida]], meta) + 1).reduce((a, b) => a + b, 0) / c.n;
// El límite bajo el que quedan 3 de cada 4 (null: se pasa del último).
export function tresDeCuatro(c, medida) {
  let van = 0;
  for (let i = 0; i < c.tramos.length; i++) { van += c.tramos[i]; if (van >= c.n * PARTE) return LIMITES[MEDIDAS[medida]][i] ?? null; }
  return null;
}
const numero = (x, d = 1) => x.toLocaleString("es-CL", { maximumFractionDigits: d });
const tiempo = (ms) => (ms < 1000 ? `${numero(ms, 0)} ms` : `${numero(ms / 1000)} s`);
const hasta = (c, medida, dice) => {
  const l = tresDeCuatro(c, medida);
  return l === null ? `3 de cada 4 en más de ${dice(LIMITES[MEDIDAS[medida]].at(-1))}` : `3 de cada 4 en ${dice(l)} o menos`;
};
const horas = (v, k) => (v[k]?.suma ?? 0) / 3600;
const porHora = (v, cuenta, tiempoDe, campo, escala, unidad, d = 0) => {
  if (horas(v, tiempoDe) < MINIMO.horas) return null;
  const x = (v[cuenta]?.[campo] ?? 0) / escala / horas(v, tiempoDe);
  return { valor: x, texto: `${numero(x, d)} ${unidad}` };
};
const conTramos = (medida, dice, minimo = MINIMO.muestras, meta = null) => (v) => {
  const c = v[medida];
  if (!c || c.n < minimo) return null;
  return { valor: meta === null ? (tresDeCuatro(c, medida) ?? Infinity) : -parteHasta(c, medida, meta), texto: hasta(c, medida, dice),
    ...(meta !== null && { cumple: parteHasta(c, medida, meta) >= PARTE }), muestras: c.n };
};
const veces = (n) => `${numero(n, 0)} ${n === 1 ? "toque" : "toques"}`;

// Lo que se ve en la vista. leer(v, ref) → { valor (menor es mejor), texto, cumple? } o null si faltan datos.
export const TARJETAS = [
  { id: "clic", nombre: "Respuesta al clic en el gestor", meta: "3 de cada 4 en 200 ms o menos", leer: conTramos("clic", tiempo, MINIMO.muestras, 200) },
  { id: "mensaje", nombre: "Demora en ver un mensaje de una sesión", meta: "3 de cada 4 en 3 s o menos", leer: conTramos("mensaje", tiempo, MINIMO.muestras, 3000) },
  { id: "toques", nombre: "Toques para resolver un pendiente", meta: "3 de cada 4 con 2 toques o menos", leer: conTramos("toques", veces, MINIMO.pendientes, 2) },
  { id: "pantallas", nombre: "Cambios de pantalla por pendiente", meta: "3 de cada 4 sin cambiar", leer: conTramos("pantallas", (n) => `${numero(n, 0)} ${n === 1 ? "cambio" : "cambios"}`, MINIMO.pendientes, 0) },
  { id: "boton", nombre: "Botones que fallaron", meta: "cero", leer: (v) => {
    const c = v.boton;
    if (!c) return null;
    if (!c.suma && c.n < MINIMO.muestras) return null;
    return { valor: c.suma / c.n, texto: `${numero(c.suma, 0)} de ${numero(c.n, 0)}`, cumple: c.suma === 0, muestras: c.n };
  } },
  { id: "reposo", nombre: "Consultas por hora con la web a la vista, sin usarla", meta: "no más que en la primera medición", leer: (v, ref) => {
    const x = porHora(v, "consulta_reposo", "reposo", "n", 1, "por hora", 1);
    return x && { ...x, ...(ref !== null && { cumple: x.valor <= ref * 1.05 + 1 }) };
  }, referencia: (v) => porHora(v, "consulta_reposo", "reposo", "n", 1, "", 1)?.valor ?? null },
  { id: "escondida", nombre: "Consultas por hora con la web escondida", meta: "no más que en la primera medición", leer: (v, ref) => {
    const x = porHora(v, "consulta_escondida", "escondida", "n", 1, "por hora", 1);
    return x && { ...x, ...(ref !== null && { cumple: x.valor <= ref * 1.05 + 1 }) };
  }, referencia: (v) => porHora(v, "consulta_escondida", "escondida", "n", 1, "", 1)?.valor ?? null },
  { id: "mb_reposo", nombre: "Datos bajados por hora a la vista, sin usarla", leer: (v) => porHora(v, "consulta_reposo", "reposo", "suma", 1e6, "MB por hora", 2) },
  { id: "consultas_uso", nombre: "Consultas por hora de uso", leer: (v) => porHora(v, "consulta_uso", "uso", "n", 1, "por hora") },
  { id: "mb_uso", nombre: "Datos bajados por hora de uso", leer: (v) => porHora(v, "consulta_uso", "uso", "suma", 1e6, "MB por hora", 2) },
  { id: "congelon", nombre: "Congelones (la pantalla se queda pegada)", leer: (v) => porHora(v, "congelon", "uso", "n", 1, "por hora de uso") },
  { id: "abrir", nombre: "Tiempo en abrir la web", leer: conTramos("abrir", tiempo, 5) },
  { id: "abrir_gestor", nombre: "Tiempo en abrir el gestor", leer: conTramos("abrir_gestor", tiempo, 5) },
  { id: "clic_web", nombre: "Respuesta al clic en el resto de la web", leer: conTramos("clic_web", tiempo) },
  { id: "teclado", nombre: "Respuesta al escribir", leer: conTramos("teclado", tiempo) },
  { id: "redibujo", nombre: "Demora en redibujar la web", leer: conTramos("redibujo", tiempo) },
  { id: "redibujo_gestor", nombre: "Demora en redibujar el gestor", leer: conTramos("redibujo_gestor", tiempo) },
  { id: "lectura", nombre: "Demora en releer tus datos", leer: conTramos("lectura", tiempo) },
  { id: "recargas", nombre: "Veces que se releyó todo, por hora de uso", leer: (v) => {
    if (horas(v, "uso") < MINIMO.horas) return null;
    const de = [["rec_real", "por un cambio"], ["rec_vuelta", "al volver a la pestaña"], ["rec_escritura", "por algo que hiciste"], ["rec_inicio", "al abrir"], ["rec_otra", "por otra cosa"]]
      .map(([k, t]) => [t, (v[k]?.n ?? 0) / horas(v, "uso")]).filter(([, n]) => n > 0);
    const total = de.reduce((a, [, n]) => a + n, 0);
    return { valor: total, texto: `${numero(total)}${de.length ? `: ${de.map(([t, n]) => `${numero(n)} ${t}`).join(", ")}` : ""}` };
  } },
  { id: "error", nombre: "Errores de la página, por hora de uso", leer: (v) => porHora(v, "error", "uso", "n", 1, "por hora", 1) },
];

// Las tarjetas de un aparato: la versión más nueva contra la anterior, con lo que está fuera de meta primero.
export function resumir(filas, aparato) {
  const versiones = [...porVersion(filas, aparato)];
  const [version, ahora] = versiones.at(-1) ?? [null, {}];
  const [antesDe, antes] = versiones.at(-2) ?? [null, null];
  const tarjetas = TARJETAS.map((t) => {
    // La primera versión con datos suficientes: la línea base de «no gastar más».
    const ref = t.referencia ? versiones.map(([, v]) => t.referencia(v)).find((x) => x !== null) ?? null : null;
    const a = t.leer(ahora, ref), b = antes ? t.leer(antes, ref) : null;
    const estado = !a ? "faltan" : !t.meta || a.cumple === undefined ? "sin-meta" : a.cumple ? "bien" : "mal";
    const cambio = !a || !b ? "faltan" : a.valor === b.valor ? "igual" : a.valor < b.valor ? "mejor" : "peor";
    return { id: t.id, nombre: t.nombre, meta: t.meta ?? "", estado, cambio, texto: a?.texto ?? "Faltan datos", antes: b?.texto ?? "" };
  });
  const orden = ["mal", "bien", "faltan", "sin-meta"];
  tarjetas.sort((a, b) => (a.meta ? orden.indexOf(a.estado) : 9) - (b.meta ? orden.indexOf(b.estado) : 9));
  return { version, antesDe, tarjetas };
}

// El vidrio: cuadros por segundo con y sin desenfoque, de la última prueba de ese aparato.
export function resumirVidrio(filas, aparato) {
  const con = [...porVersion(filas, aparato)].reverse().find(([, v]) => v.vidrio_con && v.vidrio_sin);
  if (!con) return null;
  const [version, v] = con, fps = (c) => (c.n * 1000) / c.suma;
  const a = fps(v.vidrio_con), b = fps(v.vidrio_sin);
  return { version, con: Math.round(a), sin: Math.round(b), pesa: a < b * 0.9 };
}

// «Encargos que salen bien a la primera»: sale de los mensajes que ya están guardados, no se anota aparte (se contaría doble).
export function aLaPrimera(filas, desde, hasta) {
  let bien = 0, total = 0;
  for (const f of filas) {
    const d = f.datos ?? {}, cuando = Date.parse(f.creado);
    if (cuando < desde || cuando >= hasta || d.reintento_de || !(d.encargo_listo || d.encargo_fallo)) continue;
    total++;
    if (d.encargo_listo && d.ok !== false) bien++;
  }
  return { bien, total };
}

// Los mensajes de Claude que aparecen por primera vez con la conversación a la vista: cuánto demoraron en verse.
// Los relojes del servidor y del computador no son el mismo: lo que da negativo se descarta.
export function demoras(previos, filas, desde, ahora) {
  const con = new Set(previos.filter((m) => m.texto).map((m) => m.id));
  return filas.filter((m) => m.quien === "claude" && m.texto && m.hora && !con.has(m.id) && Date.parse(m.hora) > desde)
    .map((m) => ahora - Date.parse(m.hora)).filter((ms) => ms >= 0);
}

// Un pendiente desde el primer toque hasta que sale de «Te toca».
// Un paso que pasa de «Comenzar» a esperar tu «sí» sigue siendo el mismo pendiente: se sigue por plan y paso.
const asunto = (k) => (k.startsWith("p:") ? k.split(":").slice(0, 3).join(":") : k);
export const empezar = (e, k, pantalla, ahora) => (e?.k === asunto(k) ? e : { k: asunto(k), toques: 0, pantallas: 0, pantalla, desde: ahora });
// Al tocar, un pendiente puede salir de la lista y volver (la tarjeta que espera tu «sí»): vale como resuelto solo si
// sigue fuera un rato y Martita no está contestando. Lo que se anota es lo contado cuando salió.
export const FUERA = 25_000;
export function seguir(e, llaves, pantalla, ahora, ocupado = false) {
  if (!e) return { sigue: null };
  if (ahora - e.desde > 10 * 60e3) return { sigue: null }; // se dejó a medias: no cuenta
  if (pantalla !== e.pantalla) { e.pantallas++; e.pantalla = pantalla; }
  if (llaves.some((k) => asunto(k) === e.k)) { e.fuera = null; return { sigue: e }; }
  e.fuera ??= { toques: e.toques, pantallas: e.pantallas, desde: ahora };
  if (ocupado || ahora - e.fuera.desde < FUERA) return { sigue: e };
  return { sigue: null, resuelto: { toques: e.fuera.toques, pantallas: e.fuera.pantallas } };
}
