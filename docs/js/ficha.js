// Paso 104: la ficha de cualquier cosa. Una ventana grande, encima de todo. Paso 295: se lee como un documento.
//   barra      dónde está y las acciones: marcarla hecha, verla en Archivos, «⋯» (su menú) y cerrar
//   hoja       su nombre (se cambia escribiendo encima), sus resúmenes en cifras, sus notas y sus conexiones: una lista o,
//              con «Ver mapa», el grafo (ella al centro, lo directo alrededor y, más suave, lo conectado a eso)
//   costado    sus propiedades, como texto que se vuelve campo al tocarlo, y plegados «Datos e historial»
// Todo se guarda solo. Tocar una conexión abre su ficha (con «‹» se vuelve). En el celular va todo en una columna.
// Se abre con abrirFicha(id) (panel.js la usa en mostrarPanel, así todos los botones de la web la abren igual).
import { el, db, datos, colorDe, colorDeProyecto, cajasDe, irA, escribible, escribiendoEn, rolEn, anotarError } from "./base.js";
import { cajaDeNotas } from "./notas-formato.js";
import { propiedadesDeLectura, tienePropiedad, formulario, legible } from "./panel.js";
import { cambiar, completar, reabrir, desconectar } from "./acciones.js";
import { insignia, icono } from "./dibujos.js";
import { asignar } from "./compartir.js";
import { panelConectar, nombreRelacion } from "./conectar.js";
import { iconoDe } from "./formas.js";
import { menuEn } from "./menu.js";
import { opcionesDe } from "./clic-derecho.js";
import { resumenesDeCosa, valorDibujado } from "./resumen-vista.js";
import { seccionHistorial, conversacionDeCreacion } from "./historial.js";
import { PROPIAS, sinDato, hayQueMarcar } from "./propias.js";
import { grupoImagenes } from "./fotos.js";

let dialogo, actual = null, antes = []; // la ventana, el id que muestra y las fichas por las que pasaste (para «‹»)
let vezAnterior = null; // abierto_en antes de abrir esta vez: marcar la recarga y si no, «Datos» mostraría «recién»
// Paso 295: qué está abierto en la ficha de esta cosa (propiedades vacías, mapa, todas las conexiones, datos e historial).
const vistaNueva = () => ({ vacias: false, mapa: false, todas: false, pie: false });
let vista = vistaNueva(), dibujada = null;
let conectando = null; // con «+ Conectar» abierto: lo que llevas (conectar.js: texto, con, relacion, alReves, otra)

// Lo que contiene cosas usa el color de su proyecto o ramo; lo demás, el de su categoría.
const colorDeNodo = (n) => (datos.tipo.get(n.tipos.clave)?.contiene ? colorDeProyecto(n.id) : colorDe(n.tipos.clave));
const relacion = nombreRelacion; // paso 159: «bloqueado_por» se lee «está bloqueada por»

