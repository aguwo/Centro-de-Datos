// «Plan de hoy», la otra vista de Hoy, como bloque programado (antes planDeHoy, en hoy.js, que sigue ahí): tu semana en
// anillos y lo de hoy en tarjetas. Al marcar, la tarjeta se apaga y baja mientras las demás suben (data-desliza).
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const CSS = `
html,body,#bloque{height:100%}
.todo{height:100%;display:flex;flex-direction:column;line-height:1.5;letter-spacing:var(--interletra-texto);font-size:var(--letra-m)}
h4{margin:0;font-size:var(--letra-l);font-weight:600;letter-spacing:var(--interletra-titulo)}
button{font:500 var(--letra-m) var(--sans,system-ui);letter-spacing:inherit;line-height:1.5;color:inherit;background:transparent;cursor:pointer;min-height:var(--alto-control);padding:6px 12px;border:1px solid var(--borde);border-radius:var(--radio-s)}
button.pildora{min-height:var(--alto-chico);padding:4px 12px;border:0;border-radius:var(--pildora);background:var(--linea);color:var(--suave);font-size:var(--letra-s);line-height:normal}
.desliza{flex:1;min-height:0;overflow-y:auto}
.vacio{margin:0;color:var(--suave);font-size:var(--letra-s);text-wrap:pretty}
.icono{width:18px;height:18px;fill:currentColor}
.insignia{display:inline-flex;align-items:center;justify-content:center;flex:none;width:34px;height:34px;border-radius:var(--radio-s);color:var(--c);background:color-mix(in srgb,var(--c) 16%,transparent)}
button.casilla{flex:none;min-height:0;margin:0;padding:0;border-radius:50%;border:1.5px solid var(--tenue);display:grid;place-items:center}
button.casilla[aria-checked="true"]::after{content:"";width:5px;height:10px;border:solid var(--sobre-acento);border-width:0 2px 2px 0;transform:translateY(-1px) rotate(45deg)}
.meta{color:var(--suave);font-size:var(--letra-s);white-space:nowrap;font-variant-numeric:tabular-nums}
.meta.atrasada{color:var(--alerta)}
.mas-cosa{flex:none;display:inline-grid;place-items:center;width:28px;height:28px;margin-left:auto;border-radius:var(--radio-xs);color:var(--suave);line-height:1;cursor:pointer}
.mas-cosa::before{content:"⋯"}
@media (hover:hover){.mas-cosa{opacity:0}li:is(:hover,:focus-visible) .mas-cosa{opacity:1}.mas-cosa:hover{background:var(--resalte);color:var(--texto)}}
.plan-cabeza { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--espacio-2) var(--espacio-4); padding: var(--espacio-3) var(--espacio-4); border-bottom: 1px solid var(--linea); }
.semana-anillos { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; text-align: center; margin-bottom: 18px; }
.dia-anillo { display: grid; justify-items: center; gap: 4px; font-variant-numeric: tabular-nums; }
.dia-anillo small { min-width: 22px; padding: 0 6px; border-radius: var(--pildora); color: var(--suave); font-size: var(--letra-xs); font-weight: 600; }
.dia-anillo > b { font-size: var(--letra-s); font-weight: 500; color: var(--suave); }
.dia-anillo.actual small { background: var(--linea); color: var(--texto); }
.dia-anillo.actual > b { color: var(--texto); font-weight: 600; }
.dia-anillo.futuro { opacity: .45; }
.dia-anillo .anillo-avance { width: 30px; height: 30px; }
.dia-anillo .anillo-avance circle { stroke-width: 6; }
.dia-anillo .anillo-avance b { display: none; }
.plan-cabeza { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
.plan-cabeza h4 { margin: 0; font-size: var(--letra-l); letter-spacing: var(--interletra-titulo); }
.plan { list-style: none; margin: 0; padding: 0 0 2px; display: grid; gap: 8px; align-content: start; }
.plan li { display: flex; align-items: center; gap: 12px; padding: 10px 14px 10px 10px; border-radius: var(--radio); background: var(--vidrio-fuerte);
           box-shadow: var(--sombra-s); transition: opacity var(--pausado) ease; }
.plan li[draggable="true"] { cursor: grab; }
.plan .insignia { width: 40px; height: 40px; border-radius: var(--radio-m); transition: filter var(--pausado) ease; }
.plan .que { flex: 1; min-width: 0; display: grid; gap: 1px; }
.plan .nombre { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
.plan .meta { display: flex; align-items: center; gap: 4px; min-width: 0; }
.plan .meta .icono { flex: none; width: 13px; height: 13px; }
.plan .meta span { overflow: hidden; text-overflow: ellipsis; }
.plan .casilla { width: 22px; height: 22px; border-color: var(--tenue); }
.plan .casilla[aria-checked="true"] { background: var(--bien); border-color: var(--bien); }
.plan .casilla.recien[aria-checked="true"] { animation: marcar var(--pausado) var(--suave-curva); }
.plan li.hecha { opacity: .45; }
.plan li.hecha .insignia { filter: grayscale(1); }
.cuenta-plan { margin-left: 4px; color: var(--suave); font-size: var(--letra-s); font-weight: 500; font-variant-numeric: tabular-nums; }
.plan .en-curso { padding: 3px 9px; border-radius: var(--pildora); background: color-mix(in srgb, var(--acento) 16%, transparent); color: var(--acento);
               font-size: var(--letra-xs); font-weight: 600; white-space: nowrap; }
@keyframes marcar { 0% { transform: scale(.6); } 60% { transform: scale(1.15); } 100% { transform: none; } }
@media (prefers-reduced-motion: reduce) { .plan li, .plan .insignia { transition: none; } .plan .casilla.recien { animation: none; } }
.anillo-avance { position: relative; flex: none; display: grid; place-items: center; width: 56px; height: 56px; }
.anillo-avance .aro { position: absolute; inset: 0; transform: rotate(-90deg); }
.anillo-avance circle { fill: none; stroke-width: 4; }
.anillo-avance .pista { stroke: var(--linea); }
.anillo-avance .lleno { stroke: var(--c, var(--acento)); stroke-linecap: round; }
.anillo-avance b { font-size: var(--letra-2xs); font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
@media (prefers-reduced-motion: reduce) { .plan-avance details > summary > .d-baja { transition: none; } }`;

