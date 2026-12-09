// Los post-its (paso 31): lo que está en el Inbox (cualquier cosa con estado "Inbox": tareas, proyectos...),
// pegado alrededor de las secciones del escritorio, para que lo veas mientras lo usas y lo ordenes.
//   arrastrar   lo mueve; su lugar queda guardado en props.postit = { x, y } (en el mundo del escritorio)
//   tocar       escribes encima y cambia el título (Enter guarda, Escape deshace)
//   ✓ / ×       listo (Hecho) / archivar
//   Pasar a…    el formulario de siempre, con el estado en "Por hacer": al guardar sale del Inbox y deja de ser post-it
// Los que no tienen lugar guardado se reparten solos en los bordes libres.
// Paso 255: la cuenta dueña ve además los reportes sin resolver, en rojo (reportes-pendientes.js).
// En pantallas angostas no hay escritorio: se ven en una fila arriba de Hoy.
import { $, el, datos, colorDe, escribible, escribiendoEn, enLaWeb, conNodo } from "./base.js";
import { cambiar, cambiarProps, completar, archivarConDeshacer, crear } from "./acciones.js";
import { escritorioActivo, alCambiarDeModo, alrededor, centro, zoom } from "./escritorio.js";
import { formulario } from "./panel.js";
import { reportesPendientes, moverReporte } from "./reportes-pendientes.js";

const TAMANO = { ancho: 184, alto: 150 }; // el mismo de estilos.css
const CERCA = 120;                         // un lugar a menos de esto de otro post-it ya está ocupado
const EN_CELULAR = "hoy-titulo";            // sin escritorio, la fila va justo después de este elemento

const capa = () => $("postits");
const enInbox = () => datos.nodos.filter((n) => n.estado === "Inbox").sort((a, b) => a.id.localeCompare(b.id));
// A qué se puede pasar un post-it: los tipos que tienen estado (tarea, proyecto, objetivo...).
const ordenables = () => datos.tipos.filter((t) => t.propiedades?.some((p) => p.clave === "estado")).map((t) => t.clave);

export function dibujarPostits() {
  const c = capa();
  if (tomado) return; // paso 253: redibujar a medio arrastre dejaba el que llevas fuera de la página y perdía su lugar
  if (escritorioActivo()) { if (c.parentElement.id !== "mundo") $("mundo").append(c); }
  else if (c.previousElementSibling?.id !== EN_CELULAR) $(EN_CELULAR).after(c);
  if (escribiendoEn(c)) return; // estás escribiendo en uno: se redibuja cuando termines
  // Los reportes van después, para que no le quiten el lugar a tus post-its.
  const lista = enInbox(), reportes = reportesPendientes();
  const lugar = repartir([...lista, ...reportes.map((r) => ({ id: r.id, props: { postit: r.lugar } }))]);
  c.replaceChildren(...lista.map((n) => postit(n, lugar.get(n.id))), ...reportes.map((r) => deReporte(r, lugar.get(r.id))));
}

// Dónde va cada uno: el suyo si lo moviste; si no, el primer lugar libre alrededor de las secciones.
function repartir(lista) {
  const lugar = new Map(lista.filter((n) => n.props?.postit).map((n) => [n.id, n.props.postit]));
  const libres = escritorioActivo() ? alrededor(TAMANO.ancho, TAMANO.alto) : [];
  const ocupados = [...lugar.values()];
  const libre = (l) => !ocupados.some((o) => Math.hypot(o.x - l.x, o.y - l.y) < CERCA);
  let apilados = 0;
  for (const n of lista) {
    if (lugar.has(n.id) || !libres.length) continue;
    // Si ya no queda lugar, se apilan corridos sobre el primero.
    const l = libres.find(libre) ?? { x: libres[0].x + 16 * ++apilados, y: libres[0].y + 16 * apilados };
    lugar.set(n.id, l);
    ocupados.push(l);
  }
  return lugar;
}

// El papel: del color de su tipo, un poco girado (siempre igual para el mismo post-it).
function papel(n, l, ...hijos) {
  const p = el("div", { className: "postit" }, ...hijos);
  p.style.setProperty("--c", colorDe(n?.tipos.clave ?? "tarea"));
  p.style.setProperty("--giro", (n ? (parseInt(n.id.slice(0, 2), 16) % 7) - 3 : 0) + "deg");
  if (l) Object.assign(p.style, { left: l.x + "px", top: l.y + "px" });
  if (n) p.dataset.id = n.id;
  return p;
}

function postit(n, l) {
  const boton = (texto, title, accion, className) => el("button", { className, textContent: texto, title, ariaLabel: title, onclick: accion });
  const sale = (accion) => () => { p.classList.add("sale"); accion(n); };
  const p = papel(n, l,
    el("header", {},
      el("span", { className: "tipo", textContent: n.tipos.nombre }),
      boton("✓", "Listo", sale(completar)),
      boton("×", "Archivar", sale((x) => archivarConDeshacer([x])))),
    escribible("p", n.titulo, (t) => (t && t !== n.titulo ? cambiar(n, { titulo: t }) : dibujarPostits()), "texto"),
    boton(`Pasar a ${n.tipos.nombre.toLowerCase()} →`, "Ponerle fecha, proyecto y lo demás", () =>
      formulario(n, { tipos: ordenables(), valores: { estado: "Por hacer" } }), "pasar"));
  conNodo(p, n); // paso 166: clic derecho para editarlo
  return p;
}

