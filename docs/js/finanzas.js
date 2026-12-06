// El apartado Finanzas (paso 83): tu plata, en la barra lateral, con el mismo orden que Salud (apartados.js):
// tres bloques, Gastos, Ahorro y Suscripciones, cada uno con lo de ahora a la izquierda y cómo vas a la derecha.
// Sus widgets (widgets.js):
//   semana-gasto   «Semana | Mes» y ‹ › para elegir el período; cuánto te queda (del presupuesto o, sin él, de lo que
//                  te entró), cuánto por día y si vas bien
//   movimientos    lo que gastaste y te entró en ese período; a los gastos sin categoría se la eliges con un toque
//   por-categoria  cada categoría contra su presupuesto del período
//   semanas-gasto  las últimas 8 semanas (o meses) contra el presupuesto (tocar una barra la elige)
//   entra-sale     lo que entró y lo que salió en el mes del período elegido
//   cuentas        cuánto tienes en cada cuenta; «Ajustar» corrige el saldo con lo que dice el banco (paso 84)
//   apartar        mover plata de tu cuenta del día a día a la de ahorro (y sumarla a tu objetivo de ahorro)
//   objetivo-ahorro cómo va tu objetivo en pesos: cuánto falta y cuánto apartar por semana; al cumplirlo, usar la plata
//   historial-ahorro lo que entró y salió de la cuenta de ahorro
//   este-mes       lo que se va al mes en suscripciones, el calendario con los días de cobro y cuál viene (paso 85)
//   suscripciones  las activas: precio, día de cobro y último cobro; «Pausar» la desactiva
//   detectadas     cobros de tus gastos que parecen suscripción y no están en tu lista: «Agregar» o «No es»
//   en-un-ano      lo que se va en un año y qué parte es de cada una
//   pausadas       las que no cobran ahora; «Activar» la vuelve a sumar
//
// De dónde sale cada cosa:
//   gastos e ingresos   registros "gasto" e "ingreso": nodo_id = la cuenta, otro_id = la categoría (si la tiene)
//   presupuesto         la suma del "Presupuesto semanal" de tus categorías (la semana va de lunes a domingo);
//                       el del mes es ese mismo × los días del mes / 7
//   el período          ctx.periodo ("semana" o "mes", se recuerda en este navegador) y ctx.desde (su primer día;
//                       null = el de hoy). Lo comparten todas las ventanas de Gastos.
//   saldo de una cuenta su "Saldo inicial" + lo que entró − lo que salió, con las transferencias entre cuentas
//                       (registros "transferencia": de nodo_id hacia otro_id)
import { el, db, datos, dia, escribir, areaDe, flotante, sinTildes } from "./base.js";
import { hoyTexto, sumarDias, diasEntre, lunes } from "./fechas.js";
import { icono, elegir } from "./dibujos.js";
import { cambiar, cambiarProps } from "./acciones.js";
import { formulario } from "./panel.js";
import { dona } from "./dona.js";

const BLOQUE_GASTOS = "#0d9488", BLOQUE_AHORRO = "#d97706", BLOQUE_SUSCRIPCIONES = "#7c3aed";
const SEMANAS = 8; // cuántas semanas (o meses) muestra «Últimas 8 semanas»
export const plata = (x) => (x < 0 ? "−$" : "$") + Math.round(Math.abs(x)).toLocaleString("es-CL");
const deTipo = (clave) => datos.nodos.filter((n) => n.tipos.clave === clave);
const valor = (r) => Number(r.valor) || 0;
const sumar = (lista) => lista.reduce((s, r) => s + valor(r), 0);
const entre = (clase, desde, hasta) => datos.registros.filter((r) => r.clase === clase && dia(r.fecha) >= desde && dia(r.fecha) <= hasta);
const barra = (frac, pasada) => { const b = el("span", { className: "barra-dieta" + (pasada ? " pasada" : "") }, el("i")); b.firstChild.style.width = Math.min(100, frac * 100) + "%"; return b; };
const diaCorto = (d) => new Date(d + "T12:00").toLocaleDateString("es-CL", { weekday: "short", day: "numeric" });

// ---------- las categorías ----------
const categorias = () => deTipo("categoria").sort((a, b) => (b.props?.presupuesto_semanal ?? 0) - (a.props?.presupuesto_semanal ?? 0));
const presupuesto = () => categorias().reduce((s, c) => s + (Number(c.props?.presupuesto_semanal) || 0), 0);
const categoriaDe = (r) => { const c = datos.nodo.get(r.otro_id); return c?.tipos.clave === "categoria" ? c : null; };
// Un ícono por categoría, adivinado por su nombre (como los temas de los ramos).
const ICONOS = [[/comida|almuerzo|super|mercado/i, "plato"], [/transporte|micro|bus|uber|bencina/i, "bus"], [/entreten|juego|cine|salida/i, "control"],
  [/suscrip/i, "repetir"], [/vicio|caf[eé]|copete/i, "taza"], [/salud|farmacia|m[eé]dico/i, "corazon"], [/ropa/i, "estrella"], [/u\b|universidad|estudio/i, "libro"]];
const iconoDe = (c) => (c ? elegir(c.titulo, ICONOS, "caja") : "puntos");

// ---------- el período: una semana (lunes a domingo) o un mes ----------
const GUARDADO = "finanzas:periodo";
const tipoGuardado = () => { try { return localStorage.getItem(GUARDADO) === "mes" ? "mes" : "semana"; } catch { return "semana"; } };
const inicioDe = (tipo, d) => (tipo === "mes" ? d.slice(0, 8) + "01" : lunes(d));
const finDe = (tipo, desde) => (tipo === "mes" ? sumarDias(sumarDias(desde, 32).slice(0, 8) + "01", -1) : sumarDias(desde, 6));
// El período n lugares antes (n < 0) o después del que empieza en desde.
const moverPeriodo = (tipo, desde, n) => {
  if (tipo !== "mes") return sumarDias(desde, 7 * n);
  const d = new Date(desde + "T12:00:00"); d.setMonth(d.getMonth() + n); return d.toLocaleDateString("sv-SE");
};
// Cómo va el período: lo gastado, lo que entró, el presupuesto, lo que queda y para cuántos días alcanza.
// Lo que queda se mide contra el presupuesto; si no hay, contra lo que te entró en el período (base).
function periodo(tipo, desde = inicioDe(tipo, hoyTexto())) {
  const hasta = finDe(tipo, desde), hoy = hoyTexto(), largo = diasEntre(desde, hasta) + 1;
  const gastos = entre("gasto", desde, hasta), ingresos = entre("ingreso", desde, hasta), gastado = sumar(gastos), entro = sumar(ingresos);
  const tope = presupuesto() * (tipo === "mes" ? largo / 7 : 1), base = tope || entro;
  // Días que quedan contando hoy (si el período ya pasó, ninguno; si no empieza, todos).
  const dias = hoy > hasta ? 0 : hoy < desde ? largo : diasEntre(hoy, hasta) + 1;
  return { tipo, desde, hasta, largo, gastos, ingresos, gastado, entro, tope, base, quedan: base - gastado, dias,
    actual: desde === inicioDe(tipo, hoy), pasado: hoy < desde ? 0 : Math.min(largo, diasEntre(desde, hoy) + 1) / largo };
}
const semana = (l) => periodo("semana", l);
// El período elegido en el apartado.
const elegido = (ctx) => { const tipo = ctx.periodo ?? tipoGuardado(); return periodo(tipo, ctx.desde ?? inicioDe(tipo, hoyTexto())); };
const ir = (ctx, tipo, desde) => ctx.cambiar({ periodo: tipo, desde: desde === inicioDe(tipo, hoyTexto()) ? null : desde });
const nombreMes = (d, conAno) => { const m = new Date(d + "T12:00").toLocaleDateString("es-CL", { month: "long" }); return m[0].toUpperCase() + m.slice(1) + (conAno ? " " + d.slice(0, 4) : ""); };
const nombrePeriodo = (p) => {
  if (p.tipo === "mes") return p.actual ? "Este mes" : nombreMes(p.desde, p.desde.slice(0, 4) !== hoyTexto().slice(0, 4));
  const l = p.desde, h = p.hasta, mes = (d) => new Date(d + "T12:00").toLocaleDateString("es-CL", { month: "long" });
  return p.actual ? "Esta semana" : `${Number(l.slice(8))}${mes(l) === mes(h) ? "" : " de " + mes(l)} al ${Number(h.slice(8))} de ${mes(h)}`;
};
// «esta semana», «ese mes»...
const enEl = (p) => (p.actual ? "est" : "es") + (p.tipo === "mes" ? "e mes" : "a semana");

