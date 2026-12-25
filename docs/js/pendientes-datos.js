// Paso 352: todo lo que te toca, cada cosa con su botón. Funciones puras, con pruebas (tests/pendientes-datos.test.mjs).
// Ningún botón salta una confirmación: los que encargan, unen o publican mandan lo de siempre a Martita, que pide tu «sí».
import { nombreDePlan, lugarDeSesion, prPorUnir } from "./gestor-datos.js";

// ---------- Lo que se hace a mano: el comando para copiar ----------
// Lista cerrada: el comando sale de esta tabla, nunca del texto de una nota o de un informe. Lo que no calza entero queda
// sin comando (solo se puede marcar hecho).
const SERVICIOS = "martita|martita-voz|martita-oido|estado-servidor|archivos";
const COMANDOS = [
  [new RegExp(`^reiniciar (?:el servicio )?(${SERVICIOS})(?:\\.service)?$`), (m) => `sudo systemctl restart ${m[1]}.service`],
  [/^(?:correr|instalar con) (?:\/srv\/servidor\/)?sistema\/(encargos|archivos|unir-pr)\/instalar\.sh(?: sin encargos en curso)?$/, (m) => `cd /srv/servidor && sistema/${m[1]}/instalar.sh`],
  [/^(?:hacer )?(?:un )?git pull(?: (?:en|de) (?:~\/)?centro-de-datos)?$/, () => "git -C ~/centro-de-datos pull"],
];
export function comandoDe(cosa) {
  const t = String(cosa ?? "").replace(/[`«»]/g, "").replace(/\s+/g, " ").trim().replace(/\.$/, "").toLowerCase();
  for (const [re, arma] of COMANDOS) { const m = re.exec(t); if (m) return arma(m); }
  return null;
}
export const comandosDe = (cosas) => [...new Set((cosas ?? []).map(comandoDe).filter(Boolean))];

// La línea fija con que un encargo suelto dice lo que quedó a mano: «Te toca: una cosa; otra».
export function teTocaDe(resultado) {
  const m = [...String(resultado ?? "").matchAll(/^[ \t*_>-]*te toca[ \t*_]*:[ \t*_]*(.+)$/gim)].at(-1);
  return m ? m[1].split(";").map((x) => x.replace(/[*_`]/g, "").trim().replace(/\.$/, "")).filter((x) => x && !/^(nada|no)$/i.test(x) && !/^unir (el )?pr #?\d+$/i.test(x)).slice(0, 6) : [];
}

// ---------- Las propuestas que quedaron sin contestar ----------
export const VIGENCIA = 10 * 60e3, GUARDA_PROPUESTA = 24 * 3600e3;
const propuestaDe = (d) => (d?.encargo_voz ? { ...d.encargo_voz, voz: true } : d?.encargo ? d.encargo : null);
const idDe = (d) => d?.programado?.id ?? d?.encargado ?? d?.encargo_cancelado ?? d?.encargo_fallo ?? d?.encargo_listo;

// filas: mensajes con propuesta o con lo que pasó con ella. Queda la que venció sin «sí» ni «no» y sin otra posterior del
// mismo paso (o de la misma sesión): esa la reemplazó.
export function sinContestar(filas, ahora = Date.now()) {
  const resueltas = new Set(), propuestas = [];
  for (const f of filas) {
    const d = f.datos ?? {}, p = f.autor === "martita" && propuestaDe(d);
    if (idDe(d)) resueltas.add(idDe(d));
    if (d.reproponer_hecho) resueltas.add(d.reproponer_hecho);
    // Antes del paso 290 no traían id: no hay cómo saber si se contestaron.
    if (p && p.id && !idDe(d)) propuestas.push({ ...p, desde: f.creado });
  }
  const lugar = (p) => (p.plan?.id ? `${p.plan.id}:${p.plan.paso ?? ""}` : p.sesion || p.id);
  const ultima = new Map();
  for (const p of propuestas.sort((a, b) => a.desde.localeCompare(b.desde))) ultima.set(lugar(p), p);
  return [...ultima.values()].filter((p) => {
    const t = Date.parse(p.desde), vence = p.voz ? p.vence : t + VIGENCIA;
    return !resueltas.has(p.id) && ahora >= vence && ahora - t < GUARDA_PROPUESTA;
  }).sort((a, b) => b.desde.localeCompare(a.desde));
}

// ---------- Retomar una sesión sin confirmar ----------
// Solo una con nombre: el servidor toma el candado de la sesión y rechaza el envío si todavía está trabajando, así que no
// se puede duplicar aunque aquí no haya señal. Recién mandada no se ofrece, ni si ya salió otro intento.
export const puedeRetomar = (e, encargos) => e.estado === "duda" && !!e.sesion && !!e.texto && e.duda?.nombre !== "Partiendo"
  && !encargos.some((x) => x.reintentoDe === e.id);

// ---------- La lista ----------
const titular = (t) => { const n = nombreDePlan(t); return n.charAt(0).toUpperCase() + n.slice(1); };
const ORDEN = ["si", "unir", "reintentar", "retomar", "mano", "pedir", "vencida", "comenzar"];
const PASADA = 7 * 24 * 3600e3;
const fecha = (e) => e.hasta ?? e.desde ?? "";

