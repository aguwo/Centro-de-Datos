// El apartado Finanzas (paso 83): tu plata, en la barra lateral, con el mismo orden que Salud (apartados.js):
// tres bloques, Gastos, Ahorro y Suscripciones, cada uno con lo de ahora a la izquierda y cómo vas a la derecha.
// Paso 165: sirve igual para cualquiera, le entre la plata por semana, por mes o por año (ver «el período» y
// «el presupuesto» abajo), y nada depende de cómo se llamen tus cuentas.
// Sus widgets (widgets.js):
//   semana-gasto   «Semana | Mes | Año» y ‹ › para elegir el período; la plata que tienes (paso 166), lo que entró y salió
//                  en el período y, si hay presupuesto, cuánto queda de él, cuánto por día y si vas bien
//   movimientos    lo que gastaste y te entró en ese período; a los gastos sin categoría se la eliges con un toque
//   por-categoria  cada categoría contra su presupuesto del período
//   semanas-gasto  las últimas 8 semanas u 8 meses (o los 12 meses del año) contra el presupuesto; tocar una barra la elige
//   entra-sale     lo que entró, lo que salió y lo que apartaste en el período, y qué parte de lo que entró te quedó
//   cuentas        cuánto tienes en cada cuenta; «Ajustar» corrige el saldo con lo que dice el banco (paso 84)
//   apartar        mover plata de una cuenta a la de ahorro (y sumarla a tu objetivo); montos a la medida de lo que te entra
//   objetivo-ahorro cómo va tu objetivo en pesos: cuánto falta y cuánto apartar por semana y por mes; al cumplirlo, usar la plata
//   historial-ahorro lo que entró y salió de la cuenta de ahorro
//   este-mes       lo que se va al mes en suscripciones, el calendario con los días de cobro y cuál viene (paso 85)
//   suscripciones  las activas: precio, cuándo cobra y último cobro; «Pausar» la desactiva
//   detectadas     cobros de tus gastos que parecen suscripción y no están en tu lista: «Agregar» o «No es»
//   en-un-ano      lo que se va en un año y qué parte es de cada una
//   pausadas       las que no cobran ahora; «Activar» la vuelve a sumar
//
// De dónde sale cada cosa:
//   gastos e ingresos   registros "gasto" e "ingreso": nodo_id = la cuenta, otro_id = la categoría (si la tiene)
//   el período          ctx.periodo ("semana", "mes" o "ano"; se recuerda en este navegador) y ctx.desde (su primer
//                       día; null = el de hoy). Lo comparten todas las ventanas de Gastos; el escritorio usa el recordado.
//   el presupuesto      cada categoría: «Presupuesto» y su «Período» (Semanal, Mensual o Anual; sin período, Mensual).
//                       Se lleva al período que miras: uno mensual en un año es × 12; en una semana, 7 días de 30,4.
//                       (Las de antes del paso 165 traen «Presupuesto semanal»: se leen igual.)
//   lo que tienes       el saldo de tus cuentas que no son de ahorro (ver disponible): no se reinicia con el período.
//   clic derecho        todo lo de aquí se edita con clic derecho (paso 166): las cosas con conNodo (clic-derecho.js)
//                       y los gastos, ingresos y movimientos con conRegistro (editar-registro.js).
//   saldo de una cuenta su "Saldo inicial" + lo que entró − lo que salió, con las transferencias entre cuentas
//                       (registros "transferencia": de nodo_id hacia otro_id)
//   cobros              cada suscripción cobra cada semana, mes o año desde su «Fecha de cobro» o, si no la tiene,
//                       desde su último cobro en tus gastos (un gasto cuyo título la nombra)
import { faltaEnRegistro } from "./revisar.js";
import { ultimosUsados } from "./revisar-web.js";
import { el, db, datos, dia, escribir, areaDe, flotante, sinTildes, conNodo, conRegistro, ocupado, avisar } from "./base.js";
import { hoyTexto, sumarDias, diasEntre, lunes, conHoraISO } from "./fechas.js";
import { icono, elegir } from "./dibujos.js";
import { cambiar, cambiarProps, crear } from "./acciones.js";
import { formulario } from "./panel.js";
import { dona } from "./dona.js";

const BLOQUE_GASTOS = "#0d9488", BLOQUE_AHORRO = "#d97706", BLOQUE_SUSCRIPCIONES = "#7c3aed";
const BARRAS = 8; // cuántas semanas o meses muestra «Últimas 8 semanas»
const MAX_MOVIMIENTOS = 40; // en un mes o un año la lista se corta aquí
export const plata = (x) => (x < 0 ? "−$" : "$") + Math.round(Math.abs(x)).toLocaleString("es-CL");
// Un monto corto, para que quepa en una barra o un segmento: $800, $2,7k, $13k, $1,2M.
const corto = (x) => "$" + (x < 1000 ? Math.round(x) : x < 1e6 ? (x / 1000).toLocaleString("es-CL", { maximumFractionDigits: x < 10000 ? 1 : 0 }) + "k"
  : (x / 1e6).toLocaleString("es-CL", { maximumFractionDigits: x < 1e7 ? 1 : 0 }) + "M");
const deTipo = (clave) => datos.nodos.filter((n) => n.tipos.clave === clave);
const valor = (r) => Number(r.valor) || 0;
const sumar = (lista) => lista.reduce((s, r) => s + valor(r), 0);
const entre = (clase, desde, hasta) => datos.registros.filter((r) => r.clase === clase && dia(r.fecha) >= desde && dia(r.fecha) <= hasta);
const barra = (frac, pasada) => { const b = el("span", { className: "barra-dieta" + (pasada ? " pasada" : "") }, el("i")); b.firstChild.style.width = Math.min(100, frac * 100) + "%"; return b; };
const diaCorto = (d) => new Date(d + "T12:00").toLocaleDateString("es-CL", { weekday: "short", day: "numeric" });
const nombreMes = (d) => { const m = new Date(d + "T12:00").toLocaleDateString("es-CL", { month: "long" }); return m[0].toUpperCase() + m.slice(1); };
const mesCorto = (d) => new Date(d + "T12:00").toLocaleDateString("es-CL", { month: "short" }).replace(".", "");

// ---------- el período: una semana (lunes a domingo), un mes o un año ----------
const TIPOS = [["semana", "Semana"], ["mes", "Mes"], ["ano", "Año"]];
const DIAS = { semana: 7, mes: 365.25 / 12, ano: 365.25 }; // cuánto dura cada uno, en promedio
const GUARDADO = "finanzas:periodo";
const tipoGuardado = () => { try { const t = localStorage.getItem(GUARDADO); return t in DIAS ? t : "semana"; } catch { return "semana"; } };
const inicioDe = (tipo, d) => (tipo === "ano" ? d.slice(0, 4) + "-01-01" : tipo === "mes" ? d.slice(0, 8) + "01" : lunes(d));
const finDe = (tipo, desde) => (tipo === "ano" ? desde.slice(0, 4) + "-12-31"
  : tipo === "mes" ? sumarDias(sumarDias(desde, 32).slice(0, 8) + "01", -1) : sumarDias(desde, 6));
// El período n lugares antes (n < 0) o después del que empieza en desde.
const moverPeriodo = (tipo, desde, n) => {
  if (tipo === "semana") return sumarDias(desde, 7 * n);
  const d = new Date(desde + "T12:00:00");
  if (tipo === "ano") d.setFullYear(d.getFullYear() + n); else d.setMonth(d.getMonth() + n);
  return d.toLocaleDateString("sv-SE");
};
// Cómo va el período: lo gastado, lo que entró, el presupuesto, lo que queda de él y para cuántos días alcanza.
// (La plata que tienes no es del período: ver disponible.)
function periodo(tipo, desde = inicioDe(tipo, hoyTexto())) {
  const hasta = finDe(tipo, desde), hoy = hoyTexto(), largo = diasEntre(desde, hasta) + 1;
  const gastos = entre("gasto", desde, hasta), ingresos = entre("ingreso", desde, hasta), gastado = sumar(gastos), entro = sumar(ingresos);
  const p = { tipo, desde, hasta, largo, gastos, ingresos, gastado, entro, actual: desde === inicioDe(tipo, hoy),
    dias: hoy > hasta ? 0 : hoy < desde ? largo : diasEntre(hoy, hasta) + 1, // los que quedan contando hoy
    pasado: hoy < desde ? 0 : Math.min(largo, diasEntre(desde, hoy) + 1) / largo };
  p.tope = presupuesto(p);
  p.quedan = p.tope - gastado; // del presupuesto (si hay)
  return p;
}
const semana = (l) => periodo("semana", l);
// El del apartado (lo que elegiste con «Semana | Mes | Año» y ‹ ›) y el de hoy, del tipo que dejaste (escritorio, Anotar).
const elegido = (ctx) => { const tipo = ctx.periodo ?? tipoGuardado(); return periodo(tipo, ctx.desde ?? inicioDe(tipo, hoyTexto())); };
const deHoy = () => periodo(tipoGuardado());
/** Lo que le toca saber a un bloque: cuál se mira (el del apartado; en una página, el de hoy del tipo que dejaste). */
export const periodoElegido = (ctx = mirado) => { const { tipo, desde, hasta, actual } = elegido(ctx); return { tipo, desde, hasta, actual }; };
let mirado = {}; // lo último elegido con «Semana | Mes | Año» y ‹ ›: lo siguen también los bloques puestos en una página
const ir = (ctx, tipo, desde) => { mirado = { periodo: tipo, desde: desde === inicioDe(tipo, hoyTexto()) ? null : desde }; ctx.cambiar(mirado); };
/** Elegir el período. Sin desde, cambia entre semana, mes y año (y se recuerda en este navegador). Sin ctx, desde una página. */
export function elegirPeriodo(tipo, desde, ctx) {
  const hoy = hoyTexto();
  if (!desde) {
    const s = elegido(ctx ?? mirado);
    try { localStorage.setItem(GUARDADO, tipo); } catch {}
    desde = s.actual || s.hasta >= hoy ? hoy : s.hasta;
  }
  if (ctx) return ir(ctx, tipo, inicioDe(tipo, desde));
  ir({ cambiar: (cual) => document.dispatchEvent(new CustomEvent("periodo", { detail: cual })) }, tipo, inicioDe(tipo, desde)); // lo sigue también Finanzas (widgets.js)
  redibujar();
}
const redibujar = () => document.dispatchEvent(new CustomEvent("bloques")); // los bloques vuelven a mirar qué cambió
const nombrePeriodo = (p) => {
  if (p.tipo === "ano") return p.actual ? "Este año" : p.desde.slice(0, 4);
  if (p.tipo === "mes") return p.actual ? "Este mes" : nombreMes(p.desde) + (p.desde.slice(0, 4) !== hoyTexto().slice(0, 4) ? " " + p.desde.slice(0, 4) : "");
  const l = p.desde, h = p.hasta, mes = (d) => new Date(d + "T12:00").toLocaleDateString("es-CL", { month: "long" });
  return p.actual ? "Esta semana" : `${Number(l.slice(8))}${mes(l) === mes(h) ? "" : " de " + mes(l)} al ${Number(h.slice(8))} de ${mes(h)}`;
};
// «esta semana», «ese mes», «este año»...
const enEl = (p) => ({ semana: (p.actual ? "esta" : "esa") + " semana", mes: (p.actual ? "este" : "ese") + " mes", ano: (p.actual ? "este" : "ese") + " año" })[p.tipo];
const delPeriodo = (p) => ({ semana: "de la semana", mes: "del mes", ano: "del año" })[p.tipo];

