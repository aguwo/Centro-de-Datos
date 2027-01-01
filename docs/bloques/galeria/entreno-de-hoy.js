// «Ejercicio» de Salud hoy, como bloque programado (antes entrenoHoy, en salud.js, que sigue ahí): si hoy toca y tu semana.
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
html,body,#bloque{height:100%}
.todo{--c:var(--bloque,var(--acento));--linea-salud:color-mix(in srgb,var(--texto) 8%,transparent);height:100%;display:flex;flex-direction:column;justify-content:space-between}
b{font-weight:600}
.vacio{margin:0;color:var(--suave);font-size:var(--letra-s);text-wrap:pretty}
.hoy-entreno{display:grid;gap:2px}
.hoy-entreno b{font-size:var(--letra-2xl);letter-spacing:var(--interletra-grande)}
.hoy-entreno small{color:var(--suave);font-size:var(--letra-s)}
.puntos-semana{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}
.punto-dia{display:grid;justify-items:center;gap:6px;padding:7px 0;border-radius:var(--radio-s)}
.punto-dia i{width:18px;height:18px;border-radius:50%;background:var(--linea-salud)}
.punto-dia.libre i{transform:scale(.4)}
.punto-dia.toca i{background:none;border:2px solid color-mix(in srgb,var(--c) 55%,transparent)}
.punto-dia.falto i{background:none;border:2px solid color-mix(in srgb,var(--texto) 16%,transparent)}
.punto-dia.hecho i{background:var(--c)}
.punto-dia small{font-size:var(--letra-2xs);color:var(--suave);text-transform:uppercase;letter-spacing:var(--interletra-rotulo)}
.punto-dia.es-hoy{background:color-mix(in srgb,var(--c) 16%,transparent)}
.punto-dia.es-hoy small{color:var(--texto);font-weight:600}`;
let todos = [], rutinas = [];
function dibujar() {
  const hoy = hoyTexto(), entrenos = todos.filter((x) => seccionDe(x) === "ejercicio"), h = entrenos[0];
  if (!h) return centro.dibujar(`<div class="todo"><p class="vacio">Crea un hábito «Entrenar» con sus Días para ver aquí tu semana.</p></div>`, CSS);
  const ids = new Set(entrenos.map((x) => x.ref)), entrenoDel = (d) => marcas.some((r) => ids.has(r.ref) && r.dia === d), tocaEntrenar = (d) => entrenos.some((x) => tocaEl(x, d));
  const hecho = entrenoDel(hoy), hechos = diasMarcados(entrenos);
  let prox = null;
  for (let d = hecho ? sumarDias(hoy, 1) : hoy, i = 0; i < 14 && !prox; i++, d = sumarDias(d, 1)) if (tocaEntrenar(d)) prox = d;
  // La racha: los entrenos seguidos hasta hoy; un día que tocaba y no fuiste la corta (hoy todavía no cuenta).
  let racha = null, corrida = 0;
  const primero = [...hechos].sort()[0];
  if (primero) for (let d = hoy; d >= primero; d = sumarDias(d, -1)) {
    if (hechos.has(d)) corrida++;
    else if (tocaEntrenar(d) && d !== hoy) { racha ??= corrida; corrida = 0; }
  }
  racha ??= corrida;
  const rutinaDel = (d) => rutinas.find((x) => x.props?.dias && tocaEl(x, d));
  const [titulo, detalle] = hecho ? ["Entrenaste hoy", "bien ahí"]
    : tocaEntrenar(hoy) ? ["Hoy toca entrenar", [rutinaDel(hoy)?.titulo, horaDe(h)].filter(Boolean).join(" · ")]
    : ["Hoy descansas", prox ? "próximo: " + [diaCorto(prox), rutinaDel(prox)?.titulo, horaDe(h)].filter(Boolean).join(" · ") : ""];
  let tocaban = 0, delMes = 0;
  for (let d = hoy.slice(0, 8) + "01"; d <= hoy; d = sumarDias(d, 1)) { if (tocaEntrenar(d)) tocaban++; if (hechos.has(d)) delMes++; }
  centro.titulo?.({ lado: [{ texto: racha ? "racha de " + plural(racha, "entreno", "entrenos") : `${delMes} de ${tocaban} este mes` }] });
  const lunes = sumarDias(hoy, -diaDeSemana(hoy));
  const puntos = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i)).map((d) => {
    const estado = entrenoDel(d) ? "hecho" : !tocaEntrenar(d) ? "libre" : d < hoy ? "falto" : "toca";
    return `<span class="punto-dia ${estado}${d === hoy ? " es-hoy" : ""}" title="${diaCorto(d)}: ${{ hecho: "entrenaste", libre: "descanso", falto: "no fuiste", toca: "toca" }[estado]}"><i></i><small>${new Date(d + "T12:00").toLocaleDateString("es-CL", { weekday: "narrow" })}</small></span>`;
  }).join("");
  centro.dibujar(`<div class="todo"><i class="tope"></i><div class="hoy-entreno${hecho ? " hecho" : ""}"><b>${limpio(titulo)}</b><small>${limpio(detalle)}</small></div><div class="puntos-semana">${puntos}</div></div>`, CSS);
}
async function pintar() {
  // Una rutina de entreno es la que no agrupa hábitos. Las rutinas se leen primero: así cada hábito dice en cuál está.
  const todas = await centro.leer("nodos:rutina");
  todos = await centro.leer("nodos:habito");
  rutinas = todas.filter((r) => !todos.some((x) => x.en === r.ref));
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
