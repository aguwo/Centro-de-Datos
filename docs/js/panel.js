// El panel lateral: el formulario para crear o editar (ver un nodo es su ficha, ficha.js), y las propiedades de los tipos.
// Lee de los datos cargados (no del mapa), así funciona igual desde el Inicio.
import { db, $, el, avisarError, datos, colorDe, recargar, dia, hora, sinHora, cajasDe, rolEn } from "./base.js";
import { enfocar, desenfocar, ajustarMapa } from "./mapa.js";
import { crear, conectar, cabe, cambiar, cambiarProps } from "./acciones.js";
import { abrirFicha, refrescarFicha } from "./ficha.js";
import { parecidosEnLaWeb, avisosDeNotaEnPantalla } from "./revisar-web.js";
import { icono } from "./dibujos.js";
import { seUsa } from "./opcionales.js";
import { conHoraISO, aHora, hhmm, horaDecimal, SEMANA, diasQueNombra, textoDeDias } from "./fechas.js";

const ESTADOS = ["Inbox", "Por hacer", "En curso", "Esperando", "Hecho"]; // los mismos del paso 3

// ---------- Propiedades (paso 23) ----------
// Cada tipo dice qué propiedades tiene. "estado" y "fecha" viven en su columna del nodo; el resto, en props.
const EN_COLUMNA = ["estado", "fecha"];
// Las del tipo, menos las marcadas "oculta" (las maneja otra parte, como "excepto" el calendario).
const todasDe = (clave) => datos.tipo.get(clave)?.propiedades ?? [];
const propiedadesDe = (clave) => todasDe(clave).filter((p) => !p.oculta);
// Las opcionales que no usas (opcionales.js) van aparte, en «Otros datos».
const aMano = (clave) => { const todas = propiedadesDe(clave), cosas = datos.nodos.filter((n) => n.tipos.clave === clave); return (p) => seUsa(p, todas, cosas, datos.disposiciones); };
const valorDe = (n, p) => (EN_COLUMNA.includes(p.clave) ? n[p.clave] : n.props?.[p.clave]);

// Cómo se lee un valor: fechas como 22-10-2026 (con hora si tiene), Sí/No, números y textos tal cual.
export function legible(p, v) {
  if (v === null || v === undefined || v === "") return null;
  if (p.tipo === "fecha" || p.tipo === "fecha_hora") return [dia(v)?.split("-").reverse().join("-"), hora(v)].filter(Boolean).join(" ");
  if (p.tipo === "booleano") return v ? "Sí" : "No";
  return typeof v === "object" ? JSON.stringify(v) : String(v);
}

// Los datos de un nodo que tienen valor, ya legibles: [{ nombre: "Prioridad", valor: "Alta" }, ...]
export const camposDe = (n) => propiedadesDe(n.tipos.clave)
  .map((p) => ({ clave: p.clave, nombre: p.nombre, tipo: p.tipo, valor: legible(p, valorDe(n, p)) })).filter((x) => x.valor !== null);
// ¿Su tipo tiene esta propiedad? (ej. "estado": se puede terminar)
export const tienePropiedad = (n, clave) => todasDe(n.tipos.clave).some((p) => p.clave === clave);

// El control del formulario para una propiedad, según su tipo, ya con el valor actual.
export function control(p, v) {
  const lista = (opciones) => {
    const s = el("select", {}, el("option", { value: "", textContent: "—" }), ...opciones.map((o) => el("option", { value: o, textContent: o })));
    s.value = v ?? "";
    return s;
  };
  switch (p.tipo) {
    case "estado": return lista(ESTADOS);
    case "seleccion": return lista(p.opciones ?? []);
    case "booleano": return el("input", { type: "checkbox", checked: !!v, className: "check" });
    case "numero": return el("input", { type: "number", step: "any", value: v ?? "" });
    case "fecha": return diaYHora(v);
    case "fecha_hora": return el("input", { type: "datetime-local", value: v ? `${dia(v)}T${horaDeControl(v) || "00:00"}` : "" });
    case "hora": return elegirHora(v); // solo la hora del día, ej. "08:00"
    case "dias_semana": return elegirDias(v);
    case "enlace": return el("input", { type: "url", value: v ?? "", placeholder: "https://…" });
    case "imagen": return el("input", { type: "url", value: v ?? "", placeholder: "https://… (el enlace a una foto)" });
    default: return el("input", { value: v ?? "" });
  }
}