export function semanaGasto(v, ctx) {
  v.classList.add("w-finanzas");
  return () => {
    const s = elegido(ctx), esta = s.actual, mes = s.tipo === "mes";
    const cambiarTipo = (tipo) => {
      try { localStorage.setItem(GUARDADO, tipo); } catch {}
      ir(ctx, tipo, esta ? inicioDe(tipo, hoyTexto()) : inicioDe(tipo, s.hasta < hoyTexto() ? s.hasta : hoyTexto()));
    };
    const tipos = el("div", { className: "segmento periodo-finanzas", role: "group", ariaLabel: "Ver por" },
      ...[["semana", "Semana"], ["mes", "Mes"]].map(([k, nombre]) => el("button", { type: "button", textContent: nombre, ariaPressed: String(s.tipo === k), onclick: () => cambiarTipo(k) })));
    const mover = (n) => el("button", { className: "mover-dia", textContent: n < 0 ? "‹" : "›", ariaLabel: (mes ? "Mes" : "Semana") + (n < 0 ? " anterior" : " siguiente"),
      disabled: n > 0 && esta, onclick: () => ir(ctx, s.tipo, moverPeriodo(s.tipo, s.desde, n)) });
    const frac = s.gastado / (s.base || 1);
    const linea = barra(frac, s.base && s.quedan < 0);
    if (esta) linea.append(el("b", { className: "marca-hoy", title: "hoy" }));
    linea.style.setProperty("--hoy", s.pasado * 100 + "%");
    const delPeriodo = mes ? "del mes" : "de la semana";
    // Vas bien si llevas gastada una parte igual o menor que la parte del período que ya pasó.
    const frase = !s.base ? `Anota lo que te entra o ponle «Presupuesto semanal» a tus categorías para ver cuánto te queda.`
      : !s.tope ? (s.quedan < 0 ? `Gastaste ${plata(-s.quedan)} más de lo que te entró.` : `Entró ${plata(s.entro)} y salieron ${plata(s.gastado)}.`)
      : s.quedan < 0 ? `Te pasaste por ${plata(-s.quedan)}.`
      : !esta ? `Sobraron ${plata(s.quedan)}.`
      : frac <= s.pasado ? `Vas bien: llevas el ${Math.round(frac * 100)}% y ya pasó el ${Math.round(s.pasado * 100)}% ${delPeriodo}.`
      : `Vas rápido: llevas el ${Math.round(frac * 100)}% y solo ha pasado el ${Math.round(s.pasado * 100)}% ${delPeriodo}.`;
    const deQue = s.tope ? `de ${plata(s.tope)}` : `de ${plata(s.entro)} que entraron`;
    const grande = !s.base ? [plata(s.gastado), "gastado"]
      : s.quedan < 0 ? [plata(-s.quedan), s.tope ? "te pasaste" : "más de lo que entró"]
      : [plata(s.quedan), `te ${esta ? "quedan" : "sobraron"} ${deQue}`];
    v.replaceChildren(
      tipos,
      el("div", { className: "cambiar-dia" }, mover(-1), el("b", { textContent: nombrePeriodo(s) }), mover(1)),
      el("div", { className: "kcal-grande" }, el("b", { className: s.base && s.quedan < 0 ? "pasada" : "", textContent: grande[0] }), el("span", { textContent: grande[1] })),
      s.base ? linea : "",
      el("div", { className: "pie-kcal" }, el("span", {}, "Gastado ", el("b", { textContent: plata(s.gastado) })),
        s.tope && s.entro ? el("span", {}, "Entró ", el("b", { textContent: plata(s.entro) })) : "",
        esta && s.quedan > 0 && s.dias ? el("span", {}, s.dias === 1 ? "Para hoy " : `Para ${s.dias} días `, el("b", { textContent: plata(s.quedan / s.dias) + (s.dias === 1 ? "" : " al día") })) : ""),
      el("p", { className: "frase-finanzas" + (s.base && (s.quedan < 0 || (esta && s.tope && frac > s.pasado)) ? " mal" : "") }, frase),
      esta ? el("button", { className: "principal", textContent: "Anotar gasto", ariaHasPopup: "dialog", onclick: () => anotar("gasto") }) : "");
  };
}

// Lo que gastaste y te entró en el período, del más nuevo al más viejo. Un gasto sin categoría muestra las categorías
// para elegir la suya con un toque (así se ordenan los que llegan solos del banco).
export function movimientos(v, ctx) {
  v.classList.add("w-finanzas");
  return () => {
    const s = elegido(ctx), lista = [...s.gastos, ...s.ingresos].sort((a, b) => b.fecha.localeCompare(a.fecha));
    const sinCategoria = s.gastos.filter((r) => !categoriaDe(r));
    v.sub.replaceChildren(sinCategoria.length ? `${sinCategoria.length} por revisar · ` : "", botonAnotar());
    if (!lista.length) return v.replaceChildren(v.firstChild, el("p", { className: "vacio", textContent: `Nada anotado ${enEl(s)}.` }));
    v.replaceChildren(v.firstChild, el("ul", { className: "movimientos" }, ...lista.map((r) => {
      const entra = r.clase === "ingreso", c = categoriaDe(r), cuenta = datos.nodo.get(r.nodo_id);
      const revisar = !entra && !c;
      return el("li", { className: "movimiento" + (revisar ? " por-revisar" : "") + (entra ? " entra" : "") },
        el("span", { className: "insignia" }, icono(entra ? "flecha" : revisar ? "alerta" : iconoDe(c))),
        el("span", {}, el("b", { textContent: r.titulo || (entra ? "Ingreso" : "Gasto") }),
          el("small", { textContent: [diaCorto(dia(r.fecha)), entra ? "entró" : c?.titulo ?? "sin categoría", cuenta?.titulo].filter(Boolean).join(" · ") })),
        el("b", { className: "monto", textContent: (entra ? "+" : "−") + plata(valor(r)) }),
        revisar ? el("div", { className: "elegir-categoria", role: "group", ariaLabel: "Elegir categoría" }, ...categorias().map((cat) =>
          el("button", { textContent: cat.titulo, onclick: () => escribir(db.from("registros").update({ otro_id: cat.id }).eq("id", r.id)) }))) : "");
    })));
  };
}

