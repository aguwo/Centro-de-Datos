// «lo-importante», como bloque programado: lo que más pesa esta semana, lo que viene después y la semana siguiente. Antes loImportante, en semana.js.
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const PESADA = 4; // desde cuántas cosas de una vez la semana siguiente se avisa como pesada
const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const medio = (d) => Date.parse(d + "T12:00:00Z");
const nombreDia = (d) => DIAS[new Date(medio(d)).getUTCDay()];
const hhmm = (h) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;
const coma = (n) => String(n).replace(".", ",");
const cuando = (x) => [nombreDia(x.d) + " " + Number(x.d.slice(8)), x.ini === null ? "" : hhmm(x.ini), x.peso ? `vale ${coma(x.peso)}%` : ""].filter(Boolean).join(" · ");
const CSS = `
.franja{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr) minmax(0,1fr);gap:14px;padding:2px 2px 8px}
.tarjeta-semana{display:flex;align-items:center;gap:16px;padding:14px 18px;border-radius:var(--radio);text-align:left;font:inherit;color:inherit;letter-spacing:inherit;
  background:var(--vidrio-fuerte);border:1px solid var(--borde);box-shadow:var(--borde-luz),var(--sombra);min-width:0}
button.tarjeta-semana{cursor:pointer;transition:transform var(--rapido)}
@media (hover:hover){button.tarjeta-semana:hover{transform:translateY(-2px)}}
.texto{display:flex;flex-direction:column;gap:2px;min-width:0}
.texto small{font-size:var(--letra-xs);font-weight:600;letter-spacing:var(--interletra-rotulo);text-transform:uppercase;color:var(--suave)}
.texto b{font-size:var(--letra-l);font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;letter-spacing:var(--interletra-titulo)}
.texto span{font-size:var(--letra-s);color:var(--suave);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.principal:not(.tranquila){background:var(--c);border-color:transparent;color:var(--sobre-color)}
.principal:not(.tranquila) .texto small,.principal:not(.tranquila) .texto span{color:rgb(var(--sobre-color-rgb) / .75)}
.principal .texto b{font-size:var(--letra-xl)}
.aviso .texto small{color:var(--aviso)}
.cuenta-grande{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;width:68px;height:68px;border-radius:var(--radio-m);background:rgb(var(--sobre-color-rgb) / .12)}
.cuenta-grande b{font-size:var(--letra-3xl);font-weight:600;line-height:1;font-variant-numeric:tabular-nums;letter-spacing:var(--interletra-grande)}
.cuenta-grande small{font-size:var(--letra-xs);font-weight:600}
@media (width < 640px){.franja{grid-template-columns:minmax(0,1fr)}}`;

async function pintar() {
  const s = await centro.semana();
  const dias = (l) => l.flatMap((d) => d.cosas.filter((x) => x.unaVez).map((x) => ({ ...x, d: d.dia })));
  const enCuanto = (d) => { const f = Math.round((medio(d) - medio(s.hoy)) / 864e5); return f === 0 ? "hoy" : f === 1 ? "mañana" : f > 1 ? `en ${f} días` : f === -1 ? "ayer" : `hace ${-f} días`; };
  const lista = dias(s.dias).filter((x) => x.d >= s.hoy).sort((a, b) => b.peso - a.peso || a.d.localeCompare(b.d)), primero = lista[0];
  const despues = lista.slice(1).sort((a, b) => a.d.localeCompare(b.d) || (a.ini ?? 0) - (b.ini ?? 0))[0];
  const siguiente = dias(s.siguiente).filter((x) => x.d >= s.hoy), mayor = [...siguiente].sort((a, b) => b.peso - a.peso)[0];
  const tarjeta = (clase, x, adelante, etiqueta, titulo, detalle) => {
    const color = x && clase.includes("principal") ? ` style="--c:${limpio(x.color)}"` : "";
    const adentro = `${adelante}<span class="texto"><small>${etiqueta}</small><b>${limpio(titulo)}</b><span>${limpio(detalle)}</span></span>`;
    return x ? `<button type="button" class="tarjeta-semana ${clase}" data-cosa="${x.ref}" data-formulario="panel:${x.ref}"${color}>${adentro}</button>` : `<div class="tarjeta-semana ${clase}">${adentro}</div>`;
  };
  const faltan = primero && Math.max(0, Math.round((medio(primero.d) - medio(s.hoy)) / 864e5));
  const principal = primero
    ? tarjeta("principal", primero, `<span class="cuenta-grande"><b>${faltan}</b><small>${faltan === 1 ? "día" : "días"}</small></span>`, "Lo más importante", primero.titulo, [primero.dentro, cuando(primero)].filter(Boolean).join(" · "))
    : tarjeta("principal tranquila", null, "", "Lo más importante", "Nada de una vez esta semana", "Sin evaluaciones ni eventos especiales");
  const pesada = siguiente.length >= PESADA;
  centro.dibujar(`<div class="franja">${principal}${despues ? tarjeta("", despues, "", "Después", despues.titulo, `${cuando(despues)} · ${enCuanto(despues.d)}`) : tarjeta("", null, "", "Después", "Nada más", "No hay otra cosa de una vez")}${
    tarjeta(pesada ? "aviso" : "", mayor, "", pesada ? "Ojo: la próxima viene pesada" : "La semana siguiente", siguiente.length ? `${siguiente.length} ${siguiente.length === 1 ? "cosa" : "cosas"} de una vez` : "Sin nada de una vez",
      mayor ? `${mayor.titulo}${mayor.peso ? " vale " + coma(mayor.peso) + "%" : ""} · ${nombreDia(mayor.d)} ${Number(mayor.d.slice(8))}` : "")}</div>`, CSS);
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
      centro.dibujar(`<p>Cargando…</p>`);
      await new Promise((ok) => setTimeout(ok, 8000));
      falta = true;
    }
  }
  pintando = false;
}
centro.alCambiar(repintar);
await repintar();