// La hora como la piden los campos de hora ("14:30"; vacío si no tiene), sin depender del idioma del navegador.
const horaDeControl = (v) => (v && !sinHora(new Date(v)) ? hhmm(horaDecimal(v)) : "");
// Un día con hora opcional (paso 126): el día y al lado la hora. Sin hora queda para todo el día.
// Se guarda como antes ("2026-11-20") si no tiene hora, o como fecha completa si la tiene.
const diaYHora = (v) => el("span", { className: "dia-y-hora" }, el("input", { type: "date", value: dia(v) ?? "", ariaLabel: "Día" }), elegirHora(horaDeControl(v)));
const leerDiaYHora = (c) => {
  const d = c.querySelector("input").value, h = c.querySelector(".elegir-hora").value;
  return !d ? null : h ? conHoraISO(d, aHora(h)) : d;
};

// Paso 150: elegir una hora tocando, sin escribir. Un botón con la hora («Sin hora» si no tiene) abre debajo
// las 24 horas y los minutos (00, 15, 30, 45): tocar la hora la pone, tocar los minutos la pone y cierra.
// Guarda el valor en c.value ("08:30" o "") y avisa con un "change", como un campo normal.
const MINUTOS = ["00", "15", "30", "45"];
function elegirHora(v) {
  const c = el("span", { className: "elegir-hora" });
  const boton = el("button", { type: "button", className: "hora-elegida", onclick: () => (grilla.hidden = !grilla.hidden) });
  const opcion = (texto, alTocar) => el("button", { type: "button", textContent: texto, onclick: alTocar });
  const horas = Array.from({ length: 24 }, (_, h) => opcion(String(h).padStart(2, "0"), () => poner(`${horas[h].textContent}:${c.value.slice(3) || "00"}`)));
  const minutos = MINUTOS.map((m) => opcion(":" + m, () => { poner(`${c.value.slice(0, 2) || "08"}:${m}`); grilla.hidden = true; }));
  const quitar = opcion("Sin hora", () => { poner(""); grilla.hidden = true; });
  const grilla = el("div", { className: "grilla-hora", hidden: true },
    el("div", { className: "horas" }, ...horas), el("div", { className: "minutos" }, ...minutos, quitar));
  function poner(x, avisar = true) {
    c.value = x;
    boton.replaceChildren(icono("reloj"), x || "Sin hora");
    boton.classList.toggle("vacia", !x);
    horas.forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === x.slice(0, 2))));
    minutos.forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === ":" + x.slice(3))));
    if (avisar) c.dispatchEvent(new Event("change", { bubbles: true }));
  }
  poner(v ?? "", false);
  c.append(boton, grilla);
  return c;
}

// Paso 148: los días de la semana (los de un hábito) como botones L M M J V S D: se tocan para marcarlos.
// Se guarda como texto (fechas.js), el mismo que se escribía antes. Sin ninguno marcado no se guarda nada: toca todos los días.
function elegirDias(v) {
  const marcados = new Set(v ? diasQueNombra(v) : []);
  const c = el("fieldset", { className: "elegir-dias", title: "Sin ninguno marcado: todos los días" }, ...SEMANA.map((d, i) =>
    el("button", { type: "button", textContent: d[0], title: d, ariaLabel: d, ariaPressed: String(marcados.has(i)), onclick: (e) => {
      e.currentTarget.setAttribute("aria-pressed", String(e.currentTarget.getAttribute("aria-pressed") !== "true"));
      c.dispatchEvent(new Event("change", { bubbles: true }));
    } })));
  return c;
}
const leerDias = (c) => [...c.querySelectorAll("button")].flatMap((b, i) => (b.getAttribute("aria-pressed") === "true" ? [i] : []));

