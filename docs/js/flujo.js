// Servidor → Flujo (paso 220, rehecho en el paso 235): cómo se usa Claude Code en el servidor y dónde se van los tokens.
// El servidor lo mide una vez por hora (estado-servidor/flujo.mjs) y lo deja en servidor_flujo, una fila por día.
// Aquí se leen las últimas 8 semanas (la fila más nueva es «ahora»; las demás, la tendencia) y se vuelven a leer
// si pasaron más de 10 minutos. La lógica (alertas, metas, semanas, días, recomendaciones) está en flujo-datos.js.
//
//   resumenFlujo     arriba: la última semana completa (lunes a domingo) contra la anterior, y la en curso
//   diasFlujo        los tokens de cada día de las últimas 3 semanas (barras, con el promedio)
//   alertasFlujo     cómo gastar menos: lo que se pasó de su meta y lo que se ve en los datos, con cuánto ahorra
//   sesionesFlujo    las últimas sesiones o las más caras, con qué se pidieron
//   tendenciaFlujo   por semana, de lunes a domingo
//   metasFlujo       los números contra su meta
//   numerosFlujo     la semana en números
//   herramientasFlujo  lo que más llena el contexto
import { db, el } from "./base.js";
import { cargando, trasLaCarga } from "./carga.js";
import { icono } from "./dibujos.js";
import { metasDe, semanas, resumenDe, sesionesCaras, num, millones, porSemana, resumenSemana, porDia, sesionesRecientes,
  recomendacionesDe, rangoSemana, diaConNombre } from "./flujo-datos.js";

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
// Hoy en la hora de quien mira (las semanas son de lunes a domingo en Chile, igual que el servidor).
const hoyLocal = () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`; };
const medido = (u) => hace(u.datos.medido ? new Date(u.datos.medido * 1000).toISOString() : u.fecha);
const barra = (pct) => { const i = el("i"); i.style.width = pct + "%"; return el("span", { className: "srv-barra" }, i); };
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
    // Paso 238: mientras no llega, el logo del asistente; si alcanzó a verse, se queda al menos 500 ms (carga.js).
    if (!ultima() && !F.leido) return v.querySelector(":scope > .cargando") || v.replaceChildren(v.firstChild ?? "", cargando());
    trasLaCarga(v.querySelector(":scope > .cargando"), () => {
      if (!ultima()) return v.replaceChildren(v.firstChild ?? "", el("p", { className: "vacio",
        textContent: "Todavía no llega ninguna medición. El servidor la manda cada hora (estado-servidor)." }));
      try { dibujar(ultima()); } catch (e) { console.error(e); }
    });
  };
  oyentes.add(f);
  return () => { f(); cargar(); };
}
const fila = (nombre, detalle, texto, tono) => el("li", { className: "srv-fila" },
  el("span", { className: "srv-luz " + tono }), el("span", { className: "srv-que" }, el("b", { textContent: nombre, title: nombre }), el("small", { textContent: detalle, title: detalle })),
  el("span", { className: "srv-chapa " + tono, textContent: texto }));

// Cómo gastar menos: primero lo que más ahorra. Cada una dice qué pasó, qué hacer y, si se sabe, cuánto se ahorra.
const ICONO_TONO = { alerta: "alerta", aviso: "alerta", idea: "idea" };
export function alertasFlujo(v) {
  return anotar(v, (u) => {
    const lista = recomendacionesDe(u, hoyLocal());
    v.sub.textContent = `últimos ${u.datos.dias ?? 7} días · medido ${medido(u)}`;
    v.replaceChildren(v.firstChild, !lista.length
      ? el("p", { className: "flujo-bien" }, icono("si"), "Todo dentro de las metas esta semana. Nada que cambiar.")
      : el("ul", { className: "flujo-alertas" }, ...lista.map((a) => el("li", { className: "tono-" + a.tono },
        icono(ICONO_TONO[a.tono] ?? "idea"),
        el("div", {}, el("b", { textContent: a.titulo }), el("p", { textContent: a.hacer })),
        a.ahorro ? el("span", { className: "flujo-ahorro", textContent: a.ahorro, title: "Lo que se habría dejado de leer cortando las sesiones al llegar al tope" }) : ""))));
  });
}

// Los números de arriba (como las tarjetas de uso de Vercel o Linear): rótulo chico, número grande y el cambio.
export function resumenFlujo(v) {
  return anotar(v, (u) => {
    const r = resumenSemana(u.datos, hoyLocal()), d = u.datos;
    v.sub.textContent = `medido ${medido(u)}`;
    const tarjeta = (rotulo, valor, nota, extra = "") => el("div", { className: "flujo-kpi" },
      el("span", { className: "flujo-kpi-rotulo", textContent: rotulo }), el("strong", { textContent: valor }),
      el("span", { className: "flujo-kpi-nota" }, extra, nota));
    if (!r) {
      v.replaceChildren(v.firstChild, el("div", { className: "flujo-kpis" },
        tarjeta(`Últimos ${d.dias ?? 7} días`, millones(d.tokens_leidos), "tokens leídos"),
        tarjeta("Sesiones", num(d.sesiones), d.sesiones ? `~${millones(d.tokens_leidos / d.sesiones)} cada una` : ""),
        tarjeta("Sesión típica", millones(d.tokens_mediana), `${num(d.turnos_mediana)} turnos`)),
        el("p", { className: "vacio", textContent: "Por día y por semana aparece con la próxima medición del servidor (cada hora)." }));
      return;
    }
    const s = r.semana, c = s.cambio_pct;
    const chapa = c == null ? "" : el("span", { className: "flujo-cambio " + (c > 0 ? "sube" : "baja"),
      textContent: `${c > 0 ? "▲" : "▼"} ${num(Math.abs(c))} %`, title: "Contra la semana anterior" });
    v.replaceChildren(v.firstChild, el("div", { className: "flujo-kpis" },
      tarjeta(`Semana ${s.rango}`, millones(s.tokens), c == null ? "tokens leídos" : " contra la anterior", chapa),
      tarjeta("Por día con uso", millones(r.por_dia), `${num(s.dias_activos)} ${s.dias_activos === 1 ? "día" : "días"} con sesiones`),
      tarjeta("Sesiones", num(s.sesiones), r.por_sesion ? `~${millones(r.por_sesion)} cada una` : ""),
      r.en_curso ? tarjeta(`En curso · ${r.en_curso.rango}`, millones(r.en_curso.tokens), `${num(r.en_curso.sesiones)} sesiones hasta hoy`)
        : tarjeta("Sesión típica", millones(d.tokens_mediana), `${num(d.turnos_mediana)} turnos`)));
  });
}

// Tokens por día: una barra por día, de lunes a domingo, las últimas 3 semanas. Una sola serie (en el color de
// acento), la línea punteada es el promedio de los días con uso y cada barra dice lo suyo al pasar o enfocarla.
export function diasFlujo(v) {
  return anotar(v, (u) => {
    if (!u.datos.por_dia) {
      v.sub.textContent = "tokens leídos";
      return v.replaceChildren(v.firstChild, el("p", { className: "vacio", textContent: "Aparece con la próxima medición del servidor (cada hora)." }));
    }
    const { dias, tope, promedio } = porDia(u.datos, hoyLocal(), 3);
    v.sub.textContent = `tokens leídos · promedio ${millones(promedio)} por día con uso`;
    const grafico = el("div", { className: "flujo-dias" });
    grafico.style.setProperty("--promedio", (100 * promedio) / tope + "%");
    for (let i = 0; i < dias.length; i += 7) {
      const semana = dias.slice(i, i + 7);
      grafico.append(el("div", { className: "flujo-dias-semana", role: "group", ariaLabel: `Semana ${rangoSemana(semana[0].dia)}` },
        el("div", { className: "flujo-dias-barras", role: "list", ariaLabel: "Tokens leídos por día" }, ...semana.map((x) => {
          const texto = x.futuro ? `${x.nombre}: todavía no llega` : `${x.nombre}: ${millones(x.tokens)} en ${num(x.sesiones)} ${x.sesiones === 1 ? "sesión" : "sesiones"}`;
          const col = el("div", { className: "flujo-dia" + (x.hoy ? " hoy" : "") + (x.futuro ? " futuro" : ""), role: "listitem", ariaLabel: texto },
            el("i"), el("span", { className: "flujo-globo", textContent: texto, ariaHidden: "true" }),
            el("small", { textContent: x.nombre.slice(0, 1).toUpperCase(), ariaHidden: "true" }),
            x.tokens === tope ? el("span", { className: "flujo-valor", textContent: millones(x.tokens), ariaHidden: "true" }) : "");
          if (!x.futuro) col.tabIndex = 0; // los días que no llegan no se enfocan ni con el ratón
          col.style.setProperty("--alto", x.tokens ? Math.max(2, (100 * x.tokens) / tope) + "%" : "0%");
          return col;
        })),
        el("span", { className: "flujo-dias-rango", textContent: rangoSemana(semana[0].dia) })));
    }
    v.replaceChildren(v.firstChild, grafico,
      el("p", { className: "flujo-leyenda" }, el("span", { className: "flujo-linea-prom" }), `promedio ${millones(promedio)}`,
        el("span", { className: "flujo-punto-hoy" }), "hoy"));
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

// Por semana, de lunes a domingo (la de «30 nov – 6 dic», por ejemplo). Las mediciones viejas no traen por_semana:
// entonces se arma con una fila por semana medida, como antes.
export function tendenciaFlujo(v) {
  return anotar(v, (u) => {
    const ss = porSemana(u.datos, hoyLocal()).slice(-6);
    if (!ss.length) return tendenciaVieja(v);
    const tope = Math.max(1, ...ss.map((s) => s.tokens));
    v.sub.textContent = "lunes a domingo · tokens leídos";
    v.replaceChildren(v.firstChild, el("ol", { className: "flujo-semanas por-semana" }, ...ss.reverse().map((s) =>
      el("li", { className: s.en_curso ? "en-curso" : "" },
        el("span", { className: "flujo-semana", textContent: s.rango }), barra((100 * s.tokens) / tope), el("b", { textContent: millones(s.tokens) }),
        el("small", { textContent: s.en_curso ? `en curso · ${num(s.sesiones)} sesiones` : `${num(s.sesiones)} sesiones · ${num(s.dias_activos)} días` }),
        el("small", { className: s.cambio_pct > 0 ? "tono-aviso" : "", textContent: s.cambio_pct == null ? "" : `${s.cambio_pct > 0 ? "+" : ""}${num(s.cambio_pct)} %` })))));
  });
}
function tendenciaVieja(v) {
  const ss = semanas(F.filas), tope = Math.max(1, ...ss.map((s) => s.tokens));
  v.sub.textContent = "tokens leídos por semana";
  v.replaceChildren(v.firstChild,
    el("ol", { className: "flujo-semanas" }, ...ss.map((s) => el("li", {},
      el("span", { className: "flujo-semana", textContent: s.etiqueta, title: `Semana del ${s.etiqueta} (medido el ${s.dia})` }),
      barra((100 * s.tokens) / tope), el("b", { textContent: millones(s.tokens) }),
      el("small", { className: s.largas_de_mas ? "tono-aviso" : "", textContent: `${num(s.pct_largas)} % en largas` }),
      el("small", { className: s.ctx_alto ? "tono-aviso" : "", textContent: `parte con ${num(s.ctx_inicial_k)} k` })))),
    ss.length < 2 ? el("p", { className: "vacio", textContent: "La comparación entre semanas aparece cuando haya más de una medida." }) : "");
}

// Las sesiones: las últimas (por defecto) o las más caras de la semana. La elección dura mientras la página esté abierta.
let verSesiones = "recientes";
export function sesionesFlujo(v) {
  return anotar(v, (u) => {
    const hayRecientes = (u.datos.sesiones_recientes ?? []).length > 0, modo = hayRecientes ? verSesiones : "caras";
    v.sub.textContent = u.datos.tokens_mediana ? `la típica lee ${millones(u.datos.tokens_mediana)}` : "tokens leídos";
    const cambiar = (m) => { verSesiones = m; for (const f of oyentes) f(); };
    const botones = hayRecientes ? el("div", { className: "segmento flujo-elegir", role: "group", ariaLabel: "Qué sesiones mostrar" },
      ...[["recientes", "Últimas"], ["caras", "Más caras"]].map(([k, t]) =>
        el("button", { type: "button", textContent: t, ariaPressed: String(modo === k), onclick: () => cambiar(k) }))) : "";
    const ss = modo === "recientes" ? sesionesRecientes(u.datos) : sesionesCaras(u.datos);
    v.replaceChildren(v.firstChild, botones, ss.length ? el("ol", { className: "flujo-sesiones" }, ...ss.map((s) => {
      const arriba = modo === "recientes" ? s.cuando : s.dia ? `último uso ${diaConNombre(s.dia)}` : "";
      return el("li", { className: s.larga ? "larga" : "" },
        el("q", { textContent: s.pedido, title: s.pedido }), el("b", { textContent: s.tokens }), barra(s.ancho),
        el("small", { textContent: [arriba, s.detalle].filter(Boolean).join(" · ") }),
        s.larga ? el("small", { className: "flujo-veces", textContent: "pasó el tope", title: "Llegó a más contexto que la meta: desde ahí cada turno relee todo" })
          : s.veces > 1 ? el("small", { className: "flujo-veces", textContent: `${num(s.veces)}× la típica` }) : "");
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
      return el("li", {}, el("span", { className: "srv-proceso", textContent: h.nombre, title: h.nombre }), barra((100 * h.caracteres) / tope),
        el("b", { textContent: `${num(h.caracteres / 1e3)} k` }), el("small", { textContent: `${num(h.caracteres / h.llamadas / 1e3, 1)} k × ${num(h.llamadas)}` }));
    })) : el("p", { className: "vacio", textContent: "Sin datos todavía." }));
  });
}
