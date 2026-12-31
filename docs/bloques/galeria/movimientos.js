// «Movimientos» de Finanzas, como bloque programado (antes movimientos, en finanzas.js, que sigue ahí). Lo que gastaste y te entró en
// el período elegido, del más nuevo al más viejo. Clic derecho en uno: editarlo o borrarlo. A un gasto sin categoría se la eliges ahí.
const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const plata = (x) => (x < 0 ? "−$" : "$") + Math.round(Math.abs(x)).toLocaleString("es-CL");
const valor = (r) => Number(r.valor) || 0;
const diaCorto = (d) => new Date(d + "T12:00").toLocaleDateString("es-CL", { weekday: "short", day: "numeric" });
const mesCorto = (d) => new Date(d + "T12:00").toLocaleDateString("es-CL", { month: "short" }).replace(".", "");
const enEl = (p) => ({ semana: (p.actual ? "esta" : "esa") + " semana", mes: (p.actual ? "este" : "ese") + " mes", ano: (p.actual ? "este" : "ese") + " año" })[p.tipo];

// Las de más presupuesto primero, igual que en el resto de Finanzas.
const VECES = { Semanal: 365.25 / 7, Mensual: 12, Anual: 1 };
const alAno = (c) => (Number(c.props.presupuesto) > 0 ? Number(c.props.presupuesto) * (VECES[c.props.periodo] ?? 12) : 0);
const enOrden = (lista) => lista.sort((a, b) => alAno(b) - alAno(a));
// Un ícono por categoría, adivinado por su nombre.
const ICONOS = [[/comida|almuerzo|super|mercado|aliment/i, "plato"], [/transporte|micro|bus|uber|bencina|auto/i, "bus"], [/entreten|juego|cine|salida|ocio/i, "control"],
  [/suscrip/i, "repetir"], [/vicio|caf[eé]|copete/i, "taza"], [/salud|farmacia|m[eé]dico/i, "corazon"], [/ropa/i, "estrella"], [/u\b|universidad|estudio|educa/i, "libro"]];