// Cada categoría contra su presupuesto del período (el semanal; en un mes, × días / 7). Las que no tienen presupuesto salen solo si gastaste en ellas.
export function porCategoria(v, ctx) {
  v.classList.add("w-finanzas");
  return () => {
    const s = elegido(ctx), suma = new Map(), factor = s.tipo === "mes" ? s.largo / 7 : 1;
    for (const r of s.gastos) suma.set(categoriaDe(r)?.id ?? null, (suma.get(categoriaDe(r)?.id ?? null) ?? 0) + valor(r));
    const filas = categorias().map((c) => ({ c, gastado: suma.get(c.id) ?? 0, tope: (Number(c.props?.presupuesto_semanal) || 0) * factor }))
      .filter((f) => f.tope || f.gastado);
    if (suma.get(null)) filas.push({ c: null, gastado: suma.get(null), tope: 0 });
    const pasadas = filas.filter((f) => f.tope && f.gastado > f.tope);
    v.sub.replaceChildren(pasadas.length ? el("span", { className: "etiqueta-dieta", textContent: pasadas.length === 1 ? pasadas[0].c.titulo + " se pasó" : `${pasadas.length} se pasaron` }) : "");
    if (!filas.length) return v.replaceChildren(v.firstChild, el("p", { className: "vacio", textContent: "Crea categorías con su «Presupuesto semanal» para verlas aquí." }));
    v.replaceChildren(v.firstChild, el("div", { className: "categorias" }, ...filas.map(({ c, gastado, tope }) => {
      const pasada = tope && gastado > tope;
      return el("div", { className: "categoria" + (c ? "" : " sin") },
        el("div", {}, el("span", { className: "insignia" }, icono(iconoDe(c))), el("span", { textContent: c?.titulo ?? "Sin categoría" }),
          el("b", { className: pasada ? "pasada" : "", textContent: plata(gastado) }), tope ? el("small", { textContent: " / " + plata(tope) }) : ""),
        tope ? barra(gastado / tope, pasada) : el("span", { className: "barra-dieta vacia" }),
        el("small", { className: pasada ? "pasada" : "", textContent: !tope ? (c ? "sin presupuesto" : "por revisar") : pasada ? `te pasaste ${plata(gastado - tope)}` : `quedan ${plata(tope - gastado)}` }));
    })));
  };
}

// Las últimas semanas (o meses) contra el presupuesto. La elegida (la de «‹ ›») va marcada; tocar otra la elige.
export function semanasGasto(v, ctx) {
  v.classList.add("w-finanzas");
  return () => {
    const p = elegido(ctx), mes = p.tipo === "mes", actual = inicioDe(p.tipo, hoyTexto());
    if (v.firstChild?.firstChild?.nodeType === 3) v.firstChild.firstChild.textContent = `Últim${mes ? "os" : "as"} ${SEMANAS} ${mes ? "meses" : "semanas"}`;
    // Terminan en la de hoy; si elegiste una más vieja, en la que haga falta para que se vea.
    const fin = p.desde < moverPeriodo(p.tipo, actual, 1 - SEMANAS) ? moverPeriodo(p.tipo, p.desde, SEMANAS - 1) : actual;
    const lista = Array.from({ length: SEMANAS }, (_, i) => periodo(p.tipo, moverPeriodo(p.tipo, fin, i - SEMANAS + 1)));
    const tope = lista.reduce((t, x) => t + x.tope, 0) / SEMANAS, alto = Math.max(tope * 1.3, ...lista.map((x) => x.gastado), 1);
    const enteras = lista.filter((x) => x.dias === 0);
    v.sub.textContent = enteras.length ? `promedio ${plata(sumar(enteras.flatMap((x) => x.gastos)) / enteras.length)}` : "";
    const meta = el("i", { className: "linea-meta", title: "presupuesto " + plata(tope) });
    meta.style.bottom = tope / alto * 100 + "%";
    v.replaceChildren(v.firstChild, el("div", { className: "barras-semana" }, tope ? meta : "", ...lista.map((x) => {
      const b = el("button", { className: "dia-barra" + (x.desde === p.desde ? " elegido" : "") + (x.tope && x.gastado > x.tope ? " pasada" : ""),
        title: `${nombrePeriodo(x)}: ${plata(x.gastado)}`, onclick: () => ir(ctx, x.tipo, x.desde) },
        el("small", { textContent: x.gastado ? Math.round(x.gastado / 1000) + "k" : "—" }), el("i"),
        el("span", { textContent: (mes ? "" : Number(x.desde.slice(8)) + " ") + new Date(x.desde + "T12:00").toLocaleDateString("es-CL", { month: "short" }).replace(".", "") }));
      b.querySelector("i").style.height = Math.max(2, x.gastado / alto * 100) + "%";
      return b;
    })));
  };
}

// Lo que entró y lo que salió en el mes del período elegido (hasta hoy, si es este mes).
export function entraSale(v, ctx) {
  v.classList.add("w-finanzas");
  return () => {
    const p = elegido(ctx), ref = p.hasta > hoyTexto() ? hoyTexto() : p.hasta;
    const desde = ref.slice(0, 8) + "01", hasta = ref.slice(0, 7) === hoyTexto().slice(0, 7) ? hoyTexto() : sumarDias(sumarDias(desde, 32).slice(0, 8) + "01", -1);
    const entro = sumar(entre("ingreso", desde, hasta)), salio = sumar(entre("gasto", desde, hasta)), mayor = Math.max(entro, salio, 1);
    v.sub.textContent = new Date(desde + "T12:00").toLocaleDateString("es-CL", { month: "long" }) + (hasta === hoyTexto() ? " hasta hoy" : "");
    const fila = (nombre, x, clase) => el("div", { className: "entra-sale " + clase }, el("span", { textContent: nombre }), barra(x / mayor), el("b", { textContent: plata(x) }));
    v.replaceChildren(v.firstChild, fila("Entró", entro, "entra"), fila("Salió", salio, "sale"),
      el("p", { className: "frase-finanzas" + (entro < salio ? " mal" : "") }, entro >= salio ? `Te quedaron ${plata(entro - salio)}.` : `Salió ${plata(salio - entro)} más de lo que entró.`));
  };
}

// ---------- las cuentas ----------
export function saldo(c) {
  const de = (clase, campo) => sumar(datos.registros.filter((r) => r.clase === clase && r[campo] === c.id));
  return (Number(c.props?.saldo_inicial) || 0) + de("ingreso", "nodo_id") - de("gasto", "nodo_id") - de("transferencia", "nodo_id") + de("transferencia", "otro_id");
}
const ICONOS_CUENTA = [[/ahorro/i, "monedas"], [/junaeb|beca|alimenta/i, "plato"]];
const esAhorro = (c) => /ahorro/i.test(c.titulo);
const cuentaDeAhorro = () => deTipo("cuenta").find(esAhorro);
// La cuenta del día a día: la primera que no es de ahorro ni la Junaeb (que solo sirve para comida).
const cuentaDiaria = () => deTipo("cuenta").find((c) => !esAhorro(c) && !/junaeb/i.test(c.titulo)) ?? deTipo("cuenta").find((c) => !esAhorro(c));
const areaDeFinanzas = () => areaDe(deTipo("cuenta")[0]?.id ?? deTipo("categoria")[0]?.id ?? "");

