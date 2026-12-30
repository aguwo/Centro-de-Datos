// Paso 343: la galería de bloques listos. Sale con clic derecho en la página («Elegir de la galería») y desde el cuadro de
// «Crear bloque». El elegido se ve corriendo con tus datos, sin poder escribir (como un boceto); «Agregar» guarda una
// copia tuya y la deja al final de la página.
import { el, db, avisar, flotante, ocupado, datos } from "./base.js";
import { motor, firmaDe } from "./programados.js";
import { serviciosDelBoceto } from "./boceto.js";
import { dibujoDe } from "./galeria-formas.js";
import { usoDe } from "./bloques-panel.js";
import { bloques, misBloques, permitir, ponerEnFija, archivarBloque, recargarBloques } from "./bloques-datos.js";
import { GALERIA, manifiestoDe, nombreLibre } from "./galeria-datos.js";

export async function codigoDe(b) {
  const r = await fetch(new URL(`../bloques/galeria/${b.id}.js`, import.meta.url));
  if (!r.ok) throw new Error("No se encontró su código.");
  return r.text();
}

// La copia nace como cualquier bloque propio: encendida, sin internet; como es tuya, escribe sin preguntar. Lo que lee ya
// se mostró aquí, así que no vuelve a salir el aviso de bloque nuevo. carpeta: la página que lo espera, o null (una fija).
export async function copiar(b, carpeta, { codigo, usados = [] } = {}) {
  const nombre = nombreLibre(b.nombre, [...misBloques().filter((x) => !x.archivado).map((x) => x.nombre), ...usados]);
  const { data, error } = await db.rpc("guardar_bloque", { p_bloque: null, p_nombre: nombre,
    p_para_que: b.para_que, p_codigo: codigo ?? await codigoDe(b), p_manifiesto: manifiestoDe(b), p_pagina: carpeta });
  const id = data?.[0]?.id;
  if (error || !id) throw new Error(error?.message ?? "No se pudo guardar.");
  const aceptada = await permitir(id, 1, { encendido: true, internet: false, escribir: false });
  return { id, nombre, aceptada };
}
async function guardarCopia(b, pagina) {
  const { id, aceptada } = await copiar(b, pagina.carpeta ?? null);
  // En una página fija, si no quedó puesto se archiva: no debe quedar una copia suelta que no se ve.
  if (pagina.fija && !(await ponerEnFija(id, pagina.fija))) { await archivarBloque(id, true); return null; }
  await recargarBloques();
  return { aceptada };
}

export function abrirGaleria(pagina) {
  let elegido = null, motorVista = null, vieja = "";
  const lista = el("div", { className: "opciones-forma lista-galeria", role: "group", ariaLabel: "Bloques listos" });
  const vista = el("div", { className: "previa-forma", role: "region", ariaLabel: "Así se vería" });
  const uso = el("p", { className: "pista", role: "status" });
  const agregar = el("button", { type: "button", className: "principal", textContent: "Agregar a la página", onclick: (e) => ocupado(e.currentTarget, async () => {
    const b = elegido;
    let copia;
    try { copia = await guardarCopia(b, pagina); } catch (x) { return avisar(x.message); }
    if (!copia) return;
    d.close();
    avisar(copia.aceptada ? `«${b.nombre}» quedó al final de «${pagina.nombre}»` : `«${b.nombre}» quedó al final de «${pagina.nombre}», pero falta aceptarlo: mira su aviso.`);
  }) });

  function elegir(b) {
    if (b === elegido) return;
    elegido = b;
    for (const x of lista.children) x.ariaPressed = String(x.dataset.id === b.id);
    motorVista?.desmontar();
    const dibujo = el("div", { className: "dibujo-bloque" });
    const tarjeta = el("section", { className: "grupo-carpeta programado" }, el("h4", { textContent: b.nombre }), dibujo);
    vista.replaceChildren(tarjeta);
    const manifiesto = manifiestoDe(b);
    vieja = firmaDe(b.permisos);
    motorVista = motor(dibujo, { cual: "galeria:" + b.id, tarjeta, puede: () => !!bloques.apagados && !bloques.apagados.has("todos"),
      fuente: async () => ({ directo: true, nombre: b.nombre, codigo: await codigoDe(b), ...serviciosDelBoceto(manifiesto, { carpeta: pagina.carpeta ?? null, conInternet: false, alEscribir: "Es una vista previa: al agregarlo, esto ya funciona." }) }) });
    const { lee, escribe } = usoDe(manifiesto);
    uso.textContent = `${lee}.${escribe ? ` ${escribe}, cuando tocas.` : " No escribe."} No usa internet. Queda como copia tuya: después le puedes pedir cambios.`;
  }
  lista.append(...GALERIA.map((b) => {
    // En el celular la vista previa queda debajo de la lista: al tocar uno se baja hasta ella y «Agregar».
    const x = el("button", { type: "button", className: "opcion-forma", onclick: () => { elegir(b); if (matchMedia("(max-width: 700px)").matches) agregar.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); } }, dibujoDe(b.dibujo),
      el("span", {}, el("b", { textContent: b.nombre }), el("small", { textContent: b.para_que })));
    x.dataset.id = b.id;
    return x;
  }));

  const d = flotante("Bloques listos",
    el("div", { className: "galeria-nueva" }, lista, el("div", { className: "lado-galeria" }, vista, uso)),
    el("footer", { className: "pie-forma" }, el("button", { type: "button", textContent: "Cancelar", onclick: () => d.close() }), agregar));
  d.classList.add("dialogo-forma");
  // La vista previa sigue los cambios del centro y el apagado, igual que un bloque puesto.
  const alCambiar = () => {
    motorVista?.revisar();
    const firma = firmaDe(elegido.permisos);
    if (firma !== vieja) { vieja = firma; motorVista?.cambio(); }
  };
  document.addEventListener("bloques", alCambiar);
  document.addEventListener("datos", alCambiar);
  d.addEventListener("close", () => { motorVista?.desmontar(); motorVista = null; document.removeEventListener("bloques", alCambiar); document.removeEventListener("datos", alCambiar); }, { once: true });
  elegir(GALERIA[0]);
  lista.firstChild.focus();
}
