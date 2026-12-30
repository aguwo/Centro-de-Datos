// Paso 352: todo lo que te toca, cada cosa con su botón. Funciones puras, con pruebas (tests/pendientes-datos.test.mjs).
// Ningún botón salta una confirmación: los que encargan, unen o publican mandan lo de siempre a Martita, que pide tu «sí».
import { nombreDePlan, lugarDeSesion, prPorUnir } from "./gestor-datos.js";
import { comandoDe, comandosDe, serviciosDe, reiniciadoEn, pedidoEn } from "./cosas.js";
import { suyaDicha } from "./avance-datos.js";
import { comoEsta } from "./abiertos.js";
import { arranquesDe } from "./senal.js";
import { prsGuardados } from "./github.js";
import { leerPlan, ABIERTAS } from "./plan-datos.js";
import { resumenDe } from "./reporte-contexto.js";
export { comandoDe, comandosDe };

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
const ORDEN = ["mejora", "si", "decidir", "unir", "reintentar", "retomar", "mano", "pedir", "vencida", "comenzar", "reporte"];
const PASADA = 7 * 24 * 3600e3;
const fecha = (e) => e.hasta ?? e.desde ?? "";

// Paso 5 del gestor: partir un paso no es contestar nada: va en su propio grupo, «Listo para partir».
export const esParaPartir = (x) => x.tipo === "comenzar" || x.tipo === "reporte" || (x.tipo === "pedir" && !!x.toca?.comenzar && !x.toca?.marcar);

