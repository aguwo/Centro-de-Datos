// La galería de páginas («Páginas listas»), igual a la maqueta que aprobó Agustín el 29-dic: se abre con «Agregar página» en
// la barra, con clic derecho en una página y en el buscador. Primero se elige (categorías, buscador y cada página por dentro);
// después se ve grande y se elige qué bloques traer. Todo con tus datos y sin poder escribir. «Agregar» crea una carpeta con
// copias tuyas de sus bloques y la deja en la barra.
import { el, db, datos, avisar, flotante, ocupado, recargar, sinTildes } from "./base.js";
import { motor, firmaDe } from "./programados.js";
import { serviciosDelBoceto } from "./boceto.js";
import { anchoEn } from "./grilla.js";
import { bloques, misBloques, archivarBloque, recargarBloques, yaPuesto } from "./bloques-datos.js";
import { copiar, codigoDe } from "./galeria-bloques.js";
import { manifiestoDe } from "./galeria-datos.js";
import { guardarPagina, abrirPagina } from "./pagina.js";
import { PAGINAS, bloquesDe, conSolo, vistaDePagina, nombreLibre } from "./galeria-paginas-datos.js";

// Primero todo lo que puede fallar sin escribir (los códigos); la fila de la página va al final, así una a medias nunca sale
// en la barra. Si algo falla, lo creado se archiva (se puede recuperar).
async function agregar(p) {
  // El tope de la base cuenta también los archivados: mejor decirlo antes que quedarse a medias.
  if (misBloques().length + p.bloques.length > 200) throw new Error("No caben: llegarías a más de 200 bloques programados.");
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
    const caja = porDentro(p, "grande"), casillas = bloquesDe(p).map((b) => el("input", { type: "checkbox", checked: true, value: b.id, onchange: () => { acomodar(caja, elegida()); agrega.disabled = !elegida().bloques.length; } }));
    const elegida = () => conSolo(p, casillas.filter((x) => x.checked).map((x) => x.value));
    const agrega = el("button", { type: "button", className: "principal", textContent: "Agregar a mi barra", onclick: (e) => ocupado(e.currentTarget, async () => {
      if (creando) return;
      if (bloques.apagados?.has("todos")) return avisar("Tus bloques programados están apagados: enciéndelos antes de agregar una página.");
      let hecha;
      creando = true;
      try { hecha = await agregar(elegida()); } catch (x) { return avisar(x.message); } finally { creando = false; }
      // Si cerraste la ventana mientras tanto, no te saca de donde estás.
      if (d.open) { d.close(); abrirPagina(hecha.carpeta); }
      avisar(hecha.sinAceptar ? `«${hecha.titulo}» está en la barra, pero falta aceptar un bloque: mira su aviso.` : `«${hecha.titulo}» está en la barra`);
    }) });
    const volver = el("button", { type: "button", className: "volver-galeria", textContent: "← Todas", onclick: () => elegir(p.id) });
    titulo.textContent = p.nombre;
    cabeza.replaceChildren(volver, titulo, cerrar);
    cuerpo.replaceChildren(cabeza, el("div", { className: "ver-pagina" },
      el("div", { className: "pagina-grande", role: "region", ariaLabel: `Así se ve «${p.nombre}» con tus datos`, tabIndex: 0 }, caja),
      el("div", { className: "lado-pagina" }, el("p", { textContent: p.para_que + "." }), el("b", { textContent: "Qué bloques traer" }),
        el("div", { role: "group", ariaLabel: "Qué bloques traer" }, ...casillas.map((x, i) => el("label", {}, x, bloquesDe(p)[i].nombre))), agrega,
        el("small", { textContent: "Queda como copia tuya: la cambias sin tocar la original. Muestra tus datos y no usa internet." }))));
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
