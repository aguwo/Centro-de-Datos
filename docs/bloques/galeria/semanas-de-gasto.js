// «Últimas 8 semanas» de Finanzas, como bloque programado (antes semanasGasto, en finanzas.js, que sigue ahí). Las últimas 8 semanas u
// 8 meses contra el presupuesto; en un año, sus 12 meses. La elegida va marcada; tocar otra la elige.
const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const plata = (x) => (x < 0 ? "−$" : "$") + Math.round(Math.abs(x)).toLocaleString("es-CL");
const valor = (r) => Number(r.valor) || 0;
const sumar = (lista) => lista.reduce((t, r) => t + valor(r), 0);
const hoyTexto = () => new Date().toLocaleDateString("sv-SE");
const sumarDias = (t, n) => { const d = new Date(t + "T12:00:00"); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv-SE"); };
const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);
const mesCorto = (d) => new Date(d + "T12:00").toLocaleDateString("es-CL", { month: "short" }).replace(".", "");
// Un monto corto, para que quepa en una barra: 800, 2,7k, 13k, 1,2M.
const corto = (x) => (x < 1000 ? String(Math.round(x)) : x < 1e6 ? (x / 1000).toLocaleString("es-CL", { maximumFractionDigits: x < 10000 ? 1 : 0 }) + "k"
  : (x / 1e6).toLocaleString("es-CL", { maximumFractionDigits: x < 1e7 ? 1 : 0 }) + "M");

// El período: una semana (lunes a domingo), un mes o un año.
const inicioDe = (tipo, d) => (tipo === "ano" ? d.slice(0, 4) + "-01-01" : tipo === "mes" ? d.slice(0, 8) + "01" : sumarDias(d, -((new Date(d + "T12:00").getDay() + 6) % 7)));
const finDe = (tipo, desde) => (tipo === "ano" ? desde.slice(0, 4) + "-12-31" : tipo === "mes" ? sumarDias(sumarDias(desde, 32).slice(0, 8) + "01", -1) : sumarDias(desde, 6));
const moverPeriodo = (tipo, desde, n) => {
  if (tipo === "semana") return sumarDias(desde, 7 * n);
  const d = new Date(desde + "T12:00:00");
  if (tipo === "ano") d.setFullYear(d.getFullYear() + n); else d.setMonth(d.getMonth() + n);
  return d.toLocaleDateString("sv-SE");
};
function nombrePeriodo(p) {
  const mes = (d) => new Date(d + "T12:00").toLocaleDateString("es-CL", { month: "long" }), ano = p.desde.slice(0, 4);
  if (p.tipo === "ano") return p.actual ? "Este año" : ano;
  if (p.tipo === "mes") return p.actual ? "Este mes" : mes(p.desde)[0].toUpperCase() + mes(p.desde).slice(1) + (ano !== hoyTexto().slice(0, 4) ? " " + ano : "");
  return p.actual ? "Esta semana" : `${Number(p.desde.slice(8))}${mes(p.desde) === mes(p.hasta) ? "" : " de " + mes(p.desde)} al ${Number(p.hasta.slice(8))} de ${mes(p.hasta)}`;
}

// El presupuesto de una categoría («Presupuesto» y su «Período»; sin período, al mes), llevado al período que se mira.
const DIAS = { semana: 7, mes: 365.25 / 12, ano: 365.25 }, PERIODOS = { Semanal: "semana", Mensual: "mes", Anual: "ano" };
const presupuestoDe = (c) => (Number(c.props.presupuesto) > 0 ? { monto: Number(c.props.presupuesto), cada: PERIODOS[c.props.periodo] ?? "mes" } : null);
function topeDe(c, p) {
  const x = presupuestoDe(c);
  if (!x) return 0;
  if (x.cada === p.tipo) return x.monto;
  if (x.cada === "mes" && p.tipo === "ano") return x.monto * 12;
  if (x.cada === "ano" && p.tipo === "mes") return x.monto / 12;
  return x.monto * (diasEntre(p.desde, p.hasta) + 1) / DIAS[x.cada];
}
const BARRAS = 8;