// Abre la ficha de un nodo. adentro = se llegó desde otra ficha (tocando su grafo): queda para volver con «‹».
// conectarYa (paso 159): abrirla con «+ Conectar» ya abierto (el clic derecho «Conectar con…»).
export function abrirFicha(id, adentro = false, { conectarYa = false } = {}) {
  if (!datos.nodo.has(id)) return;
  dialogo ??= crear();
  if (adentro && actual && actual !== id) antes.push(actual);
  else if (!adentro) antes = [];
  if (actual !== id) vista = vistaNueva();
  actual = id;
  conectando = conectarYa ? {} : null;
  vezAnterior = datos.nodo.get(id)?.abierto_en ?? null;
  dibujar();
  marcarAbierta(datos.nodo.get(id));
  // Abre con el foco en la ventana (no en el nombre: así no queda escribiendo sin querer).
  if (!dialogo.open) { dialogo.showModal(); dialogo.focus(); }
}
// Paso 283: anota la última vez que se abrió (abierto_en; no cuenta como cambio ni sale en el historial). Escribe en la
// base y eso recarga todo: por eso aquí y no en dibujar, y solo si pasó un rato (hayQueMarcar).
function marcarAbierta(n) {
  if (!n || rolEn(n) === "lector" || !hayQueMarcar(n.abierto_en)) return;
  n.abierto_en = new Date().toISOString(); // así otra apertura enseguida no vuelve a escribir
  db.rpc("marcar_abierto", { nodo: n.id }).then(({ error }) => { if (error) anotarError("marcar_abierto: " + error.message); });
}
// Un aviso dentro de la ficha abierta (revisar.js): el de abajo de la web quedaría tapado por la ventana. `otro`: lo que
// ofrece abrir. Devuelve si la ficha de `id` está abierta.
let aviso = null;
export function avisarEnFicha(id, texto, otro) {
  if (!dialogo?.open || actual !== id) return false;
  aviso = { id, texto, otro };
  ponerAviso();
  return true;
}
function ponerAviso() { // sin redibujar la ficha: puede haber algo a medio escribir
  dialogo.querySelector(".aviso-ficha")?.remove();
  if (aviso?.id !== actual) return;
  dialogo.querySelector(".hoja-ficha")?.prepend(el("p", { className: "aviso-ficha", role: "status" }, aviso.texto + " ",
    aviso.otro ? el("button", { type: "button", className: "enlace", textContent: "Abrir", onclick: ((otro) => () => abrirFicha(otro, true))(aviso.otro) }) : ""));
}
// Cuando cambian los datos: se vuelve a dibujar (o se cierra si ya no está). Escribiendo, no se pisa.
export function refrescarFicha() {
  if (!dialogo?.open) return;
  if (!datos.nodo.has(actual)) return dialogo.close();
  // Una casilla con el foco no es estar escribiendo: se redibuja y el foco vuelve a ella.
  if ((!escribiendoEn(dialogo) || document.activeElement.type === "checkbox") && !dialogo.querySelector(".editando")) dibujar();
}
const cerrar = () => dialogo?.close();
export const cerrarFicha = cerrar;
export const fichaAbierta = () => !!dialogo?.open;
export const cualFicha = () => (dialogo?.open ? actual : null);

function crear() {
  const d = el("dialog", { className: "ficha vidrio", tabIndex: -1, onclose: () => { actual = null; antes = []; dibujada = null; aviso = null; },
    onclick: (e) => { if (e.target === d) d.close(); } }); // tocar fuera la cierra; Esc también (lo hace el dialog)
  d.dataset.teclas = "";
  document.body.append(d);
  return d;
}

// Paso 283: «Datos», las propiedades propias (propias.js) que la base llena sola, iguales en todas las categorías.
function seccionDatos(n) {
  const valores = datos.propias({ ...n, abierto_en: vezAnterior });
  const filas = PROPIAS.flatMap((p) => [el("dt", { textContent: p.nombre }), el("dd", { textContent: legible(p, valores[p.clave]) ?? sinDato(n, p.clave, rolEn(n) === "lector") })]);
  const lista = el("dl", { className: "propiedades datos-propios" }, ...filas);
  // La conversación en que se creó sale del historial (se lee aparte; casi nunca hay).
  conversacionDeCreacion(n.id).then((c) => {
    if (c) lista.append(el("dt", { textContent: "Creado en" }), el("dd", { textContent: `la conversación «${c}»` }));
  }, () => {});
  return el("div", {}, el("h3", { textContent: "Datos" }), lista);
}