// ---------- las categorías y su presupuesto ----------
const PERIODOS = { Semanal: "semana", Mensual: "mes", Anual: "ano" };
// El presupuesto de una categoría: cuánto y cada cuánto ({ monto, cada }), o null si no tiene.
function presupuestoDe(c) {
  const p = c.props ?? {};
  if (Number(p.presupuesto) > 0) return { monto: Number(p.presupuesto), cada: PERIODOS[p.periodo] ?? "mes" };
  if (Number(p.presupuesto_semanal) > 0) return { monto: Number(p.presupuesto_semanal), cada: "semana" };
  return null;
}
// Un monto que vale «cada» período, llevado al período p.
function llevar(monto, cada, p) {
  if (cada === p.tipo) return monto;
  if (cada === "mes" && p.tipo === "ano") return monto * 12;
  if (cada === "ano" && p.tipo === "mes") return monto / 12;
  return monto * p.largo / DIAS[cada];
}
const topeDe = (c, p) => { const x = presupuestoDe(c); return x ? llevar(x.monto, x.cada, p) : 0; };
const alAno = (c) => { const x = presupuestoDe(c); return x ? x.monto * DIAS.ano / DIAS[x.cada] : 0; };
const categorias = () => deTipo("categoria").sort((a, b) => alAno(b) - alAno(a));
const presupuesto = (p) => categorias().reduce((s, c) => s + topeDe(c, p), 0);
const categoriaDe = (r) => { const c = datos.nodo.get(r.otro_id); return c?.tipos.clave === "categoria" ? c : null; };
// Un ícono por categoría, adivinado por su nombre (como los temas de los ramos).
const ICONOS = [[/comida|almuerzo|super|mercado|aliment/i, "plato"], [/transporte|micro|bus|uber|bencina|auto/i, "bus"], [/entreten|juego|cine|salida|ocio/i, "control"],
  [/suscrip/i, "repetir"], [/vicio|caf[eé]|copete/i, "taza"], [/salud|farmacia|m[eé]dico/i, "corazon"], [/ropa/i, "estrella"], [/u\b|universidad|estudio|educa/i, "libro"]];
const iconoDe = (c) => (c ? elegir(c.titulo, ICONOS, "caja") : "puntos");

// ---------- Gastos ----------
export function semanaGasto(v, ctx) {
  v.classList.add("w-finanzas");
  return () => {
    const s = elegido(ctx), esta = s.actual;
    const tipos = el("div", { className: "segmento periodo-finanzas", role: "group", ariaLabel: "Ver por" },
      ...TIPOS.map(([k, nombre]) => el("button", { type: "button", textContent: nombre, ariaPressed: String(s.tipo === k), onclick: () => elegirPeriodo(k, null, ctx) })));
    const nombre = TIPOS.find(([k]) => k === s.tipo)[1];
    const mover = (n) => el("button", { className: "mover-dia", textContent: n < 0 ? "‹" : "›", ariaLabel: nombre + (n < 0 ? " anterior" : " siguiente"),
      disabled: n > 0 && esta, onclick: () => ir(ctx, s.tipo, moverPeriodo(s.tipo, s.desde, n)) });
    // Tres preguntas (paso 166): ¿cuánta plata tengo?, ¿cómo me fue en el período? y ¿voy bien con el presupuesto?
    // 1. Lo que tienes: no se reinicia con el período (lo que sobró antes sigue aquí). De uno pasado, con cuánto lo cerraste.
    const tienes = disponible(esta ? hoyTexto() : s.hasta < hoyTexto() ? s.hasta : hoyTexto());
    const grande = el("div", { className: "kcal-grande" }, el("b", { className: tienes < 0 ? "pasada" : "", textContent: plata(tienes) }),
      el("span", { textContent: esta ? "tienes disponible" : `tenías al terminar ${enEl(s)}` }));
    // 2. El período: lo que entró, lo que salió y si sobró o faltó.
    const resultado = s.entro - s.gastado;
    const flujo = el("div", { className: "pie-kcal flujo-periodo" },
      el("span", {}, "Entró ", el("b", { textContent: plata(s.entro) })), el("span", {}, "Salió ", el("b", { textContent: plata(s.gastado) })),
      el("span", {}, resultado >= 0 ? "Sobró " : "Faltó ", el("b", { className: resultado < 0 ? "pasada" : "", textContent: plata(Math.abs(resultado)) })));
    // 3. El presupuesto (si tus categorías tienen): gastado contra el tope, con la marca de hoy.
    const frac = s.tope ? s.gastado / s.tope : 0;
    let presupuesto = "";
    if (s.tope) {
      const linea = barra(frac, s.quedan < 0);
      if (esta) linea.append(el("b", { className: "marca-hoy", title: "hoy" }));
      linea.style.setProperty("--hoy", s.pasado * 100 + "%");
      presupuesto = el("div", { className: "presupuesto-periodo" },
        el("div", { className: "pie-kcal" }, el("span", {}, "Presupuesto: ", el("b", { textContent: plata(s.gastado) }), ` de ${plata(s.tope)}`),
          // Para cada día que queda: lo que queda del presupuesto, sin pasar de la plata que tienes.
          esta && Math.min(s.quedan, tienes) > 0 && s.dias ? el("span", {}, s.dias === 1 ? "para hoy " : `${s.dias} días: `, el("b", { textContent: plata(Math.min(s.quedan, tienes) / s.dias) + (s.dias === 1 ? "" : " al día") })) : ""),
        linea);
    }
    // Una semana sin ingresos de alguien a quien le pagan por mes: es normal, lo que tiene es lo que le queda.
    const mesDeLaSemana = inicioDe("mes", s.desde);
    const entraPorMes = s.tipo === "semana" && !s.entro && entre("ingreso", mesDeLaSemana, finDe("mes", mesDeLaSemana)).length > 0;
    const En = enEl(s)[0].toUpperCase() + enEl(s).slice(1);
    // Vas bien si llevas gastada una parte del presupuesto igual o menor que la parte del período que ya pasó.
    const frase = s.tope ? (s.quedan < 0 ? `Te pasaste del presupuesto por ${plata(-s.quedan)}.`
        : !esta ? `Sobraron ${plata(s.quedan)} del presupuesto.`
        : frac <= s.pasado ? `Vas bien: llevas el ${Math.round(frac * 100)}% del presupuesto y ya pasó el ${Math.round(s.pasado * 100)}% ${delPeriodo(s)}.`
        : `Vas rápido: llevas el ${Math.round(frac * 100)}% del presupuesto y solo ha pasado el ${Math.round(s.pasado * 100)}% ${delPeriodo(s)}.`)
      : !s.entro && !s.gastado ? `Nada anotado ${enEl(s)}.`
      : entraPorMes ? `${En} no te entró plata (te entra por mes): lo que tienes es lo que te queda.`
      : resultado >= 0 ? `${En} te sobraron ${plata(resultado)}. Ponle «Presupuesto» a tus categorías para saber si vas bien.`
      : `${En} gastaste ${plata(-resultado)} más de lo que entró.`;
    const malo = s.tope ? s.quedan < 0 || (esta && frac > s.pasado) : resultado < 0 && !entraPorMes;
    v.replaceChildren(
      tipos,
      el("div", { className: "cambiar-dia" }, mover(-1), el("b", { textContent: nombrePeriodo(s) }), mover(1)),
      grande,
      flujo,
      presupuesto,
      el("p", { className: "frase-finanzas" + (malo ? " mal" : "") }, frase),
      avisoDeSaldo(ctx),
      esta ? el("button", { className: "principal", textContent: "Anotar gasto", ariaHasPopup: "dialog", onclick: () => anotar("gasto") }) : "");
  };
}

// Paso 166/167: por qué lo que tienes puede no cuadrar con el banco: no ajustaste el saldo, o hay movimientos sin cuenta
// (esos no se cuentan; «Ver» lleva al mes del más viejo, donde se le pone cuenta con clic derecho → Editar).
function avisoDeSaldo(ctx) {
  const avisos = [];
  if (!cuentasDelDia().length) avisos.push("Lo que tienes sale de lo que anotaste. Crea tus cuentas (en Ahorro) para que cuadre con tu banco.");
  else {
    if (!saldoAjustado()) avisos.push("Lo que tienes sale de lo que anotaste. Para que cuadre con tu banco, usa «Ajustar» en Cuentas (abajo, en Ahorro).");
    const sueltos = sinCuenta();
    if (sueltos.length) {
      const primero = inicioDe("mes", dia(sueltos[0].fecha));
      avisos.push(el("span", {}, `${sueltos.length === 1 ? "1 movimiento no tiene" : sueltos.length + " movimientos no tienen"} cuenta (${plata(sumar(sueltos.filter((r) => r.clase === "gasto")) - sumar(sueltos.filter((r) => r.clase === "ingreso")))}) y no se cuentan en lo que tienes. Ponles una con clic derecho → Editar. `,
        el("button", { className: "enlace", textContent: "Ver", onclick: () => ir(ctx, "mes", primero) })));
    }
  }
  return avisos.length ? el("p", { className: "vacio aviso-saldo" }, ...avisos.flatMap((a, i) => (i ? [el("br"), a] : [a]))) : "";
}

