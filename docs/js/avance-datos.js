// Paso 309: los pasos de un plan y su avance (vista «Pasos»). Funciones puras, con pruebas (tests/avance-datos.test.mjs).
// De dónde sale cada dato (lo que no se sabe queda en null y la pantalla lo dice; nunca se inventa):
//   - plan y paso de un encargo: datos.encargo_info.plan { id, paso, texto } (lo pone el cerebro al proponerlo)
//   - lo anotado a mano o por Claude Code: la sección «## Avance» de la nota del plan, una línea por paso:
//       - Paso 4: <texto del paso> | PR #314 | base de datos: no | IA: falta | sesión: area.tema | encargo: <id>
//     Lleva además «estado:» en curso · terminado · falta <cosas, con comas> · no pudo, <motivo>. Desde el paso 314 lo escribe
//     siempre el cerebro (avance.mjs), no quien hizo el encargo. Si hay varias líneas de un paso, manda la última que lo trae.
//     Sirve también para los encargos de antes, que no traen plan ni paso.
//   - si el PR está unido, publicado y qué toca: la API pública de GitHub (github.js)
import { clave, leerPlan, ABIERTAS } from "./plan-datos.js";
import { claseDeCosa, esSeguible, esDeEl, partirCosas, cosasQueFaltan, yaHechoAntes, reiniciosDe, reiniciadoEn, pedidoEn, sinLoHecho, sePuedeSeguir as sePuede } from "./cosas.js";
import { comoEsta } from "./abiertos.js";
import { arranquesDe } from "./senal.js";
import { talVezCorre } from "./encargos-datos.js";
import { resumenDeResultado } from "./tarjetas-datos.js";
import { ESTADO } from "./estados.js";

export const ESTADOS_PASO = Object.fromEntries(["listo", "curso", "duda", "toca", "fallo", "falta", "hacer"].map((k) => [k, ESTADO[k].nombre]));