const CSS = `
b{font-weight:600}
.todo{--c:light-dark(#0d9488,color-mix(in oklch,#0d9488 55%,#fff));--bien:var(--c)}
button{min-height:var(--alto-control);padding:6px 12px;border-radius:var(--radio-s);font:500 var(--letra-m) var(--sans,system-ui);letter-spacing:inherit;cursor:pointer;border:1px solid var(--borde);background:transparent;color:inherit}
button:disabled{opacity:.45;pointer-events:none}
:focus-visible{outline:2px solid var(--acento);outline-offset:2px}
.vacio{margin:0;color:var(--suave);font-size:var(--letra-s);text-wrap:pretty}
.barras-semana{position:relative;display:flex;align-items:stretch;gap:8px;height:150px}
.linea-meta{position:absolute;left:0;right:0;border-top:2px dashed color-mix(in srgb,var(--bien) 55%,transparent);pointer-events:none;z-index:1}
.dia-barra{flex:1;border:0;padding:0;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:3px;min-width:0}
.dia-barra i{width:100%;border-radius:var(--radio-xs) var(--radio-xs) 0 0;background:color-mix(in srgb,var(--bien) 55%,transparent)}
.dia-barra.elegido i{background:var(--bien)}
.dia-barra.pasada i{background:color-mix(in srgb,var(--alerta) 55%,transparent)}
.dia-barra.pasada.elegido i{background:var(--alerta)}
.dia-barra small,.dia-barra span{font-size:var(--letra-2xs);color:var(--suave);white-space:nowrap}
.dia-barra.elegido span{color:var(--texto);font-weight:600}
.dia-barra span::first-letter{text-transform:uppercase}`;

async function pintar() {
  const p = await centro.periodo(), [gastos, categorias] = await Promise.all([centro.leer("registros:gasto"), centro.leer("nodos:categoria")]);
  const hoy = hoyTexto(), actual = inicioDe(p.tipo, hoy);
  const periodo = (tipo, desde) => {
    const x = { tipo, desde, hasta: finDe(tipo, desde), actual: desde === inicioDe(tipo, hoy) };
    x.gastado = sumar(gastos.filter((r) => r.dia >= x.desde && r.dia <= x.hasta));
    x.tope = categorias.reduce((t, c) => t + topeDe(c, x), 0);
    return x;
  };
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
  const tope = lista.reduce((t, x) => t + x.tope, 0) / lista.length, alto = Math.max(tope * 1.3, ...lista.map((x) => x.gastado), 1);
  // El promedio no cuenta el período que va en curso ni los de antes de tu primer gasto.
  const primero = gastos.reduce((m, r) => (!m || r.dia < m ? r.dia : m), null), enteras = lista.filter((x) => hoy > x.hasta && primero && x.hasta >= primero);
  centro.titulo?.({ texto: titulo, lado: enteras.length ? [{ texto: `promedio ${plata(enteras.reduce((t, x) => t + x.gastado, 0) / enteras.length)}` }] : [] });
  const barra = (x) => `<button class="dia-barra${x.tipo === p.tipo && x.desde === p.desde ? " elegido" : ""}${x.tope && x.gastado > x.tope ? " pasada" : ""}" title="${nombrePeriodo(x)}: ${plata(x.gastado)}" data-formulario="periodo:${x.tipo}:${x.desde}">
    <small>${x.gastado ? corto(x.gastado) : "—"}</small><i style="height:${Math.max(2, x.gastado / alto * 100)}%"></i><span>${x.tipo === "semana" ? Number(x.desde.slice(8)) + " " : ""}${mesCorto(x.desde)}</span></button>`;
  centro.dibujar(`<div class="todo"><div class="barras-semana">${tope ? `<i class="linea-meta" title="presupuesto ${plata(tope)}" style="bottom:${tope / alto * 100}%"></i>` : ""}${lista.map(barra).join("")}</div></div>`, CSS);
}
// Un repintado a la vez; lo que cambie mientras tanto se pinta después. Si algo no se pudo leer, se reintenta: nunca queda a
// la vista un período que ya no es el elegido.
let pintando = false, falta = false;
async function repintar() {
  falta = true;
  if (pintando) return;
  pintando = true;
  while (falta) {
    falta = false;
    try { await pintar(); } catch {
      centro.dibujar(`<p class="vacio">Cargando…</p>`, CSS);
      await new Promise((ok) => setTimeout(ok, 8000));
      falta = true;
    }
  }
  pintando = false;
}
centro.alCambiar(repintar);
await repintar();
