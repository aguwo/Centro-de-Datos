// Paso 335: leer las conversaciones de Claude Code (SQL 0053) en el gestor de planes y buscar en ellas. Las sube el
// servidor ya sin claves (estado-servidor/conversaciones.mjs). Sin el SQL, o sin ninguna, el gestor se ve como antes.
// Todo el texto de afuera va con textContent.
import { db, el } from "./base.js";
import { mensajesVistos, ocultaDesde } from "./medir.js"; // paso 366
import { claveDeConversacion, juntarMensajes, resumenDeHizo, diceDe } from "./conversacion-datos.js";
import { cuando } from "./encargos-datos.js";
import { alAviso, escuchando, vivoDesde } from "./tiempo-real.js";
import { tocaLeer } from "./tiempo-real-datos.js";

const COLUMNAS = "id, conversacion, orden, quien, texto, hizo, hora";
const TANDA = 60, CADA_LISTA = 20_000, PAGINA = 200;
const C = { lista: [], leida: 0, leyendo: null, vistas: new Map(), rancia: false, otraVez: false, alCambiar: null };
export const conversaciones = () => C.lista;
// La lista trae las últimas; una más vieja, abierta desde el buscador, va con su id.
const idsDe = (clave) => {
  const van = C.lista.filter((c) => claveDeConversacion(c) === clave).map((c) => c.id), extra = C.vistas.get(clave)?.extra;
  return extra && !van.includes(extra) ? [...van, extra] : van;
};

// La lista de conversaciones, al día. Avisa solo si cambió algo de lo que se ve.
export function ponerAlDia(alCambiar, ya = false) {
  C.alCambiar = alCambiar;
  if (C.leyendo) { C.otraVez ||= ya; return C.leyendo; }
  if (!ya && !tocaLeer({ escuchando: escuchando(), rancia: C.rancia, leida: C.leida, cada: CADA_LISTA })) return null;
  C.leida = Date.now();
  C.rancia = false;
  const pedido = db.from("conversaciones").select("id, sesion, titulo, modelo, hasta").order("hasta", { ascending: false }).limit(400)
    .then(({ data, error }) => {
      if (C.leyendo !== pedido) return; // se cerró mientras tanto
      C.leyendo = null;
      if (C.otraVez) { C.otraVez = false; queueMicrotask(() => ponerAlDia(alCambiar, true)); }
      if (error) C.rancia = true;
      if (error || JSON.stringify(data) === JSON.stringify(C.lista)) return;
      C.lista = data;
      // Una sesión abierta que estrenó conversación: se lee apenas se sabe su id.
      for (const v of C.vistas.values()) if (v.ids && idsDe(v.clave).join() !== v.ids.join()) { if (v.nodo?.isConnected) leer(v); else v.rancia = true; }
      alCambiar();
    });
  return (C.leyendo = pedido);
}
export function olvidarConversaciones() {
  C.lista = [];
  C.leida = 0;
  C.leyendo = null;
  C.rancia = C.otraVez = false;
  C.alCambiar = null;
  C.vistas.clear();
  movimientos.clear();
}

