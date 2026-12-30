// Paso 255: los reportes sin resolver, para pegarlos como post-its rojos en el escritorio de la cuenta dueña
// (los dibuja postits.js). Se traen al entrar, al reportar o cambiar uno, y al volver a la pestaña. Al marcarlos
// «Arreglado» o «No se arregla» en Ajustes → Reportes dejan de salir. Dónde pegaste cada uno queda en
// preferencias, clave «postits-reportes»: { id: { x, y } } (la tabla reportes no deja guardar eso).
import { db, sesion, nombreDe, avisar } from "./base.js";

const PENDIENTES = ["nuevo", "visto", "en_arreglo"];
const CLAVE = "postits-reportes";
let lista = [], lugares = {}, vuelta = 0;

export const reportesPendientes = () => lista.map((r) => ({ ...r, de: nombreDe(r.owner_id), lugar: lugares[r.id] }));

async function traer() {
  const esta = ++vuelta;
  let filas = [], donde = {};
  if (sesion.dueno === true) {
    const [r, p] = await Promise.all([
      db.from("reportes").select("id, owner_id, creado, clase, que_paso, estado, contexto").in("estado", PENDIENTES).order("creado", { ascending: false }).limit(100),
      db.from("preferencias").select("valor").eq("clave", CLAVE).maybeSingle(),
    ]);
    if (r.error || p.error) return; // sin conexión (o sin el SQL 0045): queda lo que había
    // La base ya lo cuida; esto además deja fuera lo resuelto si la respuesta trajera de más.
    const yo = (await db.auth.getSession()).data.session?.user.id;
    filas = r.data.filter((x) => PENDIENTES.includes(x.estado)).map((x) => ({ ...x, propio: x.owner_id === yo }));
    donde = p.data?.valor ?? {};
  }
  if (esta !== vuelta) return; // llegó una más nueva (por ejemplo, saliste de la cuenta)
  lista = filas; lugares = donde;
  document.dispatchEvent(new Event("reportes-postit"));
}

// Con el gestor abierto: lo que reportaste desde otro aparato aparece sin recargar (como mucho una consulta por minuto).
let mirado = 0;
export function refrescarReportes(ahora = Date.now()) {
  if (ahora - mirado < 60e3) return;
  mirado = ahora;
  traer();
}

export async function moverReporte(id, lugar) {
  // Solo se guardan los lugares de los que siguen pendientes: así no crece para siempre.
  lugares = Object.fromEntries(lista.map((r) => [r.id, r.id === id ? lugar : lugares[r.id]]).filter(([, l]) => l));
  vuelta++; // lo que venga en camino traería el lugar viejo
  document.dispatchEvent(new Event("reportes-postit"));
  const { error } = await db.from("preferencias").upsert({ clave: CLAVE, valor: lugares, actualizado: new Date().toISOString() }, { onConflict: "owner_id,clave" });
  if (error) avisar("No se pudo guardar dónde quedó: " + error.message);
}

document.addEventListener("dueno", traer);
document.addEventListener("reportes", traer);
document.addEventListener("visibilitychange", () => { if (!document.hidden) traer(); });
