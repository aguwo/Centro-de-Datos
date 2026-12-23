// Paso 307: los bloques programados de una página fija (Hoy, Finanzas...). Van en una franja al final, con la misma grilla y
// las mismas tarjetas que una página de carpeta (pagina.js). Sin bloques se ve solo «Crear bloque» (paso 311) y la página queda como siempre.
// No toca las ventanas de la página ni lo que guarda «Editar apartado»: va en su propia fila (paginas-fijas.js).
import { el, db, datos, escribir, avisar, flotante, ocupado } from "./base.js";
import { icono } from "./dibujos.js";
import { menuEn } from "./menu.js";
import { ponerSinMover } from "./pagina.js";
import { hacerMovibles, rejilla } from "./mover-bloques.js";
import { medidaEn, tamanoConTecla } from "./grilla.js";
import { limpiarSecciones, esProgramado, conPendientes, conCambio, topeDeVista } from "./vista-carpeta.js";
import { tarjetaProgramada, ponerTarjeta, programadosQueHay } from "./programados.js";
import { esperanEn, yaPuestoEn, guardandoFijos } from "./bloques-datos.js";
import { llaveDeFijos } from "./paginas-fijas.js";
import { TOPES } from "./receta.js";
import { escritorioActivo } from "./escritorio.js";
import { crearBloque } from "./crear-bloque.js";

