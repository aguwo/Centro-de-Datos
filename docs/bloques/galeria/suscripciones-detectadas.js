// «¿Son suscripciones?» de Finanzas, como bloque programado (antes suscripcionesDetectadas, en finanzas.js, que sigue ahí). Cobros de
// tus gastos que parecen suscripción y no están en tu lista: «Agregar» abre el formulario ya lleno; «No es» no la vuelve a proponer.
const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const plata = (x) => (x < 0 ? "−$" : "$") + Math.round(Math.abs(x)).toLocaleString("es-CL");
const valor = (r) => Number(r.valor) || 0;
const sinTildes = (t) => (t ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const diaCorto = (d) => new Date(d + "T12:00").toLocaleDateString("es-CL", { weekday: "short", day: "numeric" });
const nombreDe = (r) => (r.titulo ?? "").replace(/^(compra|pago|cargo)\s+/i, "").replace(/^(dl|ks|flow)\*\s*/i, "").trim();
// Parece suscripción si el banco dice SUB, o si cobra lo mismo (±15%) una sola vez al mes, en dos meses o más.
function parece(rs) {
  if (rs.some((r) => /\bsub\b|suscrip/i.test(`${r.titulo} ${r.notas ?? ""}`))) return true;
  const meses = new Set(rs.map((r) => r.dia.slice(0, 7))), montos = rs.map(valor);
  return meses.size >= 2 && meses.size === rs.length && Math.max(...montos) <= Math.min(...montos) * 1.15;
}

const CSS = `
b{font-weight:600}
.todo{--c:light-dark(#7c3aed,color-mix(in oklch,#7c3aed 55%,#fff))}
button{min-height:var(--alto-control);padding:6px 12px;border-radius:var(--radio-s);font:500 var(--letra-m) var(--sans,system-ui);letter-spacing:inherit;cursor:pointer;border:1px solid var(--borde);background:transparent;color:inherit}
button:disabled{opacity:.45;pointer-events:none}
:focus-visible{outline:2px solid var(--acento);outline-offset:2px}
.principal{background:var(--c);border-color:var(--c);color:var(--sobre-acento);font-weight:600}
@supports (color:oklch(from red l c h)){.principal{color:oklch(from var(--c) clamp(0,(0.68 - l) * 1000,1) 0 0)}}
.vacio{margin:0;color:var(--suave);font-size:var(--letra-s);text-wrap:pretty}
ul{list-style:none;margin:0;padding:0}
.movimiento{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:4px 12px;padding:10px 0;border-top:1px solid var(--linea)}
.movimiento>span:nth-child(2){display:grid;min-width:0}
.movimiento>span:nth-child(2) b{font-size:var(--letra-m);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.movimiento small{color:var(--suave);font-size:var(--letra-xs)}
.movimiento small::first-letter{text-transform:uppercase}
.insignia{display:inline-flex;align-items:center;justify-content:center;flex:none;width:34px;height:34px;border-radius:var(--radio-s);background:color-mix(in srgb,var(--c) 16%,transparent);color:var(--c)}
.insignia{font-weight:600;font-size:var(--letra-l);letter-spacing:var(--interletra-titulo)}
.movimiento{border:1.5px dashed color-mix(in srgb,var(--c) 55%,transparent);border-radius:var(--radio-m);padding:10px 12px;margin-bottom:6px}
.botones{grid-column:2/-1;display:flex;flex-wrap:wrap;gap:8px;align-items:center}`;

async function pintar() {
  const [gastos, tuyas, categorias] = await Promise.all([centro.leer("registros:gasto"), centro.leer("nodos:suscripcion"), centro.leer("nodos:categoria")]);
  const palabras = tuyas.map((s) => sinTildes(s.titulo).split(/\s+/)[0]), fuera = new Set([...categorias.map((c) => sinTildes(c.titulo)), "transferencia"]), grupos = new Map();
  for (const r of gastos) if (!palabras.some((x) => sinTildes(r.titulo).includes(x))) {
    const k = sinTildes(nombreDe(r)).split(/\s+/).slice(0, 2).join(" ");
    if (k && !r.descartado && !fuera.has(k)) grupos.set(k, [...(grupos.get(k) ?? []), r]);
  }
  const lista = [...grupos.values()].filter(parece).map((rs) => rs.reduce((m, r) => (r.fecha > m.fecha ? r : m)));
  const fila = (r) => `<li class="movimiento" data-cosa="${r.registro}" data-clave="${r.registro}"><span class="insignia">${limpio(nombreDe(r)[0]?.toUpperCase() ?? "?")}</span>
    <span><b>${limpio(nombreDe(r))} · ${plata(valor(r))}</b><small>cobrado el ${diaCorto(r.dia)}. ¿Es una suscripción?</small></span>
    <span class="botones"><button class="principal" data-formulario="nuevo:suscripcion:${r.registro}">Agregar</button><button data-formulario="no-es:${r.registro}">No es</button></span></li>`;
  centro.dibujar(`<div class="todo">${lista.length ? `<ul>${lista.map(fila).join("")}</ul>` : `<p class="vacio">Nada nuevo: todos los cobros que se repiten ya están en tu lista.</p>`}</div>`, CSS);
}
// Un repintado a la vez; lo que cambie mientras tanto se pinta después. Si algo no se pudo leer, se reintenta: nunca queda a
// la vista un período que ya no es el elegido.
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
