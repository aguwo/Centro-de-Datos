// Paso 306 (D2): ver y manejar los bloques programados: qué usa cada uno, encenderlo o apagarlo, su código, compartirlo y
// archivarlo. Y el apagado para todos, que ve solo la cuenta dueña. Es «Propiedades» (clic derecho o «⋯» del bloque) y está en Ajustes.
import { el, datos, flotante, sesion, avisar, nombreDe, ocupado, irA } from "./base.js";
import { bloques, esMio, misBloques, deOtros, apagadoGeneral, versionDe, permitir, archivarBloque, compartirBloque, apagarBloques, bloquesDeTodos, ponerEnFija, esperanEn, archivosDe, subirArchivo, quitarArchivo } from "./bloques-datos.js";
import { enPalabras } from "./manifiesto.js";
import { revisarArchivo, TOPES_ARCHIVO } from "./archivos-bloque.js";
import { PAGINAS_FIJAS, llaveDeFijos } from "./paginas-fijas.js";
import { caminoDe } from "./pagina.js";
import { esCarpeta } from "./piezas.js";
import { vistaDe } from "./secciones.js";

const CLASES = { gasto: "gastos", ingreso: "ingresos", transferencia: "transferencias", habito: "hábitos cumplidos", medida: "medidas", comida: "comidas", riego: "riegos", asistencia: "asistencia" };
export const usoDe = (m) => enPalabras(m, (c, op) => (op.endsWith("registros") ? CLASES[c] ?? c : `«${datos.tipo.get(c)?.nombre ?? c}»`));
// Las direcciones van enteras: es lo que se acepta, y ahí se vería algo escondido.
export function listaDeSitios(m) {
  const personales = m.permisos.length > 0;
  return el("div", { className: "sitios-bloque" }, el("ul", {}, ...m.sitios.map((s) => el("li", { textContent: s }))),
    personales ? el("p", { className: "ojo-bloque", textContent: "Ojo: también usa tus datos. Revisa que estas direcciones no lleven nada tuyo escrito. Cada persona responde por los bloques que enciende." }) : "");
}
const boton = (textContent, onclick, className = "") => el("button", { type: "button", textContent, className, onclick: (e) => ocupado(e.currentTarget, async () => onclick(e)) });

// Paso 307: poner el bloque en una página, fija o de carpeta. Queda al final; ahí se mueve.
function ponerEnPagina(b, alPoner) {
  const elegir = el("select", { ariaLabel: "Ponerlo en una página" }, el("option", { value: "", textContent: "Elige una página" }),
    ...Object.entries(PAGINAS_FIJAS).filter(([k]) => k !== "servidor" || sesion.dueno).map(([value, textContent]) => el("option", { value, textContent })), ...datos.nodos.filter((n) => esCarpeta(n) && caminoDe(n.id)).map((n) => el("option", { value: n.id, textContent: n.titulo })));
  const poner = async () => {
    const cual = elegir.value, carpeta = !PAGINAS_FIJAS[cual] && datos.nodo.get(cual);
    const nombre = carpeta ? carpeta.titulo : PAGINAS_FIJAS[cual], ver = { texto: "Ver", hacer: () => (carpeta ? irA("pagina", { carpeta: cual }) : irA(cual)) };
    if (!cual) return elegir.focus();
    const esta = (carpeta ? vistaDe(carpeta)?.secciones ?? [] : datos.disposiciones.get(llaveDeFijos(cual)) ?? []).some((s) => s?.programado === b.id) || esperanEn(cual).includes(b.id);
    if (!esta && !(await ponerEnFija(b.id, cual))) return;
    alPoner();
    avisar(esta ? `Ya está en «${nombre}»` : `«${b.nombre}» quedó al final de «${nombre}»`, ver);
  };
  return el("div", { className: "compartir-bloque" }, el("span", { textContent: "Ponerlo en" }), elegir, boton("Poner", poner),
    el("small", { textContent: "Queda al final de esa página." }));
}

