// Cabecera: los datos de la carpeta de la página, con su color.
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const CSS = `
.cab{display:grid;grid-template-columns:8px minmax(0,1fr);gap:var(--espacio-4)}
.cab>i{border-radius:var(--pildora)}
.tipo{margin:0 0 var(--espacio-2);font-size:var(--letra-s);color:var(--suave)}
dl{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:var(--espacio-3);margin:0 0 var(--espacio-3)}
dt{font-size:var(--letra-xs);color:var(--suave)}
dd{margin:0;overflow-wrap:anywhere}
button{min-height:44px;padding:0;border:0;background:none;color:var(--acento);font:inherit;cursor:pointer}
.nada{margin:0;color:var(--suave)}`;
async function pintar() {
  const c = await centro.carpeta();
  if (!c?.ref) return centro.dibujar('<p class="nada">Sin datos todavía.</p>', CSS);
  const datos = [...c.datos, ...c.resumenes];
  centro.dibujar(`<div class="cab"><i style="background:${limpio(c.color)}"></i><div><p class="tipo">${limpio(c.tipo)}</p>${
    datos.length ? `<dl>${datos.map((d) => `<div><dt>${limpio(d.nombre)}</dt><dd>${limpio(d.valor)}</dd></div>`).join("")}</dl>` : '<p class="nada">Sin datos todavía.</p>'
  }<button data-formulario="${c.ref}">${c.datos.length ? "Editar datos" : "Agregar datos"}</button></div></div>`, CSS);
}
centro.alCambiar(() => pintar().catch(() => {}));
await pintar();
