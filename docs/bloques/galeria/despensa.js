// «despensa», como bloque programado. Los alimentos que se acabaron o quedan pocos: tocar sube su nivel. Antes despensa, en salud.js.
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const CSS_BASE = `
b{font-weight:600}
h3,h4{margin:0}
.todo{--c:var(--bloque,var(--acento));--entreno:var(--c);--habitos:var(--c);--linea-salud:color-mix(in srgb,var(--texto) 8%,transparent);display:flex;flex-direction:column}
button{min-height:var(--alto-control);padding:6px 12px;border-radius:var(--radio-s);font:500 var(--letra-m) var(--sans,system-ui);letter-spacing:inherit;cursor:pointer;border:1px solid var(--borde);background:transparent;color:inherit}
button:disabled{opacity:.45;pointer-events:none}
input,select{font:inherit;color:inherit;letter-spacing:inherit}
input[type=checkbox]{accent-color:var(--c)}
:focus-visible{outline:2px solid var(--acento);outline-offset:2px}
.principal{background:var(--c);border-color:var(--c);color:var(--sobre-acento);font-weight:600}
@supports (color:oklch(from red l c h)){.principal{color:oklch(from var(--c) clamp(0,(0.68 - l) * 1000,1) 0 0)}}
.enlace{min-height:0;border:0;padding:0;background:none;color:var(--acento);font-size:var(--letra-s);text-decoration:underline}
.vacio{margin:0;color:var(--suave);font-size:var(--letra-s);text-wrap:pretty}
.icono{width:18px;height:18px;fill:currentColor}
.insignia{display:inline-flex;align-items:center;justify-content:center;flex:none;width:34px;height:34px;border-radius:var(--radio-s);background:color-mix(in srgb,var(--c) 16%,transparent);color:var(--c)}
.aviso-salud{display:flex;gap:10px;align-items:flex-start;margin:0;padding:10px 14px;border-radius:var(--radio-m);background:var(--alerta-suave);color:var(--alerta);font-size:var(--letra-s);line-height:1.45}
.aviso-salud .icono{width:18px;height:18px;flex:none;margin-top:1px}`;
const TRAZOS = {
  carne: '<path d="M22 8a6 6 0 0 0-11.9-1.1 15 15 0 0 1-1.36 3.3l-2.52 2.52a.75.75 0 0 0 .28 1.24L4.46 16a2.5 2.5 0 0 0-1.42 4.53q.25.18.43.43A2.5 2.5 0 0 0 8 19.53l2.04-2.04a.75.75 0 0 0 1.24.29l2.52-2.52c.48-.29 1.48-.8 3.32-1.36A6 6 0 0 0 22 8M8.58 14H10v1.41l-3.12 3.12c-.29.3-.38.67-.38.97a1 1 0 0 1-1.81.58q-.33-.45-.77-.77a1 1 0 0 1 .58-1.81c.3 0 .67-.09.96-.38z"/>',
  grano: '<path d="M12.61 2.29a.93.93 0 0 0-1.22 0A7.2 7.2 0 0 0 8.9 7.57q.01.3.28.45a9 9 0 0 1 2.4 1.83c.23.24.62.24.84 0q.3-.36.7-.69a9 9 0 0 1 1.7-1.14.5.5 0 0 0 .28-.45 7.2 7.2 0 0 0-2.49-5.28m-.6 15.75a8.2 8.2 0 0 1 8.16-4.06c.49.07.85.5.81 1A7.6 7.6 0 0 1 13.41 22H10.6a7.6 7.6 0 0 1-7.57-7.01.94.94 0 0 1 .81-1A8.2 8.2 0 0 1 12 18.03m7.64-5.11a10 10 0 0 0-5.13 1.16 9 9 0 0 0-2.32 1.78c-.1.11-.3.11-.4 0a9 9 0 0 0-2.32-1.78 10 10 0 0 0-5.11-1.16 9 9 0 0 1-1.35-3.8.96.96 0 0 1 .87-1.04c2.46-.2 4.5.28 6.35 1.84.82.7 1.38 1.54 1.76 2.26.38-.72.94-1.56 1.77-2.26 1.84-1.56 3.9-2.04 6.35-1.84.53.04.93.5.88 1.04a9 9 0 0 1-1.35 3.8"/>',
  gota: '<path d="M11.47 2.22c.3-.3.77-.3 1.06 0 .4.4 2 2.13 3.5 4.36C17.5 8.78 19 11.63 19 14.25c0 2.52-.75 4.48-2.04 5.8A6.8 6.8 0 0 1 12 22a6.8 6.8 0 0 1-4.96-1.94C5.74 18.73 5 16.77 5 14.25c0-2.62 1.5-5.46 2.97-7.67 1.5-2.23 3.1-3.96 3.5-4.36"/>',
  plato: '<path d="M12 2a5.5 5.5 0 0 0-5.14 3.53A13 13 0 0 0 3.56 5h-.84a.75.75 0 0 0-.71.7v.86c.02.51.08 1.23.22 2.03.14.74.35 1.57.7 2.4h-.18a.75.75 0 0 0-.75.75V12a10 10 0 0 0 .46 3h19.08a10 10 0 0 0 .46-3v-.25a.75.75 0 0 0-.75-.75H21v-.12a4.9 4.9 0 0 0-3.67-4.73A5.5 5.5 0 0 0 12 2m0 1.5a4 4 0 0 1 3.72 2.52 4.9 4.9 0 0 0-4.03 2.82 7.6 7.6 0 0 0-3.42-2.8A4 4 0 0 1 12 3.5m7.5 7.38V11h-6.73l-.02-.05v-.07a3.37 3.37 0 1 1 6.75 0m-9.78-2.1c.64.65 1.1 1.42 1.44 2.22h-2.1L7.28 9.22a.75.75 0 1 0-1.06 1.06l.72.72H4.57c-.44-.88-.7-1.81-.86-2.67-.13-.72-.18-1.36-.2-1.82.46.02 1.1.07 1.82.2 1.46.27 3.16.85 4.39 2.07M3.07 16.5a10 10 0 0 0 17.86 0zm9.68-5.55.02.05Z"/>',
};
const icono = (n) => `<svg class="icono" viewBox="0 0 24 24" aria-hidden="true">${TRAZOS[n] ?? ""}</svg>`;
const NIVELES = ["Agotado", "Bajo", "Suficiente"];
const MACRO = { "Proteína": "carne", "Carbohidrato": "grano", "Grasa": "gota" };
const CSS = CSS_BASE + `
.despensa-salud{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 24px}
.alimento-salud{display:flex;align-items:center;gap:9px;padding:8px 0;border:0;border-top:1px solid var(--linea);border-radius:0;text-align:left;background:none;font-size:var(--letra-s);min-width:0}
.alimento-salud .insignia{width:30px;height:30px}
.alimento-salud .insignia .icono{width:16px;height:16px}
.alimento-salud>span:nth-child(2){flex:1;display:grid;gap:5px;min-width:0}
.alimento-salud small{color:var(--suave);font-size:var(--letra-2xs);white-space:nowrap}
.alimento-salud .nivel{height:5px;border-radius:var(--radio-2xs);background:var(--linea-salud)}
.alimento-salud .nivel i{display:block;height:100%;border-radius:var(--radio-2xs);width:6%;background:var(--alerta)}
.alimento-salud.bajo .nivel i{width:30%;background:var(--aviso)}
@media (max-width:700px){.despensa-salud{grid-template-columns:1fr}}`;
function dibujar(alimentos) {
  const faltan = alimentos.filter((n) => ["Agotado", "Bajo"].includes(n.props?.despensa))
    .sort((a, b) => NIVELES.indexOf(a.props.despensa) - NIVELES.indexOf(b.props.despensa) || a.titulo.localeCompare(b.titulo, "es"));
  const agotados = faltan.filter((n) => n.props.despensa === "Agotado").length;
  centro.titulo?.({ lado: faltan.length ? [{ texto: `${agotados} agotados · ${faltan.length - agotados} bajos` }] : [] });
  if (!faltan.length) return centro.dibujar(`<div class="todo"><p class="vacio">Tienes de todo. Bien ahí.</p></div>`, CSS);
  centro.dibujar(`<div class="todo"><div class="despensa-salud">${faltan.map((a) => {
    const nivel = a.props.despensa, compra = a.props.cantidad_compra;
    return `<button class="alimento-salud ${nivel.toLowerCase()}" title="${limpio(nivel + (compra ? " · comprar " + compra : "") + ". Toca cuando compres.")}" data-clave="${a.ref}" data-cosa="${a.ref}" data-formulario="comprar:${a.ref}"><span class="insignia">${icono(MACRO[a.props.macro] ?? "plato")}</span><span><span>${limpio(a.titulo)}</span><span class="nivel"><i></i></span></span>${compra ? `<small>${limpio(compra)}</small>` : ""}</button>`;
  }).join("")}</div></div>`, CSS);
}
async function pintar() { dibujar(await centro.leer("nodos:alimento")); }
// Un repintado a la vez; lo que cambie mientras tanto se pinta después. Si algo no se pudo leer, se reintenta.
let pintando = false, falta = false;
async function repintar() {
  falta = true;
  if (pintando) return;
  pintando = true;
  while (falta) {
    falta = false;
    try { await pintar(); } catch {
      centro.dibujar(`<p class="vacio">Cargando…</p>`, CSS_BASE);
      await new Promise((ok) => setTimeout(ok, 8000));
      falta = true;
    }
  }
  pintando = false;
}
centro.alCambiar(repintar);
await repintar();
