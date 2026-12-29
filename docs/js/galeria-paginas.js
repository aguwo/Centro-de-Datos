// La galería de páginas: se abre con «Agregar página» en la barra, con clic derecho en una página y en el buscador. Dos
// pasos: elegir mirando (una maqueta de cada una) y verla entera con tus datos, sin poder escribir. «Agregar» crea una
// carpeta con copias tuyas de sus bloques y la deja en la barra.
import { el, db, datos, avisar, flotante, ocupado, recargar, PALETA, NOMBRES } from "./base.js";
import { motor, firmaDe } from "./programados.js";
import { serviciosDelBoceto } from "./boceto.js";
import { dibujoDe } from "./galeria-formas.js";
import { insignia } from "./dibujos.js";
import { anchoEn } from "./grilla.js";
import { bloques, misBloques, archivarBloque, recargarBloques, yaPuesto } from "./bloques-datos.js";
import { copiar, codigoDe } from "./galeria-bloques.js";
import { manifiestoDe } from "./galeria-datos.js";
import { guardarPagina, abrirPagina } from "./pagina.js";
import { PAGINAS, bloquesDe, vistaDePagina, nombreLibre } from "./galeria-paginas-datos.js";

// Primero todo lo que puede fallar sin escribir (los códigos); la fila de la página va al final, así una a medias nunca sale
// en la barra. Si algo falla, lo creado se archiva (se puede recuperar).
async function agregar(p) {
  // El tope de la base cuenta también los archivados: mejor decirlo antes que quedarse a medias.
  if (misBloques().length + p.bloques.length > 200) throw new Error("No caben: llegarías a más de 200 bloques programados.");
  const suyos = bloquesDe(p), codigos = await Promise.all(suyos.map(codigoDe));
  const tipo = datos.tipo.get("area");
  if (!tipo) throw new Error("No se pudo: falta el tipo de carpeta.");
  const titulo = nombreLibre(p.nombre, datos.nodos.map((n) => n.titulo));
  const { data, error } = await db.from("nodos").insert({ tipo_id: tipo.id, titulo, props: { icono: p.icono, color: p.color } }).select("id").single();
  if (error) throw new Error(error.message);
  const carpeta = data.id, copias = [];
  try {
    for (const [i, b] of suyos.entries()) copias.push(await copiar(b, carpeta, { codigo: codigos[i], usados: copias.map((c) => c.nombre) }));
    const ids = copias.map((c) => c.id);
    const vista = await db.from("disposiciones").upsert({ apartado: "carpeta:" + carpeta, columnas: vistaDePagina(p, ids) }, { onConflict: "owner_id,apartado" });
    if (vista.error) throw new Error(vista.error.message);
    await recargar(); // entero: trae la carpeta y su vista
    if (!(await guardarPagina(carpeta))) throw new Error("No se pudo dejar en la barra.");
    await Promise.all(ids.map((id) => yaPuesto(id, carpeta)));
  } catch (x) {
    const hechos = await Promise.all(copias.map((c) => archivarBloque(c.id, true)));
    const filas = await db.from("disposiciones").delete().in("apartado", ["pagina:" + carpeta, "carpeta:" + carpeta]);
    const suya = await db.from("nodos").update({ archivado: true }).eq("id", carpeta);
    await recargar();
    if (hechos.includes(false) || filas.error || suya.error) throw new Error(`${x.message} · Quedó a medias: revisa la carpeta «${titulo}» en Archivos.`);
    throw x;
  }
  await recargarBloques();
  return { carpeta, titulo, sinAceptar: copias.some((c) => !c.aceptada) };
}

let creando = false; // una a la vez, aunque cierres la ventana mientras trabaja

const colorDe = (p) => PALETA[NOMBRES.indexOf(p.color)];
const enSuLugar = (x, [, ancho, alto]) => { Object.assign(x.dataset, { ancho, anchoCelular: anchoEn(2, { ancho, programado: true }), alto }); return x; };
const cuantos = (p) => `${p.bloques.length} bloques`;