// Las conexiones como lista: el nombre, su categoría y cómo se relacionan, dicho desde esta cosa. «⋯» (o clic derecho) tiene su menú.
const DE_ENTRADA = 8; // cuántas se ven antes de «Ver las N»
function listaConexiones(n, directas) {
  const fila = (c) => {
    const sale = c.origen_id === n.id, x = datos.nodo.get(sale ? c.destino_id : c.origen_id);
    if (!x) return "";
    const privada = !c.compartido_en && [n, x].some((y) => y.compartido_en); // paso 159: la ves solo tú
    const menu = (e) => menuEn(e, opcionesDe(x, {
      abrirComo: () => abrirFicha(x.id, true),
      organizar: rolEn(x) === "lector" ? [] : [{ texto: `Quitar la conexión «${relacion(c.relacion)}»`, hacer: () => desconectar(c) }],
    }));
    return el("li", { oncontextmenu: menu },
      el("button", { type: "button", className: "fila-conexion", onclick: () => abrirFicha(x.id, true) }, insignia(iconoDe(x), colorDeNodo(x), "chica"),
        el("span", {}, el("b", { textContent: x.titulo }),
          el("small", { textContent: `${x.tipos.nombre} · ${sale && c.relacion !== "relacionado_con" ? `esta ${relacion(c.relacion)} ella` : `${relacion(c.relacion)} esta`}${privada ? " · solo tú la ves" : ""}` }))),
      el("button", { type: "button", className: "mas-conexion", textContent: "⋯", title: "Más", ariaLabel: `Más de «${x.titulo}»`, ariaHasPopup: "menu", onclick: menu }));
  };
  const visibles = vista.todas ? directas : directas.slice(0, DE_ENTRADA);
  return [el("ul", { className: "lista-conexiones" }, ...visibles.map(fila)),
    visibles.length < directas.length ? el("button", { type: "button", className: "ver-vacias", textContent: `Ver las ${directas.length}`, onclick: () => { vista.todas = true; dibujar(); } }) : ""];
}

// Lo que la base anota sola y los últimos cambios: plegado, y se lee recién al abrirlo.
function datosEHistorial(n) {
  const adentro = el("div");
  const llenar = () => adentro.replaceChildren(seccionDatos(n), seccionHistorial(n));
  const d = el("details", { className: "mas-ficha", open: vista.pie }, el("summary", { textContent: "Datos e historial" }), adentro);
  if (vista.pie) llenar();
  d.ontoggle = () => { if (d.open !== vista.pie) { vista.pie = d.open; if (d.open) llenar(); } };
  return d;
}

// Redibujar saca el botón que tenía el foco: se anota cuál era (su propiedad, o su clase y su texto) para devolvérselo.
function dondeEstaElFoco() {
  const f = document.activeElement;
  if (!dialogo.open || f === dialogo || !dialogo.contains(f)) return null;
  const prop = f.closest("dd[data-prop]")?.dataset.prop, linea = f.closest(".casilla")?.dataset.linea, texto = f.textContent, rotulo = f.ariaLabel;
  return () => {
    if (prop) return dialogo.querySelector(`dd[data-prop="${CSS.escape(prop)}"] :is(button, input)`) ?? dialogo;
    if (linea) return dialogo.querySelector(`.casilla[data-linea="${linea}"] input`) ?? dialogo;
    const iguales = [...dialogo.querySelectorAll(f.localName)].filter((x) => x.className === f.className);
    return iguales.find((x) => x.textContent === texto && x.ariaLabel === rotulo) ?? iguales[0] ?? dialogo;
  };
}

