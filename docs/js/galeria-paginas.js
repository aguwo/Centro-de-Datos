// La galería de páginas: sale con clic derecho en una página, en el menú de una página de la barra y en el buscador. La
// elegida se ve con tus datos, sin poder escribir; «Agregar» crea una carpeta con copias tuyas de sus bloques y la deja en
// la barra. Se usa igual que la galería de bloques (galeria-bloques.js).
import { el, db, datos, avisar, flotante, ocupado, recargar } from "./base.js";
import { motor, firmaDe } from "./programados.js";
import { serviciosDelBoceto } from "./boceto.js";
import { dibujoDe } from "./galeria-formas.js";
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
  const { data, error } = await db.from("nodos").insert({ tipo_id: tipo.id, titulo }).select("id").single();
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
  let elegida = null, motores = [];
  const lista = el("div", { className: "opciones-forma lista-galeria", role: "group", ariaLabel: "Páginas listas" });
  const vista = el("div", { className: "previa-forma previa-pagina", role: "region", ariaLabel: "Así se vería", tabIndex: 0 });
  const uso = el("p", { className: "pista", role: "status" });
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
  const soltar = () => { for (const m of motores) m.motor.desmontar(); motores = []; };

  function elegir(p) {
    if (p === elegida) return;
    elegida = p;
    for (const x of lista.children) x.ariaPressed = String(x.dataset.id === p.id);
    soltar();
    vista.replaceChildren(...bloquesDe(p).map((b) => {
      const dibujo = el("div", { className: "dibujo-bloque" });
      const tarjeta = el("section", { className: "grupo-carpeta programado" }, el("h4", { textContent: b.nombre }), dibujo);
      const m = motor(dibujo, { cual: `galeria-pagina:${p.id}:${b.id}`, tarjeta, puede: () => !!bloques.apagados && !bloques.apagados.has("todos"),
        fuente: async () => ({ nombre: b.nombre, codigo: await codigoDe(b), ...serviciosDelBoceto(manifiestoDe(b), { carpeta: null, conInternet: false, alEscribir: "Es una vista previa: al agregarla, esto ya funciona." }) }) });
      motores.push({ motor: m, permisos: b.permisos, firma: firmaDe(b.permisos) });
      return tarjeta;
    }));
    vista.scrollTop = 0;
    uso.textContent = "Se crea una carpeta nueva en la barra, con copias tuyas de estos bloques: después los puedes cambiar, mover o quitar. No usan internet.";
  }
  lista.append(...PAGINAS.map((p) => {
    // En el celular la vista previa queda debajo de la lista: al tocar una se baja hasta ella y «Agregar».
    const x = el("button", { type: "button", className: "opcion-forma", onclick: () => { elegir(p); if (matchMedia("(max-width: 700px)").matches) boton.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); } }, dibujoDe(p.dibujo),
      el("span", {}, el("b", { textContent: p.nombre }), el("small", { textContent: p.para_que })));
    x.dataset.id = p.id;
    return x;
  }));

  const d = flotante("Páginas listas",
    el("div", { className: "galeria-nueva" }, lista, el("div", { className: "lado-galeria" }, vista, uso)),
    el("footer", { className: "pie-forma" }, el("button", { type: "button", textContent: "Cancelar", onclick: () => d.close() }), boton));
  d.classList.add("dialogo-forma");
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
  elegir(PAGINAS[0]);
  lista.firstChild.focus();
}
