// Paso 366: la vista de las mediciones (Ajustes → Tu cuenta). Lo que está fuera de meta, primero. Los números salen de
// medir-datos.js, sin IA. Todo con textContent.
import { db, el, flotante, avisar } from "./base.js";
import { resumir, resumirVidrio, aLaPrimera } from "./medir-datos.js";
import { traerMediciones, aparato, probarVidrio } from "./medir.js";

const ESTADO = { mal: "Fuera de meta", bien: "En meta", faltan: "Faltan datos", "sin-meta": "Sin meta todavía" };
const CAMBIO = { mejor: "Mejor que antes", peor: "Peor que antes", igual: "Igual que antes", faltan: "Para comparar faltan datos" };
const SEMANA = 7 * 864e5;

function tarjeta(t) {
  const li = el("li", { className: `medida-caja m-${t.estado}` },
    el("div", {}, el("b", { textContent: t.nombre }), el("span", { textContent: ESTADO[t.estado] })),
    el("p", { textContent: t.texto }),
    el("small", { textContent: [t.meta && `Meta: ${t.meta}`, t.antes ? `${CAMBIO[t.cambio]} (${t.antes})` : CAMBIO.faltan].filter(Boolean).join(" · ") }));
  return li;
}
async function encargos() {
  const ahora = Date.now();
  const { data, error } = await db.from("martita_mensajes").select("datos, creado")
    .or("datos->>encargo_listo.not.is.null,datos->>encargo_fallo.not.is.null").gte("creado", new Date(ahora - 2 * SEMANA).toISOString()).limit(1000);
  if (error) return null;
  const dice = ({ bien, total }) => (total < 5 ? "" : `${bien} de ${total}`);
  const a = aLaPrimera(data, ahora - SEMANA, ahora + 6e4), b = aLaPrimera(data, ahora - 2 * SEMANA, ahora - SEMANA);
  const cambio = a.total < 5 || b.total < 5 ? "faltan" : a.bien / a.total === b.bien / b.total ? "igual" : a.bien / a.total > b.bien / b.total ? "mejor" : "peor";
  return { nombre: "Encargos que salen bien a la primera (7 días)", meta: "", estado: dice(a) ? "sin-meta" : "faltan", texto: dice(a) || "Faltan datos", antes: dice(b), cambio };
}

export async function abrirMediciones() {
  const cuerpo = el("div", { className: "mediciones" }, el("p", { textContent: "Juntando los números…" }));
  const d = flotante("Mediciones de la web", cuerpo);
  d.classList.add("ancha");
  let ver = aparato();
  const [{ filas, sinTabla, falla }, bien] = await Promise.all([traerMediciones(), encargos()]);
  const pintar = () => {
    const r = resumir(filas, ver), vidrio = resumirVidrio(filas, ver);
    const elegir = el("div", { className: "medir-aparatos", role: "group", ariaLabel: "Aparato" }, ...[["pc", "Computador"], ["celular", "Celular"]].map(([k, t]) =>
      el("button", { type: "button", className: "pildora", textContent: t, ariaPressed: String(ver === k), onclick: () => { ver = k; pintar(); } })));
    const probar = el("button", { type: "button", className: "pildora", textContent: "Probar el vidrio", disabled: ver !== aparato(), onclick: async () => {
      d.close();
      avisar("Probando el vidrio, 12 segundos: no toques nada…");
      const salio = await probarVidrio();
      avisar(salio ? "Listo." : "Se cortó la prueba: deja la pestaña a la vista.");
      if (salio) abrirMediciones();
    } });
    cuerpo.replaceChildren(elegir,
      sinTabla ? el("p", { className: "medir-aviso", textContent: "Falta aplicar la base de datos: por ahora solo se ve lo medido en este equipo." }) : "",
      falla ? el("p", { className: "medir-aviso", textContent: "No pude leer la base: se ve solo lo de este equipo." }) : "",
      el("p", { textContent: r.version ? `Versión ${r.version}${r.antesDe ? `, comparada con la ${r.antesDe}` : ""}. En rojo: lo que todavía no llega a la meta; al comienzo es el punto de partida, no una falla.`
        : "Todavía no hay nada medido en este aparato." }),
      el("ul", {}, ...[...r.tarjetas, ...(bien ? [bien] : [])].map(tarjeta)),
      el("h4", { textContent: "El efecto de vidrio" }),
      el("p", { textContent: vidrio ? `${vidrio.con} cuadros por segundo con vidrio y ${vidrio.sin} sin él (versión ${vidrio.version}). ${vidrio.pesa ? "Pesa: conviene aliviarlo." : "No se nota que pese."}` : "No se mide todavía: toca «Probar el vidrio» en el aparato que quieras medir." }),
      probar,
      el("h4", { textContent: "No se mide todavía" }),
      el("p", { textContent: "Botones que ofrecen algo imposible sin llegar a fallar. Lo que gastan el tiempo real y el servidor (los datos bajados son solo las consultas de esta web, sin comprimir)." }),
      el("p", { className: "medir-aviso", textContent: "Se guardan solo números por día, versión y aparato: nunca textos, títulos, notas ni nada de Claves." }));
  };
  pintar();
}
