// «habitos-de-hoy», como bloque programado. Hábitos de hoy (o de otro día), por rutina; tocar marca o desmarca. Antes habitosHoy, en salud.js.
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
.todo{--c:var(--bloque,var(--acento));--entreno:var(--c);--habitos:var(--c);--linea-salud:color-mix(in srgb,var(--texto) 8%,transparent);display:flex;flex-direction:column}
button{min-height:var(--alto-control);padding:6px 12px;border-radius:var(--radio-s);font:500 var(--letra-m) var(--sans,system-ui);letter-spacing:inherit;cursor:pointer;border:1px solid var(--borde);background:transparent;color:inherit}
button:disabled{opacity:.45;pointer-events:none}
input,select{font:inherit;color:inherit;letter-spacing:inherit}
input[type=checkbox]{accent-color:var(--c)}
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
let dia = null, todos = [], rutinas = new Map(); // dia: el que se mira; null = hoy
const CSS = CSS_BASE + `
.cambiar-dia{display:flex;align-items:center;gap:10px}
.cambiar-dia b{flex:1;font-size:var(--letra-l);text-align:center;letter-spacing:var(--interletra-titulo)}
.cambiar-dia b::first-letter{text-transform:uppercase}
.mover-dia{width:34px;height:34px;min-height:0;padding:0;font-size:var(--letra-xl);display:grid;place-items:center;line-height:1}
.aro-hoy{position:relative;width:150px;height:150px;margin:4px auto 6px;display:grid;place-items:center;align-content:center}
.aro-hoy>svg{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg)}
.aro-hoy circle{fill:none;stroke-width:14;stroke-linecap:round}
.aro-hoy .pista{stroke:color-mix(in srgb,var(--habitos) 16%,transparent)}
.aro-hoy .lleno{stroke:var(--habitos)}
.aro-hoy b{font-size:var(--letra-4xl);line-height:1;font-variant-numeric:tabular-nums;letter-spacing:var(--interletra-grande)}
.aro-hoy small{color:var(--suave);font-size:var(--letra-xs)}
.grupo-habitos{display:block;margin:8px 0 2px;font-weight:600;color:var(--suave)}
.grupo-habitos:empty{display:none}
.fila-habito{width:100%;display:flex;align-items:center;gap:12px;padding:8px 0;border:0;border-top:1px solid var(--linea);border-radius:0;background:none;text-align:left;font-size:var(--letra-m)}
.fila-habito>span:nth-child(2){flex:1}
.fila-habito .insignia{width:36px;height:36px;border-radius:50%;background:none;color:var(--c);border:2px dashed color-mix(in srgb,var(--c) 55%,transparent)}
.check{width:28px;height:28px;border-radius:50%;border:2px solid var(--borde);display:grid;place-items:center;flex:none}
.fila-habito.hecho .insignia{border-style:solid;background:color-mix(in srgb,var(--c) 16%,transparent)}
.fila-habito.hecho .check{background:var(--c);border-color:var(--c);color:var(--blanco,#fff)}
.fila-habito.hecho .check .icono{width:16px;height:16px}
.check.varios{position:relative;border-color:transparent!important;font-size:var(--letra-3xs);font-weight:600;color:var(--texto);font-variant-numeric:tabular-nums}.check.varios::before{content:'';position:absolute;inset:-2px;border-radius:50%;background:conic-gradient(var(--c) calc(var(--avance)*360deg),color-mix(in srgb,var(--c) 16%,transparent) 0);mask:radial-gradient(farthest-side,transparent calc(100% - 3px),#000 calc(100% - 3px))}`;
const nombreDelDia = (d) => {
  const f = diasEntre(hoyTexto(), d), largo = new Date(d + "T12:00").toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" });
  return f === 0 ? "Hoy, " + largo : f === -1 ? "Ayer, " + largo : largo;
};
function dibujar() {
  const hoy = hoyTexto(), d = dia ?? hoy;
  const lista = todos.filter((h) => seccionDe(h) === "habitos" && tocaEl(h, d)).sort((a, b) => (a.props?.hora || "99").localeCompare(b.props?.hora || "99"));
  centro.titulo?.({ lado: [{ texto: "+ Hábito", formulario: "nuevo:habito" }] });
  const selector = `<div class="cambiar-dia"><button class="mover-dia" data-accion="dia" data-valor="-1" aria-label="Día anterior">‹</button><b>${nombreDelDia(d)}</b><button class="mover-dia" data-accion="dia" data-valor="1" aria-label="Día siguiente"${d >= hoy ? " disabled" : ""}>›</button></div>`;
  if (!lista.length) return centro.dibujar(`<div class="todo">${selector}<p class="vacio">${d === hoy ? "Hoy no te toca ningún hábito." : "Ese día no te tocaba ningún hábito."}</p></div>`, CSS);
  const hechos = lista.filter((h) => marcasDe(h, d).length >= vecesDe(h)).length;
  const grupos = new Map();
  for (const h of lista) { const r = rutinas.get(h.en) ?? null, k = r?.ref ?? ""; if (!grupos.has(k)) grupos.set(k, { r, hs: [] }); grupos.get(k).hs.push(h); }
  const orden = [...grupos.values()].sort((a, b) => !a.r - !b.r);
  const fila = (h) => {
    const lleva = marcasDe(h, d).length, meta = vecesDe(h), listo = lleva >= meta;
    const check = `<span class="check${meta > 1 && !listo ? " varios" : ""}" style="--avance: ${lleva / meta}">${listo ? icono("si") : meta > 1 ? `${lleva}/${meta}` : ""}</span>`;
    return `<button class="fila-habito${listo ? " hecho" : ""}" aria-pressed="${listo}" data-clave="${h.ref}" data-cosa="${h.ref}" data-dia="${d}" data-formulario="marcar:${h.ref}:${d}"><span class="insignia"><svg class="icono" viewBox="0 0 24 24" aria-hidden="true">${h.dibujo?.trazo ?? ""}</svg></span><span>${limpio(h.titulo)}</span>${h.props?.hora ? `<small class="hora-habito">${limpio(h.props.hora)}</small>` : ""}${check}</button>`;
  };
  centro.dibujar(`<div class="todo">${selector}<div class="aro-hoy"><svg viewBox="0 0 160 160"><circle cx="80" cy="80" r="64" pathLength="100" class="pista"></circle>${hechos ? `<circle cx="80" cy="80" r="64" pathLength="100" class="lleno" stroke-dasharray="${hechos / lista.length * 100} 100"></circle>` : ""}</svg><b>${hechos}/${lista.length}</b><small>${hechos === lista.length ? "¡todo listo!" : "hechos"}</small></div><div>${
    orden.map(({ r, hs }) => `<small class="grupo-habitos">${r ? "Rutina " + limpio(r.titulo.toLowerCase()) : orden.length > 1 ? "Sin rutina" : ""}</small>${hs.map(fila).join("")}`).join("")}</div></div>`, CSS);
}
centro.alTocar((accion, valor) => {
  if (accion !== "dia") return;
  const d = sumarDias(dia ?? hoyTexto(), Number(valor));
  dia = d >= hoyTexto() ? null : d;
  dibujar();
});
async function pintar() {
  // Las rutinas primero: así cada hábito puede decir en cuál está.
  rutinas = new Map((await centro.leer("nodos:rutina")).map((r) => [r.ref, r]));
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
      centro.dibujar(`<p class="vacio">Cargando…</p>`, CSS_BASE);
      await new Promise((ok) => setTimeout(ok, 8000));
      falta = true;
    }
  }
  pintando = false;
}
centro.alCambiar(repintar);
await repintar();
