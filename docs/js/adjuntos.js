// Paso 339: archivos en el gestor de planes (SQL 0055) y menciones con @. Se suben a Storage; el servidor
// (estado-servidor/adjuntos.mjs) los baja para las sesiones y sube lo que ellas dejan. Todo el texto va con textContent.
import { db, el, datos, avisar, avisarError } from "./base.js";
import { dibujo } from "./avance.js";
import { cuando } from "./encargos-datos.js";
import { SERVIDOR_CALLADO, nombreDeArchivo, pesoDicho, esImagen, mencionEn, paraMencionar, ponerMencion, ponerArchivo, archivosDelPlan, revisarArchivos } from "./adjuntos-datos.js";

const CUBO = "adjuntos", COLUMNAS = "id, origen, plan, sesion, nombre, tipo, tamano, creado";
const S = { visto: 0, mirado: 0, filas: null, leyendo: false, vistas: new Map() };
export const hayArchivos = () => Date.now() - S.visto < SERVIDOR_CALLADO;
export function olvidarArchivos() {
  S.visto = S.mirado = 0;
  S.filas = null;
  S.vistas.clear();
}
// ¿Está el SQL y un servidor que sepa recibirlos? Sin eso no se ofrece adjuntar. Avisa con «archivos» cuando cambia.
export async function mirarSiHay() {
  if (Date.now() - S.mirado < 30_000) return;
  S.mirado = Date.now();
  const antes = hayArchivos(), { data, error } = await db.from("adjuntos_estado").select("visto").maybeSingle();
  if (!error) S.visto = data ? Date.parse(data.visto) : 0;
  if (antes !== hayArchivos()) document.dispatchEvent(new Event("archivos"));
}

const usuario = async () => (await db.auth.getSession()).data.session?.user.id;
const enNube = async (f) => `${await usuario()}/${f.origen === "sesion" ? "sesion" : "subidos"}/${f.id}`;
async function subir(archivo, plan = null) {
  const fila = { id: crypto.randomUUID(), origen: "subido", plan, nombre: nombreDeArchivo(archivo.name), tipo: (archivo.type || "").slice(0, 100), tamano: archivo.size };
  const ruta = await enNube(fila);
  const s = await db.storage.from(CUBO).upload(ruta, archivo, { contentType: fila.tipo || "application/octet-stream" });
  if (s.error) throw new Error(s.error.message);
  const { error } = await db.from("adjuntos").insert(fila);
  if (error) { db.storage.from(CUBO).remove([ruta]); throw new Error(error.message); }
  return fila;
}
const soltados = (e) => [...(e.dataTransfer?.files ?? [])];
// Soltar un archivo en la caja lo adjunta, y en cualquier otro lado del panel no cambia de página.
export function recibeArchivos(caja, alLlegar, activa = () => true) {
  const trae = (e) => [...(e.dataTransfer?.types ?? [])].includes("Files") && activa();
  caja.addEventListener("dragover", (e) => { if (!trae(e)) return; e.preventDefault(); e.stopPropagation(); caja.classList.add("soltando"); });
  caja.addEventListener("dragleave", (e) => { if (!caja.contains(e.relatedTarget)) caja.classList.remove("soltando"); });
  caja.addEventListener("drop", (e) => { if (!trae(e)) return; e.preventDefault(); e.stopPropagation(); caja.classList.remove("soltando"); alLlegar(soltados(e)); });
}
export function elegirArchivos(alLlegar) {
  const i = el("input", { type: "file", multiple: true, hidden: true, onchange: () => { alLlegar([...i.files]); i.remove(); } });
  document.body.append(i);
  i.click();
}

// ---------- En un mensaje ----------
// Devuelve el botón +, las fichas de lo adjunto y los ids que van con el mensaje.
export function adjuntosDeMensaje(campo, caja, alCambiar = () => {}) {
  const van = [], fichas = el("ul", { className: "adj-fichas", ariaLabel: "Archivos adjuntos", hidden: true });
  const pintar = () => {
    queueMicrotask(alCambiar);
    fichas.hidden = !van.length;
    fichas.replaceChildren(...van.map((x) => el("li", {}, dibujo(esImagen(x) ? "imagen" : "nota"), el("span", { textContent: x.nombre }),
      x.fila ? el("button", { type: "button", ariaLabel: `Quitar ${x.nombre}`, textContent: "×", onclick: () => quitar(x) }) : el("small", { textContent: "Subiendo…" }))));
  };
  const quitar = (x) => {
    van.splice(van.indexOf(x), 1);
    pintar();
    if (x.fila) borrarArchivo(x.fila);
  };
  async function agregar(archivos) {
    if (!hayArchivos()) return;
    const r = revisarArchivos(archivos, van.length);
    for (const t of r.no) avisar(t);
    await Promise.all(r.van.map(async (a) => {
      const x = { nombre: nombreDeArchivo(a.name), tipo: a.type, fila: null };
      van.push(x);
      pintar();
      try { x.fila = await subir(a); }
      catch { van.splice(van.indexOf(x), 1); avisarError(`No se pudo subir «${x.nombre}».`); }
      pintar();
    }));
  }
  campo.addEventListener("paste", (e) => {
    const a = [...(e.clipboardData?.files ?? [])];
    if (a.length && hayArchivos()) { e.preventDefault(); agregar(a); }
  });
  recibeArchivos(caja, agregar);
  const boton = el("button", { type: "button", className: "adj-mas", ariaLabel: "Adjuntar un archivo o imagen", title: "Adjuntar (también puedes arrastrarlo o pegarlo)", onclick: () => elegirArchivos(agregar) }, dibujo("mas"));
  return { boton, fichas, ids: () => van.flatMap((x) => (x.fila ? [x.fila.id] : [])), subiendo: () => van.some((x) => !x.fila), hay: () => van.length > 0,
    vaciar: () => { van.length = 0; pintar(); } };
}

