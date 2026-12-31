// Los tipos de una página: normal (se desliza hacia abajo, como siempre), fija (justa en la pantalla) y lienzo (un escritorio
// enorme donde cada cosa va donde quieras). Sirve igual para las páginas de carpeta (pagina.js) y las fijas (widgets.js): lo que
// la página dibuja no cambia, solo se mete en un marco mientras el tipo no es normal, y al volver sale tal como estaba.
// - Fija: se achica de a poco (hasta el 70 %) hasta que cabe; si ni así, cada ventana se desliza por dentro. Nada se esconde.
//   En el celular nada se achica: cada ventana ocupa la pantalla y se pasa a la otra deslizando de lado.
// - Lienzo: se arrastra cada cosa de su agarre o su título. En el celular se ve como lista (igual que el Escritorio).
// Editando, siempre normal: ahí se ordena la grilla.
import { el, datos, db, escribir, avisar, enLaWeb } from "./base.js";
import { ponerAntes } from "./mover-bloques.js";
import { llaveDeLienzo, limpiarLienzo, repartir, conLugares, lugarLimpio, verTodo, acercar } from "./subpaginas-datos.js";

const ancha = matchMedia("(min-width: 900px)"); // la misma del Escritorio
const NIVELES = [1, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7];
const avisadas = new Set();

