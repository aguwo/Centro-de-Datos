// Mover, estirar y vestir los bloques de una página Normal, sin grilla. Es el boceto aprobado por Agustín el 31-dic-2026
// («Bloques libres»), llevado a la web igual; lo que se hace con un bloque sale como íconos sobre el elegido, como pidió.
// Las cuentas (guías, topes, orden del celular) están en libre-datos.js; dónde se guarda, en pagina.js.
//
// Los bloques son los hijos .grupo-carpeta de «cuerpo», con data-i (su lugar en la lista). Aquí solo se les pone posición
// y tamaño: nunca se sacan ni se reordenan en la página, porque un bloque que sale se recarga entero.
import { el, avisar, avisarError, enLaWeb } from "./base.js";
import { icono } from "./dibujos.js";
import { menuEn } from "./menu.js";
import { dibujoDe } from "./galeria-formas.js";
import { deslizable } from "./mover-bloques.js";
import { medidaEn, filasPara } from "./grilla.js";
import { SELECTOR } from "./vista-carpeta.js";
import { COLORES, FONDOS, MINIMO_H, ENTRE_CELULAR, IMAN, entre, enPx, aLugar, lugaresDe, encimaDe, conCapa, hueco, movido, estirado,
  ordenCelular, ordenAlSoltar, vaLibre, copiaPara, fondoDeFabrica } from "./libre-datos.js";

const LADOS = ["n", "e", "s", "w", "ne", "nw", "se", "sw"];
const quieta = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const igual = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** Cómo se ve un bloque: su color, su fondo, su borde y si muestra el título. También en Fija y en Lienzo. */
export function vestirBloque(x, s) {
  const a = s.apariencia ?? {};
  // El vidrio de fábrica va aparte de data-fondo: así en Libreta, que no tiene vidrio, el bloque queda como sin elegir.
  for (const [k, v] of Object.entries({ fondo: a.fondo !== "liso" && a.fondo, deVidrio: !a.fondo && fondoDeFabrica(s) === "vidrio" && "si", borde: a.borde && "si", titulo: a.titulo === false && "no", color: a.color })) v ? (x.dataset[k] = v) : delete x.dataset[k];
}

/**
 * o: secciones() las de ahora; aqui(s) si es de la parte a la vista; normal() si la página es Normal; editando();
 * cambiar(nuevas, foco) deja el borrador nuevo y redibuja; clave(s) y heredar(nueva, vieja): la clave fija de una sección;
 * nombre(s); acciones(i) { pedir, propiedades }; nuevos() lo que se puede agregar; listo(); tope: cuántos caben; redibujar().
 */
