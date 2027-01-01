// «Próximo cobro» de Finanzas hoy, como bloque programado (antes proximoCobro, en finanzas.js, que sigue ahí).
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

let subs = [], gastos = [];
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

const diaCorto = (d) => new Date(d + "T12:00").toLocaleDateString("es-CL", { weekday: "short", day: "numeric" });

const CSS = `
html,body,#bloque{height:100%}
.todo{--bloque:light-dark(#7c3aed,color-mix(in oklch,#7c3aed 55%,#fff));--bien:var(--bloque);--c:var(--bloque);height:100%;display:flex;flex-direction:column;justify-content:space-between;gap:10px}
b{font-weight:600}
.tope{margin-top:-10px}
.vacio{margin:0;color:var(--suave);font-size:var(--letra-s);text-wrap:pretty}
.pie-kcal{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:var(--letra-s);color:var(--suave)}
.pie-kcal b{color:var(--texto);font-variant-numeric:tabular-nums}
.pie-kcal span:last-child b{color:var(--bien)}
.dato-grande{display:grid;gap:2px}
.dato-grande b{font-size:var(--letra-2xl);letter-spacing:var(--interletra-grande)}
.dato-grande small{color:var(--suave);font-size:var(--letra-s)}
.pie-kcal .monto-color{color:var(--bloque);font-size:var(--letra-2xl);letter-spacing:var(--interletra-grande)}`;

function dibujar() {
  const hoy = hoyTexto(), activas = subs.filter((s) => s.props.activa !== false);
  const prox = activas.map((s) => [cobrosEntre(s, hoy, sumarDias(hoy, 370))[0], s]).filter(([d]) => d).sort((a, b) => a[0].localeCompare(b[0]))[0];
  if (!prox) return centro.dibujar(`<div class="todo"><i class="tope"></i><p class="vacio">${activas.length ? "Aún no sé qué día cobran tus suscripciones." : "Sin suscripciones activas."}</p></div>`, CSS);
  const [d, s] = prox, n = diasEntre(hoy, d);
  centro.dibujar(`<div class="todo"><i class="tope"></i><div class="dato-grande" data-cosa="${s.ref}"><b>${limpio(s.titulo)}</b><small>${diaCorto(d)} · ${n === 0 ? "hoy" : n === 1 ? "mañana" : `en ${n} días`}</small></div>
    <div class="pie-kcal"><b class="monto-color">${plata(precio(s))}</b><span>${plata(activas.reduce((t, x) => t + alMes(x), 0))} al mes</span></div></div>`, CSS);
}
async function pintar() {
  [subs, gastos] = await Promise.all([centro.leer("nodos:suscripcion"), centro.leer("registros:gasto")]);
  dibujar();
}
// Un repintado a la vez; lo que cambie mientras tanto se pinta después. Si algo no se pudo leer, se reintenta.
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
