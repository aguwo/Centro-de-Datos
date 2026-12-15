// Paso 281: el Historial en la web. Todo lo que cambió en el centro (SQL 0049), quién lo hizo y por dónde, agrupado
// por día, con filtros y «Deshacer» en cada cambio. También la sección «Historial» de la ficha de una cosa.
// Lo que se entiende de cada cambio (verbo, qué cambió, quién) está en historial-datos.js, que tiene sus pruebas.
import { el, db, datos, avisar, avisarError, ocupado, flotante, irA, nombreDe, recargar } from "./base.js";
import { icono } from "./dibujos.js";
import { cerrarFicha } from "./ficha.js";
import {
  ICONO_DE_ACCION, describir, queCambio, frase, nombreDeQuien, sePuedeNombrar, limpiarNombre, sesionDelToken,
  agruparPorDia, horaDe, categoriaDe, resultadoDeDeshacer,
  sesionDeTrabajo, paraDeshacer, conflictosReales, borradoConClave, sinLoQueChoca, resumenDeGrupo, nombreDeGrupo, MAXIMO_GRUPO,
} from "./historial-datos.js";

const POR_VEZ = 100;
const COLUMNAS = "id, autor_id, quien, canal, conversacion, tanda, cuando, tabla, fila, nodo_id, otro_id, titulo, accion, antes, despues, tapados, deshace";

// Los nombres que le pusiste a cada quién (historial_nombres) y tu sesión de ahora: se leen una vez y se comparten.
let nombres = new Map(), miSesion = null, nombresListos = null;
function leerNombres(otraVez = false) {
  if (nombresListos && !otraVez) return nombresListos;
  nombresListos = (async () => {
    const [{ data }, { data: { session } }] = await Promise.all([db.from("historial_nombres").select("quien, nombre"), db.auth.getSession()]);
    nombres = new Map((data ?? []).map((f) => [f.quien, f.nombre]));
    miSesion = session ? sesionDelToken(session.access_token) : null;
    datos.nombresQuien = nombres; // paso 283: la ficha y la Tabla los ven sin recargar
  })();
  return nombresListos;
}
// Al salir de la cuenta se olvida lo de esa cuenta (sus nombres, su sesión y lo leído para las fichas).
export function olvidarHistorial() { nombres = new Map(); miSesion = null; nombresListos = null; enFicha.clear(); creadaEn.clear(); }
const quienEs = (e) => nombreDeQuien(e, { nombres, miSesion, yo: datos.yo, nombreDe });
const tituloDe = (id) => datos.nodo.get(id)?.titulo ?? null;
const tipoPorId = (id) => datos.tipos.find((t) => t.id === id)?.clave ?? null;
const claveDeNodo = (id) => datos.nodo.get(id)?.tipos?.clave ?? null;

// Le pone (o le quita) nombre a un quién: «Mi PC», «Claude del celular». Después avisa para redibujar.
function ponerNombre(e, alTerminar) {
  const actual = nombres.get(e.quien) ?? "";
  const campo = el("input", { type: "text", value: actual, maxLength: 60, placeholder: "Ej. Claude del celular", ariaLabel: "Nombre" });
  const guardar = el("button", { type: "submit", className: "principal", textContent: "Guardar" });
  const quitar = actual ? el("button", { type: "button", textContent: "Quitar nombre", onclick: () => ocupado(quitar, async () => {
    const { error } = await db.from("historial_nombres").delete().eq("quien", e.quien);
    if (error) return avisarError("No se pudo quitar el nombre: " + error.message);
    await leerNombres(true); d.close(); alTerminar();
  }) }) : "";
  const form = el("form", { className: "historial-nombre", onsubmit: (ev) => { ev.preventDefault(); ocupado(guardar, async () => {
    const nombre = limpiarNombre(campo.value);
    if (!nombre) return avisar("Escribe un nombre de 1 a 60 letras.");
    const { error } = await db.from("historial_nombres").upsert({ quien: e.quien, nombre }, { onConflict: "owner_id,quien" });
    if (error) return avisarError("No se pudo guardar el nombre: " + error.message);
    await leerNombres(true); d.close(); alTerminar();
  }); } },
    el("p", { className: "vacio", textContent: "Así lo vas a ver en todo el historial, en vez del código." }),
    campo, el("div", { className: "botones" }, quitar, guardar));
  const d = flotante("Ponerle nombre", form);
  campo.select();
}