// Lo que gastaste y te entró en el período, del más nuevo al más viejo. Un gasto sin categoría muestra las categorías
// para elegir la suya con un toque (así se ordenan los que llegan solos del banco).
export function movimientos(v, ctx) {
  v.classList.add("w-finanzas");
  return () => {
    const s = elegido(ctx), lista = [...s.gastos, ...s.ingresos].sort((a, b) => b.fecha.localeCompare(a.fecha));
    const sinCategoria = s.gastos.filter((r) => !categoriaDe(r));
    v.sub.replaceChildren(sinCategoria.length ? `${sinCategoria.length} por revisar · ` : "", botonAnotar());
    if (!lista.length) return v.replaceChildren(v.firstChild, el("p", { className: "vacio entero", textContent: `Nada anotado ${enEl(s)}.` }));
    // Los por revisar van siempre (aunque la lista se corte), para poder ordenarlos.
    const mostrar = lista.filter((r, i) => i < MAX_MOVIMIENTOS || (r.clase === "gasto" && !categoriaDe(r)));
    v.replaceChildren(v.firstChild, el("ul", { className: "movimientos" }, ...mostrar.map((r) => {
      const entra = r.clase === "ingreso", c = categoriaDe(r), cuenta = datos.nodo.get(r.nodo_id);
      const revisar = !entra && !c;
      return conRegistro(el("li", { className: "movimiento" + (revisar ? " por-revisar" : "") + (entra ? " entra" : "") },
        el("span", { className: "insignia" }, icono(entra ? "flecha" : revisar ? "alerta" : iconoDe(c))),
        el("span", {}, el("b", { textContent: r.titulo || (entra ? "Ingreso" : "Gasto") }),
          el("small", { textContent: [diaCorto(dia(r.fecha)) + (s.tipo === "semana" ? "" : " " + mesCorto(dia(r.fecha))), entra ? "entró" : c?.titulo ?? "sin categoría", cuenta?.tipos.clave === "cuenta" ? cuenta.titulo : "sin cuenta"].filter(Boolean).join(" · ") })),
        el("b", { className: "monto", textContent: (entra ? "+" : "−") + plata(valor(r)) }),
        revisar && categorias().length ? el("div", { className: "elegir-categoria", role: "group", ariaLabel: "Elegir categoría" }, ...categorias().map((cat) =>
          el("button", { textContent: cat.titulo, onclick: () => escribir(db.from("registros").update({ otro_id: cat.id }).eq("id", r.id)) }))) : ""), r);
    })), lista.length > mostrar.length ? el("p", { className: "vacio", textContent: `Y ${lista.length - mostrar.length} más, más antiguos.` }) : "");
  };
}

// Cada categoría contra su presupuesto del período. Las que no tienen presupuesto salen solo si gastaste en ellas.
export function porCategoria(v, ctx) {
  v.classList.add("w-finanzas");
  return () => {
    const s = elegido(ctx), suma = new Map();
    for (const r of s.gastos) suma.set(categoriaDe(r)?.id ?? null, (suma.get(categoriaDe(r)?.id ?? null) ?? 0) + valor(r));
    const filas = categorias().map((c) => ({ c, gastado: suma.get(c.id) ?? 0, tope: topeDe(c, s) })).filter((f) => f.tope || f.gastado);
    if (suma.get(null)) filas.push({ c: null, gastado: suma.get(null), tope: 0 });
    const pasadas = filas.filter((f) => f.tope && f.gastado > f.tope);
    v.sub.replaceChildren(pasadas.length ? el("span", { className: "etiqueta-dieta", textContent: pasadas.length === 1 ? pasadas[0].c.titulo + " se pasó" : `${pasadas.length} se pasaron` }) : "");
    if (!filas.length) return v.replaceChildren(v.firstChild, el("p", { className: "vacio", textContent: "Crea categorías (con «+ Nuevo») y ponles un «Presupuesto» para verlas aquí." }));
    v.replaceChildren(v.firstChild, el("div", { className: "categorias" }, ...filas.map(({ c, gastado, tope }) => {
      const pasada = tope && gastado > tope;
      const fila = el("div", { className: "categoria" + (c ? "" : " sin") },
        el("div", {}, el("span", { className: "insignia" }, icono(iconoDe(c))), el("span", { textContent: c?.titulo ?? "Sin categoría" }),
          el("b", { className: pasada ? "pasada" : "", textContent: plata(gastado) }), tope ? el("small", { textContent: " / " + plata(tope) }) : ""),
        tope ? barra(gastado / tope, pasada) : el("span", { className: "barra-dieta vacia" }),
        el("small", { className: pasada ? "pasada" : "", textContent: !tope ? (c ? "sin presupuesto" : "por revisar") : pasada ? `te pasaste ${plata(gastado - tope)}` : `quedan ${plata(tope - gastado)}` }));
      return c ? conNodo(fila, c) : fila;
    })));
  };
}

// Las últimas 8 semanas u 8 meses contra el presupuesto; en un año, sus 12 meses. La elegida va marcada; tocar otra la elige.
export function semanasGasto(v, ctx) {
  v.classList.add("w-finanzas");
  return () => {
    const p = elegido(ctx), actual = inicioDe(p.tipo, hoyTexto());
    let lista, titulo;
    if (p.tipo === "ano") {
      lista = Array.from({ length: 12 }, (_, i) => periodo("mes", moverPeriodo("mes", p.desde, i)));
      titulo = "Meses de " + p.desde.slice(0, 4);
    } else {
      // Terminan en el de hoy; si elegiste uno más viejo, en el que haga falta para que se vea.
      const fin = p.desde < moverPeriodo(p.tipo, actual, 1 - BARRAS) ? moverPeriodo(p.tipo, p.desde, BARRAS - 1) : actual;
      lista = Array.from({ length: BARRAS }, (_, i) => periodo(p.tipo, moverPeriodo(p.tipo, fin, i - BARRAS + 1)));
      titulo = `Últim${p.tipo === "mes" ? "os" : "as"} ${BARRAS} ${p.tipo === "mes" ? "meses" : "semanas"}`;
    }
    if (v.firstChild?.firstChild?.nodeType === 3) v.firstChild.firstChild.textContent = titulo;
    const tope = lista.reduce((t, x) => t + x.tope, 0) / lista.length, alto = Math.max(tope * 1.3, ...lista.map((x) => x.gastado), 1);
    const primero = primerGasto(), enteras = lista.filter((x) => x.dias === 0 && primero && x.hasta >= primero);
    v.sub.textContent = enteras.length ? `promedio ${plata(sumar(enteras.flatMap((x) => x.gastos)) / enteras.length)}` : "";
    const meta = el("i", { className: "linea-meta", title: "presupuesto " + plata(tope) });
    meta.style.bottom = tope / alto * 100 + "%";
    v.replaceChildren(v.firstChild, el("div", { className: "barras-semana" }, tope ? meta : "", ...lista.map((x) => {
      const b = el("button", { className: "dia-barra" + (x.tipo === p.tipo && x.desde === p.desde ? " elegido" : "") + (x.tope && x.gastado > x.tope ? " pasada" : "") + (x.desde > hoyTexto() ? " futuro" : ""),
        title: `${nombrePeriodo(x)}: ${plata(x.gastado)}`, onclick: () => ir(ctx, x.tipo, x.desde) },
        el("small", { textContent: x.gastado ? corto(x.gastado).slice(1) : "—" }), el("i"),
        el("span", { textContent: (x.tipo === "semana" ? Number(x.desde.slice(8)) + " " : "") + mesCorto(x.desde) }));
      b.querySelector("i").style.height = Math.max(2, x.gastado / alto * 100) + "%";
      return b;
    })));
  };
}
// El día del primer gasto anotado: el promedio no cuenta los períodos de antes (cuando aún no anotabas).
const primerGasto = () => datos.registros.reduce((m, r) => (r.clase === "gasto" && (!m || dia(r.fecha) < m) ? dia(r.fecha) : m), null);

// Lo que entró, lo que salió y lo que apartaste en el período elegido (hasta hoy, si es el de hoy).
const apartadoEn = (desde, hasta) => sumar(entre("transferencia", desde, hasta).filter((r) => { const a = datos.nodo.get(r.otro_id); return a && esAhorro(a); }));
export function entraSale(v, ctx) {
  v.classList.add("w-finanzas");
  return () => {
    const p = elegido(ctx), entro = p.entro, salio = p.gastado, aparte = apartadoEn(p.desde, p.hasta), mayor = Math.max(entro, salio, aparte, 1);
    v.sub.textContent = nombrePeriodo(p) + (p.actual ? " hasta hoy" : "");
    const fila = (nombre, x, clase) => el("div", { className: "entra-sale " + clase }, el("span", { textContent: nombre }), barra(x / mayor), el("b", { textContent: plata(x) }));
    const queda = entro - salio;
    v.replaceChildren(v.firstChild, fila("Entró", entro, "entra"), fila("Salió", salio, "sale"), aparte ? fila("Apartaste", aparte, "aparte") : "",
      el("p", { className: "frase-finanzas" + (queda < 0 ? " mal" : "") },
        !entro && !salio ? `Nada anotado ${enEl(p)}.`
          : queda >= 0 ? `Te quedaron ${plata(queda)}` + (entro ? ` (el ${Math.round(queda / entro * 100)}% de lo que entró)` : "") + "."
          : `Salió ${plata(-queda)} más de lo que entró.`));
  };
}

