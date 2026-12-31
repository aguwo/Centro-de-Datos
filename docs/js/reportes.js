// Paso 215: reportar un problema (o una idea). Plan de la web, tarea 0b.3. Tabla reportes y cajón «reportes» (SQL 0045).
//   abrirReporte   la ventana para reportar: qué pasó, qué esperabas, qué tan grave, una captura opcional. Antes de
//                  enviar muestra lo que la web agrega sola (versión, apartado, navegador, pantalla, tema y los últimos
//                  errores técnicos); nunca tus datos. Se abre desde Ajustes → Reportes y desde el botón «Reportar»
//                  de los avisos de error (base.js, avisarError, evento «reportar»).
//   reportes       Ajustes → Reportes: el botón y «Mis reportes», con su estado y la respuesta. La cuenta dueña del
//                  servidor ve además los de todas las cuentas y les cambia el estado, la versión y la respuesta.
//   quizasArreglados  al entrar: «Tu reporte … quedó arreglado en vX» (lo avisado se guarda en preferencias, clave
//                  «reportes»: { avisados: [ids] }).
// Sin tope de reportes (decisión de Agustín, 6-dic). La base pone la seguridad: cada cuenta ve solo lo suyo. No van a GitHub (repo público).
// Todo lo escrito se pone con textContent: nunca como HTML.
import { db, el, avisar, sesion, nombreDe, irA, erroresRecientes, anotarError, ocupado, datos } from "./base.js";
import { sumarAlMenu } from "./menu.js";
import { VERSION } from "./version.js";
import { apartadoActual } from "./carcasa.js";
import { APARTADOS } from "./apartados.js";
import { icono } from "./dibujos.js";
import { navegador, aparato, queSeToco, filasDelContexto, resumenDe, arregladosPorAvisar } from "./reporte-contexto.js";

const ESTADOS = { nuevo: "Recibido", visto: "Visto", en_arreglo: "En arreglo", arreglado: "Arreglado", no_se_arregla: "No se arregla" };
const GRAVEDAD = { molesta: "Molesta", no_me_deja: "No me deja seguir" };
const TIPOS = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const MAXIMO = 5 * 1024 * 1024; // igual que el cajón de la base
const fechaCorta = (f) => new Date(f).toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" });

// ---------- Los errores de la web, aunque nadie los atrape ----------
// Solo los de la propia web (no los de extensiones del navegador ni de otros sitios). El aviso sale como mucho una vez por minuto.
let ultimoAviso = 0;
addEventListener("error", (e) => {
  if (!e.filename?.startsWith(location.origin)) return;
  const t = `${e.message} (${e.filename.slice(location.origin.length)}:${e.lineno})`;
  anotarError(t);
  if (Date.now() - ultimoAviso < 60000) return;
  ultimoAviso = Date.now();
  avisar("Algo falló en la web.", { texto: "Reportar", hacer: () => abrirReporte() });
});
addEventListener("unhandledrejection", (e) => anotarError("Sin atrapar: " + (e.reason?.message ?? e.reason)));
document.addEventListener("reportar", () => abrirReporte());
// «Reportar esto», en todo menú de clic derecho. En Claves no: así ninguna contraseña termina en un reporte.
const enClaves = () => apartadoActual() === "claves";
sumarAlMenu((e) => {
  if (enClaves() || e.target.closest?.(".boveda-cuerpo, dialog.reportar")) return null;
  const cosa = queSeToco(e.target, { nodo: (id) => datos.nodo.get(id), ajenos: (datos.todos ?? []).filter((n) => n.compartido_en).map((n) => n.titulo) }); // ahora: al enviar puede haberse redibujado
  return { texto: "Reportar esto", hacer: () => abrirReporte({ cosa }) };
});

function contexto(cosa) {
  const pagina = /^#pagina:([^:]+)/.exec(location.hash)?.[1];
  return {
    ...(cosa && { cosa }),
    ...(pagina && datos.nodo.get(pagina) && !datos.nodo.get(pagina).compartido_en && { pagina: resumenDe(datos.nodo.get(pagina).titulo, 80) }),
    aparato: aparato(navigator.userAgent),
    fecha: new Date().toLocaleString("es-CL", { dateStyle: "medium", timeStyle: "short" }),
    version: VERSION,
    apartado: apartadoActual(),
    navegador: navegador(navigator.userAgent),
    pantalla: `${innerWidth}×${innerHeight}${devicePixelRatio !== 1 ? " @" + devicePixelRatio + "x" : ""}`,
    tema: document.documentElement.dataset.tema ?? "",
    errores: erroresRecientes.slice(),
  };
}

