// El apartado Ajustes (paso 53): sus widgets. Cada control cambia una preferencia de apariencia.js
// y la web cambia al tiro (este mismo apartado, con sus ventanas de vidrio, sirve de vista previa).
//   modo      el estilo (Lavanda o Libreta, pasos 240 y 274), claro, oscuro o automático y el color de acento
//   fondo     el fondo de pantalla: tu paisaje, un degradado o una foto tuya, y cuánto se oscurece
//   barra     la barra lateral (paso 55): uno de cinco estilos, qué botones muestra y en qué orden
//   vistas    cómo se ve cada sección del escritorio infinito que tiene varias vistas (paso 81, ej. Salud), el minimapa y si el fondo se mueve
//   ventanas  qué tan transparente y difuminado es el vidrio, las esquinas y la letra
//   cuenta    con qué correo entraste, el botón para salir y la versión de la web (paso 162)
//   tuIA      la dirección del conector MCP para conectar tu IA (Claude, ChatGPT u otra), y cuáles tienes conectadas
import { db, el, avisar, datos, recargar, ocupado } from "./base.js";
import { SUPABASE_URL } from "../config.js";
import { icono } from "./dibujos.js";
import { VERSION, CAMBIOS } from "./version.js";
import { entradasDeLaBarra, dibujarTodo } from "./carcasa.js";
import { APARTADOS } from "./apartados.js";
import { selectorDeVistas, disposicionDe } from "./widgets.js";
import { preferencia, cambiar, ESTILOS, TEMAS, TONOS, FONDOS, BARRAS, COMPORTAMIENTOS, LETRAS, cssDelFondo, ZOOMS, MINIMAPAS, tuFoto, tuCara, ponerFoto, achicar, volverALoDeSiempre } from "./apariencia.js";

// Las ventanas de Ajustes se ponen al día juntas: un cambio en una (ej. el modo) se ve en las otras.
const ponerAlDia = new Set();
const elegir = (campos) => { cambiar(campos); for (const f of ponerAlDia) f(); };
const conPonerAlDia = (f) => { ponerAlDia.add(f); return f; };

// Un grupo de botones donde se elige uno (aria-pressed marca el elegido).
function opciones(campo, lista, contenido, clase) {
  const caja = el("div", { className: clase, role: "group" });
  const botones = (Array.isArray(lista) ? lista : Object.entries(lista)).map(([valor, nombre]) => { // lista = { valor: nombre } o [[valor, nombre]] (en orden y con valores que no son texto)
    const b = el("button", { type: "button", title: nombre, onclick: () => elegir({ [campo]: valor }) }, ...contenido(valor, nombre));
    b.dataset.valor = valor;
    return b;
  });
  caja.append(...botones);
  caja.marcar = (actual) => { for (const b of botones) b.ariaPressed = String(b.dataset.valor === String(actual)); };
  return caja;
}

// Un control deslizante con su nombre y su valor al lado. mostrar(v) escribe el valor como se lee (ej. "40 %").
function deslizador(nombre, campo, { min, max, paso, mostrar, extremos }) {
  const entrada = el("input", { type: "range", min, max, step: paso, oninput: () => elegir({ [campo]: Number(entrada.value) }) });
  const valor = el("output");
  const fila = el("label", { className: "deslizador" }, el("span", {}, nombre, valor), entrada,
    extremos ? el("small", { className: "extremos" }, el("span", { textContent: extremos[0] }), el("span", { textContent: extremos[1] })) : "");
  fila.poner = (v) => { entrada.value = v; valor.textContent = mostrar(v); };
  return fila;
}
const titulo = (texto) => el("h4", { className: "ajuste", textContent: texto });

