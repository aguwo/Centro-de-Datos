// Galería (paso 343): cuántos días faltan para lo próximo que tienes con fecha. Solo lee.
const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const decir = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

// El día de una fecha, como la lee la web: a medianoche UTC es un día sin hora y va tal cual; con hora, el de aquí.
const diaDe = (f) => { if (!f) return null; const d = new Date(f); return f.length <= 10 || (d.getUTCHours() === 0 && d.getUTCMinutes() === 0) ? f.slice(0, 10) : d.toLocaleDateString("sv-SE"); };
const fecha = (d) => new Date(d + "T12:00:00Z");
const REGLAS = {
  "Cada día": () => true,
  "Cada semana": (a, b) => a.getUTCDay() === b.getUTCDay(),
  "Días hábiles": (a, b) => b.getUTCDay() % 6 !== 0,
  "Cada mes": (a, b) => a.getUTCDate() === b.getUTCDate(),
  "Cada año": (a, b) => a.getUTCDate() === b.getUTCDate() && a.getUTCMonth() === b.getUTCMonth(),
};
/** La próxima vez desde hoy, o null. Lo que se repite sigue la regla de fechas.js (ocurreEl). */
function proxima(x, hoy) {
  const primero = diaDe(x.fecha), p = x.props ?? {}, regla = REGLAS[p.repite], fuera = p.excepto?.split(",") ?? [];
  if (!primero) return null;
  if (!regla) return primero >= hoy && !fuera.includes(primero) ? primero : null;
  const d = fecha(primero > hoy ? primero : hoy);
  for (let i = 0; i < 1500; i++, d.setUTCDate(d.getUTCDate() + 1)) {
    const k = d.toISOString().slice(0, 10);
    if (p.repite_hasta && k > p.repite_hasta) return null;
    if (!fuera.includes(k) && (k === primero || regla(fecha(primero), d))) return k;
  }
  return null;
}

const CSS = `
.c{display:grid;grid-template-columns:72px minmax(0,1fr);gap:var(--espacio-3);align-items:center;min-height:56px;border-bottom:1px solid var(--linea)}
.c b{text-align:center;font-size:var(--letra-2xl);font-weight:600;line-height:1.1;font-variant-numeric:tabular-nums}
.c b small{display:block;font-size:var(--letra-2xs);font-weight:400;color:var(--suave)}
.c span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.c em{display:block;font-size:var(--letra-s);font-style:normal;color:var(--suave)}
.c:first-child b{color:var(--acento)}
.nada{margin:0;color:var(--suave)}`;

let eventos = null, tareas = null, ajustes = {};
async function pintar() {
  ajustes = await centro.ajustes();
  if (eventos && tareas) dibujar(); // lo ya leído, con lo recién elegido
  [eventos, tareas] = await Promise.all([centro.leer("nodos:evento"), centro.leer("nodos:tarea")]);
  dibujar();
}
function dibujar() {
  const { que, cuantos } = ajustes;
  const hoy = new Date().toLocaleDateString("sv-SE");
  const proximas = [...(que === "Solo tareas" ? [] : eventos), ...(que === "Solo eventos" ? [] : tareas)].filter((x) => x.estado !== "Hecho").map((x) => ({ ...x, dia: proxima(x, hoy) })).filter((x) => x.dia).sort((a, b) => a.dia.localeCompare(b.dia)).slice(0, Number(cuantos) || 6);
  centro.dibujar(proximas.map((x) => {
    const n = Math.round((Date.parse(x.dia) - Date.parse(hoy)) / 864e5);
    return `<div class="c"><b>${n || "Hoy"}${n ? `<small>${n === 1 ? "día" : "días"}</small>` : ""}</b><div><span>${limpio(x.titulo)}</span><em>${decir(x.dia)}</em></div></div>`;
  }).join("") || '<p class="nada">No tienes nada con fecha por delante.</p>', CSS);
}
centro.alCambiar(() => pintar().catch(() => {}));
await pintar();
