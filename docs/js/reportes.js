// Paso 215: reportar un problema (o una idea). Plan de la web, tarea 0b.3. Tabla reportes y cajón «reportes» (SQL 0045).
//   abrirReporte   la ventana para reportar: qué pasó, qué esperabas, qué tan grave, una captura opcional. Antes de
//                  enviar muestra lo que la web agrega sola (versión, apartado, navegador, pantalla, tema y los últimos
//                  errores técnicos); nunca tus datos. Se abre desde Ajustes → Reportes y desde el botón «Reportar»
//                  de los avisos de error (base.js, avisarError, evento «reportar»).
//   reportes       Ajustes → Reportes: el botón y «Mis reportes», con su estado y la respuesta. La cuenta dueña del
//                  servidor ve además los de todas las cuentas y les cambia el estado, la versión y la respuesta.
//   quizasArreglados  al entrar: «Tu reporte … quedó arreglado en vX» (lo avisado se guarda en preferencias, clave
//                  «reportes»: { avisados: [ids] }).
// La base pone el tope de 10 al día y la seguridad: cada cuenta ve solo lo suyo. No van a GitHub (repo público).
// Todo lo escrito se pone con textContent: nunca como HTML.
import { db, el, avisar, sesion, nombreDe, irA, erroresRecientes, anotarError } from "./base.js";
import { VERSION } from "./version.js";
import { apartadoActual } from "./carcasa.js";
import { navegador, filasDelContexto, resumenDe, arregladosPorAvisar } from "./reporte-contexto.js";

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
  avisar("Algo falló en la web.", { texto: "Reportar", hacer: () => abrirReporte({ error: t }) });
});
addEventListener("unhandledrejection", (e) => anotarError("Sin atrapar: " + (e.reason?.message ?? e.reason)));
document.addEventListener("reportar", (e) => abrirReporte(e.detail));

function contexto() {
  return {
    version: VERSION,
    apartado: apartadoActual(),
    navegador: navegador(navigator.userAgent),
    pantalla: `${innerWidth}×${innerHeight}${devicePixelRatio !== 1 ? " @" + devicePixelRatio + "x" : ""}`,
    tema: document.documentElement.dataset.tema ?? "",
    errores: erroresRecientes.slice(),
  };
}

