// «calorias-del-dia», como bloque programado. Las calorías del día contra tu meta; ahí se cambia el día y las metas. Antes caloriasDia, en salud.js.
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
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
const barra = (frac, color, pasada) => `<span class="barra-dieta${pasada ? " pasada" : ""}" style="--c:${color}"><i style="width:${Math.min(100, frac * 100)}%"></i></span>`;
const VERDE = "#2f7a4c";
const FILAS = [["kcal", "Calorías", "kcal"], ["proteina", "Proteína", "g"], ["carbos", "Carbohidratos", "g"], ["grasa", "Grasa", "g"]];
let editando = false, campos = {}; // campos: lo que vas escribiendo en las metas
const puestos = {}; // lo dibujado en cada campo queda fijo: redibujar con lo que se escribe borraría lo que vas tecleando
const CSS = CSS_BASE + `
.todo{gap:12px;container-type:inline-size}
.cambiar-dia{display:flex;align-items:center;gap:10px}
.cambiar-dia b{flex:1;font-size:var(--letra-l);text-align:center;letter-spacing:var(--interletra-titulo)}
.cambiar-dia b::first-letter{text-transform:uppercase}
.mover-dia{width:34px;height:34px;min-height:0;padding:0;font-size:var(--letra-xl);display:grid;place-items:center;line-height:1;letter-spacing:var(--interletra-titulo)}
.kcal-grande{display:flex;align-items:baseline;justify-content:center;gap:8px}
.kcal-grande b{font-size:var(--letra-5xl);line-height:1.1;letter-spacing:var(--interletra-grande);font-variant-numeric:tabular-nums}
.kcal-grande span{color:var(--suave);font-size:var(--letra-l);letter-spacing:var(--interletra-titulo)}
.barra-dieta{display:block;height:10px;border-radius:var(--radio-xs);overflow:hidden;background:color-mix(in srgb,var(--c) 16%,transparent)}
.barra-dieta i{display:block;height:100%;border-radius:var(--radio-xs);background:var(--c)}
.barra-dieta.pasada i{background:var(--alerta)}
.barra-dieta{height:14px}
.pie-kcal{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:var(--letra-s);color:var(--suave)}
.pie-kcal b{color:var(--texto);font-variant-numeric:tabular-nums}
.pie-kcal span:last-child b{color:var(--bloque,var(--bien))}
.metas-dieta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 12px;font-size:var(--letra-s)}
.metas-dieta label{display:grid;grid-template-columns:1fr 72px auto;align-items:center;gap:6px;color:var(--suave)}
.metas-dieta button{grid-column:1/-1;justify-self:end}
@container (max-width:370px){.metas-dieta{grid-template-columns:1fr}.kcal-grande b{font-size:var(--letra-4xl)}}`;
// La meta que la web acepta: un número entero de 0 en adelante.
const entero = (x, tope) => Math.min(tope, Math.max(0, Math.round(Number(x) || 0)));
const paraGuardar = () => FILAS.map(([k]) => entero(campos[k] ?? puestos[k], k === "kcal" ? 99999 : 9999)).join(",");
function dibujar() {
  const hoy = hoyTexto(), t = comidaDe(dia), falta = metas.kcal - t.kcal;
  const mover = (n) => `<button class="mover-dia" aria-label="${n < 0 ? "Día anterior" : "Día siguiente"}"${n > 0 && dia >= hoy ? " disabled" : ""} data-formulario="dia:${sumarDias(dia, n)}">${n < 0 ? "‹" : "›"}</button>`;
  let form = "";
  if (editando) {
    for (const [k] of FILAS) puestos[k] ??= metas[k];
    form = `<div class="metas-dieta">${FILAS.map(([k, nombre, u]) => `<label>${nombre}<input type="number" min="0" value="${puestos[k]}" data-campo="${k}" data-enter="guardar-metas">${u}</label>`).join("")}<button class="principal" data-clave="guardar-metas" data-formulario="metas:${paraGuardar()}" data-accion="guardado">Guardar</button></div>`;
  }
  centro.dibujar(`<div class="todo"><div class="cambiar-dia">${mover(-1)}<b>${nombreDelDia(dia)}</b>${mover(1)}</div>
<div class="kcal-grande"><b>${numero(t.kcal)}</b><span>/ ${numero(metas.kcal)} kcal</span></div>
${barra(t.kcal / (metas.kcal || 1), VERDE, t.kcal > metas.kcal * 1.1)}
<div class="pie-kcal"><span>Comidas <b>${numero(t.kcal)}</b></span><span>${falta >= 0 ? "Te quedan " : "Te pasaste por "}<b>${numero(Math.abs(falta))} kcal</b></span></div>
<div class="pie-kcal"><small class="vacio">${metas.sugeridas ? "Metas sugeridas según tu peso." : ""}</small><button class="enlace" data-accion="editar">${editando ? "Cancelar" : "Cambiar metas"}</button></div>
${form}</div>`, CSS);
}
const olvidar = () => { campos = {}; for (const k of Object.keys(puestos)) delete puestos[k]; };
centro.alTocar((accion) => {
  if (accion === "editar") { editando = !editando; olvidar(); }
  else if (accion === "guardado") { editando = false; olvidar(); }
  else return;
  dibujar();
});
centro.alEscribir?.((campo, valor) => { campos[campo] = valor; dibujar(); });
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