const iconoDe = (c) => (c ? ICONOS.find(([palabras]) => palabras.test(c.titulo))?.[1] ?? "caja" : "puntos");
const TRAZOS = {
  flecha: '<path d="M13.7 4.28a1 1 0 1 0-1.4 1.43L17.67 11H4a1 1 0 1 0 0 2h13.66l-5.36 5.28a1 1 0 0 0 1.4 1.43l6.93-6.82c.5-.5.5-1.3 0-1.78z"/>',
  alerta: '<path d="M9.14 3.7a3.25 3.25 0 0 1 5.72 0l6.74 12.5a3.25 3.25 0 0 1-2.86 4.8H5.25a3.25 3.25 0 0 1-2.86-4.8zM12 15a1 1 0 1 0 0 2 1 1 0 0 0 0-2m0-7.5a.75.75 0 0 0-.75.75v4.5a.75.75 0 0 0 1.5 0v-4.5A.75.75 0 0 0 12 7.5"/>',
  plato: '<path d="M12 2a5.5 5.5 0 0 0-5.14 3.53A13 13 0 0 0 3.56 5h-.84a.75.75 0 0 0-.71.7v.86c.02.51.08 1.23.22 2.03.14.74.35 1.57.7 2.4h-.18a.75.75 0 0 0-.75.75V12a10 10 0 0 0 .46 3h19.08a10 10 0 0 0 .46-3v-.25a.75.75 0 0 0-.75-.75H21v-.12a4.9 4.9 0 0 0-3.67-4.73A5.5 5.5 0 0 0 12 2m0 1.5a4 4 0 0 1 3.72 2.52 4.9 4.9 0 0 0-4.03 2.82 7.6 7.6 0 0 0-3.42-2.8A4 4 0 0 1 12 3.5m7.5 7.38V11h-6.73l-.02-.05v-.07a3.37 3.37 0 1 1 6.75 0m-9.78-2.1c.64.65 1.1 1.42 1.44 2.22h-2.1L7.28 9.22a.75.75 0 1 0-1.06 1.06l.72.72H4.57c-.44-.88-.7-1.81-.86-2.67-.13-.72-.18-1.36-.2-1.82.46.02 1.1.07 1.82.2 1.46.27 3.16.85 4.39 2.07M3.07 16.5a10 10 0 0 0 17.86 0zm9.68-5.55.02.05Z"/>',
  bus: '<path d="M10.75 5a.75.75 0 0 0 0 1.5h2.5a.75.75 0 0 0 0-1.5zM4 5.75A3.75 3.75 0 0 1 7.75 2h8.5A3.75 3.75 0 0 1 20 5.75V9.5h1.23a.75.75 0 0 1 0 1.5H20v8.75c0 .97-.78 1.75-1.75 1.75h-1.5c-.97 0-1.75-.78-1.75-1.75V18.5H9v1.25c0 .97-.78 1.75-1.75 1.75h-1.5c-.97 0-1.75-.78-1.75-1.75V11H2.75a.75.75 0 0 1 0-1.5H4zM16.5 18.5v1.25q.02.23.25.25h1.5q.23-.02.25-.25V18.5zm-11 0v1.25c0 .14.11.25.25.25h1.5c.14 0 .25-.11.25-.25V18.5zm2.25-15c-1.24 0-2.25 1-2.25 2.25V12h13V5.75c0-1.24-1-2.25-2.25-2.25zM9 15a1 1 0 1 0-2 0 1 1 0 0 0 2 0m7 1a1 1 0 1 0 0-2 1 1 0 0 0 0 2"/>',
  control: '<path d="M15 5a7 7 0 0 1 .24 14H9a7 7 0 0 1-.24-14H15m-.25 7.5a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5M8 9c-.38 0-.7.28-.74.65l-.01.1v1.5h-1.5a.75.75 0 0 0-.1 1.5h1.6v1.5a.75.75 0 0 0 1.5.1v-1.6h1.5a.75.75 0 0 0 .1-1.5h-1.6v-1.5A.75.75 0 0 0 8 9m8.75 0a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5"/>',
  repetir: '<path d="m14.71 2.29-.08-.08a1 1 0 0 0-1.33.08l-.08.09a1 1 0 0 0 .08 1.32L14.6 5H8.76a7 7 0 0 0-5.57 10.9 1 1 0 0 0 1.63-1.17l-.14-.22A5 5 0 0 1 9 7h5.6l-1.3 1.3-.08.08a1 1 0 0 0 1.5 1.33l3-3 .08-.1a1 1 0 0 0-.08-1.32zm6.08 5.77a1 1 0 0 0-1.62 1.18A5 5 0 0 1 15 16.99H9.41l1.3-1.3.08-.09a1 1 0 0 0 0-1.23l-.08-.09-.1-.08a1 1 0 0 0-1.23 0l-.09.08-3 3-.08.1a1 1 0 0 0 0 1.23l.08.09 3 3 .1.09a1 1 0 0 0 1.4-1.41l-.08-.09-1.3-1.3h5.83A7 7 0 0 0 20.8 8.05"/>',
  taza: '<path d="M5.5 2.75a.75.75 0 0 0-1.5 0c0 1.27.93 1.92 1.5 2.32l.07.04c.68.48.93.7.93 1.14a.75.75 0 0 0 1.5 0c0-1.27-.93-1.92-1.5-2.32l-.07-.04c-.68-.48-.93-.7-.93-1.14M4.82 8C3.82 8 3 8.82 3 9.82V14a8 8 0 0 0 15.42 3h1.33a3.25 3.25 0 0 0 0-6.5H19v-.68c0-1-.82-1.82-1.82-1.82zm14.93 7.5h-.89q.15-.73.14-1.5v-2h.75a1.75 1.75 0 1 1 0 3.5M8.75 2c.41 0 .75.34.75.75 0 .43.25.66.93 1.14l.06.04c.58.4 1.51 1.05 1.51 2.32a.75.75 0 0 1-1.5 0c0-.43-.25-.66-.93-1.14l-.06-.04C8.93 4.67 8 4.02 8 2.75c0-.41.34-.75.75-.75m4.75.75a.75.75 0 0 0-1.5 0c0 1.27.93 1.92 1.5 2.32l.07.04c.68.48.93.7.93 1.14a.75.75 0 0 0 1.5 0c0-1.27-.93-1.92-1.5-2.32l-.07-.04c-.68-.48-.93-.7-.93-1.14"/>',
  corazon: '<path d="M12.82 5.58 12 6.4l-.82-.82a5.37 5.37 0 1 0-7.6 7.6l7.89 7.9c.3.29.77.29 1.06 0l7.9-7.9a5.38 5.38 0 1 0-7.61-7.6"/>',
  estrella: '<path d="M10.79 3.1c.5-1 1.92-1 2.42 0l2.36 4.78 5.27.77c1.1.16 1.55 1.52.75 2.3l-3.82 3.72.9 5.25a1.35 1.35 0 0 1-1.96 1.42L12 18.86l-4.72 2.48a1.35 1.35 0 0 1-1.96-1.42l.9-5.25-3.81-3.72c-.8-.78-.36-2.14.75-2.3l5.27-.77z"/>',
  libro: '<path d="M4 4a2 2 0 0 0-2 2v12c0 1.1.9 2 2 2h6c.77 0 1.47-.29 2-.76.53.47 1.23.76 2 .76h6a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-6c-.77 0-1.47.29-2 .76A3 3 0 0 0 10 4zm7 3v10a1 1 0 0 1-1 1H4V6h6a1 1 0 0 1 1 1m2 10V7a1 1 0 0 1 1-1h6v12h-6a1 1 0 0 1-1-1"/>',
  caja: '<path d="M13.4 2.51a3.8 3.8 0 0 0-2.8 0l-2.2.9L18 7.12l3.37-1.3q-.21-.17-.46-.28zM22 7.2l-9.25 3.58v10.92q.33-.07.66-.2l7.5-3.04c.66-.27 1.09-.91 1.09-1.62zM11.25 21.7V10.77L2 7.19v9.64c0 .71.43 1.35 1.1 1.62l7.5 3.04q.31.13.65.2M2.63 5.83 12 9.45l3.92-1.52-9.55-3.7L3.1 5.54q-.25.1-.46.28"/>',
  puntos: '<path d="M8 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0m6 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0m4 2a2 2 0 1 0 0-4 2 2 0 0 0 0 4"/>',
};
const icono = (n, mas = "") => `<svg class="icono" viewBox="0 0 24 24" aria-hidden="true"${mas}>${TRAZOS[n]}</svg>`;
const MAXIMO = 40; // en un mes o un año la lista se corta aquí
const CABEN = 3000; // elementos: un bloque tiene un tope, y con cientos de gastos sin categoría se pasaría

