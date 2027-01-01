// Paso 306 (D2): lo que la web hace por un bloque programado: leer, escribir y traer datos de sus sitios.
// Del bloque llega solo un pedido, y se revisa todo aquí. Se lee y se escribe con la sesión de quien lo tiene abierto, así
// que además manda el RLS. No importa base.js: recibe lo que necesita (tests/bloques-servicios.test.mjs).
import { ErrorDelBloque, TOPES } from "./caja-reglas.js";
import { algunaDireccion, esLectura } from "./manifiesto.js";
import { faltaEnRegistro } from "./revisar.js";
import { parecidosEnLaWeb } from "./revisar-web.js";

const no = (texto) => { throw new ErrorDelBloque(texto); };
const esObjeto = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const DIA = /^\d{4}-\d{2}-\d{2}$/, FECHA = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})?)?$/;
const ESTADOS = ["Inbox", "Por hacer", "En curso", "Esperando", "Hecho"];
const TOPE_POR_VEZ = 300; // lo que un bloque alcanza a escribir cada vez que se abre

const correr = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString();
const texto = (x, largo, que) => (typeof x === "string" && x.trim() && x.length <= largo ? x : no(`${que} es un texto de hasta ${largo} letras.`));
const fecha = (x) => (x === null || (typeof x === "string" && FECHA.test(x) && !Number.isNaN(Date.parse(x))) ? x : no("La fecha va como AAAA-MM-DD o con su hora."));
const soloEstas = (o, claves) => { const otra = Object.keys(o).find((k) => !claves.includes(k)); if (otra) no(`No se puede escribir «${otra.slice(0, 40)}».`); };

/**
 * @param {{ manifiesto: { permisos: string[], sitios: string[] }, db: any, datos: any, dia: (f: string) => string,
 *   carpeta: string | null,                     // la carpeta de la página donde está: ahí crea si no dice otra
 *   dondeVa?: (tipo: string) => string | null,  // en una página de la galería: la carpeta donde ya viven las cosas de ese tipo
 *   puedeEscribir: () => Promise<boolean>,      // pregunta la primera vez (fuera de la caja) y revisa que no lo hayan apagado
 *   internet: (sitio: string) => unknown,       // lo último que se bajó de ese sitio (ver crearInternet)
 *   deMas?: (registro: any) => object,          // solo en lo propio: lo que se le suma a cada registro (sus notas; con esto van también la hora y otraRef)
 *   alEscribir?: () => void }} o
 * @returns {{ permisos: string[], servicios: Record<string, (d?: unknown) => Promise<unknown>> }}
 */