// Paso 318: sus imágenes y letras. Una foto se achica y se guarda de nuevo antes de subirla: pesa menos y pierde los datos
// escondidos del teléfono (dónde y cuándo se tomó).
async function prepararArchivo(archivo) {
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  if (!archivo.type.startsWith("image/")) return bytes;
  const foto = await createImageBitmap(archivo).catch(() => null);
  if (!foto) return bytes;
  const escala = Math.min(1, 1600 / Math.max(foto.width, foto.height)), c = el("canvas", { width: Math.max(1, Math.round(foto.width * escala)), height: Math.max(1, Math.round(foto.height * escala)) });
  c.getContext("2d").drawImage(foto, 0, 0, c.width, c.height);
  // Safari no guarda WebP: si lo pide, entrega PNG. Ahí una foto va en JPG, y lo que puede tener transparencia queda en PNG.
  const como = (tipo) => new Promise((r) => c.toBlob(r, tipo, .86));
  let b = await como("image/webp");
  if (b?.type !== "image/webp" && archivo.type === "image/jpeg") b = await como("image/jpeg");
  return b ? new Uint8Array(await b.arrayBuffer()) : bytes;
}
const nombreCorto = (t) => t.replace(/\.[^.]*$/, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 36).padEnd(2, "0");
function archivosDelBloque(b) {
  const hay = archivosDe(b.id), error = el("p", { className: "ojo-bloque", role: "alert", hidden: true });
  const no = (t) => { error.textContent = t; error.hidden = false; };
  const entrada = el("input", { type: "file", accept: "image/png,image/jpeg,image/webp,.woff2,font/woff2", hidden: true });
  entrada.onchange = async () => {
    const f = entrada.files[0];
    entrada.value = "";
    if (!f) return;
    const bytes = await prepararArchivo(f), r = revisarArchivo(bytes);
    if (!r.ok) return no(r.error);
    const base = nombreCorto(f.name);
    let nombre = base;
    for (let i = 2; hay.some((a) => a.nombre === nombre); i++) nombre = `${base}-${i}`;
    if (await subirArchivo(b.id, nombre, bytes)) avisar(`Guardado como «${nombre}»`);
  };
  const quitar = (a) => { let seguro = false; return el("button", { type: "button", textContent: "Quitar", ariaLabel: `Quitar «${a.nombre}»`, onclick: (e) => {
    if (seguro) return ocupado(e.currentTarget, () => quitarArchivo(b.id, a.nombre));
    seguro = true; e.currentTarget.textContent = "Borrar del todo"; e.currentTarget.classList.add("peligro");
  } }); };
  return el("details", { className: "codigo-bloque lista-bloques", open: hay.length > 0 }, el("summary", { textContent: `Imágenes y letras (${hay.length})` }),
    hay.length ? el("ul", {}, ...hay.map((a) => el("li", {}, el("span", {}, el("b", { textContent: a.nombre }), el("small", { textContent: `${a.tipo.startsWith("font/") ? "Letra" : "Imagen"} · ${Math.max(1, Math.round(a.peso / 1000))} KB` })), quitar(a)))) : "",
    error, hay.length < TOPES_ARCHIVO.porBloque ? boton("Agregar un archivo", () => entrada.click()) : "", entrada,
    el("div", {}, el("small", { textContent: "PNG, JPG, WebP o WOFF2, hasta 1 MB. Dile a tu IA el nombre que ves aquí para que lo use. Lo ve quien puede ver el bloque." })));
}

// Lo importante de un bloque, de un vistazo. filas: [nombre, texto]; las sin texto no salen.
const resumen = (filas) => el("dl", { className: "datos-bloque" }, ...filas.filter(([, t]) => t).flatMap(([n, t]) => [el("dt", { textContent: n }), el("dd", { textContent: t })]));
/** Las propiedades de uno que viene con la web (PROGRAMADOS): no tiene permisos ni código que ver. */
export function propiedadesDeLaWeb(b) {
  flotante("Propiedades del bloque", el("div", { className: "ficha-bloque" }, el("h4", { textContent: b.nombre }),
    resumen([["Para qué", b.paraQue ?? b.para], ["Lee", b.lee?.replace(/^Lee /, "")], ["Escribe", b.escribe || "Nada"], ["Internet", "No usa"], ["Hecho por", "Viene con la web"]])));
}
// «Lee gastos, ingresos» bajo el rótulo «Lee» queda «gastos, ingresos»; los demás verbos se dejan.
const sinVerbo = (t) => t.replace(/(^|\. )Lee /g, "$1");

