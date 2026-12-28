// Lo que usan todas las partes de la web: la conexión a Supabase, atajos para el HTML
// y los datos cargados (que viven aquí, en un solo lugar, para que todas las vistas lean lo mismo).
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/+esm";
import { SUPABASE_URL, SUPABASE_KEY } from "../config.js";
import { sesionDelToken } from "./historial-datos.js";
import { valoresPropios } from "./propias.js";
import { usarPropias } from "./tabla.js";
import { conSesionRenovada } from "./sesion-vencida.js";

// Paso 281: cada escritura dice que viene de la web (SQL 0049 lo anota en el historial como «canal»). Solo a la base
// (/rest/v1/): las Edge Functions (ej. alimentos) no dejan pasar encabezados que no conocen (CORS) y fallarían.
const aLaBase = conSesionRenovada((url, init) => fetch(url, init), () => db.auth); // paso 288: «JWT expired» se renueva y se repite
// Paso 363: lo que medir.js escucha (así este archivo no depende de él). Solo números y la dirección pedida a tu base.
export const sonda = (que, dato) => document.dispatchEvent(new CustomEvent("sonda", { detail: { que, ...dato } }));
// Cada consulta se cuenta, y lo que pesa se suma al leerla (sin copiar la respuesta).
const contada = async (url, pedido) => {
  const r = await pedido, texto = r.text.bind(r);
  r.text = async () => { const t = await texto(); sonda("bytes", { url: String(url), n: t.length }); return t; };
  sonda("consulta", { url: String(url) });
  return r;
};
const conCanal = (url, init = {}) => {
  if (!String(url).includes("/rest/v1/")) return contada(url, fetch(url, init));
  const headers = new Headers(init.headers);
  headers.set("x-centro-canal", "web");
  return contada(url, aLaBase(url, { ...init, headers }));
};
export const db = createClient(SUPABASE_URL, SUPABASE_KEY, { global: { fetch: conCanal } });
// Paso 143: ¿la cuenta con que entraste es dueña del servidor? El servidor y el chat con Martita son solo suyos (SQL 0033;
// decisión 2026-12-05: las otras cuentas hablan con su IA desde su propia app). null mientras no se sabe.
// Al saberlo (o al salir) se avisa con el evento «dueno». Si la base todavía no tiene el SQL 0033, todo sigue como antes.
export const sesion = { dueno: null };
db.auth.onAuthStateChange((_evento, s) => setTimeout(async () => { // fuera del aviso de Supabase, como pide su guía
  let dueno = null;
  if (s) { const { data, error } = await db.rpc("es_dueno_del_servidor"); dueno = error ? true : data === true; }
  if (dueno === sesion.dueno) return;
  sesion.dueno = dueno;
  document.dispatchEvent(new Event("dueno"));
}));
// Paso 106: el zoom de la web (Ajustes o clic derecho) agranda todo con CSS zoom en el <html>. El mouse (clientX)
// y getBoundingClientRect miden en px de pantalla, pero left/top/transform se escriben en px de la web:
// enLaWeb() pasa de unos a otros (con zoom 125%, 125 px de pantalla son 100 de la web).
export const zoomDeLaWeb = () => parseFloat(document.documentElement.style.zoom) || 1;
export const enLaWeb = (px) => px / zoomDeLaWeb();
export const $ = (id) => document.getElementById(id);
// Un aviso abajo al centro. accion = { texto, hacer } le pone un botón (ej. «Deshacer», paso 103) y el aviso se va solo.
// Paso 211: todos se van solos (antes solo los con botón: «Todavía no tienes nodos» o «Nova está listo» quedaban
// encima de todo para siempre). Los que dicen algo en curso (terminan en «…») se quedan hasta
// que otro aviso los reemplace. Tocar el aviso lo cierra.
let sinAviso;
export function avisar(t, accion) {
  const m = $("mensaje");
  clearTimeout(sinAviso);
  m.textContent = t;
  // Paso 285: «accion» puede ser un botón o varios (un arreglo): «Quitar» y «Guardar en Claves».
  for (const a of [].concat(accion ?? [])) m.append(el("button", { textContent: a.texto, onclick: (e) => { e.stopPropagation(); m.textContent = ""; a.hacer(); } }));
  if (t && (accion || !t.endsWith("…"))) sinAviso = setTimeout(() => (m.textContent = ""), accion ? 7000 : 6000);
}
// Paso 215: los últimos errores técnicos (5, cortos), para adjuntarlos a un reporte (reportes.js), que los muestra
// antes de enviar. avisarError(t) es avisar(t) con el botón «Reportar», para los avisos de cuando algo falla.
export const erroresRecientes = [];
export function anotarError(texto) {
  sonda("error", {}); // paso 363: solo la cuenta, nunca el texto
  erroresRecientes.push({ cuando: new Date().toISOString(), texto: String(texto).slice(0, 300) });
  if (erroresRecientes.length > 5) erroresRecientes.shift();
}
export function avisarError(t) {
  anotarError(t);
  avisar(t, { texto: "Reportar", hacer: () => document.dispatchEvent(new CustomEvent("reportar", { detail: { error: t } })) });
}
document.addEventListener("click", (e) => { if (e.target.id === "mensaje") { clearTimeout(sinAviso); e.target.textContent = ""; } });