// Cada cuenta con su saldo. «Ajustar» deja escribir lo que dice el banco: se corrige el saldo inicial para que cuadre
// (así no se inventa ningún movimiento).
export function cuentas(v, ctx) {
  v.classList.add("w-finanzas");
  return () => {
    const lista = deTipo("cuenta");
    v.sub.textContent = lista.length ? "en total " + plata(lista.reduce((s, c) => s + saldo(c), 0)) : "";
    if (!lista.length) return v.replaceChildren(v.firstChild, el("p", { className: "vacio", textContent: "Crea tus cuentas (débito, ahorro...) con «+ Nuevo» para ver aquí cuánto tienes." }));
    v.replaceChildren(v.firstChild, el("div", { className: "cuentas" }, ...lista.map((c) => {
      const ajustando = ctx.ajustando === c.id;
      const campo = el("input", { type: "number", step: "1", value: Math.round(saldo(c)), ariaLabel: "Saldo real de " + c.titulo });
      const guardar = (e) => {
        e.preventDefault();
        const real = Number(campo.value);
        ctx.ajustando = null;
        if (Number.isFinite(real)) cambiarProps(c, { saldo_inicial: (Number(c.props?.saldo_inicial) || 0) + real - saldo(c) });
        else ctx.cambiar({});
      };
      return el("div", { className: "cuenta" },
        el("span", { className: "insignia" }, icono(elegir(c.titulo, ICONOS_CUENTA, "billetera"))), el("b", { textContent: c.titulo }),
        ajustando ? el("form", { className: "ajustar-saldo", onsubmit: guardar }, campo, el("button", { className: "principal", textContent: "Listo" }))
          : el("span", { className: "monto" + (saldo(c) < 0 ? " pasada" : ""), textContent: plata(saldo(c)) }),
        ajustando ? "" : el("button", { className: "enlace", textContent: "Ajustar", onclick: () => ctx.cambiar({ ajustando: c.id }) }));
    })));
    v.querySelector(".ajustar-saldo input")?.focus();
  };
}

// Apartar: una transferencia de tu cuenta del día a día a la de ahorro. Si tienes un objetivo de ahorro, se le suma.
const MONTOS = [5000, 10000, 15000];
const objetivoAbierto = () => { const o = objetivoDeAhorro(); return o && vaEn(o) < Number(o.props.meta) ? o : null; }; // uno ya cumplido no suma más
async function moverAAhorro(monto, desde, fecha) {
  const o = objetivoAbierto();
  const ok = await escribir(db.from("registros").insert({ clase: "transferencia", titulo: o ? "Apartado para " + o.titulo : "Apartado", valor: monto, unidad: "CLP",
    nodo_id: desde.id, otro_id: cuentaDeAhorro().id, props: o ? { objetivo: o.id } : {}, ...(fecha && { fecha }) }));
  if (ok && o) cambiarProps(o, { actual: vaEn(o) + monto });
  return ok;
}
export function apartar(v, ctx) {
  v.classList.add("w-finanzas");
  return () => {
    const desde = cuentaDiaria(), hacia = cuentaDeAhorro(), o = objetivoAbierto();
    if (!desde || !hacia) return v.replaceChildren(v.firstChild, el("p", { className: "vacio", textContent: "Para apartar necesitas una cuenta «Ahorro» y otra para el día a día." }));
    v.sub.textContent = `de ${desde.titulo} a ${hacia.titulo}`;
    const monto = ctx.monto ?? MONTOS[0];
    const otro = el("input", { type: "number", min: "1", step: "1", placeholder: "Otro monto", value: MONTOS.includes(monto) ? "" : monto, ariaLabel: "Otro monto",
      onchange: (e) => ctx.cambiar({ monto: Number(e.target.value) || MONTOS[0] }) });
    // Lo que más apartas (el monto que más se repite), como recordatorio.
    const veces = new Map();
    for (const r of datos.registros) if (r.clase === "transferencia" && r.otro_id === hacia.id) veces.set(valor(r), (veces.get(valor(r)) ?? 0) + 1);
    const costumbre = [...veces].sort((a, b) => b[1] - a[1])[0];
    v.replaceChildren(v.firstChild,
      el("div", { className: "montos", role: "group", ariaLabel: "Cuánto apartar" }, ...MONTOS.map((x) =>
        el("button", { textContent: plata(x), ariaPressed: String(x === monto), onclick: () => ctx.cambiar({ monto: x }) })), otro),
      costumbre ? el("p", { className: "vacio", textContent: `Lo que más apartas: ${plata(costumbre[0])} (${costumbre[1]} ${costumbre[1] === 1 ? "vez" : "veces"}).` }) : "",
      el("button", { className: "principal", textContent: `Apartar ${plata(monto)}` + (o ? ` para «${o.titulo}»` : ""), onclick: async () => {
        await moverAAhorro(monto, desde);
        ctx.monto = null;
      } }));
  };
}

// El objetivo de ahorro: cuánto llevas, cuánto falta y cuánto apartar por semana para llegar a la fecha.
// Cumplido, ofrece usar la plata (sale de la cuenta de ahorro y el objetivo queda Hecho) o crear otro.
// Abajo, los que ya lograste.
const vaEn = (o) => Number(o.props?.actual ?? o.props?.inicio) || 0;
const enPesos = (n) => n.tipos.clave === "objetivo" && /^(clp|\$|pesos)$/i.test(n.props?.unidad ?? "");
const nuevoObjetivo = (texto) => el("button", { className: "enlace", textContent: texto, onclick: () => {
  const area = areaDeFinanzas();
  formulario(null, { tipo: "objetivo", valores: { unidad: "CLP" }, dentro: area });
} });
// Cuánto llevas de un objetivo, cuánto falta y cuántas semanas quedan hasta su fecha (null si no tiene).
function paraLlegar(o) {
  const meta = Number(o.props.meta) || 0, va = vaEn(o), tope = o.fecha && dia(o.fecha);
  return { meta, va, falta: meta - va, tope, semanas: tope ? diasEntre(hoyTexto(), tope) / 7 : null };
}
export function objetivoAhorro(v) {
  v.classList.add("w-finanzas");
  return () => {
    const o = objetivoDeAhorro(), logrados = datos.nodos.filter((n) => enPesos(n) && n.estado === "Hecho");
    v.sub.replaceChildren(nuevoObjetivo("+ Objetivo de ahorro"));
    const lista = logrados.length ? el("div", { className: "logrados" }, el("b", { textContent: "Logrados" }),
      ...logrados.map((n) => el("span", {}, icono("si"), n.titulo, el("small", { textContent: plata(Number(n.props?.meta) || vaEn(n)) })))) : "";
    if (!o) return v.replaceChildren(v.firstChild, el("p", { className: "vacio", textContent: "No tienes un objetivo de ahorro. Crea uno con «+ Objetivo de ahorro» (unidad CLP)." }), lista);
    const { meta, va, falta, tope, semanas } = paraLlegar(o), logrado = falta <= 0;
    const fila = (nombre, x) => el("div", { className: "pie-kcal" }, el("span", { textContent: nombre }), el("b", { textContent: x }));
    const ahorro = cuentaDeAhorro();
    v.replaceChildren(v.firstChild,
      el("h4", { className: "titulo-objetivo" }, o.titulo, tope ? el("small", { textContent: " · hasta el " + new Date(tope + "T12:00").toLocaleDateString("es-CL", { day: "numeric", month: "long" }) }) : ""),
      el("div", { className: "kcal-grande" }, el("b", { textContent: plata(va) }), el("span", { textContent: "de " + plata(meta) })),
      barra(va / (meta || 1)),
      ...(logrado ? [el("p", { className: "frase-finanzas" }, `¡Lo lograste! Juntaste ${plata(va)}.`),
        el("div", { className: "botones" },
          el("button", { className: "principal", textContent: "Usar la plata", onclick: async () => {
            // La plata sale de la cuenta de ahorro (una transferencia sin destino) y el objetivo queda Hecho, no se borra.
            const ok = !ahorro || await escribir(db.from("registros").insert({ clase: "transferencia", titulo: "Usé: " + o.titulo, valor: va, unidad: "CLP", nodo_id: ahorro.id, props: { objetivo: o.id } }));
            if (ok) cambiar(o, { estado: "Hecho" });
          } }),
          el("button", { textContent: "Ya está, sin usarla", onclick: () => cambiar(o, { estado: "Hecho" }) }))]
        : [fila("Te faltan", plata(falta)),
          semanas === null ? "" : semanas <= 0 ? fila("La fecha", "ya pasó")
            : [fila("Quedan", Math.ceil(semanas) === 1 ? "1 semana" : Math.ceil(semanas) + " semanas"), fila("Para llegar, aparta", plata(falta / Math.max(1, semanas)) + " por semana")]].flat()),
      el("div", { className: "botones" }, el("button", { className: "enlace", textContent: "Editar", onclick: () => formulario(o) })),
      lista);
  };
}

