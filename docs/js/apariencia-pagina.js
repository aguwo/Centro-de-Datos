// Paso 252: el nombre, el ícono y el color de una carpeta («Ícono y color…» de su menú, paso 264). Son los de la carpeta
// (titulo, props.icono y props.color), así que se ven igual en Archivos y en el resto de la web.
import { el, datos, flotante, PALETA, NOMBRES } from "./base.js";
import { icono } from "./dibujos.js";
import { aparienciaDe } from "./formas.js";
import { cambiar } from "./acciones.js";

// Los que se pueden elegir, con el nombre que se lee en el globo y en el lector de pantalla.
const PARA_ELEGIR = { carpeta: "Carpeta", libro: "Libro", lista: "Lista", calendario: "Calendario", objetivo: "Objetivo", estrella: "Estrella",
  idea: "Ampolleta", salud: "Salud", corazon: "Corazón", pesa: "Pesa", plato: "Plato", manzana: "Manzana", billetera: "Billetera",
  monedas: "Monedas", persona: "Persona", trabajo: "Documento", web: "Ventana", chip: "Chip", lab: "Laboratorio", hoja: "Hoja",
  dialogo: "Conversación", caja: "Caja", bus: "Bus" };

export function editarApariencia(n) {
  const nombre = el("input", { value: n.titulo, maxLength: 120, required: true, ariaLabel: "Nombre" });
  // Un grupo de opciones: radios de verdad (se recorren con las flechas), vestidos de botón.
  const opcion = (grupo, valor, elegido, etiqueta, dibujo) => {
    const x = el("input", { type: "radio", name: grupo, value: valor, checked: elegido, ariaLabel: etiqueta });
    return el("label", { className: "opcion-pagina", title: etiqueta }, x, dibujo);
  };
  const puesto = n.props?.icono ?? "", suyo = aparienciaDe(n).icono ?? "puntos";
  // El de su categoría va primero ("" = sin ícono propio) y no se repite; uno puesto que no está en la lista también sale.
  const iconos = [...new Set([...Object.keys(PARA_ELEGIR).filter((i) => i !== suyo), puesto].filter(Boolean))];
  const punto = (c) => { const p = el("span", { className: "punto-color" + (c ? "" : " sin-color") }); if (c) p.style.setProperty("--c", c); return p; };
  const color = NOMBRES.includes(n.props?.color) ? n.props.color : "";
  const grupo = (titulo, ...hijos) => el("fieldset", { className: "opciones-pagina" }, el("legend", { textContent: titulo }), ...hijos);
  const form = el("form", { className: "apariencia-pagina" },
    nombre,
    grupo("Ícono", opcion("icono", "", !puesto, "El de su categoría", icono(suyo)),
      ...iconos.map((i) => opcion("icono", i, puesto === i, PARA_ELEGIR[i] ?? i, icono(i)))),
    grupo("Color", opcion("color", "", !color, "El de siempre", punto()),
      ...NOMBRES.map((c, i) => opcion("color", c, color === c, c, punto(PALETA[i])))),
    el("div", { className: "fila" }, el("button", { className: "principal", textContent: "Guardar" })));
  const d = flotante("Ícono y color", form);
  form.onsubmit = (e) => {
    e.preventDefault();
    const titulo = nombre.value.trim();
    if (!titulo) return nombre.focus();
    const ahora = datos.nodo.get(n.id) ?? n; // lo que cambió mientras la ventana estaba abierta se respeta
    const props = { ...ahora.props, icono: form.elements.icono.value, color: form.elements.color.value };
    for (const k of ["icono", "color"]) if (!props[k]) delete props[k];
    d.close();
    const igual = titulo === ahora.titulo && props.icono === ahora.props?.icono && props.color === ahora.props?.color;
    if (!igual) cambiar(ahora, { titulo, props });
  };
  nombre.focus();
  nombre.select();
}