function dibujar() {
  const n = datos.nodo.get(actual), color = colorDeNodo(n);
  const hecha = n.estado === "Hecho", lector = rolEn(n) === "lector";
  // Dónde está: Universidad › Base de Datos. Cada parte abre su ficha.
  const cajas = cajasDe(n.id).reverse(), caja = datos.padre.get(n.id);
  const lugar = (id) => el("button", { type: "button", className: "lugar", textContent: datos.nodo.get(id).titulo, onclick: () => abrirFicha(id, true) });
  const barra = el("header", { className: "barra-ficha" },
    antes.length ? el("button", { className: "volver", title: "Volver a " + datos.nodo.get(antes.at(-1))?.titulo, ariaLabel: "Volver", textContent: "‹",
      onclick: () => { actual = antes.pop(); vista = vistaNueva(); dibujar(); } }) : "",
    el("nav", { className: "ruta-ficha", ariaLabel: "Dónde está" }, ...cajas.flatMap((id, i) => [i ? " › " : "", lugar(id)])),
    el("div", { className: "acciones-ficha" },
      tienePropiedad(n, "estado") ? el("button", { className: hecha ? "" : "principal", textContent: hecha ? "Volver a abrir" : "✓ Marcar como hecha",
        onclick: () => (hecha ? reabrir(n) : completar(n)) }) : "",
      el("button", { className: "ver-en-archivos", title: "Ver en Archivos", ariaLabel: "Ver en Archivos", onclick: () => {
        cerrar();
        irA("archivos", { carpeta: caja ?? null, buscar: "", elegidos: new Set([n.id]), ancla: n.id, desde: n.id });
      } }, icono("carpeta"), el("span", { textContent: "Ver en Archivos" })),
      el("button", { textContent: "⋯", title: "Más", ariaLabel: "Más", ariaHasPopup: "menu", onclick: (e) => menuEn(e, opcionesDe(n, {
        abrirComo: null, // ya está abierta
        renombrar: () => { const t = dialogo.querySelector(".nombre-ficha h2"); t.focus(); getSelection().selectAllChildren(t); },
        organizar: lector ? [] : [{ texto: "Cambiar categoría…", hacer: () => { cerrar(); formulario(n, { tipos: datos.tipos.map((t) => t.clave) }); } }],
      })) }),
      el("button", { className: "cerrar", textContent: "×", title: "Cerrar (Esc)", ariaLabel: "Cerrar", onclick: cerrar })));

  const chip = el("span", { className: "chip", textContent: n.tipos.nombre });
  chip.style.setProperty("--c", colorDe(n.tipos.clave));
  const cabeza = el("div", { className: "cabeza-ficha" }, insignia(iconoDe(n), color, "grande"),
    el("div", { className: "nombre-ficha" },
      escribible("h2", n.titulo, (t) => t && t !== n.titulo && cambiar(n, { titulo: t })),
      el("p", {}, chip, cajas.length ? " en " : "",
        ...(cajas.length > 1 ? [el("span", { className: "cajas-de-arriba" }, ...cajas.slice(0, -1).flatMap((id) => [lugar(id), " › "]))] : []), // en el celular no hay barra con la ruta
        ...cajas.slice(-1).map(lugar))));

  // Paso 261: lo que su categoría resume (nota, asistencia, % hecho…): se calcula, no se escribe.
  const resumenes = resumenesDeCosa(n);
  const cifras = resumenes.length ? el("dl", { className: "cifras-ficha" }, ...resumenes.map((r) =>
    el("div", {}, el("dt", { textContent: r.def.nombre }), el("dd", {}, valorDibujado(r))))) : "";

  const notas = cajaDeNotas(n, { lector, alTerminar: refrescarFicha }); // paso 296: con formato (notas-formato.js)

  const directas = datos.conexiones.filter((c) => (c.origen_id === n.id || c.destino_id === n.id) && datos.nodo.has(c.origen_id) && datos.nodo.has(c.destino_id));
  const conexiones = el("section", { className: "conexiones-ficha" },
    el("div", { className: "titulo-conexiones" }, el("h3", { textContent: directas.length ? `Conexiones · ${directas.length}` : "Conexiones" }),
      directas.length ? el("button", { className: "suave", textContent: vista.mapa ? "Ver lista" : "Ver mapa", onclick: () => { vista.mapa = !vista.mapa; dibujar(); } }) : "",
      el("button", { className: "suave", textContent: conectando ? "Listo" : "+ Conectar", ariaExpanded: String(!!conectando),
        onclick: () => { conectando = conectando ? null : {}; dibujar(); } })),
    conectando ? panelConectar(n, conectando, { listo: () => { conectando = null; dibujar(); } }) : "",
    ...(!directas.length ? [el("p", { className: "vacio", textContent: "Todavía no está conectada con nada." })]
      : vista.mapa ? [grafo(n, directas)] : listaConexiones(n, directas)));

  const hoja = el("div", { className: "hoja-ficha" }, cabeza, cifras, notas, grupoImagenes(n, () => dialogo.close()), conexiones);
  const costado = el("aside", { className: "datos-ficha" }, el("h3", { textContent: "Propiedades" }), asignar(n),
    ...propiedadesDeLectura(n, vista, refrescarFicha), datosEHistorial(n));
  const cuerpo = el("div", { className: "cuerpo-ficha" }, hoja, costado);

  // Al volver a dibujar la misma cosa (cambió un dato), cada parte queda donde iba.
  const partes = [".cuerpo-ficha", ".hoja-ficha", ".datos-ficha"];
  const donde = dibujada === n.id ? partes.map((q) => dialogo.querySelector(q)?.scrollTop ?? 0) : [0, 0, 0];
  dibujada = n.id;
  const foco = dondeEstaElFoco();
  dialogo.replaceChildren(barra, cuerpo);
  ponerAviso();
  dialogo.ariaLabel = n.titulo;
  partes.forEach((q, i) => { dialogo.querySelector(q).scrollTop = donde[i]; });
  foco?.()?.focus({ preventScroll: true });
}

