// La galería de páginas («Agregar página»), igual al boceto que aprobó Agustín el 29-dic: se abre desde la barra, con clic
// derecho en una página y en el buscador. Hay tres formas de agregar: arrastrar la tarjeta a la barra (la página completa),
// tocarla para verla grande y elegir qué bloques traer, y «Página en blanco». Todo se ve con tus datos y sin poder escribir.
// Agregar crea una carpeta con copias tuyas de sus bloques; si ya la tenías, vuelve la misma.
import { el, db, datos, avisar, flotante, ocupado, recargar, sinTildes } from "./base.js";
import { motor, firmaDe, PROGRAMADOS } from "./programados.js";
import { fuenteDeMuestra } from "./selector-paginas.js";
import { serviciosDelBoceto } from "./boceto.js";
import { anchoEn } from "./grilla.js";
import { bloques, misBloques, archivarBloque, recargarBloques, yaPuesto, pendientesDe } from "./bloques-datos.js";
import { copiar, codigoDe } from "./galeria-bloques.js";
import { GALERIA, manifiestoDe } from "./galeria-datos.js";
import { origenDe } from "./galeria-mejoras.js";
import { guardarPagina, abrirPagina, esPagina } from "./pagina.js";
import { icono } from "./dibujos.js";
import { hacerLlevable, galeriaConDedo, volverATarjeta } from "./mover-paginas.js";
import { PAGINAS, PROPIO, bloquesDe, conSolo, vistaDePagina, nombreLibre } from "./galeria-paginas-datos.js";
import { llaveDeGaleria, carpetaMarcada, sinMarcar, sumarBloques, loQueReconoce } from "./conexion-pagina.js";
import { SELECTOR, esProgramado, limpiarQuitados, llaveDeQuitados } from "./vista-carpeta.js";
import { TOPES } from "./receta.js";
import { PARTES } from "./subpaginas.js";

const guardarFila = async (apartado, columnas) => { const { error } = await db.from("disposiciones").upsert({ apartado, columnas }, { onConflict: "owner_id,apartado" }); if (error) throw new Error(error.message); };
const APAGADOS = "Tus bloques programados están apagados: enciéndelos antes de agregar una página.";
const NO_CABEN = "No caben: llegarías a más de 200 bloques programados."; // el tope de la base cuenta también los archivados

// Tu carpeta de esta página, si ya la agregaste alguna vez: { id, titulo, archivado, marcada }, o null. Se lee de la base,
// porque pudo agregarse recién en otro aparato.
async function laQueHay(p) {
  const fila = await db.from("disposiciones").select("columnas").eq("apartado", llaveDeGaleria(p.id)).maybeSingle();
  if (fila.error) throw new Error(fila.error.message);
  for (const id of [carpetaMarcada(fila.data?.columnas), sinMarcar(p, datos)]) {
    if (!id) continue;
    const { data, error } = await db.from("nodos").select("id, titulo, archivado").eq("id", id).eq("owner_id", datos.yo).maybeSingle();
    if (error) throw new Error(error.message);
    if (data) return { ...data, marcada: !!fila.data && carpetaMarcada(fila.data.columnas) === id };
  }
  return null;
}
// Sus bloques (también los que esperan al final a que se guarde la página), por el de la galería del que salieron: { puestos, quitados } (id de la galería -> id de tu copia).
async function losDe(carpeta, vista, quitados) {
  await recargarBloques(); // pudieron crearse recién en otro aparato
  const cuales = async (ids) => {
    const m = new Map();
    for (const id of ids) {
      if (!misBloques().some((b) => b.id === id)) continue;
      const o = await origenDe(id);
      if (o && !m.has(o)) m.set(o, id);
    }
    return m;
  };
  const ids = (xs) => xs.filter(esProgramado).map((s) => s.programado);
  return { puestos: await cuales([...ids(vista), ...pendientesDe(carpeta).map((b) => b.id)]), quitados: await cuales(ids(limpiarQuitados(quitados).map((x) => x.s))) };
}
// Su vista (la suya o, si no tiene, la que usas en todas las carpetas de su categoría), lo quitado y si la vista es suya.
async function filasDe(carpeta) {
  const llaves = ["carpeta:" + carpeta, "tipo:area", llaveDeQuitados(carpeta)];
  const { data, error } = await db.from("disposiciones").select("apartado, columnas").in("apartado", llaves);
  if (error) throw new Error(error.message);
  const [suya, deTodas, quitados] = llaves.map((k) => data.find((f) => f.apartado === k)?.columnas);
  return { vista: suya ?? deTodas ?? [], quitados: quitados ?? [], propia: !!suya };
}

