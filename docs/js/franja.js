// Paso 307: los bloques programados de una página fija (Hoy, Finanzas...). Van en una franja al final, con la misma grilla y
// las mismas tarjetas que una página de carpeta (pagina.js). Sin bloques no se ve nada y la página queda como siempre.
// Paso 329: solo se ven los bloques. Editarlos sale con clic derecho en uno; crear otro, con clic derecho en la página (menu.js).
// No toca las ventanas de la página ni lo que guarda «Editar apartado»: va en su propia fila (paginas-fijas.js).
import { el, db, datos, escribir, avisar, ocupado } from "./base.js";
import { menuEn } from "./menu.js";
import { ponerSinMover } from "./pagina.js";
import { hacerMovibles, rejilla } from "./mover-bloques.js";
import { medidaEn, tamanoConTecla } from "./grilla.js";
import { limpiarSecciones, esProgramado, conPendientes, conCambio, topeDeVista } from "./vista-carpeta.js";
import { vestirBloque } from "./libre.js";
import { tarjetaProgramada, ponerTarjeta, PROGRAMADOS } from "./programados.js";
import { paginasVivas, conCambiado } from "./menu-bloque.js";
import { bloques, esperanEn, yaPuestoEn, guardandoFijos } from "./bloques-datos.js";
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
    const nuevas = borrador, viejas = antes, tope = topeDeVista(nuevas);
    if (tope) return avisar(tope);
    if (JSON.stringify(nuevas) === JSON.stringify(viejas)) return salir();
    const guardado = guardar(nuevas);
    // Los que esperaban y ya tienen su lugar, o que quitaste, dejan de esperar. Si no se guardó, siguen.
    const listos = esperanEn(a.id).filter((id) => [...nuevas, ...viejas].some((s) => s.programado === id));
    if (await guardado) { if (listos.length) await yaPuestoEn(a.id, listos); salir(); }
  }
  const guardar = (nuevas) => guardandoFijos(() => (nuevas.length
    ? escribir(db.from("disposiciones").upsert({ apartado: llave, columnas: nuevas }, { onConflict: "owner_id,apartado" }), () => datos.disposiciones.set(llave, nuevas))
    : escribir(db.from("disposiciones").delete().eq("apartado", llave), () => datos.disposiciones.delete(llave))));
  // «Quitar» del menú: se guarda al tiro y se puede deshacer (vuelve a su lugar).
  async function quitarYa(id) {
    const i = secciones.findIndex((s) => s.programado === id);
    if (i < 0) return;
    const fue = secciones[i], esperaba = esperanEn(a.id);
    const quedan = secciones.filter((_, k) => k !== i);
    if (!await guardar(quedan)) return;
    await dejanDeEsperar(esperaba, [...quedan, fue]);
    dibujar();
    avisar(`Quitaste «${bloques.todos.get(id)?.nombre ?? PROGRAMADOS[id]?.nombre ?? "Bloque"}»`, { texto: "Deshacer", hacer: async () => {
      const hay = guardadas();
      if (!hay.some((s) => s.programado === id)) await guardar([...hay.slice(0, i), fue, ...hay.slice(i)]);
      dibujar();
    } });
  }
  // Deja de esperar solo lo que quedó puesto (o quitaste): con la página llena, los que no cupieron siguen esperando.
  const dejanDeEsperar = async (esperaban, vistos) => {
    const listos = esperaban.filter((id) => vistos.some((s) => s.programado === id));
    if (listos.length) await yaPuestoEn(a.id, listos);
  };
  paginasVivas.set(a.id, async (sale, entra, soloSiEsta) => {
    const esperaba = esperanEn(a.id), nuevas = conCambiado(conPendientes(guardadas(), esperaba) ?? [], sale, entra, soloSiEsta);
    if (!nuevas) return true;
    if (!await guardar(nuevas)) return false;
    await dejanDeEsperar(esperaba, nuevas);
    dibujar();
    return true;
  });
  // Si ya no quedan bloques, el teclado vuelve al título de la página.
  const titulo = () => { const t = document.getElementById(a.id + "-titulo"); if (t) t.tabIndex = -1; return t; };
  const quitar = (i) => {
    enfocar = secciones.length > 1 ? Math.min(i, secciones.length - 2) : null;
    cambiar(secciones.filter((_, k) => k !== i));
    if (!secciones.length) acciones.querySelector("button")?.focus();
  };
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
    if (e.target.matches(".caja-bloque:is([data-nodo], [data-registro])")) return; // una cosa dentro del bloque: su menú (clic-derecho.js)
    const suya = tarjetas.get(secciones[e.target.closest(".grupo-carpeta")?.dataset.i]?.programado);
    suya?.alClicDerecho(e);
  };
  // Las ventanas de la página conservan el alto que tienen sin franja (sus listas se deslizan por dentro igual que siempre); si
  // no les alcanza, el de su contenido. En el celular cada una ya mide lo suyo. El alto nunca se suelta para medir: las
  // listas y la página perderían el lugar por donde ibas.
  let mira = null, medida = null;
  const medidor = { leer() {
    const pagina = seccion.parentElement, g = pagina.querySelector(":scope > .columnas"), hay = !seccion.hidden;
    const fijo = g && hay && escritorioActivo() && !pagina.matches(".mundo-pagina"); // en una página fija o un lienzo, el alto lo pone tipo-pagina.js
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
    if (editando && !acciones.firstChild) acciones.append(boton("Cancelar", salir), boton("Listo", (e) => ocupado(e.currentTarget, listo), { className: "principal" }));
    for (const [id, t] of tarjetas) if (!secciones.some((s) => s.programado === id)) { t.desmontar(); tarjetas.delete(id); }
    const tarjetasPuestas = secciones.map((s, i) => {
      const id = s.programado, t = tarjetas.get(id) ?? tarjetas.set(id, tarjetaProgramada(id, a.id)).get(id);
      if (!claves.has(id)) claves.set(id, `${a.id}-b${claves.size + 1}`);
      t.actualizar({ carpeta: null, editando, clave: a.id, mover: empezar, quitar: () => quitarYa(id), cambiar: () => crear.cambiar(id), de: s.de });
      const x = ponerTarjeta(t, s, i, { clave: claves.get(id), editando, quitar: () => quitar(i) });
      vestirBloque(x, s);
      return x;
    });
    ponerSinMover(cuerpo, tarjetasPuestas.length || !editando ? tarjetasPuestas : [el("p", { className: "vacio entero", textContent: "Sin bloques. «Listo» para dejarla así, o «Cancelar» para dejarla como estaba." })]);
    if (enfocar !== null) cuerpo.querySelector(`:scope > [data-i="${enfocar}"]`)?.focus();
    enfocar = null;
    suya.alDibujar?.(); // en una página fija o un lienzo, ordenar los bloques se hace en la grilla de siempre
  }
  document.addEventListener("bloques", dibujar); // llegó uno nuevo, o cambió lo que espera
  const suya = { seccion, dibujar, editando: () => !!borrador, alDibujar: null, opcionesDePagina: () => (borrador ? [] : crear.opciones()) };
  suya.cambiar = (id) => crear.cambiar(id); // el selector de la página también se le pide a la IA
  return suya;
}
