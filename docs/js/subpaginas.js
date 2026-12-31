// Las subpáginas: cualquier página (una carpeta tuya o una de las fijas) puede tener las suyas, y se pasa de una a otra con el
// mismo selector de tarjetas de las pestañas (bloques.js). Las pestañas de siempre (Gastos, Ahorro…) son subpáginas que vienen con
// su página: tienen su dirección y su tipo. Una tuya es una carpeta con una fila subpagina:<id> (subpaginas-datos.js); no sale en la barra.
import { el, db, datos, escribir, avisar, flotante, ocupado, recargar, rolEn } from "./base.js";
import { icono } from "./dibujos.js";
import { iconoDe } from "./formas.js";
import { menuEn } from "./menu.js";
import { cabe } from "./acciones.js";
import { colorDeCarpeta, todoDentro, esCarpeta } from "./piezas.js";
import { selectorDePaginas } from "./selector-paginas.js";
import { vistaDe } from "./secciones.js";
import { esProgramado, esSelector } from "./vista-carpeta.js";
import { BLOQUES as DE_FINANZAS } from "./finanzas.js";
import { BLOQUES as DE_SALUD } from "./salud.js";
import { abrirSubpagina } from "./pagina.js";
import { PROPIO } from "./galeria-paginas-datos.js";
import { TIPOS, tipoDe, llaveDeModo, llaveDeSub, subpaginasDe, madreDe, fijaDe, enDireccion, conPestana, deFija, datoDe } from "./subpaginas-datos.js";

// Las fijas (carcasa.js las anota al partir): id -> { nombre, icono, ir(pestana), pestanas(): sus marcas de bloque, sinTipo }.
export const FIJAS = new Map();
const guardarFila = (apartado, columnas) => db.from("disposiciones").upsert({ apartado, columnas }, { onConflict: "owner_id,apartado" });

export const subpaginas = (clave) => subpaginasDe(datos.disposiciones, clave).map((id) => datos.nodo.get(id)).filter(Boolean);
export const tipoDePagina = (clave) => tipoDe(datos.disposiciones, clave);
const tarjetaDe = (n) => ({ bloque: n.titulo, icono: iconoDe(n), color: colorDeCarpeta(n), resumen: () => datoDe(todoDentro(n.id).filter((x) => !esCarpeta(x)), vistaDe(n)?.secciones?.filter((s) => esProgramado(s) && !esSelector(s)).length ?? 0) });
// Las partes que puede tener una página, con su tarjeta: las de Finanzas y las de Salud.
export const PARTES = { ...DE_FINANZAS, ...DE_SALUD };
export const partesDe = (secciones) => { const ps = Object.keys(PARTES).filter((p) => secciones?.some((s) => s.parte === p)); return ps.length > 1 ? ps : []; };
/** Las tarjetas de las subpáginas tuyas de esa página; cada una lleva a la suya. */
export const tarjetasDeSub = (clave) => subpaginas(clave).map((n) => ({ clave: n.id, b: tarjetaDe(n), ir: () => abrirSubpagina(n.id) }));

/** La página de una clave: { nombre, tarjetas (ella o sus pestañas, cada una con ir) }, o null si ya no está. */
export function paginaDe(clave) {
  const fija = FIJAS.get(fijaDe(clave));
  if (fija) {
    const ps = fija.pestanas();
    return { nombre: fija.nombre, ir: () => fija.ir(), tarjetas: ps.length ? ps.map((b) => ({ clave: conPestana(clave, enDireccion(b.bloque)), b, ir: () => fija.ir(enDireccion(b.bloque)) })) : [{ clave, b: { bloque: fija.nombre, icono: fija.icono }, ir: () => fija.ir() }] };
  }
  const n = datos.nodo.get(clave);
  if (!n) return null;
  const ir = (p) => { location.hash = ["pagina", n.id, p].filter(Boolean).join(":"); }, ps = partesDe(vistaDe(n)?.secciones);
  return { nombre: n.titulo, ir: () => ir(), tarjetas: ps.length ? ps.map((p) => ({ clave: conPestana(clave, enDireccion(PARTES[p].bloque)), b: PARTES[p], ir: () => ir(enDireccion(PARTES[p].bloque)) })) : [{ clave, b: tarjetaDe(n), ir: () => ir() }] };
}
/**
 * El selector de una página: ella y sus subpáginas o, si no tiene, el de la página de la que cuelga. null si no hay entre qué
 * elegir. suyas: sus pestañas ([{ b, grilla }]); sin ellas, la página va como una sola. Devuelve { firma, armar(opciones) }.
 */