// Ya la tenías: vuelve la misma, con lo que guardaste y como la dejaste. Se suman solo los bloques elegidos que le falten, y
// los que habías quitado vuelven tal como estaban. Si algo falla se deshace solo lo de este intento: nada tuyo se archiva.
async function volverAPoner(p, hay) {
  const { vista, quitados } = await filasDe(hay.id), suyos = await losDe(hay.id, vista, quitados);
  const faltan = p.bloques.filter(([id]) => !suyos.puestos.has(id)), nuevos = faltan.filter(([id]) => !suyos.quitados.has(id));
  if (misBloques().length + nuevos.length > 200) throw new Error(NO_CABEN);
  if (vista.filter((s) => s?.programado !== SELECTOR).length + pendientesDe(hay.id).length + faltan.length + (vista.length ? 0 : 1) > TOPES.bloques) throw new Error(`No caben: una página lleva hasta ${TOPES.bloques} bloques.`);
  const copias = [], recuperados = [], secciones = [];
  let sinAceptar = false, guardada = false, eraPropia = false;
  try {
    const medidas = PAGINAS.find((x) => x.id === p.id).bloques; // las suyas: conSolo las ajusta a lo elegido, no a lo que ya hay
    for (const [id, ancho, alto, parte] of medidas.filter(([id]) => faltan.some((f) => f[0] === id))) {
      let suyo = suyos.quitados.get(id);
      if (!suyo) {
        const c = await copiar(GALERIA.find((b) => b.id === id), null, { usados: copias.map((x) => x.nombre) });
        copias.push(c); suyo = c.id; sinAceptar ||= !c.aceptada;
      } else if (bloques.todos.get(suyo)?.archivado) {
        if (!(await archivarBloque(suyo, false))) throw new Error("No se pudo recuperar un bloque de esa página.");
        recuperados.push(suyo);
      }
      secciones.push({ programado: suyo, ancho, alto, ...(parte && { parte }) });
    }
    if (secciones.length) {
      const ahora = await filasDe(hay.id); // de nuevo: pudo cambiar mientras se copiaban
      eraPropia = ahora.propia; guardada = true;
      await guardarFila("carpeta:" + hay.id, sumarBloques(ahora.vista, secciones, PROPIO));
    }
    if (hay.archivado) { const { error } = await db.from("nodos").update({ archivado: false }).eq("id", hay.id); if (error) throw new Error(error.message); }
    if (!hay.marcada) await guardarFila(llaveDeGaleria(p.id), [{ carpeta: hay.id }]);
    await recargar();
    if (!esPagina(hay.id) && !(await guardarPagina(hay.id))) throw new Error("No se pudo dejar en la barra.");
  } catch (x) {
    let mal = false;
    if (guardada) try { // solo se sacan los de este intento: lo que se haya movido mientras tanto se queda
      if (eraPropia) await guardarFila("carpeta:" + hay.id, (await filasDe(hay.id)).vista.filter((s) => !secciones.some((x) => x.programado === s.programado)));
      else mal = !!(await db.from("disposiciones").delete().eq("apartado", "carpeta:" + hay.id)).error;
    } catch { mal = true; }
    if (hay.archivado) mal = !!(await db.from("nodos").update({ archivado: true }).eq("id", hay.id)).error || mal;
    // Si la vista no se pudo devolver, sus bloques se quedan: archivarlos dejaría huecos en ella.
    if (!mal) await Promise.all([...copias.map((c) => c.id), ...recuperados].map((id) => archivarBloque(id, true)));
    await recargar();
    if (mal) throw new Error(`${x.message} · Quedó a medias: revisa la página «${hay.titulo}».`);
    throw x;
  }
  await recargarBloques();
  return { carpeta: hay.id, titulo: hay.titulo, sinAceptar, volvio: true };
}

