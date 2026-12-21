// Paso 284 (C3): si pegas algo que parece una clave en una nota, un título o cualquier cuadro de texto, la web te avisa
// y te ofrece quitarla. El valor de una clave no va en el Centro (lo leen todas las IA, queda en el historial y en los
// respaldos); vive en Bitwarden. Se mira al terminar de escribir (evento «change»), después de que el cuadro guarda lo suyo:
// «Quitar» cambia el valor y lo vuelve a guardar. Un cuadro que no debe revisarse lleva data-sin-claves.
// (no importa base.js: así la prueba lo carga sin la web; main.js le pasa «avisar»)
import { buscarClaves, quitarClaves } from "./claves.js";

const REVISABLE = "textarea, input:not([type]), input[type=text], input[type=search], input[type=url]";

export function revisarCuadro(campo, aviso) {
  if (!campo?.matches?.(REVISABLE) || campo.closest("[data-sin-claves]")) return false;
  const n = buscarClaves(campo.value).length;
  if (!n) return false;
  aviso(`Esto parece ${n === 1 ? "una clave" : "unas claves"}: no la dejes en el Centro (viven en Bitwarden).`, {
    texto: "Quitar",
    hacer: () => {
      if (!campo.isConnected) { aviso("El cuadro ya cambió: ábrelo y bórrala a mano."); return; }
      campo.value = quitarClaves(campo.value);
      campo.dispatchEvent(new Event("input", { bubbles: true }));
      campo.dispatchEvent(new Event("change", { bubbles: true })); // se guarda de nuevo, ya sin la clave
    },
  });
  return true;
}

export function iniciarAvisoDeClaves(avisar) {
  document.addEventListener("change", (e) => revisarCuadro(e.target, avisar));
}
