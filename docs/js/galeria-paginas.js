// La galería de páginas («Páginas listas»), igual a la maqueta que aprobó Agustín el 29-dic: se abre con «Agregar página» en
// la barra, con clic derecho en una página y en el buscador. Primero se elige (categorías, buscador y cada página por dentro);
// después se ve grande y se elige qué bloques traer. Todo con tus datos y sin poder escribir. «Agregar» crea una carpeta con
// copias tuyas de sus bloques y la deja en la barra; si ya la tenías, vuelve la misma.
import { el, db, datos, avisar, flotante, ocupado, recargar, sinTildes } from "./base.js";
import { motor, firmaDe } from "./programados.js";
import { serviciosDelBoceto } from "./boceto.js";
import { anchoEn } from "./grilla.js";
import { bloques, misBloques, archivarBloque, recargarBloques, yaPuesto, pendientesDe } from "./bloques-datos.js";
import { copiar, codigoDe } from "./galeria-bloques.js";
import { GALERIA, manifiestoDe } from "./galeria-datos.js";
import { origenDe } from "./galeria-mejoras.js";
import { guardarPagina, abrirPagina, esPagina } from "./pagina.js";
import { PAGINAS, PROPIO, bloquesDe, conSolo, vistaDePagina, nombreLibre } from "./galeria-paginas-datos.js";
import { llaveDeGaleria, carpetaMarcada, sinMarcar, sumarBloques, loQueReconoce } from "./conexion-pagina.js";
import { esProgramado, limpiarQuitados, llaveDeQuitados } from "./vista-carpeta.js";
import { TOPES } from "./receta.js";