// ---------- las cuentas ----------
// El saldo de una cuenta (al final del día «hasta», si se da).
export function saldo(c, hasta) {
  const de = (clase, campo) => sumar(datos.registros.filter((r) => r.clase === clase && r[campo] === c.id && (!hasta || dia(r.fecha) <= hasta)));
  return (Number(c.props?.saldo_inicial) || 0) + de("ingreso", "nodo_id") - de("gasto", "nodo_id") - de("transferencia", "nodo_id") + de("transferencia", "otro_id");
}
// Paso 166: la plata que tienes al final del día «hasta». No se reinicia con el período: lo que te sobró un mes sigue
// aquí el siguiente. Paso 167: es la suma de los saldos de tus cuentas que no son de ahorro (lo mismo que dice Cuentas).
// Un gasto o ingreso sin cuenta NO entra: el saldo que ajustaste con el banco ya lo incluye, y contarlo de nuevo lo
// restaba dos veces. Esos quedan avisados para que les pongas cuenta (sinCuenta). Sin ninguna cuenta, todo lo anotado.
const cuentasDelDia = () => deTipo("cuenta").filter((c) => !esAhorro(c));
function disponible(hasta = hoyTexto()) {
  const cuentas = cuentasDelDia();
  if (cuentas.length) return cuentas.reduce((t, c) => t + saldo(c, hasta), 0);
  return datos.registros.reduce((t, r) => t + (dia(r.fecha) > hasta ? 0 : r.clase === "ingreso" ? valor(r) : r.clase === "gasto" ? -valor(r) : 0), 0);
}
// Los gastos e ingresos sin cuenta (nunca la tuvieron, o se borró), del más viejo al más nuevo.
const tieneCuenta = (r) => datos.nodo.get(r.nodo_id)?.tipos.clave === "cuenta";
const sinCuenta = () => datos.registros.filter((r) => (r.clase === "gasto" || r.clase === "ingreso") && !tieneCuenta(r)).sort((a, b) => a.fecha.localeCompare(b.fecha));
// ¿Alguna cuenta del día a día tiene su saldo puesto («Ajustar»)? Si no, lo que tienes es solo lo anotado.
const saldoAjustado = () => deTipo("cuenta").some((c) => !esAhorro(c) && c.props?.saldo_inicial != null);
const ICONOS_CUENTA = [[/ahorro|inversi/i, "monedas"], [/junaeb|beca|alimenta/i, "plato"]];
const esAhorro = (c) => /ahorro|inversi/i.test(c.titulo);
const cuentaDeAhorro = () => deTipo("cuenta").find(esAhorro);
// La cuenta del día a día: la que no es de ahorro con más gastos en los últimos 60 días (empate: la primera).
const usoDe = (c) => datos.registros.filter((r) => r.clase === "gasto" && r.nodo_id === c.id && dia(r.fecha) >= sumarDias(hoyTexto(), -60)).length;
const cuentaDiaria = () => deTipo("cuenta").filter((c) => !esAhorro(c)).reduce((m, c) => (!m || usoDe(c) > usoDe(m) ? c : m), null);
const areaDeFinanzas = () => areaDe(deTipo("cuenta")[0]?.id ?? deTipo("categoria")[0]?.id ?? "");
// Crear una cuenta en un toque (para quien empieza sin ninguna). Devuelve su id.
const crearCuenta = (titulo) => crear("cuenta", { titulo }, { dentro: areaDeFinanzas(), enfocar: false });
const botonCrearCategoria = (alCrear) => el("button", { className: "principal", textContent: "Crear la categoría «Otros»", onclick: async (e) => {
  const id = await ocupado(e.currentTarget, () => crear("categoria", { titulo: "Otros" }, { dentro: areaDeFinanzas(), enfocar: false }));
  if (id) alCrear(id);
} });
const botonCrearCuenta = (titulo, alCrear) => el("button", { className: "principal", textContent: `Crear la cuenta «${titulo}»`, onclick: async (e) => {
  const boton = e.currentTarget, id = await ocupado(boton, () => crearCuenta(titulo));
  if (id) { boton.disabled = true; alCrear?.(id); } // creada: no se crea dos veces mientras se redibuja
} });

// Cada cuenta con su saldo. «Ajustar» deja escribir lo que dice el banco: se corrige el saldo inicial para que cuadre
// (así no se inventa ningún movimiento).
export function cuentas(v, ctx) {
  v.classList.add("w-finanzas");
  return () => {
    const lista = deTipo("cuenta");
    v.sub.textContent = lista.length ? "en total " + plata(lista.reduce((s, c) => s + saldo(c), 0)) : "";
    if (!lista.length) return v.replaceChildren(v.firstChild, el("p", { className: "vacio", textContent: "Todavía no tienes cuentas. Crea la tuya (débito, efectivo, ahorro...) con «+ Nuevo» o aquí:" }),
      botonCrearCuenta("Cuenta principal"));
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
      return conNodo(el("div", { className: "cuenta" },
        el("span", { className: "insignia" }, icono(elegir(c.titulo, ICONOS_CUENTA, "billetera"))), el("b", { textContent: c.titulo }),
        ajustando ? el("form", { className: "ajustar-saldo", onsubmit: guardar }, campo, el("button", { className: "principal", textContent: "Listo" }))
          : el("span", { className: "monto" + (saldo(c) < 0 ? " pasada" : ""), textContent: plata(saldo(c)) }),
        ajustando ? "" : el("button", { className: "enlace", textContent: "Ajustar", onclick: () => ctx.cambiar({ ajustando: c.id }) })), c);
    })));
    v.querySelector(".ajustar-saldo input")?.focus();
  };
}

// ---------- Ahorro ----------
// Lo que te entra en un mes: el promedio de los últimos 3 meses enteros que tuvieron ingresos; si no hay, lo de este mes.
function ingresoMensual() {
  const este = inicioDe("mes", hoyTexto());
  const meses = [1, 2, 3].map((n) => periodo("mes", moverPeriodo("mes", este, -n))).filter((m) => m.entro);
  return meses.length ? meses.reduce((t, m) => t + m.entro, 0) / meses.length : periodo("mes").entro;
}
// Montos para apartar a la medida de lo que te entra: el 5, 10 y 20% de un mes, redondeados (1, 2 o 5 × 10ⁿ).
// Sin ingresos anotados, 5.000, 10.000 y 20.000.
function montosRapidos() {
  const mensual = ingresoMensual();
  if (!mensual) return [5000, 10000, 20000];
  const redondo = (x) => { const e = 10 ** Math.floor(Math.log10(x)), m = x / e; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * e; };
  return [...new Set([0.05, 0.1, 0.2].map((f) => redondo(mensual * f)))];
}
const objetivoAbierto = () => { const o = objetivoDeAhorro(); return o && vaEn(o) < Number(o.props.meta) ? o : null; }; // uno ya cumplido no suma más
export async function moverAAhorro(monto, desde, fecha) {
  const o = objetivoAbierto();
  const ok = await escribir(db.from("registros").insert({ clase: "transferencia", titulo: o ? "Apartado para " + o.titulo : "Apartado", valor: monto, unidad: "CLP",
    nodo_id: desde.id, otro_id: cuentaDeAhorro().id, props: o ? { objetivo: o.id } : {}, ...(fecha && { fecha }) }));
  if (ok && o) cambiarProps(o, { actual: vaEn(o) + monto });
  return ok;
}
// La plata sale de la cuenta de ahorro (una transferencia sin destino) y el objetivo queda Hecho, no se borra.
async function usarAhorro(o) {
  const ahorro = cuentaDeAhorro();
  const ok = !ahorro || await escribir(db.from("registros").insert({ clase: "transferencia", titulo: "Usé: " + o.titulo, valor: vaEn(o), unidad: "CLP", nodo_id: ahorro.id, props: { objetivo: o.id } }));
  if (ok) cambiar(o, { estado: "Hecho" });
}
// Lo del ahorro que la web hace por un bloque tuyo (programados.js). Se revisa aquí que la cosa siga siendo la que dice.
const haciendo = new Set(); // un toque doble no anota dos veces
export async function delAhorro(cual, { cosaDe, permisos, carpeta }) {
  const [que, a, b] = cual.split(":"), puede = (...p) => p.every((x) => permisos.includes(x));
  // Nada de lo compartido: ni lo que nombra el bloque ni el ahorro, el objetivo o la carpeta que elige la web.
  const mio = (n) => (n?.owner_id === datos.yo && !n.compartido_en ? n : null);
  const mia = (ref, tipo) => { const n = datos.nodo.get(cosaDe(ref)); return n?.tipos.clave === tipo ? mio(n) : null; };
  const donde = () => mio(datos.nodo.get(areaDeFinanzas()))?.id ?? carpeta;
  const compartido = () => avisar("Eso está en algo compartido: hazlo desde Finanzas.");
  if (haciendo.has(que)) return;
  haciendo.add(que);
  try {
    if (que === "objetivo-ahorro" && puede("crear:nodos:objetivo")) crearObjetivo(carpeta, donde());
    else if (que === "crear-cuenta" && puede("crear:nodos:cuenta")) {
      const titulo = a === "ahorro" ? "Ahorro" : "Cuenta principal";
      if (!deTipo("cuenta").some((c) => c.titulo === titulo)) await crear("cuenta", { titulo }, { dentro: donde(), enfocar: false });
    } else if (que === "apartar" && puede("anotar:registros:transferencia", "cambiar:nodos:objetivo")) {
      const desde = mia(a, "cuenta");
      const hacia = cuentaDeAhorro(), o = objetivoAbierto();
      if (!desde || !mio(hacia) || (o && !mio(o))) return compartido();
      if (!esAhorro(desde)) await moverAAhorro(Number(b), desde);
    } else if (que === "usar-ahorro" && puede("anotar:registros:transferencia", "cambiar:nodos:objetivo")) {
      const o = mia(a, "objetivo");
      if (!o || (cuentaDeAhorro() && !mio(cuentaDeAhorro()))) return compartido();
      if (o.estado !== "Hecho") await usarAhorro(o);
    }
  } finally { haciendo.delete(que); }
}
// Apartar: una transferencia de una de tus cuentas (la del día a día, si no eliges otra) a la de ahorro.
export function apartar(v, ctx) {
  v.classList.add("w-finanzas");
  return () => {
    const hacia = cuentaDeAhorro(), o = objetivoAbierto(), origenes = deTipo("cuenta").filter((c) => !esAhorro(c));
    const desde = origenes.find((c) => c.id === ctx.desdeCuenta) ?? cuentaDiaria();
    if (!hacia) return v.replaceChildren(v.firstChild, el("p", { className: "vacio", textContent: "Para apartar necesitas una cuenta de ahorro (que su nombre diga «Ahorro»)." }), botonCrearCuenta("Ahorro"));
    if (!desde) return v.replaceChildren(v.firstChild, el("p", { className: "vacio", textContent: "Para apartar necesitas, además del ahorro, una cuenta de donde sacar la plata." }), botonCrearCuenta("Cuenta principal"));
    v.sub.textContent = `de ${desde.titulo} a ${hacia.titulo}`;
    const montos = montosRapidos(), monto = ctx.monto ?? montos[0];
    const otro = el("input", { type: "number", min: "1", step: "1", placeholder: "Otro monto", value: montos.includes(monto) ? "" : monto, ariaLabel: "Otro monto",
      onchange: (e) => ctx.cambiar({ monto: Number(e.target.value) || null }) });
    // Lo que más apartas (el monto que más se repite), como recordatorio.
    const veces = new Map();
    for (const r of datos.registros) if (r.clase === "transferencia" && r.otro_id === hacia.id) veces.set(valor(r), (veces.get(valor(r)) ?? 0) + 1);
    const costumbre = [...veces].sort((a, b) => b[1] - a[1])[0];
    v.replaceChildren(v.firstChild,
      origenes.length > 1 ? el("div", { className: "montos", role: "group", ariaLabel: "Desde qué cuenta" }, ...origenes.map((c) =>
        el("button", { textContent: c.titulo, ariaPressed: String(c.id === desde.id), onclick: () => ctx.cambiar({ desdeCuenta: c.id }) }))) : "",
      el("div", { className: "montos", role: "group", ariaLabel: "Cuánto apartar" }, ...montos.map((x) =>
        el("button", { textContent: plata(x), ariaPressed: String(x === monto), onclick: () => ctx.cambiar({ monto: x }) })), otro),
      costumbre ? el("p", { className: "vacio", textContent: `Lo que más apartas: ${plata(costumbre[0])} (${costumbre[1]} ${costumbre[1] === 1 ? "vez" : "veces"}).` }) : "",
      el("button", { className: "principal", textContent: `Apartar ${plata(monto)}` + (o ? ` para «${o.titulo}»` : ""), onclick: async () => {
        await moverAAhorro(monto, desde);
        ctx.monto = null;
      } }));
  };
}

