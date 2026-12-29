// Paso 287: los encargos de Martita a Claude Code, sacados de los mensajes del buzón (martita_mensajes.datos), sin tabla
// aparte. Lo que deja su cerebro (encargos.mjs y vivo.mjs):
//   encargo {id, titulo, resumen, encargo, sesion} → propuesto en el chat: espera tu «sí»
//   encargo_voz {id, titulo, resumen, texto, sesion, vence} → resumido en voz alta: espera tu «sí» hablado, en esa conversación
//   encargado: id, encargo_info          → lo aprobaste y se mandó
//   encargo_listo: id, ok, encargo_info  → terminó; el texto del mensaje es el resultado
//   sesion_claude {enlace, subs, cuantas} → en el último encargado de cada sesión (paso 308): su enlace en claude.ai y sus subagentes
//   reintento_de: id                     → en un encargado: es el reintento de ese, que no se pudo
//   reintento_fallo: id                  → ese ya no se puede reintentar (el servidor no lo tiene guardado)
//   prs: [números]                       → en un encargo_listo (paso 320): los PR de la web que nombra y seguían abiertos al terminar
//   encargo_fallo: id, encargo_info      → lo aprobaste y no partió (cinco a la vez, poca memoria, sesión ocupada)
//   reintentar: id                       → en un mensaje tuyo: tocaste «Reintentar»
//   programado: {id, cuando} | {id, plan, paso, tras} → quedó para más tarde: un reintento a esa hora, o un paso que parte al
//                                          terminar otro (paso 361). desprogramado: id → ya no (lo cancelaste, o no pudo partir)
// Desde el paso 309, encargo, encargo_voz y encargo_info traen `plan` {id, paso, texto} si el encargo es de un plan.
// El id es el mismo desde la propuesta hasta el resultado (los de antes del paso 290 no lo traen al proponer). Pueden
// correr hasta cinco a la vez. Función pura, con pruebas (tests/encargos.test.mjs).
import { botonesDe } from "./aprobar.js";
import { senalDe, dudaDe } from "./senal.js";

export const CLAVES = ["encargado", "encargo_listo", "encargo_fallo", "reintento_fallo", "programado", "desprogramado"]; // las filas que se piden a la base
const SIN_NOTICIAS = 80 * 60e3; // el servidor lo corta a la hora y Martita se rinde a los 75 min: pasado esto, nadie va a avisar
export const ESTADOS = {
  espera: { nombre: "Espera tu «sí»", tono: "aviso" },
  curso: { nombre: "Trabajando", tono: "acento" },
  listo: { nombre: "Terminado", tono: "bien" },
  duda: { nombre: "Sin señal", tono: "aviso" }, // mandado y sin resultado, pero sin prueba de que corra (senal.js)
  fallo: { nombre: "No pudo", tono: "alerta" },
  perdido: { nombre: "Sin noticias", tono: "alerta" },
};
export const activo = (e) => e.estado === "espera" || e.estado === "curso" || e.estado === "duda";
// Puede que siga corriendo: no se ofrece repetirlo ni darlo por hecho.
export const talVezCorre = (e) => e.estado === "curso" || e.estado === "duda";

// «Claude Code terminó.\n\n[Sesión «x»; …]\nresultado»: el estado y la sesión ya se ven aparte.
export const limpio = (t) => String(t ?? "").replace(/^Claude Code (terminó|no pudo)\.\s*/, "").replace(/^\[Sesión «[^»]*»[^\]]*\]\s*/, "").trim();