export function serviciosDe({ manifiesto, db, datos, dia, carpeta, dondeVa = () => null, puedeEscribir, internet, alEscribir = () => {}, periodo, clima, dieta, semana, agenda, plan, productividad, fecha, verCarpeta, verPaginas, alParecido = () => {}, deMas = null, adorno = null }) {
  // El bloque no recibe ids: recibe un nombre corto por cosa, y solo puede nombrar lo que ya recibió.
  const refs = new Map(), ids = new Map();
  let escritos = 0;
  const refDe = (id) => { if (!id) return null; if (!refs.has(id)) { refs.set(id, "c" + (refs.size + 1)); ids.set(refs.get(id), id); } return refs.get(id); };
  const idDe = (ref) => ids.get(ref) ?? no("Esa cosa no existe o el bloque no la ha leído.");
  const registros = new Map(), idsDeRegistros = new Map(); // los registros llevan su propio nombre: r1, r2…
  const refDeRegistro = (id) => { if (!registros.has(id)) { registros.set(id, "r" + (registros.size + 1)); idsDeRegistros.set(registros.get(id), id); } return registros.get(id); };
  const nodoDe = (ref, tipo) => { const n = datos.nodo.get(idDe(ref)); return n && (!tipo || n.tipos.clave === tipo) ? n : no("Esa cosa ya no está."); };
  const propsDe = (tipo) => (datos.tipo.get(tipo)?.propiedades ?? []).filter((p) => p.clave !== "estado" && p.clave !== "fecha");

  // Solo lo propio y fuera de proyectos compartidos: si no, un bloque hecho por otro copiaría lo privado de una persona a
  // donde los demás lo leen. Se vuelve a exigir en la consulta (owner_id y compartido_en).
  const privada = (n) => (n.owner_id === datos.yo && !n.compartido_en) || no("Un bloque no puede escribir en un proyecto compartido ni en cosas de otra persona.");

  const leerNodos = (tipo) => async () => datos.todos.filter((n) => n.tipos.clave === tipo).map((n) => ({
    ref: refDe(n.id), titulo: n.titulo, estado: n.estado ?? null, fecha: n.fecha ?? null,
    props: Object.fromEntries(propsDe(tipo).filter((p) => n.props?.[p.clave] !== undefined).map((p) => [p.clave, n.props[p.clave]])),
    carpeta: datos.nodo.get(n.padre_id)?.titulo ?? null, compartido: !!n.compartido_en,
    // en: la ref de la cosa que la contiene, solo si el bloque ya la leyó (para agrupar sin confundir dos del mismo nombre).
    creado: n.creado_en ?? null, en: refs.get(n.padre_id) ?? null, ...adorno?.(n),
  }));
  const leerContenido = (tipo) => async (d) => String(nodoDe(d?.ref, tipo).contenido ?? "");
  const recienEscrito = new Map(); // clase -> los registros que tenía la web cuando el bloque anotó
  const leerRegistros = (clase) => async (d) => {
    for (const k of ["desde", "hasta"]) if (d?.[k] !== undefined && !(typeof d[k] === "string" && DIA.test(d[k]) && !Number.isNaN(Date.parse(d[k])))) no(`${k} va como AAAA-MM-DD.`);
    // Las clases que la web ya tiene enteras (la plata) salen de ahí: es lo mismo que ven sus ventanas, al momento y también
    // justo después de editar. Antes de la primera carga, de la base; y también si el
    // bloque acaba de anotar y la web todavía no vuelve a cargar.
    const enMemoria = datos.registrosDeSiempre?.includes(clase) && recienEscrito.get(clase) !== datos.registros ? datos.registros.filter((r) => r.clase === clase) : null;
    const filas = enMemoria ? await conNombres(enMemoria) : [];
    if (!enMemoria) for (let i = 0; i <= TOPES.filas; i += 1000) {
      let q = db.from("registros").select("id, fecha, titulo, valor, unidad, nodo_id, otro_id, props, nodo:nodos!registros_nodo_id_fkey(titulo), otro:nodos!registros_otro_id_fkey(titulo)")
        .eq("clase", clase).eq("owner_id", datos.yo);
      // Con un día de más por lado: el día es el de aquí, no el de UTC, y se corta abajo.
      if (d?.desde) q = q.gte("fecha", correr(d.desde, -1));
      if (d?.hasta) q = q.lt("fecha", correr(d.hasta, 2));
      const { data, error } = await q.order("fecha").order("id").range(i, i + 999);
      if (error) throw error;
      filas.push(...data);
      if (data.length < 1000) break;
    }
    return filas.map((r) => ({ ...r, dia: dia(r.fecha) })).filter((r) => (!d?.desde || r.dia >= d.desde) && (!d?.hasta || r.dia <= d.hasta)).map((r) => ({ dia: r.dia, titulo: r.titulo, valor: r.valor === null ? null : Number(r.valor), unidad: r.unidad,
      cosa: r.nodo?.titulo ?? null, otra: r.otro?.titulo ?? null, ref: refDe(r.nodo_id), registro: refDeRegistro(r.id), ...(deMas && { fecha: r.fecha, otraRef: refDe(r.otro_id), ...deMas({ clase, ...r }) }) }));
  };
  // Los nombres de lo que un registro nombra. Lo archivado no está en la memoria de la web: se pide una vez.
  const nombres = new Map();
  async function conNombres(filas) {
    const titulo = (id) => datos.nodo.get(id)?.titulo ?? nombres.get(id);
    const faltan = [...new Set(filas.flatMap((r) => [r.nodo_id, r.otro_id]))].filter((id) => id && titulo(id) === undefined);
    for (let i = 0; i < faltan.length; i += 100) {
      const { data, error } = await db.from("nodos").select("id, titulo").in("id", faltan.slice(i, i + 100));
      if (error) throw error;
      for (const id of faltan.slice(i, i + 100)) nombres.set(id, data.find((n) => n.id === id)?.titulo ?? null);
    }
    return filas.map((r) => ({ ...r, nodo: { titulo: titulo(r.nodo_id) }, otro: { titulo: titulo(r.otro_id) } }));
  }

  // Los campos de una cosa, revisados. Una propiedad vale solo si su tipo la tiene, y nunca un enlace ni una imagen: la web
  // las abre sola, y con eso saldrían datos.
  const campos = (tipo, d, { nuevo } = {}) => {
    if (!esObjeto(d)) no("Faltan los datos.");
    soloEstas(d, ["titulo", "estado", "fecha", "contenido", "props", ...(nuevo ? ["carpeta"] : [])]);
    const { carpeta: _c, ...resto } = d;
    if (algunaDireccion(resto)) no("Un bloque no puede escribir direcciones de internet, enlaces ni HTML.");
    const f = {};
    if (nuevo || d.titulo !== undefined) f.titulo = texto(d.titulo, 300, "El título");
    if (d.estado !== undefined) f.estado = ESTADOS.includes(d.estado) ? d.estado : no(`El estado es uno de: ${ESTADOS.join(", ")}.`);
    if (d.fecha !== undefined) f.fecha = fecha(d.fecha);
    if (d.contenido !== undefined) f.contenido = typeof d.contenido === "string" ? d.contenido : no("El contenido es un texto.");
    if (d.props !== undefined) {
      if (!esObjeto(d.props)) no("props es un objeto.");
      const vale = new Set(propsDe(tipo).filter((p) => !["enlace", "imagen"].includes(p.tipo)).map((p) => p.clave));
      for (const [k, v] of Object.entries(d.props)) {
        if (!vale.has(k) || k === "foto") no(`«${k.slice(0, 40)}» no es una propiedad que un bloque pueda escribir.`);
        if (v !== null && !["string", "number", "boolean"].includes(typeof v)) no(`«${k}» es un texto, un número o sí/no.`);
      }
      f.props = d.props;
    }
    if (!Object.keys(f).length) no("No hay nada que cambiar.");
    return f;
  };
  // Todo lo que escribe pasa por aquí: primero se revisa el pedido (hacer lo arma), después el permiso, y recién ahí se escribe.
  const escribir = (armar) => async (d) => {
    const consulta = await armar(d);
    if (escritos >= TOPE_POR_VEZ) no("El bloque ya escribió demasiado. Vuelve a abrir la página para seguir.");
    if (!(await puedeEscribir())) no("La persona no dejó que este bloque escriba.");
    escritos++;
    const { data, error } = await consulta();
    if (error) throw error;
    if (!data?.length) no("No se pudo: ya no está o cambió de lugar.");
    alEscribir();
    return data[0].id;
  };
  const miNodo = (q, id) => q.eq("id", id).eq("owner_id", datos.yo).is("compartido_en", null).select("id");
  const crear = (tipo) => escribir((d) => {
    const f = campos(tipo, d, { nuevo: true });
    const donde = d.carpeta === undefined ? datos.nodo.get(dondeVa(tipo) ?? carpeta) : nodoDe(d.carpeta);
    if (donde) privada(donde);
    const contiene = donde && datos.tipo.get(donde.tipos.clave)?.contiene;
    if (donde && !(contiene?.includes("*") || contiene?.includes(tipo))) no(`En «${donde.titulo}» no se puede guardar eso.`);
    const tipo_id = datos.tipo.get(tipo)?.id ?? no("Ese tipo no existe.");
    // Si ya había algo muy parecido, se crea igual y la web lo dice. Al bloque no se le cuenta: sería una forma de
    // preguntar por cosas que no puede leer.
    return async () => {
      if (donde) { // de nuevo contra la base: pudo compartirse hace un segundo
        const { data } = await db.from("nodos").select("id").eq("id", donde.id).eq("owner_id", datos.yo).is("compartido_en", null).eq("archivado", false);
        if (!data?.length) no("Esa carpeta ya no está o se compartió.");
      }
      const [igual] = parecidosEnLaWeb(datos, { tipo, titulo: f.titulo, fecha: f.fecha, padre_id: donde?.id });
      const r = await db.from("nodos").insert({ ...f, tipo_id, ...(donde && { padre_id: donde.id }) }).select("id");
      if (igual && !r.error && r.data?.length) alParecido(igual);
      return r;
    };
  });
  const cambiar = (tipo) => escribir((d) => {
    const n = nodoDe(d?.ref, tipo), f = campos(tipo, d?.datos);
    privada(n);
    return async () => {
      if (!f.props) return miNodo(db.from("nodos").update(f), n.id);
      // Las propiedades se guardan todas juntas: se leen de nuevo ahora (la pregunta pudo durar minutos) y se escribe solo si
      // nadie las cambió entremedio.
      const { data: [hoy] = [], error } = await db.from("nodos").select("props, actualizado_en").eq("id", n.id);
      if (error || !hoy) return { error, data: [] };
      const props = Object.fromEntries(Object.entries({ ...hoy.props, ...f.props }).filter(([, v]) => v !== null));
      return miNodo(db.from("nodos").update({ ...f, props }).eq("actualizado_en", hoy.actualizado_en), n.id);
    };
  });
  const archivar = (tipo) => escribir((d) => {
    const n = nodoDe(d?.ref, tipo);
    privada(n);
    return () => miNodo(db.from("nodos").update({ archivado: true }), n.id);
  });
  const anotar = (clase) => escribir((d) => {
    if (!esObjeto(d)) no("Faltan los datos.");
    soloEstas(d, ["ref", "otra", "valor", "unidad", "titulo", "fecha"]);
    const { ref, otra, ...resto } = d;
    if (algunaDireccion(resto)) no("Un bloque no puede escribir direcciones de internet, enlaces ni HTML.");
    const f = { clase };
    for (const [k, r] of [["nodo_id", ref], ["otro_id", otra]]) if (r !== undefined) { const n = nodoDe(r); privada(n); f[k] = n.id; }
    if (d.valor !== undefined) f.valor = Number.isFinite(d.valor) ? d.valor : no("El valor es un número.");
    if (d.unidad !== undefined) f.unidad = texto(d.unidad, 20, "La unidad");
    if (d.titulo !== undefined) f.titulo = texto(d.titulo, 300, "El título");
    if (d.fecha !== undefined) f.fecha = fecha(d.fecha) ?? no("Falta la fecha.");
    const tipoDe = (id) => datos.nodo.get(id)?.tipos.clave;
    const faltan = faltaEnRegistro(clase, tipoDe(f.nodo_id), tipoDe(f.otro_id));
    if (faltan.length) no(`A este ${clase} le falta ${faltan.map((x) => (x === "cuenta" ? "la cuenta (ref)" : "la categoría (otra)")).join(" y ")}.`);
    return () => { recienEscrito.set(clase, datos.registros); return db.from("registros").insert(f).select("id"); };
  });

  const HACER = { "leer:nodos": leerNodos, "leer:contenido": leerContenido, "leer:registros": leerRegistros,
    "crear:nodos": crear, "cambiar:nodos": cambiar, "archivar:nodos": archivar, "anotar:registros": anotar };
  const servicios = {};
  for (const p of manifiesto.permisos) {
    const [op, que, cual] = p.split(":"), f = HACER[`${op}:${que}`](cual);
    servicios[p] = esLectura(p) ? f : async (d) => { await f(d); return true; };
  }
  // Qué semana, mes o año se está mirando: no es un dato de nadie, va sin permiso.
  if (periodo) servicios["leer:periodo"] = async () => periodo();
  // El pronóstico de la ciudad de la web: no es un dato de nadie, va sin permiso.
  if (clima) servicios["leer:clima"] = async () => clima();
  // El día que se mira en la Dieta y las metas diarias: solo para quien ya puede leer las comidas.
  if (dieta && manifiesto.permisos.includes("leer:registros:comida")) servicios["leer:dieta"] = async () => dieta();
  // La semana que se mira: solo para quien ya puede leer los eventos y las tareas.
  if (semana && ["evento", "tarea"].every((t) => manifiesto.permisos.includes("leer:nodos:" + t))) servicios["leer:semana"] = async () => semana(refDe);
  // Lo de hoy por horas, con los mismos permisos que la semana.
  if (agenda && ["evento", "tarea"].every((t) => manifiesto.permisos.includes("leer:nodos:" + t))) servicios["leer:agenda"] = async () => agenda(refDe);
  // La lista del plan de hoy: tareas, hábitos y eventos, así que pide leerlos todos.
  if (plan && ["nodos:evento", "nodos:tarea", "nodos:habito", "registros:habito"].every((t) => manifiesto.permisos.includes("leer:" + t))) servicios["leer:plan"] = async () => plan(refDe);
  // La carpeta de la página. Sin permiso propio: solo trae los tipos que el bloque ya puede leer.
  if (productividad && ["tarea", "proyecto", "topico", "ramo", "area", "objetivo"].every((t) => manifiesto.permisos.includes("leer:nodos:" + t))) servicios["leer:productividad"] = async () => productividad(refDe);
  if (fecha) servicios["leer:fecha"] = async (d) => fecha(d);
  if (verCarpeta) servicios["leer:carpeta"] = async () => verCarpeta(manifiesto.permisos, refDe);
  // Las pestañas y subpáginas, solo para el selector de una página: es de la persona o de la web.
  if (verPaginas) servicios["leer:paginas"] = async () => verPaginas();
  for (const s of manifiesto.sitios) servicios["internet:" + s] = async () => internet(s);
  return { cosaDe: (ref) => (datos.nodo.has(ids.get(ref)) ? ids.get(ref) : null), registroDe: (ref) => idsDeRegistros.get(ref) ?? null, permisos: Object.keys(servicios), servicios };
}