// Primero todo lo que puede fallar sin escribir (los códigos); la fila de la página va al final, así una a medias nunca sale
// en la barra. Si algo falla, lo creado se archiva (se puede recuperar).
// alSaber(id): ya se sabe qué carpeta es. comoEstaba: si la habías quitado, vuelve sin reponer los bloques que le sacaste.
async function agregar(p, { alSaber, comoEstaba } = {}) {
  const hay = await laQueHay(p);
  if (hay) { alSaber?.(hay.id); return volverAPoner(comoEstaba ? conSolo(p, []) : p, hay); }
  if (misBloques().length + p.bloques.length > 200) throw new Error(NO_CABEN);
  const suyos = bloquesDe(p), codigos = await Promise.all(suyos.map(codigoDe));
  const tipo = datos.tipo.get("area");
  if (!tipo) throw new Error("No se pudo: falta el tipo de carpeta.");
  const titulo = nombreLibre(p.nombre, datos.nodos.map((n) => n.titulo));
  const { data, error } = await db.from("nodos").insert({ tipo_id: tipo.id, titulo, props: { icono: p.icono } }).select("id").single();
  if (error) throw new Error(error.message);
  const carpeta = data.id, copias = [];
  alSaber?.(carpeta);
  try {
    for (const [i, b] of suyos.entries()) copias.push(await copiar(b, carpeta, { codigo: codigos[i], usados: copias.map((c) => c.nombre) }));
    const ids = copias.map((c) => c.id);
    await guardarFila("carpeta:" + carpeta, vistaDePagina(p, ids));
    await guardarFila(llaveDeGaleria(p.id), [{ carpeta }]);
    await recargar(); // entero: trae la carpeta y su vista
    if (!(await guardarPagina(carpeta))) throw new Error("No se pudo dejar en la barra.");
    await Promise.all(ids.map((id) => yaPuesto(id, carpeta)));
  } catch (x) {
    const hechos = await Promise.all(copias.map((c) => archivarBloque(c.id, true)));
    const filas = await db.from("disposiciones").delete().in("apartado", ["pagina:" + carpeta, "carpeta:" + carpeta]);
    await db.from("disposiciones").delete().eq("apartado", llaveDeGaleria(p.id)).contains("columnas", JSON.stringify([{ carpeta }])); // solo si es la de este intento
    const suya = await db.from("nodos").update({ archivado: true }).eq("id", carpeta);
    await recargar();
    if (hechos.includes(false) || filas.error || suya.error) throw new Error(`${x.message} · Quedó a medias: revisa la carpeta «${titulo}» en Archivos.`);
    throw x;
  }
  await recargarBloques();
  return { carpeta, titulo, sinAceptar: copias.some((c) => !c.aceptada) };
}

// Una página sin bloques: su carpeta, con el nombre y el ícono que elegiste, lista para pedirle el primero a tu IA.
async function crearEnBlanco(titulo, dibujo) {
  const tipo = datos.tipo.get("area");
  if (!tipo) throw new Error("No se pudo: falta el tipo de carpeta.");
  const { data, error } = await db.from("nodos").insert({ tipo_id: tipo.id, titulo, props: { icono: dibujo } }).select("id").single();
  if (error) throw new Error(error.message);
  try {
    await guardarFila("carpeta:" + data.id, [{ ...PROPIO }]);
    await recargar();
    if (!(await guardarPagina(data.id))) throw new Error("No se pudo dejar en la barra.");
  } catch (x) {
    await db.from("disposiciones").delete().in("apartado", ["pagina:" + data.id, "carpeta:" + data.id]);
    await db.from("nodos").update({ archivado: true }).eq("id", data.id);
    await recargar();
    throw x;
  }
  return data.id;
}
const ICONOS = { carpeta: "Carpeta", billetera: "Billetera", corazon: "Corazón", libro: "Libro", calendario: "Calendario", estrella: "Estrella" };

