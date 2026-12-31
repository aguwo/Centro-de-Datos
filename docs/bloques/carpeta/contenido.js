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
.cosa small{font-size:var(--letra-xs);color:var(--suave)}
.tarjetas{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(260px,100%),1fr));gap:var(--espacio-2);align-items:start}
.ico{flex:none;width:20px;height:20px;fill:currentColor}
.insignia{flex:none;display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:var(--radio-s);background:color-mix(in srgb,var(--c) 18%,transparent);color:var(--c)}
.forma{flex-wrap:wrap;display:flex;gap:var(--espacio-2);align-items:center;min-height:60px;padding:var(--espacio-2) var(--espacio-3);border-radius:var(--radio-m);background:color-mix(in srgb,var(--c) 8%,transparent)}
.abre{flex:1;min-width:100px;min-height:44px;padding:0;border:0;background:none;display:flex;flex-direction:column;justify-content:center;overflow-wrap:anywhere}
.abre b{font-weight:600}
.forma small,.carpeta small{font-size:var(--letra-s);color:var(--suave)}
.abre p{margin:0;font-size:var(--letra-s);color:var(--suave);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.anillo{flex:none;width:44px;height:44px;padding:0;border:0;border-radius:50%;display:flex;align-items:center;justify-content:center;background:conic-gradient(var(--c) calc(var(--p)*1turn),var(--linea) 0)}
.anillo span{width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--acento-fondo);font-weight:600;font-size:var(--letra-s)}
.anillo[aria-pressed=true] span{background:var(--c);color:var(--sobre-acento)}
.gota{flex:none;position:relative;width:22px;height:30px;border:2px solid var(--c);border-radius:50% 50% 50% 50%/60% 60% 40% 40%;overflow:hidden}
.gota i{position:absolute;left:0;right:0;bottom:0;height:calc(var(--p)*100%);background:var(--c)}
.accion{flex:none;min-height:36px;padding:0 var(--espacio-3);border:1px solid var(--linea);border-radius:var(--pildora);background:none;font-size:var(--letra-s)}
.accion[aria-pressed=true]{border-color:transparent;background:color-mix(in srgb,var(--c) 18%,transparent)}
.hoja-cal{flex:none;width:42px;text-align:center;border:1px solid var(--linea);border-radius:var(--radio-s);overflow:hidden}
.hoja-cal i{display:block;background:var(--c);color:var(--sobre-acento);font-style:normal;font-size:var(--letra-3xs);text-transform:uppercase}
.hoja-cal b{display:block;font-size:var(--letra-l)}
.lomo{flex:none;width:38px;height:52px;border-radius:var(--radio-xs);object-fit:cover;background:var(--c)}
.atrasada small{color:var(--alerta)}
.carpeta{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:var(--espacio-1);padding:var(--espacio-3);border:1px solid var(--linea);border-radius:var(--radio-m);background:color-mix(in srgb,var(--c) 6%,transparent);overflow:hidden;overflow-wrap:anywhere}
.carpeta>.ico{width:30px;height:30px;color:var(--c)}
.carpeta b{font-weight:600}
.portada{position:relative;display:flex;align-items:center;justify-content:center;align-self:stretch;height:64px;margin:calc(var(--espacio-3)*-1) calc(var(--espacio-3)*-1) var(--espacio-1);background:color-mix(in srgb,var(--c) 30%,transparent);color:var(--c)}
.portada img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.dato{display:flex;justify-content:space-between;gap:var(--espacio-2);align-self:stretch;font-size:var(--letra-s)}
th button,td button{width:100%;min-height:40px;padding:0;border:0;background:none;text-align:left}
th button{color:var(--suave)}
td.nombre{white-space:nowrap}
td.nombre button{display:inline-block;width:auto;vertical-align:middle;white-space:normal}
td.nombre .lapiz{width:32px;color:var(--suave);text-align:center}
.tablero{display:flex;gap:var(--espacio-3);overflow-x:auto;align-items:flex-start}
.tablero>div{flex:1 0 170px;max-width:320px}
.tablero h6{margin:0;font-size:var(--letra-xs);font-weight:400;color:var(--suave)}
.tabla{overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:var(--letra-s)}
th,td{padding:var(--espacio-1) var(--espacio-2);border-bottom:1px solid var(--linea);text-align:left}
th{font-weight:400;color:var(--suave);white-space:nowrap}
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
const fila = (x, detalle = [x.estado, x.fecha && dia(x.fecha)]) => `<div class="linea" data-clave="${x.ref}">${x.check || !x.icono ? punto(x) : `<span class="insignia" style="--c:${limpio(x.color)}">${ico(x.icono)}</span>`}<button class="cosa" ${toca(x)}><span>${limpio(x.titulo)}</span><small>${limpio(detalle.filter(Boolean).join(" · "))}</small></button></div>`;
let iconos = {};
const ico = (nombre) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${iconos[nombre] ?? ""}</svg>`;
const registro = (x, clase, dentro, decir, estilo = "") => `<button class="${clase}" style="${estilo}" data-formulario="registro:${x.ref}" aria-pressed="${!!x.hoy}" aria-label="${limpio(decir)}">${dentro}</button>`;
const abre = (x, detalle, extra = "") => `<button class="abre" ${toca(x)}><b>${limpio(x.titulo)}</b>${detalle ? `<small>${limpio(detalle)}</small>` : ""}${extra}</button>`;
// La tarjeta de cada cosa, como la dibuja su categoría en el resto de la web (lo que dice viene ya calculado).
const PIEZAS = {
  tarjeta: (x) => `<span class="insignia">${ico(x.icono)}</span>${abre(x, x.estado ?? x.tipo)}`,
  check: (x) => `${punto(x)}${abre(x, [x.estado !== "Hecho" && x.fecha && dia(x.fecha), x.estado].filter(Boolean).join(" · "))}`,
  anillo: (x) => `${registro(x, "anillo", `<span>${x.racha}</span>`, (x.hoy ? "Desmarcar hoy " : "Marcar hoy ") + x.titulo, `--p:${Math.min(x.racha, 7) / 7}`)}${abre(x, x.texto)}`,
  medidor: (x) => `<span class="gota" style="--p:${x.nivel}"><i></i></span>${abre(x, x.texto)}${registro(x, "accion", limpio((x.hoy ? "✓ " : "") + x.accion), x.accion + " " + x.titulo)}`,
  calendario: (x) => `<span class="hoja-cal"><i>${limpio(x.mes)}</i><b>${x.num}</b></span>${abre(x, x.texto)}`,
  hoja: (x) => abre(x, x.texto ? "" : x.tipo, x.texto ? `<p>${limpio(x.texto)}</p>` : ""),
  portada: (x) => `${x.foto ? `<img class="lomo" src="foto:${x.ref}" alt="">` : '<span class="lomo"></span>'}${abre(x, x.estado ?? x.tipo)}`,
};
const pieza = (x) => `<div class="forma${x.atrasada ? " atrasada" : ""}" style="--c:${limpio(x.color)}" data-clave="${x.ref}">${(PIEZAS[x.forma] ?? PIEZAS.tarjeta)(x)}</div>`;
const tarjetas = (xs) => `<div class="tarjetas">${xs.map(pieza).join("")}</div>`;
// Con resúmenes o foto lleva portada; si no, su ícono.
const carpeta = (x) => `<button class="carpeta" style="--c:${limpio(x.color)}" ${toca(x)} data-clave="${x.ref}">${x.resumenes.length || x.foto ? `<span class="portada">${ico(x.icono)}${x.foto ? `<img src="foto:${x.ref}" alt="">` : ""}</span>` : ico(x.icono)}<b>${limpio(x.titulo)}</b><small>${limpio(x.detalle)}</small>${x.resumenes.map((r) => `<span class="dato"><small>${limpio(r.nombre)}</small><span>${limpio(r.valor)}</span></span>`).join("")}</button>`;
function tablero(xs) {
  const orden = (e) => (ESTADOS.includes(e) ? ESTADOS.indexOf(e) : ESTADOS.length);
  const columnas = [...new Set(xs.map((x) => x.estado ?? "Sin estado"))].sort((a, b) => orden(a) - orden(b));
  return `<div class="tablero">${columnas.map((e) => { const suyas = xs.filter((x) => (x.estado ?? "Sin estado") === e);
    return `<div><h6>${limpio(e)} · ${suyas.length}</h6>${suyas.slice(0, POR_VEZ).map((x) => fila(x, [x.fecha && dia(x.fecha)])).join("")}${suyas.length > POR_VEZ ? `<p class="pie">${suyas.length - POR_VEZ} más en Archivos</p>` : ""}</div>`; }).join("")}</div>`;
}
// Orden y edición de celdas: tocar el título ordena (y da vuelta); tocar un dato lo cambia.
const orden = {}; // categoría -> { col, al }
const vacio = (v) => v === undefined || v === null || v === "";
const comparar = (a, b) => (typeof a === "number" && typeof b === "number" ? a - b : String(a ?? "").localeCompare(String(b ?? ""), "es", { numeric: true }));
function tabla(xs, g) {
  const columnas = [["_titulo", "Nombre", (x) => x.titulo], ...(xs.some((x) => x.conEstado) ? [["estado", "Estado", (x) => x.estado]] : []),
    ...(xs.some((x) => x.fecha) ? [["fecha", "Fecha", (x) => x.fecha && dia(x.fecha), (x) => x.fecha]] : []),
    ...(xs[0]?.datos ?? []).map((d, i) => [d.clave, d.nombre, (x) => x.datos[i]?.valor])];
  const o = orden[g.clave], col = o && columnas.find((c) => c[0] === o.col);
  // Se ordena por el dato crudo (una fecha como año-mes-día, un número como número), no por cómo se lee.
  const i = col ? (xs[0]?.datos ?? []).findIndex((d) => d.clave === col[0]) : -1;
  const valor = col && (i >= 0 ? (x) => x.datos[i]?.orden : col[3] ?? col[2]);
  // Lo vacío va siempre al final.
  const filas = col ? [...xs].sort((a, b) => vacio(valor(a)) - vacio(valor(b)) || o.al * comparar(valor(a), valor(b))) : xs;
  return `<div class="tabla"><table><thead><tr>${columnas.map(([c, n]) => `<th aria-sort="${o?.col === c ? (o.al > 0 ? "ascending" : "descending") : "none"}"><button data-accion="orden" data-valor="${limpio(g.clave)}|${limpio(c)}">${limpio(n)}${o?.col === c ? (o.al > 0 ? " ▴" : " ▾") : ""}</button></th>`).join("")}</tr></thead><tbody>${
    filas.slice(0, vistas[g.clave] ?? POR_VEZ).map((x) => `<tr data-clave="${x.ref}"><td class="nombre"><button ${toca(x)}>${limpio(x.titulo)}</button><button class="lapiz" data-formulario="celda:${x.ref}:_titulo" aria-label="Cambiar el nombre de ${limpio(x.titulo)}">✎</button></td>${
      columnas.slice(1).map(([c, n, de]) => `<td><button data-formulario="celda:${x.ref}:${limpio(c)}" aria-label="${limpio(n + " de " + x.titulo)}">${limpio(de(x) || "—")}</button></td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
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
// En lista, lo que tiene botón (un hábito, una planta) va con su tarjeta: ahí se marca.
const conBoton = (x) => x.forma === "anillo" || x.forma === "medidor";
const FORMAS = { tarjetas, tabla, tablero, calendario, lista: (xs) => (xs.some(conBoton) ? tarjetas(xs) : xs.map((x) => fila(x)).join("")) };

const vistas = {}; // cuántas se ven de cada grupo
const seccion = (clave, nombre, cuantas, cuerpo, faltan = 0) => `<section data-clave="${limpio(clave)}"><h5>${limpio(nombre)}<small>${cuantas}</small></h5>${cuerpo}${
  faltan > 0 ? `<button class="mas" data-accion="mas" data-valor="${limpio(clave)}">Ver ${Math.min(faltan, POR_VEZ)} más (quedan ${faltan})</button>` : ""}</section>`;
async function pintar() {
  const c = await centro.carpeta(), carpetas = c?.carpetas ?? [], grupos = c?.grupos ?? [];
  iconos = c?.iconos ?? {};
  let html = "";
  if (carpetas.length) {
    const n = vistas[":carpetas"] ?? POR_VEZ;
    html += seccion(":carpetas", "Carpetas", carpetas.length, `<div class="tarjetas">${carpetas.slice(0, n).map(carpeta).join("")}</div>`, carpetas.length - n);
  }
  for (const g of grupos) {
    // El tablero y el calendario reparten todas; la tabla ordena todas y corta adentro.
    const entera = g.forma === "tablero" || g.forma === "calendario", n = entera ? g.cosas.length : vistas[g.clave] ?? POR_VEZ;
    html += seccion(g.clave, g.nombre, g.cosas.length, (FORMAS[g.forma] ?? FORMAS.lista)(g.forma === "tabla" ? g.cosas : g.cosas.slice(0, n), g), g.cosas.length - n);
  }
  centro.dibujar(html || '<p class="nada">Nada todavía. Crea lo primero con «+ Nuevo aquí».</p>', CSS);
}
centro.alTocar((accion, valor) => {
  if (accion === "orden") { const [g, col] = valor.split("|"); orden[g] = { col, al: orden[g]?.col === col ? -orden[g].al : 1 }; }
  else if (accion === "mas") vistas[valor] = (vistas[valor] ?? POR_VEZ) + POR_VEZ;
  else return;
  pintar();
});
centro.alCambiar(() => pintar().catch(() => {}));
await pintar();
