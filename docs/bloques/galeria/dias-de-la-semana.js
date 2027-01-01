// «dias», como bloque programado: una columna por día, con lo de una vez, el horario y las tareas. Antes diasDeLaSemana, en semana.js.
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const LLENO = 8; // horas ocupadas con que un día se ve lleno
const PESA = 10; // desde qué ponderación (%) algo de una vez marca su día como pesado
const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];
const nombreDia = (d) => DIAS[new Date(d + "T12:00:00Z").getUTCDay()];
const num = (d) => Number(d.slice(8));
const hhmm = (h) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;
const coma = (n) => String(n).replace(".", ",");
const CSS = `
.barra{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 12px}
.mover-semana{display:inline-flex;gap:4px}
.mover-semana button{min-height:var(--alto-control);padding:6px 12px;border:1px solid var(--borde);border-radius:var(--pildora);background:var(--vidrio-fuerte);font:inherit;color:inherit;cursor:pointer}
.mover-semana button[aria-pressed="true"]{background:var(--acento-fondo);border-color:var(--acento-fondo);color:var(--sobre-acento)}
.pastilla{display:inline-flex;align-items:center;gap:7px;padding:6px 12px;border-radius:var(--pildora);font-size:var(--letra-s);font-weight:500;background:var(--vidrio-fuerte);border:1px solid var(--borde);box-shadow:var(--borde-luz),var(--sombra)}
.pastilla svg{width:15px;height:15px;fill:currentColor;color:var(--suave)}
.pastilla.alerta,.pastilla.alerta svg{color:var(--alerta)}
.dias-semana{display:grid;grid-template-columns:repeat(5,minmax(0,1fr)) minmax(0,.75fr);gap:10px;min-height:0}
.finde{display:flex;flex-direction:column;gap:10px;min-height:0}
.finde>.dia-semana{flex:1}
.llena{height:100%}
.dia-semana{display:flex;flex-direction:column;gap:7px;padding:12px;border-radius:var(--radio);min-width:0;min-height:0;overflow-y:auto;scrollbar-width:thin;
  background:var(--vidrio);backdrop-filter:blur(var(--desenfoque)) saturate(170%);-webkit-backdrop-filter:blur(var(--desenfoque)) saturate(170%);border:1px solid var(--borde);box-shadow:var(--borde-luz)}
.es-hoy{background:var(--vidrio-fuerte);border-color:color-mix(in srgb,var(--acento) 55%,transparent)}
.pasado>*{opacity:.55}
.cabeza{display:flex;align-items:baseline;justify-content:space-between}
.cabeza span{font-size:var(--letra-xs);letter-spacing:var(--interletra-rotulo);text-transform:uppercase;color:var(--suave)}
.cabeza b{font-size:var(--letra-2xl);font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:var(--interletra-grande)}
.es-hoy .cabeza b{color:var(--acento)}
h4{margin:4px 0 0;font-size:var(--letra-2xs);font-weight:600;letter-spacing:var(--interletra-rotulo);text-transform:uppercase;color:var(--suave)}
.vacio{margin:0;color:var(--suave);font-size:var(--letra-s)}
.carga{display:block;flex:none;height:4px;border-radius:var(--radio-2xs);background:var(--linea);overflow:hidden}
.carga>i{display:block;height:100%;border-radius:var(--radio-2xs);background:var(--suave);opacity:.7}
.carga.pesada>i{background:var(--aviso);opacity:1}
.unico,.fijo{font:inherit;letter-spacing:inherit;text-align:left;line-height:1.3;border:0;cursor:pointer}
.unico{display:flex;flex-direction:column;gap:1px;padding:8px 10px;border-radius:var(--radio-s);background:var(--c);color:var(--sobre-color)}
.unico b{font-size:var(--letra-s);font-weight:600}
.unico small{font-size:var(--letra-xs);opacity:.8}
.fijo{display:flex;gap:8px;align-items:flex-start;padding:0;background:none;color:inherit;font-size:var(--letra-s)}
.fijo>i{flex:none;width:8px;height:8px;margin-top:4px;border-radius:50%;background:var(--c)}
.fijo small,.tarea-dia small{display:block;font-size:var(--letra-xs);color:var(--suave)}
.tarea-dia{display:flex;gap:8px;align-items:flex-start;padding:7px 8px;border-radius:var(--radio-s);background:var(--linea);font-size:var(--letra-s);line-height:1.3}
.casilla{min-height:0;appearance:none;flex:none;width:18px;height:18px;margin:1px 0 0;padding:0;border-radius:50%;border:1.5px solid var(--suave);background:none;cursor:pointer}
.casilla:disabled{opacity:.45;cursor:default}
.tarea-dia a{cursor:pointer}
@media (width < 640px){.dias-semana{grid-template-columns:minmax(0,1fr)}.dia-semana{overflow:visible}}`;