const VALORES = [[/^(no|no hace falta|no lleva|no aplica)$/, "no"], [/^(falta|pendiente|sin (aplicar|publicar))$/, "falta"], [/^(si|hech[oa]|aplicad[oa]|publicad[oa]|listo)$/, "hecho"]];
const valor = (t) => VALORES.find(([re]) => re.test(clave(t)))?.[1] ?? null;
const NOMBRE_SESION = /[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*/g;
const ID = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/g;

// El estado escrito en la nota. Lo que no se entiende es algo que falta: nunca se da por terminado.
function leerEstado(t) {
  const k = clave(t);
  if (!k) return {};
  if (/^(terminad[oa]|list[oa]|hech[oa]|complet[oa])[.!]?$/.test(k)) return { estado: "terminado" };
  if (/^(en curso|trabajando|empezado)\b/.test(k)) return { estado: "curso" };
  if (/^(no pudo|fallo)\b/.test(k)) return { estado: "fallo", motivo: t.replace(/^\s*(no pudo|fall[oó])[\s,:.—-]*/i, "").trim() };
  return { estado: "falta", faltan: cosasQueFaltan(t) };
}
// Lo anotado como falta que ya se ve en otro requisito (el PR, la base de datos o la IA) no se repite. Lo demás, siempre se muestra.
const DE_PR = /^(unir|que unas|comprobar|rehacer) (el |tu )?pr\b(?: (\d+))?(?: que se cerro sin unir)?$/; // como en el cerebro (avance.mjs); clave() quita el «#»
const DE_SQL = /^(aplicar|correr)\b.*\b(sql|base de datos|migracion)\b/, DE_IA = /^publicar (el |la |para )?(tu ia|mi ia|ia|mcp|conector)\b/;
function otros(faltan, { prs, sql, ia }, reqs) {
  const yaDice = (id, declarado) => declarado === "no" || declarado === "hecho" || reqs.some((r) => r.id === id && r.estado === "falta");
  return faltan.filter((x) => {
    const k = clave(x), pr = prs.length && DE_PR.exec(k);
    return !(pr ? !pr[3] || prs.some((p) => p.n === Number(pr[3])) : DE_SQL.test(k) ? yaDice("sql", sql) : DE_IA.test(k) && yaDice("ia", ia));
  }).map((x) => ({ id: "otro", nombre: x[0].toUpperCase() + x.slice(1), estado: "falta" }));
}

export function leerAvance(contenido) {
  const filas = [], hechas = new Map(); // por paso
  let dentro = false;
  for (const linea of String(contenido ?? "").split(/\r?\n/)) {
    const titulo = /^\s{0,3}#{1,6}\s+(.*)$/.exec(linea);
    if (titulo) { dentro = /^avance\b/.test(clave(titulo[1])); continue; }
    const item = dentro && /^\s*[-*•]\s+(.*)$/.exec(linea);
    if (!item) continue;
    const [primero, ...campos] = item[1].replace(/\*\*|`/g, "").split("|").map((x) => x.trim());
    const cabeza = /^paso\s+(\d+)\s*[:.—-]?\s*(.*)$/i.exec(primero);
    const fila = { numero: cabeza ? Number(cabeza[1]) : null, texto: cabeza ? cabeza[2] : primero, prs: [], sql: null, ia: null, sesiones: [], encargos: [], estado: null, faltan: [], yaHizo: [] };
    for (const c of campos) {
      const [, nombre = "", resto = c] = /^([^:]{1,30}):\s*(.*)$/.exec(c) ?? [];
      const k = clave(nombre);
      if (/^prs?\b/.test(clave(c))) fila.prs.push(...[...c.matchAll(/#(\d{1,6})\b/g)].map((m) => Number(m[1])));
      else if (/^(base de datos|sql)$/.test(k)) fila.sql = valor(resto);
      else if (/^(ia|tu ia|mcp)$/.test(k)) fila.ia = valor(resto);
      else if (/^sesion(es)?$/.test(k)) fila.sesiones.push(...(resto.match(NOMBRE_SESION) ?? []));
      else if (/^encargos?$/.test(k)) fila.encargos.push(...(resto.match(ID) ?? []));
      else if (/^(hecha|confirmado)$/.test(k)) fila.hecha = true;
      else if (k === "ya hizo") fila.yaHizo.push(...partirCosas(resto)); // «Ya lo hice»: no vuelve a faltar
      else if (k === "estado") Object.assign(fila, leerEstado(resto));
    }
    const de = clave(fila.texto) || String(fila.numero), antes = hechas.get(de) ?? [], ya = [...antes, ...fila.yaHizo];
    hechas.set(de, [...antes, ...yaHechoAntes(fila.yaHizo)]);
    if (fila.estado === "falta" && ya.length) {
      fila.faltan = sinLoHecho(fila.faltan, ya);
      if (!fila.faltan.length) fila.estado = "terminado";
    }
    filas.push(fila);
  }
  return filas;
}

// Paso 319: «## Hitos», qué tiene que pasar para dar por terminado cada paso. Lo escribe el modo plan; lo que va después de «va:»
// lo escribe el cerebro (hitos.mjs) con lo que pudo comprobar. Map número → { hitos: [{ texto, estado: hecho | falta }], tuyo }.
//   - Paso 3: tarea D2 hecha; tarea D3 hecha | va: falta tarea D3 hecha
// tuyo: no hay nada que comprobar ni que encargar, lo confirma Agustín.
// Lo que no calza con una de estas formas lo confirma él: las mismas que entiende el cerebro (tipoDe, hitos.mjs).
function comprobable(texto) {
  const k = clave(texto), entre = /[«"“][^»"”]+[»"”]/.test(texto);
  if (/\b(no|sin)\b/.test(clave(texto.replace(/[«"“].*?[»"”]/g, " ")))) return false;
  return /^(\d+ )?prs?\b.*\bunidos?\b/.test(k) || /^(base de datos|sql)\b.*\baplicad[oa]s?$/.test(k) || /^(conector|mcp)\b.*\bpublicado$/.test(k) || /^cerebro( [0-9a-f]{7,40})? instalado$/.test(k)
    || /^(servicio .+|.+ service) reiniciado$/.test(k) || (entre && /^((nota|decision) .*\b(creada|escrita|anotada)|tarea .*\b(hecha|terminada))$/.test(k)) || /^tarea [a-z]\d{1,3}[a-z]? (hecha|terminada)$/.test(k);
}
export function leerHitos(contenido) {
  const van = new Map();
  let dentro = false;
  for (const linea of String(contenido ?? "").split(/\r?\n/)) {
    const titulo = /^\s{0,3}#{1,6}\s+(.*)$/.exec(linea);
    if (titulo) { dentro = /^hitos?\b/.test(clave(titulo[1])); continue; }
    const m = dentro && /^\s*[-*•]\s+paso\s+(\d+)\s*[:.—-]?\s*(.*)$/i.exec(linea.replace(/\*\*|`/g, ""));
    if (!m) continue;
    const [cabeza, ...campos] = m[2].split("|").map((x) => x.trim());
    const partes = (t) => t.split(";").map((x) => x.replace(/\.$/, "").trim()).filter(Boolean);
    const va = campos.find((c) => /^va\s*:/i.test(c))?.replace(/^va\s*:\s*/i, ""), faltan = new Set(partes((va ?? "").replace(/^falta\s*/i, "")).map(clave));
    const hitos = partes(cabeza).map((texto) => ({ texto, estado: va && (/^cumplido\b/i.test(va) || (/^falta\b/i.test(va) && !faltan.has(clave(texto)))) ? "hecho" : "falta" }));
    if (hitos.length) van.set(Number(m[1]), { hitos, tuyo: !hitos.some((h) => comprobable(h.texto)) });
  }
  return van;
}
// ¿A qué paso (índice) va esto? Primero por el texto (el número cambia si el plan se reordena); el número, solo si el texto no
// calza con ningún paso. null: del plan, pero sin paso.
export function pasoDe(pasos, { texto, numero }) {
  const k = clave(texto ?? "");
  if (k) {
    const igual = pasos.findIndex((p) => clave(p) === k);
    if (igual >= 0) return igual;
    // La nota de avance puede traer el comienzo del paso y no la frase entera.
    const parte = pasos.flatMap((p, i) => (k.length >= 20 && (clave(p).startsWith(k) || k.startsWith(clave(p))) ? [i] : []));
    if (parte.length === 1) return parte[0];
  }
  return Number.isInteger(numero) && numero >= 1 && numero <= pasos.length ? numero - 1 : null;
}

// Los encargos de un plan: los que lo dicen (e.plan) y los que la nota nombra (por id o, solo en la línea, por sesión). Un
// reintento hereda el paso del que no se pudo.
export function repartir(planId, pasos, avance, encargos) {
  const porPaso = pasos.map(() => []), sueltos = [];
  const porId = new Map(encargos.map((e) => [e.id, e])), nombrados = new Set(avance.flatMap((f) => f.encargos));
  // Los lugares de un encargo (índices de paso; null: sin paso), o null si no es de este plan.
  const lugar = (e, vistos = new Set()) => {
    vistos.add(e.id);
    // 1) la nota lo nombra por su id, quizás en varios pasos
    const nombrado = nombrados.has(e.id) ? avance.filter((f) => f.encargos.includes(e.id)) : [];
    if (nombrado.length) {
      const i = [...new Set(nombrado.map((f) => pasoDe(pasos, f)))], con = i.filter((x) => x !== null);
      return con.length ? con : [null];
    }
    // 2) lo trae él mismo
    if (e.plan) return e.plan.id === planId ? [pasoDe(pasos, { texto: e.plan.texto, numero: e.plan.paso })] : null;
    // 3) es un reintento
    const viejo = porId.get(e.reintentoDe);
    if (viejo && !vistos.has(viejo.id)) return lugar(viejo, vistos);
    // 4) la nota nombra su sesión, para los de antes. Una sesión sirve para varios temas: solo en líneas sin id de encargo, y
    // si la nombra una sola.
    const lineas = avance.filter((f) => !f.encargos.length && f.sesiones.includes(e.sesion));
    return lineas.length === 1 ? [pasoDe(pasos, lineas[0])] : null;
  };
  for (const e of encargos) for (const i of lugar(e) ?? []) (i === null ? sueltos : porPaso[i]).push(e);
  const fecha = (e) => e.hasta ?? e.desde ?? "";
  for (const lista of [...porPaso, sueltos]) lista.sort((a, b) => fecha(b).localeCompare(fecha(a)));
  return { porPaso, sueltos };
}

