// «Macros» de Salud hoy, como bloque programado (antes macrosHoy, en salud.js, que sigue ahí).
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
.macro-hoy .barra-dieta{height:7px}`;

function dibujar() { centro.dibujar(`<div class="todo">${macros(comidaDe(hoyTexto()), metas)}</div>`, CSS); }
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
