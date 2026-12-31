// Constancia de hábitos: cuántas veces marcaste cada hábito, por semana (o por mes, si son más de 26 semanas).
// El primer bloque programado (paso 305). Corre dentro de la caja: lo único que tiene de la web es `centro` (js/caja-marco.js).
/** @typedef {{ dia: string, habito: string, cual: number }} Marca */

const limpio = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const fecha = (d) => new Date(d + "T12:00:00Z");
const texto = (d) => d.toISOString().slice(0, 10);
const decir = (d, como) => fecha(d).toLocaleDateString("es-CL", { ...como, timeZone: "UTC" });
const lunes = (d) => { const x = fecha(d); x.setUTCDate(x.getUTCDate() - (x.getUTCDay() + 6) % 7); return texto(x); };
const veces = (n) => `${n.toLocaleString("es-CL")} ${n === 1 ? "vez" : "veces"}`;

const CSS = `
.arriba{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 var(--espacio-2);margin-bottom:var(--espacio-4)}
.arriba b{font-size:var(--letra-3xl);font-weight:600;line-height:1.2;letter-spacing:var(--interletra-grande)}
.arriba span,.eje{color:var(--suave)}
.barras{display:flex;align-items:flex-end;gap:2px;height:150px;border-bottom:1px solid var(--linea)}
.barra{flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;font-size:var(--letra-3xs);line-height:1.5;color:var(--suave);font-variant-numeric:tabular-nums}
.barra i{width:100%;max-width:28px;background:var(--acento);border-radius:var(--radio-2xs) var(--radio-2xs) 0 0}
.eje{display:flex;gap:2px;font-size:var(--letra-2xs);margin-bottom:var(--espacio-4)}
.eje span{flex:1;min-width:0;white-space:nowrap;overflow:visible}
.lista{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:0 var(--espacio-5)}
.fila{display:grid;grid-template-columns:1fr auto;gap:2px var(--espacio-3);align-items:center;align-content:center;min-height:44px;padding:var(--espacio-1) var(--espacio-2);border:0;border-radius:var(--radio-s);background:none;text-align:left;cursor:pointer}
.fila span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fila b{font-weight:600;font-variant-numeric:tabular-nums}
.fila em{grid-column:1/-1;height:4px;border-radius:var(--pildora);background:var(--linea)}
.fila em i{display:block;height:100%;border-radius:inherit;background:var(--acento)}
.fila[aria-pressed=true]{background:color-mix(in srgb,var(--acento) 14%,transparent)}
@media(hover:hover){.fila:hover{background:color-mix(in srgb,var(--acento) 8%,transparent)}}
.nada{margin:0;color:var(--suave)}`;

/** @type {Marca[]} */
let marcas = [];
let elegido = 0; // el hábito que se mira; 0 = todos

/** Los períodos desde la primera marca hasta hoy, también los vacíos: una semana sin nada tiene que verse. */
function periodos() {
  const hoy = new Date().toLocaleDateString("sv-SE"), dias = marcas.map((m) => m.dia).sort();
  const fin = dias.at(-1) > hoy ? dias.at(-1) : hoy, semanas = [], meses = [];
  for (const x = fecha(lunes(dias[0])); texto(x) <= fin; x.setUTCDate(x.getUTCDate() + 7)) semanas.push(texto(x));
  if (semanas.length <= 26) return { de: lunes, lista: semanas, nombre: "semana", decirlo: (p) => "semana del " + decir(p, { day: "numeric", month: "long" }) };
  for (const x = fecha(dias[0].slice(0, 7) + "-01"); texto(x) <= fin; x.setUTCMonth(x.getUTCMonth() + 1)) meses.push(texto(x));
  return { de: (d) => d.slice(0, 7) + "-01", lista: meses.slice(-24), nombre: "mes", decirlo: (p) => decir(p, { month: "long", year: "numeric" }) };
}

function dibujar() {
  if (!marcas.length) return centro.dibujar('<p class="nada">Aún no marcas ningún hábito. Cuando marques el primero, aquí verás tu constancia.</p>', CSS);
  const habitos = new Map();
  for (const m of marcas) { const h = habitos.get(m.cual) ?? { nombre: m.habito, n: 0 }; h.n++; habitos.set(m.cual, h); }
  if (!habitos.has(elegido)) elegido = 0;
  const suyas = elegido ? marcas.filter((m) => m.cual === elegido) : marcas, p = periodos(), cuenta = new Map(p.lista.map((x) => [x, 0]));
  for (const m of suyas) { const k = p.de(m.dia); if (cuenta.has(k)) cuenta.set(k, cuenta.get(k) + 1); }
  const tope = Math.max(1, ...cuenta.values()), masDe = Math.max(...[...habitos.values()].map((h) => h.n));
  const primera = suyas.map((m) => m.dia).sort()[0];
  // El nombre del mes va bajo su primera barra. Con muchos meses juntos, uno de cada tres.
  const mesDe = (x) => (p.nombre === "mes" ? x : texto(new Date(fecha(x).getTime() + 3 * 864e5))).slice(0, 7); // una semana es del mes de su jueves
  const eje = p.lista.map((x, i) => (p.nombre === "mes" ? i % 3 === 0 : (i === 0 ? mesDe(x) === mesDe(p.lista[2] ?? x) : mesDe(x) !== mesDe(p.lista[i - 1]))) ? decir(mesDe(x) + "-01", { month: "short" }) : "");
  const nombre = elegido ? habitos.get(elegido).nombre : "Todos tus hábitos";
  centro.dibujar(`
    <div class="arriba"><b>${veces(suyas.length)}</b><span>${limpio(nombre)}, desde el ${decir(primera, { day: "numeric", month: "long", year: "numeric" })}</span></div>
    <div class="barras" role="img" aria-label="${limpio(`${nombre}, por ${p.nombre}: ` + [...cuenta].map(([k, n]) => `${p.decirlo(k)}, ${n}`).join("; "))}">
      ${[...cuenta].map(([k, n]) => `<div class="barra" title="${limpio(p.decirlo(k))}: ${veces(n)}">${n || ""}${n ? `<i style="height:${(n / tope * 88).toFixed(1)}%"></i>` : ""}</div>`).join("")}
    </div>
    <div class="eje" aria-hidden="true">${eje.map((m) => `<span>${m}</span>`).join("")}</div>
    <div class="lista">${[...habitos].sort((a, b) => b[1].n - a[1].n).map(([k, h]) =>
      `<button class="fila" data-accion="elegir" data-valor="${k}" aria-pressed="${k === elegido}"><span>${limpio(h.nombre)}</span><b>${h.n}</b><em><i style="width:${(h.n / masDe * 100).toFixed(1)}%"></i></em></button>`).join("")}</div>`, CSS);
}

centro.alTocar((accion, valor) => {
  if (accion !== "elegir") return;
  elegido = elegido === Number(valor) ? 0 : Number(valor);
  dibujar();
});
centro.alCambiar(() => leer().catch(() => {})); // si justo no hay red, sigue lo que ya se ve
async function leer() {
  // Como bloque de la web cada marca llega con «habito» y «cual»; en una copia tuya, con «cosa» y «ref».
  const filas = await centro.leer("registros:habito"), numeros = new Map();
  marcas = filas.map((f) => {
    if (f.habito !== undefined) return f;
    const habito = f.cosa ?? f.titulo ?? "Sin nombre", k = f.ref ?? habito;
    if (!numeros.has(k)) numeros.set(k, numeros.size + 1);
    return { dia: f.dia, habito, cual: numeros.get(k) };
  });
  dibujar();
}
await leer();
