// Paso 284 (C3): las fichas de claves («clave») que vencen pronto, para el cajón de avisos de Martita.
// La ficha lleva la fecha en «fecha» (cuándo vence); el valor de la clave nunca está en el Centro.
import { diasEntre } from "./fechas.js";

export const AVISAR_DESDE = 14; // días antes de vencer

/** Avisos [{ id, tono, texto }] de las claves vencidas o por vencer, las más urgentes primero. */
// Paso 285: también las de la bóveda (`boveda`: [{ id, nombre, vence }], solo nombre y fecha; salen con `boveda: true`).
export function clavesPorVencer(nodos, hoy, desde = AVISAR_DESDE, boveda = []) {
  const fichas = (nodos ?? [])
    .filter((n) => n.tipos?.clave === "clave" && !n.archivado && n.fecha && n.estado !== "Hecho")
    .map((n) => ({ n, dias: diasEntre(hoy, String(n.fecha).slice(0, 10)) }));
  const guardadas = (boveda ?? []).filter((b) => b.vence).map((b) => ({ n: { id: b.id, titulo: b.nombre, boveda: true }, dias: diasEntre(hoy, String(b.vence).slice(0, 10)) }));
  return [...fichas, ...guardadas]
    .filter((x) => x.dias <= desde)
    .sort((a, b) => a.dias - b.dias)
    .map(({ n, dias }) => ({
      id: n.id, boveda: !!n.boveda,
      tono: dias <= 0 ? "alerta" : "aviso",
      texto: `Clave «${n.titulo}» ${dias < 0 ? `venció hace ${-dias} ${dias === -1 ? "día" : "días"}` : dias === 0 ? "vence hoy" : `vence en ${dias} ${dias === 1 ? "día" : "días"}`}`,
    }));
}
