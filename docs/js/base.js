// Lo que usan todas las partes de la web: la conexión a Supabase, atajos para el HTML
// y los datos cargados (que viven aquí, en un solo lugar, para que todas las vistas lean lo mismo).
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/+esm";
import { SUPABASE_URL, SUPABASE_KEY } from "../config.js";
import { sesionDelToken } from "./historial-datos.js";
import { valoresPropios } from "./propias.js";
import { usarPropias, usarEnUso } from "./tabla.js";
import { conSesionRenovada } from "./sesion-vencida.js";
import { juntarFilas, comparar, porPaginas, destinoDe, resumirCambios } from "./datos-vivos.js";

// Paso 281: cada escritura dice que viene de la web (SQL 0049 lo anota en el historial como «canal»). Solo a la base
// (/rest/v1/): las Edge Functions (ej. alimentos) no dejan pasar encabezados que no conocen (CORS) y fallarían.
const aLaBase = conSesionRenovada((url, init) => fetch(url, init), () => db.auth); // paso 288: «JWT expired» se renueva y se repite
// Paso 366: lo que medir.js escucha (así este archivo no depende de él). Solo números y la dirección pedida a tu base.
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
  sonda("error", {}); // paso 366: solo la cuenta, nunca el texto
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
usarEnUso((clave) => [datos.nodos.filter((n) => n.tipos.clave === clave), datos.disposiciones]);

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

// ---------- Leer ----------
// La primera vez se lee todo. Después, cada cambio trae solo lo que cambió (ponerAlDia, más abajo) y el evento «datos»
// dice qué fue en detail.cambios ({ tablas, tipos, ids, soloTexto }, datos-vivos.js); sin cambios, no se sabe: todo.
// No hace falta filtrar por dueño: RLS ya lo hace.
// recargar(id): pide lo último ya mismo; con id, además abre ese nodo después de dibujar (útil tras crear o editar).
// Todo pasa por la misma cola (ponerAlDia): así una lectura que partió antes nunca pisa a otra más nueva.
export async function recargar(enfocarId, motivo = "otra") {
  // Paso 238: la primera vez, mientras tanto se ve el saludo (carga.js); después se actualiza sin parpadear.
  if (datos.cargado && enfocarId) { falta.nodos.add(enfocarId); falta.revisar.add("conexiones"); }
  else falta.todo = falta.forzar = true;
  porQue ??= motivo;
  try { return await ponerAlDia(enfocarId); }
  catch (e) { yaLlegaron(); avisarError(e?.message ?? String(e)); } // la red cayó a medio leer: nada se queda esperando
}

// Paso 366: cuánto demora redibujar, hasta que la pantalla queda pintada. Con la pestaña escondida no se pinta: no cuenta.
let dibujadoTodo = 0;  // cuándo se redibujó todo
let dibujadoEl = null; // el día del último dibujo: si cambió, «hoy» es otro y se redibuja todo
function redibujando(detail) {
  dibujadoEl = new Date().toDateString();
  if (!detail.cambios) dibujadoTodo = Date.now();
  const desde = performance.now(), vista = !document.hidden;
  document.dispatchEvent(new CustomEvent("datos", { detail }));
  if (vista) requestAnimationFrame(() => setTimeout(() => sonda("tiempo", { motivo: "redibujo", ms: performance.now() - desde })));
}

// La base entrega hasta mil filas por consulta: lo que puede pasar de eso se pide por páginas, en un orden que no cambia.
const paginado = (consulta, orden = ["id"], juntas = 1) => porPaginas((a, b) => orden.reduce((q, c) => q.order(c), consulta()).range(a, b), { juntas });
const desdeRegistros = () => new Date(Date.now() - DIAS_REGISTROS * 864e5).toISOString();
const consultaRegistros = (desde) => db.from("registros").select("id, fecha, clase, titulo, valor, unidad, nodo_id, otro_id, props").or(`fecha.gte.${desde},clase.in.(${DE_SIEMPRE})`);
const leerRegistros = (desde) => paginado(() => consultaRegistros(desde), ["fecha", "id"]);
// El orden es siempre el mismo, lleguen las filas de a una o todas juntas.
const por = (k) => (a, b) => (a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : a.id < b.id ? -1 : 1);
const ORDEN = { nodos: por("creado_en"), conexiones: por("id"), registros: por("fecha") };