export function modo(v) {
  // Paso 240: el estilo cambia toda la web; cada opción con un dibujito de cómo se ve una ventana.
  const estilos = opciones("estilo", Object.fromEntries(Object.entries(ESTILOS).map(([k, e]) => [k, e.nombre])), (valor) => [
    el("i", { className: "muestra-estilo " + valor }, el("b"), el("b"), el("b")), el("span", { textContent: ESTILOS[valor].nombre })], "estilos");
  const detalle = el("p", { className: "pista" });
  const temas = opciones("tema", TEMAS, (valor, nombre) => [el("i", { className: "muestra-tema " + valor }), el("span", { textContent: nombre })], "temas");
  const tonos = opciones("tono", TONOS, (valor) => [el("i", { style: `background:${valor}` })], "tonos");
  const otro = el("input", { type: "color", title: "Otro color", oninput: () => elegir({ tono: otro.value }) });
  tonos.append(el("label", { className: "otro-tono", title: "Otro color" }, otro));
  v.append(titulo("Estilo"), estilos, detalle, titulo("Modo"), temas, el("p", { className: "pista", textContent: "Automático sigue a tu equipo: claro de día, oscuro de noche si lo tienes así." }),
    titulo("Color"), tonos);
  return conPonerAlDia(() => {
    const p = preferencia();
    estilos.marcar(p.estilo);
    detalle.textContent = ESTILOS[p.estilo].detalle;
    temas.marcar(p.tema);
    const deSiempre = ESTILOS[p.estilo].tono; // el color que trae el estilo mientras no elijas otro
    tonos.marcar(p.tono ?? deSiempre);
    otro.value = p.tono ?? deSiempre;
    otro.parentElement.ariaPressed = String(!!p.tono && !TONOS[p.tono]);
  });
}

export function fondo(v) {
  const tiles = el("div", { className: "fondos", role: "group" });
  const subir = el("input", { type: "file", accept: "image/*", hidden: true, onchange: async () => {
    const archivo = subir.files[0];
    subir.value = "";
    if (archivo) ponerFoto("fondo", await achicar(archivo));
    for (const f of ponerAlDia) f();
  } });
  const oscurecer = deslizador("Oscurecer el fondo", "oscurecer", { min: 0, max: 0.8, paso: 0.05, mostrar: (x) => Math.round(x * 100) + " %" });
  const auto = el("button", { type: "button", className: "chico", textContent: "Como el modo", onclick: () => elegir({ oscurecer: null }) });
  oscurecer.querySelector("span").append(auto);
  const soloVentana = el("p", { className: "pista", textContent: "Libreta no usa foto de fondo. Lo que elijas aquí se ve al volver a «Lavanda»." });
  v.append(soloVentana, tiles, subir, oscurecer);
  return conPonerAlDia(() => {
    const p = preferencia();
    soloVentana.hidden = p.estilo !== "libreta";
    const tile = (id, nombre, extra = "") => {
      const b = el("button", { type: "button", className: "fondo-tile", ariaPressed: String(p.fondo === id), onclick: () => elegir({ fondo: id }) },
        el("span", { textContent: nombre }), extra);
      b.style.backgroundImage = cssDelFondo(id);
      return b;
    };
    const quitar = el("i", { className: "quitar", title: "Quitar tu foto", textContent: "×", onclick: (e) => { e.stopPropagation(); ponerFoto("fondo", null); for (const f of ponerAlDia) f(); } });
    tiles.replaceChildren(
      ...Object.entries(FONDOS).filter(([id]) => id !== "propia").map(([id, f]) => tile(id, f.nombre)),
      tuFoto("fondo") ? tile("propia", FONDOS.propia.nombre, quitar) : "",
      el("button", { type: "button", className: "fondo-tile subir", onclick: () => subir.click() },
        el("b", { textContent: "+" }), el("span", { textContent: tuFoto("fondo") ? "Cambiar foto" : "Subir foto" })));
    const efectivo = p.oscurecer ?? (document.documentElement.dataset.tema === "oscuro" && p.fondo !== "lavanda" ? 0.45 : 0);
    oscurecer.poner(efectivo);
    auto.hidden = p.oscurecer === null;
  });
}