// Lo que entró y salió de la cuenta de ahorro, del más nuevo al más viejo (los últimos 8), y el total de cada cosa.
export function historialAhorro(v) {
  v.classList.add("w-finanzas");
  return () => {
    const a = cuentaDeAhorro();
    if (!a) return v.replaceChildren(v.firstChild, el("p", { className: "vacio", textContent: "Crea una cuenta «Ahorro» para ver aquí lo que apartas." }));
    const lista = datos.registros.filter((r) => r.clase === "transferencia" && (r.nodo_id === a.id || r.otro_id === a.id) || ["ingreso", "gasto"].includes(r.clase) && r.nodo_id === a.id);
    const entra = (r) => r.otro_id === a.id || r.clase === "ingreso";
    const aparte = sumar(lista.filter(entra)), saque = sumar(lista.filter((r) => !entra(r)));
    v.sub.textContent = lista.length ? `apartaste ${plata(aparte)} · sacaste ${plata(saque)}` : "";
    v.replaceChildren(v.firstChild, lista.length ? el("ul", { className: "movimientos" }, ...lista.slice(-8).reverse().map((r) => el("li", { className: "movimiento" + (entra(r) ? " entra" : "") },
      el("span", { className: "insignia" }, icono(entra(r) ? "monedas" : "flecha")),
      el("span", {}, el("b", { textContent: r.titulo || (entra(r) ? "Apartado" : "Sacado") }), el("small", { textContent: diaCorto(dia(r.fecha)) })),
      el("b", { className: "monto", textContent: (entra(r) ? "+" : "−") + plata(valor(r)) }))))
      : el("p", { className: "vacio", textContent: "Todavía no apartas nada." }));
  };
}

// ---------- la ventana «Anotar» (paso 86) ----------
// Una ventana flotante para anotar en segundos: un gasto (cuánto, en qué categoría, con qué cuenta), un ingreso
// o plata que mueves al ahorro. Abajo te dice cómo quedarías antes de anotar. Anotado, la ventana se cierra.
const TIPOS_ANOTAR = { gasto: ["Gasto", BLOQUE_GASTOS], ingreso: ["Ingreso", BLOQUE_GASTOS], ahorro: ["Mover a ahorro", BLOQUE_AHORRO] };
// Paso 121: puede venir con el monto y el nombre ya puestos (el buscador: «gasto 5000 almuerzo»).
export function anotar(tipo = "gasto", { monto = 0, titulo = "" } = {}) {
  const f = { tipo, monto, categoria: null, cuenta: null, titulo, ayer: false };
  const cuerpo = el("div", { className: "anotar" });
  const d = flotante("Anotar", cuerpo);
  d.classList.add("w-finanzas");
  const campoMonto = el("input", { type: "text", inputMode: "numeric", placeholder: "$0", ariaLabel: "¿Cuánto?", autocomplete: "off",
    oninput: () => { f.monto = Number(campoMonto.value.replace(/\D/g, "")) || 0; campoMonto.value = f.monto ? plata(f.monto) : ""; pie(); } });
  const campoTitulo = el("input", { type: "text", placeholder: "Ej. almuerzo casino", oninput: () => { f.titulo = campoTitulo.value; } });
  campoMonto.value = f.monto ? plata(f.monto) : "";
  campoTitulo.value = f.titulo;
  const linea = el("p", { className: "frase-finanzas", ariaLive: "polite" }), boton = el("button", { className: "principal anotar-boton", onclick: guardar });
  const cuentasPara = () => deTipo("cuenta").filter((c) => f.tipo !== "ahorro" || !esAhorro(c));
  function pie() {
    const s = semana(lunes(hoyTexto())), c = f.categoria, cuenta = datos.nodo.get(f.cuenta);
    const enCat = c ? sumar(s.gastos.filter((r) => r.otro_id === c.id)) + f.monto : 0, tope = Number(c?.props?.presupuesto_semanal) || 0;
    linea.className = "frase-finanzas" + (f.tipo === "gasto" && s.base && s.quedan - f.monto < 0 ? " mal" : "");
    linea.textContent = f.tipo === "gasto" ? (s.base ? `Te quedarían ${plata(s.quedan - f.monto)} esta semana` : `Llevarías ${plata(s.gastado + f.monto)} gastado esta semana`) + (tope ? ` · ${c.titulo} ${plata(enCat)} de ${plata(tope)}` : "")
      : f.tipo === "ingreso" ? (cuenta ? `${cuenta.titulo} quedaría en ${plata(saldo(cuenta) + f.monto)}` : "")
      : objetivoAbierto() ? `«${objetivoAbierto().titulo}» quedaría en ${plata(vaEn(objetivoAbierto()) + f.monto)} de ${plata(Number(objetivoAbierto().props.meta))}`
      : `Tu ahorro quedaría en ${plata(saldo(cuentaDeAhorro()) + f.monto)}`;
    const falta = !f.monto ? "Escribe cuánto" : f.tipo === "gasto" && !f.categoria ? "Elige en qué" : !f.cuenta ? "Elige la cuenta" : "";
    boton.disabled = !!falta;
    boton.textContent = falta || `Anotar ${plata(f.monto)}`;
  }
  function dibujar() {
    const [, color] = TIPOS_ANOTAR[f.tipo];
    d.style.setProperty("--bloque", color);
    if (!cuentasPara().some((c) => c.id === f.cuenta)) f.cuenta = cuentaDiaria()?.id ?? cuentasPara()[0]?.id ?? null;
    if (f.tipo === "ahorro" && !cuentaDeAhorro()) return cuerpo.replaceChildren(el("p", { className: "vacio", textContent: "Crea una cuenta «Ahorro» para mover plata a ella." }));
    const opcion = (activa, texto, alTocar, hijos = []) => el("button", { type: "button", ariaPressed: String(activa), onclick: () => { alTocar(); dibujar(); } }, ...hijos, texto);
    cuerpo.replaceChildren(
      el("div", { className: "segmento tipos-anotar", role: "group", ariaLabel: "Qué anotas" }, ...Object.entries(TIPOS_ANOTAR).map(([k, [nombre]]) =>
        opcion(f.tipo === k, nombre, () => { f.tipo = k; }))),
      el("label", { className: "monto-grande" }, el("span", { textContent: "¿Cuánto?" }), campoMonto),
      f.tipo === "gasto" ? el("div", { className: "grupo-anotar" }, el("b", { textContent: "¿En qué?" }),
        el("div", { className: "baldosas", role: "group", ariaLabel: "Categoría" }, ...categorias().map((c) =>
          opcion(f.categoria?.id === c.id, c.titulo, () => { f.categoria = c; }, [icono(iconoDe(c))])))) : "",
      el("div", { className: "grupo-anotar" }, el("b", { textContent: f.tipo === "gasto" ? "¿Con qué pagaste?" : f.tipo === "ingreso" ? "¿A qué cuenta?" : "¿Desde qué cuenta?" }),
        el("div", { className: "montos", role: "group", ariaLabel: "Cuenta" }, ...cuentasPara().map((c) => opcion(f.cuenta === c.id, c.titulo, () => { f.cuenta = c.id; })))),
      f.tipo === "ahorro" ? "" : el("label", { className: "grupo-anotar" }, el("b", {}, "¿Qué fue? ", el("small", { textContent: "(opcional)" })), campoTitulo),
      linea,
      el("div", { className: "pie-anotar" }, el("div", { className: "segmento", role: "group", ariaLabel: "Cuándo" },
        opcion(!f.ayer, "Hoy", () => { f.ayer = false; }), opcion(f.ayer, "Ayer", () => { f.ayer = true; })), boton));
    pie();
  }
  async function guardar() {
    boton.disabled = true;
    const fecha = f.ayer ? new Date(Date.now() - 864e5).toISOString() : undefined, cuenta = datos.nodo.get(f.cuenta);
    const ok = f.tipo === "ahorro" ? await moverAAhorro(f.monto, cuenta, fecha)
      : await escribir(db.from("registros").insert({ clase: f.tipo, titulo: f.titulo.trim() || (f.tipo === "gasto" ? f.categoria.titulo : "Ingreso"), valor: f.monto, unidad: "CLP",
        nodo_id: cuenta.id, otro_id: f.tipo === "gasto" ? f.categoria.id : null, ...(fecha && { fecha }) }));
    ok ? d.close() : pie();
  }
  dibujar();
  campoMonto.focus();
  return d; // la revisión de la noche (paso 97) mira cuándo se cierra
}
const botonAnotar = (texto = "+ Anotar", tipo) => el("button", { className: "enlace", textContent: texto, ariaHasPopup: "dialog", onclick: () => anotar(tipo) });

