// Las propiedades «opcionales» de un tipo (SQL 0063): existen y se pueden escribir, pero no llenan la ficha de campos vacíos.
// Las de un grupo que ya usas (la despensa) se ven como siempre; los nutrientes, solo donde tienen un valor o si los pides.
// Sin DOM: tests/opcionales.test.mjs.
export const NUTRIENTES = "nutrientes";
/** En disposiciones: lo que pediste usar, aunque todavía no tenga ningún valor (ej. «usa:despensa»). */
export const llaveDeUso = (grupo) => "usa:" + grupo;
const tiene = (v) => v !== undefined && v !== null && v !== "";

/** ¿Sale entre las de siempre? props: las del tipo; cosas: las de ese tipo que tienes. Un grupo en uso va entero. */
export function seUsa(p, props, cosas, disposiciones) {
  if (!p.opcional) return true;
  if (p.grupo === NUTRIENTES) return false;
  const suyas = props.filter((x) => x.opcional && x.grupo === p.grupo);
  return !!disposiciones?.has(llaveDeUso(p.grupo)) || cosas.some((n) => suyas.some((x) => tiene(n.props?.[x.clave])));
}

/** Los nutrientes que mandó la función «alimentos», listos para guardar: solo números de verdad. Lo que falta no se escribe. */
export const nutrientesDe = (x) => Object.fromEntries(Object.entries(x?.nutrientes ?? {})
  .filter(([k, v]) => /^[a-z0-9_]{1,40}_100g$/.test(k) && typeof v === "number" && Number.isFinite(v) && v >= 0));