// Lee todas las entradas (no archivadas) que cumplen filtro(q), de a 1000 (el tope de la API). Para en MAXIMO_GRUPO + 1
// y lo dice (truncado), para no cortar un grupo sin avisar.
async function leerTodas(filtro) {
  const todas = [];
  for (;;) {
    let q = filtro(db.from("historial").select(COLUMNAS).eq("archivado", false)).order("id", { ascending: true }).limit(1000);
    if (todas.length) q = q.gt("id", todas.at(-1).id);
    const { data, error } = await q;
    if (error) throw error;
    todas.push(...data);
    if (todas.length > MAXIMO_GRUPO) return { todas, truncado: true };
    if (data.length < 1000) return { todas, truncado: false };
  }
}
// Los cambios que deshicieron a estas entradas, y los que deshicieron a esos (un «rehacer»), en cadena. De a 200 ids,
// para no hacer una dirección larguísima.
async function leerDeshaces(entradas) {
  const vistos = new Set(entradas.map((e) => e.id)), todos = [];
  let buscar = [...vistos];
  for (let vuelta = 0; buscar.length && vuelta < 10; vuelta++) {
    const nuevos = [];
    for (let i = 0; i < buscar.length; i += 200) {
      const { data, error } = await db.from("historial").select("id, deshace").in("deshace", buscar.slice(i, i + 200));
      if (error) throw error;
      for (const f of data) if (!vistos.has(f.id)) { vistos.add(f.id); todos.push(f); nuevos.push(f.id); }
    }
    buscar = nuevos;
  }
  if (buscar.length) throw new Error("hay una cadena de deshacer y rehacer demasiado larga; deshaz por partes");
  return todos;
}
// Las entradas de un grupo: la conversación, la tanda o la sesión de trabajo de e (mismo quién, en el día alrededor).
// propios: todo lo del grupo y lo que lo deshizo, que no cuenta como «alguien lo cambió después».
async function leerGrupo(g, e) {
  let r;
  if (g.conversacion) r = await leerTodas((q) => q.eq("conversacion", g.conversacion));
  else if (g.tanda) r = await leerTodas((q) => q.eq("tanda", g.tanda));
  else {
    const t = new Date(e.cuando).getTime(), dia = 24 * 3600000;
    r = await leerTodas((q) => q.eq("quien", e.quien)
      .gte("cuando", new Date(t - dia).toISOString()).lte("cuando", new Date(t + dia).toISOString()));
    if (!r.truncado) r.todas = sesionDeTrabajo(r.todas, e);
  }
  if (r.truncado || r.todas.length > MAXIMO_GRUPO) return { demasiados: true };
  const deshaces = await leerDeshaces(r.todas);
  return { entradas: paraDeshacer(r.todas, deshaces), propios: new Set([...r.todas, ...deshaces].map((x) => x.id)) };
}

