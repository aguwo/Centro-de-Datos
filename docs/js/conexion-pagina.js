// Cómo se conecta una página de la galería con el centro: cuál es tu carpeta de esa página, qué le falta para funcionar y
// dónde queda lo nuevo. Las cosas se miran donde están: la página nunca las copia. Sin DOM: tests/conexion-pagina.test.mjs.
import { esProgramado } from "./vista-carpeta.js";

// Una fila en disposiciones por página de la galería: [{ carpeta }]. Sigue ahí aunque la saques de la barra: por eso, al
// volver a agregarla, vuelve la misma y no otra.
const LLAVE = "galeria:";
export const llaveDeGaleria = (pagina) => LLAVE + pagina;
export const carpetaMarcada = (columnas) => (typeof columnas?.[0]?.carpeta === "string" ? columnas[0].carpeta : null);
/** Qué página de la galería es esta carpeta (su id), o null. */
export function paginaDeGaleria(disposiciones, carpeta) {
  for (const [k, v] of disposiciones) if (k.startsWith(LLAVE) && carpeta && carpetaMarcada(v) === carpeta) return k.slice(LLAVE.length);
  return null;
}
/** Las que se agregaron antes de que existiera la marca: tuyas, con el nombre y el ícono de la página y con bloques puestos. */
export const sinMarcar = (p, { nodos, disposiciones, yo }) => (p.sinAntiguas ? [] : nodos).filter((n) => n.owner_id === yo && n.tipos.clave === "area" && n.props?.icono === p.icono
  && (n.titulo === p.nombre || (n.titulo.startsWith(p.nombre + " ") && /^\d+$/.test(n.titulo.slice(p.nombre.length + 1))))
  && !paginaDeGaleria(disposiciones, n.id) && (disposiciones.get("carpeta:" + n.id) ?? disposiciones.get("tipo:area") ?? []).some(esProgramado))
  .sort((a, b) => disposiciones.has("pagina:" + b.id) - disposiciones.has("pagina:" + a.id) || a.titulo.localeCompare(b.titulo))[0]?.id ?? null;

/** Lo primero que le falta a la página para funcionar ({ alguno, texto, boton }), o null. */
export const loQueFalta = (p, nodos) => p.necesita.find((x) => !nodos.some((n) => x.alguno.includes(n.tipos.clave))) ?? null;

/**
 * Dónde viven ya las cosas de un tipo: la carpeta tuya con más de la mitad de ellas, o null si no hay o están repartidas (ahí
 * va en la de la página). Lo suelto no cuenta, ni los pasos de un plan, que están donde su plan.
 */
export function dondeViven(tipo, { nodos, nodo, tipos, conexiones = [], yo }) {
  const pasos = new Set(conexiones.filter((c) => c.relacion === "paso_de").map((c) => c.origen_id));
  const cuantas = new Map();
  let total = 0;
  for (const n of nodos) {
    if (n.tipos.clave !== tipo || n.owner_id !== yo || n.compartido_en || pasos.has(n.id)) continue;
    const p = nodo.get(n.padre_id), cabe = p && tipos.get(p.tipos.clave)?.contiene;
    if (!p || p.owner_id !== yo || p.compartido_en || !(cabe?.includes("*") || cabe?.includes(tipo))) continue;
    total++;
    cuantas.set(p.id, (cuantas.get(p.id) ?? 0) + 1);
  }
  const [id, n] = [...cuantas].sort((a, b) => b[1] - a[1])[0] ?? [];
  return n > total / 2 ? id : null;
}

const NOMBRES = { cuenta: ["cuenta", "cuentas"], categoria: ["categoría", "categorías"], suscripcion: ["suscripción", "suscripciones"], tarea: ["tarea", "tareas"], evento: ["evento", "eventos"], habito: ["hábito", "hábitos"], objetivo: ["objetivo", "objetivos"] };
/** «2 cuentas, 5 categorías»: lo que la página ya reconoce en tu centro. Vacío si no hay nada. */
export function loQueReconoce(p, nodos) {
  const tipos = [...new Set([...p.necesita.flatMap((x) => x.alguno), ...p.muestra])].filter((t) => NOMBRES[t]);
  return tipos.map((t) => [t, nodos.filter((n) => n.tipos.clave === t).length]).filter(([, n]) => n).map(([t, n]) => `${n} ${NOMBRES[t][n === 1 ? 0 : 1]}`).join(", ");
}

/** La vista con los bloques nuevos: antes de la última sección si es la de lo guardado ahí; si no había vista, con ella. */
export function sumarBloques(vista, nuevos, propio) {
  if (!vista.length) return [...nuevos, propio];
  const i = esProgramado(vista.at(-1)) ? vista.length : vista.length - 1;
  return [...vista.slice(0, i), ...nuevos, ...vista.slice(i)];
}
