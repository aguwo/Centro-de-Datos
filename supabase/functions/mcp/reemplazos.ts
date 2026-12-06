// Paso 219: cambiar un trozo del contenido de un nodo sin reenviarlo entero.
// Aparte de servidor.ts para que repositorio.ts no importe valores de ahí (como dias.ts).

export class ErrorHerramienta extends Error {}

/** Un trozo a cambiar dentro del contenido de un nodo. */
export type Reemplazo = { buscar: string; poner: string };

/** Un índice de corte que no parte un par sustituto UTF-16 (emojis): si cae a la mitad de uno, retrocede uno. */
export function cortarBien(t: string, i: number): number {
  if (i <= 0) return 0;
  if (i >= t.length) return t.length;
  const c = t.charCodeAt(i);
  return c >= 0xdc00 && c <= 0xdfff ? i - 1 : i;
}

/**
 * Aplica los reemplazos en orden sobre el contenido. Cada `buscar` debe aparecer exactamente una vez
 * (en el texto que ya tiene los reemplazos anteriores); si no, error claro y no se cambia nada.
 */
export function aplicarReemplazos(contenido: string | null | undefined, reemplazos: Reemplazo[]): string {
  if (!Array.isArray(reemplazos) || !reemplazos.length) throw new ErrorHerramienta("reemplazar está vacío: pon al menos un {buscar, poner}.");
  let t = contenido ?? "";
  reemplazos.forEach((r, i) => {
    if (!r || typeof r.buscar !== "string" || typeof r.poner !== "string") {
      throw new ErrorHerramienta(`reemplazar[${i}]: cada uno necesita 'buscar' y 'poner' (texto).`);
    }
    if (!r.buscar) throw new ErrorHerramienta(`reemplazar[${i}]: 'buscar' no puede estar vacío.`);
    const veces = t.split(r.buscar).length - 1;
    if (veces !== 1) {
      throw new ErrorHerramienta(
        `reemplazar[${i}]: «${r.buscar.slice(0, cortarBien(r.buscar, 60))}» ${veces ? `aparece ${veces} veces` : "no aparece"} en el contenido; tiene que aparecer exactamente una vez. ` +
        (veces ? "Agrega texto de alrededor para que sea único." : "Léelo con ver_nodo y copia el texto exacto.") + " No se cambió nada.",
      );
    }
    t = t.replace(r.buscar, () => r.poner); // función: un «$&» en poner no se interpreta
  });
  return t;
}
