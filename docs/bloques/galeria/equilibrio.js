// «equilibrio», como bloque programado. De dónde vienen las calorías del día contra lo recomendado. Antes equilibrio, en salud.js.
const hoyTexto = () => new Date().toLocaleDateString("sv-SE");
const sumarDias = (t, n) => { const d = new Date(t + "T12:00:00"); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv-SE"); };
const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);
const numero = (x, dec = 0) => Number(x).toLocaleString("es-CL", { maximumFractionDigits: dec });
const CSS_BASE = `
b{font-weight:600}
h3,h4{margin:0}
.todo{--c:var(--bloque,var(--acento));--entreno:var(--c);--habitos:var(--c);--linea-salud:color-mix(in srgb,var(--texto) 8%,transparent);display:flex;flex-direction:column}
button{min-height:var(--alto-control);padding:6px 12px;border-radius:var(--radio-s);font:500 var(--letra-m) var(--sans,system-ui);letter-spacing:inherit;cursor:pointer;border:1px solid var(--borde);background:transparent;color:inherit}
button:disabled{opacity:.45;pointer-events:none}
input,select{font:inherit;color:inherit;letter-spacing:inherit}
input[type=checkbox]{accent-color:var(--c)}
:focus-visible{outline:2px solid var(--acento);outline-offset:2px}
.principal{background:var(--c);border-color:var(--c);color:var(--sobre-acento);font-weight:600}
@supports (color:oklch(from red l c h)){.principal{color:oklch(from var(--c) clamp(0,(0.68 - l) * 1000,1) 0 0)}}
.enlace{min-height:0;border:0;padding:0;background:none;color:var(--acento);font-size:var(--letra-s);text-decoration:underline}
.vacio{margin:0;color:var(--suave);font-size:var(--letra-s);text-wrap:pretty}
.icono{width:18px;height:18px;fill:currentColor}
.insignia{display:inline-flex;align-items:center;justify-content:center;flex:none;width:34px;height:34px;border-radius:var(--radio-s);background:color-mix(in srgb,var(--c) 16%,transparent);color:var(--c)}
.aviso-salud{display:flex;gap:10px;align-items:flex-start;margin:0;padding:10px 14px;border-radius:var(--radio-m);background:var(--alerta-suave);color:var(--alerta);font-size:var(--letra-s);line-height:1.45}
.aviso-salud .icono{width:18px;height:18px;flex:none;margin-top:1px}`;
// Las mismas cuentas que js/salud.js: los gramos (por porciones, con el peso de la porción) y lo que aporta cada cosa.
const gramos = (r, a) => (/porci|unidad/i.test(r.unidad ?? "") ? Number(r.valor) * (a.props?.porcion_g ?? 100) : Number(r.valor));
let cosas = new Map(), comidas = [];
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
let dia = hoyTexto(), metas = null;
// Lo que comiste entre dos días y los alimentos a los que apunta. El día y las metas los comparte la web entre los bloques.
async function traer(dias = 1) {
  ({ dia, metas } = await centro.dieta());
  cosas = new Map([...(await centro.leer("nodos:alimento")), ...(await centro.leer("nodos:receta"))].map((n) => [n.ref, n]));
  comidas = await centro.leer("registros:comida", { desde: sumarDias(dia, 1 - dias), hasta: dia });
}
const barra = (frac, color, pasada) => `<span class="barra-dieta${pasada ? " pasada" : ""}" style="--c:${color}"><i style="width:${Math.min(100, frac * 100)}%"></i></span>`;
const COLOR = { proteina: "#c2410c", carbos: "#2563eb", grasa: "#a16207" };
const CSS = CSS_BASE + `
.todo{gap:12px}
.barra-dieta{display:block;height:10px;border-radius:var(--radio-xs);overflow:hidden;background:color-mix(in srgb,var(--c) 16%,transparent)}
.barra-dieta i{display:block;height:100%;border-radius:var(--radio-xs);background:var(--c)}
.barra-dieta.pasada i{background:var(--alerta)}
.nutriente{display:grid;gap:5px}
.nutriente>div{display:flex;align-items:center;gap:8px;font-size:var(--letra-m)}
.nutriente>div i{width:10px;height:10px;border-radius:var(--radio-2xs);background:var(--c)}
.nutriente>div span{flex:1;font-weight:500}
.nutriente>div b{font-variant-numeric:tabular-nums}
.nutriente>div b.pasada{color:var(--alerta)}
.nutriente>div small,.nutriente>small{color:var(--suave);font-size:var(--letra-xs)}
.nutriente .barra-dieta{height:8px}`;
function dibujar() {
  const t = comidaDe(dia), m = metas;
  const filas = [["carbos", "Carbohidratos", 4], ["grasa", "Grasa", 9], ["proteina", "Proteína", 4]];
  const total = filas.reduce((s, [k, , f]) => s + t[k] * f, 0);
  const pct = (k, f, x = t) => Math.round(x[k] * f / ((x === t ? total : m.kcal) || 1) * 100);
  const lejos = filas.map(([k, n, f]) => [n, pct(k, f) - pct(k, f, m)]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
  centro.titulo?.({ lado: !total ? [] : [Math.abs(lejos[1]) < 10 ? { texto: "equilibrado", aviso: true, bien: true }
    : { texto: (lejos[1] > 0 ? "mucha " : "poca ") + lejos[0].toLowerCase().replace("carbohidratos", "carbohidrato"), aviso: true }] });
  // Pasarse de la meta solo es malo en grasa y carbohidratos: más proteína no es problema para ganar músculo.
  centro.dibujar(`<div class="todo">${filas.map(([k, nombre, f]) => {
    const pasada = k !== "proteina" && t[k] > m[k] * 1.1;
    return `<div class="nutriente" style="--c:${COLOR[k]}"><div><i></i><span>${nombre}</span><b class="${pasada ? "pasada" : ""}">${numero(t[k])} g</b><small> / ${numero(m[k])} g</small></div>${barra(t[k] / (m[k] || 1), COLOR[k], pasada)}<small>${total ? pct(k, f) : 0}% de las calorías · recomendado ${pct(k, f, m)}%</small></div>`;
  }).join("")}</div>`, CSS);
}
async function pintar() { await traer(); dibujar(); }
// Un repintado a la vez; lo que cambie mientras tanto se pinta después. Si algo no se pudo leer, se reintenta.
let pintando = false, falta = false;
async function repintar() {
  falta = true;
  if (pintando) return;
  pintando = true;
  while (falta) {
    falta = false;
    try { await pintar(); } catch {
      centro.dibujar(`<p class="vacio">Cargando…</p>`, CSS_BASE);
      await new Promise((ok) => setTimeout(ok, 8000));
      falta = true;
    }
  }
  pintando = false;
}
centro.alCambiar(repintar);
await repintar();
