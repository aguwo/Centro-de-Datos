// «Lo que entró y salió del ahorro» de Finanzas, como bloque programado (antes historialAhorro, en finanzas.js, que sigue ahí):
// los últimos 8 movimientos de la cuenta de ahorro y el total de cada cosa. Clic derecho en uno: editarlo o borrarlo.
const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const plata = (x) => (x < 0 ? "−$" : "$") + Math.round(Math.abs(x)).toLocaleString("es-CL");
const valor = (r) => Number(r.valor) || 0;
const sumar = (lista) => lista.reduce((t, r) => t + valor(r), 0);
const esAhorro = (c) => /ahorro|inversi/i.test(c.titulo);
const TRAZOS = {
  monedas: '<path d="M19 7c0 2.76-3.13 5-7 5S5 9.76 5 7s3.13-5 7-5 7 2.24 7 5m-.38 3.37C17.18 11.96 14.75 13 12 13s-5.18-1.04-6.62-2.63A4 4 0 0 0 5 12c0 2.76 3.13 5 7 5s7-2.24 7-5q0-.86-.38-1.63m0 5C17.18 16.96 14.75 18 12 18s-5.18-1.04-6.62-2.63A4 4 0 0 0 5 17c0 2.76 3.13 5 7 5s7-2.24 7-5q0-.86-.38-1.63"/>',
  flecha: '<path d="M13.7 4.28a1 1 0 1 0-1.4 1.43L17.67 11H4a1 1 0 1 0 0 2h13.66l-5.36 5.28a1 1 0 0 0 1.4 1.43l6.93-6.82c.5-.5.5-1.3 0-1.78z"/>',
};
const icono = (n) => `<svg class="icono" viewBox="0 0 24 24" aria-hidden="true">${TRAZOS[n]}</svg>`;
const diaCorto = (d) => new Date(d + "T12:00").toLocaleDateString("es-CL", { weekday: "short", day: "numeric" });
const mesCorto = (d) => new Date(d + "T12:00").toLocaleDateString("es-CL", { month: "short" }).replace(".", "");

const CSS = `
b{font-weight:600}
.todo{--c:light-dark(#d97706,color-mix(in oklch,#d97706 55%,#fff));--bien:var(--c);--linea-salud:color-mix(in srgb,var(--texto) 8%,transparent);display:flex;flex-direction:column;gap:12px}
button{min-height:var(--alto-control);padding:6px 12px;border-radius:var(--radio-s);font:500 var(--letra-m) var(--sans,system-ui);letter-spacing:inherit;cursor:pointer;border:1px solid var(--borde);background:transparent;color:inherit}
button:disabled{opacity:.45;pointer-events:none}
:focus-visible{outline:2px solid var(--acento);outline-offset:2px}
.principal{background:var(--c);border-color:var(--c);color:var(--sobre-acento);font-weight:600}
@supports (color:oklch(from red l c h)){.principal{color:oklch(from var(--c) clamp(0,(0.68 - l) * 1000,1) 0 0)}}
.vacio{margin:0;color:var(--suave);font-size:var(--letra-s);text-wrap:pretty}
.icono{width:18px;height:18px;fill:currentColor}
.insignia{display:inline-flex;align-items:center;justify-content:center;flex:none;width:34px;height:34px;border-radius:var(--radio-s);background:color-mix(in srgb,var(--c) 16%,transparent);color:var(--c)}
ul{list-style:none;margin:0;padding:0}
.movimiento{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:4px 12px;padding:10px 0;border-top:1px solid var(--linea)}
.movimiento>span:nth-child(2){display:grid;min-width:0}
.movimiento>span:nth-child(2) b{font-size:var(--letra-m);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.movimiento small{color:var(--suave);font-size:var(--letra-xs)}
.movimiento small::first-letter{text-transform:uppercase}
.monto{font-variant-numeric:tabular-nums}
.entra .monto{color:var(--bien)}
`;

async function pintar() {
  const [transferencias, ingresos, gastos, cuentas] = await Promise.all([centro.leer("registros:transferencia"), centro.leer("registros:ingreso"), centro.leer("registros:gasto"), centro.leer("nodos:cuenta")]);
  const a = cuentas.find(esAhorro);
  if (!a) { centro.titulo?.({ lado: [] }); return centro.dibujar(`<p class="vacio">Crea una cuenta de ahorro para ver aquí lo que apartas.</p>`, CSS); }
  const lista = [...transferencias.filter((r) => r.ref === a.ref || r.otraRef === a.ref).map((r) => ({ ...r, entra: r.otraRef === a.ref })),
    ...ingresos.filter((r) => r.ref === a.ref).map((r) => ({ ...r, entra: true })), ...gastos.filter((r) => r.ref === a.ref).map((r) => ({ ...r, entra: false }))]
    .sort((x, y) => x.fecha.localeCompare(y.fecha));
  const aparte = sumar(lista.filter((r) => r.entra)), saque = sumar(lista.filter((r) => !r.entra));
  centro.titulo?.({ lado: lista.length ? [{ texto: `apartaste ${plata(aparte)} · sacaste ${plata(saque)}` }] : [] });
  centro.dibujar(lista.length ? `<div class="todo"><ul>${lista.slice(-8).reverse().map((r) => `<li class="movimiento${r.entra ? " entra" : ""}" data-cosa="${r.registro}" data-clave="${r.registro}"><span class="insignia">${icono(r.entra ? "monedas" : "flecha")}</span><span><b>${limpio(r.titulo || (r.entra ? "Apartado" : "Sacado"))}</b><small>${diaCorto(r.dia)} ${mesCorto(r.dia)}</small></span><b class="monto">${r.entra ? "+" : "−"}${plata(valor(r))}</b></li>`).join("")}</ul></div>` : `<p class="vacio">Todavía no apartas nada.</p>`, CSS);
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