// ---------- las suscripciones (paso 85) ----------
// El día de cobro y el último cobro salen de tus gastos: el más nuevo cuyo título nombra la suscripción
// (ej. «Compra Spotify Las Condes» es de Spotify).
const activas = () => deTipo("suscripcion").filter((s) => s.props?.activa !== false);
const pausadas = () => deTipo("suscripcion").filter((s) => s.props?.activa === false);
const alMes = (s) => (Number(s.props?.precio) || 0) / (s.props?.periodo === "Anual" ? 12 : 1);
export const totalAlMes = () => activas().reduce((t, s) => t + alMes(s), 0);
const palabra = (s) => sinTildes(s.titulo).split(/\s+/)[0];
const esDe = (s, r) => r.clase === "gasto" && sinTildes(r.titulo).includes(palabra(s));
const ultimoCobro = (s) => datos.registros.findLast((r) => esDe(s, r));
// El próximo día de cobro (desde hoy), si sabemos qué día del mes cobra.
function cobroSiguiente(s) {
  const u = ultimoCobro(s);
  if (!u) return null;
  const n = Number(dia(u.fecha).slice(8)), hoy = hoyTexto();
  const en = (mes) => { const fin = Number(sumarDias(sumarDias(mes + "-01", 32).slice(0, 8) + "01", -1).slice(8)); return `${mes}-${String(Math.min(n, fin)).padStart(2, "0")}`; };
  const este = en(hoy.slice(0, 7));
  return este >= hoy ? este : en(sumarDias(hoy.slice(0, 8) + "01", 32).slice(0, 7));
}
const letra = (s) => el("span", { className: "insignia letra", textContent: s.titulo.trim()[0]?.toUpperCase() ?? "?" });

// Este mes: lo que se va al mes, el calendario con los días de cobro y cuál viene.
export function esteMes(v) {
  v.classList.add("w-finanzas");
  return () => {
    const hoy = hoyTexto(), inicio = hoy.slice(0, 8) + "01", lista = activas();
    const cobros = new Map(lista.map((s) => [cobroSiguiente(s), s]).filter(([d]) => d?.startsWith(hoy.slice(0, 7))));
    const pasados = new Map(lista.map((s) => [ultimoCobro(s), s]).filter(([r]) => r && dia(r.fecha).startsWith(hoy.slice(0, 7))).map(([r, s]) => [dia(r.fecha), s]));
    const siguiente = lista.map((s) => [cobroSiguiente(s), s]).filter(([d]) => d).sort()[0];
    const dias = Number(sumarDias(sumarDias(inicio, 32).slice(0, 8) + "01", -1).slice(8)), vacios = (new Date(inicio + "T12:00").getDay() + 6) % 7;
    v.replaceChildren(
      el("div", { className: "kcal-grande" }, el("b", { textContent: plata(totalAlMes()) }), el("span", { textContent: `al mes · unos ${plata(totalAlMes() * 12 / 52)} por semana` })),
      el("div", { className: "mes-cobros", role: "img", ariaLabel: "Días de cobro de este mes" },
        ...["L", "M", "M", "J", "V", "S", "D"].map((x) => el("small", { textContent: x })),
        ...Array.from({ length: vacios }, () => el("span")),
        ...Array.from({ length: dias }, (_, i) => {
          const d = inicio.slice(0, 8) + String(i + 1).padStart(2, "0"), s = cobros.get(d) ?? pasados.get(d);
          return el("span", { className: [s && (d < hoy ? "cobrado" : "cobro"), d === hoy && "es-hoy"].filter(Boolean).join(" "), title: s ? s.titulo : "", textContent: i + 1 });
        })),
      siguiente ? el("p", { className: "frase-finanzas" }, `El próximo cobro es ${siguiente[1].titulo}, el ${diaCorto(siguiente[0])}: unos ${plata(Number(siguiente[1].props?.precio) || 0)}.`)
        : el("p", { className: "vacio", textContent: "Cuando aparezca un cobro en tus gastos, aquí sale su día." }));
  };
}

// Las activas: cuánto cuesta cada una, qué día cobra y, si el último cobro fue distinto, cuánto fue. «Pausar» la desactiva.
export function suscripciones(v) {
  v.classList.add("w-finanzas");
  return () => {
    const lista = activas().sort((a, b) => alMes(b) - alMes(a));
    v.sub.replaceChildren(el("button", { className: "enlace", textContent: "+ Suscripción", onclick: () => formulario(null, { tipo: "suscripcion", valores: { activa: true, periodo: "Mensual" }, dentro: categoriaDeSuscripciones() }) }));
    v.replaceChildren(v.firstChild, lista.length ? el("ul", { className: "movimientos" }, ...lista.map((s) => {
      const u = ultimoCobro(s), precio = Number(s.props?.precio) || 0;
      const detalle = [u ? `el ${Number(dia(u.fecha).slice(8))} de cada ${s.props?.periodo === "Anual" ? "año" : "mes"}` : s.props?.periodo ?? "Mensual",
        u && Math.round(valor(u)) !== precio ? `el último cobro fue ${plata(valor(u))}` : ""].filter(Boolean).join(" · ");
      return el("li", { className: "movimiento" }, letra(s),
        el("span", {}, el("b", { textContent: s.titulo }), el("small", { textContent: detalle })),
        el("span", { className: "monto-y-boton" }, el("b", { className: "monto", textContent: plata(precio) }),
          el("button", { className: "enlace", textContent: "Pausar", onclick: () => cambiarProps(s, { activa: false }) })));
    })) : el("p", { className: "vacio", textContent: "No tienes suscripciones activas." }));
  };
}
const categoriaDeSuscripciones = () => categorias().find((x) => /suscrip/i.test(x.titulo))?.id;

