// «Hábitos de hoy» de Salud hoy, como bloque programado (antes habitosRapidos, en salud.js, que sigue ahí).
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const hoyTexto = () => new Date().toLocaleDateString("sv-SE");
const sumarDias = (t, n) => { const d = new Date(t + "T12:00:00"); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv-SE"); };
const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
// Las ventanas de Salud miran las últimas 14 semanas: aquí se lee lo mismo, así las cifras y las rachas calzan.
const DESDE = () => ({ desde: sumarDias(hoyTexto(), -97) });
const TRAZOS = {
  si: '<path d="m8.5 16.59-3.8-3.8a1 1 0 0 0-1.4 1.42l4.5 4.5a1 1 0 0 0 1.4 0l11-11a1 1 0 0 0-1.4-1.42z"/>',
  pesa: '<path d="M17.34 3.52a2.45 2.45 0 0 0-3.7.28 2.97 2.97 0 0 0-2.62 5.03l1.24 1.24-1.13 1.13 1.69 1.69 1.13-1.13 1.24 1.25a2.97 2.97 0 0 0 5.03-2.63 2.46 2.46 0 0 0 .28-3.7l-.74-.73.65-.65a1.2 1.2 0 1 0-1.69-1.68l-.64.64zm.43 5.34c-.3.3-.77.3-1.06 0L15.14 7.3a.75.75 0 1 1 1.06-1.06l1.57 1.57c.29.3.29.77 0 1.06M4.62 11.02a2.97 2.97 0 0 1 4.2 0l4.19 4.18a2.97 2.97 0 0 1-2.63 5.02q-.1.16-.24.28c-.95.96-2.5.96-3.46 0l-.74-.74-.66.67a1.2 1.2 0 0 1-1.69-1.68l.67-.67-.74-.74a2.45 2.45 0 0 1 .28-3.7c-.16-.92.11-1.9.82-2.62m3.73 7.26c.3-.29.3-.77 0-1.06l-1.57-1.57a.75.75 0 1 0-1.06 1.06l1.57 1.57c.29.3.76.3 1.06 0"/>',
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
const horaDe = (h) => h?.props?.hora ?? "";
const diaCorto = (d) => new Date(d + "T12:00").toLocaleDateString("es-CL", { weekday: "short", day: "numeric" });
const CSS = `
.todo{--c:var(--bloque,var(--acento));display:flex;flex-direction:column}
.barra-dieta{display:block;height:10px;margin-bottom:2px;flex:none;border-radius:var(--radio-xs);overflow:hidden;background:color-mix(in srgb,var(--c) 16%,transparent)}
.barra-dieta i{display:block;height:100%;border-radius:var(--radio-xs);background:var(--c)}
.vacio{margin:0;color:var(--suave);font-size:var(--letra-s);text-wrap:pretty}
.habitos-rapidos{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:2px 12px}
.habito-rapido{display:flex;align-items:center;gap:10px;min-height:var(--alto-control);line-height:1.5;padding:5px 0;border:0;border-radius:0;background:none;color:inherit;font:inherit;font-size:var(--letra-s);text-align:left;cursor:pointer}
.icono{width:1em;height:1em;fill:currentColor}
.check{width:18px;height:18px;flex:none;border-radius:50%;display:grid;place-items:center;color:var(--blanco,#fff);border:2px solid color-mix(in srgb,var(--c) 55%,transparent);transition:transform var(--pausado) var(--curva),background-color var(--normal)}
.check .icono{width:13px;height:13px}
@media (hover:hover){.habito-rapido:hover .check{transform:scale(1.1)}}
.habito-rapido.hecho .check{background:var(--c);border-color:var(--c)}
.check.varios{position:relative;width:26px;height:26px;border-color:transparent;font-size:var(--letra-3xs);font-weight:600;color:var(--texto);font-variant-numeric:tabular-nums}
.check.varios::before{content:"";position:absolute;inset:-2px;border-radius:50%;background:conic-gradient(var(--c) calc(var(--avance) * 360deg),color-mix(in srgb,var(--c) 16%,transparent) 0);mask:radial-gradient(farthest-side,transparent calc(100% - 3px),#000 calc(100% - 3px))}
.habito-rapido.hecho>span:nth-child(2){color:var(--suave);text-decoration:line-through}
.hora-habito{flex:none;margin-left:auto;color:var(--suave);font-size:var(--letra-xs);font-variant-numeric:tabular-nums}
@media (prefers-reduced-motion:reduce){.check{transition:none}}`;
let todos = [];
function dibujar() {
  const hoy = hoyTexto(), porHora = (a, b) => (horaDe(a) || "99").localeCompare(horaDe(b) || "99");
  const lista = todos.filter((h) => seccionDe(h) === "habitos" && tocaEl(h, hoy)).sort(porHora);
  const hechos = lista.filter((h) => marcasDe(h, hoy).length >= vecesDe(h)).length;
  centro.titulo?.({ lado: lista.length ? [{ texto: `${hechos} de ${lista.length}` }] : [] });
  if (!lista.length) return centro.dibujar(`<div class="todo"><p class="vacio">Hoy no te toca ningún hábito.</p></div>`, CSS);
  const fila = (h) => {
    const lleva = marcasDe(h, hoy).length, meta = vecesDe(h), listo = lleva >= meta;
    return `<button class="habito-rapido${listo ? " hecho" : ""}" aria-pressed="${listo}" data-clave="${h.ref}" data-cosa="${h.ref}" data-formulario="marcar:${h.ref}:${hoy}"><span class="check${meta > 1 && !listo ? " varios" : ""}" style="--avance: ${lleva / meta}">${listo ? icono("si") : meta > 1 ? `${lleva}/${meta}` : ""}</span><span>${limpio(h.titulo)}</span>${horaDe(h) ? `<small class="hora-habito">${limpio(horaDe(h))}</small>` : ""}</button>`;
  };
  centro.dibujar(`<div class="todo"><span class="barra-dieta"><i style="width:${Math.min(100, (hechos / lista.length) * 100)}%"></i></span><div class="habitos-rapidos">${lista.map(fila).join("")}</div></div>`, CSS);
}
async function pintar() {
  todos = await centro.leer("nodos:habito");
  marcas = await centro.leer("registros:habito", DESDE());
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
