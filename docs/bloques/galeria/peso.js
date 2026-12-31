// «peso», como bloque programado. El camino a tu meta de peso y tus pesadas. Antes peso, en salud.js.
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const hoyTexto = () => new Date().toLocaleDateString("sv-SE");
const sumarDias = (t, n) => { const d = new Date(t + "T12:00:00"); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv-SE"); };
const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
// Las ventanas de Salud miran las últimas 14 semanas: aquí se lee lo mismo, así las cifras y las rachas calzan.
const DESDE = () => ({ desde: sumarDias(hoyTexto(), -97) });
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
const TRAZOS = {
  alerta: '<path d="M9.14 3.7a3.25 3.25 0 0 1 5.72 0l6.74 12.5a3.25 3.25 0 0 1-2.86 4.8H5.25a3.25 3.25 0 0 1-2.86-4.8zM12 15a1 1 0 1 0 0 2 1 1 0 0 0 0-2m0-7.5a.75.75 0 0 0-.75.75v4.5a.75.75 0 0 0 1.5 0v-4.5A.75.75 0 0 0 12 7.5"/>',
};
const icono = (n) => `<svg class="icono" viewBox="0 0 24 24" aria-hidden="true">${TRAZOS[n] ?? ""}</svg>`;
const SANO = [0.25, 0.5]; // kg por semana que se considera sano subir (o bajar)
const numero = (x, dec = 0) => Number(x).toLocaleString("es-CL", { maximumFractionDigits: dec });
const largo = (d) => new Date(d + "T12:00").toLocaleDateString("es-CL", { day: "numeric", month: "long", year: d.slice(0, 4) === hoyTexto().slice(0, 4) ? undefined : "numeric" });
const diaDe = (f) => { const d = new Date(f); return d.getUTCHours() + d.getUTCMinutes() + d.getUTCSeconds() === 0 ? f.slice(0, 10) : d.toLocaleDateString("sv-SE"); };
let o = null, medidas = [], abierta = false, aviso = "", puesta = 0;
const CSS = CSS_BASE + `
h3{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:0 10px;margin-bottom:10px;font-size:var(--letra-m)}
h3 small{font-weight:400;font-size:var(--letra-s);color:var(--suave)}
h3 .enlace{font-size:var(--letra-xs)}
.leyenda{display:flex;gap:16px;font-size:var(--letra-xs);color:var(--suave)}
.leyenda span{display:flex;align-items:center;gap:6px}
.leyenda span::before{content:"";width:16px;height:3px;border-radius:var(--radio-2xs);background:var(--c)}
.leyenda .l-pide::before{height:0;border-top:2px dashed var(--alerta);background:none}
.leyenda .l-sano::before{height:9px;background:color-mix(in srgb,var(--c) 16%,transparent)}
.grafico-peso{width:100%;height:auto;overflow:visible;font:var(--letra-2xs) var(--sans);font-variant-numeric:tabular-nums}
.grafico-peso text{fill:var(--suave)}
.grafico-peso .guia{stroke:var(--linea-salud)}
.grafico-peso .meta{stroke:var(--c);stroke-dasharray:3 4}
.grafico-peso .sano{fill:color-mix(in srgb,var(--c) 16%,transparent)}
.grafico-peso .pide{stroke:var(--alerta);stroke-width:2.5;stroke-dasharray:6 5;fill:none}
.grafico-peso .pide-punto{fill:var(--alerta)}
.grafico-peso .linea{stroke:var(--c);stroke-width:3.5;fill:none;stroke-linecap:round;stroke-linejoin:round}
.grafico-peso .punto{fill:var(--vidrio-fuerte);stroke:var(--c);stroke-width:3}
.grafico-peso .ultimo{fill:var(--c)}
.grafico-peso .hoy{stroke:var(--texto);stroke-opacity:.35;stroke-dasharray:2 3}
.grafico-peso .hoy-texto{fill:var(--texto);font-weight:600;text-anchor:middle}
.anotar-peso{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.anotar-peso .vacio{flex:1;min-width:160px}
.anotar-peso input{width:84px}
.plegar{display:block;min-height:0;border:0;padding:6px 0;text-align:left;font-weight:400;font-size:var(--letra-s);color:var(--suave)}
.plegar::before{content:"▸ "}
.plegar[aria-expanded=true]::before{content:"▾ "}
.leyenda,.aviso-salud,.anotar-peso{margin-top:8px}
.pesada{display:grid;grid-template-columns:minmax(0,1fr) 84px auto 28px;align-items:center;gap:8px;padding:6px 0;border-top:1px solid var(--linea);font-size:var(--letra-m)}
.pesada:first-of-type{margin-top:6px}
.pesada input{padding:3px 6px;text-align:right;width:100%;min-width:0}
.quitar{border:0;background:none;padding:0;min-height:0;font-size:var(--letra-xl);color:var(--suave)}
@media(hover:hover){.quitar:hover{color:var(--alerta)}}`;
function dibujar() {
  if (!o) return centro.dibujar(`<div class="todo"><p class="vacio">Crea un objetivo de peso (ej. «Subir 10 kilos», con su meta en kg) y aquí verás tu camino.</p><button class="principal" data-formulario="objetivo-peso">+ Objetivo de peso</button></div>`, CSS);
  const hoy = hoyTexto(), anotadas = medidas.map((r) => ({ d: r.dia, v: Number(r.valor) })), u = anotadas.at(-1);
  const ahora = u ?? { d: null, v: Number(o.props.actual ?? o.props.inicio) }, { inicio = ahora.v, meta } = o.props;
  const falta = meta - ahora.v, semanas = o.fecha ? Math.max(diasEntre(hoy, diaDe(o.fecha)), 1) / 7 : null, pide = semanas && falta / semanas;
  const sano = SANO.map((k) => sumarDias(hoy, Math.ceil(Math.abs(falta) / k * 7)));
  // Los puntos: el inicio (solo si creaste el objetivo antes de tu primera pesada) y tus pesadas.
  const creado = o.creado ? diaDe(o.creado) : null;
  const puntos = [...(creado && (!anotadas.length || creado < anotadas[0].d) ? [{ d: creado, v: Number(inicio) }] : []), ...anotadas];
  if (!anotadas.length) puntos.push({ d: hoy, v: ahora.v });
  const tope = o.fecha ? diaDe(o.fecha) : null;
  const desde = puntos[0].d, hasta = [sano[0], tope, hoy].filter(Boolean).sort().at(-1);
  const W = 820, H = 240, IZQ = 40, ABAJO = 215, ARRIBA = 20;
  const bajo = Math.min(inicio, meta, ...puntos.map((p) => p.v)) - 0.5, alto = Math.max(inicio, meta, ...puntos.map((p) => p.v)) + 0.5;
  const x = (d) => IZQ + (W - IZQ - 10) * diasEntre(desde, d) / Math.max(diasEntre(desde, hasta), 1);
  const y = (kg) => ABAJO - (ABAJO - ARRIBA) * (kg - bajo) / (alto - bajo);
  let lineas = "", meses = "";
  for (let k = Math.ceil(bajo); k <= alto; k += Math.max(1, Math.round((alto - bajo) / 4))) lineas += `<line x1="${IZQ}" y1="${y(k)}" x2="${W}" y2="${y(k)}" class="guia"></line><text x="4" y="${y(k) + 4}">${k}</text>`;
  for (let d = desde.slice(0, 8) + "01"; d <= hasta; d = sumarDias(d, 32).slice(0, 8) + "01")
    if (d > desde && Math.abs(x(d) - x(hoy)) > 30) meses += `<text x="${x(d)}" y="${H - 4}">${new Date(d + "T12:00").toLocaleDateString("es-CL", { month: "short" })}</text>`;
  const hoyX = x(hoy), hoyY = y(ahora.v), pideDemasiado = pide !== null && Math.sign(falta) === Math.sign(meta - inicio) && Math.abs(pide) > SANO[1];
  const hace = ahora.d ? diasEntre(ahora.d, hoy) : null;
  const tus = [...medidas].reverse();
  centro.dibujar(`<div class="todo">
<h3 data-cosa="${o.ref}">Camino a ${numero(meta, 1)} kg<small>${limpio(o.titulo)}${tope ? " · tope " + new Date(tope + "T12:00").toLocaleDateString("es-CL", { day: "numeric", month: "short" }) : ""} · <button class="enlace" data-formulario="${o.ref}">Editar</button></small></h3>
<div class="leyenda"><span class="l-peso">tu peso</span>${pideDemasiado ? '<span class="l-pide">lo que pide la fecha</span>' : ""}<span class="l-sano">ritmo sano</span></div>
<svg viewBox="0 0 ${W} ${H}" class="grafico-peso">${lineas}${meses}<path d="M${hoyX} ${hoyY} L${x(sano[1])} ${y(meta)} L${x(sano[0])} ${y(meta)} Z" class="sano"></path><line x1="${IZQ}" y1="${y(meta)}" x2="${W}" y2="${y(meta)}" class="meta"></line>${pideDemasiado ? `<path d="M${hoyX} ${hoyY} L${x(tope)} ${y(meta)}" class="pide"></path><circle cx="${x(tope)}" cy="${y(meta)}" r="5" class="pide-punto"></circle>` : ""}<polyline points="${puntos.map((p) => `${x(p.d)},${y(p.v)}`).join(" ")}" class="linea"></polyline>${puntos.map((p, i) => `<circle cx="${x(p.d)}" cy="${y(p.v)}" r="${i === puntos.length - 1 ? 7 : 4.5}" class="${i === puntos.length - 1 ? "ultimo" : "punto"}"></circle>`).join("")}<line x1="${hoyX}" y1="${ARRIBA - 8}" x2="${hoyX}" y2="${ABAJO + 6}" class="hoy"></line><text x="${hoyX}" y="${ABAJO + 18}" class="hoy-texto">hoy</text></svg>
${pideDemasiado ? `<p class="aviso-salud">${icono("alerta")}<span>La fecha pide ${numero(Math.abs(pide), 1)} kg por semana. Lo sano es ${numero(SANO[0], 2)} a ${numero(SANO[1], 1)}: llegarías entre el ${largo(sano[1])} y el ${largo(sano[0])}. </span><button class="enlace" data-formulario="${o.ref}">Cambiar la fecha</button></p>` : ""}
<div class="anotar-peso"><span class="vacio">${hace === null ? "Aún no te pesas." : hace === 0 ? "Te pesaste hoy." : hace === 1 ? "Te pesaste ayer." : `Tu última pesada fue hace ${hace} días.`}</span><input type="number" step="0.1" min="20" max="300" placeholder="${numero(ahora.v, 1)}" aria-label="Tu peso de hoy en kg" data-campo="peso" data-accion="anotar" data-clave="peso-${puesta}"><span>kg</span><button class="principal" data-accion="anotar">Anotar peso</button></div>
${aviso ? `<p class="vacio" role="alert">${limpio(aviso)}</p>` : ""}
${tus.length ? `<div><button class="plegar" data-accion="pesadas" aria-expanded="${abierta}" >Tus pesadas (${tus.length})</button>${abierta ? tus.map((r) => `<div class="pesada" data-cosa="${r.registro}" data-clave="${r.registro}"><span>${largo(r.dia)}</span><input type="number" step="0.1" min="20" max="300" value="${Number(r.valor)}" aria-label="Peso del ${largo(r.dia)}" data-formulario="pesada:${r.registro}"><span>kg</span><button class="quitar" aria-label="Borrar la pesada del ${largo(r.dia)}" data-formulario="borrar-pesada:${r.registro}">×</button></div>`).join("") : ""}</div>` : ""}
</div>`, CSS);
}
centro.alTocar(async (accion, _valor, campos) => {
  if (accion === "pesadas") { abierta = !abierta; return dibujar(); }
  if (accion !== "anotar" || !o) return;
  const valor = Number(String(campos.peso ?? "").replace(",", "."));
  if (!(valor >= 20 && valor <= 300)) { aviso = campos.peso ? "El peso va entre 20 y 300 kg." : ""; return dibujar(); }
  try { await centro.anotar("medida", { ref: o.ref, valor, unidad: "kg", titulo: "Peso" }); aviso = ""; puesta++; } catch (e) { aviso = e.message; }
  await repintar();
});
async function pintar() {
  const objetivos = await centro.leer("nodos:objetivo");
  o = objetivos.find((n) => n.estado !== "Hecho" && n.props?.unidad === "kg" && typeof n.props?.meta === "number") ?? null;
  medidas = o ? (await centro.leer("registros:medida", DESDE())).filter((r) => r.ref === o.ref) : [];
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
