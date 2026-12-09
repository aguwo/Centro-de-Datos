// Paso 259 (B4b): dos formas de bloque que muestran UNA cosa (casi siempre la carpeta de la página, «esta carpeta»):
//   cabecera  su portada (su ícono y su color; la foto, si tiene) y sus datos, como el ramo de la Universidad de antes.
//   notas     su texto (el syllabus de un ramo, la descripción de un proyecto). Si no cabe, se desliza dentro del
//             bloque (como todos); para leer más de una vez, se estira.
// Sirven para cualquier carpeta: no saben nada de ramos. Las dibuja secciones.js (COMO) como cualquier forma.
import { el } from "./base.js";
import { portada } from "./dibujos.js";
import { iconoDe } from "./formas.js";
import { colorDeCosa } from "./piezas.js";
import { camposDe, mostrarPanel } from "./panel.js";
import { resumenesDeCosa, valorDibujado } from "./resumen-vista.js";

const editar = (n, texto) => el("button", { type: "button", className: "editar-cosa", textContent: texto, onclick: () => mostrarPanel(n.id) });

export function cabecera([n]) {
  const datos = camposDe(n), resumenes = resumenesDeCosa(n); // paso 261: y lo que su categoría resume
  const tapa = portada(iconoDe(n), colorDeCosa(n), "de-cabecera", n.props?.portada);
  return el("div", { className: "cabecera-bloque" }, tapa,
    el("div", { className: "datos-cabecera" },
      el("p", { className: "tipo-cabecera" }, n.tipos.nombre),
      datos.length || resumenes.length
        ? el("dl", { className: "datos-cosa" }, ...datos.map((d) => el("div", {}, el("dt", { textContent: d.nombre }), el("dd", { textContent: d.valor }))),
          ...resumenes.map((r) => el("div", { className: "dato-resumen" }, el("dt", { textContent: r.def.nombre }), el("dd", {}, valorDibujado(r)))))
        : el("p", { className: "nada-seccion", textContent: "Sin datos todavía." }),
      editar(n, datos.length ? "Editar datos" : "Agregar datos")));
}

export function notas([n]) {
  const texto = n.contenido?.trim();
  return el("div", { className: "notas-bloque" },
    texto ? el("div", { className: "texto-notas", textContent: texto }) : el("p", { className: "nada-seccion", textContent: "Sin texto todavía." }),
    editar(n, texto ? "Editar" : "Escribir"));
}
