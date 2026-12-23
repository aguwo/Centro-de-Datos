// Programado por Martita de verdad (cerebro: medir-bocetos.mjs), para probar con un bloque como los suyos.
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => "&#" + c.charCodeAt(0) + ";");
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const mas = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const antes = new Map(); // estado previo de lo marcado aquí, para poder deshacer
const guardando = new Set();
let tareas = [];
let aviso = "";

const css = `
.cab{display:flex;align-items:baseline;flex-wrap:wrap;gap:var(--espacio-1) var(--espacio-3);font-variant-numeric:tabular-nums}
.num{font-size:var(--letra-2xl);font-weight:600;line-height:1.1;color:var(--texto)}
.sub{font-size:var(--letra-s);color:var(--suave)}
.barra{height:4px;border-radius:var(--pildora);background:var(--linea);overflow:hidden;margin:var(--espacio-2) 0 var(--espacio-1)}
.lleno{height:100%;background:var(--acento);transform-origin:left;transition:transform .3s}
.lista{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));column-gap:var(--espacio-5)}
.t{display:flex;align-items:center;gap:var(--espacio-3);width:100%;min-width:0;min-height:44px;padding:0;border:0;border-bottom:1px solid var(--linea);background:none;color:var(--texto);text-align:left;font-size:var(--letra-m);cursor:pointer}
.t:disabled{cursor:default;opacity:1}
.caja{flex:none;width:20px;height:20px;box-sizing:border-box;border:1.5px solid var(--suave);border-radius:var(--radio-s);display:grid;place-items:center}
.caja svg{width:14px;height:14px;opacity:0;stroke:var(--sobre-acento);fill:none;stroke-width:2.5}
.hecha .caja{background:var(--acento);border-color:var(--acento)}
.hecha .caja svg{opacity:1}
.nom{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hecha .nom{color:var(--suave);text-decoration:line-through}
.dia{flex:none;font-size:var(--letra-s);color:var(--suave);font-variant-numeric:tabular-nums}
.dia.hoy{color:var(--acento);font-weight:600}
.dia.atraso{color:var(--alerta);font-weight:500}
.aviso{margin:var(--espacio-1) 0;font-size:var(--letra-xs);color:var(--suave)}
.vacio{margin:0;color:var(--suave);font-size:var(--letra-m)}`;

function dibujar() {
  const ahora = new Date();
  const hoy = iso(ahora);
  const manana = iso(mas(ahora, 1));
  const lunes = mas(ahora, -((ahora.getDay() + 6) % 7));
  const desde = iso(lunes);
  const hasta = iso(mas(lunes, 6));
  const hecha = (t) => t.estado === "Hecho";
  const lista = tareas
    .map((t) => ({ ...t, f: String(t.fecha || "").slice(0, 10) }))
    .filter((t) => t.f && t.f <= hasta && (t.f >= desde || !hecha(t) || antes.has(t.ref)))
    .sort((a, b) => hecha(a) - hecha(b) || a.f.localeCompare(b.f) || String(a.titulo).localeCompare(String(b.titulo), "es"));
  const notaAviso = aviso ? `<p class="aviso" role="status">${limpio(aviso)}</p>` : "";
  if (!lista.length) {
    centro.dibujar(`${notaAviso}<p class="vacio">No tienes tareas con fecha para esta semana.</p>`, css);
    return;
  }
  const listas = lista.filter(hecha).length;
  const faltan = lista.length - listas;
  const atrasadas = lista.filter((t) => !hecha(t) && t.f < hoy).length;
  const filas = lista.map((t) => {
    const h = hecha(t);
    const d = new Date(t.f + "T12:00:00");
    const fecha = isNaN(d) ? "" : `${DIAS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}`;
    const atraso = !h && t.f < hoy;
    const texto = t.f === hoy ? "Hoy" : t.f === manana ? "Mañana" : atraso ? "Atrasada, " + fecha : fecha;
    const clase = atraso ? " atraso" : !h && t.f === hoy ? " hoy" : "";
    const fija = guardando.has(t.ref) || (h && !antes.has(t.ref));
    return `<button class="t${h ? " hecha" : ""}" data-clave="${limpio(t.ref)}" data-accion="marcar" data-valor="${limpio(t.ref)}" aria-pressed="${h}"${fija ? " disabled" : ""}><span class="caja"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 5"/></svg></span><span class="nom">${limpio(t.titulo || "Sin título")}</span><span class="dia${clase}">${texto}</span></button>`;
  }).join("");
  const sub = `${listas} de ${lista.length} ${lista.length === 1 ? "hecha" : "hechas"}` + (atrasadas ? ` · ${atrasadas} ${atrasadas === 1 ? "atrasada" : "atrasadas"}` : "");
  centro.dibujar(`<div class="cab"><span class="num">${faltan ? faltan + " por hacer" : "Todo hecho"}</span><span class="sub">${sub}</span></div>
<div class="barra"><div class="lleno" style="transform:scaleX(${listas / lista.length})"></div></div>${notaAviso}<div class="lista">${filas}</div>`, css);
}

async function pintar() {
  try {
    tareas = await centro.leer("nodos:tarea");
  } catch (e) {
    aviso = "No se pudieron leer las tareas: " + e.message;
    if (!tareas.length) {
      centro.dibujar(`<p class="vacio">${limpio(aviso)}</p>`, css);
      return;
    }
  }
  dibujar();
}

centro.alTocar(async (accion, ref) => {
  const t = tareas.find((x) => x.ref === ref);
  if (accion !== "marcar" || !t || guardando.has(ref)) return;
  const deshacer = t.estado === "Hecho";
  if (deshacer && !antes.has(ref)) return;
  const previo = t.estado;
  const nuevo = deshacer ? antes.get(ref) : "Hecho";
  guardando.add(ref);
  aviso = "";
  try {
    await centro.cambiar("tarea", ref, { estado: nuevo });
    if (deshacer) antes.delete(ref);
    else antes.set(ref, previo);
  } catch (e) {
    aviso = e.message;
  }
  guardando.delete(ref);
  await pintar();
});
centro.alCambiar(pintar);
await pintar();