// Lo de alrededor: tipos, personas, invitaciones y cómo tienes puesto cada apartado. Es poco: se lee entero y se compara.
const leerAlrededor = () => Promise.all([
  db.from("tipos").select("*").order("orden"), // todas sus columnas: así una nueva (ej. apariencia, paso 102) llega sola
  db.from("disposiciones").select("apartado, columnas").order("apartado"),
  db.from("perfiles").select("id, usuario, nombre, foto").order("id"), // si falta el SQL 0039, vienen con error y se usan vacíos
  db.from("miembros").select("proyecto_id, usuario_id, rol, aceptado").order("proyecto_id").order("usuario_id"),
  db.rpc("mis_invitaciones"),
  db.from("historial_nombres").select("quien, nombre").order("quien"), // paso 283; sin el SQL 0049 viene con error y queda vacío
]);
let alrededor = "";
// Devuelve si algo cambió (entonces se redibuja todo).
function ponerAlrededor([tipos, disposiciones, perfiles, miembros, invitaciones, nombres], session) {
  datos.yo = session?.user.id ?? null;
  datos.miSesion = session ? sesionDelToken(session.access_token) : null;
  const ahora = JSON.stringify([datos.yo, tipos.data, disposiciones.data, perfiles.data, miembros.data, invitaciones.data, nombres.data]);
  if (ahora === alrededor) return false;
  alrededor = ahora;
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
  // Si la tabla todavía no existe (falta pegar el SQL 8), no pasa nada: se usa la disposición de siempre.
  datos.disposiciones = new Map((disposiciones.data ?? []).map((d) => [d.apartado, d.columnas]));
  return true;
}

// Lee todo y devuelve cómo ponerlo (traerLoQueFalta decide si todavía vale).
async function leerTodo(motivo) {
  sonda("recarga", { motivo });
  const desde = desdeRegistros();
  const { data: { session } } = await db.auth.getSession();
  const [nodos, conexiones, registros, resto] = await Promise.all([leerNodos(), leerConexiones(), leerRegistros(desde), leerAlrededor()]);
  const error = nodos.error || conexiones.error || resto[0].error || registros.error;
  if (error) throw error;
  return () => {
    const otraCuenta = datos.yo !== (session?.user.id ?? null);
    const primera = !datos.cargado || otraCuenta, cambioAlgo = ponerAlrededor(resto, session);
    if (otraCuenta) Object.assign(datos, { todos: [], nodos: [], nodo: new Map(), padre: new Map(), conexiones: [], registros: [] }); // de otra cuenta no queda nada
    const cambios = acomodar({ nodos: { filas: nodos.data, completa: true }, conexiones: { filas: conexiones.data, completa: true }, registros: { filas: registros.data, completa: true } });
    completosDesde(desde);
    datos.cargado = true;
    revisado = Date.now();
    sano = canalVivo;
    // Paso 246: un aviso con botón («Deshacer», «Reportar») no se borra al recargar: antes duraba menos de un segundo.
    if (!nodos.data.length) avisar("Todavía no tienes nodos. Crea el primero con «+ Nuevo».");
    else if (!$("mensaje").querySelector("button")) avisar("");
    return primera || cambioAlgo ? undefined : cambios;
  };
}
// Se pidieron desde una hora de ese día (en UTC): ese día puede venir a medias, así que completos desde el siguiente.
// Vale para la última lectura: si la pestaña queda abierta días sin leerlos, el corte es el de esa.
function completosDesde(desde) {
  datos.registrosDesde = new Date(Date.parse(desde) + 864e5).toISOString().slice(0, 10);
  datos.registrosDeSiempre = DE_SIEMPRE.split(",");
}
// Junta lo que llegó con lo que hay y arma lo que se calcula de eso. que: { nodos, conexiones, registros }, cada uno como
// lo pide juntarFilas. Los arreglos son nuevos solo si algo cambió: varias partes calculan una vez por cada arreglo.
function acomodar(que) {
  const cambios = {};
  const juntar = (tabla, antes) => { const r = juntarFilas(antes, que[tabla]); cambios[tabla] = r.cambios; return r.cambios.length ? [...r.filas].sort(ORDEN[tabla]) : antes; };
  const seVen = (xs) => xs.filter((c) => datos.nodo.has(c.origen_id) && datos.nodo.has(c.destino_id)); // por si alguna apunta a un archivado (o a algo que ya no ves)
  if (que.nodos) {
    datos.todos = juntar("nodos", datos.todos);
    if (cambios.nodos.length) {
      datos.nodos = datos.todos.filter(vaEnTusListas);
      datos.nodo = new Map(datos.todos.map((n) => [n.id, n]));
      // Paso 130: cada nodo guarda su carpeta. Si la carpeta está archivada, queda en la raíz (igual que la vista arbol).
      datos.padre = new Map(datos.todos.filter((n) => datos.nodo.has(n.padre_id)).map((n) => [n.id, n.padre_id]));
      if (cambios.nodos.some((c) => !c.campos)) datos.conexiones = seVen(datos.conexiones);
    }
  }
  if (que.conexiones) {
    que.conexiones.filas = seVen(que.conexiones.filas);
    datos.conexiones = juntar("conexiones", datos.conexiones);
  }
  if (que.registros) datos.registros = juntar("registros", datos.registros);
  return resumirCambios(cambios);
}
// Avisa solo si hay algo que redibujar: cambió algo que se ve, hay que abrir un nodo o ya es otro día.
function avisarDatos(enfocarId, cambios) {
  if (dibujadoEl !== new Date().toDateString()) cambios = undefined;
  if (cambios !== null || enfocarId) redibujando({ enfocarId, cambios: cambios ?? undefined });
}