// Atajo para crear elementos HTML: el("span", { textContent: "hola" }, ...hijos)
export function el(tag, props = {}, ...hijos) {
  const x = Object.assign(document.createElement(tag), props);
  x.append(...hijos);
  return x;
}

// Un botón que está trabajando (paso 230): queda «cargando» (aria-busy, late suave en el CSS), no se vuelve a tocar
// y conserva su texto y su ancho. Al terminar, bien o mal, vuelve a estar disponible. Devuelve lo que devuelva trabajo().
export async function ocupado(boton, trabajo) {
  boton.setAttribute("aria-busy", "true");
  boton.disabled = true;
  try { return await trabajo(); } finally { boton.removeAttribute("aria-busy"); boton.disabled = false; }
}

// Un texto que se escribe encima (un título, un post-it). Enter o salir guarda; Escape deshace.
// alTerminar(texto) recibe lo escrito, ya sin espacios sobrantes.
// ¿Estás escribiendo dentro de este elemento? (un campo o un texto editable con el cursor adentro).
// Mientras escribes no se redibuja, para no pisarte; un botón apretado no cuenta.
export const escribiendoEn = (caja) => caja.contains(document.activeElement) && document.activeElement.matches("input, textarea, [contenteditable]");

export function escribible(tag, inicial, alTerminar, className = "") {
  const t = el(tag, { className, textContent: inicial, contentEditable: "plaintext-only", spellcheck: false });
  t.onkeydown = (e) => {
    if (e.key === "Escape") t.textContent = inicial;
    if (e.key === "Enter" || e.key === "Escape") { e.preventDefault(); e.stopPropagation(); t.blur(); }
  };
  t.onblur = () => alTerminar(t.textContent.trim());
  return t;
}

// Ir a otro apartado y, de paso, decirle qué mostrar (ej. irA("proyectos", { caja: id })). Lo atiende carcasa.js.
// Una ventana flotante (paso 76): un <dialog> con el vidrio de Ajustes, su título y una ×. Se cierra con Esc, con la ×
// o tocando fuera, y al cerrarse se borra sola. hijos = lo que va debajo del título.
export function flotante(titulo, ...hijos) {
  const d = el("dialog", { className: "dialogo flotante vidrio", onclose: () => d.remove(), onclick: (e) => { if (e.target === d) d.close(); } },
    el("div", { className: "cuerpo" }, el("header", {}, el("h3", { textContent: titulo }),
      el("button", { className: "cerrar", type: "button", textContent: "×", ariaLabel: "Cerrar", onclick: () => d.close() })), ...hijos));
  document.body.append(d);
  d.showModal();
  return d;
}
export const irA = (apartado, ctx) => document.dispatchEvent(new CustomEvent("ir", { detail: { apartado, ctx } }));