// Pregunta y deshace un cambio. Si alguien lo cambió después, lo muestra y deja «Deshacer igual» (o el resto, en un
// grupo). Desde la misma ventana se puede deshacer en grupo: toda la conversación, toda la acción o la sesión de trabajo.
function deshacer(e, alTerminar) {
  let ids = [e.id], lista = [e], propios = new Set();
  const correr = (boton, forzar, cuales = ids) => ocupado(boton, async () => {
    let { data, error } = await db.rpc("deshacer", { ids: cuales, forzar });
    if (error) return avisarError("No se pudo deshacer: " + error.message);
    let r = resultadoDeDeshacer(data), extra = "";
    if (!r.ok && r.conflicto) {
      const reales = conflictosReales(r.conflictos, propios);
      if (reales.length) return mostrarConflicto(await completar(reales));
      // Solo «chocan» cambios del mismo grupo (lo ya deshecho o sus deshacer): se fuerza, pero sin devolver borrados
      // con claves tapadas (eso solo con «Deshacer igual»).
      const porId = new Map(lista.map((x) => [x.id, x]));
      const conClave = cuales.filter((id) => porId.get(id) && borradoConClave(porId.get(id)));
      const seguros = cuales.filter((id) => !conClave.includes(id));
      if (conClave.length) extra = ` ${conClave.length === 1 ? "Una cosa borrada tenía claves y no se devolvió." : `${conClave.length} cosas borradas tenían claves y no se devolvieron.`}`;
      ({ data, error } = seguros.length ? await db.rpc("deshacer", { ids: seguros, forzar: true }) : { data: { ok: true, deshechos: 0 }, error: null });
      if (error) return avisarError("No se pudo deshacer: " + error.message);
      r = resultadoDeDeshacer(data);
    }
    d.close();
    avisar(r.texto + extra);
    await recargar();
    alTerminar();
  });
  const cancelar = () => el("button", { type: "button", textContent: "Cancelar", onclick: () => d.close() });
  const si = el("button", { type: "button", className: "principal", textContent: "Deshacer", onclick: () => correr(si, false) });
  const grupos = el("div", { className: "historial-grupos" });
  const zona = el("div", { className: "historial-confirmar" },
    el("p", { textContent: frase(e, tituloDe) }),
    el("p", { className: "vacio", textContent: `${quienEs(e)} · ${new Date(e.cuando).toLocaleString("es-CL", { dateStyle: "medium", timeStyle: "short" })}${e.conversacion ? ` · en «${e.conversacion}»` : ""}` }),
    grupos,
    el("div", { className: "botones" }, cancelar(), si));
  const d = flotante("¿Deshacer este cambio?", zona);

  // Las otras opciones: en grupo. La de la acción sale solo si la acción tocó más de una cosa.
  const opcion = (g) => {
    const b = el("button", { type: "button", className: "historial-grupo", textContent: `Deshacer ${nombreDeGrupo(g)}…`, onclick: () => ocupado(b, () => verGrupo(g)) });
    return b;
  };
  if (e.conversacion) grupos.append(opcion({ conversacion: e.conversacion }));
  else if (/^(sesion|cliente):/.test(e.quien ?? "")) grupos.append(opcion({ sesion: quienEs(e) }));
  if (e.tanda != null) db.from("historial").select("id", { count: "exact", head: true }).eq("tanda", e.tanda).eq("archivado", false)
    .then(({ count, error }) => { if (!error && count > 1) grupos.prepend(opcion({ tanda: e.tanda })); }).catch(() => {});
  // Al cambiar lo que muestra la ventana, el foco va al título (si no, se pierde con el botón que se borró).
  const titulo = d.querySelector("h3");
  titulo.tabIndex = -1;
  const mostrar = (...hijos) => { zona.replaceChildren(...hijos); titulo.focus(); };

  // Muestra la lista del grupo antes de deshacer, con cuántos cambios y en cuántas cosas.
  async function verGrupo(g) {
    let r;
    try { r = await leerGrupo(g, e); } catch (err) { return avisarError("No se pudo leer el grupo: " + (err?.message ?? err)); }
    if (r.demasiados) return avisar(`Son más de ${MAXIMO_GRUPO} cambios: deshazlos por partes (filtra por fecha).`);
    lista = r.entradas; ids = lista.map((x) => x.id); propios = r.propios;
    titulo.textContent = `¿Deshacer ${nombreDeGrupo(g)}?`;
    if (!ids.length) {
      return mostrar(el("p", { textContent: "Todo eso ya estaba deshecho." }), el("div", { className: "botones" }, cancelar()));
    }
    const todo = el("button", { type: "button", className: "principal", textContent: `Deshacer ${resumenDeGrupo(lista)}`, onclick: () => correr(todo, false) });
    mostrar(
      el("p", { textContent: `Se va a deshacer esto (${resumenDeGrupo(lista)}), del más nuevo al más viejo:` }),
      listaDe(lista),
      el("div", { className: "botones" }, cancelar(), todo));
  }
  // Una lista corta (50 y «y N más»), que se puede recorrer con el teclado si hay que desplazarla.
  const listaDe = (xs, texto = (x) => `${frase(x, tituloDe)} · ${horaDe(x.cuando)}`, nombre = "Lo que se va a deshacer") =>
    el("ul", { className: "historial-conflictos historial-grupo-lista", tabIndex: 0, ariaLabel: nombre },
      ...xs.slice(0, 50).map((x) => el("li", { textContent: texto(x) })),
      ...(xs.length > 50 ? [el("li", { textContent: `y ${xs.length - 50} más` })] : []));

  // deshacer no devuelve el canal ni la cuenta de cada conflicto: se leen, para decir bien quién fue.
  async function completar(conflictos) {
    const ids = conflictos.map((c) => c.id), por = new Map();
    for (let i = 0; i < ids.length; i += 200) {
      const { data, error } = await db.from("historial").select("id, autor_id, quien, canal").in("id", ids.slice(i, i + 200));
      if (error) break; // sin esto se muestra igual, con lo que trajo deshacer
      for (const f of data) por.set(f.id, f);
    }
    return { conflictos: conflictos.map((c) => ({ ...c, ...por.get(c.id) })) };
  }
  function mostrarConflicto(r) {
    const igual = el("button", { type: "button", className: "peligro", textContent: "Deshacer igual", onclick: () => correr(igual, true) });
    // En un grupo: deshacer solo lo que nadie tocó después, sin pisar lo de los demás.
    const resto = ids.length > 1 ? sinLoQueChoca(lista, r.conflictos) : [];
    const sinChoque = resto.length ? el("button", { type: "button", className: "principal", textContent: `Deshacer solo el resto (${resumenDeGrupo(resto)})`,
      onclick: () => correr(sinChoque, false, resto.map((x) => x.id)) }) : "";
    mostrar(
      el("p", { textContent: ids.length > 1
        ? "Alguien cambió algunas de estas cosas después. Puedes deshacer solo lo demás, o todo igual (se pierde lo que cambiaron):"
        : "Alguien cambió esto después. Si lo deshaces igual, se pierde lo que cambió:" }),
      listaDe(r.conflictos, (c) => `${quienEs(c)} ${describir(c, tituloDe).verbo} «${c.titulo ?? "algo"}» · ${horaDe(c.cuando)}`, "Lo que cambiaron después"),
      el("div", { className: "botones" }, cancelar(), igual, sinChoque));
  }
}

