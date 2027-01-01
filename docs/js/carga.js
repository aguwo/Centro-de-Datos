// Paso 238: las pantallas de carga (nota «Decisión 2026-12-07: pantallas de carga de la web»). Reemplazan a los
// esqueletos del paso 236 y al aviso «Cargando tu grafo…».
//   empezarSaludo(usuario)  al iniciar: el saludo sobre la foto desenfocada; al llegar los datos (evento «intentado»
//                           de base.js, bien o con error) se va hacia arriba y el escritorio aparece entero de una vez.
//   cargando(texto)         dentro de una ventana: el logo del asistente elegido, suelto (sin círculo de vidrio), que
//                           respira y lo cruza un brillo; texto opcional abajo (el chat: «Trayendo la conversación…»).
//   trasLaCarga(c, pintar)  pinta lo que llegó: al tiro, o cuando la carga c cumplió su mínimo.
//   revelar(cosas)          el revelado: fundido + escala .975→1 + desenfoque 4 px→0, 35 ms entre una y otra.
// Reglas de tiempo (las dos): nada antes de 300 ms (si llega antes no se ve nada de carga: lo hace el CSS con un
// retraso de --pausado); si apareció, se queda al menos 500 ms para no parpadear, y se quita apenas se cumplen: no hay
// esperas fijas. Con «reducir movimiento», solo fundidos y el logo quieto (estilos.css, «Paso 238»).
import { el, datos } from "./base.js";
import { asistente, logoDe } from "./asistente.js";
import { PIEZA, sinEnvolver } from "./vidrio.js";
import { bloques } from "./bloques-datos.js";

import { ESPERA, faltaPara, tocaSaludar, saludoDeLaHora, fechaDeHoy, primerNombre as primero } from "./carga-tiempos.js";
export { ESPERA, MINIMO, faltaPara, saludoDeLaHora, fechaDeHoy } from "./carga-tiempos.js";

export function trasLaCarga(c, pintar) {
  const falta = c?.isConnected ? faltaPara(c.desde) : 0;
  if (falta) setTimeout(pintar, falta); else pintar();
}

export function cargando(texto = "") {
  const { nombre, logo } = asistente();
  const c = el("div", { className: "cargando", role: "status", ariaLabel: texto || `${nombre} está trayendo esto…` },
    el("span", { className: "logo-carga" }, logoDe(logo, true)), texto ? el("p", { textContent: texto }) : "");
  c.desde = performance.now();
  return c;
}

// Hasta 5 escalones (35 ms cada uno): así el revelado completo dura ~0,3 s aunque haya muchas ventanas.
export function revelar(cosas) {
  [...cosas].forEach((x, i) => {
    x.style.setProperty("--i", Math.min(i, 4));
    x.classList.remove("revela");
    void x.offsetWidth; // vuelve a empezar la animación si ya la tenía
    x.classList.add("revela");
    const fin = (e) => { if (e.target === x) { x.classList.remove("revela"); x.removeEventListener("animationend", fin); } };
    x.addEventListener("animationend", fin);
  });
}
// Las ventanas que se ven en la pantalla, de arriba abajo y de izquierda a derecha. En una página, sus bloques. En Libreta no hay
// vidrio, y su revelado usa translate, que en los bloques libres es su lugar: ahí se anima la página entera.
function ventanasALaVista() {
  const alto = innerHeight, ancho = innerWidth;
  const libreta = document.documentElement.dataset.estilo === "libreta", todas = [...document.querySelectorAll("#app " + (libreta ? ".ventana" : `:is(${PIEZA})`))];
  return (libreta ? todas : sinEnvolver(todas.filter((v) => v.offsetWidth)))
    .map((v) => ({ v, r: v.getBoundingClientRect() }))
    .filter(({ r }) => r.width && r.bottom > 0 && r.top < alto && r.right > 0 && r.left < ancho)
    .sort((a, b) => Math.round(a.r.top / 40) - Math.round(b.r.top / 40) || a.r.left - b.r.left)
    .map(({ v }) => v);
}