// ---------- El grafo ----------
// Se dibuja en un plano de ANCHO × ALTO (se estira al ancho que haya, sin deformarse): ella al centro, lo directo en
// una elipse alrededor y, más afuera y más suave, hasta SEGUNDAS cosas conectadas a cada una (lo que ya está, no se repite).
const ANCHO = 600, ALTO = 520, MAX = 10, SEGUNDAS = 2;
function grafo(n, directas) {
  const cx = ANCHO / 2, cy = ALTO / 2;
  // Una por cosa conectada (si hay dos conexiones con la misma, van juntas en la misma línea).
  const vecinas = [...Map.groupBy(directas, (c) => (c.origen_id === n.id ? c.destino_id : c.origen_id))].map(([id, cs]) => ({ nodo: datos.nodo.get(id), cs }));
  const puestos = new Set([n.id, ...vecinas.map((v) => v.nodo.id)]);
  // Cada cosa sabe dónde está (x, y en el plano de 600 × 520) y qué tan grande es (r, para que la línea llegue a su borde).
  const ella = { nodo: n, x: cx, y: cy, r: 40, ella: true };
  const nodos = [ella], lineas = [];
  vecinas.slice(0, MAX).forEach((v, i, xs) => {
    const ang = -Math.PI / 2 + (i + (xs.length % 2 ? 0 : 0.5)) * (2 * Math.PI / xs.length);
    const p = { ...v, ...punto(cx, cy, ang, 200, 175), r: 26 };
    nodos.push(p);
    for (const c of v.cs) lineas.push(c.origen_id === n.id ? { c, de: ella, a: p } : { c, de: p, a: ella });
    // Lo conectado a esta, más afuera, abriéndose un poco a cada lado.
    const otras = datos.conexiones.filter((c) => (c.origen_id === v.nodo.id || c.destino_id === v.nodo.id))
      .map((c) => (c.origen_id === v.nodo.id ? c.destino_id : c.origen_id)).filter((id) => !puestos.has(id)).slice(0, SEGUNDAS);
    otras.forEach((id, j) => {
      puestos.add(id);
      const q = { nodo: datos.nodo.get(id), ...punto(cx, cy, ang + (j - (otras.length - 1) / 2) * 0.38, 330, 290), r: 17, suave: true };
      nodos.push(q);
      lineas.push({ de: p, a: q, suave: true });
    });
  });

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${ANCHO} ${ALTO}`);
  svg.innerHTML = `<defs><marker id="punta-ficha" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z"/></marker></defs>`;
  const trazos = lineas.map((l) => {
    // Paso 159: la que une algo de un proyecto compartido con algo de afuera la ves solo tú: va punteada.
    const privada = l.c && !l.c.compartido_en && [l.c.origen_id, l.c.destino_id].some((id) => datos.nodo.get(id)?.compartido_en);
    const linea = trazo("line", { class: [l.suave && "suave", privada && "privada"].filter(Boolean).join(" "), "marker-end": l.suave ? "" : "url(#punta-ficha)" });
    if (privada) linea.append(Object.assign(trazo("title", {}), { textContent: "Solo tú ves esta conexión" }));
    const texto = l.c ? Object.assign(trazo("text", {}), { textContent: relacion(l.c.relacion) }) : null;
    svg.append(linea, ...(texto ? [texto] : []));
    return { l, linea, texto };
  });
  // Las líneas se vuelven a trazar cada vez que algo se mueve.
  const dibujarLineas = () => {
    for (const { l, linea, texto } of trazos) {
      const [x1, y1, x2, y2] = acortar(l.de, l.a);
      for (const [k, v] of Object.entries({ x1, y1, x2, y2 })) linea.setAttribute(k, v);
      // El nombre de la relación, más cerca de la otra punta (junto al centro va el nombre de ella).
      const [lx, ly] = l.de.ella ? [x1 + (x2 - x1) * .6, y1 + (y2 - y1) * .6] : [x2 + (x1 - x2) * .6, y2 + (y1 - y2) * .6];
      texto?.setAttribute("x", lx); texto?.setAttribute("y", ly + 4);
    }
  };
  const piezas = new Map(); // el botón (o el centro) -> su cosa
  const ubicarla = (pieza, x) => {
    ubicar(pieza, x.x, x.y);
    // Lo que queda arriba del centro lleva su nombre arriba: así las líneas que llegan desde abajo no lo cruzan.
    if (!x.ella) pieza.classList.toggle("arriba", x.y < ella.y - 10);
  };
  for (const x of nodos) {
    const pieza = x.ella ? el("div", { className: "nodo-grafo ella" }, insignia(iconoDe(n), colorDeNodo(n), "grande"), el("span", { textContent: n.titulo }))
      : el("button", { className: "nodo-grafo" + (x.suave ? " suave" : ""), title: `${x.nodo.titulo} · ${x.nodo.tipos.nombre}`,
        onclick: () => abrirFicha(x.nodo.id, true),
        oncontextmenu: (e) => menuEn(e, opcionesDe(x.nodo, {
          abrirComo: () => abrirFicha(x.nodo.id, true),
          organizar: rolEn(x.nodo) === "lector" ? [] : (x.cs ?? []).map((c) => ({ texto: `Quitar la conexión «${relacion(c.relacion)}»`, hacer: () => desconectar(c) })),
        })) }, insignia(iconoDe(x.nodo), colorDeNodo(x.nodo), x.suave ? "chica" : ""), el("span", { textContent: x.nodo.titulo }));
    piezas.set(pieza, x);
    ubicarla(pieza, x);
  }
  dibujarLineas();

  // Paso 107: el grafo se recorre. Arrastrar el fondo lo mueve, la rueda (o los botones) acerca y aleja, y cada cosa
  // se puede arrastrar a otro lugar (las líneas la siguen). Un toque sin arrastrar abre su ficha, como antes.
  const mundo = el("div", { className: "mundo-grafo" }, svg, ...piezas.keys());
  let cam = { x: 0, y: 0, z: 1 };
  const ponerCam = (suave = false) => {
    mundo.classList.toggle("viajando", suave);
    mundo.style.transform = `translate(${cam.x / ANCHO * 100}%, ${cam.y / ALTO * 100}%) scale(${cam.z})`;
  };
  const ZOOM = { min: 0.35, max: 2.5 };
  // Acercar o alejar dejando quieto el punto (px, py) del plano.
  const acercar = (z, px = ANCHO / 2, py = ALTO / 2, suave = false) => {
    z = Math.min(ZOOM.max, Math.max(ZOOM.min, z));
    cam = { x: px - (px - cam.x) * (z / cam.z), y: py - (py - cam.y) * (z / cam.z), z };
    ponerCam(suave);
  };
  // Todo a la vista: se centra lo que hay y, si no cabe, se aleja lo justo.
  const verTodo = (suave = false) => {
    const xs = nodos.map((x) => x.x), ys = nodos.map((x) => x.y);
    const izq = Math.min(...xs) - 80, der = Math.max(...xs) + 80, arriba = Math.min(...ys) - 60, abajo = Math.max(...ys) + 65;
    const z = Math.max(ZOOM.min, Math.min(1, ANCHO / (der - izq), ALTO / (abajo - arriba)));
    cam = { z, x: ANCHO / 2 - (izq + der) / 2 * z, y: ALTO / 2 - (arriba + abajo) / 2 * z };
    ponerCam(suave);
  };
  const boton = (texto, titulo, hacer) => el("button", { type: "button", textContent: texto, title: titulo, ariaLabel: titulo, onclick: hacer });
  const plano = el("div", { className: "plano-grafo" }, mundo, nodos.length > 1 ? el("div", { className: "controles-grafo" },
    boton("+", "Acercar", () => acercar(cam.z * 1.3, undefined, undefined, true)),
    boton("−", "Alejar", () => acercar(cam.z / 1.3, undefined, undefined, true)),
    boton("⤢", "Ver todo", () => verTodo(true))) : "");
  verTodo();

  const porPx = () => ANCHO / plano.getBoundingClientRect().width; // cuánto plano es un px de pantalla (sin acercar)
  plano.onpointerdown = (e) => {
    if (e.button !== 0 || e.target.closest(".controles-grafo")) return;
    const pieza = [...piezas.keys()].find((p) => p.contains(e.target)), x = piezas.get(pieza);
    const k = porPx(), desde = { x: e.clientX, y: e.clientY }, inicio = x ? { x: x.x, y: x.y } : { ...cam };
    let movido = false;
    plano.onpointermove = (m) => {
      const dx = m.clientX - desde.x, dy = m.clientY - desde.y;
      if (!movido) {
        if (Math.hypot(dx, dy) < 4) return; // un temblor del dedo todavía es un toque
        movido = true;
        plano.setPointerCapture(e.pointerId); // desde aquí es arrastre: el clic ya no abre la ficha
        plano.classList.add("moviendo");
      }
      if (x) { x.x = inicio.x + dx * k / cam.z; x.y = inicio.y + dy * k / cam.z; ubicarla(pieza, x); dibujarLineas(); }
      else { cam = { ...cam, x: inicio.x + dx * k, y: inicio.y + dy * k }; ponerCam(); }
    };
    plano.onpointerup = plano.onpointercancel = () => { plano.onpointermove = plano.onpointerup = plano.onpointercancel = null; plano.classList.remove("moviendo"); };
  };
  plano.onwheel = (e) => {
    e.preventDefault();
    const r = plano.getBoundingClientRect(), k = ANCHO / r.width;
    acercar(cam.z * Math.exp(-e.deltaY * 0.0015), (e.clientX - r.left) * k, (e.clientY - r.top) * k);
  };
  plano.ondblclick = (e) => { if (!e.target.closest(".nodo-grafo, .controles-grafo")) verTodo(true); };

  const sobran = vecinas.slice(MAX);
  return el("div", { className: "grafo-ficha" }, plano,
    !vecinas.length ? el("p", { className: "vacio", textContent: "Sin conexiones todavía. Conéctala con «+ Conectar»." }) : "",
    sobran.length ? el("p", { className: "mas-conexiones" }, `Y ${sobran.length} más: `, ...sobran.flatMap((v, i) => [i ? ", " : "",
      el("button", { className: "lugar", textContent: v.nodo.titulo, onclick: () => abrirFicha(v.nodo.id, true) })])) : "");
}
const punto = (cx, cy, ang, rx, ry) => ({ x: cx + rx * Math.cos(ang), y: cy + ry * Math.sin(ang) });
// La línea va de borde a borde (no de centro a centro), para que la flecha se vea.
function acortar(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, largo = Math.hypot(dx, dy) || 1;
  return [a.x + dx * a.r / largo, a.y + dy * a.r / largo, b.x - dx * b.r / largo, b.y - dy * b.r / largo];
}
function trazo(tag, atributos) {
  const t = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(atributos)) if (v !== "") t.setAttribute(k, v);
  return t;
}
function ubicar(x, px, py) { x.style.left = `${px / ANCHO * 100}%`; x.style.top = `${py / ALTO * 100}%`; }

// «+ Conectar» vive en conectar.js (paso 159).