// pr: lo que dice GitHub { n, estado: "abierto"|"unido"|"cerrado", publicado: true|false|null, sql: bool|null, ia: bool|null }
// o { n } si no se pudo consultar. Devuelve los requisitos de un paso; estado: hecho | falta | nohace | nose.
export function requisitos({ prs, sql, ia, terminado, faltan = [] }, ultimo) {
  if (!prs.length) {
    // Sin PR de la web (cosas del servidor o del cerebro): vale lo que diga la nota.
    const r = [];
    if (sql === "falta" || sql === "hecho") r.push({ id: "sql", nombre: "Base de datos", estado: sql === "hecho" ? "hecho" : "falta" });
    if (ia === "falta" || ia === "hecho") r.push({ id: "ia", nombre: "Publicado para tu IA", estado: ia === "hecho" ? "hecho" : "falta" });
    return [...r, ...otros(faltan, { prs, sql, ia }, r)];
  }
  const de = (x) => (x === true ? "hecho" : x === false ? "falta" : "nose");
  // Con varios PR, todos tienen que cumplir: basta uno que falte para que falte, y uno sin saber para que no se sepa.
  const todos = (f) => { const v = prs.map(f); return v.includes("falta") ? "falta" : v.includes("nose") ? "nose" : "hecho"; };
  const unido = todos((p) => (p.estado ? de(p.estado === "unido") : "nose"));
  const pendiente = (declarado, k) => {
    if (declarado === "no") return "nohace";
    if (declarado) return declarado === "hecho" ? "hecho" : "falta";
    if (prs.some((p) => p[k] === true)) return "falta"; // el PR lo trae y nadie anotó que se hizo
    return prs.every((p) => p[k] === false) ? "nohace" : "nose";
  };
  const r = [
    // Un PR abierto no prueba que el trabajo esté completo: la sesión puede seguir, o haber quedado a medias.
    { id: "programado", nombre: "Programado", estado: unido === "hecho" ? "hecho" : ["curso", "fallo", "perdido"].includes(ultimo?.estado) ? "falta" : ultimo?.estado === "listo" && prs.some((p) => p.estado === "abierto") ? "hecho" : "nose" },
    { id: "unido", nombre: "Unido a la web", estado: unido, prs },
    { id: "sql", nombre: "Base de datos", estado: pendiente(sql, "sql") },
    { id: "web", nombre: "Publicado en la web", estado: unido === "hecho" ? todos((p) => de(p.publicado)) : unido === "nose" ? "nose" : "falta" },
    { id: "ia", nombre: "Publicado para tu IA", estado: pendiente(ia, "ia") },
  ];
  if (terminado) for (const x of r) if (x.estado === "nose") x.estado = "hecho"; // lo anotó quien lo cerró
  return [...r, ...otros(faltan, { prs, sql, ia }, r)];
}

// Lo que solo tiene sentido cuando le llega el turno al paso: comprar, pagar, decidir. Lo demás tuyo sigue a algo ya hecho
// (probar, confirmar, instalar, unir) y se muestra igual.
const esDeTurno = (cosa) => /^(que (compres|pagues|decidas|elijas|apruebes)|comprar|pagar|decidir|elegir|aprobar)\b/.test(clave(cosa));

