// Contenido de la carpeta: sus carpetas y todo lo de adentro, cada categoría con la forma que mejor la muestra.
// Tocar una cosa la abre; con clic derecho o el dedo apretado, su menú.
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const POR_VEZ = 40, ESTADOS = ["Inbox", "Por hacer", "En curso", "Esperando", "Hecho"];
const CSS = `
section+section{margin-top:var(--espacio-5)}
h5{margin:0 0 var(--espacio-2);font-size:var(--letra-s);font-weight:600}
h5 small{margin-left:var(--espacio-2);font-weight:400;color:var(--suave)}
button{font:inherit;color:inherit;text-align:left;cursor:pointer}
.linea{display:flex;gap:var(--espacio-2);align-items:center;border-bottom:1px solid var(--linea)}
.linea>i{flex:none;width:8px;height:8px;border-radius:50%}
.hecha{flex:none;width:28px;height:28px;padding:0;text-align:center;border:2px solid var(--linea);border-radius:50%;background:none;color:var(--bien)}
.cosa{display:flex;flex:1;gap:var(--espacio-2);align-items:center;min-width:0;min-height:44px;padding:var(--espacio-1) 0;border:0;background:none}
.cosa span{flex:1;min-width:0;overflow-wrap:anywhere}
.cosa small,.tarjeta small{font-size:var(--letra-xs);color:var(--suave)}
.tarjetas{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:var(--espacio-2)}
.tarjeta{display:flex;flex-direction:column;gap:var(--espacio-1);min-height:64px;padding:var(--espacio-3);border:1px solid var(--linea);border-top-width:4px;border-radius:var(--radio-m);background:none;overflow-wrap:anywhere}
.tablero{display:flex;gap:var(--espacio-3);overflow-x:auto;align-items:flex-start}
.tablero>div{flex:1 0 170px;max-width:320px}
.tablero h6{margin:0;font-size:var(--letra-xs);font-weight:400;color:var(--suave)}
.tabla{overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:var(--letra-s)}
th,td{padding:var(--espacio-1) var(--espacio-2);border-bottom:1px solid var(--linea);text-align:left}
th{font-weight:400;color:var(--suave);white-space:nowrap}
td button{min-height:40px;padding:0;border:0;background:none}
.cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px}
.cal>b{font-size:var(--letra-2xs);font-weight:400;color:var(--suave);text-align:center}
.cal>div{min-height:56px;padding:2px;border:1px solid var(--linea);border-radius:var(--radio-xs);overflow:hidden}
.cal>div.hoy{border-color:var(--acento)}
.cal>div.pasado{opacity:.6}
.cal small{font-size:var(--letra-2xs);color:var(--suave)}
.cal button{display:block;width:100%;padding:2px 0;border:0;border-left:3px solid;background:none;font-size:var(--letra-2xs);line-height:1.2;padding-left:3px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.pie,.nada{margin:var(--espacio-2) 0 0;font-size:var(--letra-s);color:var(--suave)}
.mas{min-height:44px;padding:0;border:0;background:none;color:var(--acento)}`;