let creando = false; // una a la vez, aunque cierres la ventana mientras trabaja
let barra = null; // lo que presta la barra (carcasa.js): nacer(), llego(), noNacio() y yaEsta()
export const conBarra = (b) => { barra = b; };

// La tarjeta cayó en la barra: su ícono late mientras la página se crea. Devuelve la clave del botón donde cae.
function traer(p, lugar, volverA) {
  if (creando) return avisar("Todavía se está creando la página anterior."), null;
  const mia = barra.yaEsta(p);
  if (mia) {
    barra.mudar(mia, lugar);
    avisar(`Ya tienes «${datos.nodo.get(mia).titulo}»: es la misma, con lo que guardaste en ella`);
    abrirPagina(mia);
    return mia;
  }
  const estaba = location.hash, sigueAhi = () => location.hash === estaba && !document.querySelector("dialog[open]:not(.se-va), .cajon.abierto");
  const seFue = new Promise((ok) => setTimeout(ok, 300));
  creando = true;
  const clave = barra.nacer({ nombre: nombreLibre(p.nombre, datos.nodos.map((n) => n.titulo)), icono: p.icono, lugar });
  agregar(p, { alSaber: barra.esEsta, comoEstaba: true }).then((hecha) => {
    creando = false;
    barra.llego(hecha.carpeta);
    if (sigueAhi()) abrirPagina(hecha.carpeta);
    contar(hecha);
  }, async (x) => {
    await seFue; // que la galería anterior haya soltado sus bloques antes de abrir otra
    creando = false;
    const desde = barra.noNacio(), texto = `No se pudo agregar «${p.nombre}». ${enSimple(x)}`, otraVez = () => traer(p, lugar, volverA);
    if (sigueAhi()) abrirGaleriaDePaginas({ ...volverA, fallo: { p, desde, texto, otraVez } });
    else avisar(texto, { texto: "Reintentar", hacer: otraVez });
  });
  return clave;
}
const enSimple = (x) => (/fetch|network|load failed/i.test(x.message) ? "Revisa tu conexión." : x.message);
const contar = (hecha) => avisar(hecha.sinAceptar ? `«${hecha.titulo}» está en la barra, pero falta aceptar un bloque: mira su aviso.`
  : hecha.volvio ? `«${hecha.titulo}» es la que ya tenías, con lo que guardaste en ella` : `«${hecha.titulo}» está en la barra`);

