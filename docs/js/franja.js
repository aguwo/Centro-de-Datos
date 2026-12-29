// Paso 307: los bloques programados de una página fija (Hoy, Finanzas...). Van en una franja al final, con la misma grilla y
// las mismas tarjetas que una página de carpeta (pagina.js). Sin bloques no se ve nada y la página queda como siempre.
// Paso 329: solo se ven los bloques. Editarlos sale con clic derecho en uno; crear otro, con clic derecho en la página (menu.js).
// No toca las ventanas de la página ni lo que guarda «Editar apartado»: va en su propia fila (paginas-fijas.js).
import { el, db, datos, escribir, avisar, flotante, ocupado } from "./base.js";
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

// Medir obliga al navegador a acomodar la página entera. Las franjas que piden su alto en el mismo cuadro se miden juntas:
// primero se lee todo, después se escribe, y así se acomoda dos veces y no varias por cada apartado.
const porMedir = new Set();
function medirPronto(m) {
  if (!porMedir.size) requestAnimationFrame(medirJuntas);
  porMedir.add(m);
}
function medirJuntas() {
  const van = [...porMedir];
  porMedir.clear();
  const leidas = van.map((m) => m.leer()).filter(Boolean);
  for (const x of leidas) x.poner();
  const altos = leidas.map((x) => x.alto());
  leidas.forEach((x, i) => x.terminar(altos[i]));
}