// ---------- La ventana para reportar ----------
// Simple primero: eliges qué es, lo cuentas y envías. Lo demás aparece solo cuando sirve (qué tan grave y qué
// esperabas, solo si algo falla) o queda a un toque (la captura: elegir, arrastrar o pegar con Ctrl+V).
// Al enviar, la misma ventana dice «¡Gracias!» y deja ir a tus reportes.
const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const pesoLegible = (b) => b < 1024 * 1024 ? Math.max(1, Math.round(b / 1024)) + " KB" : (b / 1024 / 1024).toFixed(1).replace(".", ",") + " MB";
const enMac = /Mac|iPhone|iPad/.test(navigator.platform);
const TIPOS_DE_REPORTE = {
  error: { icono: "alerta", nombre: "Una molestia", detalle: "Algo falla, estorba o se ve mal",
    pista: "¿Qué pasó? Cuéntalo como se lo dirías a alguien: qué hiciste y qué viste." },
  idea: { icono: "idea", nombre: "Una recomendación", detalle: "Algo que te gustaría que la web tuviera",
    pista: "¿Qué te gustaría? Cuéntalo con tus palabras, y para qué te serviría." },
};

export function abrirReporte({ cosa } = {}) { // el error del aviso ya quedó en erroresRecientes (base.js)
  if (document.querySelector("dialog.reportar[open]")) return;
  if (enClaves()) return avisar("En Claves no se reporta, para no guardar una contraseña. Sal de Claves y repórtalo desde ahí.");
  const c = contexto(cosa);
  let clase = "error", archivo = null, url = null;

  // 1 · Qué es: dos tarjetas grandes.
  const tipos = el("div", { className: "rep-tipos", role: "radiogroup", ariaLabel: "Qué quieres contar" });
  const tarjetas = Object.entries(TIPOS_DE_REPORTE).map(([v, t]) => el("button", { type: "button", role: "radio", className: "rep-tipo " + v,
    onclick: () => { clase = v; marcar(); quePaso.focus(); } },
    el("span", { className: "rep-tipo-icono" }, icono(t.icono)),
    el("span", { className: "rep-tipo-texto" }, el("b", { textContent: t.nombre }), el("small", { textContent: t.detalle }))));
  tipos.append(...tarjetas);
  tipos.onkeydown = (e) => { // flechas entre las dos, como un grupo de opciones
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault(); clase = clase === "error" ? "idea" : "error"; marcar(); tarjetas[clase === "error" ? 0 : 1].focus();
  };

  // 2 · Lo que pasó: crece mientras escribes.
  const quePaso = el("textarea", { required: true, rows: 3, maxLength: 4000, ariaLabel: "Qué pasó", oninput: () => { crecer(quePaso); listo(); } });
  const cuenta = el("small", { className: "rep-cuenta" });
  const crecer = (t) => { t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight + 2, 260) + "px"; };

  // 3 · Solo si algo falla: qué tan grave y qué esperabas.
  let gravedad = "molesta";
  const chips = Object.entries({ molesta: "Puedo seguir, pero molesta", no_me_deja: "No me deja seguir" }).map(([v, nombre]) =>
    el("button", { type: "button", className: "rep-chip", role: "radio", textContent: nombre, onclick: () => { gravedad = v; marcar(); } }));
  const queEsperabas = el("textarea", { rows: 2, maxLength: 4000, placeholder: "Qué esperabas que pasara (opcional)", ariaLabel: "Qué esperabas",
    oninput: () => crecer(queEsperabas) });
  const soloError = el("div", { className: "rep-abre" }, el("div", { className: "rep-abre-dentro" },
    el("div", { className: "rep-fila" }, el("span", { className: "rep-etiqueta", textContent: "¿Te deja seguir?" }),
      el("div", { className: "rep-chips", role: "radiogroup", ariaLabel: "Qué tan grave" }, ...chips)),
    queEsperabas));

  // 4 · La captura: elegir, arrastrar o pegar.
  const elegir = el("input", { type: "file", accept: Object.keys(TIPOS).join(","), hidden: true, onchange: () => tomar(elegir.files[0]) });
  const zona = el("div", { className: "rep-zona", tabIndex: 0, role: "button",
    ariaLabel: "Agregar una captura", onclick: (e) => { if (!e.target.closest(".rep-quitar")) elegir.click(); },
    onkeydown: (e) => { if ((e.key === "Enter" || e.key === " ") && !archivo) { e.preventDefault(); elegir.click(); } } });
  for (const ev of ["dragenter", "dragover"]) zona.addEventListener(ev, (e) => { e.preventDefault(); zona.classList.add("encima"); });
  for (const ev of ["dragleave", "drop"]) zona.addEventListener(ev, () => zona.classList.remove("encima"));
  zona.addEventListener("drop", (e) => { e.preventDefault(); tomar(e.dataTransfer.files[0]); });
  function tomar(f) {
    if (!f) return;
    if (!TIPOS[f.type]) return avisar("La captura tiene que ser una imagen PNG, JPG o WebP.");
    if (f.size > MAXIMO) return avisar("La captura pesa más de 5 MB: prueba con una más chica.");
    archivo = f;
    pintarZona();
  }
  function pintarZona() {
    if (url) URL.revokeObjectURL(url);
    url = archivo ? URL.createObjectURL(archivo) : null;
    zona.classList.toggle("con-foto", !!archivo);
    zona.replaceChildren(...(archivo ? [
      el("img", { src: url, alt: "Tu captura" }),
      el("span", { className: "rep-zona-texto" }, el("b", { textContent: "Captura lista" }), el("small", { textContent: pesoLegible(archivo.size) + " · toca para cambiarla" })),
      el("button", { type: "button", className: "rep-quitar", ariaLabel: "Quitar la captura", textContent: "×",
        onclick: () => { archivo = null; elegir.value = ""; pintarZona(); zona.focus(); } }),
    ] : [
      el("span", { className: "rep-zona-icono" }, icono("imagen")),
      el("span", { className: "rep-zona-texto" }, el("b", { textContent: "Agregar una captura" }),
        el("small", { textContent: matchMedia("(pointer: coarse)").matches ? "Opcional · ayuda mucho a entender" : `Opcional · arrástrala aquí o pégala con ${enMac ? "⌘" : "Ctrl"}+V` })),
    ]));
  }
  pintarZona();

  // 5 · Lo que se agrega solo: en una línea, y el detalle a un toque.
  const filas = filasDelContexto({ ...c, apartado: nombreDelApartado(c.apartado) });
  const detalle = el("dl", { className: "rep-detalle" }, ...filas.flatMap(([k, v]) => [el("dt", { textContent: k }), el("dd", { textContent: v })]));
  const verDetalle = el("button", { type: "button", className: "rep-ver", ariaExpanded: String(!!cosa), textContent: "Ver qué se envía",
    onclick: () => { const abierto = verDetalle.ariaExpanded !== "true"; verDetalle.ariaExpanded = String(abierto); caja.classList.toggle("abierta", abierto); } });
  const caja = el("div", { className: cosa ? "rep-contexto abierta" : "rep-contexto" },
    el("div", { className: "rep-contexto-linea" }, icono("candado"),
      el("span", { textContent: cosa ? "Se envía esto junto a lo que escribas. Revísalo." : `Se adjunta la versión, la pantalla y el navegador${c.errores.length ? ` y ${c.errores.length === 1 ? "el último error" : "los últimos errores"}` : ""}. Nunca tus datos.` }),
      verDetalle),
    el("div", { className: "rep-abre" }, el("div", { className: "rep-abre-dentro" }, detalle)));

  const enviar = el("button", { className: "principal rep-enviar", disabled: true }, el("span", { textContent: "Enviar" }));
  const listo = () => {
    enviar.disabled = !quePaso.value.trim();
    const n = quePaso.value.length;
    cuenta.textContent = n > 3500 ? `${n} / 4000` : "";
  };
  function marcar() {
    tarjetas.forEach((b, i) => { const si = (i === 0) === (clase === "error"); b.ariaChecked = String(si); b.tabIndex = si ? 0 : -1; });
    chips.forEach((b) => b.ariaChecked = String(b.textContent === (gravedad === "molesta" ? "Puedo seguir, pero molesta" : "No me deja seguir")));
    quePaso.placeholder = TIPOS_DE_REPORTE[clase].pista;
    soloError.classList.toggle("abierta", clase === "error");
    soloError.inert = clase !== "error";
  }
  marcar();

  const formulario = el("form", { className: "rep-forma", onsubmit: async (e) => {
    e.preventDefault();
    if (!quePaso.value.trim()) return quePaso.focus();
    const ok = await ocupado(enviar, () => guardar({ clase, que_paso: quePaso.value.trim(),
      que_esperabas: clase === "error" ? queEsperabas.value.trim() : "",
      gravedad: clase === "error" ? gravedad : null, contexto: c }, archivo));
    listo();
    if (!ok) return;
    document.dispatchEvent(new Event("reportes"));
    gracias();
  } },
  el("header", { className: "rep-cabeza" },
    el("div", {}, el("h2", { textContent: "Cuéntanos" }),
      el("p", { textContent: "Toma un minuto. Lo lee quien hace la web, y te contamos cuando esté listo." })),
    el("button", { type: "button", className: "rep-cerrar", ariaLabel: "Cerrar", textContent: "×", onclick: () => d.close() })),
  tipos,
  el("div", { className: "rep-campo" }, quePaso, cuenta),
  soloError, zona, elegir, caja,
  el("div", { className: "rep-pie" },
    el("small", { className: "rep-atajo", textContent: (enMac ? "⌘" : "Ctrl") + " + Enter para enviar" }),
    el("button", { type: "button", className: "chico", textContent: "Cancelar", onclick: () => d.close() }),
    enviar));

  // Al terminar: un «¡Gracias!» en la misma ventana.
  function gracias() {
    const listoBoton = el("button", { type: "button", className: "principal", textContent: "Listo", onclick: () => d.close() });
    const fin = el("div", { className: "rep-gracias", role: "status" },
      el("span", { className: "rep-check" }, icono("si")),
      el("h2", { textContent: clase === "error" ? "¡Gracias! Lo recibimos" : "¡Gracias por la idea!" }),
      el("p", { textContent: clase === "error"
        ? "Lo vamos a revisar. Cuando esté arreglado te avisamos aquí mismo, al entrar."
        : "La vamos a leer con calma. Puedes ver en qué va cuando quieras." }),
      el("div", { className: "rep-pie" },
        el("button", { type: "button", className: "chico", textContent: "Ver mis reportes", onclick: () => { d.close(); abrirMisReportes(); } }),
        listoBoton));
    formulario.replaceWith(fin);
    listoBoton.focus();
  }

  const d = el("dialog", { className: "dialogo reportar vidrio", ariaLabel: "Reportar un problema o una idea",
    onclose: () => { if (url) URL.revokeObjectURL(url); d.remove(); } });
  d.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !enviar.disabled) { e.preventDefault(); formulario.requestSubmit(); } });
  d.addEventListener("paste", (e) => { // pegar una captura (Ctrl+V) en cualquier parte de la ventana
    const f = [...(e.clipboardData?.files ?? [])].find((x) => TIPOS[x.type]);
    if (f) { e.preventDefault(); tomar(f); }
  });
  d.addEventListener("click", (e) => { if (e.target === d) d.close(); }); // tocar afuera cierra
  d.append(formulario);
  document.body.append(d);
  d.showModal();
  if (!quieto()) d.animate([{ opacity: 0, transform: "translateY(14px) scale(.98)" }, { opacity: 1, transform: "none" }], { duration: 320, easing: "cubic-bezier(.22, 1, .36, 1)" });
  quePaso.focus();
}

