// Paso 202 (antes 162): el número de versión de la web, en un solo lugar. vMAYOR.MENOR.PARCHE:
//   cada paso (cada PR) sube el PARCHE · MENOR al empezar una etapa · MAYOR (1.0.0) cuando se abra a más gente.
// Desde el paso 210 hay una versión por paso, desde la v0.0.0 (ver HISTORIAL.md). Cada PR la sube y la cuenta en CHANGELOG.md. El agente (supabase/functions/mcp/servidor.ts) repite el número:
// tests/version.test.mjs revisa que los dos y el CHANGELOG digan lo mismo.
export const VERSION = "0.12.7";
export const CAMBIOS = "https://github.com/aguwo/Centro-de-Datos/blob/main/CHANGELOG.md";
