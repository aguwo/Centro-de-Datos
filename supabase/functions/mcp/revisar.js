// Lo que se revisa al guardar: si ya existe algo muy parecido, si a la plata le falta la cuenta o la categoría y si una
// nota conviene ordenarla. Sin red y sin importar nada. Este archivo va igual en docs/js/revisar.js, para que la web siga
// las mismas reglas (tests/revisar.test.mjs revisa que no se separen). La medida de lo parecido es la de
// herramientas/medir-centro (servidor), más estricta donde aquí frenaría de más.

/** Los topes que avisan una sola vez, al pasarlos. El primero es la «nota larga» de secciones.ts. */
export const TOPES_NOTA = [10_000, 20_000, 40_000, 80_000];
const PALABRAS_IGUALES = 0.8, LETRAS_IGUALES = 0.9;

export const normalizar = (t) => String(t ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** Los pasos de un plan llevan el detalle en el título: se compara lo de antes. */
const nombreDe = (t) => normalizar(String(t ?? "").replace(/\.\s+Detalle:[^]*$/i, ""));

const VACIAS = new Set("a al con de del e el en la las lo los o para por que se un una y".split(" "));
const FECHAS = new Set(("enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre " +
  "lunes martes miercoles jueves viernes sabado domingo").split(" "));
/** Lo que distingue a propósito: números, romanos, una letra al final («Certamen B»), meses y días. */
const marcas = (n) => n.split(" ").filter((p, i, t) => /\p{N}/u.test(p) || /^(i{1,3}|iv|vi{0,3}|ix)$/.test(p) || FECHAS.has(p) || (i > 0 && i === t.length - 1 && p.length === 1)).join(" ");
const palabras = (n) => new Set(n.split(" ").filter((p) => p && !VACIAS.has(p)).map((p) => (p.length > 3 ? p.replace(/s$/, "") : p)));

function distancia(a, b) {
  let fila = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const nueva = [i];
    for (let j = 1; j <= b.length; j++) nueva[j] = Math.min(fila[j] + 1, nueva[j - 1] + 1, fila[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    fila = nueva;
  }
  return fila[b.length];
}

/** «igual», «palabras», «letras» (un error al escribir) o null. */
export function parecido(a, b) {
  const x = nombreDe(a), y = nombreDe(b);
  if (!x || !y) return null;
  if (x === y) return "igual";
  if (marcas(x) !== marcas(y)) return null;
  const p = palabras(x), q = palabras(y);
  const comunes = [...p].filter((w) => q.has(w)).length;
  if (comunes >= 2 && comunes / (p.size + q.size - comunes) >= PALABRAS_IGUALES) return "palabras";
  // «Ana» y «Ada» son dos personas; «vacaciones» y «vacasiones», un error: lo que cambia tiene que ser largo.
  // «Fernanda» y «Fernando» también son dos: el género al final no es un error.
  const sinGenero = (n) => n.replace(/[ao](?= |$)/g, "");
  if (sinGenero(x) === sinGenero(y)) return null;
  const distintas = [...p].filter((w) => !q.has(w)).concat([...q].filter((w) => !p.has(w)));
  const largo = Math.max(x.length, y.length);
  return largo <= 300 && distintas.every((w) => w.length >= 6) && 1 - distancia(x, y) / largo >= LETRAS_IGUALES ? "letras" : null;
}

/** El día en Chile (como dias.ts): a medianoche UTC es «solo fecha» y se deja tal cual. */
function diaDe(fecha) {
  const d = new Date(fecha);
  if (Number.isNaN(d.getTime())) return "";
  return d.getUTCHours() || d.getUTCMinutes() ? d.toLocaleDateString("sv-SE", { timeZone: "America/Santiago" }) : d.toISOString().slice(0, 10);
}

/** Otro día, u otra hora si las dos la traen («Ayudantía» a las 10 y a las 15). */
function otroMomento(a, b) {
  if (!a || !b) return false;
  if (diaDe(a) !== diaDe(b)) return true;
  const [x, y] = [new Date(a), new Date(b)];
  const conHora = (d) => d.getUTCHours() || d.getUTCMinutes();
  return Boolean(conHora(x) && conHora(y) && x.getTime() !== y.getTime());
}

/**
 * De lo que ya existe, lo que es casi lo mismo que `nuevo` ({ tipo, titulo, fecha, padre_id }). Lo demás se repite a
 * propósito: otro tipo, una tarea ya hecha, otro día u hora, algo de otras personas, o un título de hasta tres palabras en
 * otra carpeta («Entregar informe de laboratorio» de dos ramos). `suelto`: la carpeta de lo que no dijo dónde va; ahí no separa.
 */
export function parecidos(nuevo, existentes, { suelto = null } = {}) {
  const enCarpeta = (id) => id && id !== suelto;
  return existentes.filter((n) => {
    if (n.tipo !== nuevo.tipo || n.archivado || n.estado === "Hecho") return false;
    const otra = (n.padre_id ?? null) !== (nuevo.padre_id ?? null);
    if (n.compartido && otra) return false;
    if (otroMomento(nuevo.fecha, n.fecha)) return false;
    if (otra && enCarpeta(n.padre_id) && enCarpeta(nuevo.padre_id) && palabras(nombreDe(nuevo.titulo)).size <= 3) return false;
    return parecido(nuevo.titulo, n.titulo) !== null;
  });
}

/** Lo que buscar para encontrarlos: sin comillas, «or» ni guiones, que el buscador entiende como órdenes. */
export const textoParaBuscar = (titulo) => nombreDe(titulo).split(" ").filter((p) => p !== "or").join(" ").slice(0, 300);

/** Lo que le falta a un registro de plata. `tipoNodo` y `tipoOtro`: el tipo de lo que se mandó, o null. */
export function faltaEnRegistro(clase, tipoNodo, tipoOtro) {
  if (clase !== "gasto" && clase !== "ingreso") return [];
  return [...(tipoNodo === "cuenta" ? [] : ["cuenta"]), ...(clase === "gasto" && tipoOtro !== "categoria" ? ["categoria"] : [])];
}

/** Las que leen los programas por su título o su forma: no se dividen. */
const LEE_EL_CODIGO = /^(plan|wiki|diario|versiones de la web|capacidades de martita)\b/;

/** Pasó un tope con este cambio. `antes` es el largo que tenía (0 si es nueva). */
export function avisoLargo(titulo, antes, ahora) {
  const pasados = TOPES_NOTA.filter((t) => antes <= t && ahora > t);
  if (!pasados.length) return null;
  return `La nota ya tiene ${Math.round(ahora / 1000)} mil letras: ` + (LEE_EL_CODIGO.test(normalizar(titulo))
    ? "quítale lo que ya no vale (queda en el historial); no la dividas, la leen programas."
    : "conviene dejar una nota por tema o quitarle lo que ya no vale.");
}

/** Documentos que van cada uno en su nota. Dos o más como títulos de una misma nota = temas mezclados. */
const APARTE = /^(decision|idea|traspaso|reunion|receta|resumen de)\b/;
/** @returns {string | null} */
export function avisoMezcla(titulo, contenido) {
  if (LEE_EL_CODIGO.test(normalizar(titulo))) return null;
  let enCodigo = false;
  const titulos = [];
  for (const l of String(contenido ?? "").split("\n")) {
    if (/^\s*(```|~~~)/.test(l)) enCodigo = !enCodigo;
    const m = enCodigo ? null : l.match(/^(#{1,2})\s+(.+)/);
    if (m && APARTE.test(normalizar(m[2])) && normalizar(m[2]).split(" ").length >= 3) titulos.push(m[2].trim());
  }
  if (titulos.length < 2) return null;
  const corto = (t) => (t.length > 60 ? t.slice(0, 60).toWellFormed().trimEnd() + "…" : t);
  return `Parece mezclar temas («${corto(titulos[0])}» y «${corto(titulos[1])}»): cada uno se encuentra mejor en su propia nota.`;
}

const CORTA = 400;
const PLATA = /\$\s?\d|\b\d[\d.]*\s?(pesos|lucas?|clp)\b|\b\d+\s?mil pesos\b/i;
const GASTE = /\b(gaste|pague|compre|me costo|gasto de|gasto en|pago de)\b/;
const PENDIENTE = /^(tengo que|hay que|debo|recordar|acordarme|no olvidar|pendiente|tarea)\b|^(comprar|llamar|pagar|enviar|mandar|agendar|entregar|renovar|responder|avisar|devolver|retirar|imprimir|inscribir|cotizar|reservar)(le|me|les)? \S/;
/** «gasto», «tarea» o null. Solo notas cortas y con señales claras. */
export function pareceOtroTipo(titulo, contenido) {
  const cuerpo = String(contenido ?? "");
  if (cuerpo.length > CORTA) return null;
  const n = normalizar(titulo);
  if (PLATA.test(`${titulo}\n${cuerpo}`) && GASTE.test(`${n} ${normalizar(cuerpo)}`)) return "gasto";
  return PENDIENTE.test(n) ? "tarea" : null;
}

const A_UNA_IA = {
  gasto: "Parece un gasto: si lo es, va con anotar_registro (clase gasto) y no como nota.",
  tarea: "Parece algo por hacer: si lo es, cámbiale el tipo a tarea con actualizar_nodo.",
};
export const avisoOtroTipo = (titulo, contenido) => A_UNA_IA[pareceOtroTipo(titulo, contenido)] ?? null;

/** Los avisos de una nota al guardarla. `antes`: su largo anterior, o null si es nueva. Vacío si está todo bien. */
export function avisosDeNota({ titulo, contenido }, antes = null) {
  const largo = String(contenido ?? "").length;
  // Al editar solo se mira si creció: lo demás ya se dijo al crearla.
  return [
    antes === null ? avisoOtroTipo(titulo, contenido) : null,
    antes === null ? avisoMezcla(titulo, contenido) : null,
    avisoLargo(titulo, antes ?? 0, largo),
  ].filter(Boolean);
}
