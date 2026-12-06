// Paso 202 (antes 162): el número de versión de la web, en un solo lugar. vMAYOR.MENOR.PARCHE:
//   cada paso (cada PR) sube el PARCHE · MENOR al empezar una etapa · MAYOR (1.0.0) cuando se abra a más gente.
// Desde el paso 210 hay una versión por paso, desde la v0.0.0 (ver HISTORIAL.md). Cada PR la sube y la cuenta en CHANGELOG.md. El agente (supabase/functions/mcp/servidor.ts) repite el número:
// tests/version.test.mjs revisa que los dos y el CHANGELOG digan lo mismo.
export const VERSION = "0.12.11";
export const CAMBIOS = "https://github.com/aguwo/Centro-de-Datos/blob/main/CHANGELOG.md";

// Paso 212: comparar versiones («0.12.8»): negativo si a es más vieja que b. Lo usan las novedades (novedades.js).
export function compararVersiones(a, b) {
  const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  return 0;
}
// Las novedades que salen en la ventana al entrar: destacadas, publicadas, más nuevas que la última que viste y no más
// nuevas que la web que tienes (así se pueden escribir antes de publicar la versión). Sin «vista» (cuenta nueva), ninguna.
export function porMostrar(lista, vista, version = VERSION) {
  if (!vista) return [];
  return lista.filter((n) => n.publicada && n.importancia === "destacada"
    && compararVersiones(n.version, vista) > 0 && compararVersiones(n.version, version) <= 0)
    .sort((a, b) => compararVersiones(b.version, a.version));
}