// Lo contrario: del control al valor que se guarda (vacío = null, que borra la propiedad).
export function leer(p, c) {
  if (p.tipo === "booleano") return c.checked;
  if (p.tipo === "fecha") return leerDiaYHora(c);
  if (p.tipo === "dias_semana") return textoDeDias(leerDias(c));
  if (!c.value) return null;
  if (p.tipo === "numero") return Number(c.value);
  if (p.tipo === "fecha_hora") return new Date(c.value).toISOString();
  return c.value;
}

function abrir(...contenido) {
  $("panel").replaceChildren(...contenido);
  $("panel").classList.remove("oculto");
  document.body.classList.add("con-panel"); // el mapa se corre para dejarle espacio al panel
  ajustarMapa();
}

export function cerrarPanel() {
  $("panel").classList.add("oculto");
  document.body.classList.remove("con-panel");
  ajustarMapa();
}

// Ver un nodo: su ficha (ficha.js, paso 104). El panel queda solo para el formulario de crear o editar.
export function mostrarPanel(id) {
  cerrarPanel();
  abrirFicha(id);
}

// Paso 103: las propiedades de uno o varios nodos, para cambiarlas ahí mismo (Archivos las muestra a la derecha).
// Con varios salen las que tienen todos; si sus valores no son iguales, la propiedad dice «varias».
// Cada cambio se guarda al tiro, en todos.
export function editorDePropiedades(nodos) {
  const [primero, ...resto] = nodos;
  const comunes = propiedadesDe(primero.tipos.clave)
    .filter((p) => resto.every((n) => propiedadesDe(n.tipos.clave).some((q) => q.clave === p.clave && q.tipo === p.tipo)));
  const usa = aMano(primero.tipos.clave), aLaVista = (p) => usa(p) || nodos.some((n) => legible(p, valorDe(n, p)) !== null);
  const otras = comunes.filter((p) => !aLaVista(p)), lista = el("dl", { className: "propiedades" }, ...comunes.filter(aLaVista).flatMap(fila));
  return otras.length ? el("div", {}, lista, el("details", { className: "otros-datos" }, el("summary", { textContent: "Otros datos" }), el("dl", { className: "propiedades" }, ...otras.flatMap(fila)))) : lista;
  function fila(p) {
    const varias = new Set(nodos.map((n) => JSON.stringify(valorDe(n, p) ?? null))).size > 1;
    const c = control(p, varias ? null : valorDe(primero, p));
    c.onchange = () => {
      const v = leer(p, c);
      for (const n of nodos) EN_COLUMNA.includes(p.clave) ? cambiar(n, { [p.clave]: v }) : cambiarProps(n, { [p.clave]: v });
    };
    return [el("dt", {}, p.nombre, varias ? el("small", { textContent: "varias" }) : ""), el("dd", {}, c)];
  }
}