const nombreDelApartado = (id) => APARTADOS.find((a) => a.id === id)?.nombre ?? id;
// Paso 255: desde un post-it rojo se abre la lista de todas las cuentas, que es donde se cambia el estado.
let verAlAbrir = null;
document.addEventListener("ver-reportes", () => { verAlAbrir = "todos"; abrirMisReportes(); document.dispatchEvent(new Event("reportes")); });
const abrirMisReportes = () => { irA("ajustes"); document.dispatchEvent(new CustomEvent("bloque", { detail: { apartado: "ajustes", bloque: "Reportes" } })); };

// Sube la captura (si hay) a tu carpeta del cajón y guarda el reporte. Si el reporte no se guarda, la captura se borra.
async function guardar(fila, archivo) {
  const { data: { session } } = await db.auth.getSession();
  if (!session) { avisar("Entra a tu cuenta para reportar."); return false; }
  let ruta = null;
  if (archivo) {
    ruta = `${session.user.id}/${crypto.randomUUID()}.${TIPOS[archivo.type]}`;
    const { error } = await db.storage.from("reportes").upload(ruta, archivo, { contentType: archivo.type });
    if (error) { avisar("No se pudo subir la captura: " + error.message); return false; }
  }
  const { error } = await db.from("reportes").insert({ ...fila, captura: ruta });
  if (error) {
    if (ruta) db.storage.from("reportes").remove([ruta]);
    avisar(error.code === "42P01" ? "Todavía no se puede reportar: falta preparar la base (SQL 0045)." : error.message);
    return false;
  }
  return true;
}

