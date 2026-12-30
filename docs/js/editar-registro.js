// Paso 166: clic derecho sobre cualquier registro (un gasto, un ingreso, plata movida al ahorro, una comida, un peso...)
// para editarlo o borrarlo, igual que las cosas (clic-derecho.js). Cada vista marca sus filas con conRegistro(x, r) (base.js).
// Editar abre una ventanita con lo que ese registro tiene: cuánto, qué fue y qué día; y, si es plata, la cuenta
// (y la categoría de un gasto, o la cuenta de destino de un movimiento entre cuentas).
import { el, db, datos, dia, sinHora, escribir, flotante, avisar } from "./base.js";
import { hoyTexto, sinHoraISO, conHoraISO, horaDecimal } from "./fechas.js";
import { borrarRegistro } from "./acciones.js";

const NOMBRES = { gasto: "gasto", ingreso: "ingreso", transferencia: "movimiento entre cuentas", comida: "comida", medida: "medida", habito: "hábito cumplido", riego: "riego", asistencia: "asistencia" };
const esPlata = (r) => ["gasto", "ingreso", "transferencia"].includes(r.clase);
const deTipo = (clave) => datos.nodos.filter((n) => n.tipos.clave === clave);
const plata = (x) => "$" + Math.round(x).toLocaleString("es-CL");
// Un registro, en pocas palabras: «Almuerzo · $4.500», «Peso · 72 kg».
export const resumen = (r) => [r.titulo || NOMBRES[r.clase] || "Registro", r.valor == null ? "" : esPlata(r) ? plata(Number(r.valor)) : `${r.valor} ${r.unidad ?? ""}`.trim()].filter(Boolean).join(" · ");

// Borrar, con «Deshacer» (lo vuelve a poner igual, con el mismo id).
export function borrar(r) {
  const copia = { id: r.id, clase: r.clase, fecha: r.fecha, titulo: r.titulo, valor: r.valor, unidad: r.unidad, nodo_id: r.nodo_id, otro_id: r.otro_id, props: r.props ?? {} };
  borrarRegistro(r);
  avisar(`«${resumen(r)}» borrado`, { texto: "Deshacer", hacer: () => escribir(db.from("registros").insert(copia), () => {
    datos.registros.splice(datos.registros.findLastIndex((x) => x.fecha <= copia.fecha) + 1, 0, copia);
  }) });
}

// Paso 264: un registro no se archiva, se borra: se pregunta antes.
function borrarPreguntando(r, antes) {
  if (!confirm(`¿Borrar para siempre «${resumen(r)}»?`)) return;
  antes?.();
  borrar(r);
}

export function editar(r) {
  const cuerpo = el("form", { className: "editar-registro" });
  const d = flotante("Editar " + (NOMBRES[r.clase] ?? "registro"), cuerpo);
  const campo = (nombre, input) => el("label", { className: "grupo-anotar" }, el("b", { textContent: nombre }), input);
  const elegir = (lista, actual, vacio) => el("select", {}, vacio ? el("option", { value: "", textContent: vacio, selected: !actual }) : "",
    ...lista.map((n) => el("option", { value: n.id, textContent: n.titulo, selected: n.id === actual })));
  const cuentas = deTipo("cuenta");
  const valor = el("input", { type: "number", step: "any", min: esPlata(r) ? "0" : null, value: r.valor ?? "", required: esPlata(r) });
  const titulo = el("input", { type: "text", value: r.titulo ?? "" });
  const elDia = el("input", { type: "date", value: dia(r.fecha) ?? hoyTexto(), required: true });
  // Un gasto o ingreso que ya está completo no se puede dejar sin cuenta o categoría (revisar.js). Los incompletos sí
  // abren así, para arreglarlos. Los movimientos entre cuentas siguen como estaban.
  const sinElla = (lista, actual, texto) => (r.clase !== "transferencia" && lista.some((n) => n.id === actual) ? null : texto);
  const categorias = deTipo("categoria");
  const categoria = r.clase === "gasto" ? elegir(categorias, r.otro_id, sinElla(categorias, r.otro_id, "Sin categoría (por revisar)")) : null;
  const cuenta = esPlata(r) ? elegir(cuentas, r.nodo_id, sinElla(cuentas, r.nodo_id, "Sin cuenta")) : null;
  const hacia = r.clase === "transferencia" ? elegir(cuentas, r.otro_id, "Fuera de tus cuentas (la usaste)") : null;
  cuerpo.append(
    campo(esPlata(r) ? "¿Cuánto?" : `Valor${r.unidad ? ` (${r.unidad})` : ""}`, valor),
    campo(r.clase === "ingreso" ? "¿De dónde?" : "¿Qué fue?", titulo),
    categoria ? campo("Categoría", categoria) : "",
    cuenta ? campo(r.clase === "gasto" ? "¿Con qué pagaste?" : r.clase === "ingreso" ? "¿A qué cuenta?" : "Desde", cuenta) : "",
    hacia ? campo("Hacia", hacia) : "",
    campo("Día", elDia),
    el("div", { className: "botones" },
      el("button", { type: "button", textContent: "Borrar para siempre…", onclick: () => borrarPreguntando(r, () => d.close()) }),
      el("button", { className: "principal", type: "submit", textContent: "Guardar" })));
  cuerpo.onsubmit = (e) => {
    e.preventDefault();
    const cambios = { titulo: titulo.value.trim() || null, valor: valor.value === "" ? null : Number(valor.value) };
    if (cuenta) cambios.nodo_id = cuenta.value || null;
    if (categoria) cambios.otro_id = categoria.value || null;
    if (hacia) cambios.otro_id = hacia.value || null;
    // El día cambia; la hora se queda (o sigue sin hora, si no tenía).
    if (elDia.value && elDia.value !== dia(r.fecha))
      cambios.fecha = !r.fecha || sinHora(new Date(r.fecha)) ? sinHoraISO(elDia.value) : conHoraISO(elDia.value, horaDecimal(r.fecha));
    for (const k of Object.keys(cambios)) if ((cambios[k] ?? null) === (r[k] ?? null)) delete cambios[k];
    d.close();
    if (Object.keys(cambios).length) escribir(db.from("registros").update(cambios).eq("id", r.id), () => Object.assign(r, cambios));
  };
  valor.focus();
  return d;
}

export const opcionesDeRegistro = (r) => [
  { texto: "Editar…", hacer: () => editar(r) },
  { texto: "Copiar", hacer: () => navigator.clipboard?.writeText(resumen(r)).then(() => avisar("Copiado")) },
  "-",
  { texto: "Borrar para siempre…", peligro: true, hacer: () => borrarPreguntando(r) },
];
