// «Tu objetivo» de Finanzas, como bloque programado (antes objetivoAhorro, en finanzas.js, que sigue ahí): cuánto llevas,
// cuánto falta y cuánto apartar para llegar a la fecha. Abajo, los que ya lograste.
const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const plata = (x) => (x < 0 ? "−$" : "$") + Math.round(Math.abs(x)).toLocaleString("es-CL");
const valor = (r) => Number(r.valor) || 0;
const sumar = (lista) => lista.reduce((t, r) => t + valor(r), 0);
const esAhorro = (c) => /ahorro|inversi/i.test(c.titulo);
const TRAZOS = {
  si: '<path d="m8.5 16.59-3.8-3.8a1 1 0 0 0-1.4 1.42l4.5 4.5a1 1 0 0 0 1.4 0l11-11a1 1 0 0 0-1.4-1.42z"/>',
};
const icono = (n) => `<svg class="icono" viewBox="0 0 24 24" aria-hidden="true">${TRAZOS[n]}</svg>`;
const hoyTexto = () => new Date().toLocaleDateString("sv-SE");
const diaDe = (f) => { if (!f) return null; const d = new Date(f); return f.length <= 10 || (d.getUTCHours() === 0 && d.getUTCMinutes() === 0) ? f.slice(0, 10) : d.toLocaleDateString("sv-SE"); };
const enPesos = (o) => /^(clp|\$|pesos?)$/i.test(String(o.props.unidad ?? "").trim());
const vaEn = (o) => Number(o.props.actual ?? o.props.inicio) || 0;
const MES = 365.25 / 12;
const ritmo = (falta, dias) => `${plata(falta / Math.max(1, dias / 7))} por semana` + (dias / MES >= 1 ? ` · ${plata(falta / (dias / MES))} al mes` : "");
const cuantoQueda = (dias) => (dias < 14 ? (dias === 1 ? "1 día" : `${dias} días`) : dias < 61 ? `${Math.ceil(dias / 7)} semanas` : `${Math.round(dias / MES)} meses`);

const CSS = `
b{font-weight:600}
.todo{--c:light-dark(#d97706,color-mix(in oklch,#d97706 55%,#fff));--bien:var(--c);--linea-salud:color-mix(in srgb,var(--texto) 8%,transparent);display:flex;flex-direction:column;gap:12px}
button{min-height:var(--alto-control);padding:6px 12px;border-radius:var(--radio-s);font:500 var(--letra-m) var(--sans,system-ui);letter-spacing:inherit;cursor:pointer;border:1px solid var(--borde);background:transparent;color:inherit}
button:disabled{opacity:.45;pointer-events:none}
:focus-visible{outline:2px solid var(--acento);outline-offset:2px}
.principal{background:var(--c);border-color:var(--c);color:var(--sobre-acento);font-weight:600}
@supports (color:oklch(from red l c h)){.principal{color:oklch(from var(--c) clamp(0,(0.68 - l) * 1000,1) 0 0)}}
.vacio{margin:0;color:var(--suave);font-size:var(--letra-s);text-wrap:pretty}
.icono{width:18px;height:18px;fill:currentColor}
.enlace{min-height:0;border:0;padding:0;color:var(--acento);font-size:var(--letra-s);text-decoration:underline}
.kcal-grande{display:flex;align-items:baseline;justify-content:center;gap:8px}
.kcal-grande b{font-size:var(--letra-5xl);line-height:1.1;letter-spacing:var(--interletra-grande);font-variant-numeric:tabular-nums}
.kcal-grande span{color:var(--suave);font-size:var(--letra-l);letter-spacing:var(--interletra-titulo)}
h4{margin:0;font-size:var(--letra-l);letter-spacing:var(--interletra-titulo)}
h4 small{color:var(--suave);font-weight:400}
.barra-dieta{display:block;height:10px;border-radius:var(--radio-xs);overflow:hidden;background:color-mix(in srgb,var(--c) 16%,transparent)}
.barra-dieta i{display:block;height:100%;border-radius:var(--radio-xs);background:var(--c)}
.pie-kcal{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:var(--letra-s);color:var(--suave)}
.pie-kcal b{color:var(--texto);font-variant-numeric:tabular-nums}
.pie-kcal span:last-child b{color:var(--bien)}
.frase-finanzas{margin:0;padding:9px 12px;border-radius:var(--radio-s);font-size:var(--letra-s);background:color-mix(in srgb,var(--bien) 16%,transparent)}
.botones{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.logrados{display:grid;gap:6px;padding-top:10px;border-top:1px solid var(--linea);font-size:var(--letra-s)}
.logrados span{display:flex;align-items:center;gap:8px}
.logrados .icono{width:16px;height:16px;color:var(--c)}
.logrados small{margin-left:auto;color:var(--suave)}
.todo{gap:10px;padding-top:10px}
h4{font-weight:600}
.barra-dieta{height:12px}
.principal{min-height:44px;border-radius:var(--radio-m)}
/* En angosto (el celular) la cifra va más chica, como en la ventana de antes. */
@media (max-width:420px){.kcal-grande b{font-size:var(--letra-4xl)}}
`;

