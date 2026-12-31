// «Tus cuentas» de Finanzas, como bloque programado (antes cuentas, en finanzas.js, que sigue ahí). Cada cuenta con su saldo.
// «Ajustar» deja escribir lo que dice el banco: se corrige el saldo inicial para que cuadre, sin inventar movimientos.
const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const plata = (x) => (x < 0 ? "−$" : "$") + Math.round(Math.abs(x)).toLocaleString("es-CL");
const valor = (r) => Number(r.valor) || 0;
const sumar = (lista) => lista.reduce((t, r) => t + valor(r), 0);
const esAhorro = (c) => /ahorro|inversi/i.test(c.titulo);
const TRAZOS = {
  billetera: '<path d="M3 5v12.75C3 19.55 4.46 21 6.25 21h12c1.8 0 3.25-1.46 3.25-3.25v-8.5A3.25 3.25 0 0 0 19 6.09v-.84C19 4.01 18 3 16.75 3H5.25c-1.16 0-2.11.88-2.24 2zm2.25 1a.75.75 0 0 1 0-1.5h11.5c.41 0 .75.34.75.75V6zm11 7h2a.75.75 0 0 1 0 1.5h-2a.75.75 0 0 1 0-1.5"/>',
  plato: '<path d="M12 2a5.5 5.5 0 0 0-5.14 3.53A13 13 0 0 0 3.56 5h-.84a.75.75 0 0 0-.71.7v.86c.02.51.08 1.23.22 2.03.14.74.35 1.57.7 2.4h-.18a.75.75 0 0 0-.75.75V12a10 10 0 0 0 .46 3h19.08a10 10 0 0 0 .46-3v-.25a.75.75 0 0 0-.75-.75H21v-.12a4.9 4.9 0 0 0-3.67-4.73A5.5 5.5 0 0 0 12 2m0 1.5a4 4 0 0 1 3.72 2.52 4.9 4.9 0 0 0-4.03 2.82 7.6 7.6 0 0 0-3.42-2.8A4 4 0 0 1 12 3.5m7.5 7.38V11h-6.73l-.02-.05v-.07a3.37 3.37 0 1 1 6.75 0m-9.78-2.1c.64.65 1.1 1.42 1.44 2.22h-2.1L7.28 9.22a.75.75 0 1 0-1.06 1.06l.72.72H4.57c-.44-.88-.7-1.81-.86-2.67-.13-.72-.18-1.36-.2-1.82.46.02 1.1.07 1.82.2 1.46.27 3.16.85 4.39 2.07M3.07 16.5a10 10 0 0 0 17.86 0zm9.68-5.55.02.05Z"/>',
  monedas: '<path d="M19 7c0 2.76-3.13 5-7 5S5 9.76 5 7s3.13-5 7-5 7 2.24 7 5m-.38 3.37C17.18 11.96 14.75 13 12 13s-5.18-1.04-6.62-2.63A4 4 0 0 0 5 12c0 2.76 3.13 5 7 5s7-2.24 7-5q0-.86-.38-1.63m0 5C17.18 16.96 14.75 18 12 18s-5.18-1.04-6.62-2.63A4 4 0 0 0 5 17c0 2.76 3.13 5 7 5s7-2.24 7-5q0-.86-.38-1.63"/>',
};
const icono = (n) => `<svg class="icono" viewBox="0 0 24 24" aria-hidden="true">${TRAZOS[n]}</svg>`;
const ICONOS_CUENTA = [[/ahorro|inversi/i, "monedas"], [/junaeb|beca|alimenta/i, "plato"]];
const iconoDe = (c) => ICONOS_CUENTA.find(([palabras]) => palabras.test(c.titulo))?.[1] ?? "billetera";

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
.enlace{min-height:0;border:0;padding:0;color:var(--acento);font-size:var(--letra-s);text-decoration:underline}
.insignia{display:inline-flex;align-items:center;justify-content:center;flex:none;width:34px;height:34px;border-radius:var(--radio-s);background:color-mix(in srgb,var(--c) 16%,transparent);color:var(--c)}
.cuentas{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.cuenta{display:grid;gap:8px;padding:14px;border-radius:var(--radio-m);background:var(--linea-salud)}
.cuenta .monto{font-size:var(--letra-2xl);font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:var(--interletra-grande)}
.cuenta .monto.pasada{color:var(--alerta)}
.cuenta .enlace{justify-self:start}
.ajustar-saldo{display:flex;gap:6px}
.ajustar-saldo input{flex:1;min-width:0;width:100%;padding:6px 8px;border-radius:var(--radio-s);border:1px solid var(--linea);background:var(--vidrio-fuerte);color:inherit;font:inherit;font-variant-numeric:tabular-nums}
.cuenta{font-size:var(--letra-xs);font-weight:600;color:var(--suave);font-variant-numeric:tabular-nums}
`;

let cuentas = [], todo, ajustando = null, partida = 0, aviso = "", puesta = 0;
function saldo(c) {
  const de = (clase, campo) => sumar(todo[clase].filter((r) => r[campo] === c.ref));
  return (Number(c.props.saldo_inicial) || 0) + de("ingreso", "ref") - de("gasto", "ref") - de("transferencia", "ref") + de("transferencia", "otraRef");
}
function dibujar() {
  centro.titulo?.({ lado: cuentas.length ? [{ texto: "en total " + plata(cuentas.reduce((t, c) => t + saldo(c), 0)) }] : [] });
  if (!cuentas.length) return centro.dibujar(`<div class="todo"><p class="vacio">Todavía no tienes cuentas. Crea la tuya (débito, efectivo, ahorro...) con «+ Nuevo» o aquí:</p><button class="principal" data-formulario="crear-cuenta:principal">Crear la cuenta «Cuenta principal»</button></div>`, CSS);
  centro.dibujar(`<div class="todo"><div class="cuentas">${cuentas.map((c) => {
    const s = saldo(c);
    return `<div class="cuenta" data-cosa="${c.ref}" data-clave="${c.ref}"><span class="insignia">${icono(iconoDe(c))}</span><b>${limpio(c.titulo)}</b>${
      ajustando === c.ref ? `<div class="ajustar-saldo"><input type="number" step="1" data-campo="saldo" data-accion="listo" data-clave="saldo-${puesta}" value="${partida}" aria-label="Saldo real de ${limpio(c.titulo)}"><button class="principal" data-accion="listo">Listo</button></div>`
        : `<span class="monto${s < 0 ? " pasada" : ""}">${plata(s)}</span><button class="enlace" data-accion="ajustar" data-valor="${c.ref}">Ajustar</button>`}</div>`;
  }).join("")}</div>${aviso ? `<p class="vacio" role="alert">${limpio(aviso)}</p>` : ""}</div>`, CSS);
}
centro.alTocar(async (accion, ref, campos) => {
  // partida: el saldo al abrir. Fijo mientras se escribe: si llegan datos, no borra lo que la persona lleva.
  if (accion === "ajustar") { ajustando = ref; partida = Math.round(saldo(cuentas.find((x) => x.ref === ref))); puesta++; aviso = ""; return dibujar(); }
  if (accion !== "listo" || !ajustando) return;
  const c = cuentas.find((x) => x.ref === ajustando), texto = String(campos.saldo ?? "").trim(), real = Number(texto);
  ajustando = null;
  if (c && texto && Number.isFinite(real)) { // vacío no es «mi saldo es cero»
    try { await centro.cambiar("cuenta", c.ref, { props: { saldo_inicial: (Number(c.props.saldo_inicial) || 0) + real - saldo(c) } }); aviso = ""; }
    catch (e) { aviso = e.message; }
  }
  dibujar();
});
async function pintar() {
  const [gasto, ingreso, transferencia] = await Promise.all([centro.leer("registros:gasto"), centro.leer("registros:ingreso"), centro.leer("registros:transferencia")]);
  cuentas = await centro.leer("nodos:cuenta");
  todo = { gasto, ingreso, transferencia };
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