export function bloquesLibres(cuerpo, o) {
  let activo = false, elegido = null, guias = true, g = null, pendiente = null, sordo = false, k = 1, ultimoAncho = 0, corte = null;
  let base = null, atras = [], adelante = [], ultimo = {}, dock = null, ventana = null, duenno = null;
  const puestos = new Map(); // clave -> dónde estaba, para que un bloque redibujado siga desde ahí
  const S = () => o.secciones(), nodo = (i) => cuerpo.querySelector(`:scope > .grupo-carpeta[data-i="${i}"]`);
  const celular = () => matchMedia("(max-width: 700px)").matches || !!cuerpo.closest(".vista-celular");
  const vistos = () => S().flatMap((_, i) => { const x = nodo(i); return x && !x.hidden ? [i] : []; });
  const indice = (clave) => S().findIndex((s) => o.clave(s) === clave);
  const ancho = () => cuerpo.clientWidth;

  // ---------- Lo que va encima mientras editas: guías, medida e íconos ----------
  const guiaV = el("i", { className: "guia-bloque de-lado de-edicion" }), guiaH = el("i", { className: "guia-bloque de-edicion" });
  const medida = el("span", { className: "medida-libre de-edicion" }), iconos = el("div", { className: "iconos-bloque de-edicion", role: "toolbar", ariaLabel: "Opciones del bloque", hidden: true });
  const extras = () => (o.editando() ? [guiaV, guiaH, medida, iconos] : []);

  // ---------- Dibujar ----------
  // Los que no tienen lugar van como en la grilla: con las filas que pide su contenido.
  const filasDeVerdad = (s, x) => (s.lugar || !s.programado || !(x?.altoDelContenido?.() > 24) ? undefined : filasPara(x.altoDelContenido(), { fila: 120, gap: 12, minimo: medidaEn(4, s).h }));
  const lugaresAhora = (secs, ids) => lugaresDe(secs, secs.map((s, j) => filasDeVerdad(s, nodo(ids[j]))));
  function altoCelular(s, x) {
    if (s.cel?.alto) return s.cel.alto;
    const suyo = x.altoDelContenido?.();
    return suyo > 24 ? entre(Math.ceil(suyo), 76, 912) /* siete filas, lo mismo que en la grilla */ : medidaEn(2, s).h * 132 - 12; // nunca el alto del computador
  }
  function poner(x, r, z) {
    Object.assign(x.style, { translate: `${r.x.toFixed(1)}px ${r.y.toFixed(1)}px`, width: r.w.toFixed(1) + "px", height: r.h.toFixed(1) + "px", zIndex: z });
    x.classList.toggle("mini", r.w < 170 || r.h < 104);
    x.classList.toggle("micro", r.h < 76);
    // Las reglas de siempre por tamaño (un número de una fila pierde lo que sobra) miran el tamaño de verdad.
    x.dataset.ancho = entre(Math.round((r.w / ancho()) * 4), 1, 4);
    x.dataset.alto = r.h < 190 ? 1 : r.h < 320 ? 2 : 3;
  }
  // Dónde va cada uno ahora: { ids, rects, z, cel }. Con un gesto en curso, el que se mueve va con el puntero.
  function mapa() {
    const cel = celular(), ids = vistos(), secs = ids.map((i) => S()[i]);
    if (!cel) {
      const l = lugaresAhora(secs, ids), rects = l.map((x) => enPx(x, ancho()));
      if (g?.r && g.k >= 0 && !g.cel) rects[g.k] = g.r;
      return { cel, ids, secs, lugares: l, rects };
    }
    const altos = secs.map((s, j) => altoCelular(s, nodo(ids[j]))), orden = g?.orden ?? ordenCelular(secs), rects = [];
    if (g?.alto) altos[g.k] = g.alto;
    let y = 0;
    for (const j of orden) { rects[j] = { x: 0, y: g?.orden && j === g.k ? g.y : y, w: ancho(), h: altos[j] }; y += altos[j] + ENTRE_CELULAR; }
    return { cel, ids, secs, lugares: null, rects, altos, orden, fin: y };
  }
  function colocar() {
    const ids = vistos(), cel = celular(), editando = o.editando(), libre = o.normal() && ids.length > 0 && (editando || vaLibre(ids.map((i) => S()[i]), cel));
    if (!libre) {
      if (!cuerpo.classList.contains("libre")) return;
      cuerpo.classList.remove("libre", "en-celular");
      cuerpo.style.height = "";
      for (const x of cuerpo.children) { x.classList.remove("mini", "micro"); Object.assign(x.style, { translate: "", width: "", height: "", zIndex: "" }); x.acomodar?.(); }
      return;
    }
    cuerpo.classList.add("libre");
    cuerpo.classList.toggle("en-celular", cel);
    if (!ancho()) return; // escondida: se acomoda al verse
    ultimoAncho = ancho();
    const m = mapa(), fijos = [];
    m.ids.forEach((i, j) => {
      const x = nodo(i), clave = o.clave(S()[i]), antes = puestos.get(clave);
      if (editando && antes && antes.x !== x) fijos.push([x, antes.r]); // recién dibujado: parte donde estaba el de antes
      else if (editando && !antes && puestos.size && !g) { x.classList.add("entra"); setTimeout(() => x.classList.remove("entra"), 400); }
      puestos.set(clave, { x, r: m.rects[j] });
    });
    if (fijos.length) {
      cuerpo.classList.add("quieto");
      for (const [x, r] of fijos) poner(x, r, 1);
      cuerpo.offsetWidth; // que el navegador tome el punto de partida antes de mover
      cuerpo.classList.remove("quieto");
    }
    m.ids.forEach((i, j) => poner(nodo(i), m.rects[j], g?.movio && g.k === j && g.tipo !== "estirar" ? 9990 : m.cel ? 1 : m.lugares[j].z));
    const fin = m.cel ? m.fin - ENTRE_CELULAR : Math.max(0, ...m.rects.map((r) => r.y + r.h));
    cuerpo.style.height = fin + (editando ? 140 : 0) + "px";
    ponerIconos(m);
  }
  const sinMover = (f) => { cuerpo.classList.add("quieto"); f(); cuerpo.offsetWidth; requestAnimationFrame(() => requestAnimationFrame(() => cuerpo.classList.remove("quieto"))); };

  // ---------- Los íconos del bloque elegido ----------
  const enPantalla = () => { const c = deslizable(cuerpo); return c === document.scrollingElement ? { top: 0, bottom: innerHeight } : c.getBoundingClientRect(); };
  function ponerIconos(m) {
    const i = elegido === null ? -1 : indice(elegido), j = m.ids.indexOf(i);
    iconos.hidden = !activo || j < 0 || !!g?.movio;
    if (iconos.hidden) return;
    const r = m.rects[j], w = iconos.offsetWidth, h = iconos.offsetHeight, alto = h + 10, marco = enPantalla(), arriba = cuerpo.getBoundingClientRect().top;
    const libre = (y) => arriba + y * k >= marco.top && arriba + (y + h) * k <= marco.bottom - (dock ? dock.offsetHeight + 28 : 0);
    // Encima del bloque; si ahí no se ven (es el primero, o el borde de la pantalla), debajo; si tampoco, adentro.
    const y = [r.y - alto, r.y + r.h + 10].find(libre) ?? entre((marco.top - arriba) / k + 8, r.y + 8, Math.max(r.y + 8, r.y + r.h - alto));
    iconos.style.translate = `${entre(r.x + r.w / 2 - w / 2, 0, Math.max(0, ancho() - w))}px ${y}px`;
  }
  // Todo lo que se puede hacer con un bloque: sale como íconos (elegido) y con su nombre en el clic derecho.
  function acciones(i) {
    const { pedir, propiedades, anterior, original, unico } = o.acciones(i), s = S()[i], cel = celular(), m = mapa(), j = m.ids.indexOf(i), clave = o.clave(s);
    const una = (texto, icono, hacer, mas) => hacer && { texto, icono, hacer, ...mas };
    return [una("Pedir un cambio", "pedir", pedir), una("Apariencia", "pincel", () => apariencia(clave)), !unico && una("Duplicar", "duplicar", () => duplicar(clave)),
      ...(cel ? [una("Subir", "subir", () => correr(clave, -1), { apagado: m.orden[0] === j }), una("Bajar", "bajar", () => correr(clave, 1), { apagado: m.orden.at(-1) === j })]
        : [una("Traer al frente", "frente", () => capa(clave, true)), una("Enviar atrás", "atras", () => capa(clave, false))]),
      una("Volver a la versión anterior", "historial", anterior), una("Volver al original", "original", original),
      una("Propiedades", "info", propiedades), "-", una("Quitar", "quitar", () => quitar(clave), { peligro: true })].filter(Boolean);
  }
  function dibujarIconos() {
    const i = elegido === null ? -1 : indice(elegido), foco = iconos.contains(document.activeElement) && document.activeElement.ariaLabel;
    if (i < 0) return iconos.replaceChildren();
    iconos.replaceChildren(...acciones(i).map((a) => (a === "-" ? el("i", { ariaHidden: "true" })
      : el("button", { type: "button", className: a.peligro ? "peligro" : "", title: a.texto, ariaLabel: a.texto, disabled: !!a.apagado, onclick: a.hacer }, icono(a.icono)))));
    if (foco) (iconos.querySelector(`[aria-label="${foco}"]:not(:disabled)`) ?? iconos.querySelector("button"))?.focus({ preventScroll: true });
  }
  function elegir(clave) {
    if (elegido === clave) return;
    elegido = clave;
    vestir();
    dibujarIconos();
    if (cuerpo.classList.contains("libre") && ancho()) ponerIconos(mapa());
  }
  function vestir() {
    for (const i of vistos()) {
      const x = nodo(i), suyo = o.clave(S()[i]) === elegido;
      x.classList.toggle("elegido", activo && suyo);
      const tiene = x.querySelector(":scope > .tirador");
      if (activo && !tiene) x.append(...LADOS.map((l) => el("span", { className: `tirador t-${l}`, ariaHidden: "true" })), el("span", { className: "asa-bloque", ariaHidden: "true" }, icono("agarre")));
      if (!activo && tiene) for (const t of x.querySelectorAll(":scope > :is(.tirador, .asa-bloque)")) t.remove();
      if (activo) x.ariaLabel = `${o.nombre(S()[i])}. Flechas para moverlo, Mayús y flechas para cambiar su tamaño`;
    }
  }
  function ver(clave) {
    const x = nodo(indice(clave));
    if (!x) return;
    requestAnimationFrame(() => {
      x.scrollIntoView({ block: "center", behavior: quieta() ? "auto" : "smooth" });
      x.classList.add("luz");
      setTimeout(() => x.classList.remove("luz"), 1000);
    });
  }

  // ---------- Cambiar, con deshacer ----------
  // f recibe las secciones a la vista, ya con su lugar (o, en el celular, con su puesto), y devuelve las nuevas. Hasta el
  // primer cambio no se guarda ningún lugar: entrar y salir sin tocar nada deja la página como estaba.
  function cambiar(f, { junto, foco = true } = {}) {
    const antes = S(), ids = vistos(), secs = ids.map((i) => antes[i]), con = {};
    if (celular()) ordenCelular(secs).forEach((j, orden) => { con[j] = o.heredar({ ...secs[j], cel: { ...secs[j].cel, orden } }, secs[j]); });
    else lugaresAhora(secs, ids).forEach((lugar, j) => { con[j] = o.heredar({ ...secs[j], lugar }, secs[j]); });
    const listas = secs.map((s, j) => (igual(con[j], s) ? s : con[j])), quedan = f(listas);
    if (!quedan || (quedan.length === listas.length && quedan.every((s, j) => igual(s, listas[j])))) return false;
    const vivas = new Map(quedan.map((s) => [o.clave(s), s])), de = new Set(ids);
    const nuevas = antes.flatMap((s, i) => (!de.has(i) ? [s] : vivas.has(o.clave(s)) ? [vivas.get(o.clave(s))] : []));
    const habia = new Set(antes.map(o.clave));
    nuevas.push(...quedan.filter((s) => !habia.has(o.clave(s))));
    const t = Date.now();
    if (!(junto && ultimo.junto === junto && t - ultimo.t < 900)) atras.push(antes);
    ultimo = { junto, t };
    adelante = [];
    aplicar(nuevas, foco);
    return true;
  }
  const conFoco = () => (document.activeElement?.parentElement === cuerpo ? o.clave(S()[document.activeElement.dataset.i] ?? {}) : null);
  function aplicar(nuevas, foco = true) {
    const quien = foco ? conFoco() : null;
    o.cambiar(nuevas, quien ? nuevas.findIndex((s) => o.clave(s) === quien) : null);
  }
  // Cambiar solo una sección de las que se ven.
  const cambiarUna = (clave, f, op) => cambiar((l) => l.map((s, j) => (o.clave(s) === clave ? o.heredar(f(s, j, l), s) : s)), op);
  function ir(de, a) {
    if (!de.length || g) return;
    a.push(S());
    ultimo = {};
    cerrar();
    aplicar(de.pop());
  }
  function volver() {
    if (igual(S(), base)) return;
    atras.push(S()); adelante = []; ultimo = {};
    cerrar();
    aplicar(base);
    avisar("Volvió a como estaba", { texto: "Deshacer", hacer: () => activo && ir(atras, adelante) });
  }
  const conLugares = (l, nuevos) => l.map((s, j) => (igual(s.lugar, nuevos[j]) ? s : o.heredar({ ...s, lugar: nuevos[j] }, s)));
  const lugares = (l) => l.map((s) => s.lugar);
  const capa = (clave, alFrente) => cambiar((l) => conLugares(l, conCapa(lugares(l), l.findIndex((s) => o.clave(s) === clave), alFrente)));
  const conOrden = (l, orden) => l.map((s, j) => { const p = orden.indexOf(j); return s.cel?.orden === p ? s : o.heredar({ ...s, cel: { ...s.cel, orden: p } }, s); });
  function correr(clave, paso) {
    cambiar((l) => {
      const orden = ordenCelular(l), de = orden.indexOf(l.findIndex((s) => o.clave(s) === clave)), a = entre(de + paso, 0, orden.length - 1);
      orden.splice(a, 0, ...orden.splice(de, 1));
      return conOrden(l, orden);
    });
  }
  const cabe = () => S().filter((s) => s.programado !== SELECTOR).length < o.tope || (avisar(`Una página lleva hasta ${o.tope} bloques. Quita uno y prueba de nuevo.`), false);
  function duplicar(clave) {
    if (o.acciones(indice(clave)).unico || !cabe()) return;
    let nueva;
    cambiar((l) => {
      const j = l.findIndex((s) => o.clave(s) === clave), s = l[j], W = ancho();
      nueva = { ...s };
      if (s.programado) nueva.copia = copiaPara(S(), s.programado);
      if (s.lugar) { const r = enPx(s.lugar, W); nueva.lugar = aLugar({ ...r, x: entre(r.x + 24, 0, Math.max(0, W - r.w)), y: r.y + 24 }, W, Math.max(...l.map((x) => x.lugar?.z ?? 1)) + 1); }
      delete nueva.cel;
      if (s.cel?.alto) nueva.cel = { alto: s.cel.alto };
      const con = [...l, nueva];
      if (!l.some((x) => x.cel?.orden !== undefined)) return con;
      const orden = ordenCelular(l);
      orden.splice(orden.indexOf(j) + 1, 0, l.length);
      return conOrden(con, orden);
    });
    const s = S().at(-1);
    elegir(o.clave(s)); ver(o.clave(s));
  }
  async function quitar(clave) {
    const x = nodo(indice(clave)), nombre = o.nombre(S()[indice(clave)]);
    if (x && !quieta()) await x.animate({ opacity: [1, 0], scale: [1, 0.94] }, { duration: 160, easing: "ease-out", fill: "forwards" }).finished.catch(() => {});
    for (const a of x?.getAnimations() ?? []) a.cancel(); // la tarjeta se vuelve a usar: no puede quedar invisible
    if (!activo || indice(clave) < 0) return;
    const vecinos = mapa().ids, j = vecinos.indexOf(indice(clave)), otro = vecinos[j + 1] ?? vecinos[j - 1], cual = otro === undefined ? null : o.clave(S()[otro]);
    cambiar((l) => l.filter((s) => o.clave(s) !== clave));
    if (cual) nodo(indice(cual))?.focus({ preventScroll: true });
    const quedo = S();
    avisar(`Quitaste «${nombre}»`, { texto: "Deshacer", hacer: () => activo && (igual(S(), quedo) ? ir(atras, adelante) : avisar("Ya cambiaste otras cosas: usa Deshacer abajo.")) });
  }
  // Uno nuevo: donde lo soltaste (rect), o en el primer espacio libre.
  async function agregar(cual, rect) {
    if (cual.id !== SELECTOR && !cabe()) return; // el selector no cuenta
    let id;
    try { id = await cual.tomar(); } catch (e) { return avisarError(e.message); }
    if (!activo) return;
    const W = ancho(), c = deslizable(cuerpo), arriba = Math.max(0, (enPantalla().top - cuerpo.getBoundingClientRect().top) / k);
    cambiar((l) => {
      const nueva = o.nueva(id);
      if (celular()) return [...l, { ...nueva, cel: { orden: l.length } }];
      const w = tamanoNuevo(), r = rect ?? { ...hueco(l.map((s) => enPx(s.lugar, W)), w.w, w.h, W, arriba), ...w };
      return [...l, { ...nueva, lugar: aLugar(r, W, Math.max(0, ...l.map((s) => s.lugar.z)) + 1) }];
    });
    const s = S().at(-1);
    elegir(o.clave(s));
    if (!rect || c) ver(o.clave(s));
  }
  const tamanoNuevo = () => ({ w: Math.max(Math.min(280, ancho()), ancho() * 0.32), h: 264 });

  // ---------- Gestos: mover, estirar y, en el celular, ordenar ----------
  function partir(e, i, tipo, lados = "") {
    const c = deslizable(cuerpo), m = mapa(), j = m.ids.indexOf(i);
    k = cuerpo.getBoundingClientRect().width / cuerpo.offsetWidth || 1;
    g = { tipo, lados, k: j, clave: o.clave(S()[i]), cel: m.cel, pid: e.pointerId, x0: e.clientX, y0: e.clientY, c, sx: c.scrollLeft, sy: c.scrollTop, r0: m.rects[j], altos: m.altos,
      otros: m.rects.filter((_, n) => n !== j), orden0: m.orden, movio: false, p: { x: e.clientX, y: e.clientY, alt: e.altKey } };
  }
  function arrancar() {
    g.movio = true;
    cuerpo.classList.add("en-gesto");
    document.body.classList.add("moviendo-bloque");
    nodo(indice(g.clave))?.classList.add("moviendo");
    iconos.hidden = true;
    requestAnimationFrame(rodar);
  }
  // Cerca del borde de la pantalla, la página se desliza sola (y hacia abajo, crece).
  function rodar() {
    if (!g?.movio) return;
    const m = enPantalla(), y = g.p.y, abajo = m.bottom - 76, v = y < m.top + 56 ? -(m.top + 56 - y) / 5 : y > abajo - 56 && (y > g.y0 || g.rodo) ? (y - abajo + 56) / 5 : 0;
    if (v) {
      g.rodo = true;
      const a = g.c.scrollTop;
      if (v > 0 && !g.cel && g.c.scrollTop + g.c.clientHeight + v > g.c.scrollHeight - 2) cuerpo.style.height = cuerpo.offsetHeight + v + 20 + "px";
      g.c.scrollTop += entre(v, -16, 16);
      if (g.c.scrollTop !== a) paso();
    }
    requestAnimationFrame(rodar);
  }
  function paso() {
    const dx = (g.p.x - g.x0) / k + g.c.scrollLeft - g.sx, dy = (g.p.y - g.y0) / k + g.c.scrollTop - g.sy, con = { otros: g.otros, ancho: ancho(), iman: guias && !g.p.alt ? IMAN / k : 0 };
    const alto = cuerpo.offsetHeight;
    if (g.tipo === "orden") { g.y = Math.max(-20, g.r0.y + dy); g.orden = ordenAlSoltar(g.orden0, g.altos, g.k, g.y); return colocar(); }
    if (g.tipo === "alto") { g.alto = Math.max(MINIMO_H, Math.round(g.r0.h + dy)); return colocar(); }
    const { r, mx, my } = g.tipo === "mover" ? movido(g.r0, dx, dy, con) : estirado(g.r0, g.lados, dx, dy, con);
    g.r = r;
    colocar();
    if (g.rodo && cuerpo.offsetHeight < alto) cuerpo.style.height = alto + "px"; // la página que creció no se encoge a medio gesto
    linea(guiaV, mx, r, true);
    linea(guiaH, my, r, false);
    if (g.tipo === "estirar") {
      medida.textContent = `${Math.round(r.w)} × ${Math.round(r.h)}`;
      medida.classList.add("se-ve");
      medida.style.translate = `${entre(r.x + r.w / 2 - 40, 0, Math.max(0, ancho() - 90))}px ${r.y + r.h + 14}px`;
    }
  }
  function linea(x, m, r, v) {
    x.classList.toggle("se-ve", !!m);
    if (!m) return;
    const c = m.con ?? r, [a, t] = v ? ["y", "h"] : ["x", "w"], de = Math.min(c[a], r[a]) - 10, hasta = Math.max(c[a] + c[t], r[a] + r[t]) + 10;
    x.style.translate = v ? `${m.q - 0.75}px ${de}px` : `${de}px ${m.q - 0.75}px`;
    x.style[v ? "height" : "width"] = hasta - de + "px";
  }
  function acabar(anular) {
    if (!g) return;
    const q = g;
    g = null;
    cuerpo.classList.remove("en-gesto");
    document.body.classList.remove("moviendo-bloque");
    cuerpo.querySelector(":scope > .moviendo")?.classList.remove("moviendo");
    for (const x of [guiaV, guiaH, medida]) x.classList.remove("se-ve");
    if (!q.movio) return;
    if (anular || indice(q.clave) < 0) return colocar();
    let aviso = null;
    const cambio = cambiar((l) => {
      const j = l.findIndex((s) => o.clave(s) === q.clave);
      if (q.tipo === "orden") return q.orden && conOrden(l, q.orden);
      if (q.tipo === "alto") return q.alto && l.map((s, n) => (n === j ? o.heredar({ ...s, cel: { ...s.cel, alto: q.alto } }, s) : s));
      if (!q.r) return null;
      let nuevos = lugares(l).map((x, n) => (n === j ? aLugar(q.r, ancho(), x.z) : x));
      if (q.tipo === "mover") {
        const e = encimaDe(nuevos, j);
        if (e?.cuanto > 0.9) nuevos = conCapa(nuevos, j, true); // casi entero debajo de otro: se perdería
        else if (e?.cuanto > 0.15) aviso = o.nombre(l[e.i]);
      }
      return conLugares(l, nuevos);
    });
    if (!cambio) return o.redibujar();
    if (aviso) avisar(`Quedó detrás de «${aviso}»`, { texto: "Traer al frente", hacer: () => activo && capa(q.clave, true) });
  }

  // ---------- Una sola ventanita: apariencia, lista y galería ----------
  function cerrar() {
    if (!ventana) return;
    ventana.velo.remove(); ventana.caja.remove();
    ventana = null; duenno = null;
  }
  function abrir(clase, titulo, hijos, x, y, abajo) {
    const nace = ventana?.caja.classList.contains(clase) ? "" : " nace", era = nace ? null : ventana.caja, foco = era?.contains(document.activeElement) ? document.activeElement.dataset.foco : null;
    const caja = el("div", { className: `ventanita-bloques ${clase}${nace}`, role: "dialog", ariaLabel: titulo }, el("h2", { textContent: titulo }), ...hijos), velo = el("div", { className: "velo-bloques", onclick: cerrar });
    if (celular()) caja.classList.add("en-celular"), velo.classList.add("oscuro");
    const lugar = era && [era.style.left, era.style.top];
    cerrar();
    document.body.append(velo, caja);
    ventana = { caja, velo };
    if (lugar) [caja.style.left, caja.style.top] = lugar;
    else if (!celular()) {
      const r = caja.getBoundingClientRect();
      caja.style.left = enLaWeb(entre(x, 8, Math.max(8, innerWidth - r.width - 8))) + "px";
      caja.style.top = enLaWeb(entre(abajo ? y - r.height - 10 : y, 8, Math.max(8, innerHeight - r.height - 8))) + "px";
    }
    caja.onkeydown = (e) => {
      if (e.key !== "Tab") return;
      const l = [...caja.querySelectorAll("button:not(:disabled), input")], n = l.indexOf(document.activeElement);
      if (n === (e.shiftKey ? 0 : l.length - 1)) { e.preventDefault(); l.at(e.shiftKey ? -1 : 0).focus(); }
    };
    const primero = foco ? caja.querySelector(`[data-foco="${foco}"]`) : clase === "apariencia" ? caja.querySelector('[data-foco="nombre"]') : caja.querySelector("button");
    if (foco || !celular() || clase !== "apariencia") primero?.focus({ preventScroll: true }); // en el celular el teclado taparía la ventanita
  }
  function apariencia(clave) {
    const i = indice(clave), s = S()[i], a = s.apariencia ?? {}, r = nodo(i).getBoundingClientRect();
    const con = (cambio, op) => {
      cambiarUna(clave, (v) => { const nueva = { ...v, apariencia: { ...v.apariencia, ...cambio } }; for (const [q, x] of Object.entries(nueva.apariencia)) if (x === undefined) delete nueva.apariencia[q]; if (!Object.keys(nueva.apariencia).length) delete nueva.apariencia; return nueva; }, { foco: false, ...op });
      if (!op) apariencia(clave);
    };
    const boton = (foco, puesto, hacer, mas, ...hijos) => { const b = el("button", { type: "button", ariaPressed: String(puesto), onclick: hacer, ...mas }, ...hijos); b.dataset.foco = foco; return b; };
    const interruptor = (foco, texto, puesto, hacer) => { const c = el("input", { type: "checkbox", checked: puesto, onchange: () => hacer(c.checked) }); c.setAttribute("role", "switch"); c.dataset.foco = foco; return el("label", { className: "interruptor-bloque" }, texto, c); };
    const nombre = el("input", { maxLength: 60, value: o.nombre(s), oninput: () => con({ nombre: nombre.value.trim() && nombre.value.trim() !== o.nombreDeSiempre(s) ? nombre.value.trim() : undefined }, { junto: "nombre" + clave }) });
    nombre.dataset.foco = "nombre";
    const color = (c) => { const b = boton("c-" + (c ?? "no"), a.color === c, () => con({ color: c }), { ariaLabel: c ? COLORES[c] : "Sin color", title: c ? COLORES[c] : "Sin color", className: c ? "" : "sin-color" }, c ? "" : icono("no")); if (c) b.dataset.color = c; return b; };
    abrir("apariencia", "Apariencia", [
      el("label", { className: "campo-bloque" }, el("small", { textContent: "Nombre" }), nombre),
      el("div", {}, el("small", { textContent: "Color" }), el("div", { className: "colores-bloque" }, color(undefined), ...Object.keys(COLORES).map(color))),
      el("div", {}, el("small", { textContent: "Fondo" }), el("div", { className: "fondos-bloque" }, ...Object.entries(FONDOS).map(([f, texto]) => {
        const m = el("i"); m.dataset.fondo = f; if (a.color) m.dataset.color = a.color;
        return boton("f-" + f, (a.fondo ?? fondoDeFabrica(s)) === f, () => con({ fondo: f === fondoDeFabrica(s) ? undefined : f }), {}, m, texto);
      }))),
      el("div", {}, interruptor("titulo", "Mostrar el título", a.titulo !== false, (si) => con({ titulo: si ? undefined : false })), interruptor("borde", "Borde", !!a.borde, (si) => con({ borde: si || undefined }))),
    ], r.right + 312 < innerWidth ? r.right + 12 : r.left - 300, r.top);
    duenno = clave;
  }
  function lista(b) {
    const r = b.getBoundingClientRect(), m = mapa(), orden = m.cel ? m.orden : ordenCelular(m.secs.map((s, j) => ({ lugar: m.lugares[j] })));
    abrir("lista", "Bloques de esta página", [el("p", { textContent: orden.length ? "Toca uno para ir a él." : "No hay ninguno todavía." }),
      el("ul", {}, ...orden.map((j) => {
        const clave = o.clave(m.secs[j]), tapa = !m.cel && (encimaDe(m.lugares, j)?.cuanto ?? 0) > 0.6;
        return el("li", {}, el("button", { type: "button", textContent: o.nombre(m.secs[j]), onclick: () => { cerrar(); elegir(clave); ver(clave); } }),
          tapa ? el("button", { type: "button", className: "secundario", textContent: "Traer al frente", onclick: () => { cerrar(); capa(clave, true); elegir(clave); ver(clave); } }) : "");
      })),
      m.cel ? el("button", { type: "button", className: "secundario entero", textContent: "Volver a como estaba", disabled: igual(S(), base), onclick: volver }) : ""], r.left, r.top, true);
  }
  function galeria(x, y, abajo, rect) {
    const cel = celular(), hay = o.nuevos();
    abrir("galeria", "Agregar un bloque", [el("p", { textContent: !hay.length ? "Ya están todos en esta página." : cel ? "Toca uno y queda al final." : "Arrástralo a su lugar, o tócalo y queda en el primer espacio libre." }),
      el("div", { className: "piezas-galeria" }, ...hay.map((b) => {
        const t = el("button", { type: "button", onclick: () => { if (sordo) return; cerrar(); agregar(b, rect && !cel ? rect : null); } }, el("span", { className: "muestra-galeria" }, dibujoDe(b.dibujo)), el("b", { textContent: b.nombre }), el("small", { textContent: b.detalle ?? "" }));
        t.onpointerdown = (e) => { if (e.pointerType === "mouse" && !e.button && !cel) pendiente = { b, x: e.clientX, y: e.clientY, pid: e.pointerId }; };
        t.ondragstart = (e) => e.preventDefault();
        return t;
      }))], x, y, abajo);
  }
  // Arrastrado desde la galería: una tarjeta de paso sigue al puntero, con las mismas guías, y al soltar queda el bloque.
  function desdeGaleria(e) {
    const { b } = pendiente, m = mapa(), c = deslizable(cuerpo), t = tamanoNuevo(), R = cuerpo.getBoundingClientRect();
    pendiente = null; sordo = true;
    k = R.width / cuerpo.offsetWidth || 1;
    ventana.caja.classList.add("ido"); ventana.velo.remove();
    const paso1 = el("div", { className: "bloque-nuevo de-edicion" }, el("b", { textContent: b.nombre }), dibujoDe(b.dibujo));
    cuerpo.append(paso1);
    g = { tipo: "mover", nuevo: b, fantasma: paso1, k: -1, pid: e.pointerId, x0: e.clientX, y0: e.clientY, c, sx: c.scrollLeft, sy: c.scrollTop, otros: m.rects, movio: false, p: { x: e.clientX, y: e.clientY, alt: e.altKey },
      r0: { x: entre((e.clientX - R.left) / k - t.w / 2, 0, Math.max(0, ancho() - t.w)), y: Math.max(0, (e.clientY - R.top) / k - 30), ...t } };
    arrancar();
    pasoNuevo();
  }
  function pasoNuevo() {
    paso();
    Object.assign(g.fantasma.style, { translate: `${g.r.x}px ${g.r.y}px`, width: g.r.w + "px", height: g.r.h + "px" });
    const fin = g.r.y + g.r.h + 140;
    if (cuerpo.offsetHeight < fin) cuerpo.style.height = fin + "px";
  }
  function soltar(anular) {
    const n = g.nuevo && g;
    acabar(anular || !!n);
    if (!n) return;
    n.fantasma.remove();
    cerrar();
    if (!anular) agregar(n.nuevo, n.r);
  }

  // ---------- La barra de abajo ----------
  const textoDock = (nombre, texto, hacer, mas = {}) => { const b = el("button", { type: "button", title: mas.title ?? texto, ariaLabel: mas.nombre ?? texto, className: mas.clase ?? "", onclick: () => hacer(b) }, nombre ? icono(nombre) : "", mas.soloIcono ? "" : el("span", { textContent: texto })); b.dataset.que = mas.que ?? ""; return b; };
  function ponerDock() {
    dock = el("div", { className: "dock-bloques", role: "toolbar", ariaLabel: "Editar la página" },
      textoDock("mas", "Bloque", (b) => { const r = b.getBoundingClientRect(); galeria(r.left, r.top, true); }, { nombre: "Agregar un bloque" }),
      textoDock("lista", "Bloques", lista, { nombre: "Bloques de esta página", clase: "corto" }),
      textoDock("guias", "Guías", (b) => { guias = !guias; b.ariaPressed = String(guias); avisar(guias ? "Guías encendidas. Con Alt apretado las ignoras." : "Guías apagadas: el bloque queda justo donde lo sueltas."); }, { clase: "solo-pc corto", que: "guias", title: "Guías de alineación" }),
      el("i"), textoDock("deshacer", "Deshacer", () => ir(atras, adelante), { soloIcono: true, que: "deshacer", title: "Deshacer (Ctrl Z)" }), textoDock("rehacer", "Rehacer", () => ir(adelante, atras), { soloIcono: true, que: "rehacer", title: "Rehacer (Ctrl Mayús Z)" }),
      el("i", { className: "solo-pc" }), textoDock(null, "Volver a como estaba", volver, { clase: "solo-pc", que: "volver" }), textoDock(null, "Listo", () => { cerrar(); o.listo(); }, { clase: "principal", que: "listo" }));
    dock.querySelector('[data-que="guias"]').ariaPressed = String(guias);
    document.body.append(dock);
  }
  function ponerBotones() {
    const b = (q) => dock.querySelector(`[data-que="${q}"]`), igualABase = igual(S(), base);
    b("deshacer").disabled = !atras.length; b("rehacer").disabled = !adelante.length; b("volver").disabled = igualABase;
    b("listo").disabled = !S().length && !igualABase; b("listo").title = b("listo").disabled ? "Vuelve a como estaba" : "";
  }

  // ---------- Entrar y salir de la edición: lo dice el borrador de la página ----------
  function empezar() {
    activo = true;
    base = S(); atras = []; adelante = []; ultimo = {}; elegido = null; puestos.clear();
    corte = new AbortController();
    const en = (x, t, f, mas) => x.addEventListener(t, f, { signal: corte.signal, ...mas });
    en(window, "pointermove", (e) => {
      if (e.pointerType === "mouse" && !(e.buttons & 1)) { pendiente = null; if (g && e.pointerId === g.pid) soltar(); return; } // se soltó fuera de la ventana
      if (pendiente && e.pointerId === pendiente.pid && Math.hypot(e.clientX - pendiente.x, e.clientY - pendiente.y) > 6) return desdeGaleria(e);
      if (!g || e.pointerId !== g.pid) return;
      g.p = { x: e.clientX, y: e.clientY, alt: e.altKey };
      if (!g.movio) { if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < 4) return; arrancar(); }
      g.nuevo ? pasoNuevo() : paso();
    });
    en(window, "pointerup", (e) => { pendiente = null; if (g && e.pointerId === g.pid) { sordo ||= g.movio; soltar(); } setTimeout(() => (sordo = false)); }); // el clic que sigue a un arrastre no elige otra cosa
    en(window, "pointercancel", (e) => { pendiente = null; sordo = false; if (g && e.pointerId === g.pid) soltar(true); });
    en(window, "touchmove", (e) => { if (g?.movio) e.preventDefault(); }, { passive: false });
    en(window, "keydown", tecla, { capture: true });
    en(window, "scroll", () => { if (!g && !iconos.hidden) ponerIconos(mapa()); }, { capture: true, passive: true });
    en(document, "pointerdown", (e) => { if (elegido && !g && !ventana && !e.target.closest(".grupo-carpeta, .dock-bloques, .iconos-bloque, #mensaje, .menu-contextual, dialog")) elegir(null); });
    ponerDock();
    // Fuera de la pantalla (otro apartado) la barra no se queda.
    const mira = new IntersectionObserver(([x]) => { if (dock) dock.hidden = !x.isIntersecting; if (!x.isIntersecting) cerrar(); });
    mira.observe(cuerpo.closest(".con-widgets") ?? cuerpo.parentElement);
    corte.signal.addEventListener("abort", () => mira.disconnect());
  }
  function terminar() {
    if (g) soltar(true);
    activo = false; elegido = null;
    corte.abort(); cerrar();
    dock.remove(); dock = null;
    puestos.clear();
  }
  function tecla(e) {
    const texto = e.target.matches?.("input:not([type=checkbox]), textarea, select, [contenteditable]"), c = e.ctrlKey || e.metaKey, t = e.key.toLowerCase();
    const mia = () => { e.preventDefault(); e.stopPropagation(); };
    if (dock.hidden || document.querySelector("dialog[open]") || e.target.closest?.(".menu-contextual")) return;
    if (e.key === "Escape") {
      if (g) { mia(); return soltar(true); }
      if (ventana) { mia(); const q = duenno; cerrar(); return nodo(indice(q))?.focus({ preventScroll: true }); }
      if (elegido) { mia(); elegir(null); }
      return;
    }
    if (texto || g) return;
    if (c && t === "z") { mia(); return e.shiftKey ? ir(adelante, atras) : ir(atras, adelante); }
    if (c && t === "y") { mia(); return ir(adelante, atras); }
    const x = e.target;
    if (x.parentElement !== cuerpo || !x.matches(".grupo-carpeta") || e.altKey) return;
    const clave = o.clave(S()[x.dataset.i]);
    if (c && t === "d") { mia(); return duplicar(clave); }
    if (e.key === "Delete" || e.key === "Backspace") { mia(); return quitar(clave); }
    const f = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!f) return;
    mia();
    elegir(clave);
    if (celular()) {
      if (!f[1]) return;
      if (!e.shiftKey) return correr(clave, f[1]);
      const alto = mapa().altos[mapa().ids.indexOf(indice(clave))];
      return void cambiarUna(clave, (s) => ({ ...s, cel: { ...s.cel, alto: Math.max(MINIMO_H, Math.round(alto) + f[1] * 10) } }), { junto: "alto" + clave });
    }
    const p = c ? 1 : 10, W = ancho();
    cambiarUna(clave, (s) => {
      const r = enPx(s.lugar, W), n = e.shiftKey ? estirado(r, f[0] ? "e" : "s", f[0] * p, f[1] * p, { ancho: W }).r : movido(r, f[0] * p, f[1] * p, { ancho: W }).r;
      return { ...s, lugar: aLugar(n, W, s.lugar.z) };
    }, { junto: "tecla" + clave });
    nodo(indice(clave))?.scrollIntoView({ block: "nearest" });
  }
  cuerpo.addEventListener("pointerdown", (e) => {
    if (!activo || g || e.button || !e.isPrimary || !o.editando()) return;
    const x = e.target.closest(".grupo-carpeta");
    if (!x || x.parentElement !== cuerpo) return;
    const i = Number(x.dataset.i), clave = o.clave(S()[i]), tirador = e.target.closest(".tirador"), asa = e.target.closest(".asa-bloque"), cel = celular(), era = elegido === clave;
    k = cuerpo.getBoundingClientRect().width / cuerpo.offsetWidth || 1;
    if (tirador) return partir(e, i, cel ? "alto" : "estirar", tirador.className.match(/t-(\w+)/)[1]);
    if (e.pointerType !== "mouse" && !asa && (cel || !era)) return; // con el dedo, lo que no está elegido deja deslizar la página
    elegir(clave);
    x.focus({ preventScroll: true });
    partir(e, i, cel ? "orden" : "mover");
  });
  cuerpo.addEventListener("click", (e) => { if (activo && !sordo && !e.composedPath().includes(iconos)) { const x = e.target.closest(".grupo-carpeta"); elegir(x?.parentElement === cuerpo ? o.clave(S()[x.dataset.i]) : null); } });
  cuerpo.addEventListener("focusin", (e) => { if (activo && !g && e.target.parentElement === cuerpo && e.target.matches(".grupo-carpeta:focus-visible")) elegir(o.clave(S()[e.target.dataset.i])); });
  let espera = 0;
  cuerpo.addEventListener("alto-de-bloque", () => { if ((!celular() && S().every((s) => s.lugar)) || g || espera) return; espera = requestAnimationFrame(() => { espera = 0; if (!g) colocar(); }); });
  new ResizeObserver(() => {
    if (!cuerpo.classList.contains("libre") || !ancho() || ancho() === ultimoAncho) return;
    if (g) soltar(true);
    // Al cruzar a celular puede volver a la grilla: la página se dibuja de nuevo.
    if (cuerpo.classList.contains("en-celular") !== celular()) return o.redibujar();
    sinMover(colocar);
  }).observe(cuerpo);
  matchMedia("(max-width: 700px)").addEventListener("change", () => { if (g) soltar(true); cerrar(); o.redibujar(); });

  return {
    extras, colocar, celular, ocupado: () => !!g,
    /** Después de cada dibujo de la página. */
    alDia() {
      const debe = o.editando();
      if (debe && !activo) empezar();
      if (!debe && activo) terminar();
      if (activo && elegido !== null && indice(elegido) < 0) elegido = null;
      vestir();
      if (activo) dibujarIconos();
      activo ? colocar() : sinMover(colocar);
      if (activo) ponerBotones();
    },
    /** Las secciones con el lugar que tienen ahora en la grilla, para empezar a editar sin que nada se mueva. */
    medidas(secciones, aqui) {
      const W = ancho();
      if (celular() || !W || !o.normal()) return secciones;
      if (cuerpo.classList.contains("libre")) return secciones;
      const R = cuerpo.getBoundingClientRect(), e = R.width / cuerpo.offsetWidth || 1;
      let z = 0;
      // Con partes, lo que va en todas no se edita aquí (queda arriba, libre-datos.js): los de esta parte se miden desde su primero.
      const tops = secciones.flatMap((s, i) => { const x = nodo(i); return x && !x.hidden && aqui(s) && s.programado !== SELECTOR && x.offsetHeight ? [x.getBoundingClientRect().top] : []; });
      const desde = secciones.some((s, i) => !aqui(s) && nodo(i) && !nodo(i).hidden) && tops.length ? Math.min(...tops) : null, sel = nodo(secciones.findIndex((s) => s.programado === SELECTOR))?.getBoundingClientRect();
      const y = (s, top) => (desde === null || s.programado === SELECTOR ? top - R.top : top - desde + (sel && sel.top < desde ? sel.bottom - R.top + ENTRE_CELULAR * e : 0)) / e;
      return secciones.map((s, i) => {
        const x = nodo(i);
        if (!x || x.hidden || !aqui(s) || !x.offsetHeight) return s;
        const r = x.getBoundingClientRect();
        return o.heredar({ ...s, lugar: aLugar({ x: (r.left - R.left) / e, y: y(s, r.top), w: r.width / e, h: r.height / e }, W, ++z) }, s);
      });
    },
    // Lo que se le hace a un bloque desde fuera de la edición: entra a editar con él elegido.
    con(clave, que) { elegir(clave); ver(clave); ({ apariencia, duplicar }[que] ?? (() => {}))(clave); },
    /** Clic derecho editando: lo mismo que los íconos, con su nombre; en lo vacío, agregar un bloque ahí. */
    menu(e) {
      e.preventDefault();
      if (g?.movio) return;
      if (g) acabar(true);
      if (e.target.closest(".de-edicion")) return;
      const x = e.target.closest(".grupo-carpeta"), W = ancho(), R = cuerpo.getBoundingClientRect();
      if (x && x.parentElement === cuerpo) {
        const i = Number(x.dataset.i);
        elegir(o.clave(S()[i]));
        return menuEn(e, [{ rotulo: o.nombre(S()[i]) }, ...acciones(i).filter((a) => !a.apagado)]);
      }
      const t = tamanoNuevo(), p = [e.clientX, e.clientY], rect = { x: entre((p[0] - R.left) / k, 0, Math.max(0, W - t.w)), y: Math.max(0, (p[1] - R.top) / k), ...t };
      menuEn(e, [{ texto: celular() ? "Agregar un bloque" : "Agregar un bloque aquí", icono: "mas", hacer: () => galeria(p[0], p[1], false, rect) }]);
    },
  };
}
