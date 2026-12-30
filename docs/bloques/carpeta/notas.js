// Notas: el texto de la carpeta de la página.
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const CSS = `
.texto{white-space:pre-wrap;overflow-wrap:anywhere;max-height:420px;overflow:auto;line-height:1.55}
button{min-height:44px;padding:0;border:0;background:none;color:var(--acento);font:inherit;cursor:pointer}
.nada{margin:0;color:var(--suave)}`;
async function pintar() {
  const c = await centro.carpeta(), texto = c?.texto.trim() ?? "";
  centro.dibujar((texto ? `<div class="texto" tabindex="0">${limpio(texto.slice(0, 100000))}</div>` : '<p class="nada">Sin texto todavía.</p>')
    + (c?.ref ? `<button data-formulario="${c.ref}">${texto ? "Editar" : "Escribir"}</button>` : ""), CSS);
}
centro.alCambiar(() => pintar().catch(() => {}));
await pintar();