// El objetivo de ahorro: cuánto llevas, cuánto falta y cuánto apartar por semana y por mes para llegar a la fecha.
// Cumplido, ofrece usar la plata (sale de la cuenta de ahorro y el objetivo queda Hecho) o crear otro.
// Abajo, los que ya lograste.
const vaEn = (o) => Number(o.props?.actual ?? o.props?.inicio) || 0;
const enPesos = (n) => n.tipos.clave === "objetivo" && /^(clp|\$|pesos?)$/i.test((n.props?.unidad ?? "").trim());
// El objetivo nuevo va en pesos y donde están tus cuentas. carpeta: la de la página, si todavía no hay ninguna.
const crearObjetivo = (carpeta, dentro = areaDeFinanzas() ?? carpeta) => formulario(null, { tipo: "objetivo", valores: { unidad: "CLP" }, dentro });
const nuevoObjetivo = (texto) => el("button", { className: "enlace", textContent: texto, onclick: () => crearObjetivo() });
// Cuánto llevas de un objetivo, cuánto falta y cuántos días quedan hasta su fecha (null si no tiene).
function paraLlegar(o) {
  const meta = Number(o.props.meta) || 0, va = vaEn(o), tope = o.fecha && dia(o.fecha);
  return { meta, va, falta: meta - va, tope, dias: tope ? diasEntre(hoyTexto(), tope) : null };
}
// Cuánto apartar para llegar: por semana y, si queda más de un mes, también por mes («$5.000 por semana · $21.700 al mes»).
const ritmo = (falta, dias) => {
  const semanas = Math.max(1, dias / 7), meses = dias / DIAS.mes;
  return `${plata(falta / semanas)} por semana` + (meses >= 1 ? ` · ${plata(falta / meses)} al mes` : "");
};
const cuantoQueda = (dias) => (dias < 14 ? (dias === 1 ? "1 día" : `${dias} días`) : dias < 61 ? `${Math.ceil(dias / 7)} semanas` : `${Math.round(dias / DIAS.mes)} meses`);
export function objetivoAhorro(v) {
  v.classList.add("w-finanzas");
  return () => {
    const o = objetivoDeAhorro(), logrados = datos.nodos.filter((n) => enPesos(n) && n.estado === "Hecho");
    v.sub.replaceChildren(nuevoObjetivo("+ Objetivo de ahorro"));
    const lista = logrados.length ? el("div", { className: "logrados" }, el("b", { textContent: "Logrados" }),
      ...logrados.map((n) => conNodo(el("span", {}, icono("si"), n.titulo, el("small", { textContent: plata(Number(n.props?.meta) || vaEn(n)) })), n))) : "";
    if (!o) return v.replaceChildren(v.firstChild, el("p", { className: "vacio", textContent: "No tienes un objetivo de ahorro. Crea uno con «+ Objetivo de ahorro»: cuánto quieres juntar y para cuándo." }), lista);
    const { meta, va, falta, tope, dias } = paraLlegar(o), logrado = falta <= 0;
    const fila = (nombre, x) => el("div", { className: "pie-kcal" }, el("span", { textContent: nombre }), el("b", { textContent: x }));
    v.replaceChildren(v.firstChild,
      conNodo(el("h4", { className: "titulo-objetivo" }, o.titulo, tope ? el("small", { textContent: " · hasta el " + new Date(tope + "T12:00").toLocaleDateString("es-CL", { day: "numeric", month: "long", year: tope.slice(0, 4) === hoyTexto().slice(0, 4) ? undefined : "numeric" }) }) : ""), o),
      el("div", { className: "kcal-grande" }, el("b", { textContent: plata(va) }), el("span", { textContent: "de " + plata(meta) })),
      barra(va / (meta || 1)),
      ...(logrado ? [el("p", { className: "frase-finanzas" }, `¡Lo lograste! Juntaste ${plata(va)}.`),
        el("div", { className: "botones" },
          el("button", { className: "principal", textContent: "Usar la plata", onclick: () => usarAhorro(o) }),
          el("button", { textContent: "Ya está, sin usarla", onclick: () => cambiar(o, { estado: "Hecho" }) }))]
        : [fila("Te faltan", plata(falta)),
          dias === null ? el("p", { className: "vacio", textContent: "Ponle una fecha para saber cuánto apartar." })
            : dias <= 0 ? fila("La fecha", "ya pasó")
            : [fila("Quedan", cuantoQueda(dias)), fila("Para llegar, aparta", ritmo(falta, dias))]].flat()),
      el("div", { className: "botones" }, el("button", { className: "enlace", textContent: "Editar", onclick: () => formulario(o) })),
      lista);
  };
}

// Lo que entró y salió de la cuenta de ahorro, del más nuevo al más viejo (los últimos 8), y el total de cada cosa.
export function historialAhorro(v) {
  v.classList.add("w-finanzas");
  return () => {
    const a = cuentaDeAhorro();
    if (!a) return v.replaceChildren(v.firstChild, el("p", { className: "vacio entero", textContent: "Crea una cuenta de ahorro para ver aquí lo que apartas." }));
    const lista = datos.registros.filter((r) => r.clase === "transferencia" && (r.nodo_id === a.id || r.otro_id === a.id) || ["ingreso", "gasto"].includes(r.clase) && r.nodo_id === a.id)
      .sort((x, y) => x.fecha.localeCompare(y.fecha));
    const entra = (r) => r.otro_id === a.id || r.clase === "ingreso";
    const aparte = sumar(lista.filter(entra)), saque = sumar(lista.filter((r) => !entra(r)));
    v.sub.textContent = lista.length ? `apartaste ${plata(aparte)} · sacaste ${plata(saque)}` : "";
    v.replaceChildren(v.firstChild, lista.length ? el("ul", { className: "movimientos" }, ...lista.slice(-8).reverse().map((r) => conRegistro(el("li", { className: "movimiento" + (entra(r) ? " entra" : "") },
      el("span", { className: "insignia" }, icono(entra(r) ? "monedas" : "flecha")),
      el("span", {}, el("b", { textContent: r.titulo || (entra(r) ? "Apartado" : "Sacado") }), el("small", { textContent: diaCorto(dia(r.fecha)) + " " + mesCorto(dia(r.fecha)) })),
      el("b", { className: "monto", textContent: (entra(r) ? "+" : "−") + plata(valor(r)) })), r)))
      : el("p", { className: "vacio entero", textContent: "Todavía no apartas nada." }));
  };
}

