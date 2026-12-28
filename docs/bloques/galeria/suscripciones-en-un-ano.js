// «En un año» de Finanzas, como bloque programado (antes enUnAno, en finanzas.js, que sigue ahí).
// Lo que se va en un año si nada cambia y qué parte es de cada una. Solo lee tus suscripciones.
const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const plata = (x) => (x < 0 ? "−$" : "$") + Math.round(Math.abs(x)).toLocaleString("es-CL");
const DIAS = { Semanal: 7, Mensual: 365.25 / 12, Anual: 365.25 };
const periodoDe = (s) => (s.props.periodo in DIAS ? s.props.periodo : "Mensual");
const precio = (s) => Number(s.props.precio) || 0;
const alMes = (s) => precio(s) * DIAS.Mensual / DIAS[periodoDe(s)];
const TONOS = [100, 70, 45, 28, 16]; // de la más cara a la más barata, el color cada vez más suave

const CSS = `
.todo{--c:light-dark(#7c3aed,color-mix(in oklch,#7c3aed 55%,#fff));display:flex;flex-direction:column;gap:14px}
.grande{display:flex;align-items:baseline;gap:8px}
.grande b{font-size:var(--letra-5xl);line-height:1.1;letter-spacing:var(--interletra-grande);font-variant-numeric:tabular-nums}
.grande span{color:var(--suave);font-size:var(--letra-l);letter-spacing:var(--interletra-titulo)}
.partes{display:flex;height:16px;border-radius:var(--radio-s);overflow:hidden;gap:2px}
.partes span,.leyenda i{background:color-mix(in srgb,var(--c) var(--tono),transparent)}
.leyenda{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:var(--letra-s);color:var(--suave)}
.leyenda span{display:flex;align-items:center;gap:6px}
.leyenda i{width:10px;height:10px;border-radius:var(--radio-2xs)}
.nada{margin:0;color:var(--suave);font-size:var(--letra-s)}
@media (max-width:370px){.grande b{font-size:var(--letra-4xl)}}`;

async function pintar() {
  const lista = (await centro.leer("nodos:suscripcion")).filter((s) => s.props.activa !== false).sort((a, b) => alMes(b) - alMes(a));
  const total = lista.reduce((t, s) => t + alMes(s), 0) * 12;
  if (!lista.length || !total) return centro.dibujar(`<p class="nada">${lista.length ? "Ponle «Precio» a tus suscripciones para verlas aquí." : "Sin suscripciones activas."}</p>`, CSS);
  const tono = (i) => `--tono:${TONOS[Math.min(i, TONOS.length - 1)]}%`;
  centro.dibujar(`<div class="todo">
    <div class="grande"><b>${plata(total)}</b><span>al año</span></div>
    <div class="partes">${lista.map((s, i) => `<span style="width:${alMes(s) * 12 / total * 100}%;${tono(i)}"></span>`).join("")}</div>
    <div class="leyenda">${lista.map((s, i) => `<span data-cosa="${s.ref}" style="${tono(i)}"><i></i>${limpio(s.titulo)} ${Math.round(alMes(s) * 12 / total * 100)}%</span>`).join("")}</div></div>`, CSS);
}
centro.alCambiar(() => pintar().catch(() => {}));
await pintar();
