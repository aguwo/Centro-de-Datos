// «Tareas» de Productividad, como bloque programado (antes tareasDelFiltro, en productividad.js, que sigue ahí): las de lo
// elegido en «Áreas y proyectos», por grupo, y agregar una. Lo calcula la web (centro.productividad).
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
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
.mas-cosa:hover{background:var(--resalte);color:var(--texto)}}
.todo{padding:0;height:100%;display:flex;flex-direction:column;min-height:0}
.grupos{flex:1;height:auto;min-height:0}
.agregar{display:flex;gap:8px;margin:2px 0 4px}
.agregar input{flex:1;min-width:0;min-height:var(--alto-control);padding:8px 12px;border:1px solid var(--linea);border-radius:var(--radio-s);background:var(--vidrio);color:inherit;font:inherit}
.agregar .principal{background:var(--acento-fondo);border-color:var(--acento-fondo);color:var(--sobre-acento);font-weight:600;line-height:normal}
input::placeholder{color:var(--suave);opacity:1}
.cuando{display:block;min-height:18px;color:var(--acento);font-size:var(--letra-s)}
.ver-hechas{display:block;border:0;padding:0;min-height:0;margin:20px 0 2px;font-size:var(--letra-xs);font-weight:600;text-transform:uppercase;letter-spacing:var(--interletra-rotulo);color:var(--suave)}
.ver-hechas::before{content:"▸ "}
.ver-hechas[aria-expanded="true"]::before{content:"▾ "}
.meta{font-size:var(--letra-s);white-space:nowrap;font-variant-numeric:tabular-nums}
.vacio.entero{margin-top:10px}`;
let datos, texto = "", cuando = "", vez = 0, hechas = false, creada = null;
// Una fecha o un título no llevan tabuladores ni saltos.
const aMandar = () => texto.replace(/[\u0000-\u001f]/g, " ").trim();
function fila(n) {
  const boton = (accion, dice, titulo = "") => `<button data-formulario="${accion}:${n.ref}" title="${titulo}">${dice}</button>`;
  const punto = n.punto ? `<i class="punto" style="--c:${limpio(n.punto)}"></i>` : "";
  return `<li class="${n.hecha ? "hecha" : ""}" data-clave="${n.ref}" data-cosa="${n.ref}" data-tarea="${n.ref}"${n.hecha ? "" : ` data-arrastra="${n.ref}"`}><button class="casilla" role="checkbox" aria-checked="${n.hecha}" data-formulario="hecha:${n.ref}" title="${n.hecha ? "Desmarcar" : "Marcar como hecha"}"></button><button class="estrella${n.destacada ? " puesta" : ""}" data-formulario="prioridad:${n.ref}" title="${n.destacada ? "Quitar de mis prioridades" : "Hacer una de mis 3 prioridades de hoy"}">${n.destacada ? "★" : "☆"}</button><a class="nombre" data-formulario="panel:${n.ref}" title="${limpio(n.titulo)}">${limpio(n.titulo)}</a>${n.meta ? `<span class="meta${n.atrasada ? " atrasada" : ""}">${punto}${limpio(n.meta)}</span>` : ""}${n.atrasada ? `<span class="acciones-fila">${boton("mover-hoy", "Hoy")}${boton("mover-manana", "Mañana")}${boton("archivar", "Archivar", "Deja de aparecer, pero se puede recuperar")}</span>` : ""}<span class="mas-cosa" data-mas aria-hidden="true" title="Más opciones"></span></li>`;
}
const lista = (filas) => `<ul class="tareas">${filas.map(fila).join("")}</ul>`;
function dibujar() {
  // Lo escrito se vacía solo cuando la web dice que lo creó; si falló, ahí queda.
  if (creada !== null && datos.creada.vez !== creada && datos.creada.texto === aMandar()) { texto = cuando = ""; vez++; }
  creada = datos.creada.vez;
  centro.titulo?.({ lado: [{ texto: datos.sub }, { texto: `${datos.orden} ▾`, formulario: "prod-orden:tareas", como: "orden" }, ...(datos.abrir ? [{ texto: "Abrir ↗", formulario: "prod-abrir", como: "abrir" }] : [])] });
  const grupos = datos.grupos.filter((g) => g.filas.length).map((g) => `<h4 class="${g.clase}">${g.titulo}</h4>${lista(g.filas)}`).join("");
  const plegadas = datos.hechas.length ? `<button class="ver-hechas" data-accion="hechas" aria-expanded="${hechas}">Hechas (${datos.hechas.length})</button>${hechas ? lista(datos.hechas) : ""}` : "";
  const nada = !grupos && !plegadas ? `<p class="vacio entero">No hay tareas aquí. Agrega la primera arriba.</p>` : "";
  const manda = aMandar() ? ` data-formulario="prod-agregar:${limpio(aMandar())}"` : "";
  centro.dibujar(`<div class="todo"><div class="agregar"><input data-clave="campo${vez}" data-campo="titulo" data-enter="agregar" aria-label="Nueva tarea" placeholder="${limpio(datos.ayuda)}" maxlength="180" autocomplete="off"><button class="principal" data-clave="agregar"${manda}>Agregar</button></div><small class="cuando" aria-live="polite">${limpio(cuando)}</small><div class="grupos">${grupos}${plegadas}${nada}</div></div>`, CSS);
}
centro.alEscribir(async (campo, valor) => {
  texto = String(valor);
  dibujar();
  const entendido = await centro.fecha(texto);
  if (texto === String(valor)) { cuando = entendido; dibujar(); }
});
centro.alTocar((accion) => {
  if (accion === "hechas") hechas = !hechas;
  dibujar();
});
// Un repintado a la vez; lo que cambie mientras tanto se pinta después. Si algo no se pudo leer, se reintenta.
let pintando = false, falta = false;
async function repintar() {
  falta = true;
  if (pintando) return;
  pintando = true;
  while (falta) {
    falta = false;
    try { datos = (await centro.productividad()).tareas; dibujar(); } catch {
      centro.dibujar(`<p class="vacio">Cargando…</p>`, CSS);
      await new Promise((ok) => setTimeout(ok, 8000));
      falta = true;
    }
  }
  pintando = false;
}
centro.alCambiar(repintar);
await repintar();