// Paso 308: solo un enlace a una sesión de Claude Code; cualquier otra cosa se ignora.
export const enlaceValido = (x) => (/^https:\/\/claude\.ai\/code\/session_[A-Za-z0-9]+$/.test(x) ? x : "");
const SUBS = { curso: { nombreEstado: "Trabajando", tono: "acento" }, listo: { nombreEstado: "Terminó", tono: "bien" }, medias: { nombreEstado: "Quedó a medias", tono: "alerta" } };
const subsDe = (s) => (Array.isArray(s.subs) ? s.subs : []).map((x) => ({ nombre: String(x.nombre), tipo: String(x.tipo ?? ""), hora: isNaN(Date.parse(x.desde)) ? "" : diaYHora(x.desde), ...(SUBS[x.estado] ?? SUBS.medias) }));
const GUARDADO = 7 * 24 * 60 * 60e3; // el servidor guarda una semana lo aprobado
const fallado = (e) => e.estado === "fallo" || e.estado === "perdido";

// El servidor reintenta cada encargo una vez: si el reintento tampoco pudo, lo que se reenvía desde el viejo es el último de la cadena.
function seguirReintentos(por, hijos) {
  const hijo = new Map([...por.values()].filter((e) => e.reintentoDe).sort((a, b) => a.desde?.localeCompare(b.desde ?? "") ?? 0).map((e) => [e.reintentoDe, e]));
  const propios = new Map([...por.values()].map((e) => [e.id, { ...e }]));
  for (const e of por.values()) {
    if (!fallado(e) || !hijos.has(e.id)) continue;
    let t = e;
    for (const vistos = new Set(); hijo.has(t.id) && !vistos.has(t.id);) { vistos.add(t.id); t = hijo.get(t.id); }
    const u = propios.get(t.id);
    if (!fallado(u)) e.reintento = u.estado === "listo" || t === e ? "hecho" : u.estado === "duda" ? "duda" : "curso";
    else Object.assign(e, { reintento: u.reintento, porQueNo: u.porQueNo, renueva: u.renueva, reintentarId: u.id });
  }
}
// El cupo es de la cuenta: si uno falló porque se acabó, ninguno se reenvía hasta que se renueve (salvo que después uno ya haya salido
// bien). Un límite de un solo modelo no frena a los demás.
function esperarCupo(lista, ahora) {
  const ultimoBien = lista.filter((e) => e.estado === "listo").map((e) => e.hasta).sort().at(-1) ?? "";
  let cupo = null;
  for (const e of lista) {
    if (!fallado(e) || !(renuevaEn(e.resultado, e.hasta) > ahora) || e.hasta < ultimoBien) continue;
    if (/opus|sonnet|haiku|fable/i.test(LIMITE.exec(e.resultado)[1])) continue;
    const t = renuevaEn(e.resultado, e.hasta);
    if (!cupo || t > cupo.t) cupo = { t, dice: motivoDeLimite(e.resultado, e.hasta) };
  }
  for (const e of lista) if (cupo && e.reintento === "si" && !(e.renueva >= cupo.t)) Object.assign(e, { renueva: cupo.t, cupo: cupo.dice });
}
// Lo que sigue programado (paso 361): {reintentos: id → cuándo, pasos: "plan:paso" → {id, tras}}.
export function programadosDe(filas) {
  const vivos = new Map();
  for (const f of [...filas].sort((a, b) => String(a.creado).localeCompare(String(b.creado)))) {
    const d = f.datos ?? {};
    if (d.programado?.id) vivos.set(d.programado.id, d.programado);
    for (const id of [d.desprogramado, d.encargado, d.reintento_de]) if (id) vivos.delete(id);
  }
  const de = [...vivos.values()];
  return { reintentos: new Map(de.filter((x) => x.cuando).map((x) => [x.id, x.cuando])), pasos: new Map(de.filter((x) => x.plan).map((x) => [`${x.plan}:${x.paso}`, { id: x.id, tras: x.tras }])) };
}
// El texto del botón: «Reintentar»; con el cupo por renovarse, a qué hora (tocarlo lo deja programado); programado, cancelarlo.
export function textoReintentar(renueva, ahora = Date.now(), programado = 0) {
  if (!programado && !(renueva > ahora)) return "Reintentar";
  const d = new Date(programado || renueva), hora = d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const dia = d.toDateString() === new Date(ahora).toDateString() ? "" : `el ${d.toLocaleDateString("es-CL", { day: "numeric", month: "short" })} `;
  return programado ? `Cancelar el reintento de ${dia ? dia : ""}las ${hora}` : `Reintentar ${dia}a las ${hora}`;
}
// Un botón que dice la hora del cupo pasa solo a «Reintentar» cuando llega, sin esperar a que algo redibuje.
export function alRenovarse(boton, renueva, programado = 0) {
  if (programado || !(renueva > Date.now())) return;
  setTimeout(() => { boton.textContent = "Reintentar"; }, renueva - Date.now() + 500);
}