// La barra lateral: el estilo (cada opción con un dibujito de cómo queda) y sus botones.
// Los botones se esconden con su casilla y se ordenan arrastrándolos de su asa (⋮⋮). Lo del escritorio infinito va junto en «Escritorio».
export function barra(v) {
  const estilos = opciones("barra", Object.fromEntries(Object.entries(BARRAS).map(([k, b]) => [k, b.nombre])), (valor) => [
    el("i", { className: "muestra-barra " + valor }, el("b"), el("b"), el("b")), el("span", { textContent: BARRAS[valor].nombre })], "barras");
  // Paso 122: cómo se porta (fija, respira o se esconde sola), con su dibujito.
  const porta = opciones("comportamiento", Object.fromEntries(Object.entries(COMPORTAMIENTOS).map(([k, c]) => [k, c.nombre])), (valor) => [
    el("i", { className: "muestra-barra iconos " + valor }, el("b"), el("b"), el("b")), el("span", { textContent: COMPORTAMIENTOS[valor].nombre })], "barras");
  const detalle = el("p", { className: "pista" }), detallePorta = el("p", { className: "pista" }), lista = el("ol", { className: "botones-barra" });
  // Paso 275: con Lavanda, en el computador no hay barra lateral (hay una de arriba con pestañas y una de íconos): su estilo y su
  // comportamiento valen solo con Libreta. Se esconden, no se quitan; los botones y su orden siguen valiendo en las dos.
  const soloLibreta = [titulo("Estilo"), estilos, detalle, titulo("Cómo se porta"), porta, detallePorta];
  const notaLavanda = el("p", { className: "pista", textContent: "Con Lavanda la barra del computador es la de arriba (secciones en pestañas) y la de íconos a la izquierda: sus botones son los de abajo. El estilo y el comportamiento de la barra lateral valen con Libreta." });
  v.append(notaLavanda, ...soloLibreta, titulo("Botones"), lista,
    el("p", { className: "pista", textContent: "Se ve en el computador. En el teléfono la barra es la de abajo, con el mismo orden." }));
  const dibujo = (x) => el("span", { className: "icono-barra" }, icono(x.icono));
  return conPonerAlDia(() => {
    const p = preferencia(), todos = entradasDeLaBarra().filter((e) => e.clase !== "cajon").map((e) => e.x); // los cajones no van en la barra
    notaLavanda.hidden = p.estilo === "libreta";
    for (const x of soloLibreta) x.hidden = p.estilo !== "libreta";
    estilos.marcar(p.barra);
    detalle.textContent = BARRAS[p.barra].detalle;
    porta.marcar(p.comportamiento);
    detallePorta.textContent = COMPORTAMIENTOS[p.comportamiento]?.detalle ?? "";
    const movibles = todos.filter((x) => !x.lugar && !x.abajo);
    lista.replaceChildren(...movibles.map((x) => {
      const ver = el("input", { type: "checkbox", checked: !p.ocultos.includes(x.id),
        onchange: () => elegir({ ocultos: ver.checked ? p.ocultos.filter((id) => id !== x.id) : [...p.ocultos, x.id] }) });
      const li = el("li", {}, el("span", { className: "asa-mover", textContent: "⋮⋮", title: "Arrastra para ordenar" }),
        el("label", { className: "casilla" }, ver, dibujo(x), el("span", { textContent: x.nombre })));
      li.dataset.id = x.id;
      arrastrable(li, lista, (ids) => {
        // El orden nuevo de los movibles, puesto en sus mismos puestos de la lista completa (así lo del escritorio no se mueve).
        const orden = todos.map((t) => t.id), puestos = movibles.map((m) => orden.indexOf(m.id));
        puestos.forEach((p, i) => { orden[p] = ids[i]; });
        elegir({ orden });
      });
      return li;
    }), ...todos.filter((x) => x.abajo).map((x) => el("li", { className: "fija" }, el("span", { className: "casilla" }, dibujo(x), el("span", { textContent: x.nombre })),
      el("small", { textContent: "siempre abajo" }))));
  });
}

