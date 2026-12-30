// Resumen: cuántas cosas hay adentro, cuánto va hecho y de qué son.
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const CSS = `
.r{display:flex;flex-wrap:wrap;gap:var(--espacio-5);align-items:flex-start}
.n b{display:block;font-size:var(--letra-3xl);font-weight:600;font-variant-numeric:tabular-nums;line-height:1.1}
.n span{font-size:var(--letra-s);color:var(--suave)}
ul{flex:1 1 220px;margin:0;padding:0;list-style:none}
li{display:grid;grid-template-columns:minmax(0,9em) minmax(0,1fr) 3em;gap:var(--espacio-2);align-items:center;min-height:26px;font-size:var(--letra-s)}
li span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
li i{display:block;height:8px;border-radius:var(--pildora)}
li em{text-align:right;font-style:normal;color:var(--suave);font-variant-numeric:tabular-nums}
.nada{margin:0;color:var(--suave)}`;
async function pintar() {
  const c = await centro.carpeta(), grupos = c?.grupos ?? [], cosas = grupos.flatMap((g) => g.cosas);
  if (!cosas.length) return centro.dibujar('<p class="nada">Nada todavía.</p>', CSS);
  const conEstado = cosas.filter((x) => x.conEstado), hechas = conEstado.filter((x) => x.estado === "Hecho").length;
  const mayor = Math.max(...grupos.map((g) => g.cosas.length));
  centro.dibujar(`<div class="r"><div class="n"><b>${cosas.length}</b><span>${cosas.length === 1 ? "cosa" : "cosas"}</span></div>${
    conEstado.length ? `<div class="n"><b>${Math.round((100 * hechas) / conEstado.length)} %</b><span>hecho · ${hechas} de ${conEstado.length}</span></div>` : ""
  }<ul>${grupos.map((g) => `<li><span>${limpio(g.nombre)}</span><div><i style="width:${(100 * g.cosas.length) / mayor}%;background:${limpio(g.cosas[0].color)}"></i></div><em>${g.cosas.length}</em></li>`).join("")}</ul></div>`, CSS);
}
centro.alCambiar(() => pintar().catch(() => {}));
await pintar();
