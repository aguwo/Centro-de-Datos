// Servidor → Flujo (paso 220): cómo se usa Claude Code en el servidor y dónde se van los tokens.
// El servidor lo mide una vez por hora (estado-servidor/flujo.mjs) y lo deja en servidor_flujo, una fila por día.
// Aquí se leen las últimas 8 semanas (la fila más nueva es «ahora»; las demás, la tendencia) y se vuelven a leer
// si pasaron más de 10 minutos. La lógica (alertas, metas, semanas) está en flujo-datos.js.
//
//   alertasFlujo     arriba: lo que se pasó de su meta, en simple y con qué hacer
//   metasFlujo       los números contra su meta
//   tendenciaFlujo   las últimas semanas: tokens leídos, % en sesiones largas y contexto al empezar
//   sesionesFlujo    las sesiones más caras, con qué se pidieron (paso 223)
//   numerosFlujo     la semana en números
//   herramientasFlujo  lo que más llena el contexto
import { db, el, esqueleto } from "./base.js";
import { icono } from "./dibujos.js";
import { alertasDe, metasDe, semanas, resumenDe, sesionesCaras, num, millones } from "./flujo-datos.js";

const F = { filas: [], error: "", leido: 0, cargando: null };
const oyentes = new Set();
const FALTA_TABLA = "Falta pegar supabase/migrations/0046_servidor_flujo.sql en el SQL Editor de Supabase.";

async function cargar() {
  if (Date.now() - F.leido < 10 * 60_000) return;
  F.cargando ??= (async () => {
    const desde = new Date(Date.now() - 8 * 7 * 864e5).toISOString().slice(0, 10);
    const { data, error } = await db.from("servidor_flujo").select("dia, fecha, datos").gte("dia", desde).order("dia");
    F.error = !error ? "" : /servidor_flujo/.test(error.message) && /exist|find|schema/i.test(error.message) ? FALTA_TABLA : error.message;
    if (error) return; // sin marcar la hora: la próxima vez que se dibuje lo vuelve a intentar
    F.filas = data ?? [];
    F.leido = Date.now();
  })().finally(() => (F.cargando = null));
  await F.cargando;
  for (const f of oyentes) f();
}
const ultima = () => F.filas.at(-1) ?? null;
const hace = (iso) => {
  const min = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  return min < 60 ? `hace ${min} min` : min < 2880 ? `hace ${Math.round(min / 60)} h` : `hace ${Math.round(min / 1440)} días`;
};
// Cada ventana se anota y se redibuja cuando llegan los datos. Si ya no está en la página, se borra sola.
function anotar(v, dibujar) {
  const f = () => {
    if (!v.isConnected && v.dataset.puesta) return oyentes.delete(f);
    v.dataset.puesta = "1";
    if (F.error) return v.replaceChildren(v.firstChild ?? "", el("p", { className: "vacio", textContent: F.error }));
    if (!ultima()) return v.replaceChildren(v.firstChild ?? "", F.leido ? el("p", { className: "vacio",
      textContent: "Todavía no llega ninguna medición. El servidor la manda cada hora (estado-servidor)." }) : esqueleto()); // paso 234
    try { dibujar(ultima()); } catch (e) { console.error(e); }
  };
  oyentes.add(f);
  return () => { f(); cargar(); };
}
const fila = (nombre, detalle, texto, tono) => el("li", { className: "srv-fila" },
  el("span", { className: "srv-luz " + tono }), el("span", { className: "srv-que" }, el("b", { textContent: nombre, title: nombre }), el("small", { textContent: detalle, title: detalle })),
  el("span", { className: "srv-chapa " + tono, textContent: texto }));

export function alertasFlujo(v) {
  return anotar(v, (u) => {
    const lista = alertasDe(u);
    v.sub.textContent = `últimos ${u.datos.dias ?? 7} días · medido ${hace(u.datos.medido ? new Date(u.datos.medido * 1000).toISOString() : u.fecha)}`;
    v.replaceChildren(v.firstChild, !lista.length
      ? el("p", { className: "flujo-bien" }, icono("si"), "Todo dentro de las metas esta semana.")
      : el("ul", { className: "flujo-alertas" }, ...lista.map((a) => el("li", { className: "tono-" + a.tono },
        icono("alerta"), el("div", {}, el("b", { textContent: a.titulo }), el("p", { textContent: "→ " + a.hacer }))))));
  });
}

