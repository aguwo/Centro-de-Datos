// Paso 202 (antes 162): el número de versión de la web, en un solo lugar. vMAYOR.MENOR.PARCHE:
//   cada paso (cada PR) sube el PARCHE · MENOR al empezar una etapa · MAYOR (1.0.0) cuando se abra a más gente.
// Desde el paso 210 hay una versión por paso, desde la v0.0.0 (ver HISTORIAL.md). Cada PR la sube y la cuenta en CHANGELOG.md. El agente (supabase/functions/mcp/servidor.ts) repite el número:
// tests/version.test.mjs revisa que los dos y el CHANGELOG digan lo mismo.
export const VERSION = "0.13.106";
export const CAMBIOS = "https://github.com/aguwo/Centro-de-Datos/blob/main/CHANGELOG.md";

// Paso 212: comparar versiones («0.12.8»): negativo si a es más vieja que b. Lo usan las novedades (novedades.js).
export function compararVersiones(a, b) {
  const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  return 0;
}
// Las novedades que salen en la ventana al entrar: destacadas, publicadas, más nuevas que la última que viste y no más
// nuevas que la web que tienes (así se pueden escribir antes de publicar la versión). Sin «vista» (cuenta nueva o que
// nunca la guardó), solo las de los últimos 14 días (paso 217): ni todo lo de antes, ni nada.
export const DIAS_NUEVA = 14;
export function porMostrar(lista, vista, version = VERSION, hoy = new Date()) {
  const desde = new Date(hoy.getTime() - DIAS_NUEVA * 864e5).toLocaleDateString("en-CA");
  return lista.filter((n) => n.publicada && n.importancia === "destacada" && compararVersiones(n.version, version) <= 0
    && (vista ? compararVersiones(n.version, vista) > 0 : String(n.fecha ?? "") >= desde))
    .sort((a, b) => compararVersiones(b.version, a.version));
}

// Paso 216: las novedades vienen en cada PR, en docs/novedades.json, y se publican solas al unirlo (GitHub Pages).
// La tabla novedades (SQL 0044) queda para corregir o agregar algo sin PR: si las dos tienen la misma versión, manda
// la de la base. Una novedad del archivo que no cumple las reglas de la base no se muestra (tests/novedades.test.mjs
// la ataja antes de unir).
export const FOTO_DE_NOVEDAD = /^[a-z0-9][a-z0-9/_.-]*\.(png|jpe?g|webp)$/; // solo archivos de la propia web, como en la base
export function novedadValida(n) {
  return !!n && typeof n === "object" && /^\d+\.\d+\.\d+$/.test(n.version ?? "") && /^\d{4}-\d{2}-\d{2}$/.test(n.fecha ?? "")
    && typeof n.titulo === "string" && n.titulo.trim().length >= 1 && n.titulo.length <= 120
    && (n.texto == null || (typeof n.texto === "string" && n.texto.length <= 4000))
    && ["normal", "destacada"].includes(n.importancia ?? "normal")
    && (n.foto == null || (FOTO_DE_NOVEDAD.test(n.foto) && !n.foto.includes("..") && n.foto.length <= 200));
}
export function juntarNovedades(delRepo, deLaBase) {
  const todas = new Map();
  for (const n of delRepo ?? []) if (novedadValida(n))
    todas.set(n.version, { texto: "", foto: null, importancia: "normal", ...n, publicada: true, origen: "repo" });
  // Paso 217: si la de la base no trae foto, se queda la del archivo (las destacadas llevan foto).
  for (const n of deLaBase ?? []) todas.set(n.version, { ...n, foto: n.foto ?? todas.get(n.version)?.foto ?? null, origen: "base" });
  return [...todas.values()].sort((a, b) => compararVersiones(b.version, a.version));
}