/** La franja de un apartado: { seccion, dibujar }. */
export function franja(a) {
  const llave = llaveDeFijos(a.id);
  const acciones = el("div", { className: "acciones-franja" }), cuerpo = el("div", { className: "cuerpo-pagina" });
  const anuncio = el("p", { className: "para-lector", ariaLive: "polite" });
  const seccion = el("section", { className: "franja-bloques", ariaLabel: "Tus bloques", hidden: true }, acciones, cuerpo, anuncio);
  const crear = crearBloque({ alCambiar: () => dibujar() });
  seccion.append(crear.caja);
  const tarjetas = new Map(), claves = new Map(); // id del bloque -> su tarjeta (dura entre dibujos), y su clave para animarla
  let borrador = null, antes = null, secciones = [], enfocar = null, avisado = false, de = null;

  const guardadas = () => limpiarSecciones(datos.disposiciones.get(llave)).filter(esProgramado);
  const cambiar = (nuevas) => { borrador = nuevas; dibujar(); };
  const empezar = () => { antes = borrador = secciones; dibujar(); acciones.querySelector(".principal")?.focus(); };
  const salir = () => { antes = borrador = null; dibujar(); (cuerpo.querySelector(".mas-bloque") ?? titulo())?.focus({ preventScroll: true }); };
  async function listo() {
    if (JSON.stringify(borrador) === JSON.stringify(antes) || await guardar(borrador, antes)) salir();
  }
  // Deja esos bloques en la página. viejas: los que había, para saber cuáles quitaste. Devuelve si quedó.
  async function guardar(nuevas, viejas) {
    const tope = topeDeVista(nuevas);
    if (tope) { avisar(tope); return false; }
    const guardado = guardandoFijos(() => (nuevas.length
      ? escribir(db.from("disposiciones").upsert({ apartado: llave, columnas: nuevas }, { onConflict: "owner_id,apartado" }), () => datos.disposiciones.set(llave, nuevas))
      : escribir(db.from("disposiciones").delete().eq("apartado", llave), () => datos.disposiciones.delete(llave))));
    // Los que esperaban y ya tienen su lugar, o que quitaste, dejan de esperar. Si no se guardó, siguen.
    const listos = esperanEn(a.id).filter((id) => [...nuevas, ...viejas].some((s) => s.programado === id));
    if (!await guardado) return false;
    if (listos.length) await yaPuestoEn(a.id, listos);
    return true;
  }
  // Lo de «Editar bloque»: se guarda al tiro, sin pasar por la edición de la página.
  const lugarDe = (id) => secciones.findIndex((s) => s.programado === id);
  const cambiarUno = (id, cambio) => { if (borrador) return avisar("Termina de editar los bloques primero."); const i = lugarDe(id); if (i >= 0 && !borrador) guardar(conCambio(secciones, i, cambio), secciones); };
  async function quitarUno(id, nombre) {
    const i = lugarDe(id), s = secciones[i], cuenta = datos.yo;
    if (!s || borrador || !await guardar(secciones.filter((x) => x !== s), secciones)) return;
    avisar(`«${nombre}» ya no está en «${a.nombre}»`, { texto: "Deshacer", hacer: () => {
      if (datos.yo !== cuenta || borrador || lugarDe(id) >= 0) return;
      guardar([...secciones.slice(0, i), s, ...secciones.slice(i)], secciones);
    } });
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
      : el("p", { className: "vacio", textContent: "Ya están todos en esta página. Para uno nuevo, termina de editar y haz clic derecho en la página (o deja el dedo apretado): «Crear bloque»." }));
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
    if (e.target.matches("iframe[data-nodo]")) return; // una cosa dentro del bloque: su menú (clic-derecho.js)
    const opciones = tarjetas.get(secciones[e.target.closest(".grupo-carpeta")?.dataset.i]?.programado)?.opciones().filter(Boolean);
    if (opciones?.length) menuEn(e, opciones);
  };
  // Las ventanas de la página conservan el alto que tienen sin franja (sus listas se deslizan por dentro igual que siempre); si
  // no les alcanza, el de su contenido. En el celular cada una ya mide lo suyo. El alto nunca se suelta para medir: las
  // listas y la página perderían el lugar por donde ibas.
  let mira = null, medida = null;
  const medidor = { leer() {
    const pagina = seccion.parentElement, g = pagina.querySelector(":scope > .columnas"), hay = !seccion.hidden;
    const fijo = g && hay && escritorioActivo();
    if (!fijo) { // sin franja (o en el celular) no hay nada que medir
      if (g?.style.height) g.style.height = "";
      pagina.classList.toggle("con-franja", hay);
      return null;
    }
    if (!pagina.clientHeight) return null; // escondida: se mide al mostrarla (el observador avisa)
    const y = pagina.scrollTop, cabe = pagina.clientHeight - parseFloat(getComputedStyle(pagina).paddingBottom) - g.offsetTop + "px";
    return {
      poner() { g.style.height = cabe; pagina.classList.add("con-franja"); },
      alto: () => (g.scrollHeight > g.clientHeight + 1 ? g.scrollHeight : null),
      terminar(alto) {
        if (alto) g.style.height = alto + "px";
        if (pagina.scrollTop !== y) pagina.scrollTop = y; // ponerlo igual cortaría un deslizamiento en curso (abrir «Crear bloque»)
        if (medida !== g) mirarla(pagina, g);
      },
    };
  } };
  const conSuAlto = () => medirPronto(medidor);
  function mirarla(pagina, g) {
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
    acciones.hidden = !editando;
    conSuAlto();
    seccion.toggleAttribute("data-teclas", editando); // las flechas son del bloque, no del escritorio
    cuerpo.classList.toggle("editando-pagina", editando);
    if (editando && !acciones.firstChild) acciones.append(boton("+ Bloque", agregar), boton("Cancelar", salir), boton("Listo", (e) => ocupado(e.currentTarget, listo), { className: "principal" }));
    if (editando) acciones.firstChild.disabled = secciones.length >= TOPES.bloques;
    for (const [id, t] of tarjetas) if (!secciones.some((s) => s.programado === id)) { t.desmontar(); tarjetas.delete(id); }
    const bloques = secciones.map((s, i) => {
      const id = s.programado, t = tarjetas.get(id) ?? tarjetas.set(id, tarjetaProgramada(id, a.id)).get(id);
      if (!claves.has(id)) claves.set(id, `${a.id}-b${claves.size + 1}`);
      t.actualizar({ carpeta: null, editando, editar: { texto: "Editar bloques", hacer: empezar }, cambiar: (texto) => crear.cambiar(id, texto),
        seccion: s, panel: { cambiar: (cambio) => cambiarUno(id, cambio), quitar: () => quitarUno(id, t.seccion.ariaLabel) } });
      return ponerTarjeta(t, s, i, { clave: claves.get(id), editando, quitar: () => quitar(i) });
    });
    ponerSinMover(cuerpo, bloques.length || !editando ? bloques : [el("p", { className: "vacio entero", textContent: "Sin bloques. Suma uno con «+ Bloque», o «Listo» para dejarla como estaba." })]);
    if (enfocar !== null) cuerpo.querySelector(`:scope > [data-i="${enfocar}"]`)?.focus();
    enfocar = null;
  }
  document.addEventListener("bloques", dibujar); // llegó uno nuevo, o cambió lo que espera
  return { seccion, dibujar, opcionesDePagina: () => (borrador ? [] : crear.opciones()) };
}
