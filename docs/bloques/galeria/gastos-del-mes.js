// Galería (paso 343): cuánto gastaste en el mes y en qué categorías. Solo lee tus gastos.
const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const plata = (n) => "$" + Math.round(n).toLocaleString("es-CL");
const hoy = () => new Date().toLocaleDateString("sv-SE");
const nombreDeMes = (m) => new Date(m + "-15T12:00:00Z").toLocaleDateString("es-CL", { month: "long", year: "numeric", timeZone: "UTC" });
const correrMes = (m, n) => { const d = new Date(m + "-15T12:00:00Z"); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };

const CSS = `
.mes{display:flex;align-items:center;justify-content:space-between;gap:var(--espacio-2)}
.mes span{color:var(--suave)}
.mes button{min-width:44px;min-height:44px;border:0;border-radius:var(--radio-s);background:none;cursor:pointer;font-size:var(--letra-l)}
.mes button[disabled]{opacity:.3;cursor:default}
.total{display:block;margin:0 0 var(--espacio-4);font-size:var(--letra-3xl);font-weight:600;line-height:1.2;font-variant-numeric:tabular-nums}
.fila{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:var(--espacio-1) var(--espacio-3);margin-bottom:var(--espacio-3)}
.fila span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fila b{font-weight:600;font-variant-numeric:tabular-nums}
.fila em{grid-column:1/-1;height:6px;border-radius:var(--pildora);background:var(--linea)}
.fila em i{display:block;height:100%;border-radius:inherit;background:var(--acento)}
.nada{margin:0;color:var(--suave)}`;

let gastos = null, atras = 0, ajustes = {};

function dibujar() {
  const actual = hoy().slice(0, 7), mes = correrMes(actual, -atras);
  const suyos = gastos.filter((g) => g.dia.startsWith(mes));
  const grupos = new Map();
  for (const g of suyos) { const k = g.otra ?? "Sin categoría"; grupos.set(k, (grupos.get(k) ?? 0) + (g.valor ?? 0)); }
  const lista = [...grupos].sort((a, b) => b[1] - a[1]).slice(0, ajustes.categorias === "Las 3 mayores" ? 3 : undefined), tope = Math.max(1, lista[0]?.[1] ?? 0);
  const primero = gastos[0]?.dia.slice(0, 7) ?? actual;
  centro.dibujar(`
    <div class="mes"><button data-accion="mes" data-valor="1" aria-label="Mes anterior"${mes <= primero ? " disabled" : ""}>‹</button><span>${nombreDeMes(mes)}</span><button data-accion="mes" data-valor="-1" aria-label="Mes siguiente"${atras ? "" : " disabled"}>›</button></div>
    <b class="total">${plata(suyos.reduce((s, g) => s + (g.valor ?? 0), 0))}</b>
    ${lista.map(([k, v]) => `<div class="fila"><span>${limpio(k)}</span><b>${plata(v)}</b><em><i style="width:${Math.max(0, v / tope * 100).toFixed(1)}%"></i></em></div>`).join("") || '<p class="nada">No hay gastos anotados en este mes.</p>'}`, CSS);
}

centro.alTocar((accion, valor) => { if (accion !== "mes") return; atras = Math.max(0, atras + Number(valor)); if (gastos) dibujar(); });
// Los ajustes primero: con lo ya leído se ven al tiro.
async function leer() { ajustes = await centro.ajustes(); if (gastos) dibujar(); gastos = await centro.leer("registros:gasto"); dibujar(); }
centro.alCambiar(() => leer().catch(() => {}));
await leer();
