// «El tiempo» de Hoy, como bloque programado (antes elTiempo, en hoy.js, que sigue ahí). El pronóstico lo trae la web.
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const TRAZOS = {
  sol: '<path d="M12 2c.41 0 .75.34.75.75v1.5a.75.75 0 0 1-1.5 0v-1.5c0-.41.34-.75.75-.75m5 10a5 5 0 1 1-10 0 5 5 0 0 1 10 0m4.25.75a.75.75 0 0 0 0-1.5h-1.5a.75.75 0 0 0 0 1.5zM12 19c.41 0 .75.34.75.75v1.5a.75.75 0 0 1-1.5 0v-1.5c0-.41.34-.75.75-.75m-7.75-6.25a.75.75 0 0 0 0-1.5h-1.5a.75.75 0 0 0 0 1.5zm-.03-8.53c.3-.3.77-.3 1.06 0l1.5 1.5a.75.75 0 0 1-1.06 1.06l-1.5-1.5a.75.75 0 0 1 0-1.06m1.06 15.56a.75.75 0 1 1-1.06-1.06l1.5-1.5a.75.75 0 1 1 1.06 1.06zm14.5-15.56a.75.75 0 0 0-1.06 0l-1.5 1.5a.75.75 0 0 0 1.06 1.06l1.5-1.5c.3-.3.3-.77 0-1.06m-1.06 15.56a.75.75 0 1 0 1.06-1.06l-1.5-1.5a.75.75 0 1 0-1.06 1.06z"/>',
  "sol-nube": '<path d="M13 8c3.17 0 4.97 2.1 5.23 4.64h.08a3.69 3.69 0 1 1 0 7.36H7.69a3.69 3.69 0 1 1 0-7.36h.08A4.95 4.95 0 0 1 13 8m-8.63 4.16c.14.35 0 .75-.32.94l-.09.04-.92.39a.75.75 0 0 1-.67-1.34l.1-.05.92-.38c.38-.16.82.02.98.4m6.48-4.83-.17.06c-1.78.63-3.06 2-3.61 3.82l-.07.25-.06.24-.2.04q-.92.19-1.68.71l-.23-.47a3.94 3.94 0 0 1 6.02-4.65m-7.9.03.1.04.92.38A.75.75 0 0 1 3.5 9.2l-.1-.04-.93-.38a.75.75 0 0 1 .47-1.42m3.8-2.99.05.1.39.92a.75.75 0 0 1-1.35.67l-.04-.1-.38-.92a.75.75 0 0 1 1.34-.67m4.36-.31c.35.14.53.52.44.87l-.03.1-.39.93a.75.75 0 0 1-1.42-.47l.04-.1.38-.93c.16-.38.6-.56.98-.4"/>',
  "nube": '<path d="M13 7c3.17 0 4.97 2.1 5.23 4.64h.08a3.69 3.69 0 1 1 0 7.36H7.69a3.69 3.69 0 1 1 0-7.36h.08A4.95 4.95 0 0 1 13 7m-3-3c1.62 0 3.05.82 3.9 2.06a8 8 0 0 0-.9-.05c-3 0-5.17 1.68-5.94 4.21l-.06.24-.06.24-.2.04a4.7 4.7 0 0 0-3.46 3.04A3.28 3.28 0 0 1 5.1 7.9h.25A4.7 4.7 0 0 1 10 4"/>',
  "lluvia": '<path d="M12 4c3.17 0 4.97 2.1 5.23 4.63h.08a3.69 3.69 0 1 1 0 7.37h-.59l-1.58 2.63a.75.75 0 0 1-1.34-.66l.04-.09L15 16h-2.13l-1.59 2.63a.75.75 0 0 1-1.34-.66l.04-.09L11.12 16H9L7.4 18.63a.75.75 0 0 1-1.35-.66l.05-.09L7.26 16h-.57a3.69 3.69 0 1 1 0-7.37h.08A4.95 4.95 0 0 1 12 4"/>',
  "nieve": '<path d="M9.75 18.15a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5m4.5 0a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5m-6.75-1a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5m4.5 0a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5m4.5 0a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5M12 4c3.17 0 4.97 2.1 5.23 4.63h.08a3.69 3.69 0 1 1 0 7.37H6.69a3.69 3.69 0 1 1 0-7.37h.08A4.95 4.95 0 0 1 12 4"/>',
};
const CSS = `
.clima-ahora,.clima-horas,.consejo{letter-spacing:var(--interletra-texto)}
b{font-weight:600}
.clima-ahora{display:flex;align-items:center;gap:14px}
.clima-ahora .icono{width:42px;height:42px;flex:none;fill:currentColor;color:var(--aviso)}
.clima-ahora b{display:block;font-variant-numeric:tabular-nums;font-size:var(--letra-3xl);line-height:1.1;letter-spacing:var(--interletra-grande)}
.clima-ahora span{color:var(--suave)}
.clima-ahora dl{display:grid;grid-template-columns:auto 1fr;gap:0 10px;margin:0 0 0 auto;font-size:var(--letra-s)}
dt{color:var(--suave)}
dd{margin:0}
.clima-horas{list-style:none;margin:12px 0 0;padding:0;display:flex;justify-content:space-between;text-align:center;font-size:var(--letra-s);font-variant-numeric:tabular-nums}
.clima-horas span{display:block;color:var(--suave)}
.consejo{margin:12px 0 0;padding:9px 12px;border-radius:var(--radio-s);font-size:var(--letra-s);background:color-mix(in srgb,var(--acento) 8%,transparent);text-wrap:pretty}
.vacio{margin:0;color:var(--suave);font-size:var(--letra-s)}`;
async function pintar() {
  let p;
  try { p = await centro.clima(); } catch (e) { return centro.dibujar(`<p class="vacio">${/permiso/.test(e.message) ? "El tiempo solo funciona en tus propios bloques." : "No pude traer el clima. Lo intento de nuevo en un rato."}</p>`, CSS); }
  centro.dibujar(`<div class="clima-ahora"><svg class="icono" viewBox="0 0 24 24" aria-hidden="true">${TRAZOS[p.dibujo] ?? ""}</svg><div><b>${p.ahora}°</b><span>${limpio(p.texto)}</span></div><dl><dt>Máx</dt><dd>${p.max}°</dd><dt>Mín</dt><dd>${p.min}°</dd><dt>Lluvia</dt><dd>${p.lluvia} %</dd></dl></div>${
    p.horas.length ? `<ol class="clima-horas">${p.horas.map((x) => `<li><span>${x.h}:00</span><b>${x.t}°</b></li>`).join("")}</ol>` : ""}<p class="consejo">${limpio(p.consejo)}</p>`, CSS);
}
centro.alCambiar(pintar);
// Cada tanto, para que las horas no queden atrás (la web guarda el pronóstico media hora).
setInterval(pintar, 5 * 60_000);
await pintar();
