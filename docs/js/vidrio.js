// Lo que se anima al entrar o salir. Mientras un contenedor tiene opacidad menor que 1 (o un filtro), el vidrio de adentro no
// alcanza a la foto: se ve nítida detrás y al terminar salta a desenfocada. Por eso el fundido va en cada pieza, nunca en lo que
// las envuelve; moverlo (transform) sí se puede.
export const PIEZA = ".ventana, .grupo-carpeta";
const conVidrio = (x) => !["none", ""].includes(getComputedStyle(x).backdropFilter ?? "");

/** De una lista de piezas, las que se funden: un marco transparente cede a las de adentro; una con vidrio propio va entera. */
export function sinEnvolver(lista) {
  const quedan = lista.filter((x) => conVidrio(x) || !lista.some((y) => y !== x && x.contains(y)));
  return quedan.filter((x) => !quedan.some((y) => y !== x && y.contains(x)));
}
export const piezasDe = (x) => sinEnvolver([...x.querySelectorAll(PIEZA)].filter((v) => v.offsetWidth));
