// «constancia-de-entreno», como bloque programado. 13 semanas de entrenos y tus rachas. Antes constanciaEntreno, en salud.js.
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
  fuego: '<path d="M6.16 9.32zl-.01.02-.13.1q-.11.1-.3.3c-.24.24-.55.62-.83 1.12a7 7 0 0 0-.8 4.55c.27 2 1.1 3.67 2.53 4.83C8.02 21.4 9.94 22 12.25 22c2.39 0 4.3-.9 5.55-2.43a8.4 8.4 0 0 0 1.68-5.86c-.13-2.18-1.31-3.83-2.36-5.29l-.3-.42C15.68 6.4 14.78 4.9 15 2.83a.75.75 0 0 0-.75-.83q-.59.02-1.24.3-.67.27-1.37.8a7 7 0 0 0-2.35 3.15c-.49 1.4-.24 2.74.12 3.71.24.64-.02 1.27-.4 1.46a.7.7 0 0 1-.93-.31l-.81-1.54a.75.75 0 0 0-1.11-.25"/>',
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
const SEMANAS = 13;
const CSS = CSS_BASE + `
.constancia{display:flex;flex-wrap:wrap;gap:20px;align-items:flex-start}
.mapa-calor{flex:0 1 auto;display:grid;grid-template-rows:repeat(7,auto);grid-template-columns:14px;grid-auto-columns:minmax(10px,26px);grid-auto-flow:column;gap:4px}
.dia-calor{font-size:var(--letra-3xs);color:var(--suave);display:grid;place-items:center}
.celda{width:15px;height:15px;border-radius:var(--radio-2xs);background:var(--linea-salud)}
.mapa-calor .celda{width:auto;height:auto;aspect-ratio:1;min-width:10px}
.celda.hecho{background:var(--entreno)}
.celda.falto{background:none;box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--entreno) 30%,transparent)}
.celda.toca{background:none;box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--entreno) 16%,transparent)}
.lado-constancia{flex:1 1 200px;display:grid;gap:10px}
.leyenda-calor{display:flex;align-items:center;gap:4px;font-size:var(--letra-xs);color:var(--suave)}
.leyenda-calor .celda{width:12px;height:12px}
.dato-salud{display:flex;align-items:center;gap:10px;font-size:var(--letra-s);color:var(--suave)}
.dato-salud .icono{width:22px;height:22px;color:var(--c);flex:none}
.dato-salud b{color:var(--texto)}`;
const dato = (nombre, grande, chico) => `<div class="dato-salud">${icono(nombre)}<span><b>${grande}</b><br>${chico}</span></div>`;
async function pintar() {
  const todos = await centro.leer("nodos:habito");
  marcas = await centro.leer("registros:habito", DESDE());
  const hoy = hoyTexto(), entrenos = todos.filter((h) => seccionDe(h) === "ejercicio"), hechos = diasMarcados(entrenos);
  const tocaEntrenar = (d) => entrenos.some((x) => tocaEl(x, d)), primero = [...hechos].sort()[0];
  // Entrenos seguidos sin faltar a uno que tocaba. Hoy no corta si aún no vas.
  let actual = null, corrida = 0, mejor = 0;
  for (let d = hoy; primero && d >= primero; d = sumarDias(d, -1)) {
    if (hechos.has(d)) corrida++;
    else if (tocaEntrenar(d) && d !== hoy) { actual ??= corrida; corrida = 0; }
    mejor = Math.max(mejor, corrida);
  }
  actual ??= corrida;
  const lunesDe = (d) => sumarDias(d, -diaDeSemana(d)), desde = lunesDe(sumarDias(hoy, -(SEMANAS - 1) * 7)), cuantos = [...hechos].filter((d) => d >= desde).length;
  const estado = (d) => (hechos.has(d) ? "hecho" : tocaEntrenar(d) && d < hoy ? "falto" : tocaEntrenar(d) ? "toca" : "n0");
  const titulos = { hecho: "entrenaste", falto: "tocaba y no fuiste", toca: "toca entrenar", n0: "descanso" };
  centro.titulo?.({ lado: [{ texto: `${plural(cuantos, "entreno", "entrenos")} en ${SEMANAS} semanas` }] });
  let celdas = "";
  for (let d = desde; d <= hoy; d = sumarDias(d, 1)) celdas += `<span class="celda ${estado(d)}" title="${d.split("-").reverse().join("/")}: ${titulos[estado(d)]}"></span>`;
  const ultimo = [...hechos].sort().at(-1), sin = ultimo ? diasEntre(ultimo, hoy) : null;
  centro.dibujar(`<div class="todo"><div class="constancia"><div class="mapa-calor">${"L M X J V S D".split(" ").map((t, i) => `<span class="dia-calor">${i % 2 ? "" : t}</span>`).join("")}${celdas}</div><div class="lado-constancia"><div class="leyenda-calor"><span class="celda hecho"></span>fuiste<span class="celda falto"></span>tocaba<span class="celda n0"></span>descanso</div>${dato("fuego", plural(mejor, "entreno", "entrenos"), "tu mejor racha")}${sin !== null && sin > 3 ? dato("reloj", `${sin} días`, "sin entrenar") : dato("si", plural(actual, "entreno", "entrenos"), "racha actual")}</div></div></div>`, CSS);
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
