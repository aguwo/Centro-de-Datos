// El ojo de Martita (su logo en asistente.js): la pupila sigue al mouse (o al dedo), pestañea de vez en cuando y
// cuando la tocan, y tiene emociones, que se ven en el atributo data-animo del dibujo (estilos.css, «El ojo de Martita»):
//   sorprendida  la tocaste: la pupila se agranda un momento
//   contenta     la tocaste varias veces seguidas, o te acaba de responder: el ojo se cierra en un arco feliz
//   pensando     mientras prepara la respuesta (#martita.pensando): mira hacia arriba y el iris gira
//   dormida      nadie mueve el mouse hace un rato: el párpado medio cerrado y las luces bajas
// Y acciones propias: si no te mueves, mira para el lado de vez en cuando. Con «reducir movimiento», se queda quieta.
// Todo corre en el navegador; no guarda nada.
const OJOS = 'svg.logo-asistente[data-logo="martita"]';
const LEJOS = 2.4;            // cuánto se corre la pupila, en unidades del dibujo (24 de ancho)
const DORMIR = 60_000;        // sin mover nada, se duerme
const quieta = matchMedia("(prefers-reduced-motion: reduce)");
let despierto = false, puntero = null, ultimoMovimiento = Date.now(), cuadro = 0, mirarA = null, animo = "", hastaAnimo = 0;
let toques = [], pensaba = false;

const azar = (a, b) => a + Math.random() * (b - a);
const ojos = () => [...document.querySelectorAll(OJOS)];

// Pone la emoción a todos los ojos; con ms, vuelve sola a la normal.
function sentir(nuevo, ms = 0) {
  animo = nuevo;
  hastaAnimo = ms ? Date.now() + ms : 0;
  for (const o of ojos()) if (nuevo) o.dataset.animo = nuevo; else delete o.dataset.animo;
  if (ms) setTimeout(() => { if (hastaAnimo && Date.now() >= hastaAnimo) sentir(pensaba ? "pensando" : ""); }, ms + 20);
  pedirCuadro();
}

function pestanear(doble = Math.random() < .2) {
  if (quieta.matches || animo === "dormida") return;
  for (const o of ojos()) {
    const p = o.querySelector(".parpado");
    p?.classList.remove("cierra");
    void p?.getBoundingClientRect(); // para que la animación parta de nuevo
    p?.classList.add("cierra");
  }
  if (doble) setTimeout(() => pestanear(false), 260);
}

// Hacia dónde mira cada ojo: al puntero, a un lado si está distraída, arriba si piensa.
function mirar() {
  cuadro = 0;
  const medidos = ojos().map((o) => [o.querySelector(".mirada"), o.getBoundingClientRect()]); // primero leer, después escribir
  for (const [m, r] of medidos) {
    if (!m || !r.width) continue;
    let dx = 0, dy = 0;
    if (quieta.matches) { /* al centro */ }
    else if (animo === "pensando") [dx, dy] = [-1.2, -1.5];
    else if (animo === "dormida") [dx, dy] = [0, .8];
    else if (mirarA) [dx, dy] = mirarA;
    else if (puntero) {
      const vx = puntero.x - (r.left + r.width / 2), vy = puntero.y - (r.top + r.height / 2), d = Math.hypot(vx, vy);
      const k = d < 1 ? 0 : (Math.min(d, 160) / 160) * LEJOS / d; // cerca mira poquito; lejos, hasta el borde
      [dx, dy] = [vx * k, vy * k];
    }
    m.style.transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`;
  }
}
const pedirCuadro = () => { cuadro ||= requestAnimationFrame(mirar); };

function moverse(e) {
  puntero = { x: e.clientX, y: e.clientY };
  ultimoMovimiento = Date.now();
  mirarA = null;
  if (animo === "dormida") { sentir(""); pestanear(true); }
  pedirCuadro();
}

// Tocarla: pestañea y se sorprende; tres toques seguidos, se pone contenta.
function tocar(e) {
  if (!e.target.closest?.(OJOS) && !e.target.closest?.("button.martita, .chat-cara, .chat-hola, .asis-previa")) return;
  const ahora = Date.now();
  toques = [...toques.filter((t) => ahora - t < 1500), ahora];
  pestanear(false);
  if (animo === "pensando") return;
  if (toques.length >= 3) { toques = []; sentir("contenta", 1800); } else sentir("sorprendida", 700);
}

// Cada tanto: pestañear, mirar a un lado si no te mueves, o dormirse.
function vivir() {
  setTimeout(vivir, azar(2500, 6500));
  if (!ojos().length || document.hidden) return;
  const quieto = Date.now() - ultimoMovimiento;
  if (quieto > DORMIR && !animo && !document.querySelector(".dock .martita.con-avisos")) return sentir("dormida"); // con avisos no se duerme
  pestanear();
  if (quieto > 4000 && !animo && !quieta.matches && Math.random() < .4) {
    mirarA = [azar(-1.6, 1.6), azar(-1.2, 1.2)];
    pedirCuadro();
    setTimeout(() => { mirarA = null; pedirCuadro(); }, azar(900, 1800));
  }
}

// Pensando mientras espera la respuesta (martita.js le pone la clase al cajón); al terminar, contenta un momento.
function vigilarPensando() {
  const cajon = document.getElementById("martita");
  if (!cajon) return;
  const ver = () => {
    const ahora = cajon.classList.contains("pensando");
    if (ahora === pensaba) return;
    pensaba = ahora;
    sentir(ahora ? "pensando" : "contenta", ahora ? 0 : 1600);
  };
  new MutationObserver(ver).observe(cajon, { attributes: true, attributeFilter: ["class"] });
  ver();
}

// Se llama al dibujar un ojo (logoDe); solo la primera vez se pone a escuchar.
export function despertarOjos() {
  // El ojo nuevo (logoDe lo dibuja de nuevo a menudo), con la emoción y la mirada de ahora.
  queueMicrotask(() => {
    if (hastaAnimo && hastaAnimo <= Date.now()) sentir(pensaba ? "pensando" : "");
    else if (animo) sentir(animo, hastaAnimo ? hastaAnimo - Date.now() : 0);
    else pedirCuadro();
  });
  if (despierto) return;
  despierto = true;
  addEventListener("pointermove", moverse, { passive: true });
  addEventListener("pointerdown", (e) => { moverse(e); tocar(e); }, { passive: true });
  addEventListener("animationend", (e) => e.target.classList?.contains("parpado") && e.target.classList.remove("cierra"));
  quieta.addEventListener?.("change", pedirCuadro);
  setTimeout(vivir, azar(1500, 4000));
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", vigilarPensando, { once: true }); else vigilarPensando();
}