const CSS = `
b{font-weight:600}
.todo{--c:light-dark(#0d9488,color-mix(in oklch,#0d9488 55%,#fff));--bien:var(--c)}
button{min-height:var(--alto-control);padding:6px 12px;border-radius:var(--radio-s);font:500 var(--letra-m) var(--sans,system-ui);letter-spacing:inherit;cursor:pointer;border:1px solid var(--borde);background:transparent;color:inherit}
button:disabled{opacity:.45;pointer-events:none}
:focus-visible{outline:2px solid var(--acento);outline-offset:2px}
.vacio{margin:0;color:var(--suave);font-size:var(--letra-s);text-wrap:pretty}
ul{list-style:none;margin:0;padding:0}
.movimiento{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:4px 12px;padding:10px 0;border-top:1px solid var(--linea)}
.movimiento>span:nth-child(2){display:grid;min-width:0}
.movimiento>span:nth-child(2) b{font-size:var(--letra-m);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.movimiento small{color:var(--suave);font-size:var(--letra-xs)}
.movimiento small::first-letter{text-transform:uppercase}
.insignia{display:inline-flex;align-items:center;justify-content:center;flex:none;width:34px;height:34px;border-radius:var(--radio-s);background:color-mix(in srgb,var(--c) 16%,transparent);color:var(--c)}
.icono{width:18px;height:18px;fill:currentColor}
.monto{font-variant-numeric:tabular-nums}
.entra .monto{color:var(--bien)}
.por-revisar .insignia{background:none;border:1.5px dashed color-mix(in srgb,var(--aviso) 55%,transparent);color:var(--aviso)}
.elegir-categoria{grid-column:2/-1;display:flex;flex-wrap:wrap;gap:6px}
.elegir-categoria button{border-radius:var(--pildora);padding:4px 11px;font-size:var(--letra-xs)}
@media (hover:hover){.elegir-categoria button:hover{border-color:var(--c);color:var(--c)}}`;

