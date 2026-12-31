// «Gasto por semana, mes o año» de Finanzas, como bloque programado (antes semanaGasto, en finanzas.js, que sigue ahí). Elige el
// período de todo Gastos y contesta: ¿cuánta plata tengo?, ¿cómo me fue? y ¿voy bien con el presupuesto?
const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const plata = (x) => (x < 0 ? "−$" : "$") + Math.round(Math.abs(x)).toLocaleString("es-CL");
const valor = (r) => Number(r.valor) || 0;
const sumar = (lista) => lista.reduce((t, r) => t + valor(r), 0);
const hoyTexto = () => new Date().toLocaleDateString("sv-SE");
const sumarDias = (t, n) => { const d = new Date(t + "T12:00:00"); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv-SE"); };
const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);

// El período: una semana (lunes a domingo), un mes o un año.
const inicioDe = (tipo, d) => (tipo === "ano" ? d.slice(0, 4) + "-01-01" : tipo === "mes" ? d.slice(0, 8) + "01" : sumarDias(d, -((new Date(d + "T12:00").getDay() + 6) % 7)));
const finDe = (tipo, desde) => (tipo === "ano" ? desde.slice(0, 4) + "-12-31" : tipo === "mes" ? sumarDias(sumarDias(desde, 32).slice(0, 8) + "01", -1) : sumarDias(desde, 6));
const moverPeriodo = (tipo, desde, n) => {
  if (tipo === "semana") return sumarDias(desde, 7 * n);
  const d = new Date(desde + "T12:00:00");
  if (tipo === "ano") d.setFullYear(d.getFullYear() + n); else d.setMonth(d.getMonth() + n);
  return d.toLocaleDateString("sv-SE");
};
function nombrePeriodo(p) {
  const mes = (d) => new Date(d + "T12:00").toLocaleDateString("es-CL", { month: "long" }), ano = p.desde.slice(0, 4);
  if (p.tipo === "ano") return p.actual ? "Este año" : ano;
  if (p.tipo === "mes") return p.actual ? "Este mes" : mes(p.desde)[0].toUpperCase() + mes(p.desde).slice(1) + (ano !== hoyTexto().slice(0, 4) ? " " + ano : "");
  return p.actual ? "Esta semana" : `${Number(p.desde.slice(8))}${mes(p.desde) === mes(p.hasta) ? "" : " de " + mes(p.desde)} al ${Number(p.hasta.slice(8))} de ${mes(p.hasta)}`;
}
const enEl = (p) => ({ semana: (p.actual ? "esta" : "esa") + " semana", mes: (p.actual ? "este" : "ese") + " mes", ano: (p.actual ? "este" : "ese") + " año" })[p.tipo];
const delPeriodo = (p) => ({ semana: "de la semana", mes: "del mes", ano: "del año" })[p.tipo];

// El presupuesto de una categoría («Presupuesto» y su «Período»; sin período, al mes), llevado al período que se mira.
const DIAS = { semana: 7, mes: 365.25 / 12, ano: 365.25 }, PERIODOS = { Semanal: "semana", Mensual: "mes", Anual: "ano" };
const presupuestoDe = (c) => (Number(c.props.presupuesto) > 0 ? { monto: Number(c.props.presupuesto), cada: PERIODOS[c.props.periodo] ?? "mes" } : null);
function topeDe(c, p) {
  const x = presupuestoDe(c);
  if (!x) return 0;
  if (x.cada === p.tipo) return x.monto;
  if (x.cada === "mes" && p.tipo === "ano") return x.monto * 12;
  if (x.cada === "ano" && p.tipo === "mes") return x.monto / 12;
  return x.monto * (diasEntre(p.desde, p.hasta) + 1) / DIAS[x.cada];
}