const toca = (x) => `data-formulario="abrir:${x.ref}" data-cosa="${x.ref}"`;
const dia = (f) => new Date(f + "T12:00:00Z").toLocaleDateString("es-CL", { day: "numeric", month: "short", timeZone: "UTC" });
const punto = (x) => (x.check ? `<button class="hecha" data-formulario="hecha:${x.ref}" aria-pressed="${x.estado === "Hecho"}" aria-label="${limpio((x.estado === "Hecho" ? "Desmarcar " : "Marcar hecha ") + x.titulo)}">${x.estado === "Hecho" ? "✓" : ""}</button>` : `<i style="background:${limpio(x.color)}"></i>`);
const fila = (x, detalle = [x.estado, x.fecha && dia(x.fecha)]) => `<div class="linea" data-clave="${x.ref}">${punto(x)}<button class="cosa" ${toca(x)}><span>${limpio(x.titulo)}</span><small>${limpio(detalle.filter(Boolean).join(" · "))}</small></button></div>`;
const tarjeta = (x, detalle) => `<button class="tarjeta" style="border-top-color:${limpio(x.color)}" ${toca(x)}><span>${limpio(x.titulo)}</span><small>${limpio(detalle)}</small></button>`;
const tarjetas = (xs) => `<div class="tarjetas">${xs.map((x) => tarjeta(x, [x.estado, x.fecha && dia(x.fecha), x.datos.find((d) => d.valor)?.valor].filter(Boolean).join(" · "))).join("")}</div>`;
function tablero(xs) {
  const orden = (e) => (ESTADOS.includes(e) ? ESTADOS.indexOf(e) : ESTADOS.length);
  const columnas = [...new Set(xs.map((x) => x.estado ?? "Sin estado"))].sort((a, b) => orden(a) - orden(b));
  return `<div class="tablero">${columnas.map((e) => { const suyas = xs.filter((x) => (x.estado ?? "Sin estado") === e);
    return `<div><h6>${limpio(e)} · ${suyas.length}</h6>${suyas.slice(0, POR_VEZ).map((x) => fila(x, [x.fecha && dia(x.fecha)])).join("")}${suyas.length > POR_VEZ ? `<p class="pie">${suyas.length - POR_VEZ} más en Archivos</p>` : ""}</div>`; }).join("")}</div>`;
}
function tabla(xs) {
  const columnas = [...(xs.some((x) => x.conEstado) ? [["Estado", (x) => x.estado]] : []), ...(xs.some((x) => x.fecha) ? [["Fecha", (x) => x.fecha && dia(x.fecha)]] : []),
    ...(xs[0]?.datos ?? []).map((d, i) => [d.nombre, (x) => x.datos[i]?.valor])];
  return `<div class="tabla"><table><thead><tr><th>Nombre</th>${columnas.map(([n]) => `<th>${limpio(n)}</th>`).join("")}</tr></thead><tbody>${
    xs.map((x) => `<tr data-clave="${x.ref}"><td><button ${toca(x)}>${limpio(x.titulo)}</button></td>${columnas.map(([, de]) => `<td>${limpio(de(x) || "—")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
// Cuatro semanas desde el lunes de esta; lo de fuera y lo sin fecha se cuenta abajo.
function calendario(xs) {
  const hoy = new Date().toLocaleDateString("sv-SE"), lunes = new Date(hoy + "T12:00:00Z");
  lunes.setUTCDate(lunes.getUTCDate() - ((lunes.getUTCDay() + 6) % 7));
  const dias = Array.from({ length: 28 }, (_, i) => new Date(lunes.getTime() + i * 864e5).toISOString().slice(0, 10));
  const cae = (x, d) => (x.dias ? x.dias.includes(d) : x.fecha === d);
  const fuera = xs.filter((x) => x.fecha && !dias.some((d) => cae(x, d))).length, sin = xs.filter((x) => !x.fecha).length;
  return `<div class="cal">${["lu", "ma", "mi", "ju", "vi", "sá", "do"].map((d) => `<b>${d}</b>`).join("")}${dias.map((d) => {
    const suyas = xs.filter((x) => cae(x, d));
    return `<div class="${d === hoy ? "hoy" : d < hoy ? "pasado" : ""}"><small>${Number(d.slice(8))}</small>${suyas.slice(0, 4).map((x) => `<button data-clave="${d + x.ref}" style="border-color:${limpio(x.color)}" ${toca(x)} title="${limpio(x.titulo)}">${limpio(x.titulo)}</button>`).join("")}${suyas.length > 4 ? `<small>+${suyas.length - 4}</small>` : ""}</div>`;
  }).join("")}</div>${fuera ? `<p class="pie">${fuera} más con fecha fuera de estas 4 semanas</p>` : ""}${sin ? `<p class="pie">${sin} sin fecha</p>` : ""}`;
}
const FORMAS = { tarjetas, tabla, tablero, calendario, lista: (xs) => xs.map((x) => fila(x)).join("") };

const vistas = {}; // cuántas se ven de cada grupo
const seccion = (clave, nombre, cuantas, cuerpo, faltan = 0) => `<section data-clave="${limpio(clave)}"><h5>${limpio(nombre)}<small>${cuantas}</small></h5>${cuerpo}${
  faltan > 0 ? `<button class="mas" data-accion="mas" data-valor="${limpio(clave)}">Ver ${Math.min(faltan, POR_VEZ)} más (quedan ${faltan})</button>` : ""}</section>`;
async function pintar() {
  const c = await centro.carpeta(), carpetas = c?.carpetas ?? [], grupos = c?.grupos ?? [];
  let html = "";
  if (carpetas.length) {
    const n = vistas[":carpetas"] ?? POR_VEZ;
    html += seccion(":carpetas", "Carpetas", carpetas.length, `<div class="tarjetas">${carpetas.slice(0, n).map((x) => tarjeta(x, x.detalle)).join("")}</div>`, carpetas.length - n);
  }
  for (const g of grupos) {
    // El tablero y el calendario reparten todas: se cortan por dentro.
    const entera = g.forma === "tablero" || g.forma === "calendario", n = entera ? g.cosas.length : vistas[g.clave] ?? POR_VEZ;
    html += seccion(g.clave, g.nombre, g.cosas.length, (FORMAS[g.forma] ?? FORMAS.lista)(g.cosas.slice(0, n)), g.cosas.length - n);
  }
  centro.dibujar(html || '<p class="nada">Nada todavía. Crea lo primero con «+ Nuevo aquí».</p>', CSS);
}
centro.alTocar((accion, clave) => { if (accion !== "mas") return; vistas[clave] = (vistas[clave] ?? POR_VEZ) + POR_VEZ; pintar(); });
centro.alCambiar(() => pintar().catch(() => {}));
await pintar();