// Lo que te toca en un paso (como mucho una cosa). ahora: para saber si ya se renovó el cupo.
function toca(n, encargos, reqs, fila, ahora, porLlegar) {
  const ultimo = encargos[0];
  if (ultimo?.estado === "espera") return { tipo: "si", paso: n, que: "Di «sí» para empezar", por: "Contesta en la tarjeta del chat." };
  if (encargos.some(talVezCorre)) return null;
  const falta = (id) => reqs.find((r) => r.id === id)?.estado === "falta";
  // No queda cómo reenviar el mismo: se le pide a Martita que lo proponga de nuevo (y espera tu «sí»).
  // Solo si el trabajo no quedó hecho por otro lado: un fallo viejo no reabre un paso terminado ni tapa lo que sigue.
  if (["fallo", "perdido"].includes(ultimo?.estado) && ultimo.reintento === "no" && !fila.terminado && !reqs.some((r) => r.id === "unido" && r.estado === "hecho"))
    return { tipo: "pedir", paso: n, que: "Pide el encargo de nuevo", por: `${ultimo.porQueNo ?? "Este ya no se puede reintentar"}.`, pedido: "proponme de nuevo el encargo de este paso", boton: "Pedir de nuevo" };
  if (["fallo", "perdido"].includes(ultimo?.estado) && ["si", "pidiendo"].includes(ultimo.reintento)) {
    const espera = ultimo.renueva && ahora < ultimo.renueva;
    return { tipo: "reintentar", paso: n, id: ultimo.reintentarId ?? ultimo.id, pidiendo: ultimo.reintento === "pidiendo", renueva: espera ? ultimo.renueva : null, ...(ultimo.programado && { programado: ultimo.programado }),
      que: ultimo.programado ? "Se reintenta solo cuando se renueve tu cupo" : espera ? "Puedes dejarlo programado para cuando se renueve tu cupo" : "Ya puedes reintentar", por: (espera && ultimo.cupo) || ultimo.motivo || "No pudo terminar." };
  }
  // Después del fallo: no se pide unir un trabajo que quedó a medias.
  const abierto = fila.prs.find((p) => p.estado === "abierto");
  if (abierto && !["fallo", "perdido"].includes(ultimo?.estado)) return { tipo: "unir", paso: n, que: "Une el cambio", por: "Primero ves qué trae; se une con tu «sí».", pr: abierto.n };
  if (reqs.find((r) => r.id === "unido" && r.estado !== "hecho")) return null;
  if (falta("sql")) return { tipo: "pedir", paso: n, que: "Pide que se aplique el cambio en la base de datos", por: "El PR ya está unido.", pedido: "aplica el SQL", boton: "Pedir que se aplique" };
  if (falta("ia")) return { tipo: "pedir", paso: n, que: "Pide que se publique para tu IA", por: "El PR ya está unido.", pedido: "publica el conector para mi IA", boton: "Pedir que se publique" };
  // Anotado solo como «falta aplicar…» o «publicar…», sin requisito propio: el mismo botón para pedirlo.
  const anotado = reqs.filter((r) => r.id === "otro" && r.estado === "falta").map((r) => clave(r.nombre));
  if (anotado.some((k) => DE_SQL.test(k))) return { tipo: "pedir", paso: n, que: "Pide que se aplique el cambio en la base de datos", por: "Quedó anotado como pendiente.", pedido: "aplica el SQL", boton: "Pedir que se aplique" };
  if (anotado.some((k) => DE_IA.test(k))) return { tipo: "pedir", paso: n, que: "Pide que se publique para tu IA", por: "Quedó anotado como pendiente.", pedido: "publica el conector para mi IA", boton: "Pedir que se publique" };
  const sinCampo = anotado.map((k) => /^unir el pr (\d+)$/.exec(k)).find(Boolean);
  if (sinCampo && !fila.prs.length && !["fallo", "perdido"].includes(ultimo?.estado)) {
    const pr = Number(sinCampo[1]), esta = comoEsta(pr);
    if (esta === "abierto") return { tipo: "unir", paso: n, que: "Une el cambio", por: "Primero ves qué trae; se une con tu «sí».", pr };
    if (esta === "nosabe") return { tipo: "unir", paso: n, que: `PR #${pr} sin comprobar`, por: "GitHub no contesta.", pr, sinComprobar: true };
    return { tipo: "pedir", paso: n, que: "Confirma si quedó listo", por: `El PR #${pr} ya no está abierto.`, suyas: [reqs.find((r) => /^unir el pr \d+$/.test(clave(r.nombre))).nombre], boton: "Ya está listo" };
  }
  // Paso 362: de lo que queda, lo suyo y los reinicios. El trabajo pendiente no le toca: se muestra y se sigue con un encargo.
  const todas = reqs.filter((r) => r.id === "otro" && r.estado === "falta").map((r) => r.nombre), quedan = todas.filter((x) => !(porLlegar && esDeTurno(x)));
  const de = (clase) => quedan.filter((x) => claseDeCosa(x, fila.hito) === clase);
  const suyas = de("el"), reinicios = de("reinicio"), trabajo = de("trabajo");
  const confirmar = { tipo: "pedir", paso: n, pedido: "márcalo terminado: ya quedó listo", boton: "Ya está listo" };
  const falta_ = (l) => `Falta ${unir(l.map((x) => x[0].toLowerCase() + x.slice(1)))}`;
  if (reinicios.length) {
    const comandos = reinicios.map((x) => (/cerebro/i.test(x) ? "reiniciar martita" : x));
    const servicios = reiniciosDe(comandos);
    return { tipo: "reiniciar", paso: n, servicios, quedan: comandos, que: `Reinicia ${unir(servicios)}`, por: suyas.length ? `${falta_(suyas)}.` : "Martita te pide tu «sí» si hace falta." };
  }
  if (suyas.length && trabajo.length) return { tipo: "hacer", paso: n, quedan: suyas, que: falta_(suyas), por: "También queda trabajo en este paso." };
  if (suyas.length && !/^que confirmes/i.test(suyas[0])) return { ...confirmar, quedan: suyas, que: falta_(suyas), por: "Cuando esté hecho, márcalo." };
  if (suyas.length || (!reqs.some((r) => r.cuando) && quedan.length === todas.length && !trabajo.length && !fila.hito && !fila.terminado && !fila.prs.length && ultimo?.estado === "listo")) return { ...confirmar, que: "Confirma si quedó listo", por: "Claude Code terminó y no hay cómo comprobarlo." };
  return null;
}

// Un reinicio anotado como pendiente está hecho si el servicio partió después de que terminó el encargo que lo pidió, sin
// importar desde dónde se reinició. Queda como hecho, con su hora.
function darPorReiniciado(reqs, fila, hasta, arranques) {
  for (const r of reqs.filter((x) => x.id === "otro" && claseDeCosa(x.nombre, fila.hito) === "reinicio")) {
    const servicios = reiniciosDe([/cerebro/i.test(r.nombre) ? "reiniciar martita" : r.nombre]);
    const cuando = reiniciadoEn(servicios, pedidoEn(servicios, hasta, fila.prs), arranques);
    if (cuando) Object.assign(r, { estado: "hecho", cuando });
  }
}

// Paso 313: ¿ya hay un avance que mostrar? Manda lo que consta y no si estás en modo plan: un plan aprobado que se retoma conserva
// lo hecho. aprobado: lo que dice la lista de planes. Un encargo que espera tu «sí» todavía no parte.
export const hayAvance = ({ planId, contenido, encargos = [], aprobado = false, pasos = [], activo = false }) =>
  aprobado || leerAvance(contenido).length > 0 || encargos.some((e) => e.plan?.id === planId && e.estado !== "espera")
  // Paso 330: uno sin sesiones no espera ningún encargo: fuera del modo plan ya está en marcha.
  || (!activo && pasos.length > 0 && sinSesiones({ planId, pasos, contenido, encargos }));