// Paso 295: las propiedades de la ficha se leen como texto y se vuelven campo al tocarlas. Las vacías van aparte, en una
// línea que se abre (vista.vacias). alCerrar se llama al terminar de editar una.
export function propiedadesDeLectura(n, vista, alCerrar) {
  const todas = propiedadesDe(n.tipos.clave), lector = rolEn(n) === "lector";
  const vacia = (p) => p.tipo !== "booleano" && legible(p, valorDe(n, p)) === null;
  const fila = (p) => [el("dt", { textContent: p.nombre }), filaEditable(n, p, lector, alCerrar)];
  const llenas = todas.filter((p) => !vacia(p)), usa = aMano(n.tipos.clave), vacias = todas.filter((p) => vacia(p) && usa(p)), otras = lector ? [] : todas.filter((p) => vacia(p) && !usa(p));
  const lista = el("dl", { className: "propiedades de-lectura" }, ...llenas.flatMap(fila), ...(vista.vacias ? vacias.flatMap(fila) : []), ...(vista.otras ? otras.flatMap(fila) : []));
  const abrirVacias = vacias.length ? el("button", { type: "button", className: "ver-vacias", ariaExpanded: String(!!vista.vacias),
    textContent: vista.vacias ? "Ocultar las vacías" : vacias.length === 1 ? "+ 1 propiedad vacía" : `+ ${vacias.length} propiedades vacías`,
    onclick: () => { vista.vacias = !vista.vacias; alCerrar(); } }) : "";
  const abrirOtras = otras.length ? el("button", { type: "button", className: "ver-vacias", ariaExpanded: String(!!vista.otras),
    textContent: vista.otras ? "Ocultar otros datos" : "+ Agregar otro dato", onclick: () => { vista.otras = !vista.otras; alCerrar(); } }) : "";
  return [lista, abrirVacias, abrirOtras];
}
function filaEditable(n, p, lector, alCerrar) {
  const dd = el("dd");
  dd.dataset.prop = p.clave; // para devolverle el foco al redibujar
  let valor = valorDe(n, p); // lo último que se guardó desde aquí: se ve al tiro, sin esperar a la base
  const guardar = async (nuevo) => {
    const antes = valor, ahora = datos.nodo.get(n.id) ?? n; // el de ahora: una recarga pudo traer otras propiedades
    valor = nuevo;
    const ok = await (EN_COLUMNA.includes(p.clave) ? cambiar(ahora, { [p.clave]: nuevo }) : cambiarProps(ahora, { [p.clave]: nuevo }));
    if (ok === false) { valor = antes; if (!dd.classList.contains("editando")) leerla(); }
  };
  const leerla = () => {
    const texto = legible(p, valor);
    dd.classList.remove("editando");
    dd.replaceChildren(lector ? el("span", { className: "valor", textContent: texto ?? "—" })
      : el("button", { type: "button", className: "valor" + (texto === null ? " sin" : ""), textContent: texto ?? "Agregar", title: texto ?? "",
        ariaLabel: `${p.nombre}: ${texto ?? "vacía"}. Cambiar`, onclick: editarla }));
  };
  const editarla = () => {
    const c = control(p, valor), campo = c.matches("input, select") ? c : c.querySelector("input, button");
    const inicial = valor ?? null;
    if (c.matches("input, select")) c.ariaLabel = p.nombre;
    let conDedo = false; // con el dedo o el mouse, el foco se mueve antes del clic (y en Safari, a la ventana): manda el toque
    const escuchas = { pointerdown: (e) => { conDedo = true; if (fuera(e)) alSoltar(); }, keydown: () => { conDedo = false; }, focusin: (e) => { if (!conDedo && fuera(e)) cerrar(); } };
    const fuera = (e) => !dd.contains(e.target);
    // Tocar afuera la cierra recién después del clic: si el campo se achica antes, el toque caería en otra cosa.
    const alSoltar = () => { const fin = () => { clearTimeout(espera); document.removeEventListener("click", fin); cerrar(); }, espera = setTimeout(fin, 350); document.addEventListener("click", fin); };
    const cerrar = (foco = false) => {
      if (!dd.classList.contains("editando")) return;
      for (const k in escuchas) document.removeEventListener(k, escuchas[k], true);
      if (c.contains(document.activeElement)) document.activeElement.blur(); // lo escrito se guarda antes de sacar el campo
      leerla();
      if (foco) dd.querySelector("button")?.focus();
      setTimeout(alCerrar, 300);
    };
    c.onchange = () => { guardar(leer(p, c)); if (c.matches("select")) cerrar(true); };
    c.onkeydown = (e) => {
      if (e.key !== "Escape" && !(e.key === "Enter" && e.target.matches("input"))) return;
      e.preventDefault(); e.stopPropagation(); // Esc deja el campo, no cierra la ficha
      if (e.key === "Escape") {
        c.onchange = null; // lo a medio escribir no se guarda, y lo que ya se guardó vuelve a como estaba
        if ((valor ?? null) !== inicial) guardar(inicial);
      }
      cerrar(true);
    };
    dd.classList.add("editando");
    dd.replaceChildren(c);
    campo?.focus();
    if (c.matches("select")) try { c.showPicker(); } catch { /* el navegador no lo deja: queda a un toque */ }
    for (const k in escuchas) document.addEventListener(k, escuchas[k], true);
  };
  if (p.tipo === "booleano") {
    const c = control(p, valor);
    Object.assign(c, { ariaLabel: p.nombre, disabled: lector, onchange: () => guardar(leer(p, c)) });
    dd.append(c);
  } else leerla();
  return dd;
}