const guardarFila = async (apartado, columnas) => { const { error } = await db.from("disposiciones").upsert({ apartado, columnas }, { onConflict: "owner_id,apartado" }); if (error) throw new Error(error.message); };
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
  if (vista.length + pendientesDe(hay.id).length + faltan.length + (vista.length ? 0 : 1) > TOPES.bloques) throw new Error(`No caben: una página lleva hasta ${TOPES.bloques} bloques.`);
  const copias = [], recuperados = [], secciones = [];
  let sinAceptar = false, guardada = false, eraPropia = false;
  try {
    const medidas = PAGINAS.find((x) => x.id === p.id).bloques; // las suyas: conSolo las ajusta a lo elegido, no a lo que ya hay
    for (const [id, ancho, alto] of medidas.filter(([id]) => faltan.some((f) => f[0] === id))) {
      let suyo = suyos.quitados.get(id);
      if (!suyo) {
        const c = await copiar(GALERIA.find((b) => b.id === id), null, { usados: copias.map((x) => x.nombre) });
        copias.push(c); suyo = c.id; sinAceptar ||= !c.aceptada;
      } else if (bloques.todos.get(suyo)?.archivado) {
        if (!(await archivarBloque(suyo, false))) throw new Error("No se pudo recuperar un bloque de esa página.");
        recuperados.push(suyo);
      }
      secciones.push({ programado: suyo, ancho, alto });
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
async function agregar(p) {
  const hay = await laQueHay(p);
  if (hay) return volverAPoner(p, hay);
  if (misBloques().length + p.bloques.length > 200) throw new Error(NO_CABEN);
  const suyos = bloquesDe(p), codigos = await Promise.all(suyos.map(codigoDe));
  const tipo = datos.tipo.get("area");
  if (!tipo) throw new Error("No se pudo: falta el tipo de carpeta.");
  const titulo = nombreLibre(p.nombre, datos.nodos.map((n) => n.titulo));
  const { data, error } = await db.from("nodos").insert({ tipo_id: tipo.id, titulo, props: { icono: p.icono } }).select("id").single();
  if (error) throw new Error(error.message);
  const carpeta = data.id, copias = [];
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

let creando = false; // una a la vez, aunque cierres la ventana mientras trabaja

export function abrirGaleriaDePaginas() {
  if (!bloques.hay) return avisar("Aquí todavía no se pueden usar bloques.");
  if (creando) return avisar("Todavía se está creando la página anterior.");
  let motores = [], cual = "Todas";
  const soltar = () => { for (const m of motores) m.motor.desmontar(); motores = []; };

  // La página por dentro, en su misma grilla y con tus datos. Solo se mira: nada de adentro se toca.
  function porDentro(p, lugar) {
    const secciones = bloquesDe(p).map((b) => {
      const dibujo = el("div", { className: "dibujo-bloque" });
      const seccion = el("section", { className: "grupo-carpeta programado" }, el("h4", { textContent: b.nombre }), dibujo);
      seccion.dataset.bloque = b.id;
      const m = motor(dibujo, { cual: `galeria-pagina:${lugar}:${p.id}:${b.id}`, tarjeta: seccion, puede: () => !!bloques.apagados && !bloques.apagados.has("todos"),
        fuente: async () => ({ directo: true, nombre: b.nombre, codigo: await codigoDe(b), ...serviciosDelBoceto(manifiestoDe(b), { carpeta: null, conInternet: false, alEscribir: "Es una vista previa: al agregarla, esto ya funciona." }) }) });
      motores.push({ motor: m, permisos: b.permisos, firma: firmaDe(b.permisos) });
      return seccion;
    });
    const caja = el("div", { className: "previa-pagina", inert: true }, ...secciones);
    acomodar(caja, p);
    return caja;
  }
  // Cada bloque en el lugar que tendrá; los que no van, se esconden.
  function acomodar(caja, p) {
    for (const x of caja.children) {
      const [, ancho, alto] = p.bloques.find(([id]) => id === x.dataset.bloque) ?? [];
      x.hidden = !ancho;
      if (ancho) Object.assign(x.dataset, { ancho, anchoCelular: anchoEn(2, { ancho, programado: true }), alto });
    }
  }

  // ---------- 1. Elegir ----------
  const busca = el("input", { type: "search", placeholder: "Buscar", ariaLabel: "Buscar páginas", oninput: () => filtrar() });
  const nada = el("p", { textContent: "Ninguna página calza con eso.", hidden: true });
  const categorias = el("div", { className: "categorias-paginas", role: "group", ariaLabel: "Categorías" },
    ...["Todas", ...new Set(PAGINAS.map((p) => p.categoria))].map((c) => el("button", { type: "button", textContent: c, onclick: () => { cual = c; filtrar(); } })));
  const fichas = el("div", { className: "fichas-paginas" });
  function filtrar() {
    const q = sinTildes(busca.value.trim());
    for (const b of categorias.children) b.ariaPressed = String(b.textContent === cual);
    for (const [i, p] of PAGINAS.entries()) {
      fichas.children[i].hidden = !((cual === "Todas" || p.categoria === cual) && sinTildes([p.nombre, p.para_que, ...bloquesDe(p).map((b) => b.nombre)].join(" ")).includes(q));
    }
    nada.hidden = [...fichas.children].some((x) => x !== nada && !x.hidden);
  }
  function elegir(volviendo) {
    soltar();
    fichas.replaceChildren(...PAGINAS.map((p) => {
      const x = el("button", { type: "button", onclick: () => ver(p) }, el("span", { className: "mini-pagina", ariaHidden: "true" }, porDentro(p, "mini")),
        el("b", { textContent: p.nombre }), el("small", { textContent: p.para_que }));
      x.dataset.id = p.id;
      return x;
    }), nada);
    filtrar();
    cabeza.replaceChildren(titulo, busca, cerrar);
    titulo.textContent = "Páginas listas";
    cuerpo.replaceChildren(cabeza, el("div", { className: "elegir-pagina" }, categorias, fichas));
    if (volviendo) fichas.querySelector(`[data-id="${volviendo}"]`)?.focus();
    else if (matchMedia("(hover: hover)").matches) busca.focus(); // en el celular abriría el teclado encima
    else cerrar.focus();
  }

  // ---------- 2. Verla grande y elegir qué traer ----------
  function ver(p) {
    if (creando) return avisar("Todavía se está creando la página anterior.");
    soltar();
    const caja = porDentro(p, "grande"), casillas = bloquesDe(p).map((b) => el("input", { type: "checkbox", checked: true, value: b.id, onchange: () => { acomodar(caja, elegida()); rotular(); } }));
    const elegida = () => conSolo(p, casillas.filter((x) => x.checked).map((x) => x.value));
    const agrega = el("button", { type: "button", className: "principal", textContent: "Agregar a mi barra", disabled: true, onclick: (e) => ocupado(e.currentTarget, async () => {
      if (creando) return;
      if (bloques.apagados?.has("todos")) return avisar("Tus bloques programados están apagados: enciéndelos antes de agregar una página.");
      let hecha;
      creando = true;
      try { hecha = await agregar(elegida()); } catch (x) { return avisar(x.message); } finally { creando = false; }
      // Si cerraste la ventana mientras tanto, no te saca de donde estás.
      if (d.open) { d.close(); abrirPagina(hecha.carpeta); }
      if (hecha.volvio && !hecha.sinAceptar) return avisar(`«${hecha.titulo}» es la que ya tenías, con lo que guardaste en ella`);
      avisar(hecha.sinAceptar ? `«${hecha.titulo}» está en la barra, pero falta aceptar un bloque: mira su aviso.` : `«${hecha.titulo}» está en la barra`);
    }) });
    // Si ya la tienes, sus bloques salen marcados y fijos (se quitan en la página), y los que le falten, sin marcar.
    let tuya = null;
    const nota = el("small");
    const rotular = () => {
      agrega.disabled = !tuya && !elegida().bloques.length;
      const mas = tuya && casillas.some((x) => x.checked && !x.disabled);
      agrega.textContent = !tuya ? "Agregar a mi barra" : !tuya.archivado && esPagina(tuya.id) ? (mas ? "Agregar lo elegido y abrirla" : "Abrir la mía") : "Volver a ponerla en mi barra";
      const usa = loQueReconoce(p, datos.nodos);
      nota.textContent = (tuya ? "Ya la tienes: es la misma, con lo que guardaste en ella. " : "") + (usa ? `Usa lo que ya tienes, donde está: ${usa}. ` : "")
        + "Sus bloques son tuyos: los que no cambies reciben solos las mejoras. No usa internet.";
    };
    rotular(); agrega.disabled = true; // hasta saber si ya la tienes
    for (const x of casillas) x.disabled = true;
    (async () => {
      const hay = await laQueHay(p);
      if (hay) {
        const { vista, quitados } = await filasDe(hay.id), { puestos } = await losDe(hay.id, vista, quitados);
        for (const x of casillas) x.checked = x.disabled = puestos.has(x.value);
        tuya = hay;
      } else for (const x of casillas) x.disabled = false;
      acomodar(caja, elegida()); rotular();
    })().catch(() => { nota.textContent = "No se pudo revisar si ya la tienes. Vuelve a «Todas» y entra de nuevo."; }); // sin saberlo no se agrega
    const volver = el("button", { type: "button", className: "volver-galeria", textContent: "← Todas", onclick: () => elegir(p.id) });
    titulo.textContent = p.nombre;
    cabeza.replaceChildren(volver, titulo, cerrar);
    cuerpo.replaceChildren(cabeza, el("div", { className: "ver-pagina" },
      el("div", { className: "pagina-grande", role: "region", ariaLabel: `Así se ve «${p.nombre}» con tus datos`, tabIndex: 0 }, caja),
      el("div", { className: "lado-pagina" }, el("p", { textContent: p.para_que + "." }), el("b", { textContent: "Qué bloques traer" }),
        el("div", { role: "group", ariaLabel: "Qué bloques traer" }, ...casillas.map((x, i) => el("label", {}, x, bloquesDe(p)[i].nombre))), agrega,
        nota)));
    volver.focus(); // no «Agregar»: con Enter apretado se agregaría sin mirar
  }

  const d = flotante("Páginas listas");
  d.classList.add("galeria-paginas");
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
}