// ---------- Ajustes → Reportes ----------
async function traer() {
  const { data, error } = await db.from("reportes")
    .select("id, owner_id, creado, clase, que_paso, que_esperabas, gravedad, contexto, captura, estado, arreglado_en, respuesta, actualizado")
    .order("creado", { ascending: false }).limit(200);
  return error ? null : data;
}

function tarjeta(r, { ajeno, dueno, alGuardar }) {
  const marcas = el("header", {},
    el("span", { className: "rep-estado " + r.estado, textContent: ESTADOS[r.estado] + (r.estado === "arreglado" && r.arreglado_en ? " en v" + r.arreglado_en : "") }),
    el("span", { textContent: r.clase === "idea" ? "Idea" : GRAVEDAD[r.gravedad] ?? "Error" }),
    el("span", { textContent: fechaCorta(r.creado) }),
    ajeno ? el("span", { textContent: nombreDe(r.owner_id) }) : "");
  const t = el("article", { className: "reporte" }, marcas, el("p", { className: "rep-texto", textContent: r.que_paso }));
  if (r.que_esperabas) t.append(el("p", { className: "rep-esperaba", textContent: "Esperaba: " + r.que_esperabas }));
  if (r.respuesta) t.append(el("p", { className: "rep-respuesta", textContent: r.respuesta }));
  if (!dueno) return t;
  // Solo la cuenta dueña: lo que se envió, la captura y cambiar el estado.
  t.append(el("details", { className: "rep-contexto" }, el("summary", { textContent: "Lo que se envió" }),
    el("dl", {}, ...filasDelContexto(r.contexto ?? {}).flatMap(([k, v]) => [el("dt", { textContent: k }), el("dd", { textContent: v })]))));
  const estado = el("select", { ariaLabel: "Estado" }, ...Object.entries(ESTADOS).map(([v, n]) => el("option", { value: v, textContent: n, selected: v === r.estado })));
  const version = el("input", { value: r.arreglado_en ?? (r.estado === "arreglado" ? "" : VERSION), placeholder: "0.12.11", ariaLabel: "Arreglado en la versión",
    pattern: "[0-9]+\\.[0-9]+\\.[0-9]+", size: 8 });
  const respuesta = el("textarea", { value: r.respuesta, rows: 2, maxLength: 2000, placeholder: "Respuesta para quien reportó (opcional)", ariaLabel: "Respuesta" });
  const verVersion = () => { version.hidden = estado.value !== "arreglado"; };
  estado.onchange = verVersion; verVersion();
  t.append(el("form", { className: "rep-revisar", onsubmit: async (e) => {
    e.preventDefault();
    const { error } = await db.from("reportes").update({ estado: estado.value, respuesta: respuesta.value.trim(),
      arreglado_en: estado.value === "arreglado" ? version.value.trim() || null : null }).eq("id", r.id);
    if (error) return avisar(error.message);
    avisar("Reporte al día."); alGuardar();
  } }, el("div", { className: "fila" }, estado, version,
    r.captura ? el("button", { type: "button", className: "chico", textContent: "Ver captura", onclick: async () => {
      const { data, error } = await db.storage.from("reportes").createSignedUrl(r.captura, 300);
      if (error) return avisar(error.message);
      open(data.signedUrl, "_blank", "noopener");
    } }) : "",
    el("button", { className: "chico principal", textContent: "Guardar" })), respuesta));
  return t;
}

