// Paso 284 (C3): si pegas algo que parece una clave en una nota, un título o cualquier cuadro de texto, la web te avisa
// y te ofrece quitarla. El valor de una clave no va en el Centro (lo leen todas las IA, queda en el historial y en los
// respaldos); va a la bóveda cifrada de «Claves» (paso 285). Se mira al terminar de escribir (evento «change»), después de que el cuadro guarda lo suyo:
// «Quitar» cambia el valor y lo vuelve a guardar. Un cuadro que no debe revisarse lleva data-sin-claves.
// (no importa base.js: así la prueba lo carga sin la web; main.js le pasa «avisar»)
import { buscarClaves, quitarClaves } from "./claves.js";

const REVISABLE = "textarea, input:not([type]), input[type=text], input[type=search], input[type=url]";

// guardarEn(valor, alGuardar) (paso 285): lo entrega main.js; lleva el valor en memoria al apartado «Claves» (nunca por ctx) y, cuando
// se guardó ahí, llama a alGuardar para quitarla de la nota. Sin él, el aviso solo ofrece «Quitar».
export function revisarCuadro(campo, aviso, guardarEn) {
  if (!campo?.matches?.(REVISABLE) || campo.closest("[data-sin-claves]")) return false;
  const halladas = buscarClaves(campo.value), n = halladas.length;
  if (!n) return false;
  const quitar = () => {
    if (!campo.isConnected) { aviso("El cuadro ya cambió: ábrelo y bórrala a mano."); return; }
    campo.value = quitarClaves(campo.value);
    campo.dispatchEvent(new Event("input", { bubbles: true }));
    campo.dispatchEvent(new Event("change", { bubbles: true })); // se guarda de nuevo, ya sin la clave
  };
  const acciones = [{ texto: "Quitar", hacer: quitar }];
  if (guardarEn && n === 1) { // con varias a la vez no se sabe cuál: se quitan y se agregan a mano
    const valor = campo.value.slice(halladas[0].desde, halladas[0].hasta).replace(/^["'`]|["'`]$/g, "");
    acciones.push({ texto: "Guardar en Claves", hacer: () => guardarEn(valor, quitar) });
  }
  aviso(`Esto parece ${n === 1 ? "una clave" : "unas claves"}: no la dejes en una nota${guardarEn ? "; guárdala en Claves, cifrada" : ""}.`, acciones.length > 1 ? acciones : acciones[0]);
  return true;
}

export function iniciarAvisoDeClaves(avisar, guardarEn) {
  document.addEventListener("change", (e) => revisarCuadro(e.target, avisar, guardarEn));
}
