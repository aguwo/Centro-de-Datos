// Paso 6 del gestor: la tarjeta con lo que va a pasar se abre en la misma fila de «Te toca». Aquí se decide qué mostrar y
// dónde; son funciones puras, con pruebas (tests/confirmar-fila.test.mjs). La tarjeta, sus botones y lo que mandan son los
// del chat (tarjetas-datos.js): aquí no se aprueba nada ni se arma otro «sí».
import { tarjetaDe, propuestaDe, resumenDeResultado } from "./tarjetas-datos.js";

const SIN_SALIR = 60e3, SIN_RESPUESTA = 10 * 60e3;
const SIGUE = ["espera", "contestando", "fallo", "dudoso"]; // lo que salió mal se queda hasta que lo cierres

// Lo tuyo que ya estaba al tocar: lo que no está aquí es lo que mandó ese toque. Lo que no alcanzó a salir no cuenta,
// porque al reintentarlo se manda con el mismo id.
export const yaEstaban = (filas) => new Set(filas.filter((f) => f.autor !== "martita" && f.estado !== "error").map((f) => f.id));

const delPaso = (p, plan, paso) => !!plan && p?.plan?.id === plan && p.plan.paso === paso;

// c: { x (la fila), antes (yaEstaban) y desde } si tocaste un botón que le escribe a Martita; { x, propuesta: true } si la
// fila ya tenía una propuesta esperando. Devuelve { fase, t?, texto?, propuesta?, mensaje? }:
//   espera (todavía no contesta) · tarjeta · texto (contestó sin tarjeta, o no salió) · hecho (ya está: soltar la fila) · nada
export function confirmacion({ c, filas, encargos = [], ahora = Date.now() }) {
  let f;
  if (c.propuesta) {
    // En un encargo que espera, su id es el del mensaje que lo propuso (encargos-datos.js).
    const { x } = c, dicho = x.encargo ? filas.find((y) => y.id === x.encargo.id) : filas.findLast((y) => delPaso(propuestaDe(y), x.plan, x.paso));
    const id = propuestaDe(dicho)?.id;
    f = id ? filas.find((y) => propuestaDe(y)?.id === id) : dicho; // si la repitió, la tarjeta es la de la primera vez
    if (!f) return { fase: "nada" };
  } else {
    const mio = filas.find((y) => y.autor !== "martita" && !c.antes.has(y.id));
    if (!mio) return { fase: ahora - c.desde > SIN_SALIR ? "nada" : "espera" };
    if (mio.estado === "error") return { fase: "texto", texto: mio.error || "No se envió." };
    f = filas.find((y) => y.autor === "martita" && y.responde_a === mio.id);
    if (!f) return { fase: ahora - c.desde > SIN_RESPUESTA ? "nada" : "espera" };
  }
  const propuesta = propuestaDe(f);
  // Tu «sí» o tu «no» que no alcanzó a salir.
  if (filas.slice(filas.indexOf(f) + 1).some((y) => y.autor !== "martita" && y.estado === "error" && /^(sí|no)$/i.test(y.texto))) {
    return { fase: "texto", texto: "Tu respuesta no se envió. Contéstala en el chat.", propuesta };
  }
  const t = tarjetaDe(f, filas, encargos, ahora);
  if (t?.titulo) return { fase: SIGUE.includes(t.estado) ? "tarjeta" : "hecho", t, propuesta, mensaje: f.id };
  const d = f.datos ?? {}, texto = resumenDeResultado(f.texto).resumen;
  return { fase: d.encargado || d.programado || d.desprogramado ? "hecho" : "texto", texto, propuesta };
}

// La fila que tocaste se queda donde estaba aunque los datos cambien: al proponerse, «Comenzar» pasaría a ser otra fila,
// «espera tu sí», en el otro grupo. Esa otra no se repite.
export function conFijada(tocan, parten, c, v) {
  const propuesta = v?.propuesta;
  if (!c) return { tocan, parten };
  const { x } = c;
  const misma = (r) => r.k === x.k || (!!propuesta && r.tipo === "si" && (r.encargo?.id === v.mensaje || delPaso(propuesta, r.plan, r.paso)));
  const a = tocan.filter((r) => !misma(r)), b = parten.filter((r) => !misma(r)), suyo = c.partir ? b : a;
  suyo.splice(Math.min(c.pos, suyo.length), 0, x);
  return { tocan: a, parten: b };
}
