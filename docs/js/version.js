// Paso 162: el número de versión de la web, en un solo lugar. vMAYOR.MENOR.PARCHE:
//   PARCHE (0.1.1) un arreglo o un detalle · MENOR (0.2.0) algo nuevo · MAYOR (1.0.0) cuando se abra a más gente.
// Cada PR lo sube y agrega su línea en CHANGELOG.md. El agente (supabase/functions/mcp/servidor.ts) repite el número:
// tests/version.test.mjs revisa que los dos y el CHANGELOG digan lo mismo.
export const VERSION = "0.4.1";
export const CAMBIOS = "https://github.com/aguwo/Centro-de-Datos/blob/main/CHANGELOG.md";