// ---------- La ventana para reportar ----------
export function abrirReporte({ error } = {}) {
  if (document.querySelector("dialog.reportar[open]")) return;
  const c = contexto();
  let clase = "error", archivo = null;

  const segmento = el("div", { className: "segmento", role: "group", ariaLabel: "Qué quieres contar" });
  const botones = [["error", "Algo falla"], ["idea", "Una idea"]].map(([v, nombre]) =>
    el("button", { type: "button", textContent: nombre, onclick: () => { clase = v; marcar(); } }));
  segmento.append(...botones);
  const quePaso = el("textarea", { required: true, rows: 4, maxLength: 4000, ariaLabel: "Qué pasó" });
  const queEsperabas = el("textarea", { rows: 2, maxLength: 4000, placeholder: "Qué esperabas que pasara (opcional)", ariaLabel: "Qué esperabas" });
  const gravedades = Object.entries(GRAVEDAD).map(([v, nombre], i) =>
    el("label", { className: "fila" }, el("input", { type: "radio", name: "gravedad", value: v, checked: i === 0 }), nombre));
  const caja = el("fieldset", { className: "rep-gravedad" }, el("legend", { textContent: "¿Qué tan grave?" }), ...gravedades);
  const vista = el("div", { className: "rep-captura" });
  const elegir = el("input", { type: "file", accept: Object.keys(TIPOS).join(","), hidden: true, onchange: () => {
    const f = elegir.files[0];
    if (!f) return;
    if (!TIPOS[f.type]) return avisar("La captura tiene que ser PNG, JPG o WebP.");
    if (f.size > MAXIMO) return avisar("La captura pesa más de 5 MB.");
    archivo = f;
    mostrarCaptura();
  } });
  function mostrarCaptura() {
    vista.replaceChildren(...(archivo ? [
      el("img", { src: URL.createObjectURL(archivo), alt: "Tu captura" }),
      el("button", { type: "button", className: "chico", textContent: "Quitar", onclick: () => { archivo = null; elegir.value = ""; mostrarCaptura(); } }),
    ] : [el("button", { type: "button", className: "chico", textContent: "Agregar una captura (opcional)", onclick: () => elegir.click() })]));
  }
  mostrarCaptura();
  const sevan = el("details", { className: "rep-contexto" },
    el("summary", { textContent: "Se envía también (sin tus datos)" }),
    el("dl", {}, ...filasDelContexto(c).flatMap(([k, v]) => [el("dt", { textContent: k }), el("dd", { textContent: v })])));
  if (error) sevan.open = true;

  function marcar() {
    botones.forEach((b, i) => b.ariaPressed = String((i === 0) === (clase === "error")));
    quePaso.placeholder = clase === "error" ? "Qué pasó: qué hiciste y qué viste" : "Qué te gustaría que tuviera la web";
    queEsperabas.hidden = caja.hidden = clase !== "error";
  }
  marcar();

  const enviar = el("button", { className: "principal", textContent: "Enviar" });
  const d = el("dialog", { className: "dialogo reportar vidrio", ariaLabel: "Reportar un problema", onclose: () => d.remove() });
  d.append(el("form", { onsubmit: async (e) => {
    e.preventDefault();
    if (!quePaso.value.trim()) return quePaso.focus();
    enviar.disabled = true; enviar.textContent = "Enviando…";
    const listo = await guardar({ clase, que_paso: quePaso.value.trim(),
      que_esperabas: clase === "error" ? queEsperabas.value.trim() : "",
      gravedad: clase === "error" ? d.querySelector("input[name=gravedad]:checked")?.value ?? null : null,
      contexto: c }, archivo);
    enviar.disabled = false; enviar.textContent = "Enviar";
    if (!listo) return;
    d.close();
    avisar(clase === "error" ? "Gracias: tu reporte llegó. Lo ves en Ajustes → Reportes." : "Gracias por la idea. La ves en Ajustes → Reportes.");
    document.dispatchEvent(new Event("reportes"));
  } },
  el("h2", { className: "rep-titulo", textContent: "Reportar un problema" }),
  segmento, quePaso, queEsperabas, caja, vista, elegir, sevan,
  el("div", { className: "pie" },
    el("button", { type: "button", className: "chico", textContent: "Cancelar", onclick: () => d.close() }),
    enviar)));
  document.body.append(d);
  d.showModal();
  quePaso.focus();
}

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
  v.append(el("p", { className: "pista", textContent: "¿Algo no funciona o se te ocurre una mejora? Cuéntalo aquí: lo lee quien hace la web. Puedes mandar hasta 10 al día." }),
    el("button", { type: "button", className: "principal rep-boton", textContent: "Reportar un problema", onclick: () => abrirReporte() }),
    filtro, lista);

  function pintar() {
    if (!todos) return lista.replaceChildren(el("p", { className: "pista", textContent: "Todavía no se puede reportar desde aquí." }));
    const dueno = sesion.dueno === true;
    filtro.hidden = !dueno;
    verFiltro.forEach((b, i) => b.ariaPressed = String((i === 0) === (ver === "mios")));
    const yo = todos.yo;
    const visibles = todos.lista.filter((r) => ver === "todos" && dueno ? true : r.owner_id === yo);
    lista.replaceChildren(...(visibles.length
      ? [el("h4", { className: "ajuste", textContent: ver === "todos" && dueno ? "De todas las cuentas" : "Mis reportes" }),
        ...visibles.map((r) => tarjeta(r, { ajeno: r.owner_id !== yo, dueno: dueno && ver === "todos", alGuardar: () => dibujar(true) }))]
      : [el("p", { className: "pista", textContent: ver === "todos" ? "Nadie ha reportado nada todavía." : "Todavía no has reportado nada." })]));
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
  // Después de que llegan tus datos: la primera carga borra el aviso de abajo («Cargando tu grafo…»).
  await Promise.race([new Promise((ok) => document.addEventListener("datos", ok, { once: true })), new Promise((ok) => setTimeout(ok, 5000))]);
  const abrir = () => { irA("ajustes"); document.dispatchEvent(new CustomEvent("bloque", { detail: { apartado: "ajustes", bloque: "Reportes" } })); };
  const r = nuevos[0];
  avisar(nuevos.length === 1
    ? `Arreglado${r.arreglado_en ? " en v" + r.arreglado_en : ""}: «${resumenDe(r.que_paso, 50)}». Gracias por reportarlo.`
    : `${nuevos.length} de tus reportes quedaron arreglados. Gracias por reportarlos.`, { texto: "Ver", hacer: abrir });
  db.from("preferencias").upsert({ clave: "reportes", valor: { avisados: [...avisados, ...nuevos.map((x) => x.id)].slice(-100) },
    actualizado: new Date().toISOString() }, { onConflict: "owner_id,clave" });
}
export const olvidarArreglados = () => { revisado = false; };