// planes, va (estadoDePlan de cada uno), sesiones y lugares como los junta gestor.js. hechas: marcas de lo que ya
// descartaste o diste por hecho. Cada cosa: { k, tipo, que, detalle, donde, comandos, plan?, paso?, sesion?, … }.
export function pendientesDe({ planes = [], va = [], sesiones = [], lugares = new Map(), encargos = [], vencidas = [], unidos = new Set(), hechas = new Set(), titulo = () => "", ahora = Date.now(), arranques = arranquesDe(), programados = new Map(), resueltos = [], prs = prsGuardados(), reportes = [], revision = null }) {
  const lista = [], pasos = new Set(), dichos = new Set();
  planes.forEach((p, i) => resueltos.push(...(va[i]?.resueltos ?? []).map((r) => ({ ...r, plan: p.id }))));
  const sumar = (x) => { if (!hechas.has(x.k)) lista.push({ comandos: [], detalle: "", ...x }); };
  planes.forEach((p, i) => {
    const v = va[i], donde = (n) => `${titular(p.titulo)}, paso ${n}`;
    // Paso 362: lo que quedó por decidir, una entrada por plan. La clave lleva los textos: descartarla no esconde las nuevas.
    const abiertas = p.aprobado ? leerPlan(p.contenido).ideas.filter((x) => ABIERTAS.includes(x.estado)) : [];
    if (abiertas.length) sumar({ k: `d:${p.id}:${abiertas.map((x) => x.texto).join("|")}`, tipo: "decidir", que: abiertas[0].texto,
      detalle: abiertas.length > 1 ? `Y ${abiertas.length - 1} más por decidir.` : abiertas[0].motivo, donde: titular(p.titulo), plan: p.id, nombre: nombreDePlan(p.titulo) });
    for (const t of v?.teToca ?? []) {
      pasos.add(`${p.id}:${t.paso}`);
      if (t.id) dichos.add(t.id);
      // Lo suyo, una fila por cosa: cada una con su «Ya lo hice». Un paso puede tener además su reinicio o su trabajo.
      for (const cosa of t.suyas ?? []) {
        const { que, boton } = suyaDicha(cosa);
        sumar({ k: `p:${p.id}:${t.paso}:suya:${cosa}`, tipo: "mano", que, donde: donde(t.paso), plan: p.id, paso: t.paso, nombre: nombreDePlan(p.titulo), toca: t, cosa, boton, comandos: comandosDe([cosa]) });
      }
      if (t.suyas?.length && ["hacer", "pedir"].includes(t.tipo) && !t.pedido?.startsWith("proponme")  && !/^(aplica|publica)/.test(t.pedido ?? "")) continue;
      const mano = ["reiniciar", "hacer"].includes(t.tipo) || (t.tipo === "pedir" && !!t.quedan?.length);
      sumar({ k: `p:${p.id}:${t.paso}:${t.tipo}:${t.que}`, tipo: mano ? "mano" : t.tipo, que: t.que, detalle: t.por, donde: donde(t.paso), plan: p.id, paso: t.paso,
        nombre: nombreDePlan(p.titulo), toca: t, comandos: comandosDe(t.quedan) });
    }
    if (v?.comenzar && !programados.has(`${p.id}:${v.comenzar.numero}`)) {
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
    const sabido = pr && comoEsta(pr, Date.parse(fecha(e))) === "abierto";
    if (pr) sumar({ ...base, k: `pr:${pr}`, tipo: "unir", que: sabido ? `Unir el PR #${pr}` : `PR #${pr} sin comprobar`, detalle: nombre, pr, ...(!sabido && { sinComprobar: true }) });
    // Lo que el informe deja a mano (las de un plan lo dicen en su paso).
    if (e.estado === "listo" && !l && ahora - Date.parse(fecha(e)) < PASADA)
      teTocaDe(e.resultado).forEach((cosa, i) => {
        const comandos = comandosDe([cosa]), servicios = serviciosDe(comandos);
        const hecho = reiniciadoEn(servicios, pedidoEn(servicios, Date.parse(fecha(e)), (e.prs ?? []).map((n) => prs.get(n))), arranques);
        if (hecho) resueltos.push({ sesion: s.clave, que: cosa, cuando: hecho });
        else sumar({ ...base, k: `t:${e.id}:${i}`, tipo: "mano", que: cosa, detalle: nombre, comandos });
      });
  }
  // La propuesta vencida de un paso que todavía espera a los de antes tampoco te toca.
  const porLlegar = (l) => !!l?.paso && !!va[planes.findIndex((p) => p.id === l.id)]?.pasos?.slice(0, l.paso - 1).some((e) => e !== "listo");
  for (const p of vencidas) if (!porLlegar(p.plan) && estadoDelPaso(p.plan?.id && { plan: p.plan.id, paso: p.plan.paso }) !== "listo" && !lista.some((x) => x.plan && x.plan === p.plan?.id && x.paso === p.plan.paso)) sumar({ k: `v:${p.id}`, tipo: "vencida", que: p.titulo || "Una propuesta", detalle: "Venció sin tu «sí».", donde: p.sesion || "Propuesta", propuesta: p });
  // Tus reportes sin arreglar. Solo los tuyos: lo que escribió otra cuenta no puede terminar en un encargo. El que ya se
  // pidió (su sesión es «reporte.<id>») no se ofrece de nuevo, salvo que ese encargo haya fallado.
  const pedidos = new Set([...encargos.filter((e) => !["fallo", "perdido"].includes(e.estado)), ...vencidas.filter((v) => !hechas.has(`v:${v.id}`))].map((e) => e.sesion));
  for (const r of reportes) {
    if (!r.propio || !["nuevo", "visto"].includes(r.estado) || pedidos.has(`reporte.${r.id.slice(0, 8)}`)) continue;
    const c = r.contexto ?? {};
    sumar({ k: `r:${r.id}`, tipo: "reporte", que: resumenDe(r.que_paso, 90), detalle: c.cosa ? `Tocaste: ${c.cosa}` : "",
      donde: [r.clase === "idea" ? "Recomendación" : "Molestia", c.pagina || c.apartado].filter(Boolean).join(" · "), reporte: r.id });
  }
  // Paso 9: la revisión del domingo, arriba y hasta que contestes (no se descarta como las demás). Con su encargo ya
  // propuesto (sesión «mejora.<id>») no se ofrece de nuevo, salvo que haya fallado o venciera sin tu «sí».
  if (revision?.id && !pedidos.has(`mejora.${revision.id.slice(0, 8)}`)) {
    const m = revision.mejora;
    lista.push({ k: `m:${revision.id}`, tipo: "mejora", comandos: [], mejora: m ? revision.id : null,
      que: m ? m.titulo : "La revisión del domingo falló", detalle: m ? m.que : revision.motivo || "Se reintenta sola.",
      donde: m ? "Mejora de la semana" : "Revisión semanal" });
  }
  return lista.sort((a, b) => ORDEN.indexOf(a.tipo) - ORDEN.indexOf(b.tipo));
}

// En el gestor solo las primeras cosas de cada lista quedan a la vista: con todas, los planes quedaban pantallas más abajo.
// abierta: la que tiene su tarjeta abierta no se esconde. Por una sola de más no se recorta.
export const A_LA_VISTA = 2;
export function primeras(lista, todas, abierta) {
  return todas || lista.length <= A_LA_VISTA + 1 || lista.findIndex((x) => x.k === abierta) >= A_LA_VISTA ? lista : lista.slice(0, A_LA_VISTA);
}