// ---------- la ventana «Anotar» (paso 86) ----------
// Una ventana flotante para anotar en segundos: un gasto (cuánto, en qué categoría, con qué cuenta), un ingreso
// o plata que mueves al ahorro. Abajo te dice cómo quedarías antes de anotar. Anotado, la ventana se cierra.
// Sin cuentas, ofrece crear una ahí mismo; sin categorías, ofrece crear la primera.
const TIPOS_ANOTAR = { gasto: ["Gasto", BLOQUE_GASTOS], ingreso: ["Ingreso", BLOQUE_GASTOS], ahorro: ["Mover a ahorro", BLOQUE_AHORRO] };
// Paso 121: puede venir con el monto y el nombre ya puestos (el buscador: «gasto 5000 almuerzo»).
export function anotar(tipo = "gasto", { monto = 0, titulo = "" } = {}) {
  // cuando: "hoy", "ayer" o un día "AAAA-MM-DD". eligio: lo que tocaste tú; lo demás sale de lo último que anotaste.
  const f = { tipo, monto, categoria: null, cuenta: null, titulo, cuando: "hoy", eligio: {} };
  const cuerpo = el("div", { className: "anotar" });
  const d = flotante("Anotar", cuerpo);
  d.classList.add("w-finanzas");
  const campoMonto = el("input", { type: "text", inputMode: "numeric", placeholder: "$0", ariaLabel: "¿Cuánto?", autocomplete: "off",
    oninput: () => { f.monto = Number(campoMonto.value.replace(/\D/g, "")) || 0; campoMonto.value = f.monto ? plata(f.monto) : ""; pie(); } });
  const campoTitulo = el("input", { type: "text", oninput: () => { f.titulo = campoTitulo.value; } });
  const campoDia = el("input", { type: "date", className: "otro-dia", max: hoyTexto(), title: "Otro día", ariaLabel: "Otro día", onchange: () => { f.cuando = campoDia.value || "hoy"; dibujar(); } });
  campoMonto.value = f.monto ? plata(f.monto) : "";
  campoTitulo.value = f.titulo;
  const linea = el("p", { className: "frase-finanzas", ariaLive: "polite" }), boton = el("button", { className: "principal anotar-boton", onclick: guardar });
  const cuentasPara = () => deTipo("cuenta").filter((c) => f.tipo !== "ahorro" || !esAhorro(c));
  const elDia = () => (f.cuando === "hoy" ? hoyTexto() : f.cuando === "ayer" ? sumarDias(hoyTexto(), -1) : f.cuando);
  function pie() {
    // Cómo quedaría el período del día que anotas (del tipo que dejaste en el apartado: semana, mes o año).
    const t = tipoGuardado(), s = periodo(t, inicioDe(t, elDia())), c = f.categoria, cuenta = datos.nodo.get(f.cuenta);
    const enCat = c ? sumar(s.gastos.filter((r) => r.otro_id === c.id)) + f.monto : 0, tope = c ? topeDe(c, s) : 0;
    const tendrias = disponible() - f.monto;
    linea.className = "frase-finanzas" + (f.tipo === "gasto" && (tendrias < 0 || (s.tope && s.quedan - f.monto < 0)) ? " mal" : "");
    linea.textContent = f.tipo === "gasto" ? `Te quedarían ${plata(tendrias)}` + (s.tope ? ` · del presupuesto ${enEl(s)}, ${plata(s.quedan - f.monto)}` : "") + (tope ? ` · ${c.titulo} ${plata(enCat)} de ${plata(tope)}` : "")
      : f.tipo === "ingreso" ? (cuenta ? `${cuenta.titulo} quedaría en ${plata(saldo(cuenta) + f.monto)}` : "")
      : !cuentaDeAhorro() ? ""
      : objetivoAbierto() ? `«${objetivoAbierto().titulo}» quedaría en ${plata(vaEn(objetivoAbierto()) + f.monto)} de ${plata(Number(objetivoAbierto().props.meta))}`
      : `Tu ahorro quedaría en ${plata(saldo(cuentaDeAhorro()) + f.monto)}`;
    // Las mismas reglas que al anotar desde una IA (revisar.js). El ahorro pide solo la cuenta de donde sale.
    const faltan = f.tipo === "ahorro" ? (f.cuenta ? [] : ["cuenta"]) : faltaEnRegistro(f.tipo, f.cuenta && "cuenta", f.categoria && "categoria");
    const falta = !f.monto ? "Escribe cuánto" : faltan.includes("categoria") ? "Elige en qué" : faltan.length ? "Elige la cuenta" : "";
    boton.disabled = !!falta;
    boton.textContent = falta || `Anotar ${plata(f.monto)}`;
  }
  function dibujar() {
    const [, color] = TIPOS_ANOTAR[f.tipo];
    d.style.setProperty("--bloque", color);
    const antes = ultimosUsados(datos.registros, datos.nodo, f.tipo), sirve = (id) => cuentasPara().some((c) => c.id === id) && id;
    f.cuenta = sirve(f.eligio.cuenta) || sirve(antes.cuenta) || (cuentaDiaria()?.id ?? cuentasPara()[0]?.id ?? null);
    f.categoria = categorias().find((c) => c.id === (f.eligio.categoria ?? antes.categoria)) ?? null;
    campoTitulo.placeholder = f.tipo === "ingreso" ? "Ej. sueldo, venta, mesada" : "Ej. almuerzo";
    const opcion = (activa, texto, alTocar, hijos = []) => el("button", { type: "button", ariaPressed: String(activa), onclick: () => { alTocar(); dibujar(); } }, ...hijos, texto);
    const tipos = el("div", { className: "segmento tipos-anotar", role: "group", ariaLabel: "Qué anotas" }, ...Object.entries(TIPOS_ANOTAR).map(([k, [nombre]]) =>
      opcion(f.tipo === k, nombre, () => { f.tipo = k; })));
    const crearYUsar = (titulo) => botonCrearCuenta(titulo, (id) => { if (titulo !== "Ahorro") f.eligio.cuenta = id; dibujar(); });
    if (f.tipo === "ahorro" && !cuentaDeAhorro()) return cuerpo.replaceChildren(tipos, el("p", { className: "vacio", textContent: "Para mover plata al ahorro, crea una cuenta de ahorro." }), crearYUsar("Ahorro"));
    const fechaElegida = f.cuando !== "hoy" && f.cuando !== "ayer";
    campoDia.value = fechaElegida ? f.cuando : "";
    campoDia.classList.toggle("elegido", fechaElegida);
    cuerpo.replaceChildren(
      tipos,
      el("label", { className: "monto-grande" }, el("span", { textContent: "¿Cuánto?" }), campoMonto),
      f.tipo !== "gasto" ? "" : categorias().length ? el("div", { className: "grupo-anotar" }, el("b", { textContent: "¿En qué?" }),
        el("div", { className: "baldosas", role: "group", ariaLabel: "Categoría" }, ...categorias().map((c) =>
          opcion(f.categoria?.id === c.id, c.titulo, () => { f.eligio.categoria = c.id; }, [icono(iconoDe(c))]))))
        : el("div", { className: "grupo-anotar" }, el("p", { className: "vacio", textContent: "Un gasto va con su categoría. Crea la primera:" }), botonCrearCategoria((id) => { f.eligio.categoria = id; dibujar(); })),
      el("div", { className: "grupo-anotar" }, el("b", { textContent: f.tipo === "gasto" ? "¿Con qué pagaste?" : f.tipo === "ingreso" ? "¿A qué cuenta?" : "¿Desde qué cuenta?" }),
        cuentasPara().length ? el("div", { className: "montos", role: "group", ariaLabel: "Cuenta" }, ...cuentasPara().map((c) => opcion(f.cuenta === c.id, c.titulo, () => { f.eligio.cuenta = c.id; })))
          : crearYUsar("Cuenta principal")),
      f.tipo === "ahorro" ? "" : el("label", { className: "grupo-anotar" }, el("b", {}, f.tipo === "ingreso" ? "¿De dónde? " : "¿Qué fue? ", el("small", { textContent: "(opcional)" })), campoTitulo),
      linea,
      el("div", { className: "pie-anotar" }, el("div", { className: "segmento", role: "group", ariaLabel: "Cuándo" },
        opcion(f.cuando === "hoy", "Hoy", () => { f.cuando = "hoy"; }), opcion(f.cuando === "ayer", "Ayer", () => { f.cuando = "ayer"; })), campoDia, boton));
    pie();
  }
  async function guardar() {
    const ok = await ocupado(boton, async () => {
      const fecha = f.cuando === "hoy" ? undefined : f.cuando === "ayer" ? new Date(Date.now() - 864e5).toISOString() : conHoraISO(f.cuando, 12), cuenta = datos.nodo.get(f.cuenta);
      return f.tipo === "ahorro" ? moverAAhorro(f.monto, cuenta, fecha)
        : escribir(db.from("registros").insert({ clase: f.tipo, titulo: f.titulo.trim() || (f.tipo === "gasto" ? f.categoria.titulo : "Ingreso"), valor: f.monto, unidad: "CLP",
          nodo_id: cuenta.id, otro_id: f.tipo === "gasto" ? f.categoria.id : null, ...(fecha && { fecha }) }));
    });
    ok ? d.close() : pie();
  }
  dibujar();
  campoMonto.focus();
  return d; // la revisión de la noche (paso 97) mira cuándo se cierra
}
const botonAnotar = (texto = "+ Anotar", tipo) => el("button", { className: "enlace", textContent: texto, ariaHasPopup: "dialog", onclick: () => anotar(tipo) });

