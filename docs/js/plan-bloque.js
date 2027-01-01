// «Plan de hoy» dentro de un bloque: qué va (lo calcula hoy.js, como siempre) y marcarlo. Lo marcado sigue a la vista
// hasta mañana, y primero se ve el ✓ y un instante después se guarda (la tarjeta baja).
import { datos } from "./base.js";
import { formulario } from "./panel.js";
import { hoyTexto, sumarDias, lunes, sinHoraISO } from "./fechas.js";
import { icono } from "./dibujos.js";
import { completar, reabrir } from "./acciones.js";
import { tocarHabito, avanceDe } from "./salud.js";
import { loDelDia, porHacer } from "./hoy.js";

let diaDe = "", marcadas = [];
const pendiente = new Map(); // id -> { marcada, hecha }: cómo quedó su casilla, mientras se guarda
let cambios = 0;
/** Para la firma de los bloques: lo marcado se dibuja antes de que cambien los datos. */
export const firmaDelPlan = () => cambios;
const alDia = (hoy) => { if (diaDe !== hoy) { diaDe = hoy; marcadas = []; } };
const dibujoDe = (nombre) => icono(nombre).innerHTML;

/** centro.plan(): { hoy, cosas (en su orden), semana: 7 días de lunes a domingo con cuántas van }. */
export function planParaBloque(refDe) {
  const hoy = hoyTexto();
  alDia(hoy);
  const yaHecha = (x) => marcadas.indexOf(x.n.id);
  const plan = loDelDia(hoy, hoy, marcadas).sort((a, b) => a.hecha - b.hecha || (a.hecha ? yaHecha(a) - yaHecha(b) || (a.ini ?? 99) - (b.ini ?? 99) : porHacer(a, b)));
  const semana = Array.from({ length: 7 }, (_, i) => {
    const d = sumarDias(lunes(hoy), i), deEse = d === hoy ? plan : loDelDia(d, hoy), f = new Date(d + "T12:00");
    return { dia: d, letra: f.toLocaleDateString("es-CL", { weekday: "narrow" }), numero: f.getDate(), hechas: deEse.filter((x) => x.hecha).length, de: deEse.length };
  });
  return { hoy, semana, cosas: plan.map((x) => {
    const p = pendiente.get(x.n.id), [simbolo, ...textos] = x.meta;
    return { ref: refDe(x.n.id), clase: x.clase, titulo: x.n.titulo, hecha: p ? p.hecha : x.hecha, marcada: p ? p.marcada : x.hecha, recien: !!p?.marcada,
      marcable: !!x.alternar, ahora: !!x.ahora, atrasada: !!x.atrasada, color: x.color, dibujo: dibujoDe(x.icono), simbolo: dibujoDe(simbolo), texto: textos.filter(Boolean).join(" · ") };
  }) };
}

/** Marcar o desmarcar desde el plan. puede(n): lo decide quien llama (en una copia, sus permisos). */
export function marcarEnPlan(n, marcar, puede) {
  if (!n || pendiente.has(n.id) || !puede(n)) return false;
  const hoy = hoyTexto();
  alDia(hoy);
  marcadas = marcadas.filter((id) => id !== n.id).concat(marcar ? [n.id] : []);
  // A un hábito de varios checks le falta más de uno: aún no queda hecho. Se mira antes de guardar.
  const avance = n.tipos.clave === "habito" ? avanceDe(n, hoy) : null;
  pendiente.set(n.id, { marcada: marcar, hecha: marcar && !(avance && avance.meta - avance.lleva > 1) });
  const avisar = () => { cambios++; document.dispatchEvent(new CustomEvent("bloques")); };
  avisar();
  setTimeout(async () => {
    // Un hábito se toca solo si está como se pidió cambiarlo: tocar uno listo borra sus marcas, y «marcar» nunca borra.
    try {
      if (n.tipos.clave !== "habito") await (marcar ? completar : reabrir)(n);
      else if (avanceDe(n, hoy).listo !== marcar) await tocarHabito(n, hoy);
    } finally { pendiente.delete(n.id); avisar(); }
  }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 280);
  return true;
}

/** ¿Hay algo que mostrar? Lo recién marcado también cuenta. */
export const hayPlan = () => { const hoy = hoyTexto(); alDia(hoy); return loDelDia(hoy, hoy, marcadas).length > 0; };

export const agregarAlPlan = () => formulario(null, { tipos: ["tarea", "evento", "habito"], valores: { fecha: sinHoraISO(hoyTexto()) } });
