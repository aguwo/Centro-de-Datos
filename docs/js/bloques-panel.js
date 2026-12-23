// Paso 306 (D2): ver y manejar los bloques programados: qué usa cada uno, encenderlo o apagarlo, su código, compartirlo y
// archivarlo. Y el apagado para todos, que ve solo la cuenta dueña. Está en Ajustes y en el «⋯» de cada bloque.
import { el, datos, flotante, sesion, avisar, nombreDe, ocupado, irA } from "./base.js";
import { bloques, esMio, misBloques, deOtros, apagadoGeneral, versionDe, permitir, archivarBloque, compartirBloque, apagarBloques, bloquesDeTodos, ponerEnFija, esperanEn } from "./bloques-datos.js";
import { enPalabras } from "./manifiesto.js";
import { PAGINAS_FIJAS, llaveDeFijos } from "./paginas-fijas.js";

const CLASES = { gasto: "gastos", ingreso: "ingresos", transferencia: "transferencias", habito: "hábitos cumplidos", medida: "medidas", comida: "comidas", riego: "riegos", asistencia: "asistencia" };
export const usoDe = (m) => enPalabras(m, (c, op) => (op.endsWith("registros") ? CLASES[c] ?? c : `«${datos.tipo.get(c)?.nombre ?? c}»`));
// Las direcciones van enteras: es lo que se acepta, y ahí se vería algo escondido.
export function listaDeSitios(m) {
  const personales = m.permisos.length > 0;
  return el("div", { className: "sitios-bloque" }, el("ul", {}, ...m.sitios.map((s) => el("li", { textContent: s }))),
    personales ? el("p", { className: "ojo-bloque", textContent: "Ojo: también usa tus datos. La web no lo deja mandarlos afuera, pero revisa que estas direcciones no lleven nada tuyo escrito. Cada persona responde por los bloques que enciende." }) : "");
}
const boton = (textContent, onclick, className = "") => el("button", { type: "button", textContent, className, onclick: (e) => ocupado(e.currentTarget, async () => onclick(e)) });

// Paso 307: poner el bloque en una página fija. Queda al final; ahí se mueve. En una de carpeta: «Editar página», «+ Bloque».
function ponerEnPagina(b, alPoner) {
  const elegir = el("select", { ariaLabel: "Ponerlo en una página" }, el("option", { value: "", textContent: "Elige una página" }),
    ...Object.entries(PAGINAS_FIJAS).filter(([k]) => k !== "servidor" || sesion.dueno).map(([value, textContent]) => el("option", { value, textContent })));
  const poner = async () => {
    const cual = elegir.value, nombre = PAGINAS_FIJAS[cual], ver = { texto: "Ver", hacer: () => irA(cual) };
    if (!cual) return elegir.focus();
    const esta = (datos.disposiciones.get(llaveDeFijos(cual)) ?? []).some((s) => s?.programado === b.id) || esperanEn(cual).includes(b.id);
    if (!esta && !(await ponerEnFija(b.id, cual))) return;
    alPoner();
    avisar(esta ? `Ya está en «${nombre}»` : `«${b.nombre}» quedó al final de «${nombre}»`, ver);
  };
  return el("div", { className: "compartir-bloque" }, el("span", { textContent: "Ponerlo en" }), elegir, boton("Poner", poner),
    el("small", { textContent: "Al final de esa página. En una carpeta tuya: «Editar página», «+ Bloque»." }));
}

