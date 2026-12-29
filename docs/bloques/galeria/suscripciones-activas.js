// «Activas» de Finanzas, como bloque programado (antes suscripciones, en finanzas.js, que sigue ahí). Cuánto cuesta cada una,
// cuándo cobra y, si el último cobro fue distinto, cuánto fue. «Editar» y «+ Suscripción» abren el formulario de la web.
const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const plata = (x) => (x < 0 ? "−$" : "$") + Math.round(Math.abs(x)).toLocaleString("es-CL");
const sinTildes = (t) => (t ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const hoyTexto = () => new Date().toLocaleDateString("sv-SE");
const sumarDias = (t, n) => { const d = new Date(t + "T12:00:00"); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv-SE"); };
const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);
// Una fecha sin hora (medianoche UTC) se lee tal cual, igual que en el resto de la web.
const dia = (f) => {
  if (!f) return null;
  const d = new Date(f);
  return /^\d{4}-\d{2}-\d{2}$/.test(f) || (!d.getUTCHours() && !d.getUTCMinutes() && !d.getUTCSeconds()) ? String(f).slice(0, 10) : d.toLocaleDateString("sv-SE");
};
const mesSiguiente = (m) => sumarDias(m, 32).slice(0, 8) + "01"; // desde el día 1
const ultimoDia = (m) => Number(sumarDias(mesSiguiente(m), -1).slice(8));
const DIAS = { Semanal: 7, Mensual: 365.25 / 12, Anual: 365.25 };
const periodoDe = (s) => (s.props.periodo in DIAS ? s.props.periodo : "Mensual");
const precio = (s) => Number(s.props.precio) || 0;
const alMes = (s) => precio(s) * DIAS.Mensual / DIAS[periodoDe(s)];

let subs = null, gastos = [], ajustes = {};
// El día desde el que se cuentan sus cobros: su «Fecha de cobro» o, si no la tiene, su último gasto que la nombra.
function anclaDe(s) {
  if (s.props.fecha_cobro) return dia(s.props.fecha_cobro);
  const palabra = sinTildes(s.titulo).split(/\s+/)[0];
  return gastos.filter((g) => sinTildes(g.titulo).includes(palabra)).reduce((m, g) => (!m || g.dia > m ? g.dia : m), null);
}
function cobrosEntre(s, desde, hasta) {
  const a = anclaDe(s), per = periodoDe(s), lista = [];
  if (!a) return lista;
  if (per === "Semanal") {
    for (let d = sumarDias(a, Math.ceil(diasEntre(a, desde) / 7) * 7); d <= hasta; d = sumarDias(d, 7)) lista.push(d);
    return lista;
  }
  const n = Number(a.slice(8));
  for (let m = desde.slice(0, 8) + "01"; m <= hasta; m = mesSiguiente(m)) {
    if (per === "Anual" && m.slice(5, 7) !== a.slice(5, 7)) continue;
    const d = m.slice(0, 8) + String(Math.min(n, ultimoDia(m))).padStart(2, "0");
    if (d >= desde && d <= hasta) lista.push(d);
  }
  return lista;
}

const POR = { Semanal: "a la semana", Mensual: "al mes", Anual: "al año" };
// El último gasto que la nombra.
function ultimoCobro(s) {
  const palabra = sinTildes(s.titulo).split(/\s+/)[0];
  return gastos.filter((g) => sinTildes(g.titulo).includes(palabra)).reduce((m, g) => (!m || g.dia >= m.dia ? g : m), null);
}
function cuandoCobra(s) {
  const a = anclaDe(s), per = periodoDe(s);
  if (!a) return per;
  const f = new Date(a + "T12:00");
  if (per === "Semanal") return "cada " + f.toLocaleDateString("es-CL", { weekday: "long" });
  return per === "Anual" ? `el ${Number(a.slice(8))} de ${f.toLocaleDateString("es-CL", { month: "long" })} de cada año` : `el ${Number(a.slice(8))} de cada mes`;
}

const CSS = `
.todo{--c:light-dark(#7c3aed,color-mix(in oklch,#7c3aed 55%,#fff))}
.nueva{display:flex;justify-content:flex-end}
ul{list-style:none;margin:0;padding:0}
li{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:4px 12px;padding:10px 0;border-top:1px solid var(--linea)}
.letra{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:var(--radio-s);background:color-mix(in srgb,var(--c) 16%,transparent);color:var(--c);font-weight:600;font-size:var(--letra-l);letter-spacing:var(--interletra-titulo)}
.dato{display:grid;min-width:0}
.dato b{font-size:var(--letra-m);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
small{color:var(--suave);font-size:var(--letra-xs)}
small::first-letter{text-transform:uppercase}
.lado{display:grid;justify-items:end;gap:2px}
.monto{font-variant-numeric:tabular-nums}
button{border:0;background:none;padding:0;color:var(--acento);font-size:var(--letra-s);text-decoration:underline;cursor:pointer}
.nada,.aviso{margin:0;color:var(--suave);font-size:var(--letra-s)}
.aviso{margin-top:var(--espacio-2);color:var(--alerta)}`;

let aviso = "";
function dibujar() {
  const lista = subs.filter((s) => s.props.activa !== false).sort((a, b) => (ajustes.orden === "Nombre" && a.titulo.localeCompare(b.titulo, "es")) || alMes(b) - alMes(a));
  const fila = (s) => {
    const u = ultimoCobro(s), detalle = [cuandoCobra(s), u && Math.round(u.valor ?? 0) !== precio(s) ? `el último cobro fue ${plata(u.valor ?? 0)}` : ""].filter(Boolean).join(" · ");
    return `<li data-cosa="${s.ref}" data-clave="${s.ref}"><span class="letra">${limpio(s.titulo.trim()[0]?.toUpperCase() ?? "?")}</span>
      <span class="dato"><b>${limpio(s.titulo)}</b><small>${limpio(detalle)}</small></span>
      <span class="lado"><b class="monto" title="${POR[periodoDe(s)]}">${plata(precio(s))}</b><button data-formulario="${s.ref}">Editar</button>
      ${s.compartido ? "<small>Compartida</small>" : `<button data-accion="pausar" data-valor="${s.ref}">Pausar</button>`}</span></li>`;
  };
  centro.dibujar(`<div class="todo"><div class="nueva"><button data-formulario="nuevo:suscripcion">+ Suscripción</button></div>
    ${lista.length ? `<ul>${lista.map(fila).join("")}</ul>` : `<p class="nada">No tienes suscripciones activas.</p>`}
    ${aviso ? `<p class="aviso">${limpio(aviso)}</p>` : ""}</div>`, CSS);
}
async function leer() {
  ajustes = await centro.ajustes();
  if (subs) dibujar(); // lo ya leído, con lo recién elegido
  [subs, gastos] = await Promise.all([centro.leer("nodos:suscripcion"), centro.leer("registros:gasto")]);
  dibujar();
}
centro.alTocar(async (accion, ref) => {
  if (accion !== "pausar") return;
  aviso = "";
  try { await centro.cambiar("suscripcion", ref, { props: { activa: false } }); await leer(); }
  catch (e) { aviso = e.message; dibujar(); }
});
centro.alCambiar(() => leer().catch(() => {}));
await leer();
