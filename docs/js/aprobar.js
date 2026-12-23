// Paso 271: cuando Martita espera tu «sí» (borrar, un comando en el servidor o un encargo a Claude Code), qué botones
// van bajo su pregunta. Lo que mandan es lo que su cerebro entiende: para comandos y encargos, un «Sí» o un «No» a secas.
const SI = (texto) => ({ texto, manda: "Sí", peligro: true });
const NO = { texto: "No", manda: "No" };

export function botonesDe(ultimo, ahora = Date.now()) {
  if (ultimo?.autor !== "martita") return null;
  const { por_confirmar, comando, encargo, unir } = ultimo.datos ?? {};
  const hace = ahora - Date.parse(ultimo.creado);
  // Un comando, un encargo o unir un PR (paso 320) valen 10 minutos; un borrado, 30.
  if (comando && hace < 10 * 60e3) {
    // La segunda pregunta de una instalación se contesta escribiendo «instalar …»: ahí no hay botón de sí, a propósito.
    const escribir = comando.nivel === "instalar" && comando.paso === 2;
    return { pregunta: "¿Corres este comando?", botones: escribir ? [{ texto: "Cancelar", manda: "No" }] : [SI("Sí, ejecútalo"), NO] };
  }
  if (encargo && hace < 10 * 60e3) return { pregunta: "¿Mandas este encargo?", botones: [SI("Sí, mándalo"), NO] };
  if (unir && hace < 10 * 60e3) return { pregunta: "¿Unes este PR?", botones: [SI("Sí, únelo"), NO] };
  if (por_confirmar?.length && hace < 30 * 60e3) {
    return { pregunta: "¿Confirmas que Martita borre esto?", botones: [{ texto: "Sí, bórralo", manda: "Sí, bórralo.", peligro: true }, { texto: "No, déjalo", manda: "No, déjalo." }] };
  }
  return null;
}