/**
 * Los datos de internet de un bloque. La web baja TODOS sus sitios al empezar y después cada 15 minutos, pida lo que
 * pida el bloque: si él eligiera cuál o cuándo, esa elección ya sería una forma de mandar datos afuera.
 * Solo direcciones fijas y aceptadas, sin cookies ni de dónde viene, sin seguir redirecciones y con topes.
 */
export const CADA = 15 * 60_000, PESO = 500_000, ESPERA = 10_000;
export function crearInternet({ pedir = fetch, ahora = Date.now } = {}) {
  const bajados = new Map(); // de todas las tarjetas: volver a abrir un bloque no vuelve a pedir
  async function bajar(sitio) {
    const antes = bajados.get(sitio);
    if (antes && ahora() - antes.pedido < CADA) return antes.listo;
    const d = { pedido: ahora(), valor: antes?.valor, error: null };
    bajados.set(sitio, d);
    d.listo = (async () => {
      const corte = new AbortController(), reloj = setTimeout(() => corte.abort(), ESPERA);
      try {
        const r = await pedir(sitio, { method: "GET", mode: "cors", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer", cache: "no-store", signal: corte.signal });
        if (!r.ok) throw new Error("respondió " + r.status);
        const lector = r.body.getReader(), trozos = [];
        for (let n = 0; ;) {
          const { done, value } = await lector.read();
          if (done) break;
          if ((n += value.length) > PESO) { corte.abort(); throw new Error("pesa demasiado"); }
          trozos.push(value);
        }
        d.valor = { texto: await new Blob(trozos).text(), cuando: new Date(ahora()).toISOString() };
      } catch (e) { d.error = String(e?.message ?? e).slice(0, 100); } finally { clearTimeout(reloj); }
    })();
    return d.listo;
  }
  return {
    bajarTodos: (sitios) => Promise.all(sitios.map(bajar)),
    async ultimo(sitio) {
      await bajados.get(sitio)?.listo;
      return bajados.get(sitio)?.valor ?? no("No se pudo leer ese sitio. Puede que no deje que otras páginas lo lean.");
    },
  };
}