// Arrastrar un <li> de una lista por su asa (.asa-mover): mientras lo mueves cambia de lugar entre sus hermanos,
// y al soltar, listo(ids) recibe el orden nuevo (los data-id de la lista). Sirve con mouse, lápiz o dedo.
function arrastrable(li, lista, listo) {
  li.querySelector(".asa-mover").onpointerdown = (e) => {
    e.preventDefault();
    li.classList.add("arrastrando");
    lista.classList.add("moviendo");
    // Se escucha en la página (no en el asa): al mover el <li> dentro de la lista, el asa perdería el puntero.
    const mover = (m) => {
      const otro = [...lista.children].find((o) => {
        const r = o.getBoundingClientRect();
        return o !== li && !o.classList.contains("fija") && m.clientY > r.top && m.clientY < r.bottom;
      });
      if (otro) otro.getBoundingClientRect().top > li.getBoundingClientRect().top ? otro.after(li) : otro.before(li);
    };
    const soltar = () => {
      removeEventListener("pointermove", mover);
      removeEventListener("pointerup", soltar);
      removeEventListener("pointercancel", soltar);
      li.classList.remove("arrastrando");
      lista.classList.remove("moviendo");
      listo([...lista.children].filter((o) => o.dataset.id).map((o) => o.dataset.id));
    };
    addEventListener("pointermove", mover);
    addEventListener("pointerup", soltar);
    addEventListener("pointercancel", soltar);
  };
}

// Las secciones del escritorio infinito con más de una vista: cuál ver se elige aquí y no en la sección,
// para que el escritorio quede limpio. Se guarda igual que en los demás apartados (widgets.js, elegirVista).
export function vistas(v) {
  const conVistas = APARTADOS.filter((a) => a.lugar && a.vistas?.length > 1);
  const selectores = conVistas.map((a) => selectorDeVistas(a, dibujarTodo));
  // Paso 113: cómo se ve el minimapa de la esquina.
  const minimapa = opciones("minimapa", MINIMAPAS, (valor, nombre) => [el("span", { textContent: nombre })], "zooms");
  // Paso 213: «Mover el fondo» vivía en Fondo de pantalla; es del escritorio infinito, así que va aquí.
  const mover = el("input", { type: "checkbox", onchange: () => elegir({ mover: mover.checked }) });
  v.append(titulo("Minimapa"), minimapa, ...conVistas.flatMap((a, i) => [titulo(a.nombre), selectores[i]]),
    el("label", { className: "casilla" }, mover, "Mover el fondo al recorrer el escritorio infinito"));
  return conPonerAlDia(() => {
    const p = preferencia();
    minimapa.marcar(p.minimapa);
    mover.checked = p.mover;
    conVistas.forEach((a, i) => selectores[i].marcar(disposicionDe(a)));
  });
}

export function ventanas(v) {
  const opacidad = deslizador("Vidrio", "opacidad", { min: 0.4, max: 1.3, paso: 0.05, extremos: ["Transparente", "Sólido"],
    mostrar: (x) => (x === 1 ? "como siempre" : x < 1 ? "más transparente" : "más sólido") });
  const desenfoque = deslizador("Desenfoque", "desenfoque", { min: 0, max: 48, paso: 2, mostrar: (x) => x + " px" });
  const radio = deslizador("Esquinas", "radio", { min: 0, max: 28, paso: 2, extremos: ["Rectas", "Redondas"], mostrar: (x) => x + " px" });
  // Paso 106: el tamaño de toda la web (también con clic derecho en cualquier parte).
  const zoom = opciones("zoom", ZOOMS.map((z) => [z, Math.round(z * 100) + " %"]), (valor, nombre) => [el("span", { textContent: nombre })], "zooms");
  const letras = opciones("letra", Object.fromEntries(Object.keys(LETRAS).map((k) => [k, k])), (valor) => [
    el("b", { textContent: "Aa", style: `font-family:${LETRAS[valor] ? `"${LETRAS[valor]}",` : ""} system-ui` }), el("span", { textContent: valor })], "letras");
  v.append(opacidad, desenfoque, radio, titulo("Tamaño de la web"), zoom, titulo("Letra"), letras,
    el("button", { type: "button", className: "de-siempre", textContent: "Volver a como venía", onclick: () => { volverALoDeSiempre(); for (const f of ponerAlDia) f(); } }));
  return conPonerAlDia(() => {
    const p = preferencia();
    opacidad.hidden = desenfoque.hidden = p.estilo === "libreta"; // Libreta es papel: no hay vidrio que ajustar
    opacidad.poner(p.opacidad);
    desenfoque.poner(p.desenfoque);
    radio.poner(p.radio);
    zoom.marcar(p.zoom);
    letras.marcar(p.letra);
    // «Inter» es la letra de siempre: en Libreta, la de siempre es otra (la del estilo), y el botón lo dice.
    const deSiempre = letras.querySelector('[data-valor="Inter"]'), nombre = ESTILOS[p.estilo].letra;
    deSiempre.title = deSiempre.lastChild.textContent = nombre;
    deSiempre.firstChild.style.fontFamily = `"${nombre}", system-ui`;
  });
}

