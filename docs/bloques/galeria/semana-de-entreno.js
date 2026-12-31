// «semana-de-entreno», como bloque programado. Los 7 días de esta semana: cuáles tocaba entrenar y si fuiste. Antes semanaEntreno, en salud.js.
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
const CSS = CSS_BASE + `
.semana-entreno{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}
.dia-entreno{display:grid;justify-items:center;gap:6px;padding:10px 4px;border-radius:var(--radio-m);text-align:center}
.dia-entreno b{font-size:var(--letra-s)}
.dia-entreno b::first-letter{text-transform:uppercase}
.dia-entreno small{font-size:var(--letra-xs);color:var(--suave)}
.dia-entreno.es-hoy{background:color-mix(in srgb,var(--entreno) 8%,transparent);outline:2px solid color-mix(in srgb,var(--entreno) 30%,transparent)}
.aro-entreno{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;background:var(--linea-salud);color:var(--entreno)}
.aro-entreno .icono{width:20px;height:20px}
.dia-entreno.toca .aro-entreno,.dia-entreno.falto .aro-entreno{background:none;border:2px dashed color-mix(in srgb,var(--entreno) 55%,transparent)}
.dia-entreno.falto .aro-entreno{opacity:.55}
.dia-entreno.hecho .aro-entreno{background:var(--entreno);color:var(--blanco,#fff)}
.dia-entreno.hecho small{color:var(--entreno);font-weight:600}
.todo>button{align-self:flex-end}
@media(max-width:520px){.semana-entreno{gap:2px}.dia-entreno{padding:8px 0}.dia-entreno b{font-size:var(--letra-2xs)}.dia-entreno small{display:none}.aro-entreno{width:32px;height:32px}}`;
const diaCorto = (d) => new Date(d + "T12:00").toLocaleDateString("es-CL", { weekday: "short", day: "numeric" });
async function pintar() {
  const todos = await centro.leer("nodos:habito");
  marcas = await centro.leer("registros:habito", DESDE());
  const hoy = hoyTexto(), entrenos = todos.filter((h) => seccionDe(h) === "ejercicio"), h = entrenos[0];
  centro.titulo?.({ lado: h ? [{ texto: h.props?.dias ?? "todos los días" }] : [] });
  if (!h) return centro.dibujar(`<div class="todo"><p class="vacio">Crea un hábito «Entrenar» con sus Días (ej. «Lunes, miércoles y viernes») y su Hora, y aquí verás tu semana.</p></div>`, CSS);
  const ids = new Set(entrenos.map((x) => x.ref)), entrenoDel = (d) => marcas.some((r) => ids.has(r.ref) && r.dia === d), tocaEntrenar = (d) => entrenos.some((x) => tocaEl(x, d));
  const lunes = sumarDias(hoy, -diaDeSemana(hoy)), deHoy = entrenoDel(hoy);
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i)).map((d) => {
    const hecho = entrenoDel(d), toca = tocaEntrenar(d);
    const estado = hecho ? "hecho" : !toca ? "libre" : d < hoy ? "falto" : "toca";
    const texto = { hecho: "fuiste", libre: "descanso", falto: "no fuiste", toca: h.props?.hora || "toca" }[estado];
    return `<div class="dia-entreno ${estado}${d === hoy ? " es-hoy" : ""}"><b>${diaCorto(d)}</b><span class="aro-entreno">${toca || hecho ? icono(hecho ? "si" : "pesa") : ""}</span><small>${limpio(texto)}</small></div>`;
  });
  centro.dibujar(`<div class="todo"><div class="semana-entreno">${dias.join("")}</div>${tocaEntrenar(hoy) || deHoy ? `<button class="${deHoy ? "" : "principal"}" data-formulario="entreno:${h.ref}">${deHoy ? "Desmarcar el entreno de hoy" : "Marcar el entreno de hoy"}</button>` : ""}</div>`, CSS);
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
