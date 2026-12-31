// «rutina», como bloque programado. La rutina del próximo entreno: marcas, anotas los kilos y ves cómo subes. Antes rutina, en salud.js.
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
const numero = (x, dec = 0) => Number(x).toLocaleString("es-CL", { maximumFractionDigits: dec });
const diaCorto = (d) => new Date(d + "T12:00").toLocaleDateString("es-CL", { weekday: "short", day: "numeric" });
let todos = [], rutinas = [], ejercicios = [], medidas = [], elegida = null, progreso = null;
const hechos = new Map(); // los que marcaste en este entreno: ref -> kilos
// Lo que se dibujó en cada campo queda fijo: redibujar con lo que se está escribiendo borraría «0.» antes de llegar a «0.5».
const puestos = new Map();
// Un kilo que la web acepta: de 0 a 9999, con hasta 3 decimales.
const kilos = (x) => Math.min(9999, Math.max(0, Math.round((Number(x) || 0) * 1000) / 1000));
const CSS = CSS_BASE + `
.ejercicios{display:grid}
.ejercicio{display:grid;grid-template-columns:22px minmax(0,1fr) auto 68px 20px;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--linea)}
.ejercicio:last-child{border-bottom:1px solid var(--linea)}
.ejercicio input[type=checkbox]{width:20px;height:20px;accent-color:var(--entreno)}
.ejercicio .nombre{border:0;background:none;padding:0;min-height:0;text-align:left;font-size:var(--letra-m);color:inherit;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ejercicio.hecho .nombre{color:var(--suave);text-decoration:line-through}
.ejercicio small{color:var(--suave);font-size:var(--letra-s);font-variant-numeric:tabular-nums}
.ejercicio input[type=number]{width:100%;min-width:0;padding:3px 6px;text-align:right;font-weight:600}
.datos-rutina{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.datos-rutina>div{display:grid}
.datos-rutina small{color:var(--suave);font-size:var(--letra-xs)}
.datos-rutina b{font-size:var(--letra-l);font-variant-numeric:tabular-nums;letter-spacing:var(--interletra-titulo)}
.botones-rutina{display:flex;gap:8px;flex-wrap:wrap}
.botones-rutina .principal{margin-left:auto}
.progreso-ejercicio h4{margin:4px 0;font-size:var(--letra-m);display:flex;align-items:center;gap:6px}
.progreso-ejercicio h4 small{color:var(--suave);font-weight:400;margin-left:auto}
.grafico-ejercicio{width:100%;height:auto;overflow:visible}
.grafico-ejercicio .linea{fill:none;stroke:var(--entreno);stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.grafico-ejercicio circle{fill:var(--entreno)}
`;
const toca = (r, d) => tocaEl(r, d);
const levantadas = (e) => medidas.filter((r) => r.ref === e.ref).map((r) => ({ d: r.dia, kg: Number(r.valor) }));
const kgDe = (e) => levantadas(e).at(-1)?.kg ?? Number(e.props?.kg ?? 0);
// El próximo día que toca entrenar: hoy, si aún no entrenas; si no, el siguiente.
function proximoEntreno() {
  const entrenos = todos.filter((h) => seccionDe(h) === "ejercicio"), ids = new Set(entrenos.map((h) => h.ref)), hoy = hoyTexto();
  const hecho = marcas.some((r) => ids.has(r.ref) && r.dia === hoy);
  for (let d = hecho ? sumarDias(hoy, 1) : hoy, i = 0; i < 14; i++, d = sumarDias(d, 1)) if (entrenos.some((h) => tocaEl(h, d))) return d;
  return null;
}
function progresoDe(suyos) {
  const conDatos = suyos.filter((e) => levantadas(e).length >= 2);
  if (!conDatos.length) return suyos.length ? `<p class="vacio">Después de dos entrenos verás aquí cómo vas subiendo de peso en cada ejercicio.</p>` : "";
  const e = conDatos.find((x) => x.ref === progreso) ?? conDatos[0], puntos = levantadas(e);
  const W = 400, H = 120, bajo = Math.min(...puntos.map((p) => p.kg)), alto = Math.max(...puntos.map((p) => p.kg), bajo + 1);
  const x = (i) => 10 + (W - 20) * i / Math.max(puntos.length - 1, 1), y = (kg) => H - 14 - (H - 34) * (kg - bajo) / (alto - bajo);
  return `<div class="progreso-ejercicio"><h4><select aria-label="Ejercicio" data-campo="progreso">${conDatos.map((c) => `<option value="${c.ref}"${c === e ? " selected" : ""}>${limpio(c.titulo)}</option>`).join("")}</select> en el tiempo<small>${numero(puntos[0].kg, 1)} → ${numero(puntos.at(-1).kg, 1)} kg</small></h4>
<svg viewBox="0 0 ${W} ${H}" class="grafico-ejercicio"><polyline points="${puntos.map((p, i) => `${x(i)},${y(p.kg)}`).join(" ")}" class="linea"></polyline>${puntos.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.kg)}" r="${i === puntos.length - 1 ? 5 : 3.5}"><title>${p.d.split("-").reverse().join("/")}: ${numero(p.kg, 1)} kg</title></circle>`).join("")}</svg></div>`;
}
function dibujar() {
  centro.pendiente?.(hechos.size > 0); // con marcas sin guardar, no se cierra al apagar la pantalla
  if (!rutinas.length) {
    centro.titulo?.({ lado: [] });
    return centro.dibujar(`<div class="todo"><p class="vacio">Arma una rutina por día de entreno (ej. «Día A», Días «Lunes y jueves») y agrégale sus ejercicios con series, repeticiones y kilos. Durante el entreno marcas cada uno y anotas el peso.</p><button data-formulario="nuevo:rutina">+ Rutina</button></div>`, CSS);
  }
  const prox = proximoEntreno() ?? hoyTexto();
  const r = rutinas.find((x) => x.ref === elegida) ?? rutinas.find((x) => x.props?.dias && toca(x, prox)) ?? rutinas[0];
  const suyos = ejercicios.filter((e) => e.en === r.ref).sort((a, b) => (a.creado ?? "").localeCompare(b.creado ?? ""));
  // Lo marcado de un ejercicio que ya no está no cuenta.
  for (const k of [...hechos.keys()]) if (!ejercicios.some((e) => e.ref === k)) hechos.delete(k);
  centro.titulo?.({ lado: rutinas.length > 1 ? rutinas.map((x) => ({ texto: x.titulo, accion: "rutina", valor: x.ref, marcado: x === r })) : [{ texto: r.titulo }] });
  const series = suyos.reduce((s, e) => s + (Number(e.props?.series) || 0), 0), ultima = suyos.flatMap(levantadas).map((x) => x.d).sort().at(-1);
  const fila = (e) => {
    const hecho = hechos.has(e.ref);
    if (!puestos.has(e.ref)) puestos.set(e.ref, hechos.get(e.ref) ?? kgDe(e));
    const kg = puestos.get(e.ref);
    return `<div class="ejercicio${hecho ? " hecho" : ""}" data-clave="${e.ref}"><input type="checkbox"${hecho ? " checked" : ""} aria-label="Hecho: ${limpio(e.titulo)}" data-accion="hecho" data-valor="${e.ref}"><button class="nombre" title="Ver o editar" data-cosa="${e.ref}" data-formulario="abrir:${e.ref}">${limpio(e.titulo)}</button><small>${limpio([e.props?.series, e.props?.reps].filter(Boolean).join(" × "))}</small><input type="number" min="0" step="0.5" value="${kg || ""}" placeholder="kg" aria-label="Kilos de ${limpio(e.titulo)}" data-campo="kg-${e.ref}"><small>kg</small></div>`;
  };
  const terminar = [...hechos].map(([ref, kg]) => `${ref}=${kg}`).join(",");
  centro.dibujar(`<div class="todo"><p class="vacio">${limpio(r.props?.dias || "Sin días: ponle Días para que salga sola el día que toca")}${ultima ? ` · la última vez: ${diaCorto(ultima)}` : ""}</p>