// ---------- las suscripciones (paso 85) ----------
// Cada una cobra cada semana, mes o año («Período»). Sus días de cobro salen de su «Fecha de cobro» (cualquier día en
// que cobró o cobrará) o, si no la tiene, de su último cobro en tus gastos: el más nuevo cuyo título la nombra
// (ej. «Compra Spotify Las Condes» es de Spotify).
const activas = () => deTipo("suscripcion").filter((s) => s.props?.activa !== false);
const pausadas = () => deTipo("suscripcion").filter((s) => s.props?.activa === false);
const periodoDe = (s) => (s.props?.periodo in PERIODOS ? s.props.periodo : "Mensual");
const POR = { Semanal: "a la semana", Mensual: "al mes", Anual: "al año" };
const alMes = (s) => (Number(s.props?.precio) || 0) * DIAS.mes / DIAS[PERIODOS[periodoDe(s)]];
export const totalAlMes = () => activas().reduce((t, s) => t + alMes(s), 0);
const palabra = (s) => sinTildes(s.titulo).split(/\s+/)[0];
const esDe = (s, r) => r.clase === "gasto" && sinTildes(r.titulo ?? "").includes(palabra(s));
const ultimoCobro = (s) => datos.registros.filter((r) => esDe(s, r)).reduce((m, r) => (!m || r.fecha > m.fecha ? r : m), null);
const anclaDe = (s) => dia(s.props?.fecha_cobro) ?? (ultimoCobro(s) ? dia(ultimoCobro(s).fecha) : null);
const ultimoDia = (mes) => Number(finDe("mes", mes).slice(8));
// Los días en que cobra entre desde y hasta (incluidos).
function cobrosEntre(s, desde, hasta) {
  const a = anclaDe(s), per = periodoDe(s), lista = [];
  if (!a) return lista;
  if (per === "Semanal") {
    for (let d = sumarDias(a, Math.ceil(diasEntre(a, desde) / 7) * 7); d <= hasta; d = sumarDias(d, 7)) lista.push(d);
    return lista;
  }
  const n = Number(a.slice(8));
  for (let m = desde.slice(0, 8) + "01"; m <= hasta; m = moverPeriodo("mes", m, 1)) {
    if (per === "Anual" && m.slice(5, 7) !== a.slice(5, 7)) continue;
    const d = m.slice(0, 8) + String(Math.min(n, ultimoDia(m))).padStart(2, "0");
    if (d >= desde && d <= hasta) lista.push(d);
  }
  return lista;
}
// El próximo día de cobro (desde hoy), si sabemos cuándo cobra.
const cobroSiguiente = (s) => cobrosEntre(s, hoyTexto(), sumarDias(hoyTexto(), 370))[0] ?? null;
// Cuándo cobra, en palabras: «el 5 de cada mes», «el 12 de marzo de cada año», «cada lunes».
function cuandoCobra(s) {
  const a = anclaDe(s), per = periodoDe(s);
  if (!a) return per;
  if (per === "Semanal") return "cada " + new Date(a + "T12:00").toLocaleDateString("es-CL", { weekday: "long" });
  return per === "Anual" ? `el ${Number(a.slice(8))} de ${new Date(a + "T12:00").toLocaleDateString("es-CL", { month: "long" })} de cada año` : `el ${Number(a.slice(8))} de cada mes`;
}
const letra = (s) => el("span", { className: "insignia letra", textContent: s.titulo.trim()[0]?.toUpperCase() ?? "?" });

// Este mes: lo que se va al mes, el calendario con los días de cobro y cuál viene.
export function esteMes(v) {
  v.classList.add("w-finanzas");
  return () => {
    const hoy = hoyTexto(), inicio = inicioDe("mes", hoy), fin = finDe("mes", inicio), lista = activas();
    const cobros = new Map(); // día -> las que cobran ese día
    for (const s of lista) for (const d of cobrosEntre(s, inicio, fin)) cobros.set(d, [...(cobros.get(d) ?? []), s]);
    const siguiente = lista.map((s) => [cobroSiguiente(s), s]).filter(([d]) => d).sort((a, b) => a[0].localeCompare(b[0]))[0];
    const vacios = (new Date(inicio + "T12:00").getDay() + 6) % 7;
    v.replaceChildren(
      el("div", { className: "kcal-grande" }, el("b", { textContent: plata(totalAlMes()) }), el("span", { textContent: `al mes · unos ${plata(totalAlMes() * 12 / 52)} por semana` })),
      el("div", { className: "mes-cobros", role: "img", ariaLabel: "Días de cobro de este mes" },
        ...["L", "M", "M", "J", "V", "S", "D"].map((x) => el("small", { textContent: x })),
        ...Array.from({ length: vacios }, () => el("span")),
        ...Array.from({ length: ultimoDia(inicio) }, (_, i) => {
          const d = inicio.slice(0, 8) + String(i + 1).padStart(2, "0"), ss = cobros.get(d);
          return el("span", { className: [ss && (d < hoy ? "cobrado" : "cobro"), d === hoy && "es-hoy"].filter(Boolean).join(" "), title: ss ? ss.map((s) => s.titulo).join(", ") : "", textContent: i + 1 });
        })),
      siguiente ? el("p", { className: "frase-finanzas" }, `El próximo cobro es ${siguiente[1].titulo}, el ${diaCorto(siguiente[0])}${siguiente[0].slice(0, 7) === hoy.slice(0, 7) ? "" : " de " + nombreMes(siguiente[0]).toLowerCase()}: unos ${plata(Number(siguiente[1].props?.precio) || 0)}.`)
        : el("p", { className: "vacio", textContent: lista.length ? "Ponle «Fecha de cobro» a tus suscripciones (o anota su cobro como gasto) para ver aquí sus días." : "Sin suscripciones activas." }));
  };
}

// Las activas: cuánto cuesta cada una, cuándo cobra y, si el último cobro fue distinto, cuánto fue. «Pausar» la desactiva.
export function suscripciones(v) {
  v.classList.add("w-finanzas");
  return () => {
    const lista = activas().sort((a, b) => alMes(b) - alMes(a));
    v.sub.replaceChildren(el("button", { className: "enlace", textContent: "+ Suscripción", onclick: () => formulario(null, { tipo: "suscripcion", valores: { activa: true, periodo: "Mensual" }, dentro: categoriaDeSuscripciones() }) }));
    v.replaceChildren(v.firstChild, lista.length ? el("ul", { className: "movimientos" }, ...lista.map((s) => {
      const u = ultimoCobro(s), precio = Number(s.props?.precio) || 0;
      const detalle = [cuandoCobra(s), u && Math.round(valor(u)) !== precio ? `el último cobro fue ${plata(valor(u))}` : ""].filter(Boolean).join(" · ");
      return conNodo(el("li", { className: "movimiento" }, letra(s),
        el("span", {}, el("b", { textContent: s.titulo }), el("small", { textContent: detalle })),
        el("span", { className: "monto-y-boton" }, el("b", { className: "monto", textContent: plata(precio), title: POR[periodoDe(s)] }),
          el("button", { className: "enlace", textContent: "Editar", onclick: () => formulario(s) }),
          el("button", { className: "enlace", textContent: "Pausar", onclick: () => cambiarProps(s, { activa: false }) }))), s);
    })) : el("p", { className: "vacio entero", textContent: "No tienes suscripciones activas." }));
  };
}
export const categoriaDeSuscripciones = () => categorias().find((x) => /suscrip/i.test(x.titulo))?.id;

// Cobros de tus gastos que parecen suscripción y no están en tu lista: los que dicen SUB (suscripción, en el aviso del banco)
// o los que se repiten con el mismo nombre en dos meses distintos. «Agregar» la crea; «No es» la olvida (en este navegador).
const OLVIDADAS = "suscripciones-olvidadas";
const olvidadas = () => { try { return JSON.parse(localStorage.getItem(OLVIDADAS) || "[]"); } catch { return []; } };
const nombreDe = (r) => (r.titulo ?? "").replace(/^(compra|pago|cargo)\s+/i, "").replace(/^(dl|ks|flow)\*\s*/i, "").trim();
const claveDeCobro = (r) => sinTildes(nombreDe(r)).split(/\s+/).slice(0, 2).join(" ");
/** Lo que un bloque tuyo sabe además de un registro: sus notas y, si es un gasto, si dijiste que no es una suscripción. */
export const deMasDelRegistro = (r) => ({ notas: r.props?.notas ?? null, ...(r.clase === "comida" && { momento: r.props?.comida ?? null }), ...(r.clase === "gasto" && { descartado: olvidadas().includes(claveDeCobro(r)) }) });
export const descartados = () => olvidadas().join("\n");
/** «No es»: ese cobro no se vuelve a proponer (en este navegador). */
export function descartarCobro(r, ctx) {
  try { localStorage.setItem(OLVIDADAS, JSON.stringify([...olvidadas(), claveDeCobro(r)])); } catch {}
  ctx ? ctx.cambiar({}) : redibujar();
}
/** La suscripción que se crea a partir de un cobro. */
export const suscripcionDe = (r) => ({ titulo: nombreDe(r).replace(/\s+sub$/i, ""), precio: Math.round(valor(r)), periodo: "Mensual", activa: true, fecha_cobro: dia(r.fecha) });
/** La categoría de un gasto que todavía no tiene. Uno que ya la tiene se cambia en «Editar». */
export function ponerCategoria(r, id) {
  if (r.clase === "gasto" && !categoriaDe(r) && datos.nodo.get(id)?.tipos.clave === "categoria") escribir(db.from("registros").update({ otro_id: id }).eq("id", r.id));
}
function detectadas() {
  const tuyas = deTipo("suscripcion"), fuera = new Set([...olvidadas(), ...categorias().map((c) => sinTildes(c.titulo)), "transferencia"]), grupos = new Map();
  for (const r of datos.registros) if (r.clase === "gasto" && !tuyas.some((s) => esDe(s, r))) {
    const k = claveDeCobro(r);
    if (k && !fuera.has(k)) grupos.set(k, [...(grupos.get(k) ?? []), r]);
  }
  // Parece suscripción si el banco dice SUB, o si cobra lo mismo (±15%) una sola vez al mes, en dos meses o más.
  const parece = (rs) => {
    if (rs.some((r) => /\bsub\b|suscrip/i.test(`${r.titulo} ${r.props?.notas ?? ""}`))) return true;
    const meses = new Set(rs.map((r) => dia(r.fecha).slice(0, 7))), montos = rs.map(valor);
    return meses.size >= 2 && meses.size === rs.length && Math.max(...montos) <= Math.min(...montos) * 1.15;
  };
  return [...grupos.values()].filter(parece).map((rs) => ({ r: rs.reduce((m, r) => (r.fecha > m.fecha ? r : m)) }));
}
export function suscripcionesDetectadas(v, ctx) {
  v.classList.add("w-finanzas");
  return () => {
    const lista = detectadas();
    v.replaceChildren(v.firstChild, lista.length ? el("ul", { className: "movimientos" }, ...lista.map(({ r }) => conRegistro(el("li", { className: "movimiento detectada" },
      el("span", { className: "insignia letra", textContent: nombreDe(r)[0]?.toUpperCase() ?? "?" }),
      el("span", {}, el("b", { textContent: `${nombreDe(r)} · ${plata(valor(r))}` }), el("small", { textContent: `cobrado el ${diaCorto(dia(r.fecha))}. ¿Es una suscripción?` })),
      el("span", { className: "botones" },
        el("button", { className: "principal", textContent: "Agregar", onclick: () => formulario(null, { tipo: "suscripcion",
          valores: suscripcionDe(r), dentro: categoriaDeSuscripciones() }) }),
        el("button", { textContent: "No es", onclick: () => descartarCobro(r, ctx) }))), r)))
      : el("p", { className: "vacio", textContent: "Nada nuevo: todos los cobros que se repiten ya están en tu lista." }));
  };
}