/** redibujar(): dibuja la página; se llama al soltar si algo llegó mientras se arrastraba (ocupado() lo anota). hijos(): lo que va en el marco, en orden (cada uno vuelve a su lugar al salir). pagina(): la sección que se desliza. */
export function escenario({ hijos, pagina, redibujar }) {
  const mundo = el("div", { className: "mundo-pagina" }), marco = el("div", { className: "marco-pagina" }, mundo);
  let sitios = [], vistas = "", modo = "normal", clave = null, pedido = "normal", soltarModo = null, refrescarModo = null, arrastrando = false, saltado = false;
  // Las ventanas y bloques que se ven, cada uno con una clave que dura entre visitas.
  function cosas() {
    const veces = new Map();
    return [...mundo.querySelectorAll(".ventana, .grupo-carpeta, .bloque-archivos")]
      .filter((x) => { const p = x.parentElement.closest(".ventana, .grupo-carpeta, .bloque-archivos"); return !(p && mundo.contains(p)) && !x.closest("[hidden]"); })
      .map((x) => {
        const k = x.dataset.pieza ?? (x.matches(".bloque-archivos") ? "archivos" : "x"), n = (veces.get(k) ?? 0) + 1;
        veces.set(k, n);
        return { x, k: n > 1 ? `${k}#${n}` : k };
      });
  }
  // Una ventana que llega, se va o se esconde (los archivos aparecen después; al cambiar de pestaña): se acomoda de nuevo.
  const firma = () => cosas().map((c) => c.k).join();
  const ojoDeCosas = new MutationObserver(() => { if (arrastrando) return; const f = firma(); if (f !== vistas) { vistas = f; refrescarModo?.(); } });
  function quitar() {
    if (modo === "normal") return;
    ojoDeCosas.disconnect();
    soltarModo?.();
    soltarModo = refrescarModo = null;
    for (const [x, sitio] of sitios) { if (sitio.parentNode) { ponerAntes(sitio.parentNode, x, sitio); sitio.remove(); } }
    sitios = [];
    marco.remove();
    marco.className = "marco-pagina";
    delete pagina()?.dataset.tipo;
    modo = "normal";
  }
  function poner(tipo, cual) {
    pedido = tipo;
    const quiere = tipo === "lienzo" && !ancha.matches ? "normal" : tipo === "fija" && !ancha.matches ? "de-lado" : tipo;
    if (quiere !== modo || cual !== clave) {
      quitar();
      clave = cual;
      if (quiere !== "normal") {
        const van = hijos().filter(Boolean);
        sitios = van.map((x) => { const s = document.createComment("sitio"); ponerAntes(x.parentNode, s, x); return [x, s]; });
        sitios[0][1].before(marco);
        for (const x of van) ponerAntes(mundo, x, null);
        modo = quiere;
        marco.classList.add(quiere);
        pagina().dataset.tipo = quiere === "de-lado" ? "fija" : quiere;
        pagina().scrollTop = 0;
        ojoDeCosas.observe(mundo, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
        if (quiere === "fija") [refrescarModo, soltarModo] = fija();
        if (quiere === "lienzo") [refrescarModo, soltarModo] = lienzo();
      }
    }
    vistas = modo === "normal" ? "" : firma();
    refrescarModo?.();
  }
  ancha.addEventListener("change", () => { if (clave !== null && pagina()?.isConnected) poner(pedido, clave); });

  // ---------- Fija ----------
  function fija() {
    let nivel = 0, antes = "", espera = 0;
    const grillas = () => [...mundo.querySelectorAll(".cuerpo-pagina")].filter((g) => !g.closest("[hidden]"));
    const cabe = () => ![...mundo.querySelectorAll(".columna, .cuerpo-pagina, .franja-bloques")].some((x) => x.clientHeight && x.scrollHeight > x.clientHeight + 2);
    function ajustar() {
      const W = marco.clientWidth, H = marco.clientHeight, suyas = cosas();
      if (!W || !H) return;
      const ahora = `${W}x${H}:${suyas.map((c) => c.k)}`;
      if (ahora !== antes) { antes = ahora; nivel = 0; mirar(suyas); }
      const natural = () => { for (const g of grillas()) g.style.gridTemplateRows = g.style.maxHeight = ""; };
      const achicar = () => { mundo.style.zoom = NIVELES[nivel]; mundo.style.height = H / NIVELES[nivel] + "px"; };
      natural(); achicar();
      while (!cabe() && nivel < NIVELES.length - 1) { nivel++; achicar(); }
      const justa = cabe();
      // Una sola ventana larga (la Wiki, la Galería): achicar la letra no ayuda, se desliza por dentro.
      if (!justa && suyas.length === 1) { mundo.style.zoom = 1; mundo.style.height = H + "px"; }
      // Las filas de una grilla se reparten el alto: ni sobra ni falta.
      for (const g of grillas()) {
        if (g.closest(".franja-bloques")) continue;
        const filas = getComputedStyle(g).gridTemplateRows.split(" ").filter((f) => parseFloat(f) > 0).length;
        if (!filas || !g.querySelector(":scope > .grupo-carpeta:not([hidden])")) continue;
        const r = g.getBoundingClientRect(), alto = (Math.max(...[...g.children].map((x) => x.getBoundingClientRect().bottom)) - r.top) * (g.offsetHeight / (r.height || 1));
        g.style.maxHeight = Math.max(alto, 120) * 1.5 + "px"; // con poco adentro no se estira de más
        g.style.gridTemplateRows = `repeat(${filas}, minmax(0, 1fr))`;
      }
      if (!justa && suyas.length > 1 && !avisadas.has(clave)) { avisadas.add(clave); avisar("Hay más de lo que cabe en una pantalla: algunas ventanas se deslizan por dentro. También puedes repartirlas en subpáginas."); }
    }
    const pronto = () => { clearTimeout(espera); espera = setTimeout(() => { if (modo === "fija") ajustar(); }, 60); };
    const ojo = new ResizeObserver(pronto);
    const mirar = (suyas) => { ojo.disconnect(); ojo.observe(marco); for (const { x } of suyas) for (const y of [x, ...x.children]) ojo.observe(y); };
    ojo.observe(marco);
    return [ajustar, () => {
      clearTimeout(espera);
      ojo.disconnect();
      mundo.style.zoom = mundo.style.height = "";
      for (const g of mundo.querySelectorAll(".cuerpo-pagina")) g.style.gridTemplateRows = g.style.maxHeight = "";
    }];
  }

  // ---------- Lienzo ----------
  function lienzo() {
    const fin = new AbortController(), signal = fin.signal, suya = clave, guardada = "camara:" + suya;
    let cam = null, lugares = [], puestas = [], alAcomodar = 0;
    const leer = () => { try { const c = JSON.parse(localStorage.getItem(guardada)); return [c.x, c.y, c.z].every(Number.isFinite) && c.z > 0 ? c : null; } catch { return null; } };
    const dondeEstan = () => limpiarLienzo(datos.disposiciones.get(llaveDeLienzo(suya)));
    const capa = new Map(); // clave de la cosa -> su agarre y su esquina (van aparte: una ventana se vuelve a llenar sola)
    const altos = new Map(); // el alto en línea que traía cada una, para devolvérselo
    const cuanto = el("button", { type: "button", title: "Volver al 100 %", onclick: () => zoomA(1 / cam.z) });
    const boton = (textContent, ariaLabel, onclick) => el("button", { type: "button", textContent, ariaLabel, title: ariaLabel, onclick });
    const mandos = el("div", { className: "mandos-lienzo vidrio", role: "group", ariaLabel: "Acercar y alejar" },
      boton("−", "Alejar", () => zoomA(1 / 1.2)), cuanto, boton("+", "Acercar", () => zoomA(1.2)), boton("Ver todo", "Ver todo", () => mover(verTodo(lugares, marco.clientWidth, marco.clientHeight))));
    marco.append(mandos);
    marco.tabIndex = 0;
    marco.dataset.teclas = "";
    marco.ariaLabel = "Lienzo. Las flechas lo mueven, más y menos acercan y alejan";

    function mover(c, guardar = true) {
      cam = c;
      mundo.style.transform = `translate(${Math.round(c.x)}px, ${Math.round(c.y)}px) scale(${c.z})`;
      cuanto.textContent = Math.round(c.z * 100) + " %";
      if (guardar) try { localStorage.setItem(guardada, JSON.stringify(c)); } catch {}
    }
    const zoomA = (veces, px = marco.clientWidth / 2, py = marco.clientHeight / 2) => mover(acercar(cam, veces, px, py));
    function ubicar(x, l, i, libre) {
      Object.assign(x.style, { left: l.x + "px", top: l.y + "px", width: l.w + "px", height: libre ? "auto" : l.h + "px", zIndex: 2 * i });
      const a = capa.get(l.k);
      Object.assign(a.style, { left: l.x + "px", top: l.y + "px", width: l.w + "px", height: l.h + "px", zIndex: 2 * i + 1 });
    }
    function acomodar(verlo = false) {
      if (arrastrando) return;
      const hay = cosas(), guardado = dondeEstan(), con = new Set(guardado.map((l) => l.k));
      for (const { x } of puestas) if (!hay.some((c) => c.x === x)) ojo.unobserve(x);
      for (const { x, k } of hay) {
        if (!altos.has(x)) { altos.set(x, x.style.height); ojo.observe(x); }
        if (!con.has(k)) Object.assign(x.style, { width: repartir([{ k, cols: Number(x.dataset.ancho) || 2, h: 0 }], [])[0].w + "px", height: "auto" });
      }
      lugares = repartir(hay.map(({ x, k }) => ({ k, cols: Number(x.dataset.ancho) || 2, h: Math.max(90, x.offsetHeight) })), guardado);
      puestas = hay;
      for (const [k, a] of capa) if (!hay.some((c) => c.k === k)) { a.remove(); capa.delete(k); }
      const encima = new Map(guardado.map((l, i) => [l.k, i + 1]));
      hay.forEach(({ x, k }, i) => {
        if (!capa.has(k)) {
          const nombre = x.querySelector("h3, h4")?.firstChild?.textContent || "esta ventana";
          const asa = el("button", { type: "button", className: "asa-mover", ariaLabel: `Mover «${nombre}»: arrástralo o usa las flechas`, title: "Mover" });
          const esquina = el("button", { type: "button", className: "asa-tamano", ariaLabel: `Tamaño de «${nombre}»: arrástrala o usa las flechas`, title: "Cambiar el tamaño" });
          const a = el("div", { className: "asas-lienzo" }, asa, esquina);
          a.dataset.k = k;
          capa.set(k, a);
          mundo.append(a);
        }
        ubicar(x, lugares[i], encima.get(k) ?? 0, !con.has(k));
      });
      if ((!cam || verlo === true) && marco.clientWidth) mover(leer() ?? verTodo(lugares, marco.clientWidth, marco.clientHeight), false);
    }
    const ojo = new ResizeObserver(() => { cancelAnimationFrame(alAcomodar); alAcomodar = requestAnimationFrame(() => {
      // Mientras no la hayas movido nunca, la cámara sigue mostrando todo (los bloques crecen al llegar sus datos).
      const deFabrica = !dondeEstan().length && !leer();
      acomodar(deFabrica);
    }); });
    ojo.observe(marco);
    function guardar(l) {
      const nuevos = conLugares(dondeEstan(), lugares.map((x) => (x.k === l.k ? l : x)), l.k), llave = llaveDeLienzo(suya);
      if (!leer()) mover(cam); // desde que pones algo, la vista es tuya
      escribir(db.from("disposiciones").upsert({ apartado: llave, columnas: nuevos }, { onConflict: "owner_id,apartado" }), () => datos.disposiciones.set(llave, nuevos));
      acomodar();
    }
    const deDonde = (t) => t.closest?.(".asas-lienzo")?.dataset.k ?? puestas.find((c) => c.x.contains(t))?.k;

    marco.addEventListener("pointerdown", (e) => {
      if (e.button > 1 || arrastrando || mandos.contains(e.target)) return;
      const asa = e.target.closest(".asa-mover"), esquina = e.target.closest(".asa-tamano"), k = deDonde(e.target);
      const titulo = e.pointerType === "mouse" && !e.target.closest("button, a, input") && e.target.closest("h3, h4"), item = puestas.find((c) => c.k === k);
      const agarra = e.button === 0 && item && (asa || esquina || (titulo && titulo.parentElement === item.x));
      if (!agarra && k !== undefined && e.button === 0) return; // adentro de una ventana, lo suyo
      e.preventDefault();
      (asa ?? esquina ?? marco).focus({ preventScroll: true });
      const de = { x: e.clientX, y: e.clientY }, c0 = { ...cam }, i = lugares.findIndex((l) => l.k === k), l0 = lugares[i];
      let l = l0;
      arrastrando = true;
      marco.classList.add("arrastrando");
      marco.setPointerCapture(e.pointerId);
      const seguir = (m) => {
        if (m.pointerId !== e.pointerId) return;
        const dx = enLaWeb(m.clientX - de.x), dy = enLaWeb(m.clientY - de.y);
        if (!agarra) return mover({ ...cam, x: c0.x + dx, y: c0.y + dy });
        const [wx, wy] = [dx / cam.z, dy / cam.z];
        l = lugarLimpio(esquina ? { ...l0, w: l0.w + wx, h: l0.h + wy } : { ...l0, x: l0.x + wx, y: l0.y + wy });
        ubicar(item.x, l, 999, false);
      };
      const terminar = (m) => {
        if (m.pointerId !== undefined && m.pointerId !== e.pointerId) return;
        if (m.type === "keydown" && m.key !== "Escape") return;
        for (const t of ["pointermove", "pointerup", "pointercancel"]) marco.removeEventListener(t, t === "pointermove" ? seguir : terminar);
        removeEventListener("keydown", terminar, true);
        arrastrando = false;
        marco.classList.remove("arrastrando");
        if (agarra && m.type === "pointerup" && JSON.stringify(l) !== JSON.stringify(l0)) guardar(l); else acomodar();
        if (saltado) { saltado = false; redibujar(); } // lo que llegó mientras tanto
      };
      marco.addEventListener("pointermove", seguir);
      marco.addEventListener("pointerup", terminar);
      marco.addEventListener("pointercancel", terminar);
      addEventListener("keydown", terminar, true);
    }, { signal });
    // El agarre se ve al pasar por la ventana (con el dedo, siempre: estilos.css).
    marco.addEventListener("pointerover", (e) => { const k = deDonde(e.target); for (const [j, a] of capa) a.classList.toggle("aqui", j === k); }, { signal });
    marco.addEventListener("wheel", (e) => {
      if (mandos.contains(e.target)) return;
      if (!e.ctrlKey) for (const t of e.composedPath()) {
        if (t === marco) break;
        if (t instanceof Element && t.scrollHeight > t.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(t).overflowY)) return; // una lista larga se desliza ella
      }
      e.preventDefault();
      const r = marco.getBoundingClientRect(), paso = e.deltaMode === 1 ? 32 : 1;
      if (e.ctrlKey) return zoomA(Math.exp(-e.deltaY * paso * 0.002), enLaWeb(e.clientX - r.left), enLaWeb(e.clientY - r.top));
      const [dx, dy] = e.shiftKey && !e.deltaX ? [e.deltaY, 0] : [e.deltaX, e.deltaY];
      mover({ ...cam, x: cam.x - dx * paso, y: cam.y - dy * paso });
    }, { passive: false, signal });
    marco.addEventListener("scroll", () => marco.scrollTo(0, 0), { signal }); // enfocar algo lejano lo correría: lo mueve la cámara
    marco.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const hacia = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      const asa = e.target.closest?.(".asa-mover, .asa-tamano");
      if (hacia && asa) {
        e.preventDefault();
        const l = lugares.find((x) => x.k === asa.parentElement.dataset.k), n = e.shiftKey ? 80 : 16, [dx, dy] = [hacia[0] * n, hacia[1] * n];
        return guardar(lugarLimpio(asa.matches(".asa-mover") ? { ...l, x: l.x + dx, y: l.y + dy } : { ...l, w: l.w + dx, h: l.h + dy }));
      }
      if (e.target !== marco) return;
      if (hacia) mover({ ...cam, x: cam.x - hacia[0] * 80, y: cam.y - hacia[1] * 80 });
      else if (e.key === "+" || e.key === "-") zoomA(e.key === "+" ? 1.2 : 1 / 1.2);
      else return;
      e.preventDefault();
    }, { signal });
    return [acomodar, () => {
      fin.abort();
      cancelAnimationFrame(alAcomodar);
      ojo.disconnect();
      arrastrando = false;
      for (const a of capa.values()) a.remove();
      mandos.remove();
      marco.removeAttribute("tabindex"); marco.removeAttribute("aria-label"); delete marco.dataset.teclas;
      mundo.style.transform = "";
      for (const [x, alto] of altos) Object.assign(x.style, { left: "", top: "", width: "", height: alto, zIndex: "" });
    }];
  }
  return { poner, quitar, ocupado: () => arrastrando && (saltado = true), modo: () => modo };
}
