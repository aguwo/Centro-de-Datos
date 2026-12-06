// Paso 145: la bienvenida. Lo primero que ve una cuenta nueva al entrar: crear su asistente (nombre y logo, asistente.js)
// y conectarle la IA que prefiera (la misma ventana «Tu IA» de Ajustes, paso 143). Dos pasos, con puntitos arriba.
// Sale mientras la cuenta no haya elegido asistente (preferencias, clave «asistente»). La cuenta dueña del servidor ya
// tiene a Martita, así que a ella no se le muestra. El primer paso no se cierra con Esc: es lo primero que hay que hacer
// (con un nombre de las ideas es un clic). El segundo sí: conectar la IA se puede dejar para después (Ajustes → Tu IA).
import { el, avisar, sesion } from "./base.js";
import { elegirAsistente, guardarAsistente, cargarAsistente, asistente, logoDe } from "./asistente.js";
import { tuIA } from "./ajustes.js";

let abierta = null;

export async function quizasBienvenida() {
  const ya = await cargarAsistente();
  if (ya !== false || sesion.dueno !== false || abierta) return; // ya eligió, no se sabe, o es la cuenta dueña
  mostrarBienvenida();
}
// Si la cuenta resulta ser la dueña recién después (base.js lo averigua aparte), no se le muestra.
document.addEventListener("dueno", () => { if (sesion.dueno === false) quizasBienvenida(); });

export function mostrarBienvenida() {
  const puntos = el("ol", { className: "bien-puntos", ariaLabel: "Pasos" }, el("li"), el("li"));
  const cuerpo = el("div", { className: "bien-cuerpo" });
  const d = el("dialog", { className: "dialogo bienvenida vidrio", ariaLabel: "Bienvenida", onclose: () => { d.remove(); abierta = null; } },
    el("div", { className: "bien-marco" }, puntos, cuerpo));
  let paso = 1;
  d.addEventListener("cancel", (e) => { if (paso === 1) e.preventDefault(); });
  const marcar = () => [...puntos.children].forEach((p, i) => { p.ariaCurrent = i + 1 === paso ? "step" : null; p.classList.toggle("hecho", i + 1 < paso); });

  function crear() {
    paso = 1; marcar();
    const error = el("p", { className: "asis-nota error", ariaLive: "polite" });
    const siguiente = el("button", { type: "button", className: "principal", textContent: "Siguiente" });
    const caja = el("div", { className: "bien-elegir" });
    const elegir = elegirAsistente(caja, (x) => { siguiente.disabled = !x.nombre.trim(); error.textContent = ""; });
    siguiente.disabled = !elegir.valor().nombre;
    siguiente.onclick = async () => {
      siguiente.disabled = true;
      const fallo = await guardarAsistente(elegir.valor());
      siguiente.disabled = false;
      if (fallo) return (error.textContent = fallo);
      conectar();
    };
    elegir.campo.addEventListener("keydown", (e) => { if (e.key === "Enter" && !siguiente.disabled) { e.preventDefault(); siguiente.click(); } });
    cuerpo.replaceChildren(
      el("header", { className: "bien-cabeza" }, el("h2", { textContent: "Crea tu asistente personal" }),
        el("p", { textContent: "Te acompaña en todo tu centro de datos: ordena, recuerda y te avisa. Dale un nombre y una cara." })),
      caja, error, el("div", { className: "pie" }, siguiente));
    setTimeout(() => elegir.campo.focus(), 50);
  }

  function conectar() {
    paso = 2; marcar();
    const { nombre, logo } = asistente();
    const ia = el("div", { className: "tu-ia-en-bienvenida" });
    const refrescar = tuIA(ia);
    refrescar?.();
    const listo = el("button", { type: "button", className: "principal", textContent: "Listo",
      onclick: () => { d.close(); avisar(`¡Listo! ${nombre} te espera en la barra, arriba a la izquierda.`); } });
    cuerpo.replaceChildren(
      el("header", { className: "bien-cabeza" }, el("span", { className: "bien-cara" }, logoDe(logo, true)),
        el("h2", { textContent: `Conecta la IA que piensa por ${nombre}` }),
        el("p", { textContent: "Usa la IA que ya tienes (Claude, ChatGPT, Gemini u otra): tocas su tarjeta, pegas la dirección en su app y apruebas. Entra solo a tu centro de datos." })),
      ia,
      el("div", { className: "pie" },
        el("button", { type: "button", className: "chico", textContent: "‹ Atrás", onclick: crear }),
        el("button", { type: "button", className: "chico saltar", textContent: "Lo hago después", title: "Queda en Ajustes → Tu IA",
          onclick: () => { d.close(); avisar(`${nombre} está listo. Conecta tu IA cuando quieras en Ajustes → Tu IA.`); } }),
        listo));
  }

  document.body.append(d);
  abierta = d;
  crear();
  d.showModal();
}