${suyos.length ? `<div class="ejercicios">${suyos.map(fila).join("")}</div>` : '<p class="vacio">Esta rutina aún no tiene ejercicios.</p>'}
<div class="datos-rutina">${[["Ejercicios", suyos.length], ["Series", series], ["Hechos hoy", `${hechos.size} de ${suyos.length}`]].map(([t, n]) => `<div><small>${t}</small><b>${n}</b></div>`).join("")}</div>
<div class="botones-rutina"><button data-formulario="nuevo-ejercicio:${r.ref}">+ Ejercicio</button><button data-formulario="nuevo:rutina">+ Rutina</button><button class="principal" ${hechos.size ? `data-formulario="terminar:${terminar}" data-accion="terminado"` : "disabled"}>${hechos.size ? `Terminar entreno (${hechos.size})` : "Marca lo que hiciste"}</button></div>
${progresoDe(suyos)}</div>`, CSS);
}
centro.alTocar((accion, valor, campos) => {
  if (accion === "rutina") { elegida = valor; puestos.clear(); }
  else if (accion === "hecho") { if (hechos.has(valor)) hechos.delete(valor); else hechos.set(valor, kilos(campos["kg-" + valor])); }
  else if (accion === "terminado") { hechos.clear(); puestos.clear(); }
  else return;
  dibujar();
});
centro.alEscribir?.((campo, valor) => {
  if (campo === "progreso") { progreso = valor; return dibujar(); }
  if (campo.startsWith("kg-")) { hechos.set(campo.slice(3), kilos(valor)); dibujar(); }
});
async function pintar() {
  // Las rutinas primero: así los hábitos y los ejercicios pueden decir en cuál están.
  const todas = await centro.leer("nodos:rutina");
  todos = await centro.leer("nodos:habito");
  ejercicios = await centro.leer("nodos:ejercicio");
  marcas = await centro.leer("registros:habito", DESDE());
  medidas = await centro.leer("registros:medida", DESDE());
  for (const k of [...puestos.keys()]) if (!hechos.has(k)) puestos.delete(k); // lo guardado puede haber cambiado
  const conHabitos = new Set(todos.map((h) => h.en));
  rutinas = todas.filter((r) => !conHabitos.has(r.ref));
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
