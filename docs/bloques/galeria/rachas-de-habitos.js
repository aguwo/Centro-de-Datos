// Galería (paso 343): cuántos días seguidos llevas con cada hábito, y marcar el de hoy.
const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const sumar = (d, n) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);

const CSS = `
.h{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:var(--espacio-3);align-items:center;min-height:52px;border-bottom:1px solid var(--linea)}
.h span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.h b{font-size:var(--letra-xl);font-weight:600;font-variant-numeric:tabular-nums}
.h b small{margin-left:var(--espacio-1);font-size:var(--letra-xs);font-weight:400;color:var(--suave)}
.h button,.h em{min-width:96px;min-height:40px;border-radius:var(--pildora);text-align:center;font-style:normal}
.h button{border:1px solid var(--acento);background:none;cursor:pointer}
.h em{display:grid;place-items:center;background:var(--acento-fondo);color:var(--suave)}
.nada,.aviso{margin:0;color:var(--suave)}
.aviso{margin-top:var(--espacio-2);color:var(--alerta)}`;

let aviso = "";
async function pintar() {
  const hoy = new Date().toLocaleDateString("sv-SE");
  const habitos = await centro.leer("nodos:habito"), marcas = await centro.leer("registros:habito");
  const filas = habitos.map((h) => {
    const dias = new Set(marcas.filter((m) => m.ref === h.ref).map((m) => m.dia)), hecho = dias.has(hoy);
    // La racha sigue viva si ayer lo hiciste y hoy todavía no.
    let n = 0;
    for (let d = hecho ? hoy : sumar(hoy, -1); dias.has(d); d = sumar(d, -1)) n++;
    return { ...h, hecho, n };
  }).sort((a, b) => b.n - a.n);
  centro.dibujar((filas.map((h) => `<div class="h" data-clave="${h.ref}"><span>${limpio(h.titulo)}</span><b>${h.n}<small>${h.n === 1 ? "día" : "días"}</small></b>${h.hecho ? "<em>Hecho hoy</em>" : `<button data-accion="marcar" data-valor="${h.ref}" aria-label="Marcar hoy: ${limpio(h.titulo)}">Marcar hoy</button>`}</div>`).join("")
    || '<p class="nada">Aún no tienes hábitos. Cuando crees el primero, aquí verás tu racha.</p>') + (aviso ? `<p class="aviso">${limpio(aviso)}</p>` : ""), CSS);
}
let marcando = false;
centro.alTocar(async (accion, ref) => {
  if (accion !== "marcar" || marcando) return;
  marcando = true; // dos toques seguidos anotarían el día dos veces
  try { await centro.anotar("habito", { ref, valor: 1 }); aviso = ""; } catch (e) { aviso = e.message; }
  await pintar().catch(() => {});
  marcando = false;
});
centro.alCambiar(() => pintar().catch(() => {}));
await pintar();
