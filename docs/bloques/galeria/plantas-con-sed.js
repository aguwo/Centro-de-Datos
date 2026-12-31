// «plantas», como bloque programado: las que ya toca regar y las que regaste hoy. Antes plantasConSed, en plantas.js.
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const hoyTexto = () => new Date().toLocaleDateString("sv-SE");
const mas = (d, n) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const CSS = `
.plantas{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:2px 12px}
.planta{display:flex;align-items:center;gap:10px;padding:5px 0;border:0;background:none;color:inherit;font:inherit;font-size:var(--letra-s);text-align:left;cursor:pointer;letter-spacing:inherit}
.check{width:18px;height:18px;flex:none;border-radius:50%;display:grid;place-items:center;color:var(--blanco);border:1.5px solid var(--tenue);transition:transform var(--rapido)}
.check svg{width:13px;height:13px;fill:currentColor}
@media (hover:hover){.planta:hover .check{transform:scale(1.1)}}
.hecho .check{background:var(--bloque,#16a34a);border-color:var(--bloque,#16a34a)}
.hecho>span:nth-child(2){color:var(--suave);text-decoration:line-through}
.vacio{margin:0;color:var(--suave);font-size:var(--letra-s)}`;
const SI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8.5 16.59-3.8-3.8a1 1 0 0 0-1.4 1.42l4.5 4.5a1 1 0 0 0 1.4 0l11-11a1 1 0 0 0-1.4-1.42z"/></svg>';

async function pintar() {
  const hoy = hoyTexto();
  const [plantas, riegos] = await Promise.all([centro.leer("nodos:planta"), centro.leer("registros:riego")]);
  // Las vivas que dicen cuánto aguantan sin agua (las muertas o por comprar no cuentan).
  const vivas = plantas.filter((p) => p.props?.aguanta_dias && !["Q.E.P.D.", "Por comprar"].includes(p.props.salud));
  const lista = vivas.map((p) => {
    const suyos = riegos.filter((r) => r.ref === p.ref), ultimo = suyos.at(-1)?.dia;
    return { p, deHoy: suyos.some((r) => r.dia === hoy), toca: ultimo ? mas(ultimo, p.props.aguanta_dias) : "" };
  }).filter((x) => x.deHoy || x.toca <= hoy).sort((a, b) => a.toca.localeCompare(b.toca));
  centro.titulo?.({ lado: vivas.length ? [{ texto: `${lista.filter((x) => !x.deHoy).length} de ${vivas.length}` }] : [] });
  centro.dibujar(lista.length ? `<div class="plantas">${lista.map(({ p, deHoy }) =>
    `<button type="button" class="planta${deHoy ? " hecho" : ""}" aria-pressed="${deHoy}" data-clave="${p.ref}" data-cosa="${p.ref}" data-formulario="riego:${p.ref}"><span class="check">${deHoy ? SI : ""}</span><span>${limpio(p.titulo)}</span></button>`).join("")}</div>`
    : `<p class="vacio">Todas tus plantas están bien regadas.</p>`, CSS);
}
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
