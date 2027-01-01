// «Dieta» de Salud hoy, como bloque programado (antes dietaHoy, en salud.js, que sigue ahí): las calorías y los nutrientes de hoy contra tus metas y cada comida.
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const hoyTexto = () => new Date().toLocaleDateString("sv-SE");
const sumarDias = (t, n) => { const d = new Date(t + "T12:00:00"); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv-SE"); };
const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);
const numero = (x, dec = 0) => Number(x).toLocaleString("es-CL", { maximumFractionDigits: dec });
let cosas = new Map(), comidas = [], metas = null;
// Las mismas cuentas que js/salud.js: los gramos (por porciones, con el peso de la porción) y lo que aporta cada cosa.
const gramos = (r, a) => (/porci|unidad/i.test(r.unidad ?? "") ? Number(r.valor) * (a.props?.porcion_g ?? 100) : Number(r.valor));
const comidasDe = (d) => comidas.filter((r) => r.dia === d).map((r) => {
  const a = cosas.get(r.ref), p = a?.props ?? {}, g = a ? gramos(r, a) : 0, x = g / 100;
  return { r, a, g, momento: r.momento ?? null,
    kcal: x * (p.kcal_100g ?? 0), proteina: x * (p.prot_100g ?? 0), carbos: x * (p.carb_100g ?? 0), grasa: x * (p.grasa_100g ?? 0) };
});
function sumar(lista) {
  const t = { kcal: 0, proteina: 0, carbos: 0, grasa: 0, cuantas: lista.length };
  for (const x of lista) for (const k of ["kcal", "proteina", "carbos", "grasa"]) t[k] += x[k];
  return t;
}
const comidaDe = (d) => sumar(comidasDe(d));
// Cuánto llevas de cada nutriente contra su meta, en barras.
const macros = (t, m) => `<div class="macros-hoy">${[["proteina", "Proteína"], ["carbos", "Carbohidratos"], ["grasa", "Grasa"]].map(([k, nombre]) =>
  `<div class="macro-hoy"><span><span>${nombre}</span><b>${numero(t[k])}</b><small> / ${numero(m[k])} g</small></span><span class="barra-dieta"><i style="width:${Math.min(100, t[k] / (m[k] || 1) * 100)}%"></i></span></div>`).join("")}</div>`;
const CSS = `
html,body,#bloque{height:100%}
.todo{--c:var(--bloque,var(--acento));--linea-salud:color-mix(in srgb,var(--texto) 8%,transparent);height:100%;display:flex;flex-direction:column;gap:14px}
b{font-weight:600}
.barra-dieta{display:block;border-radius:var(--radio-xs);overflow:hidden;background:color-mix(in srgb,var(--c) 16%,transparent)}
.barra-dieta i{display:block;height:100%;border-radius:var(--radio-xs);background:var(--c)}
.macros-hoy{display:grid;gap:14px}
.macro-hoy{display:grid;gap:6px}
.macro-hoy>span{display:flex;align-items:baseline;gap:4px;font-size:var(--letra-s)}
.macro-hoy>span>span:first-child{flex:1}
.macro-hoy b{font-variant-numeric:tabular-nums}
.macro-hoy small{color:var(--suave);font-size:var(--letra-xs)}
.macro-hoy .barra-dieta{height:7px}
.resumen-dieta{flex:1;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:22px 32px}
.resumen-dieta .macros-hoy{flex:1 1 200px}
.anillo-kcal{position:relative;width:184px;height:184px;display:grid;place-items:center;align-content:center;flex:none}
.anillo-kcal>svg{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg)}
.anillo-kcal circle{fill:none;stroke-width:11;stroke-linecap:round}
.anillo-kcal .pista{stroke:color-mix(in srgb,var(--c) 16%,transparent)}
.anillo-kcal .lleno{stroke:var(--c)}
.anillo-kcal b{font-size:var(--letra-4xl);line-height:1.05;font-variant-numeric:tabular-nums;letter-spacing:var(--interletra-grande)}
.anillo-kcal small{color:var(--suave);font-size:var(--letra-xs)}
.momentos-hoy{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.momento-hoy{display:grid;gap:2px;padding:10px 12px;border-radius:var(--radio-m);border:1px dashed var(--linea-salud)}
.momento-hoy.lleno{border:1px solid transparent;background:color-mix(in srgb,var(--c) 16%,transparent)}
.momento-hoy small{color:var(--suave);font-size:var(--letra-xs)}
.momento-hoy b{font-size:var(--letra-m);font-variant-numeric:tabular-nums;white-space:nowrap}
.momento-hoy:not(.lleno) b{color:var(--suave);font-weight:500}
.pie-resumen{margin:0;font-size:var(--letra-s);color:var(--suave)}
.pie-resumen b{color:var(--texto)}
/* La tarjeta de Dieta no separa sus partes. */
.todo{gap:0}
@media (max-width:520px){.momentos-hoy{grid-template-columns:repeat(2,minmax(0,1fr))}}`;

const MOMENTOS = ["Desayuno", "Almuerzo", "Merienda", "Cena"];
function dibujar() {
  const hoy = hoyTexto(), t = comidaDe(hoy), lista = comidasDe(hoy), quedan = Math.round(metas.kcal - t.kcal);
  const porMomento = MOMENTOS.map((m) => [m, lista.filter((x) => x.momento === m)]), frac = t.kcal / (metas.kcal || 1);
  centro.titulo?.({ lado: [{ texto: `${porMomento.filter(([, xs]) => xs.length).length} de ${MOMENTOS.length} comidas` }] });
  centro.dibujar(`<div class="todo"><div class="resumen-dieta"><div class="anillo-kcal"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" pathLength="100" class="pista"></circle>${
    frac > 0 ? `<circle cx="60" cy="60" r="50" pathLength="100" class="lleno" stroke-dasharray="${Math.min(1, frac) * 100} 100"></circle>` : ""}</svg><b>${numero(t.kcal)}</b><small>de ${numero(metas.kcal)} kcal</small></div>${macros(t, metas)}</div>
    <div class="momentos-hoy">${porMomento.map(([m, xs]) => `<span class="momento-hoy${xs.length ? " lleno" : ""}"><small>${m}</small><b>${xs.length ? numero(sumar(xs).kcal) + " kcal" : "—"}</b></span>`).join("")}</div>
    <p class="pie-resumen"><span>${quedan >= 0 ? "Te quedan " : "Te pasaste por "}<b>${numero(Math.abs(quedan))} kcal</b></span></p></div>`, CSS);
}
async function pintar() {
  const hoy = hoyTexto();
  ({ metas } = await centro.dieta());
  cosas = new Map([...(await centro.leer("nodos:alimento")), ...(await centro.leer("nodos:receta"))].map((n) => [n.ref, n]));
  comidas = await centro.leer("registros:comida", { desde: hoy, hasta: hoy });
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
