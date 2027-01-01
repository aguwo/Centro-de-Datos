// «Gastos» de Finanzas hoy, como bloque programado (antes finanzasSemana, en finanzas.js, que sigue ahí): la dona de la semana (la de
// «¿En qué gastas?»), una barra por día, lo que tienes, lo que queda del presupuesto y anotar un gasto.
const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const plata = (x) => (x < 0 ? "−$" : "$") + Math.round(Math.abs(x)).toLocaleString("es-CL");
const valor = (r) => Number(r.valor) || 0;
const hoyTexto = () => new Date().toLocaleDateString("sv-SE");
const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);
function nombrePeriodo(p) {
  const mes = (d) => new Date(d + "T12:00").toLocaleDateString("es-CL", { month: "long" }), ano = p.desde.slice(0, 4);
  if (p.tipo === "ano") return p.actual ? "Este año" : ano;
  if (p.tipo === "mes") return p.actual ? "Este mes" : mes(p.desde)[0].toUpperCase() + mes(p.desde).slice(1) + (ano !== hoyTexto().slice(0, 4) ? " " + ano : "");
  return p.actual ? "Esta semana" : `${Number(p.desde.slice(8))}${mes(p.desde) === mes(p.hasta) ? "" : " de " + mes(p.desde)} al ${Number(p.hasta.slice(8))} de ${mes(p.hasta)}`;
}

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
const sumar = (lista) => lista.reduce((t, r) => t + valor(r), 0);
const sumarDias = (t, n) => { const d = new Date(t + "T12:00:00"); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv-SE"); };
const diaCorto = (d) => new Date(d + "T12:00").toLocaleDateString("es-CL", { weekday: "short", day: "numeric" });
const esAhorro = (c) => /ahorro|inversi/i.test(c.titulo);
const alAno = (c) => { const x = presupuestoDe(c); return x ? x.monto * DIAS.ano / DIAS[x.cada] : 0; };
const enOrden = (lista) => lista.sort((a, b) => alAno(b) - alAno(a)); // las de más presupuesto primero
// Un ícono por categoría, adivinado por su nombre.
const ICONOS = [[/comida|almuerzo|super|mercado|aliment/i, "plato"], [/transporte|micro|bus|uber|bencina|auto/i, "bus"], [/entreten|juego|cine|salida|ocio/i, "control"],
  [/suscrip/i, "repetir"], [/vicio|caf[eé]|copete/i, "taza"], [/salud|farmacia|m[eé]dico/i, "corazon"], [/ropa/i, "estrella"], [/u\b|universidad|estudio|educa/i, "libro"]];
const iconoDe = (c) => (c ? ICONOS.find(([palabras]) => palabras.test(c.titulo))?.[1] ?? "caja" : "puntos");
const TRAZOS = {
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
const corto = (x) => "$" + (x < 1000 ? Math.round(x) : x < 1e6 ? (x / 1000).toLocaleString("es-CL", { maximumFractionDigits: x < 10000 ? 1 : 0 }) + "k"
  : (x / 1e6).toLocaleString("es-CL", { maximumFractionDigits: x < 1e7 ? 1 : 0 }) + "M");
// Cada categoría con su color: sale de su lugar en la lista, que no cambia de semana a semana.
const COLORES = ["#f97316", "#fbbf24", "#c084fc", "#a8a29e", "#16a34a", "#2563eb", "#ca8a04", "#f472b6"], SIN_CATEGORIA = "#78716c";
// Letra oscura sobre colores claros y blanca sobre los oscuros.
const tinta = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.55 ? "#1c1917" : "#fff"; };

// El dibujo mide 240×240: centro y radio del anillo, grosor de la parte más chica y de la más grande, lo que crece la elegida y
// el espacio entre partes.
const C = 120, R = 92, GROSOR = [26, 38], CRECE = 6, HUECO = 7, RIGIDEZ = 11, INICIO = -Math.PI / 2;
const punto = (a) => [C + R * Math.cos(a), C + R * Math.sin(a)];
function resorte(x, vel, meta, dt) {
  const x0 = x - meta, a = vel + RIGIDEZ * x0, e = Math.exp(-RIGIDEZ * dt);
  return [meta + (x0 + a * dt) * e, (vel - RIGIDEZ * a * dt) * e];
}
// Las puntas redondas y los huecos ocupan su lugar en la vuelta; lo que sobra se reparte según el valor de cada parte.
function repartir(partes) {
  const total = partes.reduce((s, x) => s + x.valor, 0), mayor = Math.max(...partes.map((x) => x.valor));
  const grosor = partes.map((x) => GROSOR[0] + (GROSOR[1] - GROSOR[0]) * Math.sqrt(x.valor / mayor));
  const sobra = Math.max(0, 2 * Math.PI - grosor.reduce((s, w) => s + (w + HUECO) / R, 0));
  let ang = INICIO + HUECO / 2 / R;
  return partes.map((x, i) => {
    const w = grosor[i], forma = { desde: ang + w / 2 / R, arco: (sobra * x.valor) / total, w };
    ang += forma.arco + (w + HUECO) / R;
    return forma;
  });
}

const CSS = `
html,body,#bloque{height:100%}
b{font-weight:600}
.todo{--bloque:light-dark(#0d9488,color-mix(in oklch,#0d9488 55%,#fff));--bien:var(--bloque);height:100%;display:flex;flex-direction:column;justify-content:space-between;gap:14px}
.tope{margin-top:-14px}
.barras-semana{display:flex;align-items:stretch;gap:8px;height:84px;flex:none}
.dia-barra{flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:3px;min-width:0}
.dia-barra i{width:100%;min-height:3px;border-radius:var(--radio-xs);background:color-mix(in srgb,var(--bloque) 55%,transparent)}
.dia-barra small{font-size:var(--letra-2xs);color:var(--suave);white-space:nowrap}
.dia-barra.hoy i{background:var(--bloque)}
.dia-barra.hoy small{color:var(--texto);font-weight:600}
.dia-barra.futuro i{background:none;border-top:1.5px dashed var(--linea);border-radius:0}
.pie-kcal{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:var(--letra-s);color:var(--suave);padding-top:12px;border-top:1px solid color-mix(in srgb,var(--texto) 8%,transparent)}
.pie-kcal b{color:var(--texto);font-variant-numeric:tabular-nums}
.pie-kcal span:last-child b{color:var(--bien)}
.pie-kcal b.pasada,.pie-kcal .pasada{color:var(--alerta)}
.enlace{min-height:0;border:0;background:none;padding:0;color:var(--acento);font:var(--letra-s) var(--sans,system-ui);letter-spacing:inherit;text-decoration:underline;cursor:pointer}
.vacio{margin:0;color:var(--suave);font-size:var(--letra-s);text-wrap:pretty}
.dona{position:relative;width:min(100%,264px);aspect-ratio:1;margin:0 auto;container-type:inline-size}
.dona>svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.pista{fill:none;stroke:color-mix(in srgb,var(--texto) 8%,transparent);stroke-width:26;opacity:0;transition:opacity .4s}
.vacia .pista{opacity:1}
.parte{cursor:pointer;outline:none;transition:opacity var(--pausado,.3s) var(--curva,ease)}
.trazo{fill:none;stroke:var(--color);stroke-linecap:round}
.parte text{fill:var(--tinta);font-size:var(--letra-xs);font-weight:600;text-anchor:middle;dominant-baseline:central;font-variant-numeric:tabular-nums;pointer-events:none}
.icono{color:var(--tinta);fill:currentColor;pointer-events:none}
@media (hover:hover){.parte:hover .trazo{stroke:color-mix(in srgb,var(--color),#fff 8%)}}
.parte:focus-visible .trazo{stroke:color-mix(in srgb,var(--color) 80%,var(--texto))}
.con-elegida .parte:not(.elegida){opacity:.35}
.parte.sale{opacity:0;pointer-events:none}
.dona-centro{position:absolute;inset:22%;border-radius:50%;display:grid;place-content:center;padding:0;text-align:center;background:none;border:0;color:inherit;font:inherit;letter-spacing:inherit;cursor:default}
.con-elegida .dona-centro{cursor:pointer}
.dona-centro:focus-visible{outline:2px solid var(--acento);outline-offset:2px}
.textos{display:grid;gap:1px;transition:opacity .28s cubic-bezier(.22,.8,.24,1),transform .28s cubic-bezier(.22,.8,.24,1)}
@starting-style{.textos{opacity:.2;transform:translateY(3px)}}
.dona-centro b{font-size:clamp(var(--letra-l),12.5cqw,var(--letra-4xl));line-height:1.05;font-variant-numeric:tabular-nums;letter-spacing:var(--interletra-grande)}
.dona-centro small{color:var(--suave);font-size:clamp(var(--letra-3xs),4.8cqw,var(--letra-s))}`;

const partesVivas = new Map(); // clave -> { x: la parte, ahora, vel, meta, sale }
const cifra = { ahora: { n: 0 }, vel: { n: 0 }, meta: { n: 0 } }; // la cifra del centro también va con resorte
let semana = { porDia: [], pie: "" }, p, gastado = 0, tope = 0, partes = [], elegida = null, cuadro = 0, ultimo = 0, textos = ["", ""], cambios = 0;

function dibujar() {
  const parte = (v) => {
    const { desde, arco, w } = v.ahora, [x1, y1] = punto(desde), [x2, y2] = punto(desde + arco), { x } = v;
    const ancho = x.corto.length * 7, cabe = arco * R + w >= ancho + 26, [tx, ty] = punto(desde + Math.max(0, ancho / 2 - w / 2 + 7) / R), lado = Math.max(0, Math.min(17, w * 0.58));
    const si = x.clave === elegida;
    return `<g class="parte${si ? " elegida" : ""}${v.sale ? " sale" : ""}" tabindex="0" role="button" data-clave="${x.clave}" data-accion="parte" data-valor="${x.clave}"${x.c ? ` data-cosa="${x.c.ref}"` : ""} aria-pressed="${si}" aria-label="${limpio(x.nombre)}: ${plata(x.valor)}" style="--color:${x.color};--tinta:${tinta(x.color)}">
      <path class="trazo" d="${arco < 1e-3 ? `M${x1} ${y1}L${x1} ${y1}` : `M${x1} ${y1}A${R} ${R} 0 ${arco > Math.PI ? 1 : 0} 1 ${x2} ${y2}`}" stroke-width="${Math.max(0, w)}"></path><text x="${tx}" y="${ty}">${cabe ? x.corto : ""}</text>${icono(x.icono, ` x="${x2 - lado / 2}" y="${y2 - lado / 2}" width="${lado}" height="${lado}"`)}</g>`;
  };
  centro.dibujar(`<div class="todo"><i class="tope"></i><div class="dona${partes.some((x) => x.clave === elegida) ? " con-elegida" : ""}${partes.length ? "" : " vacia"}"><svg viewBox="0 0 240 240"><circle class="pista" cx="${C}" cy="${C}" r="${R}"></circle>${[...partesVivas.values()].map(parte).join("")}</svg>
    <button class="dona-centro" data-accion="soltar"><span class="textos" data-clave="t${cambios}"><small>${limpio(textos[0])}</small><b>${plata(cifra.ahora.n)}</b><small>${limpio(textos[1])}</small></span></button></div>${semana.porDia}${semana.pie}</div>`, CSS);
}
// Lo que debería pasar ahora: la forma de cada parte (la elegida, más gruesa) y lo que dice el centro.
function apuntar() {
  const formas = partes.length ? repartir(partes) : [], quien = partes.find((x) => x.clave === elegida);
  partes.forEach((x, i) => { partesVivas.get(x.clave).meta = { ...formas[i], w: formas[i].w + (x.clave === elegida ? CRECE : 0) }; });
  const dice = quien ? [quien.nombre, `${Math.round(quien.valor / gastado * 100)}% del total`] : [nombrePeriodo(p), tope ? "gastado de " + plata(tope) : "gastado"];
  if (dice.join("\n") !== textos.join("\n")) { textos = dice; cambios++; }
  cifra.meta.n = quien ? quien.valor : gastado;
  if (centro.menosMovimiento) llegar();
  else if (!cuadro) { ultimo = 0; cuadro = requestAnimationFrame(avanzar); }
  dibujar();
}
// Un cuadro: cada número da un paso de resorte hacia su meta.
function avanzar(t) {
  const dt = ultimo ? Math.min(0.064, Math.max(0, t - ultimo) / 1000) : 0.016;
  ultimo = t;
  let sigue = false;
  const paso = (o, k, casi) => {
    [o.ahora[k], o.vel[k]] = resorte(o.ahora[k], o.vel[k], o.meta[k], dt);
    if (Math.abs(o.ahora[k] - o.meta[k]) > casi || Math.abs(o.vel[k]) > casi * 4) sigue = true;
  };
  for (const v of partesVivas.values()) for (const k of ["desde", "arco", "w"]) paso(v, k, k === "w" ? 0.05 : 1e-3);
  paso(cifra, "n", 0.5);
  if (sigue) cuadro = requestAnimationFrame(avanzar); else llegar();
  dibujar();
}
// Deja todo justo en su meta y saca las partes que ya no están.
function llegar() {
  cuadro = 0;
  for (const [k, v] of partesVivas) if (v.sale) partesVivas.delete(k); else { v.ahora = { ...v.meta }; v.vel = { desde: 0, arco: 0, w: 0 }; }
  cifra.ahora.n = cifra.meta.n; cifra.vel.n = 0;
}
centro.alTocar((accion, clave) => { elegida = accion === "parte" && clave !== elegida ? clave : null; apuntar(); });

// La semana de hoy (lunes a domingo), siempre: aquí no se elige período.
function laSemana() {
  const hoy = hoyTexto(), desde = sumarDias(hoy, -((new Date(hoy + "T12:00").getDay() + 6) % 7));
  return { tipo: "semana", desde, hasta: sumarDias(desde, 6), actual: true };
}
// Lo que tienes: tus cuentas que no son de ahorro. Sin ninguna, todo lo anotado.
function disponible(cuentas, todo, hoy) {
  const hasta = (lista) => lista.filter((r) => r.dia <= hoy), mias = cuentas.filter((c) => !esAhorro(c));
  if (!mias.length) return sumar(hasta(todo.ingreso)) - sumar(hasta(todo.gasto));
  const de = (c, clase, campo) => sumar(hasta(todo[clase]).filter((r) => r[campo] === c.ref));
  return mias.reduce((t, c) => t + (Number(c.props.saldo_inicial) || 0) + de(c, "ingreso", "ref") - de(c, "gasto", "ref") - de(c, "transferencia", "ref") + de(c, "transferencia", "otraRef"), 0);
}
async function pintar() {
  const cual = laSemana(), hoy = hoyTexto();
  const [gasto, ingreso, transferencia] = await Promise.all([centro.leer("registros:gasto"), centro.leer("registros:ingreso"), centro.leer("registros:transferencia")]);
  const [cuentas, categorias] = await Promise.all([centro.leer("nodos:cuenta"), centro.leer("nodos:categoria")]);
  const gastos = gasto.filter((r) => r.dia >= cual.desde && r.dia <= cual.hasta);
  p = cual;
  enOrden(categorias);
  const cats = new Map(categorias.map((c) => [c.ref, c])), suma = new Map();
  for (const r of gastos) { const c = cats.get(r.otraRef) ?? null; suma.set(c, (suma.get(c) ?? 0) + valor(r)); }
  gastado = gastos.reduce((t, r) => t + valor(r), 0);
  tope = categorias.reduce((t, c) => t + topeDe(c, p), 0);
  partes = [...suma].sort((a, b) => b[1] - a[1]).filter(([, x]) => x > 0).map(([c, x]) => ({ clave: c?.ref ?? "sin", c, valor: x, icono: iconoDe(c), nombre: c?.titulo ?? "Sin categoría", corto: corto(x),
    color: c ? COLORES[categorias.indexOf(c) % COLORES.length] : SIN_CATEGORIA }));
  if (!partes.some((x) => x.clave === elegida)) elegida = null;
  // Una parte nueva nace en lo alto, sin largo ni grosor, y se abre a su lugar; la que ya no está se achica donde estaba.
  for (const x of partes) {
    const v = partesVivas.get(x.clave);
    if (v) v.x = x; else partesVivas.set(x.clave, { x, ahora: { desde: INICIO, arco: 0, w: 0 }, vel: { desde: 0, arco: 0, w: 0 } });
  }
  for (const v of partesVivas.values()) { v.sale = !partes.includes(v.x); if (v.sale) v.meta = { ...v.ahora, arco: 0, w: 0 }; }
  const porDia = Array.from({ length: 7 }, (_, i) => sumarDias(p.desde, i)).map((d) => [d, sumar(gastos.filter((r) => r.dia === d))]);
  const mayor = Math.max(1, ...porDia.map(([, x]) => x)), tienes = disponible(cuentas, { gasto, ingreso, transferencia }, hoy), quedan = tope - gastado;
  centro.titulo?.({ lado: [{ texto: `${Number(p.desde.slice(8))} al ${new Date(p.hasta + "T12:00").toLocaleDateString("es-CL", { day: "numeric", month: "short" })}` }] });
  semana = {
    porDia: `<div class="barras-semana" role="img" aria-label="Gasto por día: ${porDia.map(([d, x]) => `${diaCorto(d)} ${plata(x)}`).join(", ")}">${porDia.map(([d, x]) =>
      `<span class="dia-barra${d === hoy ? " hoy" : d > hoy ? " futuro" : ""}"><i${x ? ` style="height:${Math.max(6, x / mayor * 100)}%"` : ""}></i><small>${"LMMJVSD"[(new Date(d + "T12:00").getDay() + 6) % 7]}</small></span>`).join("")}</div>`,
    pie: `<div class="pie-kcal"><span>Tienes <b class="${tienes < 0 ? "pasada" : ""}">${plata(tienes)}</b>${
      !tope ? "" : quedan < 0 ? `<span class="pasada"> · te pasaste ${plata(-quedan)}</span>` : ` · presupuesto: quedan ${plata(quedan)}`}</span><button class="enlace" aria-haspopup="dialog" data-formulario="anotar:gasto">+ Anotar</button></div>`,
  };
  apuntar();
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
