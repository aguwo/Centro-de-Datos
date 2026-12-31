// «Cada hábito», como bloque programado. Cada hábito: una raya por día, su porcentaje y su mejor racha. Antes cadaHabito, en salud.js.
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const hoyTexto = () => new Date().toLocaleDateString("sv-SE");
const sumarDias = (t, n) => { const d = new Date(t + "T12:00:00"); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv-SE"); };
const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
// Las ventanas de Salud miran las últimas 14 semanas: aquí se lee lo mismo, así las cifras y las rachas calzan.
const DESDE = () => ({ desde: sumarDias(hoyTexto(), -97) });
const CSS_BASE = `
b{font-weight:600}
h3,h4{margin:0}
.todo{--c:var(--bloque,var(--acento));--entreno:var(--c);--habitos:var(--c);--linea-salud:color-mix(in srgb,var(--texto) 8%,transparent);display:flex;flex-direction:column;gap:12px}
button{min-height:var(--alto-control);padding:6px 12px;border-radius:var(--radio-s);font:500 var(--letra-m) var(--sans,system-ui);letter-spacing:inherit;cursor:pointer;border:1px solid var(--borde);background:transparent;color:inherit}
button:disabled{opacity:.45;pointer-events:none}
input,select{font:inherit;color:inherit;letter-spacing:inherit;padding:6px 8px;border-radius:var(--radio-s);border:1px solid var(--linea);background:var(--vidrio-fuerte)}
input[type=checkbox]{padding:0;accent-color:var(--c)}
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
  reloj: '<path d="M15.25 13.5h-4a.75.75 0 0 1-.75-.75v-6a.75.75 0 0 1 1.5 0V12h3.25a.75.75 0 0 1 0 1.5M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20"/>',
};
const icono = (n) => `<svg class="icono" viewBox="0 0 24 24" aria-hidden="true">${TRAZOS[n] ?? ""}</svg>`;
// Las mismas reglas que js/salud.js: qué días toca un hábito, cuántos checks pide y en qué parte de Salud va.
const plano = (t) => String(t ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const SEMANA = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"];
const diaDeSemana = (d) => (new Date(d + "T12:00:00").getDay() + 6) % 7;
const tocaEl = (h, d) => { const si = SEMANA.flatMap((x, i) => (plano(h.props?.dias).includes(x) ? [i] : [])); return !si.length || si.includes(diaDeSemana(d)); };
const SECCIONES = [[/entren|gimnasio|ejercicio|correr|deporte/i, "ejercicio"], [/calor[ií]as|kcal|comida|dieta/i, "dieta"]];
const seccionDe = (h) => SECCIONES.find(([p]) => p.test(h.titulo))?.[1] ?? "habitos";
const vecesDe = (h) => Math.max(1, Math.round(h.props?.veces) || 1);
let marcas = []; // los checks de hábitos de las últimas 14 semanas
const marcasDe = (h, d) => marcas.filter((r) => r.ref === h.ref && r.dia === d);
// Los días en que quedó listo alguno de estos hábitos (llegó a sus checks).
function diasMarcados(lista) {
  const meta = new Map(lista.map((h) => [h.ref, vecesDe(h)])), cuenta = new Map(), listos = new Set();
  for (const r of marcas) if (meta.has(r.ref)) {
    const k = r.ref + r.dia, n = (cuenta.get(k) ?? 0) + 1;
    cuenta.set(k, n);
    if (n === meta.get(r.ref)) listos.add(r.dia);
  }
  return listos;
}
const RANGOS = [30, 90];
let rango = 90, habitos = [];
const CSS = CSS_BASE + `
.filas-habitos{display:grid}
.tira-habito{display:grid;grid-template-columns:34px minmax(110px,170px) minmax(0,1fr) 48px 104px;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--linea)}
.tira-habito .nombre{font:inherit;font-weight:500;border:0;background:none;padding:0;min-height:0;text-align:left;color:inherit;overflow:hidden;text-overflow:ellipsis}
@media(hover:hover){.tira-habito .nombre:hover{text-decoration:underline}}
.tira-habito b{text-align:right;font-variant-numeric:tabular-nums}
.tira-habito small{text-align:right;color:var(--suave);font-size:var(--letra-xs)}
.rayas{display:flex;gap:2px;height:18px}
.rayas i{flex:1;min-width:0;border-radius:var(--radio-2xs);background:var(--linea-salud)}
.rayas i.si{background:var(--c)}
.rayas i.libre{opacity:.35}
@media(max-width:520px){.tira-habito{grid-template-columns:30px minmax(0,1fr) 44px}.tira-habito .rayas{grid-column:1/-1;order:5}.tira-habito small{display:none}}`;
function mejorRacha(h, hechos, desde, hasta) {
  let mejor = 0, corrida = 0;
  for (let d = desde; d <= hasta; d = sumarDias(d, 1)) if (tocaEl(h, d)) { corrida = hechos.has(d) ? corrida + 1 : 0; mejor = Math.max(mejor, corrida); }
  return mejor;
}
function cumplido(h, hechos, desde, hasta) {
  let tocaban = 0, si = 0;
  for (let d = desde; d <= hasta; d = sumarDias(d, 1)) if (tocaEl(h, d)) { tocaban++; if (hechos.has(d)) si++; }
  return tocaban ? si / tocaban : 0;
}
function dibujar() {
  const hoy = hoyTexto(), desde = sumarDias(hoy, 1 - rango);
  centro.titulo?.({ lado: RANGOS.map((k) => ({ texto: k + " días", accion: "rango", valor: String(k), marcado: k === rango })) });
  if (!habitos.length) return centro.dibujar(`<div class="todo"><p class="vacio">Aún no tienes hábitos. Crea el primero con «+ Hábito», en Hábitos de hoy.</p></div>`, CSS);
  const ultimo = [...diasMarcados(habitos)].sort().at(-1), sin = ultimo ? diasEntre(ultimo, hoy) : null;
  const filas = habitos.map((h) => { const hechos = diasMarcados([h]); return [h, cumplido(h, hechos, desde, hoy), hechos]; }).sort((a, b) => b[1] - a[1]).map(([h, frac, hechos]) => {
    let rayas = "";
    for (let d = desde; d <= hoy; d = sumarDias(d, 1))
      rayas += `<i class="${hechos.has(d) ? "si" : tocaEl(h, d) ? "" : "libre"}" title="${d.split("-").reverse().join("/")}: ${hechos.has(d) ? "cumplido" : tocaEl(h, d) ? "no" : "no tocaba"}"></i>`;
    return `<div class="tira-habito" data-clave="${h.ref}"><span class="insignia">${dibujoDe(h)}</span><button class="nombre" title="Ver o editar" data-cosa="${h.ref}" data-formulario="abrir:${h.ref}">${limpio(h.titulo)}</button><span class="rayas">${rayas}</span><b>${Math.round(frac * 100)}%</b><small>mejor racha ${mejorRacha(h, hechos, desde, hoy)}</small></div>`;
  });
  centro.dibujar(`<div class="todo"><div class="filas-habitos">${filas.join("")}</div>${sin !== null && sin > 2 ? `<p class="aviso-salud">${icono("reloj")}<span>Hace ${sin} días que no marcas ningún hábito. ¿Retomas hoy con uno solo?</span></p>` : ""}</div>`, CSS);
}
const dibujoDe = (h) => `<svg class="icono" viewBox="0 0 24 24" aria-hidden="true">${h.dibujo?.trazo ?? ""}</svg>`;
centro.alTocar((accion, valor) => { if (accion === "rango") { rango = Number(valor); dibujar(); } });
async function pintar() {
  const todos = await centro.leer("nodos:habito");
  marcas = await centro.leer("registros:habito", DESDE());
  habitos = todos.filter((h) => seccionDe(h) === "habitos");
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
      centro.dibujar(`<p class="vacio">Cargando…</p>`, CSS_BASE);
      await new Promise((ok) => setTimeout(ok, 8000));
      falta = true;
    }
  }
  pintando = false;
}
centro.alCambiar(repintar);
await repintar();