const TIPOS = [["semana", "Semana"], ["mes", "Mes"], ["ano", "Año"]];
const esAhorro = (c) => /ahorro|inversi/i.test(c.titulo);
let p, cuentas, categorias, todo; // todo: { gasto, ingreso, transferencia }, cada una entera
const entre = (clase, desde, hasta) => todo[clase].filter((r) => r.dia >= desde && r.dia <= hasta);
// El saldo de una cuenta al final del día «hasta»: su saldo inicial, lo que entró y lo que salió.
function saldo(c, hasta) {
  const de = (clase, campo) => sumar(todo[clase].filter((r) => r[campo] === c.ref && r.dia <= hasta));
  return (Number(c.props.saldo_inicial) || 0) + de("ingreso", "ref") - de("gasto", "ref") - de("transferencia", "ref") + de("transferencia", "otraRef");
}
// Lo que tienes: tus cuentas que no son de ahorro. Sin ninguna, todo lo anotado.
function disponible(hasta) {
  const mias = cuentas.filter((c) => !esAhorro(c));
  if (mias.length) return mias.reduce((t, c) => t + saldo(c, hasta), 0);
  return sumar(todo.ingreso.filter((r) => r.dia <= hasta)) - sumar(todo.gasto.filter((r) => r.dia <= hasta));
}
// Por qué lo que tienes puede no cuadrar con el banco.
function avisoDeSaldo() {
  const mias = cuentas.filter((c) => !esAhorro(c)), avisos = [];
  if (!mias.length) avisos.push("Lo que tienes sale de lo que anotaste. Crea tus cuentas (en Ahorro) para que cuadre con tu banco.");
  else {
    if (!mias.some((c) => c.props.saldo_inicial != null)) avisos.push("Lo que tienes sale de lo que anotaste. Para que cuadre con tu banco, usa «Ajustar» en Cuentas (abajo, en Ahorro).");
    const hay = new Set(cuentas.map((c) => c.ref)), sin = (clase) => todo[clase].filter((r) => !hay.has(r.ref)), gastos = sin("gasto"), ingresos = sin("ingreso"), n = gastos.length + ingresos.length;
    if (n) {
      const primero = [...gastos, ...ingresos].reduce((m, r) => (r.fecha < m.fecha ? r : m)).dia;
      avisos.push(`<span>${n === 1 ? "1 movimiento no tiene" : n + " movimientos no tienen"} cuenta (${plata(sumar(gastos) - sumar(ingresos))}) y no se cuentan en lo que tienes. Ponles una con clic derecho → Editar. <button class="enlace" data-formulario="periodo:mes:${inicioDe("mes", primero)}">Ver</button></span>`);
    }
  }
  return avisos.length ? `<p class="vacio">${avisos.join("<br>")}</p>` : "";
}