// Un reporte: en rojo, se lee y se mueve; su estado y la respuesta se cambian en Ajustes → Reportes.
function deReporte(r, l) {
  const p = papel(null, l,
    el("header", {}, el("span", { className: "tipo", textContent: (r.clase === "idea" ? "Idea" : "Error") + " · " + r.de })),
    el("p", { className: "texto", textContent: r.que_paso, title: r.que_paso }),
    el("button", { className: "pasar", textContent: "Abrir reportes →",
      onclick: () => document.dispatchEvent(new CustomEvent("ver-reportes")) }));
  p.classList.add("de-reporte");
  p.dataset.reporte = r.id;
  p.style.setProperty("--giro", (parseInt(r.id.slice(0, 2), 16) % 7) - 3 + "deg");
  return p;
}

// "+ Nuevo → Post-it": uno en blanco al medio de lo que estás mirando. Al terminar de escribir queda en el Inbox.
export function nuevoPostit() {
  const { x, y } = centro(), l = { x: Math.round(x - TAMANO.ancho / 2), y: Math.round(y - TAMANO.alto / 2) };
  // Paso 253: «terminar de escribir» puede llegar dos veces (cambias de ventana y vuelves) y salían dos iguales.
  // Se crea una sola vez; lo que sigas escribiendo cambia ese mismo.
  let creado = null;
  const guardar = async (titulo) => {
    if (creado) {
      const id = await creado;
      if (!id) return; // no se guardó: no se redibuja, para no borrar lo escrito
      const n = datos.nodo.get(id);
      return n && titulo && titulo !== n.titulo ? cambiar(n, { titulo }) : dibujarPostits();
    }
    if (!titulo) return p.remove();
    creado = crear("tarea", { titulo, estado: "Inbox", props: { postit: l } }, { enfocar: false });
    if (!(await creado)) creado = null; // no se guardó: el papel queda con lo escrito para intentarlo de nuevo
  };
  const p = papel(null, l, el("header", {}, el("span", { className: "tipo", textContent: "Post-it" })),
    escribible("p", "", guardar, "texto"));
  capa().append(p);
  p.querySelector(".texto").focus();
}

// Arrastrar (solo en el escritorio). Un toque sin moverse es para escribir: pone el cursor en el texto.
// Paso 253: el lugar se saca de cuánto moviste el puntero (no de dónde esté el elemento al soltar), y si el navegador
// corta el arrastre, el post-it vuelve a donde estaba en vez de quedar pegado al puntero.
let tomado = null;
function arrastrar() {
  capa().addEventListener("pointerdown", (e) => {
    const p = e.target.closest(".postit[data-id], .postit[data-reporte]");
    if (!p || !escritorioActivo() || e.button !== 0 || e.target.closest("button") || e.target === document.activeElement) return;
    e.preventDefault(); // que no seleccione texto mientras se mueve
    const x0 = parseFloat(p.style.left) || 0, y0 = parseFloat(p.style.top) || 0;
    tomado = { p, x: e.clientX, y: e.clientY, x0, y0, a: { x: x0, y: y0 }, movido: false };
    p.setPointerCapture(e.pointerId);
  });
  capa().addEventListener("pointermove", (e) => {
    if (!tomado) return;
    if (!(e.buttons & 1)) return soltar(); // se soltó fuera y no nos llegó el aviso
    const dx = enLaWeb(e.clientX - tomado.x) / zoom(), dy = enLaWeb(e.clientY - tomado.y) / zoom();
    if (!tomado.movido && Math.hypot(dx, dy) < 4) return;
    tomado.movido = true;
    tomado.a = { x: tomado.x0 + dx, y: tomado.y0 + dy };
    tomado.p.classList.add("moviendo");
    Object.assign(tomado.p.style, { left: tomado.a.x + "px", top: tomado.a.y + "px" });
  });
  capa().addEventListener("pointerup", () => {
    if (!tomado) return;
    const { p, movido, a } = tomado;
    tomado = null;
    if (!movido) return p.dataset.reporte ? dibujarPostits() : enfocarTexto(p.querySelector(".texto"));
    p.classList.remove("moviendo");
    if (p.dataset.reporte) return moverReporte(p.dataset.reporte, { x: Math.round(a.x), y: Math.round(a.y) });
    const n = datos.nodo.get(p.dataset.id); // pudo archivarse en otro equipo mientras lo movías
    if (n) cambiarProps(n, { postit: { x: Math.round(a.x), y: Math.round(a.y) } });
    else dibujarPostits();
  });
  capa().addEventListener("pointercancel", soltar);
  capa().addEventListener("lostpointercapture", soltar); // después de un pointerup normal ya no hay nada tomado
}
function soltar() {
  if (!tomado) return;
  tomado = null;
  dibujarPostits(); // cada uno vuelve a su lugar guardado
}
// El cursor al final del texto.
function enfocarTexto(t) {
  t.focus();
  getSelection().selectAllChildren(t);
  getSelection().collapseToEnd();
}

export function iniciarPostits() {
  arrastrar();
  alCambiarDeModo(dibujarPostits);
  document.addEventListener("reportes-postit", dibujarPostits);
}
