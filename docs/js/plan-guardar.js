// Paso 330: lo que la web escribe de un plan sin pasar por Martita (editar sus pasos, marcar uno hecho y crear uno a mano).
// Qué se escribe lo decide plan-editar.js; aquí se lee de nuevo justo antes y cada cambio se hace solo si nadie tocó lo mismo
// entremedio (actualizado_en). Nada se borra: un paso quitado se archiva.
import { db, datos } from "./base.js";
import { tareasDe, componer } from "./plan-tareas.js";
import { borradorDe, guardarPasos, marcarEnNota, quitarCosa, limpiarPaso } from "./plan-editar.js";
import { sinSesiones, leerAvance, pasoDe } from "./avance-datos.js";
import { leerPlan, clave } from "./plan-datos.js";

const CAMBIO = "cambió mientras tanto; inténtalo de nuevo";
const fallo = (error) => { if (error) throw new Error(error.message); };

export async function leerParaEditar(id) {
  const { data: nota, error } = await db.from("nodos").select("id, contenido, actualizado_en").eq("id", id).eq("owner_id", datos.yo).single();
  fallo(error);
  const ids = tareasDe(nota.contenido), tareas = new Map();
  for (let i = 0; i < ids.length; i += 100) {
    const r = await db.from("nodos").select("id, titulo, estado, contenido, actualizado_en, tipos!inner(clave)").eq("tipos.clave", "tarea").in("id", ids.slice(i, i + 100)).eq("archivado", false).is("compartido_en", null);
    fallo(r.error);
    for (const x of r.data) tareas.set(x.id, x);
  }
  return { nota, tareas };
}
// Solo si sigue como se leyó.
async function cambiar(antes, cambio, que) {
  const { data, error } = await db.from("nodos").update(cambio).eq("id", antes.id).eq("actualizado_en", antes.actualizado_en).select("id, actualizado_en");
  fallo(error);
  if (!data?.length) throw new Error(`${que} ${CAMBIO}`);
  return data[0];
}

export async function guardarBorrador(planId, borrador, encargos) {
  const { nota, tareas } = await leerParaEditar(planId), compuesta = componer(nota.contenido, tareas);
  const aMano = sinSesiones({ planId, pasos: leerPlan(compuesta).pasos, contenido: compuesta, encargos });
  const r = guardarPasos({ planId, nota: nota.contenido, tareas, borrador, encargos, aMano });
  if (r.error) throw new Error(r.error);
  let escritas = 0;
  try {
    for (const { id, ...cambio } of r.tareas) { await cambiar(tareas.get(id), cambio, "Una tarea"); escritas++; }
    if (r.nota !== nota.contenido) await cambiar(nota, { contenido: r.nota }, "El plan");
  } catch (e) {
    if (escritas) e.message = `${e.message}. Parte quedó guardada en las tareas: toca «Listo» de nuevo para terminar.`;
    throw e;
  }
  // El paso quitado sale también de su proyecto, salvo que sea paso de otro plan. Al archivo, de donde se puede sacar.
  // El plan ya quedó guardado: si esto falla no hay nada que repetir, solo se avisa.
  try {
    for (const id of r.quitadas) {
      const { data, error } = await db.from("conexiones").select("destino_id").eq("origen_id", id).eq("relacion", "paso_de").neq("destino_id", planId).is("valido_hasta", null);
      fallo(error);
      if (!data.length) await cambiar(tareas.get(id), { archivado: true }, "Una tarea");
    }
  } catch { return "La tarea del paso quitado no se pudo archivar: archívala en su proyecto."; }
}

// Marca hecho el paso n, si sigue siendo el que viste; con «cosa», solo esa de las que faltan (y el paso, si era la última).
// resta: lo que además se comprueba solo (un PR sin unir): mientras quede algo, el paso no se da por hecho.
// Devuelve { terminado: ¿quedó el paso?, deshacer } (sin «deshacer» si no había nada que guardar).
export async function marcarHecho(planId, n, visto, cosa = null, resta = []) {
  const { nota, tareas } = await leerParaEditar(planId), paso = borradorDe(nota.contenido, tareas).base[n - 1];
  if (!paso || clave(paso.texto) !== clave(limpiarPaso(visto))) throw new Error("El plan cambió: míralo de nuevo antes de marcarlo.");
  const antes = paso.id ? tareas.get(paso.id) : nota;
  let sin = null;
  if (cosa) {
    const pasos = paso.id ? [] : leerPlan(nota.contenido).pasos;
    sin = quitarCosa(antes.contenido, cosa, paso.id ? undefined : (l) => { const f = leerAvance(`## Avance\n${l}`)[0]; return !!f && pasoDe(pasos, f) === n - 1; }, resta);
    // Una tarea reabierta dice «que confirmes» solo en la nota armada, no en ella: confirmarla es marcarla.
    if (!sin && !(paso.id && antes.estado !== "Hecho" && /^que confirmes/i.test(cosa))) return { terminado: false, deshacer: null }; // se marcó desde otra pantalla
    if (!sin && resta.length) throw new Error(`Todavía falta ${resta.join(", ")}.`);
  }
  const cambio = sin ? { contenido: sin.contenido, ...(paso.id && !sin.quedan.length && { estado: "Hecho" }) } : paso.id ? { estado: "Hecho" } : { contenido: marcarEnNota(nota.contenido, n, paso.texto) };
  const quedo = await cambiar(antes, cambio, "El paso");
  return { terminado: !sin?.quedan.length, deshacer: async () => {
    // El cerebro pudo anotar encima: se deja la tarea como estaba. La nota, solo si nadie más la tocó.
    if (!paso.id) return cambiar({ ...antes, ...quedo }, { contenido: antes.contenido }, "El plan");
    // Con varios «Ya lo hice» seguidos, deshacer el primero borraría los otros: solo si nadie la tocó después.
    if (sin) return cambiar({ ...antes, ...quedo }, { estado: antes.estado, contenido: antes.contenido }, "El paso");
    const { error } = await db.from("nodos").update({ estado: antes.estado, contenido: antes.contenido }).eq("id", antes.id);
    fallo(error);
  } };
}

export const proyectos = () => [...(datos.nodo?.values() ?? [])].filter((n) => n.tipos?.clave === "proyecto" && n.owner_id === datos.yo && !n.compartido_en && !n.archivado)
  .sort((a, b) => a.titulo.localeCompare(b.titulo));

// Un plan nuevo para escribir sus pasos a mano. Devuelve su id.
export async function crearPlanAMano(titulo, caja) {
  const hoy = new Date(), dos = (n) => String(n).padStart(2, "0"), tipo = datos.tipo.get("nota")?.id;
  if (!tipo) throw new Error("No encontré el tipo «nota».");
  const { data, error } = await db.from("nodos").insert({ tipo_id: tipo, titulo: `Plan ${hoy.getFullYear()}-${dos(hoy.getMonth() + 1)}-${dos(hoy.getDate())}: ${titulo}`,
    contenido: "## Idea\nSin sesiones: los pasos los haces tú.\n\n## Pasos\n\n## Hitos", ...(caja && { padre_id: caja }) }).select("id").single();
  fallo(error);
  return data.id;
}
