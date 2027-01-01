// «Tareas de hoy» de Hoy, como bloque programado (antes tareasDeHoy, en hoy.js, que sigue ahí): 3 prioridades, lo de hoy y lo atrasado.
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const hoyTexto = () => new Date().toLocaleDateString("sv-SE");
const corto = (t) => t.split("-").reverse().slice(0, 2).join("/");
const sinHora = (d) => d.getUTCHours() === 0 && d.getUTCMinutes() === 0;
const dia = (f) => (!f ? null : sinHora(new Date(f)) ? f.slice(0, 10) : new Date(f).toLocaleDateString("sv-SE"));
const hora = (f) => (!f || sinHora(new Date(f)) ? "" : new Date(f).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" }));
const porFecha = (a, b) => (a.fecha ?? "").localeCompare(b.fecha ?? "");
const CSS = `
html,body,#bloque{height:100%}
.grupos{height:100%;overflow:auto;overscroll-behavior:contain}
h4{margin:20px 0 2px;font-size:var(--letra-xs);font-weight:600;text-transform:uppercase;letter-spacing:var(--interletra-rotulo);color:var(--suave)}
h4.alerta{color:var(--alerta)}
.prioridades{padding:12px 14px 6px;border-radius:var(--radio-m);background:color-mix(in srgb,var(--acento) 8%,transparent);border:1px solid color-mix(in srgb,var(--acento) 30%,transparent)}
.prioridades h4{margin:0 0 2px;color:var(--acento)}
.vacio{margin:0;color:var(--suave);font-size:var(--letra-s);text-wrap:pretty}
.prioridades .vacio{padding:6px 0 8px}
.pista{font-size:var(--letra-xs);color:var(--suave);margin:8px 0 0}
.tareas{list-style:none;margin:0;padding:0}
.tareas li{display:flex;align-items:center;gap:6px 10px;padding:8px 0;border-top:1px solid var(--linea);flex-wrap:wrap}
.tareas li:first-child{border-top:0}
.tareas li[draggable="true"]{cursor:grab}
.tareas .nombre{flex:1 1 160px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}
@media (hover:hover){.tareas .nombre:hover{text-decoration:underline}}
.tareas li.hecha .nombre{text-decoration:line-through;color:var(--suave)}
.prioridades .tareas .nombre{font-weight:600;font-size:var(--letra-l);white-space:normal;letter-spacing:var(--interletra-titulo)}
button{font:500 var(--letra-m) var(--sans,system-ui);letter-spacing:inherit;line-height:1.5;color:inherit;background:transparent;cursor:pointer;min-height:var(--alto-control);padding:6px 12px;border:1px solid var(--borde);border-radius:var(--radio-s)}
button.estrella{border:0;padding:0 2px;font-size:var(--letra-l);font-weight:500;line-height:1;color:var(--suave);letter-spacing:var(--interletra-titulo)}
button.estrella.puesta{color:var(--aviso)}
button.casilla{flex:none;width:18px;height:18px;min-height:0;margin:0;padding:0;border-radius:50%;border:1.5px solid var(--suave);display:grid;place-items:center}
button.casilla[aria-checked="true"]{background:var(--acento-fondo);border-color:var(--acento-fondo)}
button.casilla[aria-checked="true"]::after{content:"";width:4px;height:8px;border:solid var(--sobre-acento);border-width:0 2px 2px 0;transform:translateY(-1px) rotate(45deg)}
.meta{color:var(--suave);font-size:var(--letra-xs)}
.meta.atrasada{color:var(--alerta)}
.punto{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--c);margin-right:5px}
.acciones-fila{display:flex;gap:4px}
.acciones-fila button{padding:2px 8px;font-size:var(--letra-xs)}
.mas-cosa{flex:none;display:inline-grid;place-items:center;width:28px;height:28px;margin-left:auto;border-radius:var(--radio-xs);color:var(--suave);line-height:1;cursor:pointer}
.mas-cosa::before{content:"⋯"}
@media (hover:hover){
.tareas li{position:relative}
.tareas .acciones-fila{position:absolute;right:0;padding-left:12px;visibility:hidden;background:linear-gradient(to right,transparent,var(--vidrio-fuerte) 12px)}
.tareas li:hover .acciones-fila,.tareas li:focus-within .acciones-fila{visibility:visible}
.mas-cosa{opacity:0}
li:is(:hover,:focus-visible) .mas-cosa{opacity:1}
.mas-cosa:hover{background:var(--resalte);color:var(--texto)}}`;
let todas = [];
function dibujar() {
  const hoy = hoyTexto(), esPrioridad = (n) => n.props?.prioridad_dia === hoy;
  const pendientes = todas.filter((n) => n.estado !== "Hecho" && !esPrioridad(n));
  const prioridades = todas.filter(esPrioridad).sort((a, b) => (a.estado === "Hecho") - (b.estado === "Hecho"));
  const hechas = prioridades.filter((n) => n.estado === "Hecho").length;
  centro.titulo?.({ lado: prioridades.length ? [{ texto: `${hechas} de ${prioridades.length} hechas` }] : [] });
  const fila = (n, { atrasada } = {}) => {
    const hecha = n.estado === "Hecho", d = dia(n.fecha), destacada = esPrioridad(n);
    const meta = [n.dentro, atrasada && d && corto(d), hora(n.fecha)].filter(Boolean).join(" · ");
    const punto = n.punto ? `<i class="punto" style="--c:${limpio(n.punto)}"></i>` : "";
    const boton = (accion, texto, titulo = "") => `<button data-formulario="${accion}:${n.ref}" title="${titulo}">${texto}</button>`;
    return `<li class="${hecha ? "hecha" : ""}" data-clave="${n.ref}" data-cosa="${n.ref}" data-dia="${hoy}"${hecha ? "" : ` data-arrastra="${n.ref}"`}><button class="casilla" role="checkbox" aria-checked="${hecha}" data-formulario="hecha:${n.ref}" title="${hecha ? "Desmarcar" : "Marcar como hecha"}"></button><button class="estrella${destacada ? " puesta" : ""}" data-formulario="prioridad:${n.ref}" title="${destacada ? "Quitar de mis prioridades" : "Hacer una de mis 3 prioridades de hoy"}">${destacada ? "★" : "☆"}</button><a class="nombre" data-formulario="panel:${n.ref}" title="${limpio(n.titulo)}">${limpio(n.titulo)}</a>${meta ? `<span class="meta${atrasada ? " atrasada" : ""}">${punto}${limpio(meta)}</span>` : ""}${atrasada ? `<span class="acciones-fila">${boton("mover-hoy", "Hoy")}${boton("mover-manana", "Mañana")}${boton("archivar", "Archivar", "Deja de aparecer, pero se puede recuperar")}</span>` : ""}<span class="mas-cosa" data-mas aria-hidden="true" title="Más opciones"></span></li>`;
  };
  const lista = (ns, o) => `<ul class="tareas">${ns.map((n) => fila(n, o)).join("")}</ul>`;
  const deHoy = pendientes.filter((n) => dia(n.fecha) === hoy).sort(porFecha), atrasadas = pendientes.filter((n) => dia(n.fecha) && dia(n.fecha) < hoy).sort(porFecha);
  const nada = !prioridades.length && !deHoy.length && !atrasadas.length;
  centro.dibujar(`<div class="grupos"><div class="prioridades"><h4>Mis 3 prioridades</h4>${prioridades.length ? lista(prioridades)
    : `<p class="vacio${nada ? " entero" : ""}">Toca ☆ en una tarea para que sea una de tus 3 prioridades de hoy.</p>`}</div>${deHoy.length ? `<h4>También hoy</h4>${lista(deHoy)}` : ""}${atrasadas.length ? `<h4 class="alerta">Atrasadas</h4>${lista(atrasadas, { atrasada: true })}` : ""}<p class="pista">Arrastra una tarea a «Tu día» para reservarle una hora.</p></div>`, CSS);
}
async function pintar() {
  todas = (await centro.leer("nodos:tarea")).filter((n) => n.mia !== false); // lo compartido que le toca a otra persona no es de tu día
  dibujar();
}
// Un repintado a la vez; lo que cambie mientras tanto se pinta después. Si algo no se pudo leer, se reintenta.
let pintando = false, falta = false;
async function repintar() {
  falta = true;
  if (pintando) return;
  pintando = true;
  while (falta) {
    falta = false;
    try { await pintar(); } catch {
      centro.dibujar(`<p class="vacio">Cargando…</p>`, CSS);
      await new Promise((ok) => setTimeout(ok, 8000));
      falta = true;
    }
  }
  pintando = false;
}
centro.alCambiar(repintar);
await repintar();