// Los datos cargados. Los llena recargar(); el resto de la web solo los lee.
export const datos = {
  tipos: [],              // los tipos disponibles, en el orden de la leyenda (tus propios tipos ganan sobre las plantillas)
  tipo: new Map(),        // clave -> tipo, ej. tipo.get("tarea").color
  nodos: [],
  nodo: new Map(),        // id -> nodo
  conexiones: [],
  padre: new Map(),       // id -> id de la carpeta donde está (nodos.padre_id, paso 130)
  registros: [],          // lo que pasó en los últimos DIAS_REGISTROS días (hábitos, comida, riegos...), más toda la asistencia y la plata, del más viejo al más nuevo
  // Paso 244: con esto la consulta de un bloque (consulta.js) avisa si un período pide registros que no se trajeron.
  registrosDesde: null,   // el primer día (AAAA-MM-DD) desde el que los registros están completos
  registrosDeSiempre: [], // las clases que se traen enteras, sin mirar la fecha (DE_SIEMPRE)
  disposiciones: new Map(), // id del apartado -> sus columnas de widgets, si las cambiaste (paso 34b)
  // Paso 156: proyectos compartidos. nodos son los que van en TUS listas (Hoy, Tareas, calendario...); todos, además,
  // las tareas y eventos de un proyecto compartido que le tocan a otra persona (el proyecto los muestra igual).
  todos: [],
  yo: null,               // tu id de usuario
  perfiles: new Map(),    // id -> { usuario, nombre, foto }: el tuyo y el de quienes comparten un proyecto contigo
  miembros: new Map(),    // id del proyecto -> [{ usuario_id, rol, aceptado }] (sin el dueño: ese es su owner_id)
  invitaciones: [],       // las que esperan tu respuesta: [{ proyecto_id, titulo, rol, de_usuario, de_nombre }]
  cargado: false,         // paso 236: ya llegaron una vez
  intentado: false,       // paso 236: ya se intentó leer (bien o con error); antes, se ve el saludo (carga.js, paso 238)
  // Paso 283: las propiedades propias de cada cosa (propias.js). Los nombres de quién (historial_nombres) y tu sesión.
  nombresQuien: new Map(), // quien -> el nombre que le pusiste
  miSesion: null,          // session_id de esta sesión («Esta sesión»)
  propias: (n) => valoresPropios(n, ctxPropias()),
};
export const ctxPropias = () => ({ nombres: datos.nombresQuien, miSesion: datos.miSesion, yo: datos.yo, nombreDe, conexiones: datos.conexiones });
usarPropias(ctxPropias);

// La primera lectura terminó (bien o con error): avisa con el evento «intentado», y el saludo de carga.js se va
// (paso 238; antes, paso 236, se sacaban los esqueletos de las ventanas que esperaban).
function yaLlegaron() {
  if (datos.intentado) return;
  datos.intentado = true;
  document.dispatchEvent(new Event("intentado"));
}

// Paso 156: tu papel en un nodo: "dueño" (es tuyo), "editor", "lector" o null.
export function rolEn(n) {
  if (!n) return null;
  if (!n.owner_id || n.owner_id === datos.yo) return "dueño";
  return datos.miembros.get(n.compartido_en)?.find((m) => m.usuario_id === datos.yo && m.aceptado)?.rol ?? null;
}
// ¿Va en tus listas? Lo tuyo siempre; de un proyecto compartido, las tareas y eventos solo si te tocan
// (asignados a ti, o sin asignar y el proyecto es tuyo), y nada en la Bandeja de otro.
export function vaEnTusListas(n) {
  if (!n.compartido_en) return true;
  if (["tarea", "evento"].includes(n.tipos.clave)) return n.asignado_a ? n.asignado_a === datos.yo : n.owner_id === datos.yo;
  return n.owner_id === datos.yo || n.estado !== "Inbox";
}
// El nombre corto de alguien: @usuario, o «alguien» si no hizo su perfil.
export const nombreDe = (id) => { const p = datos.perfiles.get(id); return p ? p.nombre || "@" + p.usuario : "alguien"; };