/** La ventana de un bloque: sus propiedades. */
export async function abrirBloque(id) {
  const cuerpo = el("div", { className: "ficha-bloque" });
  const d = flotante("Propiedades del bloque", cuerpo);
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
      el("h4", { textContent: b.nombre }),
      resumen([["Para qué", b.para_que], ["Lee", sinVerbo(uso.lee) || "Nada tuyo"], ["Escribe", uso.escribe || "Nada"], ["Internet", hay ? (hay === 1 ? "1 sitio" : `${hay} sitios`) : "No usa"],
        ["Estado", b.archivado ? "Archivado" : apagadoGeneral(id) ? "Apagado para todos" : p?.encendido ? "Encendido" : "Apagado"], ["Hecho por", `${mio ? "Ti" : nombreDe(b.owner_id)} · versión ${b.version}${!mio && p && nueva ? ` (lo de arriba es de esta; tú usas la ${p.version})` : ""}`]]),
      apagadoGeneral(id) ? el("p", { className: "ojo-bloque", textContent: "Está apagado para todos: no corre aunque lo enciendas." }) : "",
      el("div", { className: "permisos-bloque" },
        casilla("encendido", mio ? "Encendido" : nueva && p ? "Encendido, con la versión nueva" : "Encendido", uso.lee ? "Lee con tu sesión: solo lo que tú ves." : ""),
        // Paso 358: uno tuyo no pide permisos; se ve lo que hace y se enciende o se apaga.
        mio && uso.escribe ? el("p", { className: "pista", textContent: "Escribe sin preguntar, solo en lo tuyo sin compartir. Nunca borra." }) : "",
        !mio && uso.escribe ? casilla("escribir", "Escribir en tu centro sin preguntar", `${uso.escribe}. Solo en lo tuyo sin compartir. Nunca borra.`) : "",
        !mio && hay ? casilla("internet", "Recibir datos de internet", "Solo de estas direcciones.") : "",
        mio && hay ? el("p", { className: "pista", textContent: "Recibe datos de internet, de estas direcciones:" }) : "", hay ? listaDeSitios(v.manifiesto) : ""),
      el("div", { className: "botones-bloque" }, boton("Guardar", async () => { if (await permitir(id, b.version, mio ? { ...borrador, internet: true, escribir: true } : borrador)) d.close(); }, "principal"),
        mio ? boton(b.archivado ? "Recuperar" : "Archivar", async () => {
          if (!(await archivarBloque(id, !b.archivado))) return;
          if (!b.archivado) avisar(`«${b.nombre}» archivado`, { texto: "Deshacer", hacer: () => archivarBloque(id, false) });
          d.close();
        }) : ""),
      b.archivado ? "" : ponerEnPagina(b, () => d.close()),
      mio && compartidos.length ? el("label", { className: "compartir-bloque" }, el("span", { textContent: "Compartir en" }), elegir,
        el("small", { textContent: "Los demás ven su código y su nombre, no tus datos. Cada uno decide si lo enciende." })) : "",
      mio && !b.archivado ? archivosDelBloque(b) : "",
      el("details", { className: "codigo-bloque" }, el("summary", { textContent: "Ver su código" }), el("pre", { tabIndex: 0, textContent: v.codigo }),
        el("small", { textContent: mio ? "Para cambiarlo: clic derecho en el bloque (o deja el dedo apretado) y «Pedir un cambio»." : "Solo su dueño lo puede cambiar." })));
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
      mios.length || deOtros().length ? "" : el("p", { className: "pista", textContent: "Todavía no tienes. En la página donde lo quieras, haz clic derecho (o deja el dedo apretado) y elige «Crear bloque»." }),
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