// categoria, buscado, alto: cómo estaba la lista. fallo: { p, desde, texto, otraVez }, la que no se pudo agregar vuelve a su tarjeta.
export function abrirGaleriaDePaginas({ categoria = "Todas", buscado = "", alto = 0, fallo = null } = {}) {
  if (!bloques.hay) return avisar("Aquí todavía no se pueden usar bloques.");
  if (creando) return avisar("Todavía se está creando la página anterior.");
  let motores = [], cual = categoria;
  const soltar = () => { for (const m of motores) m.motor.desmontar(); motores = []; };

  // La página por dentro, en su misma grilla y con tus datos. Solo se mira: nada de adentro se toca.
  function porDentro(p, lugar) {
    const secciones = bloquesDe(p).slice(0, lugar === "mini" ? 2 : undefined).map((b) => { // en la ficha, dos bastan para reconocerla
      const dibujo = el("div", { className: "dibujo-bloque" });
      const seccion = el("section", { className: "grupo-carpeta programado" }, el("h4", { textContent: b.nombre }), dibujo);
      seccion.dataset.bloque = b.id;
      const m = motor(dibujo, { cual: `galeria-pagina:${lugar}:${p.id}:${b.id}`, tarjeta: seccion, puede: () => !!bloques.apagados && !bloques.apagados.has("todos"),
        fuente: async () => ({ directo: true, nombre: b.nombre, codigo: await codigoDe(b), ...serviciosDelBoceto(manifiestoDe(b), { carpeta: null, conInternet: false, alEscribir: "Es una vista previa: al agregarla, esto ya funciona." }) }) });
      motores.push({ motor: m, permisos: b.permisos, firma: firmaDe(b.permisos) });
      return seccion;
    });
    // El selector de sus subpáginas es un bloque más: el mismo, con tus datos y la primera elegida.
    let selector = "";
    if (partesDeGaleria(p).length) {
      const dibujo = el("div", { className: "dibujo-bloque selector-vivo" });
      selector = el("section", { className: "grupo-carpeta programado bloque-selector" }, dibujo);
      selector.dataset.ancho = 4; selector.dataset.anchoCelular = 2;
      selector.van = partesDeGaleria(p);
      const m = motor(dibujo, { cual: `galeria-pagina:${lugar}:${p.id}:selector`, tarjeta: selector, puede: () => !!bloques.apagados && !bloques.apagados.has("todos"), fuente: fuenteDeMuestra(() => selector.van.map((k) => PARTES[k])) }), permisos = bloquesDe(p).flatMap((b) => b.permisos);
      motores.push({ motor: m, permisos, firma: firmaDe(permisos) });
      selector.cambio = () => m.cambio();
    }
    // Vista grande de una página con subpáginas: cada una con su nombre y sus bloques, como van a quedar.
    const partes = lugar === "mini" ? [] : partesDeGaleria(p);
    const caja = !partes.length ? el("div", { className: "previa-pagina", inert: true }, selector, ...secciones)
      : el("div", { className: "previa-partes", inert: true }, el("div", { className: "previa-pagina de-selector" }, selector), ...partes.map((parte) => {
        const x = el("section", { className: "previa-parte", ariaLabel: PARTES[parte].bloque }, el("h3", {}, icono(PARTES[parte].icono), PARTES[parte].bloque, el("small")),
          el("div", { className: "previa-pagina" }, ...secciones.filter((s) => p.bloques.find(([id]) => id === s.dataset.bloque)?.[3] === parte)));
        x.dataset.parte = parte;
        return x;
      }));
    acomodar(caja, p);
    return caja;
  }
  // Cada bloque en el lugar que tendrá; los que no van, se esconden.
  function acomodar(caja, p) {
    for (const x of caja.querySelectorAll("section.programado:not(.bloque-selector)")) {
      const [, ancho, alto] = p.bloques.find(([id]) => id === x.dataset.bloque) ?? [];
      x.hidden = !ancho;
      if (ancho) Object.assign(x.dataset, { ancho, anchoCelular: anchoEn(2, { ancho, programado: true }), alto });
    }
    const selector = caja.querySelector(".bloque-selector"), van = partesDeGaleria(p);
    if (selector) {
      selector.hidden = !van.length || !!p.sinSelector;
      if (van.length && van.join() !== selector.van.join()) { selector.van = van; selector.cambio(); }
    }
    for (const x of caja.querySelectorAll(".previa-parte")) {
      const van = p.bloques.filter((b) => b[3] === x.dataset.parte).length;
      x.hidden = !van;
      x.querySelector("h3 small").textContent = van === 1 ? "1 bloque" : `${van} bloques`;
    }
  }

  const partesDeGaleria = (p) => { const ps = [...new Set(p.bloques.map((b) => b[3]).filter(Boolean))]; return ps.length > 1 ? ps : []; };

  // ---------- 1. Elegir ----------
  const busca = el("input", { type: "search", placeholder: "Buscar", ariaLabel: "Buscar páginas", value: buscado, oninput: () => filtrar() });
  const nada = el("p", { textContent: "No hay páginas con eso. Puedes partir en blanco.", hidden: true });
  const enBlanco = el("button", { type: "button", onclick: () => blanco() }, el("span", { className: "mini-pagina vacia", ariaHidden: "true" }, icono("mas")),
    el("b", { textContent: "Página en blanco" }), el("small", { textContent: "Le pides los bloques a tu IA" }));
  enBlanco.dataset.id = "";
  const categorias = el("div", { className: "categorias-paginas", role: "group", ariaLabel: "Categorías" },
    ...["Todas", ...new Set(PAGINAS.map((p) => p.categoria))].map((c) => el("button", { type: "button", textContent: c, onclick: () => { cual = c; filtrar(); } })));
  const fichas = el("div", { className: "fichas-paginas" }), elegirPagina = el("div", { className: "elegir-pagina" });
  function filtrar() {
    const q = sinTildes(busca.value.trim());
    for (const b of categorias.children) b.ariaPressed = String(b.textContent === cual);
    for (const [i, p] of PAGINAS.entries()) {
      fichas.children[i + 1].hidden = !((cual === "Todas" || p.categoria === cual) && sinTildes([p.nombre, p.para_que, ...bloquesDe(p).map((b) => b.nombre)].join(" ")).includes(q));
    }
    nada.hidden = [...fichas.children].some((x) => x !== nada && x !== enBlanco && !x.hidden);
  }
  function elegir(volviendo) {
    soltar();
    d.classList.remove("chica");
    aviso.hidden = true;
    fichas.replaceChildren(enBlanco, ...PAGINAS.map((p) => {
      const x = el("button", { type: "button", onclick: () => ver(p) }, el("span", { className: "mini-pagina", ariaHidden: "true" }, porDentro(p, "mini")),
        el("b", { textContent: p.nombre }), el("small", { textContent: p.para_que }),
        partesDeGaleria(p).length ? el("small", { className: "subpaginas-ficha", textContent: "Subpáginas: " + partesDeGaleria(p).map((k) => PARTES[k].bloque).join(" · ") }) : "");
      x.dataset.id = p.id;
      hacerLlevable(x, () => ({ nombre: p.nombre, icono: p.icono, ya: barra.yaEsta(p), galeria: d, soltar: (lugar) => {
        if (bloques.apagados?.has("todos")) { avisar(APAGADOS); irse(); return null; }
        const volverA = { categoria: cual, buscado: busca.value, alto: elegirPagina.scrollTop + fichas.scrollTop };
        irse();
        return traer(p, lugar, volverA);
      } }));
      return x;
    }), nada);
    filtrar();
    cabeza.replaceChildren(titulo, busca, cerrar);
    titulo.textContent = "Agregar página";
    elegirPagina.replaceChildren(categorias, fichas);
    cuerpo.replaceChildren(cabeza, elegirPagina, aviso);
    if (volviendo !== undefined) fichas.querySelector(`[data-id="${volviendo}"]`)?.focus();
    else if (matchMedia("(hover: hover)").matches) busca.focus(); // en el celular abriría el teclado encima
    else cerrar.focus();
  }

  // ---------- 2. Verla grande y elegir qué traer ----------
  function ver(p) {
    if (creando) return avisar("Todavía se está creando la página anterior.");
    soltar();
    const caja = porDentro(p, "grande"), casillas = bloquesDe(p).map((b) => el("input", { type: "checkbox", checked: true, value: b.id, onchange: () => { acomodar(caja, elegida()); rotular(); } }));
    const conSelector = partesDeGaleria(p).length ? el("input", { type: "checkbox", checked: true, value: SELECTOR, onchange: () => acomodar(caja, elegida()) }) : null;
    const elegida = () => ({ ...conSolo(p, casillas.filter((x) => x.checked).map((x) => x.value)), ...(conSelector && !conSelector.checked && { sinSelector: true }) });
    const agrega = el("button", { type: "button", className: "principal", textContent: "Agregar a mi web", disabled: true, onclick: (e) => ocupado(e.currentTarget, async () => {
      if (creando) return;
      if (bloques.apagados?.has("todos")) return decir(APAGADOS);
      let hecha;
      creando = true;
      try { hecha = await agregar(elegida()); } catch (x) { return d.open ? decir(enSimple(x)) : avisar(enSimple(x)); } finally { creando = false; }
      // Si cerraste la ventana mientras tanto, no te saca de donde estás.
      if (d.open) { d.close(); abrirPagina(hecha.carpeta); }
      contar(hecha);
    }) });
    // Si ya la tienes, sus bloques salen marcados y fijos (se quitan en la página), y los que le falten, sin marcar.
    let tuya = null;
    const nota = el("small");
    const rotular = () => {
      agrega.disabled = !tuya && !elegida().bloques.length;
      const mas = tuya && casillas.some((x) => x.checked && !x.disabled);
      agrega.textContent = !tuya ? "Agregar a mi web" : !tuya.archivado && esPagina(tuya.id) ? (mas ? "Agregar lo elegido y abrirla" : "Abrir la mía") : "Volver a ponerla en mi web";
      const usa = loQueReconoce(p, datos.nodos);
      nota.textContent = (tuya ? "Ya la tienes: es la misma, con lo que guardaste en ella. " : "") + (usa ? `Usa lo que ya tienes, donde está: ${usa}. ` : "")
        + "Queda como tuya: cámbiala o quítala cuando quieras. Los bloques que no cambies reciben solos las mejoras.";
    };
    rotular(); agrega.disabled = true; // hasta saber si ya la tienes
    for (const x of [...casillas, conSelector]) if (x) x.disabled = true;
    (async () => {
      const hay = await laQueHay(p);
      if (hay) {
        const { vista, quitados } = await filasDe(hay.id), { puestos } = await losDe(hay.id, vista, quitados);
        for (const x of casillas) x.checked = x.disabled = puestos.has(x.value);
        tuya = hay;
        // El selector se pone y se quita en la página.
        if (conSelector) conSelector.checked = !vista.some((s) => s?.programado === SELECTOR && s.quitado);
      } else for (const x of [...casillas, conSelector]) if (x) x.disabled = false;
      acomodar(caja, elegida()); rotular();
    })().catch(() => { nota.textContent = "No se pudo revisar si ya la tienes. Vuelve atrás y entra de nuevo."; }); // sin saberlo no se agrega
    titulo.textContent = p.nombre;
    const volver = volverAtras(p.id);
    cabeza.replaceChildren(volver, titulo, cerrar);
    cuerpo.replaceChildren(cabeza, aviso, el("div", { className: "ver-pagina" },
      el("div", { className: "pagina-grande", role: "region", ariaLabel: `Así se ve «${p.nombre}» con tus datos`, tabIndex: 0 }, caja),
      el("div", { className: "lado-pagina" }, el("p", { textContent: p.para_que + "." }), el("b", { textContent: "Qué bloques traer" }),
        el("div", { role: "group", ariaLabel: "Qué bloques traer" }, ...(conSelector ? [el("label", {}, conSelector, PROGRAMADOS[SELECTOR].nombre)] : []), ...casillasPorParte(p, casillas)), agrega,
        nota)));
    volver.focus(); // no «Agregar»: con Enter apretado se agregaría sin mirar
  }

  // Las casillas en el orden de la página; con subpáginas, bajo el nombre de la suya.
  function casillasPorParte(p, casillas) {
    const filas = casillas.map((x, i) => el("label", {}, x, bloquesDe(p)[i].nombre));
    const partes = partesDeGaleria(p);
    return !partes.length ? filas : partes.map((parte) => el("div", { role: "group", ariaLabel: PARTES[parte].bloque },
      el("span", { className: "parte-casillas", textContent: "Subpágina " + PARTES[parte].bloque }), ...filas.filter((_, i) => p.bloques[i][3] === parte)));
  }

  const volverAtras = (id) => el("button", { type: "button", className: "volver-galeria", textContent: "‹", ariaLabel: "Volver a todas", title: "Volver a todas", onclick: () => elegir(id) });

  // ---------- 3. En blanco ----------
  function blanco() {
    soltar();
    const nombre = el("input", { maxLength: 40, required: true, placeholder: "Ej.: Mi viaje", ariaLabel: "Nombre" });
    const forma = el("form", { className: "lado-pagina en-blanco" }, el("label", {}, el("b", { textContent: "Nombre" }), nombre),
      el("fieldset", { className: "opciones-pagina" }, el("legend", { textContent: "Ícono" }), ...Object.entries(ICONOS).map(([k, n], i) =>
        el("label", { className: "opcion-pagina", title: n }, el("input", { type: "radio", name: "icono", value: k, checked: !i, ariaLabel: n }), icono(k)))),
      el("button", { className: "principal", textContent: "Crear página" }));
    forma.onsubmit = (e) => {
      e.preventDefault();
      const t = nombre.value.trim();
      if (!t) return nombre.focus();
      if (creando) return decir("Todavía se está creando la página anterior.");
      ocupado(forma.querySelector(".principal"), async () => {
        let id;
        creando = true;
        try { id = await crearEnBlanco(t, forma.elements.icono.value); } catch (x) { return d.open ? decir(enSimple(x)) : avisar(enSimple(x)); } finally { creando = false; }
        if (!d.open) return avisar(`«${t}» está en la barra`);
        d.close();
        abrirPagina(id);
        document.querySelector("#pagina [data-menu-pagina]")?.pedirBloque?.(); // el primer bloque se le pide a tu IA
      });
    };
    titulo.textContent = "Página en blanco";
    d.classList.add("chica");
    cabeza.replaceChildren(volverAtras(""), titulo, cerrar);
    cuerpo.replaceChildren(cabeza, forma, aviso);
    nombre.focus();
  }

  const d = flotante("Agregar página");
  d.classList.add("galeria-paginas");
  galeriaConDedo(d);
  // Los avisos de la web quedan debajo de una ventana como esta: aquí van adentro.
  const aviso = el("p", { className: "aviso-galeria", role: "alert", hidden: true });
  function decir(texto, accion) {
    aviso.replaceChildren(el("span", { textContent: texto }), ...(accion ? [el("button", { type: "button", textContent: accion.texto, onclick: () => { aviso.hidden = true; accion.hacer(); } })] : []));
    aviso.hidden = false;
  }
  // Al soltar la tarjeta en la barra, la galería (que ya se había corrido) termina de irse.
  function irse() { d.classList.add("se-va"); setTimeout(() => d.close(), 200); }
  const cuerpo = d.querySelector(".cuerpo"), cabeza = d.querySelector("header"), titulo = cabeza.querySelector("h3"), cerrar = cabeza.querySelector(".cerrar");
  // La vista previa sigue los cambios del centro y el apagado, igual que un bloque puesto.
  const alCambiar = () => {
    for (const m of motores) {
      m.motor.revisar();
      const firma = firmaDe(m.permisos);
      if (firma !== m.firma) { m.firma = firma; m.motor.cambio(); }
    }
  };
  document.addEventListener("bloques", alCambiar);
  document.addEventListener("datos", alCambiar);
  d.addEventListener("close", () => { soltar(); document.removeEventListener("bloques", alCambiar); document.removeEventListener("datos", alCambiar); }, { once: true });
  elegir();
  elegirPagina.scrollTop = fichas.scrollTop = alto;
  if (fallo) {
    const ficha = fichas.querySelector(`[data-id="${fallo.p.id}"]`);
    if (fallo.desde) volverATarjeta(ficha, fallo.p.icono, fallo.desde);
    ficha.focus({ preventScroll: true });
    decir(fallo.texto, { texto: "Reintentar", hacer: () => { irse(); fallo.otraVez(); } });
  }
}