export function reportes(v) {
  const lista = el("div", { className: "rep-lista" });
  const filtro = el("div", { className: "segmento", role: "group", ariaLabel: "Qué reportes ver", hidden: true });
  let todos = null, ver = "mios";
  const verFiltro = [["mios", "Míos"], ["todos", "De todas las cuentas"]].map(([valor, nombre]) =>
    el("button", { type: "button", textContent: nombre, onclick: () => { ver = valor; pintar(); } }));
  filtro.append(...verFiltro);
  v.append(el("div", { className: "rep-hero" },
    el("span", { className: "rep-hero-icono" }, icono("dialogo")),
    el("div", { className: "rep-hero-texto" }, el("b", { textContent: "¿Algo no funciona o tienes una idea?" }),
      el("small", { textContent: "Cuéntalo en un minuto. Lo lee quien hace la web y te avisamos cuando esté listo." })),
    el("button", { type: "button", className: "principal", textContent: "Reportar", onclick: () => abrirReporte() })),
    filtro, lista);

  function pintar() {
    if (!todos) return lista.replaceChildren(el("p", { className: "pista", textContent: "Lo que reportes va a aparecer aquí, con su estado." }));
    const dueno = sesion.dueno === true;
    if (verAlAbrir) { ver = verAlAbrir; verAlAbrir = null; }
    filtro.hidden = !dueno;
    verFiltro.forEach((b, i) => b.ariaPressed = String((i === 0) === (ver === "mios")));
    const yo = todos.yo;
    const visibles = todos.lista.filter((r) => ver === "todos" && dueno ? true : r.owner_id === yo);
    lista.replaceChildren(...(visibles.length
      ? [el("h4", { className: "ajuste", textContent: ver === "todos" && dueno ? "De todas las cuentas" : "Mis reportes" }),
        ...visibles.map((r) => tarjeta(r, { ajeno: r.owner_id !== yo, dueno: dueno && ver === "todos", alGuardar: () => document.dispatchEvent(new Event("reportes")) }))]
      : [el("p", { className: "pista", textContent: ver === "todos" ? "Nadie ha reportado nada todavía." : "Todavía no has reportado nada. Lo que mandes va a aparecer aquí, con su estado." })]));
  }
  // Se traen una vez (y otra al reportar, al guardar o al saber si eres la dueña), no cada vez que llegan tus datos.
  const dibujar = async (deNuevo) => {
    if (todos && deNuevo !== true) return;
    const [lista, { data: { session } }] = await Promise.all([traer(), db.auth.getSession()]);
    todos = lista ? { lista, yo: session?.user.id } : null;
    pintar();
  };
  document.addEventListener("reportes", () => dibujar(true));
  document.addEventListener("dueno", () => dibujar(true));
  return () => dibujar();
}