export function familiaDe(clave, suyas = []) {
  const subs = tarjetasDeSub(clave), yo = suyas.length ? suyas.map((g) => ({ ...g, clave: conPestana(clave, enDireccion(g.b.bloque)) })) : [{ clave, b: paginaDe(clave)?.tarjetas[0].b ?? { bloque: "" }, grilla: el("div") }];
  let grupos = [...yo, ...subs];
  const madre = madreDe(datos.disposiciones, clave);
  if (!subs.length && !suyas.length && madre && paginaDe(madre))
    grupos = [...paginaDe(madre).tarjetas, ...subpaginas(madre).map((n) => (n.id === clave ? { ...yo[0], b: tarjetaDe(n) } : { clave: n.id, b: tarjetaDe(n), ir: () => abrirSubpagina(n.id) }))];
  if (grupos.length < 2) return null;
  return { firma: JSON.stringify([clave, grupos.map((g) => [g.b.bloque, g.b.icono, g.b.color, !!g.ir])]), armar: (con) => selectorDePaginas(fijaDe(clave) ?? "pagina:" + clave, grupos, { raiz: raizDe(clave), nombre: "Subpáginas", ...con }) };
}

/** La página cuyo selector se ve en esta: ella, si tiene pestañas o subpáginas; si no, la de la que cuelga. */
export function raizDe(cual) {
  const clave = !datos.nodo.has(cual) && FIJAS.has(cual) ? deFija(cual) : cual, madre = madreDe(datos.disposiciones, clave);
  return subpaginas(clave).length || paginaDe(clave)?.tarjetas.length > 1 || !madre || !paginaDe(madre) ? clave : madre;
}

// ---------- El tipo ----------
export async function ponerTipo(clave, tipo) {
  if (tipo === tipoDePagina(clave)) return;
  const llave = llaveDeModo(clave), fila = [{ tipo }];
  await (tipo === "normal" ? escribir(db.from("disposiciones").delete().eq("apartado", llave), () => datos.disposiciones.delete(llave))
    : escribir(guardarFila(llave, fila), () => datos.disposiciones.set(llave, fila)));
}
const opcionesDeTipo = (clave) => Object.entries(TIPOS).map(([t, x]) => ({ texto: x.nombre, marcado: tipoDePagina(clave) === t, hacer: () => ponerTipo(clave, t) }));
// Con pestañas, el tipo es de cada una: se elige estando en ella.
const conTipo = (clave) => !FIJAS.get(fijaDe(clave))?.sinTipo && (clave.includes("/") || paginaDe(clave)?.tarjetas.length === 1);
/** Para los menús de una página (el de la barra, el «⋯» y el clic derecho). */
export const opcionesDeSubpaginas = (clave) => [
  { texto: "Nueva subpágina…", hacer: () => nuevaSubpagina(clave.split("/")[0]) },
  conTipo(clave) && { texto: "Tipo de página", sub: opcionesDeTipo(clave) },
];
/** Los dos botones que van junto al título: crear una subpágina y elegir el tipo. poner(clave) los deja al día. */
export function controlesDePagina() {
  let clave = null;
  const tipo = el("button", { type: "button", className: "tipo-pagina", ariaHasPopup: "menu", onclick: (e) => menuEn(e, [{ rotulo: "Tipo de página" }, ...opcionesDeTipo(clave)]) });
  const nodo = el("div", { className: "controles-pagina" },
    el("button", { type: "button", onclick: () => nuevaSubpagina(clave.split("/")[0]) }, icono("mas"), el("span", { textContent: "Subpágina" })), tipo);
  return { nodo, poner(cual) {
    clave = cual;
    const t = TIPOS[tipoDePagina(clave)];
    if (tipo.dataset.t === t.nombre) return;
    tipo.dataset.t = t.nombre;
    tipo.replaceChildren(icono(t.icono)); // solo el dibujo: el nombre del tipo sale al tocarlo
    tipo.ariaLabel = `Tipo de página: ${t.nombre}. Cambiarlo`;
    tipo.title = t.detalle;
  } };
}