function columna(d, items, hoy, propia) {
  const unicos = items.filter((x) => x.unaVez), fijos = items.filter((x) => x.repite), tareas = items.filter((x) => x.tarea);
  const c = Math.min(1, items.reduce((s, x) => s + (x.ini === null ? 0.5 : x.fin - x.ini), 0) / LLENO);
  const pesado = unicos.some((x) => x.peso >= PESA);
  const de = (x) => `data-cosa="${x.ref}" data-dia="${d}"`;
  const unico = (x) => `<button type="button" class="unico" ${de(x)} data-formulario="panel:${x.ref}" style="--c:${limpio(x.color)}"><b>${limpio(x.titulo)}</b><small>${limpio([x.dentro, x.ini === null ? "" : hhmm(x.ini), x.peso ? coma(x.peso) + "%" : ""].filter(Boolean).join(" · "))}</small></button>`;
  // Sin el día entre paréntesis («(jueves)»), que ya se ve arriba de la columna: como sinLoQueYaSeVe en base.js.
  const DIA = /^(domingo|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado)$/i;
  const corto = (t) => t.replace(/\s*\(([^()]*)\)/g, (todo, x) => (x.split(/,|\s+y\s+/).map((p) => p.trim()).filter(Boolean).every((p) => DIA.test(p)) ? "" : todo)).trim();
  const fijo = (x) => `<button type="button" class="fijo" ${de(x)} data-formulario="panel:${x.ref}" style="--c:${limpio(x.color)}"><i></i><span>${limpio(corto(x.titulo).replace(/^Clase\s+/, ""))}<small>${x.ini === null ? "todo el día" : `${hhmm(x.ini)} – ${hhmm(x.fin)}`}</small></span></button>`;
  const tarea = (x) => {
    const hasta = x.hasta && x.hasta !== d ? "hasta " + nombreDia(x.hasta).toLowerCase() + " " + num(x.hasta) : "";
    // En una copia tuya no se puede marcar lo de un proyecto compartido: ahí la casilla queda apagada.
    return `<div class="tarea-dia" data-clave="${x.ref}" ${de(x)}><button type="button" class="casilla" data-formulario="hecha:${x.ref}" title="Marcar como hecha" aria-label="Marcar como hecha"${x.compartido && !propia ? " disabled" : ""}></button><span><a data-formulario="panel:${x.ref}">${limpio(x.titulo)}</a><small>${limpio([x.dentro, x.ini === null ? "" : hhmm(x.ini), hasta].filter(Boolean).join(" · "))}</small></span></div>`;
  };
  return `<div class="dia-semana${d === hoy ? " es-hoy" : ""}${d < hoy ? " pasado" : ""}"><div class="cabeza"><span>${nombreDia(d)}${d === hoy ? " · hoy" : ""}</span><b>${num(d)}</b></div>
<span class="carga${pesado ? " pesada" : ""}" title="Ocupado: ${Math.round(c * LLENO)} de ${LLENO} horas"><i style="width:${c * 100}%"></i></span>${unicos.map(unico).join("")}${
    fijos.length ? "<h4>Horario</h4>" + fijos.map(fijo).join("") : ""}${tareas.length ? "<h4>Tareas</h4>" + tareas.map(tarea).join("") : ""}${items.length ? "" : '<p class="vacio">Libre</p>'}</div>`;
}

// Arriba: ‹ Esta semana › para moverse y unas pastillas con la cuenta. En una ventana de la web la barra la dibuja ella.
function barra(s) {
  const lunes = (d) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); };
  const n = Math.round((Date.parse(s.desde) - Date.parse(lunes(s.hoy))) / 864e5), hasta = s.dias[6].dia;
  const nombre = n === 0 ? "Esta semana" : n === 7 ? "La semana siguiente" : n === -7 ? "La semana pasada" : "Semana del " + num(s.desde);
  const cosas = s.dias.flatMap((d) => d.cosas), evaluaciones = cosas.filter((x) => x.unaVez && x.peso).length, tareas = cosas.filter((x) => x.tarea).length;
  const pastilla = (i, texto, clase = "") => `<span class="pastilla ${clase}"><svg viewBox="0 0 24 24" aria-hidden="true">${s.iconos[i]}</svg>${texto}</span>`;
  return `<div class="barra"><span class="mover-semana"><button type="button" data-formulario="semana:-7" title="Semana anterior" aria-label="Semana anterior">‹</button><button type="button" data-formulario="semana:0" title="Volver a esta semana" aria-pressed="${n === 0}">${nombre}</button><button type="button" data-formulario="semana:7" title="Semana siguiente" aria-label="Semana siguiente">›</button></span>${
    pastilla("calendario", `${num(s.desde)} – ${num(hasta)} ${MES[Number(hasta.slice(5, 7)) - 1]}`)}${evaluaciones ? pastilla("certamen", `${evaluaciones} ${evaluaciones === 1 ? "evaluación" : "evaluaciones"}`) : ""}${
    tareas ? pastilla("si", `${tareas} ${tareas === 1 ? "tarea" : "tareas"}`) : ""}${s.atrasadas ? pastilla("alerta", `${s.atrasadas} ${s.atrasadas === 1 ? "atrasada" : "atrasadas"}`, "alerta") : ""}</div>`;
}

async function pintar() {
  const s = await centro.semana();
  // De lunes a viernes, una columna cada uno; el fin de semana comparte la última, uno encima del otro.
  const cols = s.dias.map((d) => columna(d.dia, d.cosas, s.hoy, !s.conBarra));
  centro.dibujar(`${s.conBarra ? barra(s) : ""}<div class="dias-semana${s.conBarra ? "" : " llena"}">${cols.slice(0, 5).join("")}<div class="finde">${cols.slice(5).join("")}</div></div>`, s.conBarra ? CSS : CSS + "\nhtml,body,#bloque{height:100%}");
}
let pintando = false, falta = false;
async function repintar() {
  falta = true;
  if (pintando) return;
  pintando = true;
  while (falta) {
    falta = false;
    try { await pintar(); } catch {
      centro.dibujar(`<p>Cargando…</p>`);
      await new Promise((ok) => setTimeout(ok, 8000));
      falta = true;
    }
  }
  pintando = false;
}
centro.alCambiar(repintar);
await repintar();
