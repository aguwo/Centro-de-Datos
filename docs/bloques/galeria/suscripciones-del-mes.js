// Paso 360: «Suscripciones este mes» de Finanzas, como bloque programado (antes esteMes, en finanzas.js, que sigue ahí).
// Lo que se va al mes, el calendario con los días de cobro y cuál viene. Solo lee tus suscripciones y tus gastos.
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

const CSS = `
/* El color de Suscripciones, aclarado en oscuro como en el resto de la web. */
.todo{--c:light-dark(#7c3aed,color-mix(in oklch,#7c3aed 55%,#fff));display:flex;flex-direction:column;gap:14px}
.grande{display:flex;align-items:baseline;justify-content:center;gap:8px}
.grande b{font-size:var(--letra-5xl);line-height:1.1;letter-spacing:var(--interletra-grande);font-variant-numeric:tabular-nums}
.grande span{color:var(--suave);font-size:var(--letra-l);letter-spacing:var(--interletra-titulo)}
.mes{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;text-align:center}
.mes small{font-size:var(--letra-2xs);color:var(--suave)}
.mes span{height:32px;display:grid;place-items:center;border-radius:var(--radio-s);font-size:var(--letra-s);color:var(--suave);font-variant-numeric:tabular-nums}
.mes .cobrado{background:color-mix(in srgb,var(--c) 16%,transparent);color:var(--texto);font-weight:600}
.mes .cobro{background:var(--c);color:#fff;font-weight:600}
.mes .es-hoy{outline:1.5px solid var(--texto);color:var(--texto);font-weight:600}
.mes .cobro.es-hoy{color:var(--texto)}
.frase{margin:0;padding:9px 12px;border-radius:var(--radio-s);font-size:var(--letra-s);background:color-mix(in srgb,var(--c) 16%,transparent)}
.nada{margin:0;color:var(--suave);font-size:var(--letra-s)}
@media (max-width:370px){.grande b{font-size:var(--letra-4xl)}}`;

function dibujar() {
  const hoy = hoyTexto(), inicio = hoy.slice(0, 8) + "01", fin = sumarDias(mesSiguiente(inicio), -1);
  const lista = subs.filter((s) => s.props.activa !== false), total = lista.reduce((t, s) => t + alMes(s), 0);
  const cobros = new Map(); // día -> las que cobran ese día
  for (const s of lista) for (const d of cobrosEntre(s, inicio, fin)) cobros.set(d, [...(cobros.get(d) ?? []), s]);
  const siguiente = lista.map((s) => [cobrosEntre(s, hoy, sumarDias(hoy, 370))[0], s]).filter(([d]) => d).sort((a, b) => a[0].localeCompare(b[0]))[0];
  const vacios = (new Date(inicio + "T12:00").getDay() + 6) % 7;
  const dias = Array.from({ length: ultimoDia(inicio) }, (_, i) => {
    const d = inicio.slice(0, 8) + String(i + 1).padStart(2, "0"), ss = cobros.get(d);
    const clase = [ss && (d < hoy ? "cobrado" : "cobro"), d === hoy && "es-hoy"].filter(Boolean).join(" ");
    return `<span class="${clase}" title="${ss ? limpio(ss.map((s) => s.titulo).join(", ")) : ""}">${i + 1}</span>`;
  }).join("");
  let frase = `<p class="nada">${lista.length ? "Ponle «Fecha de cobro» a tus suscripciones (o anota su cobro como gasto) para ver aquí sus días." : "Sin suscripciones activas."}</p>`;
  if (siguiente) {
    const [d, s] = siguiente, f = new Date(d + "T12:00");
    const mes = d.slice(0, 7) === hoy.slice(0, 7) ? "" : " de " + f.toLocaleDateString("es-CL", { month: "long" }).toLowerCase();
    frase = `<p class="frase">El próximo cobro es ${limpio(s.titulo)}, el ${f.toLocaleDateString("es-CL", { weekday: "short", day: "numeric" })}${mes}: unos ${plata(precio(s))}.</p>`;
  }
  centro.dibujar(`<div class="todo">
    <div class="grande"><b>${plata(total)}</b><span>al mes · unos ${plata(total * 12 / 52)} por semana</span></div>
    <div class="mes" role="img" aria-label="Días de cobro de este mes">${["L", "M", "M", "J", "V", "S", "D"].map((x) => `<small>${x}</small>`).join("")}${"<span></span>".repeat(vacios)}${dias}</div>
    ${frase}</div>`, CSS);
}

async function leer() {
  [subs, gastos] = await Promise.all([centro.leer("nodos:suscripcion"), centro.leer("registros:gasto")]);
  dibujar();
}
centro.alCambiar(() => leer().catch(() => {}));
await leer();