// Los nodos, con las columnas de los proyectos compartidos (paso 156). Si la base todavía no tiene el SQL 0039,
// se leen como antes (sin compartir), para que la web no se caiga mientras tanto.
const COLUMNAS_NODO = "id, titulo, contenido, estado, fecha, props, creado_en, padre_id, orden, tipos!inner(clave, nombre)";
// Paso 283: lo que la base llena sola en cada nodo (SQL 0049). Va en la lectura extendida: sin el SQL, el respaldo 42703.
const PROPIAS_NODO = ", actualizado_en, creado_quien, creado_canal, editado_por, editado_quien, ediciones, abierto_en";
const NODO_ENTERO = COLUMNAS_NODO + ", owner_id, compartido_en, asignado_a, creado_por" + PROPIAS_NODO;
let sinPropias = false; // falta un SQL: no hay con qué saber qué cambió, y cada cambio lee todo como antes
async function leerNodos() {
  const r = await paginado(() => db.from("nodos").select(NODO_ENTERO).eq("archivado", false), ["id"], 2);
  sinPropias = r.error?.code === "42703";
  return sinPropias ? paginado(() => db.from("nodos").select(COLUMNAS_NODO).eq("archivado", false)) : r;
}

// Las conexiones, con de quién son y si son de un proyecto compartido (paso 159, SQL 0041); sin ese SQL, como antes.
async function leerConexiones() {
  const r = await paginado(consultaConexiones);
  return r.error?.code === "42703" ? paginado(() => db.from("conexiones").select("id, origen_id, relacion, destino_id").is("valido_hasta", null)) : r;
}
const consultaConexiones = () => db.from("conexiones").select("id, origen_id, relacion, destino_id, owner_id, compartido_en").is("valido_hasta", null);

