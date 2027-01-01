// «Áreas y proyectos» de Productividad, como bloque programado (antes areasYProyectos, en productividad.js, que sigue ahí).
// Elegir un área o un proyecto filtra el bloque de tareas. Lo calcula la web (centro.productividad).
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const CSS = `
html,body,#bloque{height:100%}
.todo{padding:0 var(--sangria,0px);height:100%;display:flex;flex-direction:column;min-height:0}
button{font:500 var(--letra-m) var(--sans,system-ui);letter-spacing:inherit;line-height:1.5;color:inherit;background:transparent;cursor:pointer;min-height:var(--alto-control);padding:6px 12px;border:1px solid var(--borde);border-radius:var(--radio-s)}
.pildoras{display:flex;flex-wrap:wrap;gap:6px;padding-bottom:12px;margin-bottom:8px;border-bottom:1px solid var(--linea)}
.pildoras button{min-height:var(--alto-chico);padding:5px 12px;border:1px solid var(--linea);border-radius:var(--pildora);font-size:var(--letra-s);font-weight:500;line-height:normal;white-space:nowrap}
.pildoras button[aria-pressed="true"]{border-color:color-mix(in srgb,var(--acento) 55%,transparent);background:color-mix(in srgb,var(--acento) 16%,transparent);font-weight:600}
.pildoras .con-atrasadas::after{content:"";display:inline-block;width:6px;height:6px;margin-left:7px;border-radius:50%;background:var(--alerta);vertical-align:2px}
.pildoras .soltar{outline:2px dashed var(--acento);outline-offset:1px}
.barra-orden{display:flex;justify-content:flex-end;margin-bottom:4px}
.barra-orden button{min-height:var(--alto-chico);padding:4px 12px;border:0;border-radius:var(--pildora);background:var(--linea);color:var(--suave);font-size:var(--letra-s);line-height:normal}
.proyectos{flex:1;min-height:0;overflow-y:auto;list-style:none;margin:0 calc(-1 * var(--sangria,0px));padding:0;display:grid;gap:2px;align-content:start}
.proyectos li{position:relative}
.proyectos li[draggable="true"]{cursor:grab}
.filtro{width:100%;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 12px;align-items:center;padding:10px 12px;border:0;border-radius:var(--radio-m);text-align:left;line-height:normal}
@media (hover:hover){.filtro:hover{background:color-mix(in srgb,var(--texto) 8%,transparent)}.pildoras button:hover{border-color:var(--suave)}}
.filtro[aria-pressed="true"]{background:color-mix(in srgb,var(--acento) 16%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--acento) 30%,transparent)}
.filtro .nombre,.filtro .proxima{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.filtro .nombre{font-weight:600}
.meta{color:var(--suave);font-size:var(--letra-s);white-space:nowrap;font-variant-numeric:tabular-nums}
.meta.atrasada{color:var(--alerta)}
.filtro .barra-p,.filtro .proxima{grid-column:1 / -1}
.filtro .proxima{font-size:var(--letra-s);color:var(--suave)}
.barra-p{display:block;height:6px;border-radius:var(--pildora);background:var(--linea);overflow:hidden}
.barra-p span{display:block;height:100%;background:var(--acento-fondo)}
.punto{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--c);margin-right:7px}
.proyectos .vacio{padding:10px 12px;color:var(--suave);font-size:var(--letra-s)}
.proyectos li.soltar>.fila .filtro{box-shadow:inset 0 0 0 2px var(--acento);background:color-mix(in srgb,var(--acento) 8%,transparent)}
.proyectos .proyecto .barra-p span{background:var(--c)}
.proyectos .cerrar{position:absolute;right:12px;bottom:6px;padding:2px 8px;font-size:var(--letra-xs)}
.proyectos .objetivo{margin:4px 0}
.proyectos .objetivo>.filtro{--c:var(--objetivo)}
.proyectos .objetivo .anillo{display:inline-block;width:10px;height:10px;margin-right:7px;border:2.5px solid var(--objetivo);border-radius:50%;vertical-align:-1px}
.proyectos .objetivo>.filtro .barra-p{position:relative;overflow:visible}
.proyectos .objetivo>.filtro .barra-p>span{background:var(--objetivo);border-radius:var(--pildora)}
.proyectos .objetivo .hoy{position:absolute;top:-3px;bottom:-3px;width:2px;margin-left:-1px;border-radius:var(--radio-2xs);background:var(--texto);opacity:.5}
.proyectos .objetivo.atrasado>.filtro .meta{color:var(--alerta)}
.proyectos .objetivo.atrasado>.filtro .barra-p>span{background:var(--alerta)}
.proyectos .aportan{list-style:none;margin:0 0 0 17px;padding:0 0 0 8px;border-left:2px solid color-mix(in srgb,var(--objetivo) 30%,transparent);display:grid;gap:2px}
.proyectos .aportan .vacio{padding:6px 12px}
.proyectos .sueltos{margin:10px 12px 2px;font-size:var(--letra-xs);font-weight:600;letter-spacing:var(--interletra-rotulo);text-transform:uppercase;color:var(--suave)}
.proyectos .fila{position:relative}
.proyectos .fila .filtro.con-cerrar{padding-bottom:34px}
.proyectos .subproyectos{list-style:none;margin:2px 0 4px 17px;padding:0 0 0 8px;border-left:2px solid color-mix(in srgb,var(--c) 30%,transparent);display:grid;gap:2px}`;
let datos;
function proyecto(p) {
  return `<li class="proyecto" data-clave="${p.ref}" data-cosa="${p.ref}" data-recibe="${p.ref}"${datos.mio ? ` data-ordena="${p.ref}"` : ""} style="--c:${limpio(p.color)}"><div class="fila"><button class="filtro${p.cerrar ? " con-cerrar" : ""}" aria-pressed="${p.activo}" data-formulario="prod-filtro:${p.ref}"><span class="nombre"><i class="punto"></i>${limpio(p.nombre)}</span><span class="meta${p.atrasada ? " atrasada" : ""}">${limpio(p.meta)}</span><span class="barra-p"><span style="width:${Number(p.avance)}%"></span></span>${p.proxima ? `<span class="proxima">${limpio(p.proxima)}</span>` : ""}</button>${p.cerrar ? `<button class="cerrar" data-formulario="prod-cerrar:${p.ref}" title="No le queda nada pendiente: marcarlo como hecho">✓ Cerrar proyecto</button>` : ""}</div>${p.hijos.length ? `<ul class="subproyectos" aria-label="${limpio(`Dentro de ${p.nombre}`)}">${p.hijos.map(proyecto).join("")}</ul>` : ""}</li>`;
}
function objetivo(o) {
  return `<li class="objetivo${o.atrasado ? " atrasado" : ""}" data-clave="${o.ref}" data-recibe="${o.ref}" style="--objetivo:${limpio(o.color)}"><button class="filtro" aria-pressed="${o.activo}" data-cosa="${o.ref}" data-formulario="prod-filtro:${o.ref}" title="${limpio(o.title)}"><span class="nombre"><i class="anillo"></i>${limpio(o.titulo)}</span><span class="meta">Objetivo · ${limpio(o.texto)}</span><span class="barra-p"><span style="width:${Number(o.avance)}%"></span>${o.tiempo === null ? "" : `<i class="hoy" style="left:${Number(o.tiempo)}%"></i>`}</span></button><ul class="aportan">${o.suyos.length ? o.suyos.map(proyecto).join("") : `<li class="vacio">Nada le aporta todavía.</li>`}</ul></li>`;
}
function dibujar() {
  const chips = datos.chips.map((c) => `<button class="${c.atrasadas ? "con-atrasadas" : ""}" aria-pressed="${c.activo}" title="${limpio(c.title)}" data-formulario="prod-area:${c.ref}"${c.area ? ` data-arrastra="${c.ref}" data-recibe="${c.ref}"` : ""}>${limpio(c.nombre)}</button>`).join("");
  const filas = datos.metas.map(objetivo).join("") + (datos.metas.length && datos.sueltos.length ? `<li class="sueltos">Sin objetivo</li>` : "") + datos.sueltos.map(proyecto).join("") + (datos.vacio ? `<li class="vacio entero">${limpio(datos.vacio)}</li>` : "");
  centro.dibujar(`<div class="todo"><div class="pildoras" role="group" aria-label="Áreas">${chips}</div><div class="barra-orden"><button data-formulario="prod-orden:proyectos" aria-haspopup="menu">${limpio(datos.orden)} ▾</button></div><ul class="proyectos">${filas}</ul></div>`, CSS);
}
// Un repintado a la vez; lo que cambie mientras tanto se pinta después. Si algo no se pudo leer, se reintenta.
let pintando = false, falta = false;
async function repintar() {
  falta = true;
  if (pintando) return;
  pintando = true;
  while (falta) {
    falta = false;
    try { datos = (await centro.productividad()).proyectos; dibujar(); } catch {
      centro.dibujar(`<p class="vacio">Cargando…</p>`, CSS);
      await new Promise((ok) => setTimeout(ok, 8000));
      falta = true;
    }
  }
  pintando = false;
}
centro.alCambiar(repintar);
await repintar();