/** La ventana de un bloque. */
export async function abrirBloque(id) {
  const cuerpo = el("div", { className: "ficha-bloque" });
  const d = flotante("Bloque programado", cuerpo);
  let borrador = null; // lo marcado y todavía sin guardar
  async function dibujar() {
    const b = bloques.todos.get(id), p = bloques.permisos.get(id);
    if (!b) return cuerpo.replaceChildren(el("p", { className: "vacio", textContent: "Este bloque ya no está." }));
    let v;
    try { v = await versionDe(id, b.version); } catch (e) { return cuerpo.replaceChildren(el("p", { className: "vacio", textContent: e.message })); }
    const mio = esMio(b), nueva = !p || p.version !== b.version, uso = usoDe(v.manifiesto), hay = v.manifiesto.sitios.length;
    borrador ??= { encendido: p?.encendido ?? false, internet: !nueva && !!p?.internet, escribir: !nueva && !!p?.escribir };
    const casilla = (campo, texto, nota) => el("label", { className: "permiso-bloque" },
      el("input", { type: "checkbox", checked: borrador[campo], onchange: (e) => { borrador[campo] = e.target.checked; } }), el("span", {}, el("b", { textContent: texto }), nota ? el("small", { textContent: nota }) : ""));
    const compartidos = [...datos.miembros.keys()].map((x) => datos.nodo.get(x)).filter(Boolean);
    const elegir = el("select", { ariaLabel: "Compartir en", onchange: (e) => compartirBloque(id, e.target.value || null) },
      el("option", { value: "", textContent: "Solo tú" }), ...compartidos.map((n) => el("option", { value: n.id, textContent: n.titulo, selected: b.compartido_en === n.id })));
    cuerpo.replaceChildren(
      el("h4", { textContent: b.nombre }), b.para_que ? el("p", { textContent: b.para_que }) : "",
      el("p", { className: "pista", textContent: `${mio ? "Lo programó tu IA" : "Lo hizo " + nombreDe(b.owner_id)} · versión ${b.version}${!mio && p && nueva ? ` (tú usas la ${p.version})` : ""}` }),
      apagadoGeneral(id) ? el("p", { className: "ojo-bloque", textContent: "Está apagado para todos: no corre aunque lo enciendas." }) : "",
      el("div", { className: "permisos-bloque" },
        casilla("encendido", mio ? "Encendido" : nueva && p ? "Encendido, con la versión nueva" : "Encendido", uso.lee ? uso.lee + ", con tu sesión: solo lo que tú ves." : "No lee tus datos."),
        uso.escribe ? casilla("escribir", "Escribir en tu centro sin preguntar", `${uso.escribe}. Solo en lo tuyo sin compartir. Nunca borra.`) : "",
        hay ? casilla("internet", "Recibir datos de internet", "Solo de estas direcciones. No puede mandar nada.") : "", hay ? listaDeSitios(v.manifiesto) : ""),
      el("div", { className: "botones-bloque" }, boton("Guardar", async () => { if (await permitir(id, b.version, borrador)) d.close(); }, "principal"),
        mio ? boton(b.archivado ? "Recuperar" : "Archivar", async () => {
          if (!(await archivarBloque(id, !b.archivado))) return;
          if (!b.archivado) avisar(`«${b.nombre}» archivado`, { texto: "Deshacer", hacer: () => archivarBloque(id, false) });
          d.close();
        }) : ""),
      b.archivado ? "" : ponerEnPagina(b, () => d.close()),
      mio && compartidos.length ? el("label", { className: "compartir-bloque" }, el("span", { textContent: "Compartir en" }), elegir,
        el("small", { textContent: "Los demás ven su código y su nombre, no tus datos. Cada uno decide si lo enciende." })) : "",
      el("details", { className: "codigo-bloque" }, el("summary", { textContent: "Ver su código" }), el("pre", { tabIndex: 0, textContent: v.codigo }),
        el("small", { textContent: mio ? "Para cambiarlo, pídeselo a tu IA." : "Solo su dueño lo puede cambiar." })));
  }
  const alCambiar = () => { borrador = null; dibujar(); };
  document.addEventListener("bloques", alCambiar);
  d.addEventListener("close", () => document.removeEventListener("bloques", alCambiar), { once: true });
  await dibujar();
}

// ---------- En Ajustes ----------
export function bloquesEnAjustes(v) {
  const caja = el("div", { className: "lista-bloques" });
  v.append(caja);
  const fila = (nombre, detalle, ...acciones) => el("li", {}, el("span", {}, el("b", { textContent: nombre }), el("small", { textContent: detalle })), ...acciones);
  const lista = (titulo, filas) => (filas.length ? [el("h4", { className: "ajuste", textContent: titulo }), el("ul", {}, ...filas)] : []);
  let vuelta = 0;
  async function dibujar() {
    if (!v.isConnected || v.closest(".oculto")) return;
    const esta = ++vuelta;
    if (!bloques.hay) return caja.replaceChildren(el("p", { className: "pista", textContent: "Aquí van los bloques que programe tu IA. Todavía no están disponibles." }));
    const suyo = (b) => { const p = bloques.permisos.get(b.id); return fila(b.nombre, apagadoGeneral(b.id) ? "Apagado para todos" : p?.encendido ? "Encendido" : p ? "Apagado" : `De ${nombreDe(b.owner_id)}, sin aceptar`, boton("Abrir", () => abrirBloque(b.id))); };
    const mios = misBloques(), partes = [
      mios.length || deOtros().length ? "" : el("p", { className: "pista", textContent: "Todavía no tienes. Pídele uno a tu IA: «hazme un bloque que muestre… y ponlo en la página …»." }),
      ...lista("Tuyos", mios.filter((b) => !b.archivado).map(suyo)), ...lista("Compartidos contigo", deOtros().map(suyo)),
      ...lista("Archivados", mios.filter((b) => b.archivado).map((b) => fila(b.nombre, "No corre. Se puede recuperar.", boton("Recuperar", () => archivarBloque(b.id, false))))),
    ];
    if (sesion.dueno) {
      const todos = await bloquesDeTodos(), apagados = bloques.apagados ?? new Set(), general = apagados.has("todos");
      if (esta !== vuelta) return;
      partes.push(el("h4", { className: "ajuste", textContent: "Apagar para todas las cuentas" }),
        el("p", { className: "pista", textContent: "Solo lo ves tú. Se detienen al momento en todas las pantallas abiertas. Ves nombre y permisos, no el código ni los datos." }),
        boton(general ? "Volver a permitir los bloques" : "Apagar todos los bloques", () => apagarBloques("todos", !general), general ? "principal" : "peligro"),
        el("ul", {}, ...todos.filter((b) => !b.archivado).map((b) => { const no = apagados.has(b.id), u = usoDe(b.manifiesto);
          return fila(b.nombre, [`De ${b.de}`, u.lee, u.escribe, b.manifiesto.sitios.length && `Internet: ${b.manifiesto.sitios.length}`, no && "APAGADO"].filter(Boolean).join(" · "), boton(no ? "Permitir" : "Apagar", () => apagarBloques(b.id, !no))); })));
    }
    caja.replaceChildren(...partes);
  }
  document.addEventListener("bloques", dibujar);
  document.addEventListener("dueno", dibujar);
  return dibujar;
}
