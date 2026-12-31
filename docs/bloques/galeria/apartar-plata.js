// «Apartar plata» de Finanzas, como bloque programado (antes apartar, en finanzas.js, que sigue ahí): pasa plata de una de tus
// cuentas a la de ahorro. La transferencia la anota la web, que la suma también a tu objetivo.
const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const plata = (x) => (x < 0 ? "−$" : "$") + Math.round(Math.abs(x)).toLocaleString("es-CL");
const valor = (r) => Number(r.valor) || 0;
const sumar = (lista) => lista.reduce((t, r) => t + valor(r), 0);
const esAhorro = (c) => /ahorro|inversi/i.test(c.titulo);
const hoyTexto = () => new Date().toLocaleDateString("sv-SE");
const sumarDias = (t, n) => { const d = new Date(t + "T12:00:00"); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv-SE"); };
const enPesos = (o) => /^(clp|\$|pesos?)$/i.test(String(o.props.unidad ?? "").trim());
const vaEn = (o) => Number(o.props.actual ?? o.props.inicio) || 0;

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
.montos{display:flex;flex-wrap:wrap;gap:8px}
.montos button{border-radius:var(--pildora);padding:0 16px;font-weight:600}
.montos button[aria-pressed="true"]{border-color:var(--c);color:var(--c);background:color-mix(in srgb,var(--c) 16%,transparent)}
.montos input{width:120px;padding:0 12px;min-height:var(--alto-control);border-radius:var(--pildora);border:1px solid var(--linea);background:none;color:inherit;font:inherit;font-variant-numeric:tabular-nums}
.todo{gap:0}
.principal{min-height:44px;border-radius:var(--radio-m)}
`;

let cuentas, gastos, transferencias, ingresos, objetivos, desdeCuenta = null, elegido = null, puesta = 0;
// Lo que te entra en un mes: el promedio de los últimos 3 meses enteros con ingresos; si no hay, lo de este mes.
function ingresoMensual() {
  const este = hoyTexto().slice(0, 7), delMes = (m) => sumar(ingresos.filter((r) => r.dia.startsWith(m)));
  const meses = [1, 2, 3].map((n) => { const d = new Date(este + "-01T12:00:00"); d.setMonth(d.getMonth() - n); return delMes(d.toLocaleDateString("sv-SE").slice(0, 7)); }).filter(Boolean);
  return meses.length ? meses.reduce((t, x) => t + x, 0) / meses.length : delMes(este);
}
// El 5, 10 y 20% de un mes, redondeados (1, 2 o 5 × 10ⁿ). Sin ingresos, 5.000, 10.000 y 20.000.
function montosRapidos() {
  const mensual = ingresoMensual();
  if (!mensual) return [5000, 10000, 20000];
  const redondo = (x) => { const e = 10 ** Math.floor(Math.log10(x)), m = x / e; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * e; };
  return [...new Set([0.05, 0.1, 0.2].map((f) => redondo(mensual * f)))];
}
const usoDe = (c) => gastos.filter((r) => r.ref === c.ref && r.dia >= sumarDias(hoyTexto(), -60)).length;
function dibujar() {
  const hacia = cuentas.find(esAhorro), origenes = cuentas.filter((c) => !esAhorro(c));
  const desde = origenes.find((c) => c.ref === desdeCuenta) ?? origenes.reduce((m, c) => (!m || usoDe(c) > usoDe(m) ? c : m), null);
  const falta = !hacia ? ["Para apartar necesitas una cuenta de ahorro (que su nombre diga «Ahorro»).", "ahorro", "Ahorro"]
    : !desde ? ["Para apartar necesitas, además del ahorro, una cuenta de donde sacar la plata.", "principal", "Cuenta principal"] : null;
  centro.titulo?.({ lado: falta ? [] : [{ texto: `de ${desde.titulo} a ${hacia.titulo}` }] });
  if (falta) return centro.dibujar(`<div class="todo"><p class="vacio">${falta[0]}</p><button class="principal" data-formulario="crear-cuenta:${falta[1]}">Crear la cuenta «${falta[2]}»</button></div>`, CSS);
  const o = objetivos.find((x) => enPesos(x) && x.estado !== "Hecho" && Number(x.props.meta) > 0);
  const abierto = o && vaEn(o) < Number(o.props.meta) ? o : null;
  const montos = montosRapidos(), monto = elegido ?? montos[0];
  const veces = new Map();
  for (const r of transferencias) if (r.otraRef === hacia.ref) veces.set(valor(r), (veces.get(valor(r)) ?? 0) + 1);
  const costumbre = [...veces].sort((a, b) => b[1] - a[1])[0];
  centro.dibujar(`<div class="todo">${origenes.length > 1 ? `<div class="montos" role="group" aria-label="Desde qué cuenta">${origenes.map((c) => `<button aria-pressed="${c.ref === desde.ref}" data-accion="desde" data-valor="${c.ref}">${limpio(c.titulo)}</button>`).join("")}</div>` : ""}
    <div class="montos" role="group" aria-label="Cuánto apartar">${montos.map((x) => `<button aria-pressed="${x === monto}" data-accion="monto" data-valor="${x}">${plata(x)}</button>`).join("")}<input type="number" min="1" step="1" placeholder="Otro monto" data-campo="otro" data-accion="otro" data-clave="otro-${puesta}" aria-label="Otro monto"></div>
    ${costumbre ? `<p class="vacio">Lo que más apartas: ${plata(costumbre[0])} (${costumbre[1]} ${costumbre[1] === 1 ? "vez" : "veces"}).</p>` : ""}
    <button class="principal" data-formulario="apartar:${desde.ref}:${Math.round(monto)}">Apartar ${plata(monto)}${abierto ? ` para «${limpio(abierto.titulo)}»` : ""}</button></div>`, CSS);
}
// Sin value: devolverlo mientras se escribe borraba el campo al pasar por un monto rápido (5000 camino a 50000).
centro.alTocar((accion, v) => {
  if (accion === "desde") desdeCuenta = v;
  else if (accion === "monto") { elegido = Number(v); puesta++; }
  else return;
  dibujar();
});
centro.alEscribir((campo, v) => {
  if (campo !== "otro") return;
  elegido = Math.round(Number(v)) > 0 ? Math.round(Number(v)) : null;
  dibujar();
});
async function pintar() {
  const antes = transferencias?.length;
  [gastos, ingresos, transferencias] = await Promise.all([centro.leer("registros:gasto"), centro.leer("registros:ingreso"), centro.leer("registros:transferencia")]);
  [cuentas, objetivos] = await Promise.all([centro.leer("nodos:cuenta"), centro.leer("nodos:objetivo")]);
  if (antes !== undefined && transferencias.length > antes) { elegido = null; puesta++; } // recién apartado: vuelve al primero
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