// ---------- Mencionar con @ ----------
// La lista sale sobre el campo. Con ella abierta, Enter elige (no envía) y Escape la cierra.
// Paso 364: «archivos(texto)» busca los archivos del centro (archivosHallados); lo entrega quien llama, porque
// archivos-carpeta.js ya importa este módulo. Llegan después que las notas y se agregan al final, sin mover lo marcado.
export function conMenciones(campo, archivos) {
  const lista = el("ul", { className: "mencion", role: "listbox", ariaLabel: "Notas, tareas y archivos", hidden: true });
  let van = [], marcada = 0, donde = null, espera = 0, turno = 0;
  // Lo pedido antes ya no sirve.
  const olvidar = () => { clearTimeout(espera); turno++; };
  const cerrar = () => { olvidar(); lista.hidden = true; van = []; };
  const poner = (n) => {
    const r = (n.archivo ? ponerArchivo : ponerMencion)(campo.value, donde, campo.selectionStart, n.archivo ?? n);
    campo.value = r.texto;
    campo.setSelectionRange(r.cursor, r.cursor);
    cerrar();
    campo.dispatchEvent(new Event("input"));
    campo.focus();
  };
  const fila = (n, i) => {
    const li = el("li", { role: "option", ariaSelected: String(i === marcada) }, ...(n.archivo
      ? [n.dibujo, el("span", { textContent: n.titulo }, el("small", { textContent: n.detalle }))]
      : [dibujo(n.tipos.clave === "nota" ? "nota" : "tarea"), el("span", { textContent: n.titulo }), el("small", { textContent: n.tipos.nombre ?? n.tipos.clave })]));
    if (n.archivo) li.className = "archivo";
    li.onmousedown = (e) => e.preventDefault(); // el campo no pierde el foco, y se elige al soltar: así la lista se desliza
    li.onclick = () => poner(n);
    return li;
  };
  const mostrar = () => {
    lista.hidden = !van.length;
    if (van.length && lista.previousElementSibling !== campo) campo.after(lista);
  };
  const pintar = () => { mostrar(); lista.replaceChildren(...van.map(fila)); };
  function buscarArchivos(pedido) {
    const mio = turno;
    espera = setTimeout(async () => {
      const hay = await archivos(pedido.busca.trim());
      // Mientras contestaba se pudo seguir escribiendo, enviar o irse a otro lado.
      const ahora = mencionEn(campo.value, campo.selectionStart);
      if (mio !== turno || !hay.length || document.activeElement !== campo || ahora?.busca !== pedido.busca) return;
      // Solo se agregan: rehacer las que ya estaban se comería un toque a medias.
      const antes = van.length;
      if (!antes) lista.replaceChildren();
      van = [...van, ...hay.slice(0, 4)];
      lista.append(...van.slice(antes).map((n, i) => fila(n, antes + i)));
      mostrar();
    }, 250);
  }
  campo.addEventListener("input", () => {
    olvidar();
    donde = mencionEn(campo.value, campo.selectionStart);
    van = donde ? paraMencionar(datos.nodos, donde.busca) : [];
    marcada = 0;
    pintar();
    // Con muchas palabras ya es la frase que sigue, no un nombre: así no aparece un archivo justo al dar Enter.
    const pedido = donde?.busca.trim() ?? "";
    if (archivos && pedido.length >= 3 && pedido.split(/\s+/).length <= 4) buscarArchivos(donde);
  });
  campo.addEventListener("blur", cerrar);
  campo.addEventListener("keydown", (e) => {
    if (lista.hidden && e.key === "Escape") olvidar(); // lo que venía en camino ya no se quiere
    if (lista.hidden) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") marcada = (marcada + (e.key === "ArrowDown" ? 1 : van.length - 1)) % van.length;
    else if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); e.stopImmediatePropagation(); return poner(van[marcada]); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); return cerrar(); }
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
    pintar();
    lista.children[marcada]?.scrollIntoView({ block: "nearest" });
  });
}