// Cuántos días de registros se traen. Alcanza para rachas, el gasto del mes y las plantas.
const DIAS_REGISTROS = 98; // 14 semanas: la constancia de Salud muestra 13 enteras
// Estos se traen completos, de siempre: la asistencia de todo el semestre y la plata (el saldo de una cuenta suma todo, paso 83).
const DE_SIEMPRE = "asistencia,gasto,ingreso,transferencia";

// El día de una fecha, como texto "2026-11-01".
// Las fechas sin hora (las de Notion, guardadas a medianoche UTC) se leen tal cual, sin zona horaria,
// para que no se corran un día. Las que tienen hora se pasan a tu hora local.
export const sinHora = (d) => d.getUTCHours() === 0 && d.getUTCMinutes() === 0;
export function dia(fecha) {
  if (!fecha) return null;
  const d = new Date(fecha);
  return sinHora(d) ? fecha.slice(0, 10) : d.toLocaleDateString("sv-SE"); // "sv-SE" escribe AAAA-MM-DD
}
export const hora = (fecha) => {
  const d = new Date(fecha);
  return sinHora(d) ? "" : d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
};

// Paso 127: marca un elemento de la página como «es tal nodo» (y d, el día, para lo que se repite). Con eso, el clic
// derecho sobre él (clic-derecho.js) ofrece lo que se le puede hacer, en cualquier parte de la web.
export const conNodo = (x, n, d) => { x.dataset.nodo = n.id; if (d) x.dataset.dia = d; return x; };
// Paso 166: lo mismo para un registro (un gasto, una comida...): clic derecho para editarlo o borrarlo (editar-registro.js).
export const conRegistro = (x, r) => { x.dataset.registro = r.id; return x; };

// Un texto sin tildes y en minúsculas, para buscar: «Botánica» se encuentra escribiendo «botanica».
export const sinTildes = (t) => (t ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export const colorDe = (clave) => datos.tipo.get(clave)?.color ?? "#78716c";
// Dentro de qué proyecto, área o materia está un nodo (su caja), para mostrarlo al lado.
export const dentroDe = (id) => datos.nodo.get(datos.padre.get(id))?.titulo;
// Todas las cajas que contienen a un nodo, de la más cercana a la más general (tarea → proyecto → área).
export function cajasDe(id) {
  const cajas = [];
  for (let p = datos.padre.get(id); p && !cajas.includes(p); p = datos.padre.get(p)) cajas.push(p);
  return cajas;
}
// El área donde está algo (o él mismo, si es un área), o nada.
// El orden que elegiste arrastrando (nodos.orden, paso 134); lo que no tiene, al final y por nombre.
export const porOrden = (a, b) => (a.orden ?? Infinity) - (b.orden ?? Infinity) || a.titulo.localeCompare(b.titulo, "es");
// Tus áreas en ese orden (se arrastran en Productividad y en Archivos).
export const areasEnOrden = () => datos.nodos.filter((n) => n.tipos.clave === "area").sort(porOrden);
export const areaDe = (id) => [id, ...cajasDe(id)].find((c) => datos.nodo.get(c)?.tipos.clave === "area");
// El proyecto donde está algo (el más cercano), o nada.
export const proyectoDe = (id) => cajasDe(id).find((c) => datos.nodo.get(c)?.tipos.clave === "proyecto");

// El color de la caja con color más cercana (un proyecto o un tópico, como un ramo), o nada.
// Así lo que está dentro (clases, evaluaciones, tareas) se ve del color de su ramo o proyecto, donde sea que se dibuje.
export function colorDeSuCaja(id) {
  const caja = cajasDe(id).find((c) => ["proyecto", "topico", "ramo"].includes(datos.nodo.get(c)?.tipos.clave));
  return caja && colorDeProyecto(caja);
}

// Un texto sin los paréntesis que solo repiten lo que ya se ve donde se muestra. yaSeVe(palabra) dice si algo ya se ve.
// Ej. en el calendario el día ya está arriba: sinLoQueYaSeVe("Clase Inglés II (jueves)", esDia) → "Clase Inglés II".
// "(cátedra)" o "(martes y cátedra)" se quedan: algo de adentro no se ve en otra parte.
export const sinLoQueYaSeVe = (texto, yaSeVe) => texto.replace(/\s*\(([^()]*)\)/g, (todo, dentro) =>
  dentro.split(/,|\s+y\s+/).map((p) => p.trim()).filter(Boolean).every(yaSeVe) ? "" : todo).trim();

// Colores para distinguir cosas del mismo tipo (proyectos, calendarios).
export const PALETA = ["#3b82f6", "#22c55e", "#ec4899", "#f97316", "#8b5cf6", "#14b8a6", "#ef4444", "#a16207"];
// Sus nombres, en el mismo orden: son las opciones de la propiedad "Color" de tópicos y proyectos (paso 54).
export const NOMBRES = ["Azul", "Verde", "Rosado", "Naranjo", "Morado", "Turquesa", "Rojo", "Café"];
const suyo = (id) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0) % PALETA.length;
const elegido = (n) => NOMBRES.indexOf(n?.props?.color); // -1 si no eligió
// Un color por proyecto o tópico. Si le elegiste uno (props.color), ese. Si no, parte de "su" color (sale de su id)
// y, si ya lo tiene otro, toma el siguiente libre mientras alcance la paleta: así casi nunca cambian.
let colores = { de: null, mapa: new Map() };
export function colorDeProyecto(id) {
  if (colores.de !== datos.nodos) { // se calcula una vez por cada carga de datos
    const mapa = new Map();
    const activos = datos.nodos.filter((n) => ["proyecto", "topico", "ramo"].includes(n.tipos.clave) && n.estado !== "Hecho").sort((a, b) => a.id.localeCompare(b.id));
    const usados = new Set(activos.map(elegido).filter((i) => i >= 0)); // los elegidos van primero: nadie más los toma
    for (const p of activos) {
      let i = elegido(p);
      if (i < 0) {
        i = suyo(p.id);
        for (let k = 0; k < PALETA.length && usados.has(i); k++) i = (i + 1) % PALETA.length;
        usados.add(i);
      }
      mapa.set(p.id, PALETA[i]);
    }
    colores = { de: datos.nodos, mapa };
  }
  const n = datos.nodo.get(id);
  return colores.mapa.get(id) ?? PALETA[elegido(n) >= 0 ? elegido(n) : suyo(id)];
}