const CSS = `
b{font-weight:600}
.todo{--c:light-dark(#0d9488,color-mix(in oklch,#0d9488 55%,#fff));--bien:var(--c);display:flex;flex-direction:column;gap:12px}
button{min-height:var(--alto-control);padding:6px 12px;border-radius:var(--radio-s);font:500 var(--letra-m) var(--sans,system-ui);letter-spacing:inherit;cursor:pointer;border:1px solid var(--borde);background:transparent;color:inherit}
button:disabled{opacity:.45;pointer-events:none}
:focus-visible{outline:2px solid var(--acento);outline-offset:2px}
.principal{background:var(--c);border-color:var(--c);color:var(--sobre-acento);font-weight:600}
@supports (color:oklch(from red l c h)){.principal{color:oklch(from var(--c) clamp(0,(0.68 - l) * 1000,1) 0 0)}}
.enlace{min-height:0;border:0;padding:0;color:var(--acento);font-size:var(--letra-s);text-decoration:underline}
.segmento{position:relative;isolation:isolate;display:flex;align-self:center;width:fit-content;margin:0 auto;padding:2px;border-radius:var(--radio-s);background:var(--linea)}
.segmento button{position:relative;z-index:1;min-height:var(--alto-chico);border:0;padding:4px 12px;border-radius:var(--radio-s)}
.segmento button[aria-pressed="true"]{background:var(--vidrio-fuerte);box-shadow:var(--sombra-s);font-weight:600}
.pildora{display:none}
/* El fondo del elegido se desliza al nuevo, donde el navegador sabe anclarlo. */
@supports (anchor-name:--x){
.segmento button[aria-pressed="true"]{anchor-name:--elegido;background:transparent;box-shadow:none}
.pildora{display:block;position:absolute;z-index:0;position-anchor:--elegido;top:anchor(top);bottom:anchor(bottom);left:anchor(left);right:anchor(right);border-radius:var(--radio-s);background:var(--vidrio-fuerte);box-shadow:var(--sombra-s);transition:left .38s cubic-bezier(.3,1.3,.5,1),right .38s cubic-bezier(.3,1.3,.5,1)}
}
.cambiar-dia{display:flex;align-items:center;gap:10px}
.cambiar-dia b{flex:1;font-size:var(--letra-l);text-align:center;letter-spacing:var(--interletra-titulo)}
.cambiar-dia b::first-letter{text-transform:uppercase}
.mover-dia{width:34px;height:34px;min-height:0;padding:0;font-size:var(--letra-xl);display:grid;place-items:center;line-height:1;letter-spacing:var(--interletra-titulo)}
.kcal-grande{display:flex;align-items:baseline;justify-content:center;gap:8px}
.kcal-grande b{font-size:var(--letra-5xl);line-height:1.1;letter-spacing:var(--interletra-grande);font-variant-numeric:tabular-nums;color:var(--bien)}
.kcal-grande b.pasada{color:var(--alerta)}
.kcal-grande span{color:var(--suave);font-size:var(--letra-l);letter-spacing:var(--interletra-titulo)}
.pie-kcal{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:4px;font-size:var(--letra-s);color:var(--suave)}
.pie-kcal b{color:var(--texto);font-variant-numeric:tabular-nums}
.pie-kcal span:last-child b{color:var(--bien)}
.presupuesto-periodo{display:grid;gap:6px}
.barra-dieta{display:block;height:14px;border-radius:var(--radio-xs);overflow:visible;background:color-mix(in srgb,var(--c) 16%,transparent)}
.barra-dieta i{display:block;height:100%;border-radius:var(--radio-xs);background:var(--c)}
.barra-dieta.pasada i{background:var(--alerta)}
.barra-dieta{position:relative}
.marca-hoy{position:absolute;top:-5px;bottom:-5px;left:min(var(--hoy),100% - 2px);width:2px;border-radius:var(--radio-2xs);background:var(--texto)}
.frase-finanzas{margin:0;padding:9px 12px;border-radius:var(--radio-s);font-size:var(--letra-s);text-wrap:pretty;background:color-mix(in srgb,var(--bien) 16%,transparent)}
.frase-finanzas.mal{background:var(--alerta-suave)}
.vacio{margin:0;color:var(--suave);font-size:var(--letra-s);text-wrap:pretty}
@media (max-width:370px){.kcal-grande b{font-size:var(--letra-4xl)}}`;