// ---------- El saludo ----------
// Al cerrar sesión (o si la sesión se cae mientras saluda): se quita al tiro, sin animación, para que se vea el
// login; y se olvida tu nombre, para no saludar con él a otra cuenta en este navegador.
export function quitarSaludo() {
  try { localStorage.removeItem(NOMBRE); } catch {}
  clearTimeout(tope);
  document.removeEventListener("intentado", terminarSaludo);
  saludo?.remove();
  saludo = null;
  document.documentElement.classList.remove("iniciando");
}
// Cuando en raiz ya no queda nada a la vista por dibujar (bloques programados o ventanas «cargando»), o pasado el tope:
// un bloque lento o con error no deja la pantalla en blanco.
export function listos(raiz, tope, { deLado = true } = {}) {
  // Solo lo que cae en la pantalla: el resto del escritorio se dibuja solo, sin hacerte esperar.
  const aLaVista = (x) => { const r = (x.closest(".ventana, .programado") ?? x).getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight && (!deLado || (r.right > 0 && r.left < innerWidth)); };
  const falta = () => [...raiz.querySelectorAll("[data-cargando], .cargando")].some((x) => !x.closest(".oculto, [hidden]") && aLaVista(x));
  const porSusBloques = () => raiz.querySelector(".apartado:not(.oculto) .w-pagina-carpeta") && !(bloques.hay || bloques.falta || bloques.fallo);
  const desde = performance.now();
  return new Promise((ok) => {
    const mirar = () => ((porSusBloques() || falta()) && performance.now() - desde < tope ? setTimeout(mirar, 50) : ok());
    setTimeout(mirar, 60); // un momento: las tarjetas de una página se arman justo después de llegar los datos
  });
}
const NOMBRE = "saludo-nombre"; // tu nombre de la última vez (perfiles.nombre), para saludarte antes de que lleguen los datos
let saludo = null, tope = 0;
export function empezarSaludo(usuario) {
  if (saludo || !tocaSaludar(datos)) return; // solo la primera lectura (al renovarse la sesión no se vuelve a saludar)
  let nombre = "";
  try { nombre = localStorage.getItem(NOMBRE) || ""; } catch {}
  nombre ||= primero(usuario?.user_metadata?.full_name ?? usuario?.user_metadata?.name);
  document.documentElement.classList.add("iniciando");
  saludo = el("div", { className: "saludo sobre-foto", role: "status" },
    el("h1", { textContent: saludoDeLaHora() + (nombre ? `, ${nombre}` : "") }),
    el("p", { textContent: fechaDeHoy() }),
    el("span", { className: "puntos-carga", ariaHidden: "true" }, el("i"), el("i"), el("i")));
  saludo.desde = performance.now();
  document.body.append(saludo);
  document.addEventListener("intentado", terminarSaludo, { once: true });
  tope = setTimeout(terminarSaludo, 15000); // por si la lectura se pierde sin avisar: nunca te deja mirando el saludo
}

function terminarSaludo() {
  const s = saludo;
  if (!s || s.terminando) return;
  s.terminando = true;
  clearTimeout(tope);
  document.removeEventListener("intentado", terminarSaludo);
  const tuyo = primero(datos.perfiles.get(datos.yo)?.nombre);
  try { if (tuyo) localStorage.setItem(NOMBRE, tuyo); } catch {}
  // El saludo se queda hasta que lo de la pantalla esté dibujado (tope 2,5 s).
  listos(document.getElementById("app"), 2500).then(() => trasLaCarga(s, () => {
    if (saludo !== s) return; // se cerró la sesión mientras tanto (quitarSaludo)
    saludo = null;
    const seVio = performance.now() - s.desde >= ESPERA;
    document.documentElement.classList.remove("iniciando");
    if (seVio) {
      s.classList.add("se-va");
      s.addEventListener("animationend", () => s.remove(), { once: true });
      setTimeout(() => s.remove(), 1000); // con las animaciones apagadas no llega animationend
    } else s.remove();
    revelar(ventanasALaVista());
  }));
}