// planes, va (estadoDePlan de cada uno), sesiones y lugares como los junta gestor.js. hechas: marcas de lo que ya
// descartaste o diste por hecho. Cada cosa: { k, tipo, que, detalle, donde, comandos, plan?, paso?, sesion?, … }.
export function pendientesDe({ planes = [], va = [], sesiones = [], lugares = new Map(), encargos = [], vencidas = [], unidos = new Set(), hechas = new Set(), titulo = () => "", ahora = Date.now() }) {
  const lista = [], pasos = new Set(), dichos = new Set();
  const sumar = (x) => { if (!hechas.has(x.k)) lista.push({ comandos: [], detalle: "", ...x }); };
  planes.forEach((p, i) => {
    const v = va[i], donde = (n) => `${titular(p.titulo)}, paso ${n}`;
    for (const t of v?.teToca ?? []) {
      pasos.add(`${p.id}:${t.paso}`);
      if (t.id) dichos.add(t.id);
      const mano = t.tipo === "pedir" && !!t.quedan?.length;
      sumar({ k: `p:${p.id}:${t.paso}:${t.tipo}:${t.que}`, tipo: mano ? "mano" : t.tipo, que: t.que, detalle: t.por, donde: donde(t.paso), plan: p.id, paso: t.paso,
        nombre: nombreDePlan(p.titulo), toca: t, comandos: comandosDe(t.quedan) });
    }
    if (v?.comenzar && !(v.teToca ?? []).length) {
      const { numero, seguir } = v.comenzar;
      sumar({ k: `p:${p.id}:${numero}:comenzar`, tipo: "comenzar", que: `${seguir ? "Seguir" : "Comenzar"} el paso ${numero}`, donde: titular(p.titulo), plan: p.id, paso: numero, nombre: nombreDePlan(p.titulo) });
    }
  });
  const estadoDelPaso = (l) => (l?.paso ? va[planes.findIndex((p) => p.id === l.plan)]?.pasos?.[l.paso - 1] : undefined);
  for (const s of sesiones) {
    if (s.suelta) continue;
    const l = lugarDeSesion(s, lugares), enPaso = l?.paso && pasos.has(`${l.plan}:${l.paso}`);
    const nombre = titulo(s), base = { sesion: s.clave, donde: l?.paso ? `Paso ${l.paso}` : "Sesión" };
    for (const e of s.encargos) {
      if (e.estado === "espera") {
        // La de un paso ya sale por su plan: ahí se le pone el encargo, para su botón «No».
        const suya = enPaso && lista.find((x) => x.tipo === "si" && x.plan === l.plan && x.paso === l.paso);
        if (suya) Object.assign(suya, { encargo: e, sesion: s.clave });
        else if (!enPaso) sumar({ ...base, k: `e:${e.id}:si`, tipo: "si", que: nombre, detalle: "Espera tu «sí».", encargo: e });
      }
      // Todas las que no se sabe si corren, también las de un plan: el paso no tiene botón para ellas.
      else if (e.estado === "duda" && e.duda?.nombre !== "Partiendo") sumar({ ...base, k: `e:${e.id}:duda`, tipo: "retomar", que: nombre, detalle: e.duda?.dice ?? "Sin confirmar.", encargo: e, puede: puedeRetomar(e, encargos) });
    }
    const e = s.ultimo;
    // Un fallo viejo no reabre un paso que ya terminó o que está en marcha.
    if (["fallo", "perdido"].includes(e.estado) && !enPaso && !["listo", "curso", "duda"].includes(estadoDelPaso(l)) && !dichos.has(e.id) && ahora - Date.parse(fecha(e)) < PASADA)
      sumar({ ...base, k: `e:${e.id}:fallo`, tipo: "reintentar", que: nombre, detalle: e.motivo || (e.cortado ? "Se cortó." : "No pudo terminar."), encargo: e });
    const pr = prPorUnir(s, lugares, unidos, ahora);
    if (pr) sumar({ ...base, k: `pr:${pr}`, tipo: "unir", que: `Unir el PR #${pr}`, detalle: nombre, pr });
    // Lo que el informe deja a mano (las de un plan lo dicen en su paso).
    if (e.estado === "listo" && !l && ahora - Date.parse(fecha(e)) < PASADA)
      teTocaDe(e.resultado).forEach((cosa, i) => sumar({ ...base, k: `t:${e.id}:${i}`, tipo: "mano", que: cosa, detalle: nombre, comandos: comandosDe([cosa]) }));
  }
  for (const p of vencidas) if (estadoDelPaso(p.plan?.id && { plan: p.plan.id, paso: p.plan.paso }) !== "listo" && !lista.some((x) => x.plan && x.plan === p.plan?.id && x.paso === p.plan.paso)) sumar({ k: `v:${p.id}`, tipo: "vencida", que: p.titulo || "Una propuesta", detalle: "Venció sin tu «sí».", donde: p.sesion || "Propuesta", propuesta: p });
  return lista.sort((a, b) => ORDEN.indexOf(a.tipo) - ORDEN.indexOf(b.tipo));
}