export const prsDe = (d) => (Array.isArray(d?.prs) ? d.prs.filter((n) => Number.isInteger(n) && n > 0).slice(0, 5) : []);

const LIMITE = /You've hit your ([\w -]*?) ?limit\s*·\s*resets ([^()\n]+?)\s*(?:\(([^)]+)\))?\s*(?:\n|$)/i;
const HORA = /^(?:([A-Za-z]{3,9} \d{1,2}),? (?:at )?)?(\d{1,2})(?::(\d\d))?\s*([ap]m)$/i;

// Paso 309: cuándo se renueva el cupo (instante), o null si no se entiende. Lo que dice es hora de su zona: la primera vez
// que el reloj de allá marque esa hora (ese día, si lo dice) después de que falló.
const renovaciones = new Map(); // calcularlo cuesta, y el chat se redibuja seguido
export function renuevaEn(texto, desde) {
  const k = `${desde} ${LIMITE.exec(texto ?? "")?.[0]}`;
  if (!renovaciones.has(k)) renovaciones.set(k, calcularRenueva(texto, desde));
  return renovaciones.get(k);
}
function calcularRenueva(texto, desde) {
  const [, , cuando, zona = "America/Santiago"] = LIMITE.exec(texto ?? "") ?? [];
  const [, dia, h, min = "00", ap] = HORA.exec(cuando ?? "") ?? [];
  const t0 = Date.parse(desde);
  if (!h || isNaN(t0)) return null;
  let reloj;
  try { reloj = new Intl.DateTimeFormat("en-US", { timeZone: zona, hour12: false, month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }); }
  catch { return null; }
  const meta = ((h % 12) + (/pm/i.test(ap) ? 12 : 0)) * 60 + Number(min);
  const fecha = dia && new Date(`${dia}, 2000 12:00`);
  if (dia && isNaN(fecha)) return null;
  // Minuto a minuto (hasta ocho días): así no hay que hacer cuentas con los cambios de hora de cada zona.
  for (let t = Math.ceil(t0 / 60e3) * 60e3; t < t0 + 8 * 24 * 3600e3; t += 60e3) {
    const p = Object.fromEntries(reloj.formatToParts(t).map((x) => [x.type, Number(x.value)]));
    if ((p.hour % 24) * 60 + p.minute === meta && (!fecha || (p.month === fecha.getMonth() + 1 && p.day === fecha.getDate()))) return t;
  }
  return null;
}

// Por qué no se pudo, si fue por el cupo: «You've hit your 5-hour limit · resets 9:20pm (America/Santiago)».
export function motivoDeLimite(texto, desde) {
  const [, cual, cuando, zona] = LIMITE.exec(texto ?? "") ?? [];
  if (cuando === undefined) return "";
  const cupo = /5.hour|session/i.test(cual) ? "tu cupo de 5 horas de Claude" : /week/i.test(cual) ? "tu cupo semanal de Claude" : "tu cupo de Claude";
  const [, dia, h, min = "00", ap] = HORA.exec(cuando) ?? [];
  if (!h) return `Se acabó ${cupo}. Se renueva: ${cuando}.`;
  const hora = `${String((h % 12) + (/pm/i.test(ap) ? 12 : 0)).padStart(2, "0")}:${min}`;
  const d = dia && new Date(`${dia}, ${new Date(desde).getFullYear()} 12:00`);
  const fecha = d && !isNaN(d) ? ` el ${d.toLocaleDateString("es-CL", { day: "numeric", month: "long" })}` : dia ? ` (${dia})` : "";
  return `Se acabó ${cupo}. Se renueva${fecha} a las ${hora}${zona && zona !== "America/Santiago" ? ` (${zona})` : ""}.`;
}