// Paso 330: un plan sin sesiones: todos sus pasos los confirma él, y no tiene encargos ni PR.
export function sinSesiones({ planId, pasos, contenido, encargos = [] }) {
  const hitos = leerHitos(contenido);
  return pasos.every((_, i) => hitos.get(i + 1)?.tuyo) && !leerAvance(contenido).some((f) => f.prs.length || f.sesiones.length || f.encargos.length)
    && !encargos.some((e) => e.plan?.id === planId);
}
// Qué muestra «Pasos»: "avance", "preparacion" o "cargando". leyo: ya se leyeron sus encargos; aprobado: null si la lista de planes
// todavía no llega. Mientras falte saber algo no se dice «Por hacer» de un paso que quizás está hecho.
export const quePasos = ({ planId, leyo, aprobado, ...x }) => !planId ? "preparacion" : !leyo ? "cargando"
  : hayAvance({ planId, aprobado: aprobado === true, ...x }) ? "avance" : aprobado === null ? "cargando" : "preparacion";
// Mientras se planea: los mismos pasos, todos por hacer.
export const preparacionDe = (pasos, contenido = "") => {
  const hitos = leerHitos(contenido);
  return { aprobado: false, pasos: pasos.map((texto, i) => ({ numero: i + 1, texto, estado: "hacer", hitos: hitos.get(i + 1)?.hitos ?? [] })) };
};

// Todo lo que dibuja la vista de un plan aprobado. prs: Map número → lo que dice GitHub.
// Lo que además se comprueba solo (PR, base de datos, IA), con las palabras del cerebro: mientras quede algo, lo suyo no termina el paso.
const loQueResta = (reqs) => reqs.filter((r) => r.id !== "otro" && !["hecho", "nohace"].includes(r.estado)).flatMap((r) => (r.id === "sql" ? ["aplicar la base de datos"] : r.id === "ia" ? ["publicar para tu IA"]
  : (r.prs ?? []).filter((p) => !["unido", "cerrado"].includes(p.estado)).map((p) => `${p.estado === "abierto" ? "unir" : "comprobar"} el PR #${p.n}`)));