// ---------- Ponerse al día con solo lo que cambió ----------
// Lo que falta leer: ids que cambiaron, tablas por revisar enteras, o todo.
const falta = { nodos: new Set(), conexiones: new Set(), registros: new Set(), revisar: new Set(), todo: false, forzar: false };
function vaciarFalta() {
  const x = { ...falta };
  Object.assign(falta, { nodos: new Set(), conexiones: new Set(), registros: new Set(), revisar: new Set(), todo: false, forzar: false });
  return x;
}
function devolverFalta(x) {
  for (const k of ["nodos", "conexiones", "registros", "revisar"]) for (const y of x[k]) falta[k].add(y);
  falta.todo ||= x.todo;
  falta.forzar ||= x.forzar;
}
const REVISABLES = ["nodos", "conexiones", "registros", "alrededor"];
const hayFalta = () => falta.todo || falta.forzar || ["nodos", "conexiones", "registros", "revisar"].some((k) => falta[k].size);
let revisado = 0;         // cuándo se comparó todo por última vez
let canalVivo = false, sano = false; // sano: el tiempo real no se ha cortado desde entonces, así que no se perdió ningún aviso
const MUCHOS = 300;       // con más que esto conviene leer todo
const trozos = (xs) => Array.from({ length: Math.ceil(xs.length / 100) }, (_, i) => xs.slice(i * 100, i * 100 + 100)); // los ids van en la dirección
async function porIds(consulta, ids) {
  const van = await Promise.all(trozos(ids).map((x) => consulta().in("id", x)));
  return van.find((r) => r.error) ?? { data: van.flatMap((r) => r.data), error: null };
}
// Lo editado desde el último cambio que se conoce (hora de la base), con un margen por lo que se guardó a la vez.
function editadosDesde() {
  const ultimo = datos.todos.reduce((m, n) => (n.actualizado_en > m ? n.actualizado_en : m), "");
  return ultimo && new Date(Date.parse(ultimo) - 5000).toISOString();
}
// Lee lo que falta de esas tablas. Devuelve lo que pide acomodar(), o null si conviene leer todo.
async function leerLoQueFalta(x) {
  const que = {}, ids = new Set(x.nodos), fuera = new Set();
  if (x.revisar.has("nodos")) {
    // Un índice liviano (sin textos): dice cuáles cambiaron, cuáles aparecieron y cuáles ya no están.
    const r = await paginado(() => db.from("nodos").select("id, actualizado_en, compartido_en, abierto_en").eq("archivado", false), ["id"], 2);
    if (r.error) throw r.error;
    const d = comparar(datos.todos, r.data);
    for (const id of d.leer) ids.add(id);
    for (const id of d.quitar) fuera.add(id);
  } else if (x.revisar.has("editados")) {
    const desde = editadosDesde();
    if (!desde) return null;
    const { data, error } = await db.from("nodos").select("id, actualizado_en").gte("actualizado_en", desde).limit(MUCHOS + 1);
    if (error) throw error;
    if (data.length > MUCHOS) return null; // hay más de las que vinieron
    for (const f of data) if (datos.nodo.get(f.id)?.actualizado_en !== f.actualizado_en) ids.add(f.id);
  }
  if (ids.size > MUCHOS || x.conexiones.size > MUCHOS || x.registros.size > MUCHOS) return null;
  const desde = desdeRegistros();
  const nada = { data: [], error: null };
  const [nodos, conexiones, registros, disposiciones, resto, { data: { session } }] = await Promise.all([
    ids.size ? porIds(() => db.from("nodos").select(NODO_ENTERO).eq("archivado", false), [...ids]) : nada,
    x.revisar.has("conexiones") ? leerConexiones() : x.conexiones.size ? porIds(consultaConexiones, [...x.conexiones]) : nada,
    x.revisar.has("registros") ? leerRegistros(desde) : x.registros.size ? porIds(() => consultaRegistros(desde), [...x.registros]) : nada,
    x.revisar.has("disposiciones") && !x.revisar.has("alrededor") ? db.from("disposiciones").select("apartado, columnas") : null,
    x.revisar.has("alrededor") ? leerAlrededor() : null,
    db.auth.getSession(),
  ]);
  const error = nodos.error || conexiones.error || registros.error || resto?.[0].error;
  if (error) throw error;
  // Lo que se pidió y no volvió, ya no está (se archivó, se borró o dejaste de verlo).
  if (ids.size || fuera.size) que.nodos = { filas: nodos.data, quitar: [...ids, ...fuera] };
  if (x.revisar.has("conexiones")) que.conexiones = { filas: conexiones.data, completa: true };
  else if (x.conexiones.size) que.conexiones = { filas: conexiones.data, quitar: [...x.conexiones] };
  if (x.revisar.has("registros")) { que.registros = { filas: registros.data, completa: true }; que.desde = desde; }
  else if (x.registros.size) que.registros = { filas: registros.data, quitar: [...x.registros] };
  // Algo que aparece (se creó o se sacó del archivo) trae sus conexiones, que antes no se podían mostrar.
  const nuevos = nodos.data.filter((n) => !datos.nodo.has(n.id)).map((n) => n.id);
  if (nuevos.length && !x.revisar.has("conexiones")) {
    const van = await Promise.all(trozos(nuevos).map((y) => consultaConexiones().or(`origen_id.in.(${y.join()}),destino_id.in.(${y.join()})`)));
    const mala = van.find((r) => r.error);
    if (mala) throw mala.error;
    const suyas = van.flatMap((r) => r.data);
    if (suyas.length) que.conexiones = { filas: [...(que.conexiones?.filas ?? []), ...suyas], quitar: que.conexiones?.quitar ?? [] };
  }
  return () => {
    const cambioAlgo = resto && ponerAlrededor(resto, session);
    let cambios = acomodar(que);
    if (que.desde) completosDesde(que.desde);
    if (disposiciones?.data) {
      const van = (m) => JSON.stringify([...m].sort(([a], [b]) => (a < b ? -1 : 1))), nuevas = new Map(disposiciones.data.map((d) => [d.apartado, d.columnas]));
      if (van(nuevas) !== van(datos.disposiciones)) { datos.disposiciones = nuevas; cambios = undefined; }
    }
    if (REVISABLES.every((t) => x.revisar.has(t))) { revisado = Date.now(); sano = canalVivo; }
    return cambioAlgo ? undefined : cambios;
  };
}
// La cola: una lectura a la vez; lo que llegue mientras tanto se lee al terminar. Quien espera (await) la recibe ya puesta.
let cola = Promise.resolve();
function ponerAlDia(enfocarId) {
  const esta = cola.then(() => traerLoQueFalta(enfocarId));
  cola = esta.catch(() => {}); // si una falla, la siguiente corre igual
  return esta;
}
let cuenta = 0; // sube al salir: lo que se estaba leyendo para la cuenta anterior no se pone
async function traerLoQueFalta(enfocarId) {
  while (hayFalta() || enfocarId) {
    const motivo = porQue ?? "otra", vuelta = escrituras, deQuien = cuenta, empieza = performance.now();
    porQue = null;
    const x = vaciarFalta();
    let poner;
    try { poner = (!x.todo && !sinPropias && datos.cargado && (await leerLoQueFalta(x))) || (await leerTodo(datos.cargado ? motivo : "inicio")); }
    catch (e) { if (deQuien === cuenta) devolverFalta(x); throw e; } // sigue faltando: se intenta con el próximo cambio o al volver a la pestaña
    if (deQuien !== cuenta) return;
    // Si mientras se leía escribiste algo (otro clic), esto puede venir viejo: se bota y se lee de nuevo cuando la base
    // conteste. Así un hábito recién marcado no se desmarca un instante.
    if (enCamino || vuelta !== escrituras) { devolverFalta(x); porQue ??= motivo; await sinEscrituras(); continue; }
    if (!document.hidden) sonda("tiempo", { motivo: "lectura", ms: performance.now() - empieza });
    const cambios = poner();
    avisarDatos(enfocarId, x.forzar ? undefined : cambios);
    yaLlegaron();
    return;
  }
}

