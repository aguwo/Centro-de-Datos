// Paso 9 del gestor: la revisión del domingo, para su tarjeta en «Te toca». La escribe el servidor en preferencias
// «revision-gestor»; lo que contestas, solo la web, en «revision-gestor-respuesta». Todo el texto va con textContent.
import { db, sesion, el, flotante, avisar } from "./base.js";

const CLAVE = "revision-gestor", RESPUESTA = "revision-gestor-respuesta";
let valor = null, respuesta = null, vuelta = 0, mirado = 0;

// La que todavía no contestas (o nada).
export const revisionPendiente = () => (valor?.id && respuesta?.id !== valor.id ? valor : null);

async function traer() {
  const esta = ++vuelta;
  let v = null, r = null;
  if (sesion.dueno === true) {
    const { data, error } = await db.from("preferencias").select("clave, valor").in("clave", [CLAVE, RESPUESTA]);
    if (error) return;
    v = data.find((x) => x.clave === CLAVE)?.valor ?? null;
    r = data.find((x) => x.clave === RESPUESTA)?.valor ?? null;
  }
  if (esta !== vuelta) return;
  valor = v; respuesta = r;
  document.dispatchEvent(new Event("reportes-postit")); // el gestor se redibuja con lo de «Te toca»
}
// «Hacerla» queda contestada recién cuando apruebas su encargo: si la propuesta vence o dices «no», la tarjeta vuelve.
export function anotarHecha(encargos) {
  const v = revisionPendiente();
  if (v?.mejora && encargos.some((e) => e.sesion === `mejora.${v.id.slice(0, 8)}` && ["curso", "duda", "listo"].includes(e.estado))) responderRevision("hacerla");
}
export function refrescarRevision(ahora = Date.now()) {
  if (ahora - mirado < 60e3) return;
  mirado = ahora;
  traer();
}

export async function responderRevision(que) {
  if (!revisionPendiente()) return;
  const antes = respuesta;
  respuesta = { id: valor.id, que, cuando: new Date().toISOString() };
  vuelta++;
  document.dispatchEvent(new Event("reportes-postit"));
  const { error } = await db.from("preferencias").upsert({ clave: RESPUESTA, valor: respuesta, actualizado: respuesta.cuando }, { onConflict: "owner_id,clave" });
  if (!error) return;
  respuesta = antes;
  document.dispatchEvent(new Event("reportes-postit"));
  avisar("No se pudo guardar tu respuesta: " + error.message);
}

const CAMBIO = { mejor: "mejor que antes", peor: "peor que antes", igual: "igual que antes", faltan: "sin con qué comparar" };
export function abrirRevision() {
  const v = valor;
  if (!v) return;
  const m = v.mejora, parrafo = (t, texto) => (texto ? el("p", {}, el("b", { textContent: `${t} ` }), texto) : "");
  const aparatos = (v.numeros?.aparatos ?? []).flatMap((a) => [
    el("h4", { textContent: `${a.aparato === "pc" ? "Computador" : "Celular"} · ${a.dias} ${a.dias === 1 ? "día medido" : "días medidos"}` }),
    el("ul", {}, ...a.semana.filter((x) => x.estado !== "faltan").map((x) => el("li", { className: `medida-caja m-${x.estado}` },
      el("div", {}, el("b", { textContent: x.nombre })), el("p", { textContent: x.texto }),
      el("small", { textContent: [x.meta && `Meta: ${x.meta}`, x.cambio === "faltan" ? CAMBIO.faltan : `${CAMBIO[x.cambio]} (${x.antes})`].filter(Boolean).join(" · ") }))))]);
  const d = flotante("Revisión de la semana", el("div", { className: "mediciones" },
    v.motivo ? el("p", { className: "medir-aviso", textContent: v.motivo }) : "",
    parrafo("La mejora anterior:", v.anterior),
    ...(m ? [el("h4", { textContent: m.titulo }), parrafo("Qué es:", m.que), parrafo("Por qué:", m.porque), parrafo("Cómo se sabrá:", m.como_se_sabe)] : []),
    v.nota ? el("p", { textContent: v.nota }) : "",
    ...(aparatos.length ? aparatos : [el("p", { textContent: "Esta vez no hay números." })])));
  d.classList.add("ancha");
}

document.addEventListener("dueno", traer);
document.addEventListener("visibilitychange", () => { if (!document.hidden) traer(); });
