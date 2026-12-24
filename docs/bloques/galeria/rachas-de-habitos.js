// Galería (paso 343): cuántos días seguidos llevas con cada hábito, y marcar el de hoy.
const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const sumar = (d, n) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);

// El día de la semana (lunes = 0) y si toca: solo los que nombra su «Días»; sin ninguno, todos (salud.js).
const SEMANA = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"];
const plano = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const toca = (h, d) => { const si = SEMANA.filter((x) => plano(h.props?.dias).includes(x)); return !si.length || si.includes(SEMANA[(new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7]); };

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
    const meta = Math.max(1, Math.round(h.props?.veces) || 1), cuenta = new Map(); // «Veces al día»
    for (const m of marcas) if (m.ref === h.ref) cuenta.set(m.dia, (cuenta.get(m.dia) ?? 0) + 1);
    const listo = (d) => (cuenta.get(d) ?? 0) >= meta, lleva = cuenta.get(hoy) ?? 0, primero = [...cuenta.keys()].sort()[0];
    // La racha cuenta solo los días que tocan, y sigue viva si hoy todavía no lo terminas.
    let n = listo(hoy) && toca(h, hoy) ? 1 : 0;
    for (let d = sumar(hoy, -1); primero && d >= primero; d = sumar(d, -1)) {
      if (!toca(h, d)) continue;
      if (!listo(d)) break;
      n++;
    }
    return { ...h, n, lleva, meta, hecho: listo(hoy), hoyToca: toca(h, hoy) };
  }).sort((a, b) => b.n - a.n);
  centro.dibujar((filas.map((h) => `<div class="h" data-clave="${h.ref}"><span>${limpio(h.titulo)}</span><b>${h.n}<small>${h.n === 1 ? "día" : "días"}</small></b>${h.hecho ? "<em>Hecho hoy</em>" : !h.hoyToca ? "<em>Hoy no toca</em>" : `<button data-accion="marcar" data-valor="${h.ref}" aria-label="Marcar hoy: ${limpio(h.titulo)}">${h.meta > 1 ? `Marcar ${h.lleva}/${h.meta}` : "Marcar hoy"}</button>`}</div>`).join("")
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
