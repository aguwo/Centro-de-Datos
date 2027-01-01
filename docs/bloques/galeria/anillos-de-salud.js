// «Anillos de salud» de Salud hoy, como bloque programado (antes anillosSalud, en salud.js, que sigue ahí).
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const hoyTexto = () => new Date().toLocaleDateString("sv-SE");
const sumarDias = (t, n) => { const d = new Date(t + "T12:00:00"); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv-SE"); };
const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
// Las ventanas de Salud miran las últimas 14 semanas: aquí se lee lo mismo, así las cifras y las rachas calzan.
const DESDE = () => ({ desde: sumarDias(hoyTexto(), -97) });
const numero = (x, dec = 0) => Number(x).toLocaleString("es-CL", { maximumFractionDigits: dec });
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
let cosas = new Map(), comidas = [], metas = null;
// Las mismas cuentas que js/salud.js: los gramos (por porciones, con el peso de la porción) y lo que aporta cada cosa.
const gramos = (r, a) => (/porci|unidad/i.test(r.unidad ?? "") ? Number(r.valor) * (a.props?.porcion_g ?? 100) : Number(r.valor));
const comidasDe = (d) => comidas.filter((r) => r.dia === d).map((r) => {
  const a = cosas.get(r.ref), p = a?.props ?? {}, g = a ? gramos(r, a) : 0, x = g / 100;
  return { r, a, g, momento: r.momento ?? null,
    kcal: x * (p.kcal_100g ?? 0), proteina: x * (p.prot_100g ?? 0), carbos: x * (p.carb_100g ?? 0), grasa: x * (p.grasa_100g ?? 0) };
});
function sumar(lista) {
  const t = { kcal: 0, proteina: 0, carbos: 0, grasa: 0, cuantas: lista.length };
  for (const x of lista) for (const k of ["kcal", "proteina", "carbos", "grasa"]) t[k] += x[k];
  return t;
}
const comidaDe = (d) => sumar(comidasDe(d));
const CSS = `
html,body,#bloque{height:100%}
.todo{height:100%;display:flex;flex-direction:column;justify-content:center}
b{font-weight:600}
.anillos-salud{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:20px 12px;padding:6px 0}
.anillo-salud{--c:light-dark(var(--color),color-mix(in oklch,var(--color) 55%,#fff));display:grid;justify-items:center;gap:4px;text-align:center}
.anillo-kcal{position:relative;width:168px;height:168px;margin-bottom:8px;display:grid;place-items:center;align-content:center}
.anillo-kcal>svg{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg)}
.anillo-kcal circle{fill:none;stroke-width:11;stroke-linecap:round}
.anillo-kcal .pista{stroke:color-mix(in srgb,var(--c) 16%,transparent)}
.anillo-kcal .lleno{stroke:var(--c)}
.anillo-kcal b{font-size:var(--letra-3xl);line-height:1.05;font-variant-numeric:tabular-nums;letter-spacing:var(--interletra-grande)}
.anillo-kcal small{color:var(--suave);font-size:var(--letra-xs)}
.anillo-salud>b{font-size:var(--letra-l);color:var(--c);letter-spacing:var(--interletra-titulo)}
.anillo-salud>small{color:var(--suave);font-size:var(--letra-s)}`;
let habitos = [], objetivo = null, medidas = [];
const uno = (color, nombre, frac, grande, chico, frase) => `<div class="anillo-salud" style="--color:${color}"><div class="anillo-kcal"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" pathLength="100" class="pista"/>${frac > 0 ? `<circle cx="60" cy="60" r="50" pathLength="100" class="lleno" stroke-dasharray="${Math.min(1, frac) * 100} 100"/>` : ""}</svg><b>${limpio(grande)}</b><small>${chico}</small></div><b>${nombre}</b><small>${limpio(frase)}</small></div>`;
function dibujar() {
  const hoy = hoyTexto(), comida = comidaDe(hoy), quedan = Math.round(metas.kcal - comida.kcal);
  const deHoy = habitos.filter((h) => seccionDe(h) === "habitos" && tocaEl(h, hoy));
  const hechos = deHoy.filter((h) => marcasDe(h, hoy).length >= vecesDe(h)).length, faltan = deHoy.length - hechos;
  const entrenos = habitos.filter((h) => seccionDe(h) === "ejercicio"), tocaEntrenar = (d) => entrenos.some((x) => tocaEl(x, d));
  const marcados = diasMarcados(entrenos), delMes = [...marcados].filter((d) => d >= hoy.slice(0, 8) + "01" && d <= hoy).length;
  let tocaban = 0, prox = null;
  for (let d = hoy.slice(0, 8) + "01"; d <= hoy; d = sumarDias(d, 1)) if (tocaEntrenar(d)) tocaban++;
  const hechoHoy = marcas.some((r) => r.dia === hoy && entrenos.some((x) => x.ref === r.ref));
  for (let d = hechoHoy ? sumarDias(hoy, 1) : hoy, i = 0; i < 14 && !prox; i++, d = sumarDias(d, 1)) if (tocaEntrenar(d)) prox = d;
  const en = prox && diasEntre(hoy, prox), hora = horaDe(entrenos[0]);
  const entreno = (!prox ? "Sin días de entreno" : en === 0 ? "Entrenas hoy" : en === 1 ? "Entrenas mañana" : "Próximo: " + diaCorto(prox)) + (prox && hora ? " · " + hora : "");
  let peso = "";
  if (objetivo) {
    const ultima = [...medidas].sort((a, b) => (a.fecha < b.fecha ? -1 : 1)).at(-1);
    const ahora = Number(ultima ? ultima.valor : objetivo.props.actual ?? objetivo.props.inicio);
    const { inicio = ahora, meta } = objetivo.props, frac = Math.max(0, Math.min(1, (ahora - inicio) / ((meta - inicio) || 1)));
    peso = uno("#2563eb", "Peso", frac, numero(ahora, 1), "kg", `${Math.round(frac * 100)}% hacia ${numero(meta, 1)} kg`);
  }
  centro.dibujar(`<div class="todo"><div class="anillos-salud">${uno("#2f7a4c", "Dieta", comida.kcal / (metas.kcal || 1), numero(comida.kcal), "kcal", quedan >= 0 ? `Te quedan ${numero(quedan)} de ${numero(metas.kcal)}` : `Te pasaste por ${numero(-quedan)}`)}${
    uno("#7c3aed", "Hábitos", deHoy.length ? hechos / deHoy.length : 0, `${hechos}/${deHoy.length}`, "hechos", faltan > 0 ? `Te ${faltan === 1 ? "falta" : "faltan"} ${faltan} hoy` : deHoy.length ? `${hechos} de ${deHoy.length} hechos` : "Nada para hoy")}${
    uno("#2563eb", "Ejercicio", tocaban ? delMes / tocaban : 0, `${delMes}/${tocaban}`, "este mes", entreno)}${peso}</div></div>`, CSS);
}
async function pintar() {
  const hoy = hoyTexto();
  ({ metas } = await centro.dieta());
  cosas = new Map([...(await centro.leer("nodos:alimento")), ...(await centro.leer("nodos:receta"))].map((n) => [n.ref, n]));
  comidas = await centro.leer("registros:comida", { desde: hoy, hasta: hoy });
  habitos = await centro.leer("nodos:habito");
  marcas = await centro.leer("registros:habito", DESDE());
  objetivo = (await centro.leer("nodos:objetivo")).find((n) => n.estado !== "Hecho" && n.props?.unidad === "kg" && typeof n.props?.meta === "number") ?? null;
  medidas = objetivo ? (await centro.leer("registros:medida")).filter((r) => r.ref === objetivo.ref) : [];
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
