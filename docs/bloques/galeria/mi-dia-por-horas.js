// «Tu día» de Hoy, como bloque programado (antes tuDia, en hoy.js, que sigue ahí): lo de hoy por horas, desde ahora.
// Arrastrar una tarea encima o mover lo que ya está lo pone la web (agenda-bloque.js), por las marcas data-.
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const hhmm = (h) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;
const ALTO = 44, HASTA = 24, DURACION = 0.75, ESCALON = 22, LINEA = 15.6;
const CSS = `
html,body,#bloque{height:100%}
.agenda{height:100%;overflow-y:auto}
button{font:inherit;letter-spacing:inherit;color:inherit;cursor:pointer;min-height:var(--alto-control)}
.agenda-cab, .agenda-todo, .agenda-cuerpo { display: grid; }
.agenda .hora { font-size: var(--letra-2xs); color: var(--suave); font-variant-numeric: tabular-nums; }
.agenda-cuerpo { position: relative; margin-top: 8px; }
.horas { position: relative; }
.horas .hora { position: absolute; right: 8px; transform: translateY(-50%); }
.dia { position: relative; border-left: 1px solid var(--linea); background: repeating-linear-gradient(var(--linea) 0 1px, transparent 1px var(--alto)); }
.dia.soltar { outline: 2px dashed var(--acento); outline-offset: -2px; background-color: color-mix(in srgb, var(--acento) 8%, transparent); }
.bloque { position: absolute; display: flex; flex-direction: column; overflow: hidden; padding: 3px 8px; border: 0; border-radius: var(--radio-xs); text-align: left;
          font-size: var(--letra-xs); line-height: 1.3; background: color-mix(in srgb, var(--c) 16%, var(--vidrio-fuerte)); box-shadow: inset 3px 0 var(--c); }
.bloque b { font-weight: 600; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: var(--lineas, 3); overflow-wrap: anywhere; }
.bloque.corto b, .bloque.todo-el-dia b { -webkit-line-clamp: 1; }
.bloque.unico { background: color-mix(in srgb, var(--c) 86%, var(--negro)); color: var(--blanco); box-shadow: none; }
.bloque.unico small { color: var(--blanco-80); }
.bloque.encima { outline: 1.5px solid var(--fondo-agenda, var(--vidrio-fuerte)); outline-offset: 0; box-shadow: inset 3px 0 var(--c), var(--sombra-m); }
.bloque.unico.encima { box-shadow: var(--sombra-m); }
.bloque small { flex: none; color: var(--suave); font-variant-numeric: tabular-nums; }
.bloque.tarea { background: color-mix(in srgb, var(--c) 8%, var(--vidrio-fuerte)); outline: 1px dashed var(--c); outline-offset: -1px; }
.bloque.apretado { padding-block: 1px; line-height: 1.1; }
.bloque.habito { background: color-mix(in srgb, var(--c) 8%, var(--vidrio-fuerte)); }
.bloque.habito b::before, .chip-mes.habito::before { content: "↻ "; color: var(--c); }
.bloque.habito.hecho b, .chip-mes.habito.hecho { text-decoration: line-through; opacity: .6; }
.bloque.corto, .bloque.todo-el-dia { flex-direction: row; align-items: baseline; gap: 6px; }
.bloque.todo-el-dia { position: static; }
.bloque, .chip-mes { -webkit-touch-callout: none; user-select: none; }
.moviendo { opacity: .35; }
.bloque.sombra { z-index: var(--capa-aviso); left: 2px; width: calc(100% - 4px); pointer-events: none; background: color-mix(in srgb, var(--c) 30%, var(--vidrio-fuerte));
  outline: 2px dashed var(--c); outline-offset: -2px; }
.bloque.sombra b { -webkit-line-clamp: 1; }
.bloque.sombra small { color: var(--texto); font-weight: 600; }
.ahora { position: absolute; left: 0; right: 0; z-index: 1; height: 2px; background: var(--alerta); pointer-events: none; }
.ahora::before { content: ""; position: absolute; left: -5px; top: -4px; width: 10px; height: 10px; border-radius: 50%; background: var(--alerta); }
@media (width < 900px){.agenda{max-height:480px}}`;

// Si dos se pisan, se escalonan: abajo lo que se repite y encima lo de una vez.
function columnas(cosas) {
  const grupos = [];
  for (const x of cosas) {
    const g = grupos.find((g) => g.some((y) => x.ini < y.fin && y.ini < x.fin));
    g ? g.push(x) : grupos.push([x]);
  }
  const fijo = (x) => !x.tarea && !x.unico;
  for (const g of grupos) g.sort((a, b) => fijo(b) - fijo(a) || a.ini - b.ini).forEach((x, i) => (x.col = i));
  return cosas;
}

let datos = null;
function dibujar() {
  const ahora = new Date().getHours() + new Date().getMinutes() / 60, desde = Math.min(new Date().getHours(), 22), d = datos.hoy;
  const horas = Array.from({ length: HASTA - desde }, (_, i) => `<span class="hora" style="top:${i * ALTO}px">${desde + i}:00</span>`).join("");
  const bloques = columnas(datos.cosas.filter((x) => x.ini !== null && x.fin > desde)).map((x) => {
    const ini = Math.max(x.ini, desde), alto = Math.max(22, (x.fin - ini) * ALTO - 2);
    const clases = `bloque${x.tarea ? " tarea" : ""}${alto < 2 * LINEA + 6 ? " apretado" : ""}${alto < 28 ? " corto" : ""}${x.col ? " encima" : ""}${x.unico ? " unico" : ""}`;
    const lineas = Math.min(3, Math.max(1, Math.floor((alto - 6) / LINEA) - 1));
    return `<button type="button" class="${clases}" data-clave="${x.ref}" data-cosa="${x.ref}" data-dia="${d}" data-agenda="${x.ref}" data-ini="${x.ini}" data-fin="${x.fin}" data-formulario="panel:${x.ref}" title="${limpio(x.titulo)}" style="--c:${limpio(x.color)};--lineas:${lineas};top:${(ini - desde) * ALTO}px;height:${alto}px;left:calc(${x.col * ESCALON}% + 2px);width:calc(${100 - x.col * ESCALON}% - 4px);z-index:${x.col + 1}"><b>${limpio(x.titulo)}</b><small>${hhmm(x.ini)}${x.fin - x.ini !== DURACION ? "–" + hhmm(x.fin) : ""}</small></button>`;
  }).join("");
  centro.dibujar(`<div class="agenda"><div class="agenda-cuerpo" style="grid-template-columns:52px minmax(0,1fr);height:${(HASTA - desde) * ALTO}px;--alto:${ALTO}px"><div class="horas">${horas}</div><div class="dia hoy" data-d="${d}" data-desde="${desde}" data-alto="${ALTO}">${bloques}${ahora >= desde ? `<i class="ahora" style="top:${(ahora - desde) * ALTO}px"></i>` : ""}</div></div></div>`, CSS);
}

// Un repintado a la vez; lo que cambie mientras tanto se pinta después. Si algo no se pudo leer, se reintenta.
let pintando = false, falta = false;
async function repintar() {
  falta = true;
  if (pintando) return;
  pintando = true;
  while (falta) {
    falta = false;
    try { datos = await centro.agenda(); dibujar(); } catch {
      centro.dibujar(`<p>Cargando…</p>`, CSS);
      await new Promise((ok) => setTimeout(ok, 8000));
      falta = true;
    }
  }
  pintando = false;
}
centro.alCambiar(repintar);
setInterval(repintar, 60000); // la línea de «ahora» avanza sola, y a medianoche cambia de día
await repintar();
