// Paso 277 (B4b-3): la forma «Marcas». Muestra los registros de una clase (1 = sí, 0 = no) de UNA cosa (casi siempre la
// carpeta de la página, «esta carpeta»): tu porcentaje con una barra, un cuadrito por registro y los botones para anotar
// el de hoy (tocar el mismo otra vez lo borra). Sirve para cualquier cosa que se marque con sí o no: la asistencia a un
// ramo, un hábito, un riego. No sabe nada de ramos: la clase, lo que dicen los botones y el mínimo vienen de la sección.
//
// La sección guarda `marcas: { clase, si, no, minimo }` (marcasLimpias). Sin nada, la asistencia: «Fui» y «Falté», sin mínimo.
// El mínimo (0 a 100) sale, en este orden, de la propiedad `asistencia_minima` de la cosa si la tiene o de `marcas.minimo`.
import { el, datos, db, escribir, dia } from "./base.js";
import { hoyTexto, corto } from "./fechas.js";
import { icono, progreso } from "./dibujos.js";
import { POR_OMISION, resumenDeMarcas, minimoDeMarcas, estaBajo, accionDeHoy } from "./marcas-datos.js";

export function marcas([n], extra) {
  const op = { ...POR_OMISION, ...(extra?.s?.marcas ?? {}) };
  const registros = datos.registros.filter((r) => r.clase === op.clase && r.nodo_id === n.id).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const r = resumenDeMarcas(registros), minimo = minimoDeMarcas(n, op), bajo = estaBajo(r, minimo);
  const deHoy = registros.find((x) => dia(x.fecha) === hoyTexto());
  const anotar = (valor) => {
    const a = accionDeHoy(deHoy && { ...deHoy, valor: Number(deHoy.valor) }, valor);
    return escribir(a.hacer === "borrar" ? db.from("registros").delete().eq("id", a.id)
      : a.hacer === "cambiar" ? db.from("registros").update({ valor }).eq("id", a.id)
      : db.from("registros").insert({ clase: op.clase, nodo_id: n.id, valor }));
  };
  const boton = (nombre, valor) => el("button", { type: "button", ariaPressed: String(!!deHoy && Number(deHoy.valor) === valor), onclick: () => anotar(valor) },
    icono(valor ? "si" : "no"), nombre);
  return el("div", { className: "marcas-bloque" + (bajo ? " baja" : "") },
    registros.length ? el("div", { className: "resumen-marcas" },
      el("div", { className: "cifra-marcas" }, el("strong", { textContent: Math.round(r.porcentaje * 100) + "%" }), el("small", { textContent: `${r.si} de ${r.total}` })),
      progreso(r.porcentaje, minimo),
      el("div", { className: "puntos" }, ...registros.map((x) => {
        const si = Number(x.valor) === 1;
        return el("i", { className: si ? "fui" : "falte", title: `${corto(dia(x.fecha))}: ${si ? op.si : op.no}` }, icono(si ? "si" : "no"));
      })))
      : el("p", { className: "nada-seccion", textContent: "Todavía no anotas ninguna." }),
    el("div", { className: "hoy-marcas" }, el("span", { textContent: "Hoy:" }), boton(op.si, 1), boton(op.no, 0)));
}