// Una fila: ícono, «Quién verbo «cosa»», la hora y, debajo, qué cambió. «Deshacer» al pasar por encima (siempre en el celular).
function fila(e, { alCambiar, conDia = false, enFicha = false }) {
  const d = describir(e, tituloDe), cambios = queCambio(e);
  const quien = sePuedeNombrar(e, datos.yo)
    ? el("button", { type: "button", className: "historial-quien", textContent: quienEs(e), title: "Ponerle nombre", onclick: () => ponerNombre(e, alCambiar) })
    : el("span", { className: "historial-quien", textContent: quienEs(e) });
  const objeto = !enFicha && datos.nodo.has(e.nodo_id) && e.tabla !== "disposiciones"
    ? el("button", { type: "button", className: "historial-cosa", textContent: `«${d.objeto}»`, onclick: () => irA("historial", { nodo: e.nodo_id }) })
    : el("span", { className: "historial-cosa", textContent: `«${d.objeto}»` });
  const detalle = [...cambios.slice(0, 3), ...(cambios.length > 3 ? [`y ${cambios.length - 3} más`] : []),
    ...(e.conversacion ? [`en «${e.conversacion}»`] : [])].join(" · ");
  const cuando = conDia ? new Date(e.cuando).toLocaleDateString("es-CL", { day: "numeric", month: "short" }).replace(".", "") + " " + horaDe(e.cuando) : horaDe(e.cuando);
  return el("li", { className: "historial-fila" },
    el("span", { className: "historial-icono" }, icono(ICONO_DE_ACCION[e.accion] ?? "reloj")),
    el("div", { className: "historial-texto" },
      el("p", {}, quien, ` ${d.verbo} `, objeto, d.con ? ` con «${d.con}»` : ""),
      detalle ? el("small", { textContent: detalle }) : ""),
    el("time", { className: "historial-hora", dateTime: e.cuando, textContent: cuando }),
    el("button", { type: "button", className: "historial-deshacer", textContent: "Deshacer", ariaLabel: "Deshacer: " + frase(e, tituloDe), onclick: () => deshacer(e, alCambiar) }));
}