function dibujar() {
  const hoy = hoyTexto(), esta = p.actual, largo = diasEntre(p.desde, p.hasta) + 1, gastado = sumar(entre("gasto", p.desde, p.hasta)), entro = sumar(entre("ingreso", p.desde, p.hasta));
  const dias = hoy > p.hasta ? 0 : hoy < p.desde ? largo : diasEntre(hoy, p.hasta) + 1, pasado = hoy < p.desde ? 0 : Math.min(largo, diasEntre(p.desde, hoy) + 1) / largo;
  const tope = categorias.reduce((t, c) => t + topeDe(c, p), 0), quedan = tope - gastado, frac = tope ? gastado / tope : 0;
  const tienes = disponible(esta || p.hasta >= hoy ? hoy : p.hasta), resultado = entro - gastado, alDia = Math.min(quedan, tienes);
  const nombre = TIPOS.find(([k]) => k === p.tipo)[1];
  const mover = (n) => `<button class="mover-dia" aria-label="${nombre}${n < 0 ? " anterior" : " siguiente"}"${n > 0 && esta ? " disabled" : ""} data-formulario="periodo:${p.tipo}:${moverPeriodo(p.tipo, p.desde, n)}">${n < 0 ? "‹" : "›"}</button>`;
  const presupuesto = !tope ? "" : `<div class="presupuesto-periodo"><div class="pie-kcal"><span>Presupuesto: <b>${plata(gastado)}</b> de ${plata(tope)}</span>${
    esta && alDia > 0 && dias ? `<span>${dias === 1 ? "para hoy " : `${dias} días: `}<b>${plata(alDia / dias)}${dias === 1 ? "" : " al día"}</b></span>` : ""}</div>
    <span class="barra-dieta${quedan < 0 ? " pasada" : ""}" style="--hoy:${pasado * 100}%"><i style="width:${Math.min(100, frac * 100)}%"></i>${esta ? `<b class="marca-hoy" title="hoy"></b>` : ""}</span></div>`;
  // Una semana sin ingresos de alguien a quien le pagan por mes: es normal, lo que tiene es lo que le queda.
  const mes = inicioDe("mes", p.desde), entraPorMes = p.tipo === "semana" && !entro && entre("ingreso", mes, finDe("mes", mes)).length > 0;
  const En = enEl(p)[0].toUpperCase() + enEl(p).slice(1);
  const frase = tope ? (quedan < 0 ? `Te pasaste del presupuesto por ${plata(-quedan)}.`
      : !esta ? `Sobraron ${plata(quedan)} del presupuesto.`
      : frac <= pasado ? `Vas bien: llevas el ${Math.round(frac * 100)}% del presupuesto y ya pasó el ${Math.round(pasado * 100)}% ${delPeriodo(p)}.`
      : `Vas rápido: llevas el ${Math.round(frac * 100)}% del presupuesto y solo ha pasado el ${Math.round(pasado * 100)}% ${delPeriodo(p)}.`)
    : !entro && !gastado ? `Nada anotado ${enEl(p)}.`
    : entraPorMes ? `${En} no te entró plata (te entra por mes): lo que tienes es lo que te queda.`
    : resultado >= 0 ? `${En} te sobraron ${plata(resultado)}. Ponle «Presupuesto» a tus categorías para saber si vas bien.`
    : `${En} gastaste ${plata(-resultado)} más de lo que entró.`;
  const malo = tope ? quedan < 0 || (esta && frac > pasado) : resultado < 0 && !entraPorMes;
  centro.dibujar(`<div class="todo"><div class="segmento periodo-finanzas" role="group" aria-label="Ver por"><i class="pildora"></i>${
    TIPOS.map(([k, x]) => `<button aria-pressed="${p.tipo === k}" data-formulario="periodo:${k}">${x}</button>`).join("")}</div>
    <div class="cambiar-dia">${mover(-1)}<b>${nombrePeriodo(p)}</b>${mover(1)}</div>
    <div class="kcal-grande"><b class="${tienes < 0 ? "pasada" : ""}">${plata(tienes)}</b><span>${esta ? "tienes disponible" : `tenías al terminar ${enEl(p)}`}</span></div>
    <div class="pie-kcal flujo-periodo"><span>Entró <b>${plata(entro)}</b></span><span>Salió <b>${plata(gastado)}</b></span><span>${resultado >= 0 ? "Sobró" : "Faltó"} <b>${plata(Math.abs(resultado))}</b></span></div>
    ${presupuesto}<p class="frase-finanzas${malo ? " mal" : ""}">${frase}</p>${avisoDeSaldo()}
    ${esta ? `<button class="principal" aria-haspopup="dialog" data-formulario="anotar:gasto">Anotar gasto</button>` : ""}</div>`, CSS);
}
async function pintar() {
  p = await centro.periodo();
  const [gasto, ingreso, transferencia] = await Promise.all([centro.leer("registros:gasto"), centro.leer("registros:ingreso"), centro.leer("registros:transferencia")]);
  [cuentas, categorias] = await Promise.all([centro.leer("nodos:cuenta"), centro.leer("nodos:categoria")]);
  todo = { gasto, ingreso, transferencia };
  dibujar();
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