// Cobros de tus gastos que parecen suscripción y no están en tu lista: los que dicen SUB (suscripción, en el aviso del banco)
// o los que se repiten con el mismo nombre en dos meses distintos. «Agregar» la crea; «No es» la olvida (en este navegador).
const OLVIDADAS = "suscripciones-olvidadas";
const olvidadas = () => { try { return JSON.parse(localStorage.getItem(OLVIDADAS) || "[]"); } catch { return []; } };
const nombreDe = (r) => (r.titulo ?? "").replace(/^(compra|pago|cargo)\s+/i, "").replace(/^(dl|ks|flow)\*\s*/i, "").trim();
function detectadas() {
  const tuyas = deTipo("suscripcion"), fuera = new Set([...olvidadas(), ...categorias().map((c) => sinTildes(c.titulo)), "transferencia"]), grupos = new Map();
  for (const r of datos.registros) if (r.clase === "gasto" && !tuyas.some((s) => esDe(s, r))) {
    const k = sinTildes(nombreDe(r)).split(/\s+/).slice(0, 2).join(" ");
    if (k && !fuera.has(k)) grupos.set(k, [...(grupos.get(k) ?? []), r]);
  }
  // Parece suscripción si el banco dice SUB, o si cobra lo mismo (±15%) una sola vez al mes, en dos meses o más.
  const parece = (rs) => {
    if (rs.some((r) => /\bsub\b|suscrip/i.test(`${r.titulo} ${r.props?.notas ?? ""}`))) return true;
    const meses = new Set(rs.map((r) => dia(r.fecha).slice(0, 7))), montos = rs.map(valor);
    return meses.size >= 2 && meses.size === rs.length && Math.max(...montos) <= Math.min(...montos) * 1.15;
  };
  return [...grupos].filter(([, rs]) => parece(rs)).map(([k, rs]) => ({ k, r: rs.at(-1) }));
}
export function suscripcionesDetectadas(v, ctx) {
  v.classList.add("w-finanzas");
  return () => {
    const lista = detectadas();
    v.replaceChildren(v.firstChild, lista.length ? el("ul", { className: "movimientos" }, ...lista.map(({ k, r }) => el("li", { className: "movimiento detectada" },
      el("span", { className: "insignia letra", textContent: nombreDe(r)[0]?.toUpperCase() ?? "?" }),
      el("span", {}, el("b", { textContent: `${nombreDe(r)} · ${plata(valor(r))}` }), el("small", { textContent: `cobrado el ${diaCorto(dia(r.fecha))}. ¿Es una suscripción?` })),
      el("span", { className: "botones" },
        el("button", { className: "principal", textContent: "Agregar", onclick: () => formulario(null, { tipo: "suscripcion",
          valores: { titulo: nombreDe(r).replace(/\s+sub$/i, ""), precio: Math.round(valor(r)), periodo: "Mensual", activa: true }, dentro: categoriaDeSuscripciones() }) }),
        el("button", { textContent: "No es", onclick: () => { try { localStorage.setItem(OLVIDADAS, JSON.stringify([...olvidadas(), k])); } catch {} ctx.cambiar({}); } })))))
      : el("p", { className: "vacio", textContent: "Nada nuevo: todos los cobros que se repiten ya están en tu lista." }));
  };
}

// En un año: lo que se va si nada cambia, y qué parte es de cada una.
const TONOS = [100, 70, 45, 28, 16]; // de la más cara a la más barata, el color del bloque cada vez más suave
export function enUnAno(v) {
  v.classList.add("w-finanzas");
  return () => {
    const lista = activas().sort((a, b) => alMes(b) - alMes(a)), total = totalAlMes() * 12;
    if (!lista.length) return v.replaceChildren(v.firstChild, el("p", { className: "vacio", textContent: "Sin suscripciones activas." }));
    const parte = (s, i) => { const x = el("span"); x.style.width = alMes(s) * 12 / total * 100 + "%"; x.style.setProperty("--tono", TONOS[Math.min(i, TONOS.length - 1)] + "%"); return x; };
    v.replaceChildren(v.firstChild,
      el("div", { className: "kcal-grande izquierda" }, el("b", { textContent: plata(total) }), el("span", { textContent: "al año" })),
      el("div", { className: "partes" }, ...lista.map(parte)),
      el("div", { className: "leyenda-partes" }, ...lista.map((s, i) => { const x = el("span", {}, el("i"), `${s.titulo} ${Math.round(alMes(s) * 12 / total * 100)}%`); x.style.setProperty("--tono", TONOS[Math.min(i, TONOS.length - 1)] + "%"); return x; })));
  };
}

// Pausadas: las que no cobran ahora. «Activar» la vuelve a sumar.
export function suscripcionesPausadas(v) {
  v.classList.add("w-finanzas");
  return () => {
    const lista = pausadas();
    v.sub.textContent = lista.length ? `si las activas: +${plata(lista.reduce((t, s) => t + alMes(s), 0))} al mes` : "";
    v.replaceChildren(v.firstChild, lista.length ? el("ul", { className: "movimientos" }, ...lista.map((s) => el("li", { className: "movimiento pausada" }, letra(s),
      el("span", {}, el("b", { textContent: s.titulo }), el("small", { textContent: `${plata(Number(s.props?.precio) || 0)} ${s.props?.periodo === "Anual" ? "al año" : "al mes"}` })),
      el("button", { className: "enlace", textContent: "Activar", onclick: () => cambiarProps(s, { activa: true }) }))))
      : el("p", { className: "vacio", textContent: "Ninguna pausada." }));
  };
}

// ---------- en el escritorio infinito (paso 87) ----------
// Finanzas de un vistazo, abajo de Hoy: la semana en una dona con lo gastado en cada categoría (paso 92) y el gasto
// de cada día, las categorías (el mismo widget de Gastos), el próximo cobro y tu objetivo de ahorro. Cada uno con
// el color de su bloque.
const conColor = (v, color) => { v.classList.add("w-finanzas", "con-color-bloque"); v.style.setProperty("--color-bloque", color); };
// Cada categoría con su color fijo (sale de su lugar en la lista, que no cambia de semana a semana).
const COLORES = ["#f97316", "#fbbf24", "#c084fc", "#a8a29e", "#16a34a", "#2563eb", "#ca8a04", "#f472b6"], SIN_CATEGORIA = "#78716c";
const colorDe = (c) => (c ? COLORES[categorias().indexOf(c) % COLORES.length] : SIN_CATEGORIA);
// Un monto corto para que quepa dentro de un segmento: $800, $2,7k, $13k.
const corto = (x) => "$" + (x < 1000 ? Math.round(x) : (x / 1000).toLocaleString("es-CL", { maximumFractionDigits: x < 10000 ? 1 : 0 }) + "k");

// La dona del período (paso 92): lo gastado en cada categoría; al elegir una, el centro dice cuánto y qué parte es.
// La usan las dos: la ventana del escritorio y «¿En qué gastas?» del apartado (paso 99). poner(s) la llena con una semana.
function ruedaDeGastos() {
  let s = null; // la semana dibujada, para lo que dice el centro
  const rueda = dona((elegida) => elegida
    ? [elegida.nombre, elegida.valor, `${Math.round(elegida.valor / s.gastado * 100)}% del total`]
    : [nombrePeriodo(s), s.gastado, s.tope ? "gastado de " + plata(s.tope) : "gastado"], plata);
  const poner = (semanaDibujada) => {
    s = semanaDibujada;
    const suma = new Map();
    for (const r of s.gastos) { const c = categoriaDe(r); suma.set(c, (suma.get(c) ?? 0) + valor(r)); }
    rueda.poner([...suma].sort((a, b) => b[1] - a[1]).map(([c, x]) =>
      ({ id: c?.id ?? "sin", valor: x, color: colorDe(c), icono: iconoDe(c), nombre: c?.titulo ?? "Sin categoría", corto: corto(x) })));
  };
  return { caja: rueda.caja, poner };
}