// Cuando cambian los datos, la ficha abierta se vuelve a dibujar. Un formulario a medio llenar no se toca.
export const refrescarPanel = refrescarFicha;

// Formulario para crear (sin nodo) o editar (con nodo). Se muestra en el mismo panel.
// Al crear: tipos = lo que se puede crear desde aquí (["tarea", "evento"]; sin lista, todos los tipos)
// y tipo = cuál viene elegido. Lo arma "+ Nuevo" (nuevo.js) según el apartado donde estás.
// Al editar con tipos, también se puede cambiar el tipo (un post-it que pasa a proyecto).
// valores = con qué empiezan algunos campos, ej. { estado: "Por hacer" } al ordenar un post-it.
// dentro = el id de la carpeta donde empieza «Dentro de» (paso 131; al editar, donde ya está).
// conexion = con qué conexión empieza «Conectar a», ej. { relacion: "aporta_a", destino_id } (las que no son «estar dentro»).
const PRINCIPALES = 3; // cuántas propiedades se ven de entrada; el resto va en "Más detalles"
export function formulario(n, { tipos, tipo: elegido, valores = {}, conexion, dentro } = {}) {
  const editando = !!n;
  const campo = (etiqueta, control) => [el("label", { textContent: etiqueta }), control];
  let tipo = n?.tipos.clave ?? elegido ?? tipos?.[0] ?? "tarea";
  const tipoElegido = () => datos.tipo.get(tipo);
  const inicial = () => conexion;
  const dondeEmpieza = dentro ?? (n && datos.padre.get(n.id)) ?? "";

  // Qué crear: con pocos tipos, botones a la vista; con todos, una lista agrupada por módulo (como la leyenda).
  let selector;
  if (editando && !tipos) selector = el("span");
  else if (tipos) {
    selector = el("div", { className: "tipos" }, ...tipos.filter((c) => datos.tipo.has(c)).map((c) => {
      const b = el("button", { type: "button", textContent: datos.tipo.get(c).nombre, onclick: () => { tipo = c; ajustarCampos(); } });
      b.dataset.clave = c;
      b.style.setProperty("--c", colorDe(c));
      return b;
    }));
  } else {
    selector = el("select", { required: true, onchange: () => { tipo = selector.value; ajustarCampos(); } });
    const grupos = new Map();
    for (const t of datos.tipos) {
      if (!grupos.has(t.modulo)) {
        grupos.set(t.modulo, el("optgroup", { label: t.modulo }));
        selector.append(grupos.get(t.modulo));
      }
      grupos.get(t.modulo).append(el("option", { value: t.clave, textContent: t.nombre }));
    }
    selector.value = tipo;
  }

  const titulo = el("input", { required: true, value: n?.titulo ?? "", placeholder: "¿Qué es?" });
  const contenido = el("textarea", { value: n?.contenido ?? "", placeholder: "Notas, detalles…" });

  // Un campo por cada propiedad del tipo elegido: las primeras a la vista, el resto en "Más detalles".
  // Al editar, también queda a la vista lo que ya tiene un valor. Al cambiar el tipo se vuelven a armar.
  const principales = el("div"), mas = el("div"), otros = el("div"), otrosDatos = el("details", {}, el("summary", { textContent: "Otros datos" }), otros);
  const detalles = el("details", {}, el("summary", { textContent: "Más detalles" }), mas, otrosDatos, ...campo("Notas", contenido));
  let campos = []; // [{ p, c }]: la propiedad y su control
  // Dónde está (paso 131): las carpetas que aceptan el tipo elegido, con su camino. Vacío = suelto.
  const carpeta = el("select");
  const camino = (id) => [...cajasDe(id).reverse(), id].map((c) => datos.nodo.get(c)?.titulo).join(" › ");
  function ajustarCarpetas() {
    const elegida = carpeta.value || dondeEmpieza;
    const opciones = datos.nodos.filter((x) => x.id !== n?.id && cabe(tipo, x.id)).map((x) => ({ id: x.id, texto: camino(x.id) }))
      .sort((a, b) => a.texto.localeCompare(b.texto, "es"));
    carpeta.replaceChildren(el("option", { value: "", textContent: "(suelto)" }),
      ...opciones.map((o) => el("option", { value: o.id, textContent: o.texto })));
    carpeta.value = elegida;
    if (carpeta.selectedIndex < 0) carpeta.value = ""; // este tipo no cabe en esa carpeta
  }
  // Una conexión nueva (al crear, la primera): relación + nodo de destino, según lo que permite el tipo.
  // Estar dentro de algo no es una conexión: es «Dentro de».
  const relacion = el("select", { onchange: () => ajustarDestinos() });
  const destino = el("select");
  function ajustarCampos() {
    for (const b of selector.querySelectorAll("button")) b.setAttribute("aria-pressed", b.dataset.clave === tipo);
    const valorInicial = (p) => (p.clave in valores ? valores[p.clave] : n ? valorDe(n, p) : p.tipo === "estado" ? "Por hacer" : null);
    campos = propiedadesDe(tipo).map((p) => ({ p, c: control(p, valorInicial(p)) }));
    const usa = aMano(tipo), deSiempre = campos.filter(({ p }) => usa(p)), otras = campos.filter(({ p }) => !usa(p));
    const conValor = (x) => !!n && legible(x.p, valorDe(n, x.p)) !== null, aLaVista = (x) => deSiempre.indexOf(x) >= 0 && deSiempre.indexOf(x) < PRINCIPALES || conValor(x);
    principales.replaceChildren(...campos.filter(aLaVista).flatMap(({ p, c }) => campo(p.nombre, c)));
    otros.replaceChildren(...otras.filter((x) => !conValor(x)).flatMap(({ p, c }) => campo(p.nombre, c)));
    otrosDatos.hidden = !otros.childElementCount;
    mas.replaceChildren(...deSiempre.filter((x) => !aLaVista(x)).flatMap(({ p, c }) => campo(p.nombre, c)));
    detalles.open = !!n?.contenido;
    relacion.replaceChildren(el("option", { value: "", textContent: "(sin conexión)" }),
      ...(tipoElegido()?.conexiones ?? [])
        .map((c) => el("option", { value: c.relacion, textContent: c.relacion.replaceAll("_", " ") })));
    if (inicial()) relacion.value = inicial().relacion;
    if (relacion.selectedIndex < 0) relacion.value = ""; // este tipo no permite esa conexión
    ajustarDestinos();
    ajustarCarpetas();
  }
  function ajustarDestinos() {
    const regla = (tipoElegido()?.conexiones ?? []).find((c) => c.relacion === relacion.value);
    const candidatos = regla ? datos.nodos.filter((x) => regla.hacia.includes(x.tipos.clave)).sort((a, b) => a.titulo.localeCompare(b.titulo, "es")) : [];
    destino.replaceChildren(...candidatos.map((x) => el("option", { value: x.id, textContent: `${x.titulo} (${x.tipos.nombre})` })));
    destino.hidden = !candidatos.length;
    if (inicial()?.relacion === relacion.value) destino.value = inicial().destino_id;
  }

  // Lo mismo que revisan las IA al guardar, en una línea bajo el título. No frena: se puede crear o guardar igual.
  const revision = el("div", { className: "revision-guardar", ariaLive: "polite" });
  const largoAntes = editando ? (n.contenido ?? "").length : null;
  let pendiente, dicho = "", mostrado = null; // mostrado: lo parecido que la línea tiene a la vista
  function revisar() {
    clearTimeout(pendiente);
    const nombre = titulo.value.trim(), fecha = campos.find((x) => x.p.clave === "fecha");
    const [igual] = editando || !nombre ? [] : parecidosEnLaWeb(datos, { tipo, titulo: nombre, fecha: fecha && leer(fecha.p, fecha.c), padre_id: carpeta.value });
    const avisos = tipo === "nota" ? avisosDeNotaEnPantalla(nombre, contenido.value.trim(), largoAntes) : [];
    const ahora = JSON.stringify([igual?.id, igual?.titulo, avisos]);
    mostrado = igual?.id ?? null;
    if (ahora === dicho) return; // el lector de pantalla no repite lo mismo en cada letra
    dicho = ahora;
    revision.replaceChildren(
      ...(igual ? [el("p", {}, `Ya existe «${igual.titulo}». `, el("button", { type: "button", className: "enlace", textContent: "Abrir", onclick: () => abrirFicha(igual.id) }))] : []),
      ...avisos.map((t) => el("p", { textContent: t })));
  }
  const revisarLuego = () => { clearTimeout(pendiente); pendiente = setTimeout(revisar, 250); };

  const guardar = el("button", { className: "principal", textContent: editando ? "Guardar" : "Crear", type: "submit" });
  const cancelar = el("button", { textContent: "Cancelar", type: "button", onclick: () => (editando ? enfocar(n.id) : desenfocar()) });

  const form = el("form", { className: "nodo" },
    el("h2", { textContent: editando ? "Editar " + n.tipos.nombre.toLowerCase() : "Nuevo" }),
    selector, ...campo("Título", titulo), revision, principales,
    ...campo("Dentro de", carpeta),
    el("div", { className: "conexion" }, ...campo("Conectar a", relacion), destino),
    detalles,
    el("div", { className: "acciones" }, guardar, cancelar));

  form.oninput = form.onchange = revisarLuego;
  selector.addEventListener("click", revisarLuego); // los botones de tipo no avisan con «input»

  form.onsubmit = async (e) => {
    e.preventDefault();
    clearTimeout(pendiente);
    // Cada propiedad va a su columna o a props. Se parte de las props que ya tenía, para no perder ninguna.
    const cambios = { titulo: titulo.value.trim(), contenido: contenido.value.trim() || null };
    const props = { ...(n?.props ?? {}) };
    for (const { p, c } of campos) {
      const v = leer(p, c);
      if (EN_COLUMNA.includes(p.clave)) cambios[p.clave] = v;
      else if (v === null) delete props[p.clave];
      else props[p.clave] = v;
    }
    cambios.props = props;
    cambios.padre_id = carpeta.value || null;
    const conexion = relacion.value && { relacion: relacion.value, destino_id: destino.value };
    if (!editando) {
      // Con Enter enseguida la línea no alcanza a salir: entonces se avisa después de crear.
      const visto = mostrado;
      revisar();
      return crear(tipo, cambios, { conexion, revisar: !!mostrado && mostrado !== visto });
    }
    if (tipo !== n.tipos.clave) cambios.tipo_id = tipoElegido().id;
    const { error } = await db.from("nodos").update(cambios).eq("id", n.id);
    if (error) return avisarError(error.message);
    await conectar(n.id, conexion);
    await recargar(n.id);
  };

  abrir(form);
  ajustarCampos();
  revisar();
  titulo.focus();
}