// Pide ponerse al día, pero espera un momento por si llegan más cambios juntos
// (ej. el agente crea un nodo y lo conecta: son 2 avisos, y se lee 1 sola vez).
// Con la pestaña escondida no se lee nada: queda anotado y se trae al volver.
let espera, porQue = null;
// que: las tablas donde se escribió por fuera de escribir(), para mirar solo esas; sin motivo ni tablas, se lee todo.
export function pedirRecarga(motivo, que) {
  if (que) for (const t of que) falta.revisar.add(t === "nodos" ? "editados" : t);
  else if (!motivo) falta.todo = true;
  if (document.hidden && motivo === "real") return;
  porQue ??= ["real", "vuelta", "escritura"].includes(motivo) ? motivo : "otra"; // si llegan varios, vale el primero
  clearTimeout(espera);
  espera = setTimeout(() => ponerAlDia().catch((e) => avisarError(e?.message ?? String(e))), 300);
}

// Escribe en la base y, si salió bien, pide lo que cambió. Lo usan los botones del Inicio.
// consulta: cualquier db.from(...).insert/update/delete(...).
// alTiro (paso 89, opcional): cambia los datos cargados como van a quedar, y se redibuja YA, sin esperar a la base
// ("actualización optimista"). Si la base dice que no, se avisa y se lee todo: vuelve a como estaba.
let enCamino = 0, escrituras = 0; // escrituras sin respuesta todavía, y cuántas van en total
let esperanBase = [];
const sinEscrituras = () => (enCamino ? new Promise((ok) => esperanBase.push(ok)) : null);
export async function escribir(consulta, alTiro) {
  const a = destinoDe(consulta);
  if (alTiro) { const antes = a?.ids.map((id) => datos.nodo.get(id)?.tipos.clave) ?? []; alTiro(); redibujarYa(a, antes); }
  enCamino++; escrituras++;
  let error;
  try { ({ error } = await consulta); }
  finally { enCamino--; if (!enCamino) for (const ok of esperanBase.splice(0)) ok(); }
  if (error) { avisarError(error.message); if (alTiro) recargar(); else if (hayFalta()) pedirRecarga("escritura"); }
  else { faltaPor(a, !alTiro); pedirRecarga("escritura"); }
  return !error;
}
// Lo que hay que volver a leer por algo que escribiste. forzar: no se había mostrado todavía, así que se redibuja igual
// (también lo que no está en estos datos, como tus metas de Salud).
function faltaPor(a, forzar) {
  falta.forzar ||= forzar;
  if (!a) falta.todo = true;
  else if (a.tabla === "nodos") { if (a.ids.length) for (const id of a.ids) falta.nodos.add(id); else falta.revisar.add("editados"); }
  else if (a.tabla === "conexiones" || a.tabla === "registros") { if (a.ids.length) for (const id of a.ids) falta[a.tabla].add(id); else falta.revisar.add(a.tabla); }
  else if (a.tabla === "disposiciones") { if (forzar) falta.revisar.add("disposiciones"); }
  else if (["tipos", "miembros", "perfiles", "historial_nombres"].includes(a.tabla)) falta.todo = true;
}
// Redibuja con los datos como están ahora. Las listas se copian para que lo que se calcula
// una vez por carga (como los colores) se vuelva a calcular.
function redibujarYa(a, antes) {
  datos.nodos = [...datos.nodos];
  datos.registros = [...datos.registros];
  const deNodo = a?.tabla === "nodos" && a.ids.length > 0;
  const cambios = deNodo ? { tablas: new Set(["nodos"]), tipos: new Set([...antes, ...a.ids.map((id) => datos.nodo.get(id)?.tipos.clave)].filter(Boolean)), ids: new Set(a.ids), soloTexto: a.soloTexto }
    : a?.tabla === "registros" || a?.tabla === "conexiones" ? { tablas: new Set([a.tabla]), tipos: new Set(), ids: new Set(), soloTexto: false } : undefined;
  redibujando({ cambios });
}

