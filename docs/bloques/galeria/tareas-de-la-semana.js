// Galería (paso 343): lo atrasado, lo de hoy y lo de los próximos siete días, para marcarlo ahí mismo.
const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const sumar = (d, n) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const decir = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("es-CL", { weekday: "short", day: "numeric", timeZone: "UTC" });

const CSS = `
h5{margin:var(--espacio-3) 0 var(--espacio-1);font-size:var(--letra-s);font-weight:600;color:var(--suave)}
h5:first-child{margin-top:0}
h5.tarde{color:var(--alerta)}
.t{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:var(--espacio-3);align-items:center;width:100%;min-height:44px;padding:var(--espacio-1) 0;border:0;border-bottom:1px solid var(--linea);background:none;text-align:left;cursor:pointer}
.t i{width:18px;height:18px;border:2px solid var(--suave);border-radius:50%}
.t small{color:var(--suave)}
.nada,.aviso{margin:0;color:var(--suave)}
.aviso{margin-top:var(--espacio-2);color:var(--alerta)}`;

let aviso = "";
async function pintar() {
  const hoy = new Date().toLocaleDateString("sv-SE"), fin = sumar(hoy, 7);
  const dia = (t) => (t.fecha ? (t.fecha.length > 10 ? new Date(t.fecha).toLocaleDateString("sv-SE") : t.fecha) : null);
  const tareas = (await centro.leer("nodos:tarea")).filter((t) => t.estado !== "Hecho" && dia(t) && dia(t) <= fin).sort((a, b) => dia(a).localeCompare(dia(b)));
  const grupos = [["Atrasadas", tareas.filter((t) => dia(t) < hoy)], ["Hoy", tareas.filter((t) => dia(t) === hoy)], ["Próximos 7 días", tareas.filter((t) => dia(t) > hoy)]];
  centro.dibujar((grupos.filter(([, xs]) => xs.length).map(([nombre, xs]) => `<h5 class="${nombre === "Atrasadas" ? "tarde" : ""}">${nombre}</h5>` +
    xs.map((t) => `<button class="t" data-clave="${t.ref}" data-accion="hecha" data-valor="${t.ref}" aria-label="Marcar como hecha: ${limpio(t.titulo)}"><i></i><span>${limpio(t.titulo)}</span><small>${dia(t) === hoy ? "" : decir(dia(t))}</small></button>`).join("")).join("")
    || '<p class="nada">Nada atrasado ni para los próximos siete días.</p>') + (aviso ? `<p class="aviso">${limpio(aviso)}</p>` : ""), CSS);
}
centro.alTocar(async (accion, ref) => {
  if (accion !== "hecha") return;
  try { await centro.cambiar("tarea", ref, { estado: "Hecho" }); aviso = ""; } catch (e) { aviso = e.message; }
  await pintar();
});
centro.alCambiar(() => pintar().catch(() => {}));
await pintar();