let objetivos = [];
function dibujar() {
  const o = objetivos.find((x) => enPesos(x) && x.estado !== "Hecho" && Number(x.props.meta) > 0), logrados = objetivos.filter((x) => enPesos(x) && x.estado === "Hecho");
  centro.titulo?.({ lado: [{ texto: "+ Objetivo de ahorro", formulario: "objetivo-ahorro" }] });
  const lista = logrados.length ? `<div class="logrados"><b>Logrados</b>${logrados.map((n) => `<span data-cosa="${n.ref}">${icono("si")}${limpio(n.titulo)}<small>${plata(Number(n.props.meta) || vaEn(n))}</small></span>`).join("")}</div>` : "";
  if (!o) return centro.dibujar(`<div class="todo"><p class="vacio">No tienes un objetivo de ahorro. Crea uno con «+ Objetivo de ahorro»: cuánto quieres juntar y para cuándo.</p>${lista}</div>`, CSS);
  const meta = Number(o.props.meta) || 0, va = vaEn(o), falta = meta - va, tope = diaDe(o.fecha), hoy = hoyTexto();
  const dias = tope ? Math.round((new Date(tope + "T12:00") - new Date(hoy + "T12:00")) / 864e5) : null;
  const fila = (nombre, x) => `<div class="pie-kcal"><span>${nombre}</span><b>${x}</b></div>`;
  const hasta = tope ? `<small> · hasta el ${new Date(tope + "T12:00").toLocaleDateString("es-CL", { day: "numeric", month: "long", year: tope.slice(0, 4) === hoy.slice(0, 4) ? undefined : "numeric" })}</small>` : "";
  centro.dibujar(`<div class="todo"><h4 data-cosa="${o.ref}">${limpio(o.titulo)}${hasta}</h4>
    <div class="kcal-grande"><b>${plata(va)}</b><span>de ${plata(meta)}</span></div>
    <span class="barra-dieta"><i style="width:${Math.max(0, Math.min(100, va / (meta || 1) * 100))}%"></i></span>
    ${falta <= 0 ? `<p class="frase-finanzas">¡Lo lograste! Juntaste ${plata(va)}.</p><div class="botones"><button class="principal" data-formulario="usar-ahorro:${o.ref}">Usar la plata</button><button data-formulario="hecha:${o.ref}">Ya está, sin usarla</button></div>`
      : fila("Te faltan", plata(falta)) + (dias === null ? `<p class="vacio">Ponle una fecha para saber cuánto apartar.</p>` : dias <= 0 ? fila("La fecha", "ya pasó") : fila("Quedan", cuantoQueda(dias)) + fila("Para llegar, aparta", ritmo(falta, dias)))}
    <div class="botones"><button class="enlace" data-formulario="${o.ref}">Editar</button></div>${lista}</div>`, CSS);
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
