// Paso 290: qué mensajes de Martita se ven como tarjeta (encargos a Claude Code y comandos en el servidor) y qué dice cada
// una: título, sesión, resumen, estado y los detalles que se despliegan. La misma en el chat, por voz y en la pestaña
// Encargos. Un encargo tiene UNA tarjeta de propuesta que va cambiando de estado, y otra con su resultado al terminar.
// Funciones puras, con pruebas (tests/tarjetas.test.mjs); las dibuja tarjetas.js.
import { comoEsta } from "./abiertos.js";
import { botonesDe } from "./aprobar.js";
import { ESTADOS, limpio, prsDe, activo as activoEncargo, estadoVisto } from "./encargos-datos.js";

const corto = (t, max) => {
  const x = String(t ?? "").replace(/\*\*|`/g, "").replace(/\s+/g, " ").trim();
  return x.length <= max ? x : `${x.slice(0, max).replace(/\s+\S*$/, "")}…`;
};
// Los encargos de antes no traen título ni resumen: salen de su sesión («web.menu» → «Web - menu») y de lo que se pidió.
export function tituloDeEncargo({ titulo, sesion }) {
  if (titulo) return titulo;
  const [area, tema] = String(sesion ?? "").split(".");
  return tema ? `${area.charAt(0).toUpperCase()}${area.slice(1)} - ${tema.replaceAll("-", " ")}` : "Encargo a Claude Code";
}
export const resumenDeEncargo = (e) => e.resumen || corto(e.texto, 160) || "No quedó guardado qué se pidió.";

// El primer párrafo cuenta el resultado; lo demás se despliega.
export function resumenDeResultado(texto) {
  const t = String(texto ?? "").trim(), resumen = corto(t.split(/\n\s*\n|\n(?=\s*[-*•\d])/)[0], 220);
  return { resumen, hayMas: corto(t, Infinity) !== resumen };
}

// Paso 308: lo que lleva la tarjeta de un encargo mandado: el enlace a su sesión de Claude, sus sub sesiones y «Reintentar».
export function sesionDeEncargo(e) {
  const nota = e.reintento === "hecho" ? "Ya lo reintentaste: mira el más nuevo." : e.reintento === "curso" ? "Se está reintentando: mira el más nuevo." : e.reintento === "duda" ? "Lo reintentaste, pero no se sabe si corre: mira el más nuevo."
    : e.reintento === "no" ? `${e.porQueNo ?? "Este ya no se puede reintentar"}: pídeselo de nuevo a Martita.` : e.programado ? "Queda programado: se reintenta solo cuando se renueve tu cupo." : e.renueva > Date.now() ? e.cupo ?? "" : "";
  return { ...(e.enlace && { enlace: e.enlace }), ...(e.subs?.length && { subs: e.subs, cuantas: Math.max(e.cuantas, e.subs.length) }),
    ...(["si", "pidiendo"].includes(e.reintento) && { reintentar: e.reintentarId ?? e.id, pidiendo: e.reintento === "pidiendo", ...(e.renueva > Date.now() && { renueva: e.renueva }), ...(e.programado && { programado: e.programado }) }), ...(nota && { nota }) };
}

// Paso 315: con qué modelo lo hace Claude Code. Los de antes no lo dicen, y cualquier otra cosa no se muestra.
export const modeloDeEncargo = (e) => ({ sonnet: "Sonnet", opus: "Opus" })[e?.modelo] ?? "";

export const pasoDeTarjeta = (plan) => (Number.isInteger(plan?.paso) ? { paso: plan.paso } : {});

// Lo que se propuso en un mensaje, venga del chat o de la voz, con la misma forma.
export function propuestaDe(f) {
  const { encargo: c, encargo_voz: v } = f?.datos ?? {};
  if (f?.autor !== "martita" || !(c || v)) return null;
  return { id: c?.id ?? v?.id ?? null, texto: c?.encargo ?? v?.texto ?? "", sesion: (c ?? v).sesion ?? "", titulo: (c ?? v).titulo, resumen: (c ?? v).resumen,
    modelo: (c ?? v).modelo, sigue: (c ?? v).sigue, voz: !c, vence: v?.vence, plan: (c ?? v).plan };
}
// El mensaje que espera tu respuesta: el último, saltándose los avisos de otros encargos que terminaron entremedio.
export function ultimoDeLaCharla(filas) {
  for (let i = filas.length - 1; i >= 0; i--) if (!filas[i].datos?.encargo_listo) return filas[i];
  return null;
}
const espera = (f, ahora) => { const p = propuestaDe(f); return p?.voz ? ahora < p.vence : !!botonesDe(f, ahora); };
// Cuándo deja de esperar (para redibujar justo ahí), o null.
export function venceA(f, ahora = Date.now()) {
  if (f?.autor === "martita" && f.datos?.unir_voz) return ahora < f.datos.unir_voz.vence ? f.datos.unir_voz.vence : null;
  if (!f || !(propuestaDe(f) || f.datos?.comando || f.datos?.unir) || !espera(f, ahora)) return null;
  return propuestaDe(f)?.voz ? f.datos.encargo_voz.vence : Date.parse(f.creado) + 10 * 60e3;
}

const COMANDOS = {
  espera: ESTADOS.espera, contestando: { nombre: "Un momento…", tono: "acento" }, listo: { nombre: "Hecho", tono: "bien" },
  fallo: { nombre: "Falló", tono: "alerta" }, no: { nombre: "No se corrió", tono: "suave" }, repetida: { nombre: "Sigue más abajo", tono: "suave" },
};
const ENCARGOS = { ...ESTADOS, contestando: COMANDOS.contestando, no: { nombre: "No se mandó", tono: "suave" }, cancelado: { nombre: "Cancelado", tono: "suave" } };

// filas: la conversación, de lo más viejo a lo más nuevo; encargos: los de encargosDe (envíos y resultados).
// Devuelve la tarjeta de ese mensaje, { texto } si es un mensaje corriente que va más corto, o null si va tal cual.
export function tarjetaDe(f, filas, encargos = [], ahora = Date.now()) {
  if (f?.autor !== "martita") return null;
  const d = f.datos ?? {};
  if (d.encargo_listo) return resultado(f, encargos, prsUnidos(filas));
  if (d.comando) return comando(f, filas, ahora);
  if (d.unir || d.unir_voz) return pr(f, filas, ahora);
  if (d.ejecutado) return ejecutado(f);
  const p = propuestaDe(f);
  if (!p) return null;
  const aqui = filas.indexOf(f);
  // Te la volvió a preguntar: la tarjeta ya está más arriba; aquí basta lo que dijo.
  if (p.id && filas.some((x, i) => i < aqui && propuestaDe(x)?.id === p.id)) return { texto: f.texto.split("\n\n")[0] };
  const activo = ultimoDeLaCharla(filas), suya = (x) => (p.id ? propuestaDe(x)?.id === p.id : x === f);
  const mandado = encargos.find((e) => (p.id ? e.id === p.id : e.desde && e.desde >= f.creado && e.texto === p.texto && e.sesion === p.sesion));
  const deId = (clave) => p.id && filas.some((x) => x.datos?.[clave] === p.id);
  const estado = mandado && !mandado.noPartio ? mandado.estado : deId("encargo_cancelado") ? "cancelado" : deId("encargo_fallo") ? "no"
    : suya(activo) && espera(activo, ahora) ? "espera" : contestando(filas, suya, ahora) ? "contestando" : "no";
  return {
    tipo: "encargo", titulo: tituloDeEncargo(p), sesion: p.sesion, ...pasoDeTarjeta(p.plan), modelo: modeloDeEncargo(p), sigue: p.sigue, ...ENCARGOS[estado], ...(mandado?.estado === estado && estadoVisto(mandado)), estado, resumen: (mandado?.estado === estado && mandado.duda?.dice) || resumenDeEncargo(p),
    detalles: [{ nombre: "Encargo completo", texto: p.texto }],
    ...(mandado && (activoEncargo(mandado) || mandado.estado === "perdido" || mandado.estado === "fallo" ? sesionDeEncargo(mandado) : mandado.enlace && { enlace: mandado.enlace })), // lo que salió bien, lo demás va en su resultado
    ...(estado === "espera" && (p.voz ? { nota: "Dile «sí» o «no» en voz alta." } : { botones: botonesDe(activo, ahora)?.botones, propuesta: activo.id, ...conBoton(filas, activo) })),
  };
}
// Llegó el aviso de otro encargo después: un «sí» escrito contestaría ese aviso.
const conBoton = (filas, activo) => (filas.at(-1) === activo ? {} : { nota: "Después de esto terminó otro encargo: contesta con el botón." });
// Tu respuesta va en camino: lo último es tuyo, justo después de la propuesta, y ella todavía no contesta.
function contestando(filas, suya, ahora) {
  const charla = filas.filter((x) => !x.datos?.encargo_listo), u = charla.at(-1);
  return u?.autor === "agustin" && suya(charla.at(-2))
    // Un comando puede tardar diez minutos. Lo hablado se guarda ya «listo», y ella contesta en segundos.
    && ahora - Date.parse(u.creado) < (["pendiente", "procesando"].includes(u.estado) ? 11 * 60e3 : u.canal === "voz" && u.estado === "listo" ? 30e3 : 0);
}
function resultado(f, encargos, unidos) {
  const d = f.datos, e = encargos.find((x) => x.id === d.encargo_listo) ?? {}, texto = limpio(f.texto), { resumen, hayMas } = resumenDeResultado(texto);
  const estado = e.estado === "fallo" || d.ok === false ? "fallo" : "listo";
  return { tipo: "encargo", titulo: tituloDeEncargo({ ...d.encargo_info, ...(e.titulo && { titulo: e.titulo }) }), sesion: d.encargo_info?.sesion ?? "", ...pasoDeTarjeta(d.encargo_info?.plan ?? e.plan), modelo: modeloDeEncargo(d.encargo_info), ...ENCARGOS[estado], estado, resumen: e.motivo || resumen,
    detalles: [...(hayMas || e.motivo ? [{ nombre: "Resultado completo", texto, formato: true }] : []),
      ...(e.reintento && e.texto ? [{ nombre: "Encargo completo", texto: e.texto }] : [])], ...sesionDeEncargo(e), ...prsDeTarjeta(prsDe(d), unidos, f.creado) };
}

// Los PR de un resultado: «Unir» solo para los que siguen abiertos; si GitHub no contesta, «sin comprobar».
export function prsDeTarjeta(prs, unidos, hasta) {
  const van = (prs ?? []).filter((n) => !unidos.has(n)).map((n) => [n, comoEsta(n, Date.parse(hasta) || 0)]);
  const sinComprobar = van.filter((x) => x[1] === "nosabe").map((x) => x[0]);
  return { porUnir: van.filter((x) => x[1] === "abierto").map((x) => x[0]), ...(sinComprobar.length && { sinComprobar }) };
}

// ---------- Unir un PR (paso 320) ----------
// La tarjeta la arma el cerebro (unir.mjs) con lo que contesta GitHub: datos.unir (se contesta aquí) o datos.unir_voz (hablando,
// con «únelo»): { id, pr, titulo, cambia, pruebas: si|no|nosabe, pendientes, despues }. Después: unido + unir_id, unir_cancelado, unir_fallo.
// Los que ya no hay que unir: unidos, o cerrados sin unir.
export const prsUnidos = (filas) => new Set(filas.filter((f) => f.autor === "martita").map((f) => f.datos?.unido ?? (f.datos?.unir_cerrado ? f.datos.unir_no : null)).filter(Number.isInteger));
const PRES = { espera: ESTADOS.espera, contestando: COMANDOS.contestando, listo: { nombre: "Unido", tono: "bien" }, fallo: { nombre: "No se unió", tono: "alerta" }, dudoso: { nombre: "No se sabe si se unió: míralo en GitHub", tono: "alerta" },
  no: { nombre: "No se unió", tono: "suave" }, cancelado: { nombre: "Cancelado", tono: "suave" }, repetida: COMANDOS.repetida };
const PRUEBAS = { si: "Pasaron, según Claude Code. GitHub no las corre.", no: "No pasaron o no se corrieron, según Claude Code." };
function pr(f, filas, ahora) {
  const voz = !f.datos.unir, u = f.datos.unir ?? f.datos.unir_voz, de = (k) => filas.some((x) => x.datos?.[k] === u.id), aqui = filas.indexOf(f);
  const activa = ultimoDeLaCharla(filas) === f && (voz ? ahora < u.vence : !!botonesDe(f, ahora));
  const despues = filas.some((x, i) => i > aqui && x.autor === "martita" && x.datos?.unido === u.pr); // se unió con otra tarjeta o en GitHub
  const estado = de("unir_id") ? "listo" : de("unir_cancelado") ? "cancelado" : de("unir_fallo") ? (filas.some((x) => x.datos?.unir_fallo === u.id && x.datos.unir_dudoso) ? (despues ? "listo" : "dudoso") : "fallo") : activa ? "espera" : contestando(filas, (x) => x === f, ahora) ? "contestando"
    : filas.some((x, i) => i > aqui && (x.datos?.unir ?? x.datos?.unir_voz)?.pr === u.pr) ? "repetida" : despues ? "listo" : "no";
  const queda = [...(u.pendientes ?? []).map((x) => x.charAt(0).toUpperCase() + x.slice(1)), u.despues && `El PR dice: ${u.despues}`].filter(Boolean);
  return { tipo: "pr", titulo: `Unir el PR #${u.pr}`, sesion: "", ...PRES[estado], estado, resumen: u.titulo,
    datos: [u.cambia && ["Qué cambia", u.cambia], ["Pruebas", PRUEBAS[u.pruebas] ?? "No consta que hayan pasado.", u.pruebas !== "si" && "ojo"],
      ["Queda después", queda.length ? `${queda.join(". ").replace(/\.$/, "")}. Este botón no lo hace.` : "Nada: sin base de datos ni conector.", (u.pendientes ?? []).length > 0 && "ojo"]].filter(Boolean),
    detalles: [], pr: u.pr,
    ...(estado === "espera" && (voz ? { nota: "Di «únelo» o «no» en voz alta. Un «sí» no basta." } : { botones: botonesDe(f, ahora).botones, propuesta: f.id, nota: conBoton(filas, f).nota ?? "Unirlo publica la web de inmediato." })) };
}