// ---------- Los archivos de un plan ----------
async function traer() {
  if (S.leyendo) return;
  S.leyendo = true;
  const { data, error } = await db.from("adjuntos").select(COLUMNAS).or("plan.not.is.null,origen.eq.sesion").order("creado", { ascending: false }).limit(500);
  S.leyendo = false;
  if (!error) S.filas = data;
  for (const v of S.vistas.values()) v.pintar();
}
async function abrir(f) {
  // Se descarga: un documento HTML de una sesión no se abre como página.
  const { data, error } = await db.storage.from(CUBO).createSignedUrl(await enNube(f), 300, { download: f.nombre });
  if (error) return avisarError("No se pudo abrir.");
  el("a", { href: data.signedUrl, rel: "noopener noreferrer" }).click();
}
async function borrarArchivo(f) {
  const { error } = await db.from("adjuntos").delete().eq("id", f.id);
  if (error) return avisarError("No se pudo quitar.");
  await db.storage.from(CUBO).remove([await enNube(f)]);
}
export const borrarAdjunto = (id) => borrarArchivo({ id, origen: "subido" });
// Paso 344: las fotos que dejaron esas sesiones, la más nueva primero, cada una con un enlace que dura una hora.
export async function fotosDeSesiones(sesiones) {
  if (!sesiones.length) return [];
  const { data, error } = await db.from("adjuntos").select(COLUMNAS).eq("origen", "sesion").in("sesion", sesiones).order("creado", { ascending: false }).limit(100);
  if (error) return [];
  const van = data.filter((f) => esImagen(f) && /^(antes|despu[eé]s)-/i.test(f.nombre)).slice(0, 12);
  return (await Promise.all(van.map(async (f) => {
    const r = await db.storage.from(CUBO).createSignedUrl(await enNube(f), 3600);
    return r.error ? null : { ...f, url: r.data.signedUrl };
  }))).filter(Boolean);
}
// El nodo de la vista «Archivos» de un plan; no se rehace, así no parpadea. sesiones(): las sesiones del plan.
export function vistaDeArchivos(plan, sesiones) {
  let v = S.vistas.get(plan);
  if (!v) {
    const lista = el("ul", { className: "adj-lista" }), nota = el("p", { className: "adj-nota", textContent: "Todas las sesiones de este plan pueden leer lo que esté aquí." });
    const agregar = async (archivos) => {
      const r = revisarArchivos(archivos);
      for (const t of r.no) avisar(t);
      for (const a of r.van) {
        try { await subir(a, plan); }
        catch { avisarError(`No se pudo subir «${nombreDeArchivo(a.name)}».`); }
      }
      await traer();
    };
    const boton = el("button", { type: "button", className: "principal", onclick: () => elegirArchivos(agregar) }, "Subir archivos");
    const nodo = el("div", { className: "adj-vista" }, el("div", {}, boton, el("small", { textContent: "o arrástralos aquí" })), lista, nota);
    recibeArchivos(nodo, agregar);
    v = { nodo, firma: "", pintar: () => {
      if (!S.filas) return;
      const van = archivosDelPlan(S.filas, plan, v.sesiones()), firma = JSON.stringify(van);
      if (firma === v.firma) return;
      v.firma = firma;
      lista.replaceChildren(...(van.length ? van.map((f) => {
        const quien = f.origen === "subido" ? "Lo subiste tú" : `Lo dejó ${f.sesion}`;
        const fuera = el("button", { type: "button", className: "pildora", textContent: "Quitar", onclick: () => {
          if (fuera.textContent === "Quitar") return (fuera.textContent = "¿Seguro?"); // se borra de verdad
          borrarArchivo(f).then(traer);
        } });
        return el("li", {}, dibujo(esImagen(f) ? "imagen" : "nota"), el("button", { type: "button", className: "adj-abrir", title: "Descargar", onclick: () => abrir(f) },
          el("b", { textContent: f.nombre }), el("small", { textContent: [quien, pesoDicho(f.tamano), cuando(f.creado)].filter(Boolean).join(" · ") })), fuera);
      }) : [el("li", { className: "adj-nada", textContent: "Aún no hay archivos." })]));
    } };
    S.vistas.set(plan, v);
  }
  v.sesiones = sesiones;
  v.pintar();
  if (!v.pidio || Date.now() - v.pidio > 10_000) { v.pidio = Date.now(); traer(); }
  return v.nodo;
}
export const refrescarArchivos = () => { if ([...S.vistas.values()].some((v) => v.nodo.isConnected)) traer(); };
