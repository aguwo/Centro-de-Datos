// Lo que se anima al entrar o salir. Mientras un contenedor tiene opacidad menor que 1 (o un filtro), el vidrio de adentro no
// alcanza a la foto: se ve nítida detrás y al terminar salta a desenfocada. Por eso el fundido va en cada pieza, nunca en lo que
// las envuelve; moverlo (transform) sí se puede.
export const PIEZA = ".ventana, .grupo-carpeta, .dia-semana"; // los días de «Esta semana» son el vidrio; su ventana, solo el marco
const SUELTO = ".columna > h2"; // un título sin ventana: no tiene vidrio, pero se funde con las demás
const conVidrio = (x) => !["none", ""].includes(getComputedStyle(x).backdropFilter ?? "");

// El selector de subpáginas no se funde: su vidrio son las tarjetas de adentro (en su sombra), y se queda en su lugar.
/** De una lista de piezas, las que se funden: un marco transparente cede a las de adentro; una con vidrio propio va entera. */
export function sinEnvolver(lista) {
  const quedan = lista.filter((x) => conVidrio(x) || !lista.some((y) => y !== x && x.contains(y)));
  return quedan.filter((x) => !x.matches(".bloque-selector") && !quedan.some((y) => y !== x && y.contains(x)));
}
export const piezasDe = (x) => sinEnvolver([...x.querySelectorAll(`${PIEZA}, ${SUELTO}`)].filter((v) => v.offsetWidth));
