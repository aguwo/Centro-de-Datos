// «Pausadas» de Finanzas, como bloque programado (antes suscripcionesPausadas, en finanzas.js, que sigue ahí).
// Las que no cobran ahora; «Activar» la vuelve a sumar. Las de un proyecto compartido no se cambian desde un bloque.
const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const plata = (x) => (x < 0 ? "−$" : "$") + Math.round(Math.abs(x)).toLocaleString("es-CL");
const DIAS = { Semanal: 7, Mensual: 365.25 / 12, Anual: 365.25 };
const periodoDe = (s) => (s.props.periodo in DIAS ? s.props.periodo : "Mensual");
const precio = (s) => Number(s.props.precio) || 0;
const alMes = (s) => precio(s) * DIAS.Mensual / DIAS[periodoDe(s)];
const POR = { Semanal: "a la semana", Mensual: "al mes", Anual: "al año" };

const CSS = `
.todo{--c:light-dark(#7c3aed,color-mix(in oklch,#7c3aed 55%,#fff))}
.suma{margin:0 0 6px;color:var(--suave);font-size:var(--letra-s)}
ul{list-style:none;margin:0;padding:0}
li{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:4px 12px;padding:10px 0;border-top:1px solid var(--linea)}
.letra{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:var(--radio-s);background:color-mix(in srgb,var(--texto) 8%,transparent);color:var(--suave);font-weight:600;font-size:var(--letra-l);letter-spacing:var(--interletra-titulo)}
.dato{display:grid;min-width:0}
.dato b{font-size:var(--letra-m);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
small{color:var(--suave);font-size:var(--letra-xs)}
button{border:0;background:none;padding:0;min-height:32px;color:var(--acento);font-size:var(--letra-s);text-decoration:underline;cursor:pointer}
.nada,.aviso{margin:0;color:var(--suave);font-size:var(--letra-s)}
.aviso{margin-top:var(--espacio-2);color:var(--alerta)}`;

let lista = [], aviso = "";
function dibujar() {
  const mas = lista.reduce((t, s) => t + alMes(s), 0);
  centro.dibujar(`<div class="todo">${lista.length ? `<p class="suma">si las activas: +${plata(mas)} al mes</p><ul>${lista.map((s) => `<li data-cosa="${s.ref}" data-clave="${s.ref}">
    <span class="letra">${limpio(s.titulo.trim()[0]?.toUpperCase() ?? "?")}</span>
    <span class="dato"><b>${limpio(s.titulo)}</b><small>${plata(precio(s))} ${POR[periodoDe(s)]}</small></span>
    ${s.compartido ? "<small>Compartida</small>" : `<button data-accion="activar" data-valor="${s.ref}">Activar</button>`}</li>`).join("")}</ul>`
    : `<p class="nada">Ninguna pausada.</p>`}${aviso ? `<p class="aviso">${limpio(aviso)}</p>` : ""}</div>`, CSS);
}
async function leer() {
  lista = (await centro.leer("nodos:suscripcion")).filter((s) => s.props.activa === false);
  dibujar();
}
centro.alTocar(async (accion, ref) => {
  if (accion !== "activar") return;
  aviso = "";
  try { await centro.cambiar("suscripcion", ref, { props: { activa: true } }); await leer(); }
  catch (e) { aviso = e.message; dibujar(); }
});
centro.alCambiar(() => leer().catch(() => {}));
await leer();