// ---------- «Arreglado en vX» al entrar ----------
let revisado = false;
export async function quizasArreglados() {
  if (revisado) return;
  revisado = true;
  const [{ data, error }, pref] = await Promise.all([
    db.from("reportes").select("id, que_paso, estado, arreglado_en, owner_id").eq("estado", "arreglado"),
    db.from("preferencias").select("valor").eq("clave", "reportes").maybeSingle(),
  ]);
  if (error || pref.error) { revisado = false; return; } // sin el SQL 0045 o sin conexión: se intenta en la próxima entrada
  const { data: { session } } = await db.auth.getSession();
  const avisados = pref.data?.valor?.avisados ?? [];
  const nuevos = arregladosPorAvisar(data.filter((r) => r.owner_id === session?.user.id), avisados, VERSION);
  if (!nuevos.length) return;
  // Después de que llegan tus datos: así el aviso sale con el escritorio ya a la vista (y la primera carga no lo borra).
  await Promise.race([new Promise((ok) => document.addEventListener("datos", ok, { once: true })), new Promise((ok) => setTimeout(ok, 5000))]);
  const r = nuevos[0];
  avisar(nuevos.length === 1
    ? `Arreglado${r.arreglado_en ? " en v" + r.arreglado_en : ""}: «${resumenDe(r.que_paso, 50)}». Gracias por reportarlo.`
    : `${nuevos.length} de tus reportes quedaron arreglados. Gracias por reportarlos.`, { texto: "Ver", hacer: abrirMisReportes });
  await db.from("preferencias").upsert({ clave: "reportes", valor: { avisados: [...avisados, ...nuevos.map((x) => x.id)].slice(-100) },
    actualizado: new Date().toISOString() }, { onConflict: "owner_id,clave" });
}
export const olvidarArreglados = () => { revisado = false; };