/** La franja de un apartado: { seccion, dibujar }. */
export function franja(a) {
  const llave = llaveDeFijos(a.id);
  const acciones = el("div", { className: "acciones-franja" }), cuerpo = el("div", { className: "cuerpo-pagina" });
  const anuncio = el("p", { className: "para-lector", ariaLive: "polite" });
  const seccion = el("section", { className: "franja-bloques", ariaLabel: "Tus bloques", hidden: true },
    el("div", { className: "cabeza-franja" }, el("h2", { className: "titulo-bloque sobre-foto" }, icono("bloques"), "Tus bloques"), acciones), cuerpo, anuncio);
  const crear = crearBloque({ alCambiar: () => dibujar() });
  seccion.append(crear.caja);
  const tarjetas = new Map(), claves = new Map(); // id del bloque -> su tarjeta (dura entre dibujos), y su clave para animarla
  let borrador = null, antes = null, secciones = [], enfocar = null, avisado = false, de = null;

  const guardadas = () => limpiarSecciones(datos.disposiciones.get(llave)).filter(esProgramado);
  const cambiar = (nuevas) => { borrador = nuevas; dibujar(); };
  const empezar = () => { antes = borrador = secciones; dibujar(); acciones.querySelector(".principal")?.focus(); };
  const salir = () => { antes = borrador = null; dibujar(); (secciones.length ? acciones.querySelector("button") : titulo())?.focus(); };
  async function listo() {
    const nuevas = borrador, viejas = antes, tope = topeDeVista(nuevas);
    if (tope) return avisar(tope);
    if (JSON.stringify(nuevas) === JSON.stringify(viejas)) return salir();
    const guardado = guardandoFijos(() => (nuevas.length
      ? escribir(db.from("disposiciones").upsert({ apartado: llave, columnas: nuevas }, { onConflict: "owner_id,apartado" }), () => datos.disposiciones.set(llave, nuevas))
      : escribir(db.from("disposiciones").delete().eq("apartado", llave), () => datos.disposiciones.delete(llave))));
    // Los que esperaban y ya tienen su lugar, o que quitaste, dejan de esperar. Si no se guardó, siguen.
    const listos = esperanEn(a.id).filter((id) => [...nuevas, ...viejas].some((s) => s.programado === id));
    if (await guardado) { if (listos.length) await yaPuestoEn(a.id, listos); salir(); }
  }
  // Si ya no quedan bloques, el teclado vuelve al título de la página.
  const titulo = () => { const t = document.getElementById(a.id + "-titulo"); if (t) t.tabIndex = -1; return t; };
  const quitar = (i) => {
    enfocar = secciones.length > 1 ? Math.min(i, secciones.length - 2) : null;
    cambiar(secciones.filter((_, k) => k !== i));
    if (!secciones.length) acciones.querySelector("button")?.focus();
  };
  function agregar() {
    const hay = programadosQueHay((id) => secciones.some((s) => s.programado === id));
    const d = flotante("Poner un bloque", hay.length ? el("div", { className: "opciones-forma" }, ...hay.map((b) => el("button", { type: "button", className: "opcion-forma",
      onclick: () => { d.close(); enfocar = secciones.length; cambiar([...secciones, { programado: b.id }]); } }, el("span", {}, el("b", { textContent: b.nombre }), el("small", { textContent: b.detalle })))))
      : el("p", { className: "vacio", textContent: "Ya están todos en esta página. Para uno nuevo, termina de editar y toca «Crear bloque», al final de la página." }));
  }
  const mover = (orden, i, conTeclado) => {
    const nuevas = orden.map((k) => secciones[k]), j = nuevas.indexOf(secciones[i]);
    if (conTeclado) { enfocar = j; anuncio.textContent = `Bloque en el lugar ${j + 1} de ${nuevas.length}`; }
    cambiar(nuevas);
  };
  const tamano = (i, cambio, conTeclado) => {
    if (!cambio) return;
    if (conTeclado) enfocar = i;
    const nuevas = conCambio(secciones, i, cambio), { w, h } = medidaEn(rejilla(cuerpo).cols, nuevas[i]);
    anuncio.textContent = `${w} de ancho por ${h} de alto`;
    cambiar(nuevas);
  };
  const movibles = hacerMovibles(cuerpo, { activo: () => !!borrador, seccionDe: (i) => secciones[i], mover, tamano, redibujar: dibujar });
  cuerpo.onkeydown = (e) => {
    if (!borrador || e.target.parentElement !== cuerpo || !e.key.startsWith("Arrow") || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const i = Number(e.target.dataset.i);
    if (e.shiftKey) return tamano(i, tamanoConTecla(secciones[i], e.key, rejilla(cuerpo).cols), true);
    const j = i + (e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1);
    if (j < 0 || j >= secciones.length) return;
    const orden = secciones.map((_, k) => k);
    orden.splice(j, 0, ...orden.splice(i, 1));
    mover(orden, i, true);
  };
  // Editando, deslizar de lado con los dedos no pasa de sección. (Que arrastrar no mueva la cámara lo dice escritorio.js.)
  for (const t of ["touchstart", "touchend"]) seccion.addEventListener(t, (e) => { if (borrador) e.stopPropagation(); }, { passive: true });
  cuerpo.oncontextmenu = (e) => {
    if (borrador) return e.preventDefault(); // mantener el dedo levanta el bloque
    const opciones = tarjetas.get(secciones[e.target.closest(".grupo-carpeta")?.dataset.i]?.programado)?.opciones().filter(Boolean);
    if (opciones?.length) menuEn(e, opciones);
  };
  // Las ventanas de la página conservan el alto que tienen sin franja (sus listas se deslizan por dentro igual que siempre); si
  // no les alcanza, el de su contenido. En el celular cada una ya mide lo suyo. El alto nunca se suelta para medir: las
  // listas y la página perderían el lugar por donde ibas.
  let mira = null, medida = null;
  function conSuAlto() {
    const pagina = seccion.parentElement, g = pagina.querySelector(":scope > .columnas"), hay = !seccion.hidden && !seccion.classList.contains("solo-crear");
    const fijo = g && hay && escritorioActivo();
    if (fijo && !pagina.clientHeight) return; // escondida: se mide al mostrarla (el observador avisa)
    const y = pagina.scrollTop;
    if (g) g.style.height = fijo ? pagina.clientHeight - parseFloat(getComputedStyle(pagina).paddingBottom) - g.offsetTop + "px" : "";
    pagina.classList.toggle("con-franja", hay);
    if (!fijo) return;
    if (g.scrollHeight > g.clientHeight + 1) g.style.height = g.scrollHeight + "px";
    if (pagina.scrollTop !== y) pagina.scrollTop = y; // ponerlo igual cortaría un deslizamiento en curso (abrir «Crear bloque»)
    if (medida === g) return;
    // Una ventana que crece sola (algo que se despliega) también cuenta.
    medida = g;
    mira?.disconnect();
    mira = new ResizeObserver(conSuAlto);
    for (const x of [pagina, ...g.querySelectorAll(".ventana")]) mira.observe(x);
  }
  const boton = (textContent, onclick, mas) => el("button", { type: "button", textContent, onclick, ...mas });

  function dibujar() {
    if (!datos.cargado || !seccion.parentElement || movibles.ocupado()) return;
    if (de !== datos.yo) { de = datos.yo; borrador = antes = null; avisado = false; } // otra cuenta: lo que se editaba no es suyo
    const puestas = guardadas(), esperan = esperanEn(a.id), editando = !!borrador;
    secciones = borrador ?? conPendientes(puestas, esperan) ?? [];
    if (!editando && !avisado && esperan.some((id) => !secciones.some((s) => s.programado === id))) {
      avisado = true;
      avisar(`En «${a.nombre}» no caben más: una página lleva hasta ${TOPES.bloques} bloques. Quita uno y aparece el que falta.`);
    }
    const hay = editando || secciones.length > 0;
    crear.dibujar({ nombre: a.nombre, fija: a.id }, { ver: !editando, cuantosHay: secciones.length });
    seccion.hidden = !hay && crear.caja.hidden;
    seccion.classList.toggle("sin-bloques", !hay);
    seccion.classList.toggle("solo-crear", !hay && !crear.abierto()); // cabe en el margen de abajo: no mueve nada (estilos.css)
    conSuAlto();
    seccion.toggleAttribute("data-teclas", editando); // las flechas son del bloque, no del escritorio
    cuerpo.classList.toggle("editando-pagina", editando);
    const modo = `${editando}`;
    if (acciones.dataset.modo !== modo) {
      acciones.dataset.modo = modo;
      acciones.replaceChildren(...(editando ? [boton("+ Bloque", agregar), boton("Cancelar", salir), boton("Listo", (e) => ocupado(e.currentTarget, listo), { className: "principal" })]
        : [boton("Editar bloques", empezar)]));
    }
    if (editando) acciones.firstChild.disabled = secciones.length >= TOPES.bloques;
    for (const [id, t] of tarjetas) if (!secciones.some((s) => s.programado === id)) { t.desmontar(); tarjetas.delete(id); }
    const bloques = secciones.map((s, i) => {
      const id = s.programado, t = tarjetas.get(id) ?? tarjetas.set(id, tarjetaProgramada(id, a.id)).get(id);
      if (!claves.has(id)) claves.set(id, `${a.id}-b${claves.size + 1}`);
      t.actualizar({ carpeta: null, editando });
      return ponerTarjeta(t, s, i, { clave: claves.get(id), editando, quitar: () => quitar(i) });
    });
    ponerSinMover(cuerpo, bloques.length || !editando ? bloques : [el("p", { className: "vacio entero", textContent: "Sin bloques. Suma uno con «+ Bloque», o «Listo» para dejarla como estaba." })]);
    if (enfocar !== null) cuerpo.querySelector(`:scope > [data-i="${enfocar}"]`)?.focus();
    enfocar = null;
  }
  document.addEventListener("bloques", dibujar); // llegó uno nuevo, o cambió lo que espera
  return { seccion, dibujar };
}