export function abrirGaleriaDePaginas() {
  if (!bloques.hay) return avisar("Aquí todavía no se pueden usar bloques.");
  if (creando) return avisar("Todavía se está creando la página anterior.");
  let elegida = null, motores = [];
  const soltar = () => { for (const m of motores) m.motor.desmontar(); motores = []; };

  // ---------- 1. Elegir ----------
  const tarjeta = (p) => {
    const maqueta = el("span", { className: "maqueta-pagina", ariaHidden: "true" },
      ...bloquesDe(p).map((b, i) => enSuLugar(el("span", {}, dibujoDe(b.dibujo)), p.bloques[i])));
    const x = el("button", { type: "button", className: "tarjeta-pagina", onclick: () => ver(p) }, maqueta,
      el("span", { className: "nombre-pagina" }, insignia(p.icono, colorDe(p)), el("span", {}, el("b", { textContent: p.nombre }), el("small", { textContent: cuantos(p) }))),
      el("span", { className: "para-que", textContent: p.para_que }));
    x.dataset.id = p.id;
    x.style.setProperty("--c", colorDe(p));
    return x;
  };
  const lista = el("div", { className: "lista-paginas", role: "group", ariaLabel: "Páginas listas" }, ...PAGINAS.map(tarjeta));

  // ---------- 2. Verla entera ----------
  const vista = el("div", { className: "previa-pagina", role: "region", tabIndex: 0 });
  const boton = el("button", { type: "button", className: "principal", textContent: "Agregar a mi barra", onclick: (e) => ocupado(e.currentTarget, async () => {
    if (creando) return;
    if (bloques.apagados?.has("todos")) return avisar("Tus bloques programados están apagados: enciéndelos antes de agregar una página.");
    let hecha;
    creando = true;
    try { hecha = await agregar(elegida); } catch (x) { return avisar(x.message); } finally { creando = false; }
    // Si cerraste la ventana mientras tanto, no te saca de donde estás.
    if (d.open) { d.close(); abrirPagina(hecha.carpeta); }
    avisar(hecha.sinAceptar ? `«${hecha.titulo}» está en la barra, pero falta aceptar un bloque: mira su aviso.` : `«${hecha.titulo}» está en la barra`);
  }) });
  const volver = el("button", { type: "button", className: "volver-galeria", textContent: "‹ Todas las páginas", onclick: () => elegir() });
  const pie = el("footer", { className: "pie-pagina" },
    el("p", { textContent: "Queda una copia tuya. ¿Algo no te gusta? Clic derecho en el bloque (o deja el dedo apretado) y le pides a la IA que lo cambie." }), boton);

  function elegir() {
    const antes = elegida;
    soltar();
    elegida = null;
    titulo.textContent = "Galería de páginas";
    bajada.textContent = "Elige una para verla con tus datos. No cambia nada hasta que la agregas.";
    cara.replaceChildren();
    volver.hidden = pie.hidden = vista.hidden = true;
    vista.replaceChildren();
    lista.hidden = false;
    (lista.querySelector(`[data-id="${antes?.id}"]`) ?? lista.firstChild).focus();
  }
  function ver(p) {
    if (creando) return avisar("Todavía se está creando la página anterior.");
    soltar();
    elegida = p;
    titulo.textContent = p.nombre;
    bajada.textContent = p.para_que;
    cara.replaceChildren(insignia(p.icono, colorDe(p)));
    vista.ariaLabel = `Así se ve «${p.nombre}» con tus datos`;
    vista.replaceChildren(...bloquesDe(p).map((b, i) => {
      const dibujo = el("div", { className: "dibujo-bloque" });
      const seccion = enSuLugar(el("section", { className: "grupo-carpeta programado" }, el("h4", { textContent: b.nombre }), dibujo), p.bloques[i]);
      const m = motor(dibujo, { cual: `galeria-pagina:${p.id}:${b.id}`, tarjeta: seccion, puede: () => !!bloques.apagados && !bloques.apagados.has("todos"),
        fuente: async () => ({ nombre: b.nombre, codigo: await codigoDe(b), ...serviciosDelBoceto(manifiestoDe(b), { carpeta: null, conInternet: false, alEscribir: "Es una vista previa: al agregarla, esto ya funciona." }) }) });
      motores.push({ motor: m, permisos: b.permisos, firma: firmaDe(b.permisos) });
      return seccion;
    }));
    lista.hidden = true;
    volver.hidden = pie.hidden = vista.hidden = false;
    vista.scrollTop = 0;
    boton.focus({ preventScroll: true });
  }

  const d = flotante("Galería de páginas", lista, vista, pie);
  d.classList.add("galeria-paginas");
  const cabeza = d.querySelector("header"), titulo = cabeza.querySelector("h3");
  const cara = el("span", { className: "cara-pagina" }), bajada = el("p");
  cabeza.prepend(cara, el("div", {}, titulo, bajada));
  cabeza.before(volver);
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
