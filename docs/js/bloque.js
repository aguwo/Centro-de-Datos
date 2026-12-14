// Paso 245 (Fase 1, B1a): de la receta a lo que un bloque dibuja. Revisa la receta (receta.js), busca sus cosas
// (consulta.js) y dice, en palabras simples, lo que no se puede. Sin DOM: el dibujo está en secciones.js.
//
//   armarBloque(receta, fuente, { hoy, aqui })  → { como, cosas, problemas, avisos }
//     cosas      los nodos que muestra, en el orden de la consulta
//     problemas  por qué no se dibuja (receta mala, carpeta archivada, algo que todavía no se dibuja): cosas vacía
//     avisos     quedó vacío y puede que sea por algo (una categoría que no tienes)
import { validarReceta } from "./receta.js";
import { consultar } from "./consulta.js";

// Las maneras de verse que ya se dibujan. Los registros (gastos, hábitos…), en un paso aparte.
export const SE_DIBUJAN = ["tarjetas", "fila", "lista", "tabla", "tablero", "calendario", "numero", "anillo", "grafico", "cabecera", "notas", "marcas"];

export function armarBloque(receta, fuente, { hoy, aqui } = {}) {
  const no = (problemas) => ({ como: null, cosas: [], problemas, avisos: [] });
  const v = validarReceta(receta);
  if (!v.ok) return no(v.errores);
  if (!SE_DIBUJAN.includes(receta.como)) return no([`La vista «${receta.como}» todavía no se puede dibujar.`]);
  if (receta.datos.de === "registros") return no(["Los bloques de registros todavía no se pueden dibujar."]);
  const r = consultar(receta.datos, fuente, { hoy, aqui });
  if (!r.ok) return no(r.errores);
  // Un aviso solo si quedó vacío: en un proyecto compartido hay cosas de categorías que no son tuyas, y se ven igual.
  const cosas = r.filas.map((f) => f.nodo);
  return { como: receta.como, cosas, problemas: [], avisos: cosas.length ? [] : r.avisos };
}