// Lee todo de Supabase. No hace falta filtrar por dueño: RLS ya lo hace.
// Cuando termina avisa con el evento "datos", y cada vista (mapa, apartados, panel) se vuelve a dibujar.
// enfocarId: si viene, se abre ese nodo después de dibujar (útil tras crear o editar).
export async function recargar(enfocarId, motivo = "otra") {
  // Paso 238: la primera vez, mientras tanto se ve el saludo (carga.js); después se actualiza sin parpadear.
  try { return await leerTodo(enfocarId, datos.cargado ? motivo : "inicio"); }
  catch (e) { yaLlegaron(); avisarError(e?.message ?? String(e)); } // la red cayó a medio leer: nada se queda esperando
}

// Paso 363: cuánto demora redibujar, hasta que la pantalla queda pintada. Con la pestaña escondida no se pinta: no cuenta.
function redibujando(evento) {
  const desde = performance.now(), vista = !document.hidden;
  document.dispatchEvent(evento);
  if (vista) requestAnimationFrame(() => setTimeout(() => sonda("tiempo", { motivo: "redibujo", ms: performance.now() - desde })));
}

async function leerTodo(enfocarId, motivo) {
  sonda("recarga", { motivo });
  const empieza = performance.now();
  const desde = new Date(Date.now() - DIAS_REGISTROS * 864e5).toISOString();
  const vuelta = escrituras;
  const { data: { session } } = await db.auth.getSession();
  const [nodos, conexiones, tipos, registros, disposiciones, perfiles, miembros, invitaciones, nombres] = await Promise.all([
    leerNodos(),
    leerConexiones(),
    db.from("tipos").select("*").order("orden"), // todas sus columnas: así una nueva (ej. apariencia, paso 102) llega sola
    db.from("registros").select("id, fecha, clase, titulo, valor, unidad, nodo_id, otro_id, props").or(`fecha.gte.${desde},clase.in.(${DE_SIEMPRE})`).order("fecha"),
    db.from("disposiciones").select("apartado, columnas"),
    db.from("perfiles").select("id, usuario, nombre, foto"), // si falta el SQL 0039, vienen con error y se usan vacíos
    db.from("miembros").select("proyecto_id, usuario_id, rol, aceptado"),
    db.rpc("mis_invitaciones"),
    db.from("historial_nombres").select("quien, nombre"), // paso 283; sin el SQL 0049 viene con error y queda vacío
  ]);
  if (!document.hidden) sonda("tiempo", { motivo: "lectura", ms: performance.now() - empieza });
  const error = nodos.error || conexiones.error || tipos.error || registros.error;
  if (error) { yaLlegaron(); return avisarError(error.message); }
  // Si mientras se leía escribiste algo (otro clic), esto ya viene viejo: se bota, y la recarga de esa escritura trae lo nuevo.
  // Así un hábito recién marcado no se desmarca un instante.
  // (Paso 238: aquí no se avisa «intentado»; lo avisa esa recarga que viene, y el saludo tiene su tope de 15 s.)
  if (enCamino || vuelta !== escrituras) return;

  datos.yo = session?.user.id ?? null;
  datos.tipo = new Map();
  for (const t of tipos.data) {
    if (t.owner_id && t.owner_id !== datos.yo) continue; // del dueño de un proyecto compartido contigo: no son los tuyos
    if (!datos.tipo.has(t.clave) || t.owner_id) datos.tipo.set(t.clave, t);
  }
  datos.tipos = [...datos.tipo.values()];
  datos.perfiles = new Map((perfiles.data ?? []).map((p) => [p.id, p]));
  datos.miembros = Map.groupBy(miembros.data ?? [], (m) => m.proyecto_id);
  datos.invitaciones = invitaciones.data ?? [];
  datos.nombresQuien = new Map((nombres.data ?? []).map((f) => [f.quien, f.nombre]));
  datos.miSesion = session ? sesionDelToken(session.access_token) : null;
  datos.todos = nodos.data;
  datos.nodos = nodos.data.filter(vaEnTusListas);
  datos.nodo = new Map(nodos.data.map((n) => [n.id, n]));
  datos.conexiones = conexiones.data.filter((c) => datos.nodo.has(c.origen_id) && datos.nodo.has(c.destino_id)); // por si alguna apunta a un archivado (o a algo que ya no ves)
  // Paso 130: cada nodo guarda su carpeta. Si la carpeta está archivada, queda en la raíz (igual que la vista arbol).
  datos.padre = new Map(nodos.data.filter((n) => datos.nodo.has(n.padre_id)).map((n) => [n.id, n.padre_id]));
  datos.registros = registros.data;
  // Se pidieron desde una hora de ese día (en UTC): ese día puede venir a medias, así que completos desde el siguiente.
  // Vale para la última carga: si la pestaña queda abierta días sin recargar, el corte es el de esa carga.
  datos.registrosDesde = new Date(Date.parse(desde) + 864e5).toISOString().slice(0, 10);
  datos.registrosDeSiempre = DE_SIEMPRE.split(",");
  datos.cargado = true;
  // Si la tabla todavía no existe (falta pegar el SQL 8), no pasa nada: se usa la disposición de siempre.
  datos.disposiciones = new Map((disposiciones.data ?? []).map((d) => [d.apartado, d.columnas]));

  // Paso 246: un aviso con botón («Deshacer», «Reportar») no se borra al recargar: antes duraba menos de un segundo.
  if (!nodos.data.length) avisar("Todavía no tienes nodos. Crea el primero con «+ Nuevo».");
  else if (!$("mensaje").querySelector("button")) avisar("");
  redibujando(new CustomEvent("datos", { detail: { enfocarId } }));
  yaLlegaron();
}