// Tiempo real (paso 25): Supabase avisa cada vez que cambia una de estas tablas, venga el cambio
// de esta pestaña, de otra, del celular o del agente. RLS también aplica aquí: solo llegan tus cambios.
// Del aviso se usa solo cuál cambió: la fila se lee después, con las mismas columnas y permisos de siempre.
const TABLAS = ["nodos", "conexiones", "registros", "tipos", "miembros"]; // miembros: paso 156
let canal;
export function escucharCambios() {
  if (canal) return;
  const este = canal = db.channel("cambios");
  for (const table of TABLAS) canal.on("postgres_changes", { event: "*", schema: "public", table }, ({ new: fila, old }) => {
    const id = fila?.id ?? old?.id;
    if (falta[table] && id) falta[table].add(id); else falta.todo = true; // un tipo o quién comparte cambia lo que se ve
    pedirRecarga("real");
  });
  canal.subscribe((estado) => {
    if (este !== canal) return;
    canalVivo = estado === "SUBSCRIBED";
    if (!canalVivo) { sano = false; return; }
    if (!datos.cargado || sano) return;
    // Al abrir, suele conectarse un instante después de la primera lectura: basta con lo editado. Si se había cortado, todo.
    if (!huboCanal && Date.now() - revisado < 30_000) { sano = true; falta.revisar.add("editados"); } else revisarTodo();
    huboCanal = true;
    pedirRecarga("real");
  });
}
const revisarTodo = () => { for (const t of REVISABLES) falta.revisar.add(t); };
// Si la pestaña estuvo dormida (el celular bloqueado, otra pestaña), al volver se trae lo que cambió. Si fue un rato corto
// y el tiempo real no se cortó, basta con lo anotado y lo recién editado; si no, se compara todo con un índice liviano.
const RATO = 2 * 60e3;
let escondidaEl = 0, huboCanal = false;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { escondidaEl = Date.now(); return; }
  if (!canal || !datos.cargado) return;
  if (!sano || Date.now() - escondidaEl > RATO || Date.now() - revisado > 15 * 60e3) revisarTodo();
  else { falta.revisar.add("editados"); falta.revisar.add("disposiciones"); }
  if (Date.now() - dibujadoTodo > 10 * 60e3) falta.forzar = true; // el clima y las horas también se ponen al día
  pedirRecarga("vuelta");
});
export function dejarDeEscuchar() {
  if (canal) db.removeChannel(canal);
  canal = null;
  canalVivo = sano = huboCanal = false;
  cuenta++;
  vaciarFalta();
}