// La vista Historial (widget «historial»). ctx.nodo = solo lo de una cosa (viene de «Ver todo» en su ficha).
export function historial(v, ctx) {
  let entradas = [], hayMas = false, leyendo = 0, pendiente = false, espera = null, nodoMostrado;
  const quienes = el("select", { ariaLabel: "Quién", onchange: () => cargar() }, el("option", { value: "", textContent: "Todos" }));
  const desde = el("input", { type: "date", ariaLabel: "Desde", onchange: () => cargar() });
  const hasta = el("input", { type: "date", ariaLabel: "Hasta", onchange: () => cargar() });
  let buscando = 0;
  const tipo = el("select", { ariaLabel: "Categoría", onchange: () => { buscando = 0; dibujar(); } }, el("option", { value: "", textContent: "Todo" }));
  const chip = el("span", { className: "historial-chip" });
  const etiqueta = (texto, control) => el("label", {}, el("span", { textContent: texto }), control);
  const filtros = el("div", { className: "historial-filtros" }, etiqueta("Quién", quienes), etiqueta("Desde", desde), etiqueta("Hasta", hasta), etiqueta("Categoría", tipo), chip);
  const lista = el("div", { className: "historial-lista" });
  lista.setAttribute("aria-live", "polite");
  const mas = el("button", { type: "button", className: "historial-mas", textContent: "Cargar más", onclick: () => ocupado(mas, () => cargar(true)) });
  v.append(el("p", { className: "historial-cabeza", textContent: "Todo lo que cambió en tu centro, quién lo hizo y desde dónde." }), filtros, lista, mas);

  // cargar(): desde el más nuevo; cargar(true): los que siguen; cargar("nuevos"): solo los que llegaron (sin perder lo cargado).
  async function cargar(seguir = false) {
    if (seguir === "nuevos" && !entradas.length) seguir = false;
    if (!seguir) buscando = 0;
    const vez = ++leyendo;
    await leerNombres();
    let q = db.from("historial").select(COLUMNAS).eq("archivado", false).order("id", { ascending: false }).limit(POR_VEZ + 1);
    if (quienes.value) q = q.eq("quien", quienes.value);
    if (desde.value) q = q.gte("cuando", new Date(desde.value + "T00:00").toISOString());
    if (hasta.value) { const h = new Date(hasta.value + "T00:00"); h.setDate(h.getDate() + 1); q = q.lt("cuando", h.toISOString()); }
    if (ctx.nodo) q = q.or(`nodo_id.eq.${ctx.nodo},otro_id.eq.${ctx.nodo}`);
    if (seguir === "nuevos") q = q.gt("id", entradas[0].id);
    else if (seguir && entradas.length) q = q.lt("id", entradas.at(-1).id);
    const { data, error } = await q;
    if (vez !== leyendo) return;
    if (error) { lista.replaceChildren(el("p", { className: "nada-seccion", textContent: "No se pudo leer el historial: " + error.message })); return; }
    if (seguir === "nuevos") {
      if (data.length > POR_VEZ) return cargar(); // llegaron muchos: se empieza de nuevo
      entradas = [...data, ...entradas];
    } else {
      hayMas = data.length > POR_VEZ;
      entradas = seguir ? [...entradas, ...data.slice(0, POR_VEZ)] : data.slice(0, POR_VEZ);
    }
    llenarQuienes();
    dibujar();
  }

  // Quién: los que aparecen en lo cargado, más los que tienen nombre (para poder filtrar por ellos aunque no estén).
  function llenarQuienes() {
    const elegido = quienes.value, vistos = new Map();
    for (const e of entradas) if (e.quien && !vistos.has(e.quien)) vistos.set(e.quien, quienEs(e));
    for (const [q, n] of nombres) if (!vistos.has(q)) vistos.set(q, n);
    if (elegido && !vistos.has(elegido)) vistos.set(elegido, nombres.get(elegido) ?? elegido);
    quienes.replaceChildren(el("option", { value: "", textContent: "Todos" }),
      ...[...vistos].sort((a, b) => a[1].localeCompare(b[1], "es")).map(([q, n]) => el("option", { value: q, textContent: n })));
    quienes.value = elegido;
    const t = tipo.value;
    tipo.replaceChildren(el("option", { value: "", textContent: "Todo" }), ...datos.tipos.map((x) => el("option", { value: x.clave, textContent: x.nombre })));
    tipo.value = t;
  }

  function dibujar() {
    chip.replaceChildren(...(ctx.nodo ? [`Solo «${tituloDe(ctx.nodo) ?? "esta cosa"}»`,
      el("button", { type: "button", textContent: "×", ariaLabel: "Ver todo el historial", onclick: () => ctx.cambiar({ nodo: null }) })] : []));
    chip.hidden = !ctx.nodo;
    const salen = tipo.value ? entradas.filter((e) => categoriaDe(e, tipoPorId, claveDeNodo) === tipo.value) : entradas;
    mas.hidden = !hayMas;
    // La categoría se filtra aquí: si en lo cargado no hay de esa, se traen más solos (hasta 5 veces, 500 cambios).
    if (tipo.value && salen.length < 10 && hayMas && buscando < 5) { buscando++; cargar(true); }
    if (!salen.length) {
      const filtrado = quienes.value || desde.value || hasta.value || tipo.value || ctx.nodo;
      return lista.replaceChildren(el("p", { className: filtrado ? "vacio" : "vacio entero", textContent: filtrado ? "Nada con estos filtros." : "Todavía no hay cambios. Lo que crees o edites va a aparecer aquí." }));
    }
    lista.replaceChildren(...agruparPorDia(salen).map(({ dia, entradas: del }) => el("section", { className: "historial-dia" },
      el("h3", { textContent: dia }), el("ol", {}, ...del.map((e) => fila(e, { alCambiar: () => cargar() }))))));
  }

  // Se redibuja cuando cambian los datos o el contexto: si cambió la cosa elegida, o llegaron datos, se vuelve a leer
  // (con una pausa, para no leer diez veces seguidas). Si no se ve, espera a que se vea.
  return () => {
    const cambioNodo = nodoMostrado !== ctx.nodo;
    nodoMostrado = ctx.nodo;
    if (!v.isConnected || !v.checkVisibility()) { pendiente = true; if (!cambioNodo) return; }
    clearTimeout(espera);
    if (cambioNodo || pendiente || !entradas.length) { pendiente = false; return cargar(); }
    espera = setTimeout(() => cargar("nuevos"), 400);
  };
}