// En el apartado: solo la dona, para ver en qué se fue la plata del período elegido.
export function enQueGastas(v, ctx) {
  conColor(v, BLOQUE_GASTOS);
  const rueda = ruedaDeGastos();
  v.append(rueda.caja);
  return () => rueda.poner(ctx ? elegido(ctx) : semana(lunes(hoyTexto())));
}

export function finanzasSemana(v) {
  conColor(v, BLOQUE_GASTOS);
  const rueda = ruedaDeGastos();
  return () => {
    const s = semana(lunes(hoyTexto())), hoy = hoyTexto();
    rueda.poner(s);
    const porDia = Array.from({ length: 7 }, (_, i) => sumarDias(s.desde, i)).map((d) => [d, sumar(s.gastos.filter((r) => dia(r.fecha) === d))]);
    const mayor = Math.max(1, ...porDia.map(([, x]) => x));
    v.sub.textContent = `${Number(s.desde.slice(8))} al ${new Date(s.hasta + "T12:00").toLocaleDateString("es-CL", { day: "numeric", month: "short" })}`;
    const dias = el("div", { className: "barras-semana", role: "img", ariaLabel: "Gasto por día: " + porDia.map(([d, x]) => `${diaCorto(d)} ${plata(x)}`).join(", ") },
      ...porDia.map(([d, x]) => {
        const b = el("span", { className: "dia-barra" + (d === hoy ? " hoy" : d > hoy ? " futuro" : "") }, el("i"), el("small", { textContent: "LMMJVSD"[(new Date(d + "T12:00").getDay() + 6) % 7] }));
        b.firstChild.style.height = x ? Math.max(6, x / mayor * 100) + "%" : "";
        return b;
      }));
    v.replaceChildren(v.firstChild,
      rueda.caja,
      dias,
      el("div", { className: "pie-kcal" }, !s.base ? el("span", {}, "Gastaste ", el("b", { textContent: plata(s.gastado) }))
        : s.quedan < 0 ? el("span", { className: "pasada" }, s.tope ? "Te pasaste " : "Más de lo que entró ", el("b", { textContent: plata(-s.quedan) }))
        : el("span", {}, "Te quedan ", el("b", { textContent: plata(s.quedan) }), s.dias ? ` · ${plata(s.quedan / s.dias)}${s.dias === 1 ? " hoy" : " al día"}` : ""),
        el("button", { className: "enlace", textContent: "+ Anotar", ariaHasPopup: "dialog", onclick: () => anotar("gasto") })));
  };
}

export function proximoCobro(v) {
  conColor(v, BLOQUE_SUSCRIPCIONES);
  return () => {
    const prox = activas().map((s) => [cobroSiguiente(s), s]).filter(([d]) => d).sort()[0];
    if (!prox) return v.replaceChildren(v.firstChild, el("p", { className: "vacio", textContent: activas().length ? "Aún no sé qué día cobran tus suscripciones." : "Sin suscripciones activas." }));
    const [d, s] = prox, n = diasEntre(hoyTexto(), d);
    v.replaceChildren(v.firstChild,
      el("div", { className: "dato-grande" }, el("b", { textContent: s.titulo }), el("small", { textContent: `${diaCorto(d)} · ${n === 0 ? "hoy" : n === 1 ? "mañana" : `en ${n} días`}` })),
      el("div", { className: "pie-kcal" }, el("b", { className: "monto-color", textContent: plata(Number(s.props?.precio) || 0) }), el("span", { textContent: plata(totalAlMes()) + " al mes" })));
  };
}

export function metaAhorro(v) {
  conColor(v, BLOQUE_AHORRO);
  return () => {
    const o = objetivoDeAhorro();
    if (!o) return v.replaceChildren(v.firstChild, el("p", { className: "vacio" }, "Sin objetivo de ahorro. ", nuevoObjetivo("Crear uno")));
    const { meta, va, falta, tope, semanas } = paraLlegar(o);
    v.firstChild.firstChild.textContent = o.titulo;
    v.replaceChildren(v.firstChild,
      el("div", { className: "pie-kcal" }, el("b", { className: "monto-grande-chico", textContent: plata(va) }), el("span", { textContent: `de ${plata(meta)}` + (tope ? " · " + new Date(tope + "T12:00").toLocaleDateString("es-CL", { day: "numeric", month: "short" }) : "") })),
      barra(va / (meta || 1)),
      el("p", { className: "vacio" }, falta <= 0 ? "¡Lo lograste!" : semanas > 0 ? `Aparta ${plata(falta / Math.max(1, semanas))} por semana para llegar` : `Te faltan ${plata(falta)}`));
  };
}

// ---------- las tarjetas de los bloques ----------
// Lo que dice cada tarjeta del selector (bloques.js): un dato, un detalle y el avance para su anillo.
export function resumenGastos() {
  const s = semana(lunes(hoyTexto()));
  if (!s.base) return { dato: "Gastaste " + plata(s.gastado), detalle: "esta semana", avance: 0 };
  return { dato: s.quedan >= 0 ? "Te quedan " + plata(s.quedan) : (s.tope ? "Te pasaste " : "Más de lo que entró: ") + plata(-s.quedan),
    detalle: s.tope ? `de ${plata(s.tope)} esta semana` : `de ${plata(s.entro)} que entraron esta semana`, avance: s.gastado / s.base };
}
// El objetivo de ahorro: un objetivo en pesos (unidad CLP o $) que no esté hecho.
export const objetivoDeAhorro = () => datos.nodos.find((n) => enPesos(n) && n.estado !== "Hecho" && Number(n.props?.meta) > 0);
export function resumenAhorro() {
  const o = objetivoDeAhorro();
  if (!o) {
    const ahorro = deTipo("cuenta").filter((c) => /ahorro/i.test(c.titulo));
    return { dato: plata(ahorro.reduce((t, c) => t + saldo(c), 0)), detalle: "en ahorro" };
  }
  const va = Number(o.props.actual ?? o.props.inicio) || 0, fecha = o.fecha && new Date(dia(o.fecha) + "T12:00").toLocaleDateString("es-CL", { day: "numeric", month: "short" });
  return { dato: `${plata(va)} de ${plata(o.props.meta)}`, detalle: [o.titulo, fecha].filter(Boolean).join(" · "), avance: va / o.props.meta };
}
export function resumenSuscripciones() {
  const n = activas().length, prox = activas().map((s) => [cobroSiguiente(s), s]).filter(([d]) => d).sort()[0];
  return { dato: plata(totalAlMes()) + " al mes", detalle: prox ? `Próximo: ${prox[1].titulo} · ${diaCorto(prox[0])}` : n === 1 ? "1 activa" : `${n} activas` };
}

export const BLOQUES = {
  gastos: { bloque: "Gastos", icono: "billetera", color: BLOQUE_GASTOS, resumen: resumenGastos },
  ahorro: { bloque: "Ahorro", icono: "monedas", color: BLOQUE_AHORRO, resumen: resumenAhorro },
  suscripciones: { bloque: "Suscripciones", icono: "repetir", color: BLOQUE_SUSCRIPCIONES, resumen: resumenSuscripciones },
};
