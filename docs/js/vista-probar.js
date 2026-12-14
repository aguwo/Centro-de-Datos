// Paso 277 (B4b-3): «¿Y si en … me saco…?» bajo una tabla (tabla.probar = { campo }). Pone un valor de prueba en la primera
// cosa de la tabla a la que le falta ese campo y muestra cómo quedarían los resúmenes de la carpeta (la nota de un ramo, el
// avance de un proyecto…). No guarda nada: calcula con una copia de los datos (extras-bloque.js). No sabe de notas.
import { el, datos } from "./base.js";
import { hoyTexto } from "./fechas.js";
import { icono } from "./dibujos.js";
import { primeraSinValor, fuenteConValor } from "./extras-bloque.js";
import { resumenesDeCategoria } from "./resumen-vista.js";
import { valoresDe } from "./resumen.js";
import { numeroDe } from "./consulta.js";

const escrito = new Map(); // lo escrito en cada cosa de prueba, para que siga ahí al redibujar la página

export function probarValor(cosas, { campo }, carpetaId) {
  const cosa = primeraSinValor(cosas, campo), carpeta = datos.nodo.get(carpetaId);
  if (!cosa || !carpeta) return "";
  const defs = resumenesDeCategoria(carpeta.tipos.clave);
  const llave = `${carpetaId}|${cosa.id}|${campo}`;
  const salida = el("output");
  const campoNumero = el("input", { type: "number", inputMode: "decimal", step: "any", value: escrito.get(llave) ?? "", placeholder: "—", ariaLabel: `${campo} de prueba` });
  const probar = () => {
    escrito.set(llave, campoNumero.value);
    const x = numeroDe(campoNumero.value);
    if (campoNumero.value === "" || x === null) return (salida.textContent = "");
    const hoy = hoyTexto(), antes = valoresDe(defs, carpeta, { fuente: datos, hoy });
    const despues = valoresDe(defs, carpeta, { fuente: fuenteConValor(datos, cosa.id, campo, x), hoy });
    const cambian = despues.filter((d, i) => d.texto !== antes[i].texto).map((d) => `${d.def.nombre}: ${d.texto}`);
    salida.textContent = cambian.length ? "→ quedarías con " + cambian.join(" · ") : "→ no cambia nada de lo que se calcula";
  };
  campoNumero.oninput = probar;
  probar();
  return el("div", { className: "probar-valor" }, icono("idea"), el("label", { textContent: `¿Y si en ${cosa.titulo} me saco…?` }), campoNumero, salida);
}