// Paso 93: también tu foto de perfil (la que sale al pie de la barra). Se achica a 256 px: es chica y pesa poco.
export function cuenta(v) {
  const correo = el("p", { className: "correo" });
  const subir = el("input", { type: "file", accept: "image/*", hidden: true, onchange: async () => {
    const archivo = subir.files[0];
    subir.value = "";
    if (archivo) ponerFoto("perfil", await achicar(archivo, 256));
    ponerCara();
  } });
  const cara = el("button", { type: "button", className: "cambiar-cara", title: "Cambiar tu foto de perfil", onclick: () => subir.click() });
  const quitar = el("button", { type: "button", className: "chico", textContent: "Quitar la foto", onclick: () => { ponerFoto("perfil", null); ponerCara(); } });
  const ponerCara = () => { cara.replaceChildren(tuCara()); quitar.hidden = !tuFoto("perfil"); };
  const perfil = tuPerfil();
  v.append(el("div", { className: "tu-cara" }, cara, el("div", {}, correo, quitar)), subir, perfil.caja,
    el("button", { type: "button", className: "peligro", textContent: "Salir de la cuenta", onclick: () => db.auth.signOut({ scope: "local" }) }),
    el("p", { className: "version" }, "Versión v" + VERSION + " · ", el("a", { href: CAMBIOS, target: "_blank", rel: "noopener", textContent: "Qué cambió" })));
  return async () => {
    ponerCara();
    const { data } = await db.auth.getSession();
    correo.textContent = data.session ? "Entraste como " + data.session.user.email : "";
    perfil.poner(data.session);
  };
}

