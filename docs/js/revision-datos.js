// Paso 9 del gestor: los números de la revisión del domingo, sin IA (tests/revision.test.mjs). La semana que termina se
// compara con la anterior; y lo medido hasta la versión de la mejora anterior, con lo medido después.
import { TARJETAS, MEDIDAS, juntar, porVersion, aLaPrimera } from "./medir-datos.js";
import { compararVersiones } from "./version.js";

const DIA = 864e5;
const diaDe = (t) => new Date(t).toLocaleDateString("sv-SE", { timeZone: "America/Santiago" });
const junto = (filas) => {
  const v = {};
  for (const f of filas) v[f.metrica] = juntar(v[f.metrica], f);
  return v;
};

// Dos tandas de filas de un aparato, tarjeta por tarjeta. todas: para la línea base de «no gastar más».
function comparar(antes, ahora, todas) {
  const a = junto(antes), b = junto(ahora), versiones = [...porVersion(todas, todas[0]?.aparato)];
  return TARJETAS.map((t) => {
    const ref = t.referencia ? versiones.map(([, v]) => t.referencia(v)).find((x) => x !== null) ?? null : null;
    const x = t.leer(b, ref), y = t.leer(a, ref);
    return { id: t.id, nombre: t.nombre, meta: t.meta ?? "", texto: x?.texto ?? "Faltan datos", antes: y?.texto ?? "Faltan datos",
      estado: !x ? "faltan" : !t.meta || x.cumple === undefined ? "sin-meta" : x.cumple ? "bien" : "mal",
      cambio: !x || !y ? "faltan" : x.valor === y.valor ? "igual" : x.valor < y.valor ? "mejor" : "peor" };
  });
}

// filas: las de mediciones. mensajes: los de encargos terminados. desdeVersion: la que había al proponer la mejora anterior.
export function numerosDeRevision(filas, mensajes, { ahora = Date.now(), desdeVersion = "" } = {}) {
  const utiles = filas.filter((f) => f.metrica in MEDIDAS);
  const semana = diaDe(ahora - 7 * DIA), previa = diaDe(ahora - 14 * DIA);
  const aparatos = ["pc", "celular"].flatMap((aparato) => {
    const de = utiles.filter((f) => f.aparato === aparato);
    if (!de.length) return [];
    const dias = [...new Set(de.map((f) => f.dia))].sort();
    return [{ aparato, dias: dias.length, desde: dias[0], version: [...porVersion(de, aparato).keys()].at(-1),
      semana: comparar(de.filter((f) => f.dia > previa && f.dia <= semana), de.filter((f) => f.dia > semana), de),
      ...(desdeVersion && { mejora: comparar(de.filter((f) => compararVersiones(f.version, desdeVersion) <= 0), de.filter((f) => compararVersiones(f.version, desdeVersion) > 0), de) }) }];
  });
  const esta = aLaPrimera(mensajes, ahora - 7 * DIA, ahora + 6e4), antes = aLaPrimera(mensajes, ahora - 14 * DIA, ahora - 7 * DIA);
  return { aparatos, encargos: { esta, antes } };
}
