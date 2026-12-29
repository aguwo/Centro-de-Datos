// Paso 352: la lista «Te toca» del gestor (pendientes-datos.js arma qué va). Aquí solo se dibuja; lo que hace cada botón
// lo pone gestor.js. Todo el texto de afuera va con textContent.
import { el, avisar } from "./base.js";
import { conToque } from "./toques.js";
import { esParaPartir } from "./pendientes-datos.js";

// El comando que se corre a mano, con su botón para copiarlo. La web no corre nada.
export function filaDeComando(comando) {
  return el("div", { className: "comando-mano" }, el("code", { textContent: comando }),
    el("button", { type: "button", className: "pildora", textContent: "Copiar", ariaLabel: `Copiar ${comando}`, onclick: async () => {
      try { await navigator.clipboard.writeText(comando); avisar("Comando copiado."); }
      catch { avisar("No pude copiarlo: selecciónalo y cópialo a mano."); }
    } }));
}

// o: { abrir(x), botones(x) → [{ texto, hacer, principal?, apagado?, k }], abajo(x) → lo que va en vez de los botones, ocupado }
export function listaDePendientes(lista, o) {
  return el("div", { className: "pendientes" },
    o.ocupado && lista.some((x) => !["mano", "vencida"].includes(x.tipo)) ? el("p", { className: "pendientes-nota", textContent: o.porQue || "Martita espera tu respuesta: contéstale primero en el chat." }) : "",
    el("ul", {}, ...lista.map((x) => {
      const abrir = el("button", { type: "button", className: "pendiente-que", onclick: () => o.abrir(x) }, el("b", { textContent: x.que }), el("small", { textContent: x.donde }));
      abrir.dataset.k = `toca:${x.k}`;
      const abajo = o.abajo?.(x);
      return el("li", { className: `pendiente t-${x.tipo}${esParaPartir(x) ? " para-partir" : ""}` }, abrir,
        x.detalle ? el("p", { textContent: x.detalle, title: x.detalle }) : "",
        ...x.comandos.map(filaDeComando),
        abajo || el("div", { className: "pendiente-botones" }, ...o.botones(x).map((b) => {
          const boton = el("button", { type: "button", className: !b.principal ? "pildora" : b.partir ? "pildora principal partir" : "pildora principal", textContent: b.texto, disabled: !!b.apagado });
          boton.dataset.k = `${b.k}:${x.k}`;
          if (b.toque) conToque(boton, `${b.k}:${x.k}`, b.toque); else boton.onclick = () => b.hacer();
          return boton;
        })));
    })));
}