// En un año: lo que se va si nada cambia, y qué parte es de cada una.
const TONOS = [100, 70, 45, 28, 16]; // de la más cara a la más barata, el color del bloque cada vez más suave
export function enUnAno(v) {
  v.classList.add("w-finanzas");
  return () => {
    const lista = activas().sort((a, b) => alMes(b) - alMes(a)), total = totalAlMes() * 12;
    if (!lista.length || !total) return v.replaceChildren(v.firstChild, el("p", { className: "vacio", textContent: lista.length ? "Ponle «Precio» a tus suscripciones para verlas aquí." : "Sin suscripciones activas." }));
    const parte = (s, i) => { const x = el("span"); x.style.width = alMes(s) * 12 / total * 100 + "%"; x.style.setProperty("--tono", TONOS[Math.min(i, TONOS.length - 1)] + "%"); return x; };
    v.replaceChildren(v.firstChild,
      el("div", { className: "kcal-grande izquierda" }, el("b", { textContent: plata(total) }), el("span", { textContent: "al año" })),
      el("div", { className: "partes" }, ...lista.map(parte)),
      el("div", { className: "leyenda-partes" }, ...lista.map((s, i) => { const x = conNodo(el("span", {}, el("i"), `${s.titulo} ${Math.round(alMes(s) * 12 / total * 100)}%`), s); x.style.setProperty("--tono", TONOS[Math.min(i, TONOS.length - 1)] + "%"); return x; })));
  };
}

// Pausadas: las que no cobran ahora. «Activar» la vuelve a sumar.
export function suscripcionesPausadas(v) {
  v.classList.add("w-finanzas");
  return () => {
    const lista = pausadas();
    v.sub.textContent = lista.length ? `si las activas: +${plata(lista.reduce((t, s) => t + alMes(s), 0))} al mes` : "";
    v.replaceChildren(v.firstChild, lista.length ? el("ul", { className: "movimientos" }, ...lista.map((s) => conNodo(el("li", { className: "movimiento pausada" }, letra(s),
      el("span", {}, el("b", { textContent: s.titulo }), el("small", { textContent: `${plata(Number(s.props?.precio) || 0)} ${POR[periodoDe(s)]}` })),
      el("button", { className: "enlace", textContent: "Activar", onclick: () => cambiarProps(s, { activa: true }) })), s)))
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

// La dona del período (paso 92): lo gastado en cada categoría; al elegir una, el centro dice cuánto y qué parte es.
// La usan las dos: la ventana del escritorio y «¿En qué gastas?» del apartado (paso 99). poner(s) la llena con un período.
function ruedaDeGastos() {
  let s = null; // el período dibujado, para lo que dice el centro
  const rueda = dona((elegida) => elegida
    ? [elegida.nombre, elegida.valor, `${Math.round(elegida.valor / s.gastado * 100)}% del total`]
    : [nombrePeriodo(s), s.gastado, s.tope ? "gastado de " + plata(s.tope) : "gastado"], plata);
  const poner = (dibujado) => {
    s = dibujado;
    const suma = new Map();
    for (const r of s.gastos) { const c = categoriaDe(r); suma.set(c, (suma.get(c) ?? 0) + valor(r)); }
    rueda.poner([...suma].sort((a, b) => b[1] - a[1]).map(([c, x]) =>
      ({ id: c?.id ?? "sin", nodo: c?.id, valor: x, color: colorDe(c), icono: iconoDe(c), nombre: c?.titulo ?? "Sin categoría", corto: corto(x) })));
  };
  return { caja: rueda.caja, poner };
}

// En el apartado: solo la dona, para ver en qué se fue la plata del período elegido.
export function enQueGastas(v, ctx) {
  conColor(v, BLOQUE_GASTOS);
  const rueda = ruedaDeGastos();
  v.append(rueda.caja);
  return () => rueda.poner(ctx ? elegido(ctx) : deHoy());
}

// En el escritorio: la semana de hoy, con el gasto de cada día (siempre por semana: sus barras son los 7 días).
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
      el("div", { className: "pie-kcal" }, el("span", {}, "Tienes ", el("b", { className: disponible() < 0 ? "pasada" : "", textContent: plata(disponible()) }),
          !s.tope ? "" : s.quedan < 0 ? el("span", { className: "pasada" }, ` · te pasaste ${plata(-s.quedan)}`) : ` · presupuesto: quedan ${plata(s.quedan)}`),
        el("button", { className: "enlace", textContent: "+ Anotar", ariaHasPopup: "dialog", onclick: () => anotar("gasto") })));
  };
}

export function proximoCobro(v) {
  conColor(v, BLOQUE_SUSCRIPCIONES);
  return () => {
    const prox = activas().map((s) => [cobroSiguiente(s), s]).filter(([d]) => d).sort((a, b) => a[0].localeCompare(b[0]))[0];
    if (!prox) return v.replaceChildren(v.firstChild, el("p", { className: "vacio", textContent: activas().length ? "Aún no sé qué día cobran tus suscripciones." : "Sin suscripciones activas." }));
    const [d, s] = prox, n = diasEntre(hoyTexto(), d);
    v.replaceChildren(v.firstChild,
      conNodo(el("div", { className: "dato-grande" }, el("b", { textContent: s.titulo }), el("small", { textContent: `${diaCorto(d)} · ${n === 0 ? "hoy" : n === 1 ? "mañana" : `en ${n} días`}` })), s),
      el("div", { className: "pie-kcal" }, el("b", { className: "monto-color", textContent: plata(Number(s.props?.precio) || 0) }), el("span", { textContent: plata(totalAlMes()) + " al mes" })));
  };
}

export function metaAhorro(v) {
  conColor(v, BLOQUE_AHORRO);
  return () => {
    const o = objetivoDeAhorro();
    if (!o) return v.replaceChildren(v.firstChild, el("p", { className: "vacio" }, "Sin objetivo de ahorro. ", nuevoObjetivo("Crear uno")));
    const { meta, va, falta, tope, dias } = paraLlegar(o);
    v.firstChild.firstChild.textContent = o.titulo;
    v.replaceChildren(v.firstChild,
      conNodo(el("div", { className: "pie-kcal" }, el("b", { className: "monto-grande-chico", textContent: plata(va) }), el("span", { textContent: `de ${plata(meta)}` + (tope ? " · " + new Date(tope + "T12:00").toLocaleDateString("es-CL", { day: "numeric", month: "short" }) : "") })), o),
      barra(va / (meta || 1)),
      el("p", { className: "vacio" }, falta <= 0 ? "¡Lo lograste!" : dias > 0 ? `Aparta ${ritmo(falta, dias)}` : `Te faltan ${plata(falta)}`));
  };
}

// ---------- las tarjetas de los bloques ----------
// Lo que dice cada tarjeta del selector (bloques.js): un dato, un detalle y el avance para su anillo.
// La de Gastos: la plata que tienes y, del período que dejaste en el apartado, el presupuesto o lo que entró y salió.
export function resumenGastos() {
  const s = deHoy();
  return { dato: "Tienes " + plata(disponible()),
    detalle: s.tope ? (s.quedan >= 0 ? `quedan ${plata(s.quedan)} del presupuesto ${enEl(s)}` : `te pasaste ${plata(-s.quedan)} ${enEl(s)}`)
      : `${enEl(s)}: entró ${plata(s.entro)}, salió ${plata(s.gastado)}`,
    avance: s.tope ? s.gastado / s.tope : 0 };
}
// El objetivo de ahorro: un objetivo en pesos (unidad CLP o $) que no esté hecho.
export const objetivoDeAhorro = () => datos.nodos.find((n) => enPesos(n) && n.estado !== "Hecho" && Number(n.props?.meta) > 0);
export function resumenAhorro() {
  const o = objetivoDeAhorro();
  if (!o) {
    const ahorro = deTipo("cuenta").filter(esAhorro);
    return { dato: plata(ahorro.reduce((t, c) => t + saldo(c), 0)), detalle: "en ahorro" };
  }
  const va = vaEn(o), fecha = o.fecha && new Date(dia(o.fecha) + "T12:00").toLocaleDateString("es-CL", { day: "numeric", month: "short" });
  return { dato: `${plata(va)} de ${plata(o.props.meta)}`, detalle: [o.titulo, fecha].filter(Boolean).join(" · "), avance: va / o.props.meta };
}
export function resumenSuscripciones() {
  const n = activas().length, prox = activas().map((s) => [cobroSiguiente(s), s]).filter(([d]) => d).sort((a, b) => a[0].localeCompare(b[0]))[0];
  return { dato: plata(totalAlMes()) + " al mes", detalle: prox ? `Próximo: ${prox[1].titulo} · ${diaCorto(prox[0])}` : n === 1 ? "1 activa" : `${n} activas` };
}

export const BLOQUES = {
  gastos: { bloque: "Gastos", icono: "billetera", color: BLOQUE_GASTOS, resumen: resumenGastos },
  ahorro: { bloque: "Ahorro", icono: "monedas", color: BLOQUE_AHORRO, resumen: resumenAhorro },
  suscripciones: { bloque: "Suscripciones", icono: "repetir", color: BLOQUE_SUSCRIPCIONES, resumen: resumenSuscripciones },
};