const svg = (dentro, clase, caja = "0 0 24 24") => `<svg viewBox="${caja}" class="${clase}" aria-hidden="true">${dentro}</svg>`;
function anillo(x, color) {
  const pct = x.de ? Math.round((x.hechas / x.de) * 100) : 0, c = '<circle cx="22" cy="22" r="18" pathLength="100"';
  return `<span class="anillo-avance" style="--c:${color}">${svg(`${c} class="pista"/>${pct ? `${c} class="lleno" stroke-dasharray="100" stroke-dashoffset="${100 - pct}"/>` : ""}`, "aro", "0 0 44 44")}<b></b></span>`;
}

let datos = null;
function dibujar() {
  const { hoy, cosas, semana } = datos, hechas = cosas.filter((x) => x.hecha).length;
  const dias = semana.map((x) => `<span class="dia-anillo${x.dia === hoy ? " actual" : x.dia > hoy ? " futuro" : ""}" title="${x.de ? `${x.hechas} de ${x.de} hechas` : "Nada ese día"}"><small>${x.letra}</small>${
    anillo(x, x.de && x.hechas === x.de ? "var(--bien)" : x.dia === hoy ? "var(--acento)" : "var(--alerta)")}<b>${x.numero}</b></span>`).join("");
  const tarjeta = (x) => `<li class="${x.clase}${x.hecha ? " hecha" : ""}" data-clave="${x.ref}" data-cosa="${x.ref}" data-dia="${hoy}"${x.clase === "tarea" && !x.hecha ? ` data-arrastra="${x.ref}" draggable="true"` : ""}><span class="insignia" style="--c:${limpio(x.color)}">${svg(x.dibujo, "icono")}</span><div class="que"><a class="nombre" data-formulario="panel:${x.ref}" title="${limpio(x.titulo)}">${limpio(x.titulo)}</a><span class="meta${x.atrasada ? " atrasada" : ""}">${svg(x.simbolo, "icono")}<span>${limpio(x.texto)}</span></span></div>${
    x.marcable ? `<button type="button" class="casilla${x.recien ? " recien" : ""}" role="checkbox" aria-checked="${x.marcada}" aria-label="${x.marcada ? "Desmarcar " : "Marcar como hecho "}${limpio(x.titulo)}" data-formulario="plan-${x.marcada ? "desmarcar" : "marcar"}:${x.ref}"></button>`
      : x.ahora ? '<span class="en-curso">Ahora</span>' : ""}<span class="mas-cosa" data-mas aria-hidden="true" title="Más opciones"></span></li>`;
  centro.dibujar(`<div class="todo"><div class="semana-anillos">${dias}</div><div class="plan-cabeza"><h4>Plan de hoy <small class="cuenta-plan">${cosas.length ? `${hechas} de ${cosas.length}` : ""}</small></h4><button type="button" class="pildora" data-formulario="agregar-hoy">Agregar +</button></div><ul class="plan desliza" data-desliza>${
    cosas.length ? cosas.map(tarjeta).join("") : '<p class="vacio entero">Nada para hoy. Toca «Agregar» para planear algo.</p>'}</ul></div>`, CSS);
}

// Un repintado a la vez; lo que cambie mientras tanto se pinta después. Si algo no se pudo leer, se reintenta.
let pintando = false, falta = false;
async function repintar() {
  falta = true;
  if (pintando) return;
  pintando = true;
  while (falta) {
    falta = false;
    try { datos = await centro.plan(); dibujar(); } catch {
      centro.dibujar(`<p class="vacio">Cargando…</p>`, CSS);
      await new Promise((ok) => setTimeout(ok, 8000));
      falta = true;
    }
  }
  pintando = false;
}
centro.alCambiar(repintar);
setInterval(repintar, 60000); // así un evento que termina se apaga y baja solo
await repintar();
