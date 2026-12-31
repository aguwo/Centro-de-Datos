// «semana-de-comida», como bloque programado. Las calorías de los 7 días hasta el que miras, contra tu meta. Antes semanaComida, en salud.js.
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
const nombreDelDia = (d) => {
  const f = diasEntre(hoyTexto(), d), largo = new Date(d + "T12:00").toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" });
  return f === 0 ? "Hoy, " + largo : f === -1 ? "Ayer, " + largo : largo;
};
const CSS = CSS_BASE + `
.barras-semana{position:relative;display:flex;align-items:stretch;gap:8px;height:150px}
.barras-semana .linea-meta{position:absolute;left:0;right:0;border-top:2px dashed color-mix(in srgb,var(--bloque,var(--bien)) 55%,transparent);pointer-events:none;z-index:1}
.dia-barra{flex:1;border:0;border-radius:0;padding:0;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:3px;background:none;min-width:0}
.dia-barra i{width:100%;border-radius:var(--radio-xs) var(--radio-xs) 0 0;background:color-mix(in srgb,var(--bloque,var(--bien)) 55%,transparent)}
.dia-barra.elegido i{background:var(--bloque,var(--bien))}
.dia-barra small,.dia-barra span{font-size:var(--letra-2xs);color:var(--suave);white-space:nowrap}
.dia-barra.elegido span{color:var(--texto);font-weight:600}
.dia-barra span::first-letter{text-transform:uppercase}`;
function dibujar() {
  const m = metas, dias = Array.from({ length: 7 }, (_, i) => sumarDias(dia, i - 6));
  const kcal = dias.map((d) => comidaDe(d).kcal), tope = Math.max(m.kcal * 1.4, ...kcal);
  const anotados = kcal.filter((k) => k > 0);
  centro.titulo?.({ lado: anotados.length ? [{ texto: `promedio ${numero(anotados.reduce((s, k) => s + k, 0) / anotados.length)} kcal` }] : [] });
  centro.dibujar(`<div class="todo"><div class="barras-semana"><i class="linea-meta" style="bottom:${m.kcal / tope * 100}%"></i>${dias.map((d, i) =>
    `<button class="dia-barra${d === dia ? " elegido" : ""}" title="${nombreDelDia(d)}: ${numero(kcal[i])} kcal" data-clave="${d}" data-formulario="dia:${d}"><small>${kcal[i] ? numero(kcal[i] / 1000, 1) + "k" : "—"}</small><i style="height:${Math.max(2, kcal[i] / tope * 100)}%"></i><span>${new Date(d + "T12:00").toLocaleDateString("es-CL", { weekday: "narrow" })} ${Number(d.slice(8))}</span></button>`).join("")}</div></div>`, CSS);
}
async function pintar() { await traer(7); dibujar(); }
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
