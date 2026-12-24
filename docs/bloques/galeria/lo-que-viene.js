// Galería (paso 343): cuántos días faltan para lo próximo que tienes con fecha. Solo lee.
const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const decir = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

const CSS = `
.c{display:grid;grid-template-columns:72px minmax(0,1fr);gap:var(--espacio-3);align-items:center;min-height:56px;border-bottom:1px solid var(--linea)}
.c b{text-align:center;font-size:var(--letra-2xl);font-weight:600;line-height:1.1;font-variant-numeric:tabular-nums}
.c b small{display:block;font-size:var(--letra-2xs);font-weight:400;color:var(--suave)}
.c span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.c em{display:block;font-size:var(--letra-s);font-style:normal;color:var(--suave)}
.c:first-child b{color:var(--acento)}
.nada{margin:0;color:var(--suave)}`;

async function pintar() {
  const hoy = new Date().toLocaleDateString("sv-SE");
  const dia = (x) => (x.fecha.length > 10 ? new Date(x.fecha).toLocaleDateString("sv-SE") : x.fecha);
  const [eventos, tareas] = await Promise.all([centro.leer("nodos:evento"), centro.leer("nodos:tarea")]);
  const proximas = [...eventos, ...tareas].filter((x) => x.fecha && x.estado !== "Hecho" && dia(x) >= hoy).sort((a, b) => dia(a).localeCompare(dia(b))).slice(0, 6);
  centro.dibujar(proximas.map((x) => {
    const n = Math.round((Date.parse(dia(x)) - Date.parse(hoy)) / 864e5);
    return `<div class="c"><b>${n || "Hoy"}${n ? `<small>${n === 1 ? "día" : "días"}</small>` : ""}</b><div><span>${limpio(x.titulo)}</span><em>${decir(dia(x))}</em></div></div>`;
  }).join("") || '<p class="nada">No tienes nada con fecha por delante.</p>', CSS);
}
centro.alCambiar(() => pintar().catch(() => {}));
await pintar();