// Paso 283: en qué conversación se creó una cosa (si se supo). No cambia: se lee una vez por id.
const creadaEn = new Map(); // id -> promesa de la conversación (o null)
export function conversacionDeCreacion(id) {
  if (!creadaEn.has(id)) {
    const p = db.from("historial").select("conversacion").eq("tabla", "nodos").eq("accion", "crear").eq("nodo_id", id).limit(1)
      .then(({ data, error }) => { if (error) throw error; return data?.[0]?.conversacion ?? null; });
    p.catch(() => creadaEn.delete(id)); // con error, la próxima vez se intenta de nuevo
    creadaEn.set(id, p);
  }
  return creadaEn.get(id);
}

// La sección «Historial» de la ficha: los últimos 10 cambios de esa cosa y «Ver todo». La ficha se redibuja seguido,
// así que se guarda lo leído por id y se vuelve a leer solo si cambió la cosa (actualizado_en).
const enFicha = new Map(); // id -> { marca, entradas, leyendo }
export function seccionHistorial(n) {
  const caja = el("div", { className: "historial-ficha" });
  // Cada recarga de datos (escribiste algo, o llegó un cambio de otro lado) trae un datos.todos nuevo: se vuelve a leer.
  const marca = datos.todos;
  let g = enFicha.get(n.id);
  if (!g || g.marca !== marca) {
    g = { marca, entradas: null, leyendo: null };
    enFicha.set(n.id, g);
  }
  const pintar = () => {
    if (!g.entradas) return caja.replaceChildren(el("small", { className: "vacio", textContent: "Leyendo…" }));
    if (!g.entradas.length) return caja.replaceChildren(el("small", { className: "vacio", textContent: "Sin cambios anotados todavía." }));
    caja.replaceChildren(el("ol", { className: "historial-lista" }, ...g.entradas.map((e) => fila(e, { conDia: true, enFicha: true, alCambiar: () => { enFicha.delete(n.id); } }))),
      el("button", { type: "button", className: "historial-mas", textContent: "Ver todo", onclick: () => { cerrarFicha(); irA("historial", { nodo: n.id }); } }));
  };
  g.leyendo ??= (async () => {
    await leerNombres();
    const { data, error } = await db.from("historial").select(COLUMNAS).eq("archivado", false).or(`nodo_id.eq.${n.id},otro_id.eq.${n.id}`)
      .order("id", { ascending: false }).limit(10);
    if (error) throw error;
    g.entradas = data;
  })();
  g.leyendo.then(pintar, (e) => {
    if (enFicha.get(n.id) === g) enFicha.delete(n.id); // la próxima vez se intenta de nuevo
    caja.replaceChildren(el("small", { className: "vacio", textContent: "No se pudo leer el historial: " + (e?.message ?? e) }));
  });
  pintar();
  return el("div", {}, el("h3", { textContent: "Historial" }), caja);
}