// Lo que se le dice de una cosa suya, y el nombre de su botón.
export const suyaDicha = (x) => (/^que confirmes/i.test(x) ? { que: "Confirma si quedó listo", boton: "Ya está listo" } : { que: `Falta ${x[0].toLowerCase()}${x.slice(1)}`, boton: "Ya lo hice" });
export function avanceDe({ planId, pasos, contenido, encargos, prs = new Map(), ahora = Date.now(), arranques = arranquesDe() }) {
  const avance = leerAvance(contenido), hitos = leerHitos(contenido), { porPaso, sueltos } = repartir(planId, pasos, avance, encargos);
  let antes = false; // hay un paso anterior sin terminar
  const lista = pasos.map((texto, i) => {
    const filas = avance.filter((f) => pasoDe(pasos, f) === i), suyos = porPaso[i];
    const numeros = [...new Set(filas.flatMap((f) => f.prs))];
    const ultimoDe = (k) => filas.map((f) => f[k]).filter(Boolean).at(-1) ?? null;
    // Uno cerrado sin unir y reemplazado por otro no cuenta.
    const todosPrs = numeros.map((n) => ({ n, ...prs.get(n) })), vivos = todosPrs.filter((x) => x.estado !== "cerrado");
    const dicho = filas.filter((f) => f.estado).at(-1); // lo último que se anotó manda
    const fila = { prs: vivos.length || dicho?.estado === "terminado" ? vivos : todosPrs, sql: ultimoDe("sql"), ia: ultimoDe("ia"), terminado: dicho?.estado === "terminado", faltan: dicho?.faltan ?? [], hito: hitos.has(i + 1) };
    // Paso 322: su tarea está Hecha. Si la marcaste tú, el plan te cree aunque quede algo sin unir; un PR nuevo va en otra tarea.
    const hecha = dicho?.estado === "terminado" && dicho.hecha;
    const reqs = requisitos(fila, suyos[0]);
    darPorReiniciado(reqs, fila, Date.parse(suyos.find((e) => e.hasta)?.hasta), arranques);
    const porReinicio = !fila.hito && dicho?.estado === "falta" && reqs.some((r) => r.cuando) && reqs.every((r) => r.estado === "hecho" || r.estado === "nohace");
    const pendiente = hecha ? null : toca(i + 1, suyos, reqs, fila, ahora, antes);
    // Lo suyo, una por una: cada cosa lleva su «Ya lo hice», haya o no también trabajo pendiente.
    const suyas = hecha || suyos.some((e) => talVezCorre(e) || e.estado === "espera") ? [] : reqs.filter((r) => r.id === "otro" && r.estado === "falta" && esDeEl(r.nombre, fila.hito) && !(antes && esDeTurno(r.nombre))).map((r) => r.nombre);
    // Sin PR de la web no hay cómo comprobarlo: solo termina si la nota lo dice.
    // Con hito, termina cuando el cerebro lo comprobó (paso 319).
    const completo = hecha || porReinicio ? true : fila.terminado ? !reqs.some((r) => r.estado === "falta") : !fila.hito && fila.prs.length > 0 && reqs.every((r) => r.estado === "hecho" || r.estado === "nohace");
    const ultimo = suyos[0];
    const estado = suyos.some((e) => e.estado === "curso") ? "curso"
      : suyos.some((e) => e.estado === "duda") ? "duda"
      : pendiente && pendiente.tipo !== "reintentar" ? "toca"
      : completo ? "listo"
      : ["fallo", "perdido"].includes(ultimo?.estado) || (!ultimo && dicho?.estado === "fallo") ? "fallo"
      // Solo le queda esperar el turno: está por hacer, no detenido.
      : antes && reqs.some((r) => r.id === "otro" && esDeTurno(r.nombre)) ? "hacer"
      // Si GitHub no contesta y la nota no lo da por terminado, falta: qué, lo dicen los requisitos («Sin comprobar»).
      : "falta";
    const porLlegar = antes && estado !== "listo";
    antes ||= estado !== "listo";
    const motivo = dicho?.estado === "fallo" ? dicho.motivo : "";
    // Lo que queda por hacer y no es de él: se muestra en el paso.
    const pendientes = ["listo", "curso", "duda"].includes(estado) ? [] : reqs.filter((r) => r.id === "otro" && esSeguible(r.nombre, fila.hito)).map((r) => r.nombre);
    return { numero: i + 1, texto, estado, porLlegar, motivo, pendientes, suyas: estado === "listo" ? [] : suyas, resta: loQueResta(reqs), conHito: fila.hito, dicho: dicho?.estado ?? null, hitos: hitos.get(i + 1)?.hitos ?? [], faltan: fila.faltan, requisitos: reqs, encargos: suyos, toca: ["listo", "curso", "duda"].includes(estado) ? null : pendiente };
  });
  // Un paso que solo confirma Agustín le toca cuando los de antes ya terminaron.
  const sigue = lista.find((p) => p.estado !== "listo");
  if (sigue?.estado === "falta" && !sigue.encargos.length && !sigue.dicho && hitos.get(sigue.numero)?.tuyo) {
    sigue.estado = "toca";
    sigue.toca = { tipo: "pedir", paso: sigue.numero, que: "Confirma si quedó listo", por: "Este paso lo haces tú: márcalo cuando esté.", pedido: "márcalo terminado: ya quedó listo", boton: "Ya está listo" };
  }
  // Lo suyo de un paso al que no le llegó el turno (comprar, decidir…) todavía no le toca: se activa cuando terminen los de
  // antes. Probar o confirmar algo ya hecho sí, y también unir, reintentar, reiniciar o pedir lo que sigue a un PR.
  // Paso 330: a qué paso espera cada uno (van en orden: el anterior sin terminar) y cuáles puede marcar él, sin pasar por Martita:
  // los que confirma él y no tienen nada vivo ni un PR sin unir. Paso 362: y sin trabajo, reinicios ni otro requisito pendiente.
  const aMano = pasos.length > 0 && sinSesiones({ planId, pasos, contenido, encargos });
  let anterior = null;
  for (const p of lista) {
    const hecho = p.estado === "listo";
    p.espera = !hecho && !aMano && !p.encargos.length ? anterior : null;
    if (!hecho) anterior = p.numero;
    const tuyo = aMano || !!hitos.get(p.numero)?.tuyo || !!p.toca?.pedido?.startsWith("márcalo terminado");
    const sinUnir = (p.requisitos.find((r) => r.id === "unido")?.prs ?? []).some((x) => x.estado !== "unido");
    const queda = !aMano && (p.estado === "fallo" || p.requisitos.some((r) => (r.id === "otro" ? claseDeCosa(r.nombre, p.conHito) !== "el" : r.estado === "falta")));
    p.marcar = !hecho && tuyo && !queda && !sinUnir && !p.encargos.some((e) => talVezCorre(e) || e.estado === "espera");
    if (p.marcar && p.toca?.pedido?.startsWith("márcalo terminado")) p.toca.marcar = true;
  }
  // El que no pudo y es el que sigue se propone de nuevo con el mismo camino de «Comenzar», no pidiéndolo por escrito.
  const primero = lista.find((p) => p.estado !== "listo");
  if (primero?.toca?.pedido?.startsWith("proponme de nuevo") && ["falta", "fallo", null].includes(primero.dicho) && sePuedeSeguir(primero) && !sinConfirmar(primero)) primero.toca.comenzar = true;
  for (const p of lista) {
    if (p.toca?.suyas && !p.suyas.length) p.suyas = p.toca.suyas;
    if (p.toca && p.suyas.length) Object.assign(p.toca, { suyas: p.suyas, resta: p.resta });
  }
  const orden = { si: 0, unir: 1, reintentar: 2, reiniciar: 3, pedir: 3, hacer: 3 };
  const teToca = lista.map((p) => p.toca).filter(Boolean).sort((a, b) => orden[a.tipo] - orden[b.tipo] || a.paso - b.paso);
  const anotado = aMano || avance.length > 0 || lista.some((p) => p.encargos.length) || sueltos.length > 0;
  return { pasos: lista, sueltos, aMano, teToca, anotado, comenzar: porComenzar(lista, sueltos, teToca), ...resumir(lista, sueltos) };
}

// ¿Lo que falta deja seguirlo con un encargo? Nada que se espere ni un reinicio y, si hay algo tuyo, también trabajo.
// La regla es la de cosas.js, la misma con que Martita acepta o no el toque.
const sePuedeSeguir = (p) => sePuede(p.faltan ?? [], p.conHito);

// Un PR suyo que GitHub no confirma: quizás ya está hecho o por unir, así que no se ofrece hacerlo de nuevo.
const sinConfirmar = (p) => !!p.requisitos?.some((r) => r.prs?.some((x) => x.viejo && x.estado !== "cerrado"));

// Paso 319: el paso que se puede comenzar { numero, texto, hitos, seguir }, o null. Solo si nada corre ni te espera: el que sigue en orden.
// El cerebro lo vuelve a comprobar, arma el encargo y espera tu «sí»: esto solo decide si se ve el botón.
function porComenzar(pasos, sueltos, teToca) {
  if (pasos.some((x) => x.estado !== "listo" && sinConfirmar(x)) || teToca.some((t) => t.tipo !== "hacer") || [...pasos.flatMap((p) => p.encargos), ...sueltos].some((e) => talVezCorre(e) || e.estado === "espera")) return null;
  const p = pasos.find((x) => x.estado !== "listo");
  if (!p || !(p.estado === "falta" || (p.estado === "fallo" && !p.toca && !p.encargos.length) || p.toca?.tipo === "hacer") || p.dicho === "curso" || !sePuedeSeguir(p)) return null;
  return { numero: p.numero, texto: p.texto, hitos: p.hitos, seguir: ["falta", "fallo"].includes(p.dicho) };
}

