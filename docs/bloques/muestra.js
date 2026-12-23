// Muestra visual (paso 317): un refugio de montaña inventado que usa todo lo que la caja deja dibujar. Sirve para probar un
// teléfono: sombra, desenfoque, animación, imagen, letra propia, dibujo libre y un botón que cambia una sola parte.
const HORAS = [["Ahora", 4, "Viento suave del sur", 9], ["Tarde", 7, "Despejado, buena luz", 5], ["Noche", -3, "Nieve ligera desde las 23", 14]];
let cual = 0, toques = 0;

const CSS = `
.refugio{position:relative;isolation:isolate;overflow:hidden;border-radius:var(--radio-l);color:#fff;background:#1a1c38;box-shadow:inset 0 0 0 1px #ffffff1f}
.foto{position:absolute;inset:0 0 auto;z-index:-1;width:100%;height:340px;object-fit:cover;object-position:70% 50%;-webkit-mask-image:linear-gradient(#000 62%,transparent);mask-image:linear-gradient(#000 62%,transparent);animation:acercar 24s ease-in-out infinite alternate}
.nieve{position:absolute;inset:0 0 auto;z-index:-1;height:340px;pointer-events:none}
.arriba{display:flex;justify-content:space-between;gap:var(--espacio-4);min-height:236px;padding:var(--espacio-5)}
h5{margin:0;font:400 clamp(30px,9vw,52px)/1.02 gloock,serif;letter-spacing:-.01em;text-wrap:balance;text-shadow:0 2px 18px #1a1c3899}
.arriba p{margin:var(--espacio-2) 0 0;text-shadow:0 1px 8px #1a1c38}
.reloj{flex:none;width:76px;height:76px;filter:drop-shadow(0 6px 12px #0006)}
.aguja{transform-origin:50px 50px;animation:girar 20s linear infinite}
.vidrio{display:grid;gap:var(--espacio-4);margin:0 var(--espacio-3) var(--espacio-3);padding:var(--espacio-4);border-radius:var(--radio-m);background:#ffffff24;-webkit-backdrop-filter:blur(18px) saturate(1.4);backdrop-filter:blur(18px) saturate(1.4);box-shadow:0 18px 40px -12px #0009,inset 0 1px 0 #ffffff59}
.dato{display:flex;align-items:center;gap:var(--espacio-3)}
.dato b{min-width:1.35em;font:400 46px/1 gloock,serif;font-variant-numeric:lining-nums}
.dato span{min-width:0}
.dato small{display:block;font-size:var(--letra-s);opacity:.85}
button{min-height:46px;padding:0 var(--espacio-5);border:0;border-radius:var(--pildora);background:#fff;color:#1a1c38;font-weight:600;cursor:pointer;box-shadow:0 6px 16px -4px #0008;transition:transform .16s ease-out,box-shadow .16s ease-out}
button:active{transform:scale(.97);box-shadow:0 2px 6px -2px #0008}
.nota{margin:var(--espacio-3) 0 0;color:var(--suave)}
@keyframes girar{to{transform:rotate(1turn)}}
@keyframes acercar{to{transform:scale(1.07)}}
@media(min-width:620px){.arriba{min-height:220px}.vidrio{grid-template-columns:1fr auto;align-items:center;margin:0 var(--espacio-5) var(--espacio-5)}}`;

function dibujar() {
  const [cuando, grados, cielo, viento] = HORAS[cual];
  centro.dibujar(`<section class="refugio">
    <img class="foto" src="archivo:cerros" alt="Cerros al atardecer">
    <canvas class="nieve" data-lienzo="nieve" aria-hidden="true"></canvas>
    <div class="arriba"><div><h5>Refugio Los Coigües</h5><p>1.840 metros, datos inventados</p></div>
      <svg class="reloj" viewBox="0 0 100 100" role="img" aria-label="Aguja que da una vuelta cada 20 segundos"><defs><linearGradient id="luz" x2="0" y2="1"><stop offset="0" stop-color="#ffe9c4"/><stop offset="1" stop-color="#f0a58a"/></linearGradient></defs>
        <circle cx="50" cy="50" r="44" fill="#1a1c3888" stroke="url(#luz)" stroke-width="4"/><g class="aguja"><path d="M50 14L56 50H44Z" fill="url(#luz)"/><circle cx="50" cy="50" r="7" fill="#fff"/></g></svg></div>
    <div class="vidrio"><div class="dato" aria-live="polite"><b>${grados}°</b><span>${cuando}: ${cielo}<small>Viento de ${viento} km/h</small></span></div>
      <button data-accion="siguiente">Ver otra hora</button></div>
  </section><p class="nota">Tocaste ${toques} ${toques === 1 ? "vez" : "veces"}. La aguja y la nieve tienen que seguir donde iban.</p>`, CSS);
}
centro.alTocar(() => { cual = (cual + 1) % HORAS.length; toques++; dibujar(); });

// La nieve: 90 copos en el lienzo, cada uno con su vaivén.
const copos = Array.from({ length: 90 }, (_, i) => ({ x: i * 97 % 100 / 100, y: i * 61 % 100 / 100, r: 0.8 + i % 5 * 0.55, v: 0.03 + i % 7 * 0.011 }));
centro.lienzo("nieve", (x, ancho, alto, s) => {
  for (const c of copos) {
    const y = (c.y + s * c.v) % 1;
    x.globalAlpha = 0.85 * Math.sin(Math.PI * y);
    x.fillStyle = "#fff";
    x.beginPath(); x.arc((c.x * ancho + Math.sin(s * 0.8 + c.x * 40) * 12 + ancho) % ancho, y * alto, c.r, 0, 7); x.fill();
  }
}, { animar: true });
dibujar();
