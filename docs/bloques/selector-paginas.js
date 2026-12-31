// El selector de las pestañas y subpáginas: una tarjeta por página, con su dato y su anillo. El fondo viaja a la elegida, que es
// la única con color. Con varias se reparten en filas parejas, sin apretarse.
const limpio = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const GAP = 14, MINIMO = 220, GAP_CELULAR = 8, MINIMO_CELULAR = 100;
// Cuántas por fila según el ancho: lo que cabe sin apretar, y las filas parejas (4 en dos de 2, no 3 y 1).
const porFila = (n, caben) => Math.ceil(n / Math.ceil(n / caben));
function repartos(n) {
  const van = [], sumar = (caben, minimo, gap, desde, hasta) => van.push([porFila(n, caben), Math.max(desde, caben * minimo + (caben - 1) * gap), hasta]);
  for (let k = 1; k <= n; k++) sumar(k, MINIMO_CELULAR, GAP_CELULAR, 0, 668);
  for (let k = 1; k <= n; k++) if (k === n || (k + 1) * MINIMO + k * GAP > 669) sumar(k, MINIMO, GAP, 669);
  return van;
}
const CSS = `
.selector{margin:8px var(--aire,12px) 44px;position:relative;display:grid;grid-template-columns:repeat(var(--cols),minmax(0,1fr));grid-auto-rows:1fr;min-height:var(--alto-bloque,0px);gap:var(--g);--g:${GAP}px;--cols:1;--filas:1;--x:0;--y:0}
.fondo,.tarjeta{border-radius:calc(var(--radio) + 2px)}
.fondo{position:absolute;top:0;left:0;z-index:0;pointer-events:none;width:calc((100% - (var(--cols) - 1)*var(--g))/var(--cols));height:calc((100% - (var(--filas) - 1)*var(--g))/var(--filas));
transform:translate(calc(var(--x)*(100% + var(--g))),calc(var(--y)*(100% + var(--g))));background:color-mix(in srgb,var(--c) 16%,var(--vidrio));backdrop-filter:blur(var(--desenfoque)) saturate(170%);
border:1.5px solid color-mix(in srgb,var(--c) 55%,transparent);box-shadow:var(--borde-luz),var(--sombra-l);
transition:transform var(--lento) var(--curva),width var(--lento) var(--curva),background-color var(--lento),border-color var(--lento),box-shadow var(--lento)}
.tarjeta{position:relative;z-index:1;overflow:hidden;display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:14px;padding:16px 18px;min-height:min(92px,var(--alto-bloque,92px));text-align:left;border:1px solid var(--borde);
background:var(--vidrio);backdrop-filter:blur(var(--desenfoque)) saturate(170%);color:var(--texto);font:inherit;cursor:pointer;box-shadow:var(--borde-luz);
transition:transform var(--pausado) var(--curva),background-color var(--pausado),border-color var(--pausado),box-shadow var(--pausado)}
@media (hover:hover){.tarjeta:hover{transform:translateY(-2px);box-shadow:var(--borde-luz),var(--sombra-l)}}
.tarjeta:focus-visible{outline:2px solid var(--c);outline-offset:3px}
.icono{fill:currentColor}
.insignia{width:46px;height:46px;border-radius:var(--radio-m);display:grid;place-items:center;background:color-mix(in srgb,var(--texto) 8%,transparent);color:var(--suave);transition:transform var(--lento) var(--curva),background-color var(--pausado)}
.insignia .icono{width:24px;height:24px}
.texto{display:grid;gap:1px;min-width:0}
.texto b{font-weight:600;font-size:var(--letra-l);letter-spacing:var(--interletra-titulo);overflow:hidden;text-overflow:ellipsis}
.dato{font-size:var(--letra-m);font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.texto small{color:var(--suave);font-size:var(--letra-xs);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.anillo{position:relative;display:grid;place-items:center;width:48px;height:48px}
.anillo svg{position:absolute;inset:0;transform:rotate(-90deg)}
.anillo circle{fill:none;stroke-width:4;stroke:var(--linea)}
.anillo .lleno{stroke:var(--suave);stroke-linecap:round}
.anillo b{font-size:var(--letra-2xs);font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.agua{position:absolute;right:-18px;bottom:-30px;color:var(--c);opacity:0;transform:rotate(-14deg);pointer-events:none;transition:opacity var(--lento),transform var(--lento) var(--curva)}
.agua .icono{width:120px;height:120px}
.tarjeta[aria-selected=true]{background:transparent;border-color:transparent;backdrop-filter:none}
.tarjeta[aria-selected=true] .insignia{background:var(--c);color:var(--blanco);transform:scale(1.06) rotate(-4deg)}
.tarjeta[aria-selected=true] .lleno{stroke:var(--c)}
.tarjeta[aria-selected=true] .agua{opacity:.16;transform:rotate(-6deg) scale(1.1)}
@media (max-width:668px){
.selector{--g:${GAP_CELULAR}px}
.tarjeta{grid-template-columns:minmax(0,1fr);justify-items:center;text-align:center;gap:6px;padding:12px 6px;min-height:0}
.insignia{width:38px;height:38px}
.texto{max-width:100%}
.texto b{font-weight:600;font-size:var(--letra-m)}
.dato{font-size:var(--letra-xs)}
.texto small,.anillo{display:none}
}`;
async function pintar() {
  const { paginas, iconos } = await centro.paginas(), n = paginas.length, i = Math.max(0, paginas.findIndex((p) => p.aqui));
  const ico = (p) => `<svg class="icono" viewBox="0 0 24 24" aria-hidden="true">${iconos[p.icono] ?? ""}</svg>`, color = (p) => `--c:${limpio(p.color ?? "var(--acento)")}`;
  const anillo = (a) => { const pct = Math.round(Math.max(0, Math.min(1, a)) * 100);
    return `<span class="anillo"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18"/>${pct ? `<circle class="lleno" cx="22" cy="22" r="18" pathLength="100" stroke-dasharray="100" stroke-dashoffset="${100 - pct}"/>` : ""}</svg><b>${pct}%</b></span>`; };
  // Dónde va el fondo con cada reparto posible: el ancho elige cuál vale.
  const donde = Array.from({ length: n }, (_, k) => `--x${k + 1}:${i % (k + 1)};--y${k + 1}:${Math.floor(i / (k + 1))}`).join(";");
  const anchos = repartos(n).map(([c, desde, hasta]) => `@media (min-width:${desde + 24}px)${hasta ? ` and (max-width:${hasta}px)` : ""}{.selector{--cols:${c};--filas:${Math.ceil(n / c)};--x:var(--x${c});--y:var(--y${c})}}`).join("\n");
  centro.dibujar(`<div class="selector" role="tablist" aria-label="Subpáginas" style="${donde}"><span class="fondo" data-clave="fondo" aria-hidden="true" style="${color(paginas[i] ?? {})}"></span>${
    paginas.map((p) => `<button class="tarjeta" role="tab" data-clave="${p.ref}" data-formulario="ir:${p.ref}" aria-selected="${p.aqui}" tabindex="${p.aqui ? 0 : -1}" style="${color(p)}"><span class="agua" aria-hidden="true">${ico(p)}</span><span class="insignia">${ico(p)}</span><span class="texto"><b>${limpio(p.nombre)}</b><span class="dato">${limpio(p.dato)}</span><small>${limpio(p.detalle)}</small></span>${p.avance === null ? "" : anillo(p.avance)}</button>`).join("")}</div>`, CSS + "\n" + anchos);
}
centro.alCambiar(() => pintar().catch(() => {}));
await pintar();