// ---------- Crear una ----------
export function nuevaSubpagina(clave) {
  const de = paginaDe(clave);
  if (!de) return avisar("Esa página ya no está.");
  const nombre = el("input", { maxLength: 40, required: true, placeholder: "Ej.: Este mes", ariaLabel: "Nombre" });
  const tipos = Object.entries(TIPOS).map(([t, x]) => el("label", { className: "elegir-tipo" }, el("input", { type: "radio", name: "tipo", value: t, checked: t === "normal" }), icono(x.icono), el("b", { textContent: x.nombre }), el("small", { textContent: x.detalle })));
  const fallo = el("p", { className: "aviso-galeria", role: "alert", hidden: true }), crear = el("button", { className: "principal", textContent: "Crear subpágina" });
  const forma = el("form", { className: "nueva-subpagina" }, el("label", {}, el("b", { textContent: "Nombre" }), nombre), el("fieldset", {}, el("legend", { textContent: "Tipo de página (se puede cambiar después)" }), ...tipos), fallo, crear);
  const d = flotante(`Nueva subpágina de «${de.nombre}»`, forma);
  forma.onsubmit = (e) => {
    e.preventDefault();
    const titulo = nombre.value.trim();
    if (!titulo) return nombre.focus();
    ocupado(crear, async () => {
      try {
        const id = await crearSubpagina(clave, titulo, forma.elements.tipo.value);
        d.close();
        abrirSubpagina(id);
      } catch (x) {
        fallo.textContent = /fetch|network|load failed/i.test(x.message) ? "No se pudo crear. Revisa tu conexión." : `No se pudo crear. ${x.message}`;
        fallo.hidden = false;
      }
    });
  };
  nombre.focus();
}
// Su carpeta va dentro de la de su página, si ahí caben carpetas y puedes escribir; si no (también las de una fija), suelta: de quién
// es lo dice su fila. Si algo falla a medias, no queda nada a la vista.
async function crearSubpagina(clave, titulo, tipo) {
  const area = datos.tipo.get("area"), madre = datos.nodo.get(clave);
  if (!area) throw new Error("Falta el tipo de carpeta.");
  const dentro = madre && cabe("area", madre.id) && rolEn(madre) !== "lector" ? { padre_id: madre.id } : {};
  const { data, error } = await db.from("nodos").insert({ tipo_id: area.id, titulo, props: { icono: "carpeta" }, ...dentro }).select("id").single();
  if (error) throw new Error(error.message);
  const id = data.id, llaves = ["carpeta:" + id, llaveDeModo(id), llaveDeSub(id)];
  try {
    for (const [llave, fila] of [["carpeta:" + id, [{ ...PROPIO }]], tipo !== "normal" && [llaveDeModo(id), [{ tipo }]], [llaveDeSub(id), [{ de: clave, n: Date.now() }]]].filter(Boolean)) {
      const r = await guardarFila(llave, fila);
      if (r.error) throw new Error(r.error.message);
    }
    await recargar();
    if (!datos.nodo.has(id)) throw new Error("No llegó a la web. Recarga y prueba de nuevo.");
  } catch (x) {
    await db.from("disposiciones").delete().in("apartado", llaves);
    await db.from("nodos").update({ archivado: true }).eq("id", id);
    await recargar();
    throw x;
  }
  return id;
}