// Paso 361: ¿se ofrece «Partir solo» en este paso? Solo en el que viene justo después del primero que falta, sin nada suyo en
// marcha. Devuelve el paso al que esperaría, o null.
export function porPartirSolo(a, numero) {
  const p = a.pasos[numero - 1];
  if (!p || !a.aprobado || a.aMano || a.pasos.findIndex((x) => x.estado !== "listo") !== numero - 2) return null;
  if (sinConfirmar(p) || p.toca || p.dicho === "curso" || !["falta", "hacer"].includes(p.estado) || !sePuedeSeguir(p)) return null;
  return (p.encargos ?? []).some((e) => talVezCorre(e) || e.estado === "espera") ? null : numero - 1;
}

// Paso 332: ¿se ofrece «Lanzar una sesión» en este paso? Solo en uno pendiente de un plan aprobado, sin nada en marcha, sin PR
// por unir o comprobar y sin algo que te toque: si no, podría repetirse un trabajo ya hecho.
export function porLanzar(a, numero) {
  const p = a.pasos[numero - 1];
  if (!p || !a.aprobado || a.aMano || sinConfirmar(p) || (p.toca && p.toca.tipo !== "hacer") || p.dicho === "curso" || !["falta", "hacer", "toca"].includes(p.estado)) return false;
  if (!sePuedeSeguir(p)) return false;
  return ![...(p.encargos ?? []), ...(a.sueltos ?? [])].some((e) => talVezCorre(e) || e.estado === "espera");
}

const unir = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} y ${l.at(-1)}` : String(l[0]));
function resumir(pasos, sueltos) {
  const de = (e) => pasos.filter((p) => p.estado === e).map((p) => p.numero);
  const frase = (l, uno, varios) => (l.length ? [l.length > 1 ? `Los pasos ${unir(l)} ${varios}.` : `El paso ${l[0]} ${uno}.`] : []);
  const listos = de("listo").length;
  const titulo = `${listos} de ${pasos.length} terminados`;
  const resumen = listos === pasos.length ? "El plan está completo y publicado."
    : [...frase(de("toca"), "te espera", "te esperan"), ...frase(de("fallo"), "no pudo terminar", "no pudieron terminar"), ...frase(de("curso"), "está trabajando", "están trabajando"), ...frase(de("duda"), "no se sabe si corre", "no se sabe si corren")].join(" ") || "Nada en curso.";
  // Una sesión por fila, aunque sirva para varios pasos.
  const porSesion = new Map();
  for (const [paso, lista] of [...pasos.map((p) => [p.numero, p.encargos]), [null, sueltos]]) for (const e of lista.filter((x) => x.estado === "curso")) {
    const c = porSesion.get(e.id) ?? { e, pasos: [] };
    if (paso) c.pasos.push(paso);
    porSesion.set(e.id, c);
  }
  const corriendo = [...porSesion.values()];
  return { titulo, resumen, corriendo };
}

// ---------- Paso 316: cómo va un plan en la lista ----------
// Los PR que hay que consultar: los de líneas que no están dadas por terminadas (la API anónima de GitHub da poco cupo).
export function prsPendientes(planes) {
  const n = new Set();
  for (const p of planes) {
    const filas = leerAvance(p.contenido);
    for (const f of filas) {
      const ultima = filas.filter((x) => x.estado && pasoDe(p.pasos, x) === pasoDe(p.pasos, f)).at(-1);
      if (ultima?.estado !== "terminado") for (const pr of f.prs) n.add(pr);
    }
  }
  // Los planes vienen del más nuevo al más antiguo: si no alcanza el cupo, primero los de ahora.
  return [...n];
}

// Lo que falta de ti, en orden: 0 decidir sobre algo que falló, 1 dar el «sí» o decidir, 2 unir un PR, 3 base de datos, IA o reiniciar, 4 probar.
const mayuscula = (t) => t[0].toUpperCase() + t.slice(1);
const porQue = (e, motivo) => e?.cupo || motivo || e?.motivo || (e ? resumenDeResultado(e.resultado).resumen : "") || "No quedó dicho por qué.";
const fallado = (e) => e?.estado === "fallo" || e?.estado === "perdido";
const reenvio = (e) => (fallado(e) && ["si", "pidiendo"].includes(e.reintento) ? { reintentar: { id: e.reintentarId ?? e.id, pidiendo: e.reintento === "pidiendo", renueva: e.renueva ?? null, ...(e.programado && { programado: e.programado }) } } : {});

function faltaDe(p) {
  const n = p.numero, ultimo = p.encargos[0], de = (orden, que, k = que) => ({ orden, paso: n, que, clave: k });
  if (["listo", "curso", "duda"].includes(p.estado)) return [];
  if (ultimo?.estado === "espera") return [de(1, `Di «sí» para empezar el paso ${n}`)];
  // Lo que quedó a medias no se pide unir ni instalar: primero hay que decidir qué hacer.
  // La nota puede decirlo sin que quede el encargo (uno viejo): ahí tampoco se pide unir.
  if (p.estado === "fallo" || fallado(ultimo) || (!ultimo && p.dicho === "fallo")) return [{ ...de(0, `Decidir sobre el paso ${n}, que no pudo`), razon: porQue(ultimo, p.motivo), ...reenvio(ultimo) }];
  const van = [], prs = p.requisitos.find((r) => r.id === "unido")?.prs ?? [];
  for (const pr of prs) {
    // Si GitHub no contesta (o solo queda lo de antes), manda lo que anotó la nota: unir, rehacer o nada (comprobar no es tuyo).
    let estado = pr.estado;
    if ((!estado || pr.viejo) && p.dicho === "falta") {
      const verbo = p.faltan.map((x) => DE_PR.exec(clave(x))).find((m) => Number(m?.[3]) === pr.n)?.[1];
      estado = !verbo || verbo === "comprobar" ? null : verbo === "rehacer" ? "cerrado" : "abierto";
    }
    if (estado === "abierto" && (!pr.estado || pr.viejo)) van.push(de(2, `PR #${pr.n} sin comprobar`));
    else if (estado === "abierto") van.push(de(2, `Unir el PR #${pr.n}`));
    else if (estado === "cerrado") van.push(de(2, `Decidir sobre el PR #${pr.n}, que se cerró sin unir`));
  }
  for (const r of p.requisitos.filter((x) => x.estado === "falta")) {
    if (r.id === "sql") van.push(de(3, "Aplicar la base de datos"));
    else if (r.id === "ia") van.push(de(3, "Publicar para tu IA"));
    else if (r.id === "otro") {
      const k = clave(r.nombre), clase = claseDeCosa(r.nombre, p.hitos.length > 0);
      if (clase === "trabajo" || (p.porLlegar && esDeTurno(r.nombre))) continue;
      if (/^que confirmes/.test(k)) van.push(de(4, `Confirmar si quedó listo el paso ${n}`));
      else if (clase === "reinicio") van.push(de(3, /cerebro/.test(k) ? "Reiniciar martita" : mayuscula(r.nombre)));
      else van.push(de(4, mayuscula(r.nombre), `${n} ${r.nombre}`));
    }
  }
  if (!van.length && p.toca?.que === "Confirma si quedó listo") van.push(de(4, `Confirmar si quedó listo el paso ${n}`));
  return van;
}

