// «Lo que entró y salió» de Finanzas, como bloque programado (antes entraSale, en finanzas.js, que sigue ahí). Lo que entró,
// lo que salió y lo que apartaste en el período elegido arriba. Solo lee.
const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const plata = (x) => (x < 0 ? "−$" : "$") + Math.round(Math.abs(x)).toLocaleString("es-CL");
const sumarDias = (t, n) => { const d = new Date(t + "T12:00:00"); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv-SE"); };
const sumar = (filas) => filas.reduce((t, r) => t + (Number(r.valor) || 0), 0);

// Sin período (la vista previa de la galería): esta semana.
function semanaDeHoy() {
  const hoy = new Date().toLocaleDateString("sv-SE"), desde = sumarDias(hoy, -((new Date(hoy + "T12:00").getDay() + 6) % 7));
  return { tipo: "semana", desde, hasta: sumarDias(desde, 6), actual: true };
}
function nombre(p) {
  if (p.tipo === "ano") return p.actual ? "Este año" : p.desde.slice(0, 4);
  const mes = (d) => new Date(d + "T12:00").toLocaleDateString("es-CL", { month: "long" });
  if (p.tipo === "mes") {
    if (p.actual) return "Este mes";
    const m = mes(p.desde);
    return m[0].toUpperCase() + m.slice(1) + (p.desde.slice(0, 4) !== new Date().toLocaleDateString("sv-SE").slice(0, 4) ? " " + p.desde.slice(0, 4) : "");
  }
  return p.actual ? "Esta semana" : `${Number(p.desde.slice(8))}${mes(p.desde) === mes(p.hasta) ? "" : " de " + mes(p.desde)} al ${Number(p.hasta.slice(8))} de ${mes(p.hasta)}`;
}
const enEl = (p) => ({ semana: (p.actual ? "esta" : "esa") + " semana", mes: (p.actual ? "este" : "ese") + " mes", ano: (p.actual ? "este" : "ese") + " año" })[p.tipo];

const CSS = `
.todo{--c:light-dark(#0d9488,color-mix(in oklch,#0d9488 55%,#fff));display:flex;flex-direction:column;gap:10px}
.cual{margin:0;color:var(--suave);font-size:var(--letra-s)}
.fila{display:grid;grid-template-columns:68px minmax(0,1fr) auto;align-items:center;gap:10px;font-size:var(--letra-s)}
.fila span:first-child{color:var(--suave)}
.fila b{font-variant-numeric:tabular-nums;min-width:84px;text-align:right}
.barra{display:block;height:10px;border-radius:var(--radio-xs);overflow:hidden;background:color-mix(in srgb,var(--c) 16%,transparent)}
.barra i{display:block;height:100%;border-radius:var(--radio-xs);background:var(--c)}
.frase{margin:0;padding:9px 12px;border-radius:var(--radio-s);font-size:var(--letra-s);background:color-mix(in srgb,var(--c) 16%,transparent)}
.frase.mal{background:var(--alerta-suave,color-mix(in srgb,var(--alerta) 14%,transparent))}`;

async function pintar() {
  const p = centro.periodo ? await centro.periodo().catch((e) => { if (/permiso/.test(e.message)) return semanaDeHoy(); throw e; }) : semanaDeHoy(), entre = { desde: p.desde, hasta: p.hasta };
  const [ingresos, gastos, pasadas, cuentas] = await Promise.all([centro.leer("registros:ingreso", entre), centro.leer("registros:gasto", entre), centro.leer("registros:transferencia", entre), centro.leer("nodos:cuenta")]);
  const ahorro = new Set(cuentas.filter((x) => /ahorro|inversi/i.test(x.titulo)).map((x) => x.titulo)); // las archivadas no cuentan
  const entro = sumar(ingresos), salio = sumar(gastos), aparte = sumar(pasadas.filter((r) => ahorro.has(r.otra)));
  const mayor = Math.max(entro, salio, aparte, 1), queda = entro - salio;
  const fila = (que, x) => `<div class="fila"><span>${que}</span><span class="barra"><i style="width:${Math.min(100, x / mayor * 100)}%"></i></span><b>${plata(x)}</b></div>`;
  const frase = !entro && !salio ? `Nada anotado ${enEl(p)}.`
    : queda >= 0 ? `Te quedaron ${plata(queda)}` + (entro ? ` (el ${Math.round(queda / entro * 100)}% de lo que entró)` : "") + "."
    : `Salió ${plata(-queda)} más de lo que entró.`;
  centro.dibujar(`<div class="todo"><p class="cual">${limpio(nombre(p) + (p.actual ? " hasta hoy" : ""))}</p>
    ${fila("Entró", entro)}${fila("Salió", salio)}${aparte ? fila("Apartaste", aparte) : ""}<p class="frase${queda < 0 ? " mal" : ""}">${frase}</p></div>`, CSS);
}
// Un repintado a la vez; lo que cambie mientras tanto se pinta después. Si la web frena los pedidos, se reintenta: nunca
// queda a la vista un período que ya no es el elegido.
let pintando = false, falta = false;
async function repintar() {
  falta = true;
  if (pintando) return;
  pintando = true;
  while (falta) {
    falta = false;
    try { await pintar(); } catch {
      centro.dibujar(`<p class="cual">Cargando…</p>`, CSS);
      await new Promise((ok) => setTimeout(ok, 8000));
      falta = true;
    }
  }
  pintando = false;
}
centro.alCambiar(repintar);
await repintar();
