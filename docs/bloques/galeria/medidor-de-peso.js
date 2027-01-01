// «Peso» de Salud hoy, como bloque programado (antes medidorPeso, en salud.js, que sigue ahí): tu peso de ahora, el camino a tu meta y anotar la pesada.
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const hoyTexto = () => new Date().toLocaleDateString("sv-SE");
const sumarDias = (t, n) => { const d = new Date(t + "T12:00:00"); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv-SE"); };
const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);
const numero = (x, dec = 0) => Number(x).toLocaleString("es-CL", { maximumFractionDigits: dec });
const CSS = `
html,body,#bloque{height:100%}
.todo{--c:var(--bloque,var(--acento));--linea-salud:color-mix(in srgb,var(--texto) 8%,transparent);height:100%;display:flex;flex-direction:column;gap:14px;justify-content:space-between}
b{font-weight:600}
.barra-dieta{display:block;border-radius:var(--radio-xs);overflow:hidden;background:color-mix(in srgb,var(--c) 16%,transparent)}
.barra-dieta i{display:block;height:100%;border-radius:var(--radio-xs);background:var(--c)}
.tope{margin-top:-14px}
.vacio{margin:0;color:var(--suave);font-size:var(--letra-s);text-wrap:pretty}
.peso-ahora{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
.peso-ahora b{font-size:var(--letra-5xl);line-height:1;letter-spacing:var(--interletra-grande);font-variant-numeric:tabular-nums}
.peso-ahora>span{color:var(--suave);font-size:var(--letra-l);letter-spacing:var(--interletra-titulo)}
.peso-ahora small{margin-left:auto;color:var(--c);font-size:var(--letra-s);font-weight:600}
.medidor{display:grid;gap:8px}
.pista-peso{position:relative;height:10px;border-radius:var(--radio-xs);background:var(--linea-salud)}
.pista-peso i{position:absolute;inset:0 auto 0 0;width:var(--avance);border-radius:var(--radio-xs);background:var(--c)}
.pista-peso b{position:absolute;top:50%;left:var(--avance);width:16px;height:16px;translate:-50% -50%;border-radius:50%;background:var(--vidrio-fuerte);border:3px solid var(--c);box-sizing:border-box}
.extremos{display:flex;justify-content:space-between;color:var(--suave);font-size:var(--letra-xs);font-variant-numeric:tabular-nums}
.extremos small{font-size:var(--letra-xs)}
.anotar-peso{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.anotar-peso .vacio{flex:1;min-width:160px}
/* El campo se ve como el de la ventana de siempre (el del navegador), no como los de los bloques. */
.anotar-peso input{background:light-dark(#fff,#3b3b3b);border:2px inset light-dark(#767676,#858585);padding:1px 2px;border-radius:0;width:84px;min-height:var(--alto-control);color:inherit;font:inherit;letter-spacing:inherit;font-variant-numeric:tabular-nums}
.anotar-peso input::placeholder{color:var(--suave)}
.anotar-peso button{min-height:var(--alto-control);padding:6px 12px;border-radius:var(--radio-s);font:600 var(--letra-m) var(--sans,system-ui);letter-spacing:inherit;cursor:pointer;border:1px solid var(--c);background:var(--c);color:var(--sobre-acento)}
@supports (color:oklch(from red l c h)){.anotar-peso button{color:oklch(from var(--c) clamp(0,(0.68 - l) * 1000,1) 0 0)}}`;

let o = null, medidas = [], puesta = 0, aviso = "";
function dibujar() {
  if (!o) return centro.dibujar(`<div class="todo"><i class="tope"></i><p class="vacio">Crea un objetivo con unidad «kg» para ver tu peso aquí.</p></div>`, CSS);
  const hoy = hoyTexto(), ultima = [...medidas].sort((a, b) => (a.fecha < b.fecha ? -1 : 1)).at(-1);
  const ahora = ultima ? { d: ultima.dia, v: Number(ultima.valor) } : { d: null, v: Number(o.props.actual ?? o.props.inicio) };
  const { inicio = ahora.v, meta } = o.props, cambio = ahora.v - inicio, frac = Math.max(0, Math.min(1, (ahora.v - inicio) / ((meta - inicio) || 1)));
  const hace = ahora.d ? diasEntre(ahora.d, hoy) : null;
  centro.titulo?.({ lado: [{ texto: o.titulo }] });
  centro.dibujar(`<div class="todo"><i class="tope"></i><div class="peso-ahora" data-cosa="${o.ref}"><b>${numero(ahora.v, 1)}</b><span>kg</span>${cambio ? `<small>${(cambio > 0 ? "+" : "−") + numero(Math.abs(cambio), 1)} kg desde el inicio</small>` : ""}</div>
    <div class="medidor"><div class="pista-peso" style="--avance:${frac * 100}%"><i></i><b></b></div><span class="extremos"><small>${numero(inicio, 1)} kg</small><small>${Math.round(frac * 100)}% del camino</small><small>${numero(meta, 1)} kg</small></span></div>
    <div class="anotar-peso"><span class="vacio">${aviso ? limpio(aviso) : hace === null ? "Aún no te pesas." : hace === 0 ? "Te pesaste hoy." : hace === 1 ? "Te pesaste ayer." : `Tu última pesada fue hace ${hace} días.`}</span><input type="number" step="0.1" min="20" max="300" placeholder="${numero(ahora.v, 1)}" aria-label="Tu peso de hoy en kg" data-campo="peso" data-accion="anotar" data-clave="peso-${puesta}"><span>kg</span><button data-accion="anotar">Anotar peso</button></div></div>`, CSS);
}
centro.alTocar(async (accion, _valor, campos) => {
  if (accion !== "anotar" || !o) return;
  const valor = Number(String(campos.peso ?? "").replace(",", "."));
  if (!(valor > 0)) return;
  // Los mismos límites que el campo de la ventana de siempre: 634 en vez de 63,4 no se guarda.
  if (valor < 20 || valor > 300 || Math.abs(valor * 10 - Math.round(valor * 10)) > 1e-6) { aviso = "Escribe un peso entre 20 y 300 kg, con un solo decimal."; return dibujar(); }
  try { await centro.anotar("medida", { ref: o.ref, valor, unidad: "kg", titulo: "Peso" }); aviso = ""; puesta++; } catch (e) { aviso = e.message; dibujar(); }
});
async function pintar() {
  const objetivos = await centro.leer("nodos:objetivo");
  o = objetivos.find((n) => n.estado !== "Hecho" && n.props?.unidad === "kg" && typeof n.props?.meta === "number") ?? null;
  medidas = o ? (await centro.leer("registros:medida")).filter((r) => r.ref === o.ref) : [];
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
