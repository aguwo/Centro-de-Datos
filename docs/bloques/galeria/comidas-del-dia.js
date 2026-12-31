// «comidas-del-dia», como bloque programado. Desayuno, almuerzo, merienda y cena del día; su + abre el buscador de alimentos. Antes comidasDia, en salud.js.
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
const TRAZOS = {
  taza: '<path d="M5.5 2.75a.75.75 0 0 0-1.5 0c0 1.27.93 1.92 1.5 2.32l.07.04c.68.48.93.7.93 1.14a.75.75 0 0 0 1.5 0c0-1.27-.93-1.92-1.5-2.32l-.07-.04c-.68-.48-.93-.7-.93-1.14M4.82 8C3.82 8 3 8.82 3 9.82V14a8 8 0 0 0 15.42 3h1.33a3.25 3.25 0 0 0 0-6.5H19v-.68c0-1-.82-1.82-1.82-1.82zm14.93 7.5h-.89q.15-.73.14-1.5v-2h.75a1.75 1.75 0 1 1 0 3.5M8.75 2c.41 0 .75.34.75.75 0 .43.25.66.93 1.14l.06.04c.58.4 1.51 1.05 1.51 2.32a.75.75 0 0 1-1.5 0c0-.43-.25-.66-.93-1.14l-.06-.04C8.93 4.67 8 4.02 8 2.75c0-.41.34-.75.75-.75m4.75.75a.75.75 0 0 0-1.5 0c0 1.27.93 1.92 1.5 2.32l.07.04c.68.48.93.7.93 1.14a.75.75 0 0 0 1.5 0c0-1.27-.93-1.92-1.5-2.32l-.07-.04c-.68-.48-.93-.7-.93-1.14"/>',
  plato: '<path d="M12 2a5.5 5.5 0 0 0-5.14 3.53A13 13 0 0 0 3.56 5h-.84a.75.75 0 0 0-.71.7v.86c.02.51.08 1.23.22 2.03.14.74.35 1.57.7 2.4h-.18a.75.75 0 0 0-.75.75V12a10 10 0 0 0 .46 3h19.08a10 10 0 0 0 .46-3v-.25a.75.75 0 0 0-.75-.75H21v-.12a4.9 4.9 0 0 0-3.67-4.73A5.5 5.5 0 0 0 12 2m0 1.5a4 4 0 0 1 3.72 2.52 4.9 4.9 0 0 0-4.03 2.82 7.6 7.6 0 0 0-3.42-2.8A4 4 0 0 1 12 3.5m7.5 7.38V11h-6.73l-.02-.05v-.07a3.37 3.37 0 1 1 6.75 0m-9.78-2.1c.64.65 1.1 1.42 1.44 2.22h-2.1L7.28 9.22a.75.75 0 1 0-1.06 1.06l.72.72H4.57c-.44-.88-.7-1.81-.86-2.67-.13-.72-.18-1.36-.2-1.82.46.02 1.1.07 1.82.2 1.46.27 3.16.85 4.39 2.07M3.07 16.5a10 10 0 0 0 17.86 0zm9.68-5.55.02.05Z"/>',
  manzana: '<path d="M5.47 3.42A5.2 5.2 0 0 0 6.9 7.3a5.1 5.1 0 0 0-3.66 4.22c-.33 2.35.15 4.75 1.37 6.8l.35.58.04.07 1.42 1.9a3.46 3.46 0 0 0 5.28.34.44.44 0 0 1 .62 0 3.46 3.46 0 0 0 5.28-.34l1.42-1.9.04-.07.35-.59a10.5 10.5 0 0 0 1.37-6.8 5.1 5.1 0 0 0-6.1-4.3l-1.9.4h-.01a9 9 0 0 1 .39-2.34c.29-.87.7-1.4 1.14-1.58a.75.75 0 1 0-.58-1.38c-1.05.44-1.65 1.48-1.98 2.48l-.05.15a5.2 5.2 0 0 0-4.92-2.8c-.7.04-1.25.59-1.29 1.28m2.93 7.81c-.35.07-.67.32-.87.78-.2.48-.27 1.18-.05 2.06a.75.75 0 0 1-1.46.36 4.7 4.7 0 0 1 .13-3A2.7 2.7 0 0 1 8.1 9.75a.75.75 0 1 1 .3 1.47"/>',
  luna: '<path d="M20.03 17a10 10 0 0 1-16.9.68.75.75 0 0 1 .36-1.13c3.77-1.35 5.79-2.91 6.96-5.15 1.23-2.35 1.55-4.93.69-8.46A.75.75 0 0 1 11.9 2 10 10 0 0 1 20.03 17"/>',
  reloj: '<path d="M15.25 13.5h-4a.75.75 0 0 1-.75-.75v-6a.75.75 0 0 1 1.5 0V12h3.25a.75.75 0 0 1 0 1.5M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20"/>',
};
const icono = (n) => `<svg class="icono" viewBox="0 0 24 24" aria-hidden="true">${TRAZOS[n] ?? ""}</svg>`;
const MOMENTOS = [["Desayuno", "taza", "al desayuno"], ["Almuerzo", "plato", "al almuerzo"], ["Merienda", "manzana", "a la merienda"], ["Cena", "luna", "a la cena"]];
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const sinEstimacion = (t) => t.replace(/\s+[—-]\s+estimaci[oó]n.*$/i, "").replace(/\s*\(estimad[oa]\)/i, "");
let abierta = null, agregando = null; // agregando: a qué comida le diste + y cuántas cosas tenía, para abrirla si crece
const CSS = CSS_BASE + `
.momento{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:4px 10px;padding:10px 0;border-top:1px solid var(--linea)}
.cabeza-momento{display:flex;align-items:center;gap:12px;border:0;background:none;padding:0;text-align:left;min-width:0;color:inherit}
.cabeza-momento:disabled{opacity:1}
.cabeza-momento .insignia{width:40px;height:40px;border-radius:var(--radio-m);flex:none}
.cabeza-momento>span:nth-child(2){flex:1;display:grid;min-width:0}
.cabeza-momento b{font-size:var(--letra-m)}
.cabeza-momento small{color:var(--suave);font-size:var(--letra-s)}
.cabeza-momento .kcal{font-size:var(--letra-l);font-variant-numeric:tabular-nums;white-space:nowrap;letter-spacing:var(--interletra-titulo)}
.momento .mas{width:34px;height:34px;min-height:0;padding:0;border:0;border-radius:50%;background:var(--bloque,var(--bien));color:var(--blanco,#fff);font-size:var(--letra-2xl);line-height:1;letter-spacing:var(--interletra-grande)}
.cosas-momento{grid-column:1/-1;list-style:none;margin:4px 0 0 52px;padding:0;display:grid;gap:4px;font-size:var(--letra-s)}
.cosas-momento li{display:flex;align-items:center;gap:10px}
.cosas-momento li span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cosas-momento small{color:var(--suave)}
.cosas-momento b{width:70px;text-align:right;font-weight:500;font-variant-numeric:tabular-nums}
.cosas-momento .quitar{border:0;padding:0 4px;min-height:0;color:var(--suave);opacity:0;font-size:var(--letra-l);background:none;letter-spacing:var(--interletra-titulo)}
.cosas-momento .quitar:focus-visible{opacity:1}
@media (hover:hover){.cosas-momento li:hover .quitar{opacity:1}}
@media (hover:none){.cosas-momento .quitar{opacity:.6}}`;
function dibujar() {
  const lista = comidasDe(dia), sueltas = lista.filter((x) => !MOMENTOS.some(([n]) => n === x.momento));
  const grupos = [...MOMENTOS, ...(sueltas.length ? [["Sin comida asignada", "reloj"]] : [])];
  const deMomento = (n) => (n === "Sin comida asignada" ? sueltas : lista.filter((x) => x.momento === n));
  if (agregando && deMomento(agregando.momento).length > agregando.habia) { abierta = agregando.momento; agregando.habia = deMomento(agregando.momento).length; }
  centro.dibujar(`<div class="todo">${grupos.map(([nombre, ic, alMomento]) => {
    const xs = deMomento(nombre), t = sumar(xs), si = abierta === nombre && xs.length;
    return `<div class="momento${si ? " abierta" : ""}" data-clave="${nombre}"><button class="cabeza-momento" aria-expanded="${!!si}"${xs.length ? "" : " disabled"} data-accion="abrir" data-valor="${nombre}"><span class="insignia">${icono(ic)}</span><span><b>${nombre}</b><small>${xs.length ? plural(xs.length, "alimento", "alimentos") : "sin registro"}</small></span>${xs.length ? `<b class="kcal">${numero(t.kcal)} kcal</b>` : ""}</button>${
      alMomento ? `<button class="mas" aria-label="Agregar ${alMomento}" aria-haspopup="dialog" data-formulario="comer:${nombre}" data-accion="agregar" data-valor="${nombre}">+</button>` : ""}${
      si ? `<ul class="cosas-momento">${[...xs].sort((a, b) => b.kcal - a.kcal).map((x) => `<li data-cosa="${x.r.registro}" data-clave="${x.r.registro}"><span>${limpio(x.a ? sinEstimacion(x.a.titulo) : "(alimento borrado)")}</span><small>${numero(x.g)} g</small><b>${numero(x.kcal)} kcal</b><button class="quitar" aria-label="Borrar ${limpio(x.a?.titulo ?? "")}" data-formulario="borrar-comida:${x.r.registro}">×</button></li>`).join("")}</ul>` : ""}</div>`;
  }).join("")}</div>`, CSS);
}
centro.alTocar((accion, valor) => {
  if (accion === "abrir") abierta = abierta === valor ? null : valor;
  else if (accion === "agregar") agregando = { momento: valor, habia: comidasDe(dia).filter((x) => x.momento === valor).length };
  else return;
  dibujar();
});
async function pintar() {
  const antes = dia;
  await traer();
  if (antes !== dia) agregando = null;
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
      centro.dibujar(`<p class="vacio">Cargando…</p>`, CSS_BASE);
      await new Promise((ok) => setTimeout(ok, 8000));
      falta = true;
    }
  }
  pintando = false;
}
centro.alCambiar(repintar);
await repintar();
