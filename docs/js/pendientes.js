// Paso 352: la lista «Te toca» del gestor (pendientes-datos.js arma qué va). Aquí solo se dibuja; lo que hace cada botón
// lo pone gestor.js. Todo el texto de afuera va con textContent.
import { el, avisar } from "./base.js";

// El comando que se corre a mano, con su botón para copiarlo. La web no corre nada.
export function filaDeComando(comando) {
  return el("div", { className: "comando-mano" }, el("code", { textContent: comando }),
    el("button", { type: "button", className: "pildora", textContent: "Copiar", ariaLabel: `Copiar ${comando}`, onclick: async () => {
      try { await navigator.clipboard.writeText(comando); avisar("Comando copiado."); }
      catch { avisar("No pude copiarlo: selecciónalo y cópialo a mano."); }
    } }));
}

// o: { abrir(x), botones(x) → [{ texto, hacer, principal?, apagado?, k }], ocupado }
export function listaDePendientes(lista, o) {
  return el("div", { className: "pendientes" },
    o.ocupado && lista.some((x) => !["mano", "vencida"].includes(x.tipo)) ? el("p", { className: "pendientes-nota", textContent: "Martita espera una respuesta: contesta primero en el chat." }) : "",
    el("ul", {}, ...lista.map((x) => {
      const abrir = el("button", { type: "button", className: "pendiente-que", onclick: () => o.abrir(x) }, el("b", { textContent: x.que }), el("small", { textContent: x.donde }));
      abrir.dataset.k = `toca:${x.k}`;
      return el("li", { className: `pendiente t-${x.tipo}` }, abrir,
        x.detalle ? el("p", { textContent: x.detalle, title: x.detalle }) : "",
        ...x.comandos.map(filaDeComando),
        el("div", { className: "pendiente-botones" }, ...o.botones(x).map((b) => {
          const boton = el("button", { type: "button", className: b.principal ? "pildora principal" : "pildora", textContent: b.texto, disabled: !!b.apagado });
          boton.dataset.k = `${b.k}:${x.k}`;
          boton.onclick = () => { if (b.unaVez) boton.disabled = true; b.hacer(); };
          return boton;
        })));
    })));
}