// Los nodos, con las columnas de los proyectos compartidos (paso 156). Si la base todavía no tiene el SQL 0039,
// se leen como antes (sin compartir), para que la web no se caiga mientras tanto.
const COLUMNAS_NODO = "id, titulo, contenido, estado, fecha, props, creado_en, padre_id, orden, tipos!inner(clave, nombre)";
// Paso 283: lo que la base llena sola en cada nodo (SQL 0049). Va en la lectura extendida: sin el SQL, el respaldo 42703.
const PROPIAS_NODO = ", actualizado_en, creado_quien, creado_canal, editado_por, editado_quien, ediciones, abierto_en";
async function leerNodos() {
  const r = await db.from("nodos").select(COLUMNAS_NODO + ", owner_id, compartido_en, asignado_a, creado_por" + PROPIAS_NODO).eq("archivado", false);
  return r.error?.code === "42703" ? db.from("nodos").select(COLUMNAS_NODO).eq("archivado", false) : r;
}

// Las conexiones, con de quién son y si son de un proyecto compartido (paso 159, SQL 0041); sin ese SQL, como antes.
async function leerConexiones() {
  const r = await db.from("conexiones").select("id, origen_id, relacion, destino_id, owner_id, compartido_en").is("valido_hasta", null);
  return r.error?.code === "42703" ? db.from("conexiones").select("id, origen_id, relacion, destino_id").is("valido_hasta", null) : r;
}