// ---------- Una conversación ----------
// Cada una tiene su propio nodo, que no se rehace: así no se cierra lo que abriste ni se mueve donde vas leyendo.
function mensaje(m, bloques) {
  const caja = el("div", { className: `conv-mensaje conv-${m.quien}` });
  if (m.hizo?.length) {
    caja.append(el("details", { className: "conv-hizo" }, el("summary", { textContent: resumenDeHizo(m.hizo) }), el("ul", {}, ...m.hizo.map((x) => el("li", { textContent: x })))));
  }
  if (m.texto) caja.append(el("div", { className: "conv-texto" }, ...bloques(m.texto)));
  if (m.hora) caja.append(el("time", { dateTime: m.hora, textContent: cuando(m.hora) }));
  return caja;
}
function pintarVista(v) {
  const rueda = v.nodo.closest(".gestor-rueda"), alFinal = rueda && rueda.scrollHeight - rueda.scrollTop - rueda.clientHeight < 40;
  const alto = rueda?.scrollHeight ?? 0, arriba = rueda?.scrollTop ?? 0;
  const hijos = v.mensajes.map((m) => {
    const k = `${m.conversacion} ${m.id}`, firma = JSON.stringify([m.texto, m.hizo]);
    let x = v.nodos.get(k);
    if (!x || x.firma !== firma) {
      const nodo = mensaje(m, v.bloques), abierto = x?.nodo.querySelector("details")?.open;
      if (abierto) nodo.querySelector("details").open = true;
      v.nodos.set(k, (x = { firma, nodo }));
    }
    x.nodo.classList.toggle("conv-hallado", m.id === v.hallado);
    return x.nodo;
  });
  if (v.anteriores) hijos.unshift(el("button", { type: "button", className: "pildora conv-mas", textContent: "Ver anteriores", onclick: () => anteriores(v) }));
  if (!v.mensajes.length) hijos.push(el("p", { className: "gestor-vacio", textContent: v.falla ? "No pude leer la conversación. Reintento solo." : "Abriendo…" }));
  // Solo se mueve lo que cambió de lugar: un mensaje que no cambió no se toca (no pierde el foco ni la selección).
  hijos.forEach((h, i) => { if (v.nodo.children[i] !== h) v.nodo.insertBefore(h, v.nodo.children[i] ?? null); });
  while (v.nodo.children.length > hijos.length) v.nodo.lastChild.remove();
  if (!rueda) return;
  if (v.subiendo) rueda.scrollTop = arriba + rueda.scrollHeight - alto;
  else if (v.bajar || alFinal) irAlFinal(v);
  v.subiendo = false;
}
// Al abrirla se va al último mensaje (o al que buscabas), una vez que está en la página.
function irAlFinal(v) {
  if (!v.mensajes.length) return;
  requestAnimationFrame(() => {
    if (!v.nodo.isConnected) return;
    if (v.bajar && v.hallado) v.nodo.querySelector(".conv-hallado")?.scrollIntoView({ block: "center" });
    else { const r = v.nodo.closest(".gestor-rueda"); if (r) r.scrollTop = r.scrollHeight; }
    v.bajar = false;
  });
}
const de = (v) => db.from("conversacion_mensajes").select(COLUMNAS).in("conversacion", v.ids);
// Lo último (o, desde un resultado de la búsqueda, un poco antes de él y todo lo que sigue); después, solo lo nuevo.
async function leer(v) {
  if (v.pidiendo) { v.otraVez = true; return; } // un aviso que llega a media lectura no se pierde
  v.ids = idsDe(v.clave);
  if (!v.ids.length) return;
  v.pidiendo = true;
  v.rancia = false;
  try {
    let filas = [], error = null;
    if (!v.mensajes.length && v.hora) {
      const antes = await de(v).lt("hora", v.hora).order("hora", { ascending: false }).limit(10);
      const despues = await de(v).gte("hora", v.hora).order("hora").order("orden").limit(200);
      error = antes.error ?? despues.error;
      if (!error) { filas = [...antes.data, ...despues.data]; v.anteriores = antes.data.length === 10; }
    } else if (!v.mensajes.length) {
      const r = await de(v).order("hora", { ascending: false }).order("orden", { ascending: false }).limit(TANDA);
      error = r.error;
      if (!error) { filas = r.data; v.anteriores = r.data.length === TANDA; }
    } else {
      // Desde el penúltimo: el último puede estar a medias y reemplazarse.
      // Si hay más de una página (al volver después de un rato), se sigue hasta ponerse al día.
      for (let desde = v.mensajes.at(-2)?.hora ?? v.mensajes[0].hora; ;) {
        const r = await de(v).gte("hora", desde).order("hora").order("orden").limit(PAGINA);
        if ((error = r.error)) break;
        filas.push(...r.data);
        if (r.data.length < PAGINA || r.data.at(-1).hora === desde) break;
        desde = r.data.at(-1).hora;
      }
    }
    v.falla = !!error;
    if (error) v.rancia = true; // no se pudo: se reintenta al ritmo de antes
    // Paso 366: cuánto demoró en verse un mensaje nuevo. Solo con la conversación a la vista desde antes de que se escribiera.
    const aLaVista = !document.hidden && v.nodo.isConnected && v.nodo.getClientRects().length > 0, ahora = Date.now();
    if (!aLaVista) v.desde = 0;
    // Escuchando desde la lectura anterior, un rato sin leer no corta la cuenta: lo nuevo habría avisado.
    else if (!v.desde || (ahora - v.leidaEn > 30_000 && !(vivoDesde() && vivoDesde() <= v.leidaEn)) || ocultaDesde() > v.desde) v.desde = ahora;
    else if (!error && v.mensajes.length) mensajesVistos(v.mensajes, filas, v.desde);
    v.leidaEn = ahora;
    if (!error) v.mensajes = juntarMensajes(v.mensajes, filas);
    pintarVista(v);
  } finally {
    v.pidiendo = false;
    if (v.otraVez) { v.otraVez = false; leer(v); }
  }
}
async function anteriores(v) {
  const { data, error } = await de(v).lte("hora", v.mensajes[0].hora).order("hora", { ascending: false }).order("orden", { ascending: false }).limit(TANDA);
  if (error) return;
  const antes = v.mensajes.length;
  v.mensajes = juntarMensajes(v.mensajes, data);
  v.anteriores = v.mensajes.length - antes > 0 && data.length === TANDA;
  v.subiendo = true;
  pintarVista(v);
}
// El nodo de la conversación de una sesión, o null si no hay ninguna guardada.
export function vistaDeConversacion(clave, bloques) {
  if (!idsDe(clave).length) return null;
  let v = C.vistas.get(clave);
  if (!v) {
    v = { clave, bloques, mensajes: [], nodos: new Map(), nodo: el("div", { className: "conv", role: "log", ariaLabel: "Conversación" }), bajar: true };
    C.vistas.set(clave, v);
    pintarVista(v);
    leer(v);
  } else if (!v.nodo.isConnected) {
    v.bajar = true;
    irAlFinal(v);
    if (v.rancia) queueMicrotask(() => leer(v)); // avisó mientras mirabas otra: al volver, ya
  }
  return v.nodo;
}
// Lo último que se sabe que hizo una sesión después de «desde»: { hora, dice } o null. Se mira como mucho cada 20 s y avisa
// cuando cambia.
const movimientos = new Map();
export function ultimoMovimiento(clave, desde, alCambiar) {
  const ids = idsDe(clave);
  if (!ids.length) return null;
  let m = movimientos.get(clave);
  if (!m) movimientos.set(clave, (m = { leido: 0, dato: null }));
  if (tocaLeer({ escuchando: escuchando(), rancia: m.rancia, leida: m.leido, cada: CADA_LISTA })) {
    m.leido = Date.now();
    m.rancia = false;
    db.from("conversacion_mensajes").select("quien, texto, hizo, hora").in("conversacion", ids).order("hora", { ascending: false }).limit(1)
      .then(({ data, error }) => {
        if (error) m.rancia = true;
        const x = !error && data?.[0];
        if (!x) return;
        const nuevo = { hora: x.hora, dice: diceDe(x) };
        if (JSON.stringify(nuevo) === JSON.stringify(m.dato)) return;
        m.dato = nuevo;
        alCambiar();
      });
  }
  // El nombre de una sesión se reutiliza: algo de antes de este encargo no es de él.
  return m.dato && !(Date.parse(m.dato.hora) < Date.parse(desde)) ? m.dato : null;
}