// ---------- Comandos en el servidor ----------
// El título sale del comando mismo (nunca de lo que diga Martita): solo si es ENTERO una de estas formas.
export function tituloDeComando(c) {
  const reinicia = /^systemctl restart ([A-Za-z0-9][\w@.-]*)$/.exec(c), instala = /^apt-get install -y --no-remove ([a-z0-9+. -]+)$/.exec(c);
  return reinicia ? `Servidor - reiniciar ${reinicia[1]}` : instala ? `Servidor - instalar ${instala[1]}` : "Servidor - comando de administrador";
}
function comando(f, filas, ahora) {
  const c = f.datos.comando, texto = c.comando, despues = filas.slice(filas.indexOf(f) + 1);
  const cerro = despues.find((x) => x.datos?.ejecutado === texto || x.datos?.comando?.comando === texto);
  const activo = ultimoDeLaCharla(filas) === f && espera(f, ahora);
  const estado = cerro?.datos.ejecutado ? ejecutado(cerro).estado : cerro ? "repetida" : activo ? "espera" : contestando(filas, (x) => x === f, ahora) ? "contestando" : "no";
  const segunda = c.nivel === "instalar" && c.paso === 2;
  return { tipo: "comando", titulo: tituloDeComando(texto), ...COMANDOS[estado], estado,
    resumen: cerro?.datos.ejecutado ? "Lo aprobaste y corrió; el resultado está más abajo." : estado !== "espera" ? "Corre como administrador en el servidor."
      : segunda ? `Segunda vez: instalar puede romper el servidor. Si estás seguro, escribe «instalar ${c.paquetes}».`
      : c.nivel === "instalar" ? "Instala programas en el servidor. Te lo pregunto dos veces." : "Corre como administrador. Léelo bien antes de decir que sí.",
    // Mientras espera tu «sí» el comando se ve siempre: es lo que apruebas.
    detalles: [{ nombre: "Comando", codigo: texto, fijo: estado === "espera" }],
    ...(estado === "espera" && { botones: botonesDe(f, ahora).botones, propuesta: f.id, ...conBoton(filas, f) }) };
}
function ejecutado(f) {
  const [, dice, salida] = /^([^\n]*)\n```\n([\s\S]*)\n```\s*$/.exec(f.texto) ?? [null, f.texto, ""];
  const estado = /^(Falló|No pude)/.test(f.texto) ? "fallo" : "listo";
  return { tipo: "comando", titulo: tituloDeComando(f.datos.ejecutado), ...COMANDOS[estado], estado, resumen: dice === "Hecho." ? "Terminó sin errores." : dice,
    detalles: [...(salida && salida !== "(sin salida)" ? [{ nombre: "Lo que respondió", codigo: salida }] : []), { nombre: "Comando", codigo: f.datos.ejecutado }] };
}

// Paso 297: ¿está en modo plan? Lo dice la última respuesta que lo cuenta (`datos.plan`); los avisos de encargos y reels no lo
// traen. filas: del más viejo al más nuevo.
export const enModoPlan = (filas) => filas.findLast((f) => f.autor === "martita" && typeof f.datos?.plan === "boolean")?.datos.plan === true;