// Paso 156: tu perfil para compartir proyectos: tu @usuario (con él te invitan) y tu nombre. La foto es la de tu
// cuenta de Google (la base solo acepta esa). Lo ven solo quienes comparten un proyecto contigo.
function tuPerfil() {
  const usuario = el("input", { placeholder: "tu_usuario", ariaLabel: "Tu @usuario", autocomplete: "off", spellcheck: false,
    pattern: "[a-z0-9_]{3,20}", title: "De 3 a 20 letras minúsculas, números o _" });
  const nombre = el("input", { placeholder: "Tu nombre", ariaLabel: "Tu nombre", maxLength: 60 });
  let sesion = null;
  const guardar = el("form", { className: "tu-perfil", onsubmit: async (e) => {
    e.preventDefault();
    const u = usuario.value.trim().replace(/^@/, "").toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(u)) return avisar("El @usuario lleva de 3 a 20 letras minúsculas, números o _ (sin espacios ni tildes).");
    const meta = sesion?.user.user_metadata ?? {}, foto = meta.avatar_url ?? meta.picture;
    const { error } = await db.from("perfiles").upsert({ id: sesion.user.id, usuario: u, nombre: nombre.value.trim() || null,
      foto: /^https:\/\/lh[0-9]\.googleusercontent\.com\//.test(foto ?? "") ? foto : null });
    if (error) return avisar(error.code === "23505" ? `@${u} ya lo tiene otra persona: prueba otro.` : error.message);
    avisar("Perfil guardado. Te pueden invitar como @" + u + ".");
    recargar();
  } }, el("h4", { className: "ajuste", textContent: "Tu perfil (para compartir proyectos)" }),
  el("label", {}, el("span", { textContent: "@" }), usuario), nombre, el("button", { className: "principal", textContent: "Guardar" }));
  return {
    caja: guardar,
    poner(s) {
      sesion = s;
      const p = s && datos.perfiles.get(s.user.id);
      if (guardar.contains(document.activeElement)) return; // escribiendo: no se pisa
      usuario.value = p?.usuario ?? "";
      nombre.value = p?.nombre ?? s?.user.user_metadata?.full_name ?? "";
    },
  };
}

// Paso 143: Tu IA. Cada cuenta conecta la IA que quiera (Claude, ChatGPT, Gemini u otra con conectores MCP) a SU centro
// de datos: la IA entra con tu sesión (OAuth de Supabase con registro automático de apps, y la página de permiso de
// docs/oauth/consent) y la seguridad por fila la deja ver solo lo tuyo. El servidor y Martita no pasan por aquí (SQL 0033).
// Ninguna de estas apps tiene un enlace que agregue un conector de un toque: cada tarjeta copia la dirección y abre su
// página de conectores, y abajo quedan los 3 pasos que faltan (pegar y aprobar). La explicación va escondida en «?».
// Cuáles tienes conectadas lo dice Supabase (listGrants); «×» retira el permiso. El nombre de cada IA lo pone la propia
// app al registrarse: es texto de afuera, va con textContent, y su logo no se carga (sería pedir una imagen a cualquiera).
const DIRECCION_MCP = SUPABASE_URL + "/functions/v1/mcp";
const APROBAR = "«Conectar» → entra con Google → «Aprobar»";
const IAS = [
  { id: "claude", nombre: "Claude", marca: "C", abrir: "https://claude.ai/settings/connectors",
    pasos: ["«Agregar conector personalizado»", "Pega la dirección y agrega", APROBAR] },
  { id: "chatgpt", nombre: "ChatGPT", marca: "G", abrir: "https://chatgpt.com/#settings/Connectors",
    pasos: ["Avanzado → enciende «Modo desarrollador»", "«Crear app»: pega la dirección, inicio con OAuth", APROBAR],
    nota: "Necesita un plan con modo desarrollador." },
  { id: "gemini", nombre: "Gemini", marca: "✦", abrir: "https://gemini.google.com/customize/connectors",
    pasos: ["«+ Personalizado» (o «Agregar app»)", "Pega la dirección", APROBAR],
    nota: "Si no ves la opción, tu cuenta aún no la tiene." },
  { id: "otra", nombre: "Otra", marca: "+",
    pasos: ["Busca «conectores» o «MCP» en sus ajustes", "Pega la dirección (inicio con OAuth)", APROBAR] },
];

async function copiarDireccion() {
  try { await navigator.clipboard.writeText(DIRECCION_MCP); return true; } catch { return false; }
}

export function tuIA(v) {
  v.classList.add("tu-ia");
  // La explicación, plegada en un «?» al lado del título de la ventana.
  const explica = el("div", { className: "ia-explica", hidden: true },
    ...[["persona", "Entra con tu cuenta y ve solo lo tuyo."], ["dialogo", "Le hablas desde su app: lee, anota y ordena por ti."],
      ["candado", "No toca el servidor ni lo de otras personas."], ["no", "La desconectas cuando quieras, aquí abajo."]]
      .map(([ic, t]) => el("p", {}, icono(ic), el("span", { textContent: t }))));
  const ayuda = el("button", { type: "button", className: "ia-ayuda", textContent: "?", title: "¿Cómo funciona?", ariaExpanded: "false",
    onclick: () => { explica.hidden = !explica.hidden; ayuda.ariaExpanded = String(!explica.hidden); } });

  const guia = el("div", { className: "ia-guia", hidden: true, ariaLive: "polite" });
  const tarjetas = el("div", { className: "ia-tarjetas", role: "group", ariaLabel: "Elige tu IA" }, ...IAS.map((ia) => {
    const b = el("button", { type: "button", className: "ia-tarjeta", ariaPressed: "false",
      onclick: async () => {
        const copiada = await copiarDireccion(); // antes de abrir la pestaña: el permiso del portapapeles pide el clic
        if (ia.abrir) open(ia.abrir, "_blank", "noopener");
        for (const x of tarjetas.children) x.ariaPressed = String(x === b);
        mostrarGuia(ia, copiada);
      } },
      el("i", { className: "ia-marca", textContent: ia.marca }), el("span", { textContent: ia.nombre }));
    b.dataset.ia = ia.id;
    return b;
  }));

  function mostrarGuia(ia, copiada) {
    const estado = el("span", { className: "ia-copiada" + (copiada ? "" : " no"), textContent: copiada ? "✓ Dirección copiada" : "Copia la dirección" });
    const direccion = el("input", { type: "text", readOnly: true, value: DIRECCION_MCP, className: "direccion-mcp", ariaLabel: "Dirección del conector", onfocus: () => direccion.select() });
    const copiar = el("button", { type: "button", className: "chico", textContent: "Copiar", onclick: async () => {
      const ok = await copiarDireccion();
      if (!ok) direccion.focus();
      estado.className = "ia-copiada" + (ok ? "" : " no");
      estado.textContent = ok ? "✓ Dirección copiada" : "Cópiala con Ctrl+C";
    } });
    guia.replaceChildren(
      el("div", { className: "ia-guia-cabeza" }, estado,
        ia.abrir ? el("a", { href: ia.abrir, target: "_blank", rel: "noopener", className: "ia-abrir", textContent: `Abrir ${ia.nombre} ↗` }) : ""),
      el("ol", { className: "ia-pasos" }, ...ia.pasos.map((t) => el("li", { textContent: t }))),
      ia.nota ? el("p", { className: "pista", textContent: ia.nota }) : "",
      el("div", { className: "fila-direccion" }, direccion, copiar));
    guia.hidden = false;
  }

  const conectadas = el("ul", { className: "ias-conectadas" });
  const vacias = el("p", { className: "ia-ninguna" });
  v.append(el("div", { className: "ia-cabeza" }, el("p", { className: "ia-lema", textContent: "Conecta tu IA a tu centro de datos." }), ayuda),
    explica, tarjetas, guia, titulo("Conectadas"), conectadas, vacias);

  let ultima = 0;
  async function traer(siempre) {
    if (!siempre && Date.now() - ultima < 30_000) return; // se redibuja con cada dato que llega: no hace falta preguntar tanto
    ultima = Date.now();
    const { data, error } = await db.auth.oauth.listGrants();
    if (error) { conectadas.replaceChildren(); vacias.textContent = "No se pudo revisar. Puedes conectarla igual."; return; }
    const lista = (data ?? []).slice().sort((a, b) => String(b.granted_at).localeCompare(String(a.granted_at)));
    conectadas.replaceChildren(...lista.map((g) => {
      const nombre = g.client?.name || "Sin nombre";
      const desde = g.granted_at ? new Date(g.granted_at).toLocaleDateString("es-CL", { day: "numeric", month: "short" }) : "";
      const quitar = el("button", { type: "button", className: "ia-quitar", textContent: "×", title: `Desconectar ${nombre}`, ariaLabel: `Desconectar ${nombre}`,
        onclick: async () => {
          if (!confirm(`¿Desconectar «${nombre}»?\n\nDeja de entrar a tu centro de datos (lo que tenga abierto se corta en máximo una hora). Bórrala también de los conectores de esa app.`)) return;
          const r = await ocupado(quitar, () => db.auth.oauth.revokeGrant({ clientId: g.client.id }));
          if (r.error) { vacias.textContent = "No se pudo desconectar: " + r.error.message; return; }
          traer(true);
        } });
      return el("li", { title: desde ? "Conectada el " + desde : "" }, el("i", { className: "ia-punto" }),
        el("b", { textContent: nombre }), el("small", { textContent: desde }), quitar);
    }));
    vacias.textContent = lista.length ? "" : "Ninguna todavía.";
    vacias.hidden = !!lista.length;
  }
  addEventListener("focus", () => { if (v.isConnected) traer(true); }); // volviste de conectarla en la otra pestaña
  return () => traer(false);
}