export function metasFlujo(v) {
  return anotar(v, (u) => {
    const filas = metasDe(u.datos);
    v.sub.textContent = `${filas.filter((m) => m.ok === false).length} pasadas`;
    v.replaceChildren(v.firstChild, el("ul", { className: "srv-lista flujo-metas" },
      ...filas.map((m) => fila(m.nombre, m.detalle, m.valor, m.ok === null ? "apagado" : m.ok ? "bien" : "aviso"))));
  });
}

export function tendenciaFlujo(v) {
  return anotar(v, () => {
    const ss = semanas(F.filas), tope = Math.max(1, ...ss.map((s) => s.tokens));
    v.sub.textContent = "tokens leídos por semana";
    v.replaceChildren(v.firstChild,
      el("ol", { className: "flujo-semanas" }, ...ss.map((s) => {
        const barra = el("i");
        barra.style.width = (100 * s.tokens) / tope + "%";
        return el("li", {}, el("span", { className: "flujo-semana", textContent: s.etiqueta, title: `Semana del ${s.etiqueta} (medido el ${s.dia})` }),
          el("span", { className: "srv-barra" }, barra), el("b", { textContent: millones(s.tokens) }),
          el("small", { className: s.largas_de_mas ? "tono-aviso" : "", textContent: `${num(s.pct_largas)} % en largas` }),
          el("small", { className: s.ctx_alto ? "tono-aviso" : "", textContent: `parte con ${num(s.ctx_inicial_k)} k` }));
      })),
      ss.length < 2 ? el("p", { className: "vacio", textContent: "La comparación entre semanas aparece cuando haya más de una medida." }) : "");
  });
}

export function sesionesFlujo(v) {
  return anotar(v, (u) => {
    const ss = sesionesCaras(u.datos);
    v.sub.textContent = u.datos.tokens_mediana ? `la típica lee ${millones(u.datos.tokens_mediana)}` : "tokens leídos";
    v.replaceChildren(v.firstChild, ss.length ? el("ol", { className: "flujo-sesiones" }, ...ss.map((s) => {
      const barra = el("i");
      barra.style.width = s.ancho + "%";
      return el("li", {}, el("q", { textContent: s.pedido, title: s.dia ? `${s.pedido} (último uso: ${s.dia})` : s.pedido }),
        el("b", { textContent: s.tokens }), el("span", { className: "srv-barra" }, barra), el("small", { textContent: s.detalle }),
        s.veces > 1 ? el("small", { className: "flujo-veces", textContent: `${num(s.veces)}× la típica` }) : "");
    })) : el("p", { className: "vacio", textContent: "Aparece con la próxima medición del servidor (cada hora)." }));
  });
}

export function numerosFlujo(v) {
  return anotar(v, (u) => {
    v.replaceChildren(v.firstChild, el("dl", { className: "srv-tabla" }, ...resumenDe(u.datos).map(([k, valor, ayuda]) =>
      el("div", {}, el("dt", { textContent: k, title: ayuda ?? "" }), el("dd", { textContent: valor })))));
  });
}

export function herramientasFlujo(v) {
  return anotar(v, (u) => {
    const hs = u.datos.herramientas ?? [], tope = Math.max(1, ...hs.map((h) => h.caracteres));
    v.sub.textContent = "caracteres que devuelven";
    v.replaceChildren(v.firstChild, hs.length ? el("ol", { className: "srv-procesos" }, ...hs.map((h) => {
      const barra = el("i");
      barra.style.width = (100 * h.caracteres) / tope + "%";
      return el("li", {}, el("span", { className: "srv-proceso", textContent: h.nombre, title: h.nombre }), el("span", { className: "srv-barra" }, barra),
        el("b", { textContent: `${num(h.caracteres / 1e3)} k` }), el("small", { textContent: `${num(h.caracteres / h.llamadas / 1e3, 1)} k × ${num(h.llamadas)}` }));
    })) : el("p", { className: "vacio", textContent: "Sin datos todavía." }));
  });
}
