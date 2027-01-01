// «Ahorro» de Finanzas hoy, como bloque programado (antes metaAhorro, en finanzas.js, que sigue ahí): tu objetivo y cuánto apartar.
const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const plata = (x) => (x < 0 ? "−$" : "$") + Math.round(Math.abs(x)).toLocaleString("es-CL");
const valor = (r) => Number(r.valor) || 0;
const sumar = (lista) => lista.reduce((t, r) => t + valor(r), 0);
const hoyTexto = () => new Date().toLocaleDateString("sv-SE");
const diaDe = (f) => { if (!f) return null; const d = new Date(f); return f.length <= 10 || (d.getUTCHours() === 0 && d.getUTCMinutes() === 0) ? f.slice(0, 10) : d.toLocaleDateString("sv-SE"); };
const enPesos = (o) => /^(clp|\$|pesos?)$/i.test(String(o.props.unidad ?? "").trim());
const vaEn = (o) => Number(o.props.actual ?? o.props.inicio) || 0;
const MES = 365.25 / 12;
const ritmo = (falta, dias) => `${plata(falta / Math.max(1, dias / 7))} por semana` + (dias / MES >= 1 ? ` · ${plata(falta / (dias / MES))} al mes` : "");
const cuantoQueda = (dias) => (dias < 14 ? (dias === 1 ? "1 día" : `${dias} días`) : dias < 61 ? `${Math.ceil(dias / 7)} semanas` : `${Math.round(dias / MES)} meses`);

const CSS = `
html,body,#bloque{height:100%}
.todo{--bloque:light-dark(#d97706,color-mix(in oklch,#d97706 55%,#fff));--bien:var(--bloque);--c:var(--bloque);height:100%;display:flex;flex-direction:column;justify-content:space-between;gap:10px}
b{font-weight:600}
.tope{margin-top:-10px}
.vacio{margin:0;color:var(--suave);font-size:var(--letra-s);text-wrap:pretty}
.pie-kcal{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:var(--letra-s);color:var(--suave)}
.pie-kcal b{color:var(--texto);font-variant-numeric:tabular-nums}
.pie-kcal span:last-child b{color:var(--bien)}
.enlace{min-height:0;border:0;background:none;padding:0;color:var(--acento);font:var(--letra-s) var(--sans,system-ui);letter-spacing:inherit;text-decoration:underline;cursor:pointer}
.monto-grande-chico{font-size:var(--letra-2xl);letter-spacing:var(--interletra-grande)}
.barra-dieta{display:block;height:10px;border-radius:var(--radio-xs);overflow:hidden;background:color-mix(in srgb,var(--c) 16%,transparent)}
.barra-dieta i{display:block;height:100%;border-radius:var(--radio-xs);background:var(--bloque)}`;

let objetivos = [];
function dibujar() {
  const o = objetivos.find((x) => enPesos(x) && x.estado !== "Hecho" && Number(x.props.meta) > 0);
  // En una página el título es el del bloque: el objetivo se nombra al lado. En Finanzas hoy ese lado no se ve (estilos.css).
  centro.titulo?.({ texto: o ? o.titulo : "Ahorro", lado: o ? [{ texto: o.titulo }] : [] });
  if (!o) return centro.dibujar(`<div class="todo"><i class="tope"></i><p class="vacio">Sin objetivo de ahorro. <button class="enlace" data-formulario="objetivo-ahorro">Crear uno</button></p></div>`, CSS);
  const meta = Number(o.props.meta) || 0, va = vaEn(o), falta = meta - va, tope = diaDe(o.fecha), hoy = hoyTexto();
  const dias = tope ? Math.round((new Date(tope + "T12:00") - new Date(hoy + "T12:00")) / 864e5) : null;
  const para = tope ? " · " + new Date(tope + "T12:00").toLocaleDateString("es-CL", { day: "numeric", month: "short" }) : "";
  centro.dibujar(`<div class="todo"><i class="tope"></i><div class="pie-kcal" data-cosa="${o.ref}"><b class="monto-grande-chico">${plata(va)}</b><span>de ${plata(meta)}${para}</span></div>
    <span class="barra-dieta"><i style="width:${Math.max(0, Math.min(100, va / (meta || 1) * 100))}%"></i></span>
    <p class="vacio">${falta <= 0 ? "¡Lo lograste!" : dias > 0 ? `Aparta ${ritmo(falta, dias)}` : `Te faltan ${plata(falta)}`}</p></div>`, CSS);
}
async function pintar() {
  objetivos = await centro.leer("nodos:objetivo");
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