// filas: envíos y resultados; ultimo: el mensaje que espera tu respuesta (ultimoDeLaCharla, tarjetas-datos.js);
// pidiendo: los ids que acabas de tocar en «Reintentar» y Martita todavía no contesta.
export function encargosDe(filas, ultimo, ahora = Date.now(), pidiendo = new Set(), senal = senalDe(ahora)) {
  filas = [...filas]; // llega a veces como iterador (map.values()) y se recorre dos veces
  const por = new Map(), sesiones = new Map(), hijos = new Set(), yaNo = new Set();
  for (const f of filas) {
    const s = f.datos?.sesion_claude, nombre = f.datos?.encargo_info?.sesion;
    if (s && nombre && !(sesiones.get(nombre)?.creado > f.creado)) sesiones.set(nombre, { creado: f.creado, enlace: enlaceValido(s.enlace), subs: subsDe(s), cuantas: s.cuantas ?? 0 });
    if (f.datos?.reintento_de) hijos.add(f.datos.reintento_de);
    if (f.datos?.reintento_fallo) yaNo.add(f.datos.reintento_fallo);
    const d = f.datos ?? {}, id = d.encargado ?? d.encargo_listo ?? (d.encargo_info && d.encargo_fallo);
    if (!id) continue;
    const e = por.get(id) ?? { id, texto: "", sesion: "" };
    e.texto ||= d.encargo_info?.texto ?? "";
    e.sesion ||= d.encargo_info?.sesion ?? "";
    e.modelo ||= d.encargo_info?.modelo; // paso 315
    e.titulo ||= d.encargo_info?.titulo;
    e.resumen ||= d.encargo_info?.resumen;
    if (d.encargo_info?.plan) e.plan ??= d.encargo_info.plan;
    if (d.reintento_de) e.reintentoDe = d.reintento_de;
    if (d.encargo_fallo) Object.assign(e, { desde: f.creado, hasta: f.creado, estado: "fallo", noPartio: true, resultado: limpio(f.texto) });
    else if (d.encargado) e.desde = f.creado;
    else Object.assign(e, { hasta: f.creado, estado: d.ok ?? /^Claude Code terminó/.test(f.texto) ? "listo" : "fallo", resultado: limpio(f.texto), prs: prsDe(d), ...(d.cortado && { cortado: true }) });
    por.set(id, e);
  }
  const ultimoDeSesion = new Map(); // el más nuevo mandado en cada sesión
  for (const e of por.values()) if (e.sesion && e.desde && !(ultimoDeSesion.get(e.sesion)?.desde > e.desde)) ultimoDeSesion.set(e.sesion, e);
  for (const e of por.values()) {
    if (!e.estado) {
      // El que sigue vivo no se pierde por viejo (una sesión retomada puede correr mucho después).
      const esUltimo = ultimoDeSesion.get(e.sesion) === e;
      const vivo = senal?.fresca && (senal.ids.has(e.id) || (esUltimo && senal.sesiones.has(e.sesion)));
      const duda = !vivo && dudaDe(e, senal, esUltimo, ahora);
      e.estado = vivo ? "curso" : ahora - Date.parse(e.desde) > SIN_NOTICIAS ? "perdido" : duda ? "duda" : "curso";
      if (e.estado === "duda") e.duda = duda;
    }
    const s = sesiones.get(e.sesion);
    // Un subagente solo «trabaja» si su encargo trabaja.
    if (s) Object.assign(e, { enlace: s.enlace, cuantas: s.cuantas, subs: e.estado === "curso" ? s.subs : s.subs.map((x) => (x.nombreEstado === "Trabajando" ? { ...x, nombreEstado: "Sin confirmar", tono: "aviso" } : x)) });
    if (!fallado(e)) continue;
    e.motivo = motivoDeLimite(e.resultado, e.hasta) || (e.noPartio ? e.resultado : "");
    e.renueva = renuevaEn(e.resultado, e.hasta);
    e.reintentarId = e.id;
    const porQueNo = yaNo.has(e.id) ? "El servidor ya no tiene guardado este encargo" : !e.texto ? "No quedó guardado lo que se pidió"
      : ahora - Date.parse(e.hasta ?? e.desde) >= GUARDADO ? "Pasó más de una semana y ya no se guarda lo aprobado" : "";
    if (porQueNo) Object.assign(e, { reintento: "no", porQueNo });
    else e.reintento = pidiendo.has(e.id) ? "pidiendo" : "si";
  }
  seguirReintentos(por, hijos);
  esperarCupo([...por.values()], ahora);
  const { reintentos } = programadosDe(filas);
  for (const e of por.values()) if (e.reintento === "si" && reintentos.has(e.reintentarId)) e.programado = reintentos.get(e.reintentarId);
  const lista = [...por.values()].sort((a, b) => activo(b) - activo(a) || (b.hasta ?? b.desde).localeCompare(a.hasta ?? a.desde));
  const p = pendiente(ultimo, ahora);
  return p ? [p, ...lista] : lista;
}
// Lo que se dice del estado de un encargo: con duda, la suya («Sin señal», «Ya no corre»…); cortado, así.
export const estadoVisto = (e) => ({ ...ESTADOS[e.estado], ...(e.duda && { nombre: e.duda.nombre }), ...(e.cortado && e.estado === "fallo" && { nombre: "Cortado" }) });
function pendiente(f, ahora) {
  const { encargo, encargo_voz: voz } = f?.datos ?? {};
  if (encargo && !f.datos.comando && botonesDe(f, ahora)) return { id: f.id, estado: "espera", ...(encargo.plan && { plan: encargo.plan }), texto: encargo.encargo ?? "", sesion: encargo.sesion ?? "", modelo: encargo.modelo, titulo: encargo.titulo, resumen: encargo.resumen, desde: f.creado };
  if (voz && f.autor === "martita" && ahora < voz.vence) return { id: f.id, estado: "espera", ...(voz.plan && { plan: voz.plan }), texto: voz.texto ?? "", sesion: voz.sesion ?? "", modelo: voz.modelo, titulo: voz.titulo, resumen: voz.resumen, desde: f.creado, voz: true, vence: voz.vence };
  return null;
}

// «hace 12 min», o la hora y el día.
export function cuando(iso, ahora = Date.now()) {
  const min = Math.floor((ahora - Date.parse(iso)) / 60e3);
  if (min < 1) return "recién";
  if (min < 60) return `hace ${min} min`;
  return diaYHora(iso, ahora);
}
function diaYHora(iso, ahora = Date.now()) {
  const d = new Date(iso), hora = d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return d.toDateString() === new Date(ahora).toDateString() ? hora : `${d.toLocaleDateString("es-CL", { day: "numeric", month: "short" })}, ${hora}`;
}
export function tituloDe(lista) {
  const espera = lista.some((e) => e.estado === "espera"), curso = lista.filter((e) => e.estado === "curso").length, duda = lista.filter((e) => e.estado === "duda").length;
  return ["Encargos", espera && "1 espera tu «sí»", curso && `${curso} trabajando`, duda && `${duda} sin confirmar`].filter(Boolean).join(" · ");
}