// Vuelve a mirar las que están a la vista. Escuchando, solo de respaldo: lo nuevo lo trae el aviso.
export function refrescarConversaciones(claves) {
  for (const k of claves) {
    const v = C.vistas.get(k);
    if (v?.nodo.isConnected && (!escuchando() || v.rancia || tocaLeer({ escuchando: true, leida: v.leidaEn ?? 0 }))) leer(v);
  }
}
// Con un aviso se lee solo lo abierto; la lista y lo de las otras quedan anotadas para la próxima pasada.
alAviso(({ t, clave, id }) => {
  if (t !== "mensajes" && t !== "unido") return;
  const todo = t === "unido";
  for (const [k, m] of movimientos) if (todo || k === clave) m.rancia = true;
  C.rancia = true;
  for (const v of C.vistas.values()) {
    if (!(todo || v.clave === clave || v.ids?.includes(id))) continue;
    if (v.nodo?.isConnected) leer(v); else v.rancia = true;
  }
  // Una conversación que recién aparece: ahora, que puede ser la que estás esperando.
  if (C.alCambiar && (todo || (id && !C.lista.some((c) => c.id === id)))) ponerAlDia(C.alCambiar, true);
});
// Abrir una conversación en el mensaje que encontró la búsqueda.
export function irAlMensaje(clave, hallado) {
  C.vistas.delete(clave);
  const v = { clave, extra: hallado.conversacion, hallado: hallado.mensaje, hora: hallado.hora, mensajes: [], nodos: new Map(), bajar: true };
  return (bloques) => {
    v.bloques = bloques;
    v.nodo = el("div", { className: "conv", role: "log", ariaLabel: "Conversación" });
    C.vistas.set(clave, v);
    pintarVista(v);
    leer(v);
  };
}
export async function buscarEnConversaciones(q) {
  const { data, error } = await db.rpc("buscar_conversaciones", { q, tope: 8 });
  if (error || !data.length) return [];
  const horas = await db.from("conversacion_mensajes").select("id, hora").in("id", data.map((x) => x.mensaje));
  const hora = new Map((horas.data ?? []).map((m) => [m.id, m.hora]));
  return data.map((x) => ({ ...x, hora: hora.get(x.mensaje) ?? null, clave: x.sesion || x.conversacion }));
}
