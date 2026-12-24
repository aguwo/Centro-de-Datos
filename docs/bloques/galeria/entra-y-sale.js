// Galería (paso 343): lo que entró y lo que salió en los últimos seis meses. Solo lee.
const plata = (n) => (n < 0 ? "−$" : "$") + Math.abs(Math.round(n)).toLocaleString("es-CL");
const corto = (m) => new Date(m + "-15T12:00:00Z").toLocaleDateString("es-CL", { month: "short", timeZone: "UTC" }).replace(".", "");

const CSS = `
.arriba{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 var(--espacio-2);margin-bottom:var(--espacio-4)}
.arriba b{font-size:var(--letra-3xl);font-weight:600;line-height:1.2;font-variant-numeric:tabular-nums}
.arriba b.mal{color:var(--alerta)}
.arriba span,.pie{color:var(--suave)}
.meses{display:flex;gap:var(--espacio-2);height:140px;border-bottom:1px solid var(--linea)}
.par{flex:1;display:flex;align-items:flex-end;justify-content:center;gap:2px;height:100%}
.par i{width:40%;max-width:22px;border-radius:var(--radio-2xs) var(--radio-2xs) 0 0;background:var(--bien)}
.par i + i{background:var(--acento)}
.eje{display:flex;gap:var(--espacio-2);font-size:var(--letra-xs);color:var(--suave)}
.eje span{flex:1;text-align:center}
.pie{display:flex;gap:var(--espacio-4);margin:var(--espacio-3) 0 0;font-size:var(--letra-s)}
.pie span::before{content:"";display:inline-block;width:10px;height:10px;margin-right:var(--espacio-1);border-radius:var(--radio-2xs);background:var(--bien)}
.pie span + span::before{background:var(--acento)}
.nada{margin:0;color:var(--suave)}`;

async function pintar() {
  const hoy = new Date().toLocaleDateString("sv-SE"), meses = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(hoy.slice(0, 7) + "-15T12:00:00Z"); d.setUTCMonth(d.getUTCMonth() - i); meses.push(d.toISOString().slice(0, 7)); }
  const desde = meses[0] + "-01";
  const [ingresos, gastos] = await Promise.all([centro.leer("registros:ingreso", { desde }), centro.leer("registros:gasto", { desde })]);
  if (!ingresos.length && !gastos.length) return centro.dibujar('<p class="nada">Cuando anotes ingresos o gastos, aquí verás cómo van mes a mes.</p>', CSS);
  const de = (xs, m) => xs.filter((x) => x.dia.startsWith(m)).reduce((s, x) => s + (x.valor ?? 0), 0);
  const datos = meses.map((m) => ({ m, entra: de(ingresos, m), sale: de(gastos, m) }));
  const tope = Math.max(1, ...datos.flatMap((d) => [d.entra, d.sale])), este = datos.at(-1), queda = este.entra - este.sale;
  const alto = (v) => Math.max(0, v / tope * 100).toFixed(1);
  centro.dibujar(`
    <div class="arriba"><b class="${queda < 0 ? "mal" : ""}">${plata(queda)}</b><span>${queda < 0 ? "has gastado más de lo que entró" : "te queda"} este mes</span></div>
    <div class="meses" role="img" aria-label="${datos.map((d) => `${corto(d.m)}: entró ${plata(d.entra)}, salió ${plata(d.sale)}`).join("; ")}">${datos.map((d) => `<div class="par" title="Entró ${plata(d.entra)}, salió ${plata(d.sale)}"><i style="height:${alto(d.entra)}%"></i><i style="height:${alto(d.sale)}%"></i></div>`).join("")}</div>
    <div class="eje" aria-hidden="true">${datos.map((d) => `<span>${corto(d.m)}</span>`).join("")}</div>
    <p class="pie"><span>Entró</span><span>Salió</span></p>`, CSS);
}
centro.alCambiar(() => pintar().catch(() => {}));
await pintar();