async function pintar() {
  const p = await centro.periodo(), entre = { desde: p.desde, hasta: p.hasta };
  const [gastos, ingresos, lasCuentas, categorias] = await Promise.all([centro.leer("registros:gasto", entre), centro.leer("registros:ingreso", entre), centro.leer("nodos:cuenta"), centro.leer("nodos:categoria")]);
  const cuentas = new Map(lasCuentas.map((c) => [c.ref, c])), cats = new Map(categorias.map((c) => [c.ref, c])), entra = new Set(ingresos);
  enOrden(categorias);
  const revisar = (r) => !entra.has(r) && !cats.has(r.otraRef), sinCategoria = gastos.filter(revisar).length;
  centro.titulo?.({ lado: [...(sinCategoria ? [{ texto: `${sinCategoria} por revisar · ` }] : []), { texto: "+ Anotar", formulario: "anotar:gasto" }] });
  const lista = [...gastos, ...ingresos].sort((a, b) => b.fecha.localeCompare(a.fecha));
  if (!lista.length) return centro.dibujar(`<div class="todo"><p class="vacio">Nada anotado ${enEl(p)}.</p></div>`, CSS);
  // Los por revisar van siempre (aunque la lista se corte), para poder ordenarlos.
  // Si son cientos, los botones van solo en los primeros: al ordenar uno, le salen al que sigue.
  const conBotones = new Set();
  let van = 0;
  const mostrar = lista.filter((r, i) => {
    if (i >= MAXIMO && (!revisar(r) || van > CABEN)) return false;
    van += 9;
    if (revisar(r) && categorias.length && van + categorias.length < CABEN / 2) { conBotones.add(r); van += categorias.length + 1; }
    return true;
  });
  const fila = (r) => {
    const e = entra.has(r), c = e ? null : cats.get(r.otraRef);
    const detalle = [diaCorto(r.dia) + (p.tipo === "semana" ? "" : " " + mesCorto(r.dia)), e ? "entró" : c?.titulo ?? "sin categoría", cuentas.get(r.ref)?.titulo ?? "sin cuenta"].join(" · ");
    return `<li class="movimiento${revisar(r) ? " por-revisar" : ""}${e ? " entra" : ""}" data-cosa="${r.registro}" data-clave="${r.registro}"><span class="insignia">${icono(e ? "flecha" : c ? iconoDe(c) : "alerta")}</span>
      <span><b>${limpio(r.titulo || (e ? "Ingreso" : "Gasto"))}</b><small>${limpio(detalle)}</small></span><b class="monto">${e ? "+" : "−"}${plata(valor(r))}</b>${
      conBotones.has(r) ? `<div class="elegir-categoria" role="group" aria-label="Elegir categoría">${categorias.map((x) => `<button data-formulario="categoria:${r.registro}:${x.ref}">${limpio(x.titulo)}</button>`).join("")}</div>` : ""}</li>`;
  };
  centro.dibujar(`<div class="todo"><ul>${mostrar.map(fila).join("")}</ul>${lista.length > mostrar.length ? `<p class="vacio">Y ${lista.length - mostrar.length} más, más antiguos.</p>` : ""}</div>`, CSS);
}
// Un repintado a la vez; lo que cambie mientras tanto se pinta después. Si algo no se pudo leer, se reintenta: nunca queda a
// la vista un período que ya no es el elegido.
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