const SEMANA = 7 * 24 * 3600e3;
// estado: preparacion | toca | ejecutando | terminado | espera. falta: lo primero tuyo { que, paso, razon? }; mas: cuántas más.
export function estadoDePlan({ planId, pasos, contenido, encargos = [], prs = new Map(), aprobado = false, ahora = Date.now(), arranques = arranquesDe() }) {
  // De un paso ya anotado como terminado, lo que GitHub dijo antes de quedar definitivo puede estar viejo.
  const filas = leerAvance(contenido);
  const cerrados = new Set(filas.filter((f) => f.estado === "terminado").flatMap((f) => f.prs));
  const sirven = new Map([...prs].filter(([n, p]) => p.final || !cerrados.has(n)));
  const a = avanceDe({ planId, pasos, contenido, encargos, prs: sirven, ahora, arranques });
  const { porPaso, sueltos } = repartir(planId, pasos, filas, encargos);
  const suyos = [...new Set([...porPaso.flat(), ...sueltos])];
  const hechos = a.pasos.filter((p) => p.estado === "listo").length, total = pasos.length;
  const terminado = total > 0 && hechos === total;

  const todo = a.pasos.flatMap(faltaDe);
  // Un encargo del plan sin paso: espera tu «sí», o falló y después de él no hubo otro.
  const fecha = (e) => e.hasta ?? e.desde ?? "";
  const nuevo = [...suyos].sort((x, y) => fecha(y).localeCompare(fecha(x)))[0];
  // Paso 330: lo que era de un paso que quitaste ya no se te pregunta.
  const quitados = new Set(filas.filter((f) => /^quitado\b/i.test(f.texto)).flatMap((f) => f.encargos));
  for (const e of a.sueltos.filter((x) => !quitados.has(x.id))) {
    if (e.estado === "espera") todo.push({ orden: 1, que: "Di «sí» para empezar", clave: e.id });
    // A la semana ya no se puede reintentar ni hay cómo cerrarlo: deja de pesar.
    else if (e === nuevo && fallado(e) && !terminado && ahora - Date.parse(fecha(e)) < SEMANA) todo.push({ orden: 0, que: "Decidir sobre un encargo que no pudo", razon: porQue(e), clave: e.id, ...reenvio(e) });
  }
  // Paso 362: lo que quedó por decidir en la nota de un plan aprobado. Mientras se planea es la conversación misma.
  const abiertas = aprobado ? leerPlan(contenido).ideas.filter((i) => ABIERTAS.includes(i.estado)).length : 0;
  if (abiertas) todo.push({ orden: 1, que: abiertas === 1 ? "Decidir una cosa" : `Decidir ${abiertas} cosas`, clave: "decidir" });
  todo.sort((x, y) => x.orden - y.orden || (x.paso ?? 0) - (y.paso ?? 0));
  const vistas = new Set(), faltan = todo.filter((x) => !vistas.has(x.clave) && vistas.add(x.clave));

  const corre = suyos.some((e) => e.estado === "curso"), duda = suyos.some((e) => e.estado === "duda");
  const empezado = hayAvance({ planId, contenido, encargos, aprobado, pasos });
  const estado = faltan.length ? "toca" : corre ? "ejecutando" : duda ? "sinsenal" : terminado ? "terminado" : empezado ? "espera" : "preparacion";
  const paso = a.pasos.find((p) => p.encargos.some((e) => e.estado === "curso")) ?? a.pasos[(faltan[0]?.paso ?? 0) - 1] ?? a.pasos.find((p) => p.estado !== "listo");
  const primero = faltan[0];
  const comenzar = estado === "espera" ? a.comenzar : null; // paso 319
  const resueltos = a.pasos.flatMap((p) => [...p.requisitos.filter((r) => r.cuando).map((r) => ({ paso: p.numero, que: r.nombre, cuando: r.cuando })),
    ...(p.requisitos.find((r) => r.id === "unido")?.prs ?? []).filter((x) => x.unidoEn).map((x) => ({ paso: p.numero, que: `PR #${x.n} unido`, cuando: x.unidoEn }))]);
  return { estado, resueltos, hechos, total, pasos: a.pasos.map((p) => p.estado), sinAnotar: estado === "espera" && !hechos && !filas.length && !suyos.length,
    teToca: a.teToca, // paso 352: cada cosa con su botón
    faltan: faltan.map((x) => ({ que: x.que, paso: x.paso ?? null, orden: x.orden, clave: x.clave, ...(x.razon && { razon: x.razon }) })), // paso 328: la bandeja
    actual: terminado || !paso ? null : { numero: paso.numero, texto: paso.texto },
    falta: primero ? { que: primero.que, paso: primero.paso ?? null, ...(primero.razon && { razon: primero.razon }), ...(primero.reintentar && { reintentar: primero.reintentar }) } : null, mas: Math.max(0, faltan.length - 1), comenzar };
}