// Pide una recarga, pero espera un momento por si llegan más cambios juntos
// (ej. el agente crea un nodo y lo conecta: son 2 avisos, y se recarga 1 sola vez).
let espera, porQue = null;
export function pedirRecarga(motivo) {
  porQue ??= ["real", "vuelta", "escritura"].includes(motivo) ? motivo : "otra"; // si llegan varios, vale el primero
  clearTimeout(espera);
  espera = setTimeout(() => { const m = porQue; porQue = null; recargar(undefined, m); }, 300);
}

// Escribe en la base y, si salió bien, pide recargar. Lo usan los botones del Inicio.
// consulta: cualquier db.from(...).insert/update/delete(...).
// alTiro (paso 89, opcional): cambia los datos cargados como van a quedar, y se redibuja YA, sin esperar a la base
// ("actualización optimista"). Si la base dice que no, se avisa y se recarga: vuelve a como estaba.
let enCamino = 0, escrituras = 0; // escrituras sin respuesta todavía, y cuántas van en total
export async function escribir(consulta, alTiro) {
  if (alTiro) { alTiro(); redibujarYa(); }
  enCamino++; escrituras++;
  const { error } = await consulta;
  enCamino--;
  if (error) { avisarError(error.message); if (alTiro) recargar(); }
  else pedirRecarga("escritura");
  return !error;
}
// Redibuja todo con los datos como están ahora. Las listas se copian para que lo que se calcula
// una vez por carga (como los colores) se vuelva a calcular.
function redibujarYa() {
  datos.nodos = [...datos.nodos];
  datos.registros = [...datos.registros];
  redibujando(new CustomEvent("datos", { detail: {} }));
}

// Tiempo real (paso 25): Supabase avisa cada vez que cambia una de estas tablas, venga el cambio
// de esta pestaña, de otra, del celular o del agente. RLS también aplica aquí: solo llegan tus cambios.
const TABLAS = ["nodos", "conexiones", "registros", "tipos", "miembros"]; // miembros: paso 156
let canal;
export function escucharCambios() {
  if (canal) return;
  canal = db.channel("cambios");
  for (const table of TABLAS) canal.on("postgres_changes", { event: "*", schema: "public", table }, () => pedirRecarga("real"));
  canal.subscribe();
}
// Si la pestaña estuvo dormida (el celular bloqueado, otra pestaña), al volver se recarga
// por si se perdió algún aviso, y de paso "hoy" pasa a ser el día correcto.
document.addEventListener("visibilitychange", () => { if (canal && !document.hidden) pedirRecarga("vuelta"); });
export function dejarDeEscuchar() {
  if (canal) db.removeChannel(canal);
  canal = null;
}
