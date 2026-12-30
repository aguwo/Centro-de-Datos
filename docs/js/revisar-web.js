// Las reglas de revisar.js con los datos de la web. Sin DOM ni base.js: también lo usan los bloques (bloques-servicios.js).
import { avisoLargo, avisoMezcla, parecidos, pareceOtroTipo } from "./revisar.js";

const carpetaBandeja = (datos) => datos.todos.find((n) => !n.padre_id && n.titulo === "Bandeja")?.id ?? null;

/** Lo que ya existe y es casi lo mismo que `nuevo` ({ tipo: clave, titulo, fecha, padre_id }), como los nodos de la web. */
export function parecidosEnLaWeb(datos, nuevo) {
  const suelto = carpetaBandeja(datos);
  const existentes = datos.todos.filter((n) => n.tipos.clave === nuevo.tipo).map((n) => ({ tipo: n.tipos.clave, titulo: n.titulo,
    fecha: n.fecha, estado: n.estado, archivado: n.archivado, padre_id: n.padre_id, compartido: !!n.compartido_en, nodo: n }));
  return parecidos({ ...nuevo, padre_id: nuevo.padre_id || suelto }, existentes, { suelto }).map((x) => x.nodo);
}

const EN_PANTALLA = { gasto: "Parece un gasto: quizá va en «Anotar».", tarea: "Parece algo por hacer: quizá va como tarea." };
/** Los avisos de una nota, dichos para una persona. `antes`: su largo anterior, o null si es nueva. */
export function avisosDeNotaEnPantalla(titulo, contenido, antes = null) {
  const largo = String(contenido ?? "").length;
  return [
    antes === null ? EN_PANTALLA[pareceOtroTipo(titulo, contenido)] : null,
    antes === null ? avisoMezcla(titulo, contenido) : null,
    avisoLargo(titulo, antes ?? 0, largo),
  ].filter(Boolean);
}

/**
 * La cuenta (y, en un gasto, la categoría) del último gasto o ingreso anotado cuyas cosas siguen existiendo.
 * `registros` va del más viejo al más nuevo.
 */
export function ultimosUsados(registros, nodo, clase) {
  const es = (id, tipo) => (nodo.get(id)?.tipos.clave === tipo ? id : null);
  let cuenta = null, categoria = null;
  for (let i = registros.length - 1; i >= 0 && !(cuenta && (categoria || clase !== "gasto")); i--) {
    const r = registros[i];
    if (r.clase !== clase) continue;
    cuenta ??= es(r.nodo_id, "cuenta");
    if (clase === "gasto") categoria ??= es(r.otro_id, "categoria");
  }
  return { cuenta, categoria };
}
