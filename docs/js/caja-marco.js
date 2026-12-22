// Paso 305 (D1): lo que corre DENTRO de la caja de un bloque programado. Aquí solo hay dos funciones y sus topes;
// caja.js las pasa a texto y las mete en el iframe. No pueden usar nada de fuera de sí mismas (ni imports).
//
//   hilo()   va en un Worker, junto al código del bloque. Un hilo no tiene página: ni document, ni enlaces, ni
//            formularios, ni WebRTC, ni cómo navegar. Si se queda pegado, se corta sin trabar la web.
//   marco()  va en el iframe aislado. Recibe el HTML que pide dibujar el bloque, copia solo las etiquetas y atributos
//            de su lista y le avisa al hilo lo que tocas. Es código nuestro: el del bloque nunca corre aquí.

/** Lo que ve el bloque: el objeto `centro`. Es la única puerta hacia la web. */
export function hilo() {
  const mandar = self.postMessage.bind(self), oir = self.addEventListener.bind(self);
  // La muralla es la CSP del iframe, que el hilo hereda. Esto es una segunda capa: lo que un bloque no debe usar, ni existe.
  for (const n of ["fetch", "XMLHttpRequest", "WebSocket", "WebSocketStream", "EventSource", "WebTransport", "importScripts", "Worker", "SharedWorker",
    "BroadcastChannel", "indexedDB", "caches", "FontFace", "RTCPeerConnection", "Notification"])
    for (let o = self; o; o = Object.getPrototypeOf(o)) if (Object.hasOwn(o, n)) try { delete o[n]; } catch { /* no se deja borrar: queda la CSP */ }
  const esperan = new Map(), oyentes = { toque: [], cambio: [] };
  let n = 0;
  const texto = (e) => String(e?.message ?? e).slice(0, 300);
  self.fallo = (e) => mandar({ t: "error", texto: texto(e) });
  oir("error", (e) => { e.preventDefault(); self.fallo(e); });
  oir("unhandledrejection", (e) => { e.preventDefault(); self.fallo(e.reason); });
  oir("message", ({ data: m }) => {
    if (m.t === "ping") mandar({ t: "pong", n: m.n });
    else if (m.t === "respuesta") {
      const p = esperan.get(m.id);
      esperan.delete(m.id);
      if (p) m.ok ? p.bien(m.datos) : p.mal(new Error(m.error));
    } else if (m.t === "toque") for (const f of oyentes.toque) f(m.accion, m.valor);
    else if (m.t === "cambio") for (const f of oyentes.cambio) f();
  });
  const pedir = (op, que, datos) => new Promise((bien, mal) => {
    const texto = datos === undefined ? undefined : JSON.stringify(datos);
    esperan.set(++n, { bien, mal });
    mandar({ t: "pide", id: n, op, que: String(que), datos: texto });
  });
  self.centro = Object.freeze({
    /** Pide un dato a la web, que decide si lo entrega. Ej. await centro.leer("registros:habito") */
    leer: (que, datos) => pedir("leer", que, datos),
    /** Lo último que la web bajó de uno de sus sitios declarados: { texto, cuando }. La dirección va igual que en el manifiesto. */
    internet: (sitio) => pedir("internet", sitio),
    /** Escribir en el centro: la web lo confirma con la persona la primera vez. ref: el de algo que se leyó. No hay borrar. */
    crear: (tipo, datos) => pedir("crear", "nodos:" + tipo, datos ?? {}),
    cambiar: (tipo, ref, datos) => pedir("cambiar", "nodos:" + tipo, { ref, datos }),
    archivar: (tipo, ref) => pedir("archivar", "nodos:" + tipo, { ref }),
    anotar: (clase, datos) => pedir("anotar", "registros:" + clase, datos ?? {}),
    /** Dibuja el bloque entero. Lo que se toca lleva data-accion (y si quieres data-valor). */
    dibujar: (html, css = "") => mandar({ t: "dibuja", html: String(html), css: String(css) }),
    /** f(accion, valor) cuando se toca algo con data-accion. */
    alTocar: (f) => { oyentes.toque.push(f); },
    /** f() cuando cambiaron los datos que el bloque puede leer. */
    alCambiar: (f) => { oyentes.cambio.push(f); },
  });
}

/** El dibujante, dentro del iframe. T: los topes (TOPES de caja-reglas.js). */
export function marco(T) {
  const HTML = new Set("div span p h1 h2 h3 h4 h5 h6 b strong i em small br hr ul ol li dl dt dd table caption thead tbody tfoot tr th td section header footer figure figcaption time code pre button".split(" "));
  const SVG = new Set("svg g path rect circle ellipse line polyline polygon text tspan title desc".split(" "));
  const ATRIBUTOS = new Set(("class style title role tabindex hidden disabled lang dir datetime colspan rowspan scope width height " +
    "viewbox preserveaspectratio d x y x1 y1 x2 y2 cx cy r rx ry dx dy points transform pathlength fill fill-opacity fill-rule stroke stroke-width " +
    "stroke-opacity stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin opacity text-anchor dominant-baseline font-size font-weight").split(" "));
  const vale = (n) => ATRIBUTOS.has(n) || /^(aria|data)-[a-z0-9-]+$/.test(n);
  // El CSS también tiene lista: con filtros, animaciones o sombras a montones un dibujo chico deja pegada la web entera (el
  // iframe suele compartir proceso con ella, y ahí ni el vigía alcanza a cortarlo).
  const CSS = new RegExp("^(color|background|border|margin|padding|width|height|min-|max-|display$|flex|grid|gap|row-gap|column-gap|align|justify|place|order$|font|line-height|letter-spacing|" +
    "text-(align|anchor|decoration|transform|overflow|wrap|indent)|white-space|word-|overflow|opacity$|cursor|fill|stroke|position$|top$|left$|right$|bottom$|inset|z-index|transform$|box-sizing|vertical-align|" +
    "list-style|table-layout|visibility|outline|content$|aspect-ratio|pointer-events|user-select|-webkit-user-select|dominant-baseline|paint-order)");
  const podar = (estilo) => { for (const n of [...estilo]) if (!CSS.test(n)) estilo.removeProperty(n); };
  function podarReglas(de, cuenta) {
    for (let i = de.cssRules.length - 1; i >= 0; i--) {
      const x = de.cssRules[i], nombre = x.constructor.name;
      if (!["CSSStyleRule", "CSSMediaRule", "CSSNestedDeclarations"].includes(nombre) || x.selectorText?.includes(":has(")) { de.deleteRule(i); continue; }
      if (++cuenta.n > T.reglas) throw new Error("El bloque usa demasiadas reglas de CSS.");
      if (x.style) podar(x.style);
      if (x.cssRules?.length) podarReglas(x, cuenta);
    }
  }
  const NS = "http://www.w3.org/2000/svg", raiz = document.getElementById("bloque"), hoja = document.getElementById("hoja");
  let puerto, w, cerrado = false;

  const cerrar = (texto) => {
    if (cerrado) return;
    cerrado = true;
    w?.terminate();
    puerto.postMessage({ t: "error", texto });
  };

  // Copia lo permitido a elementos nuevos. Lo que no está en la lista se bota con todo lo de adentro.
  function copiar(de, a, cuenta, hondo = 1) {
    if (hondo > T.hondo && de.childElementCount) throw new Error("El bloque anida demasiados elementos.");
    for (const x of de.childNodes) {
      if (x.nodeType === 3) { a.append(x.data); continue; }
      if (x.nodeType !== 1) continue;
      if (++cuenta.n > T.elementos) throw new Error("El bloque dibuja demasiados elementos.");
      const svg = x.namespaceURI === NS, tag = x.localName;
      if (!(svg ? SVG : HTML).has(tag)) continue;
      const y = svg ? document.createElementNS(NS, tag) : document.createElement(tag);
      for (const { name, value } of x.attributes) if (vale(name.toLowerCase())) y.setAttribute(name, value);
      if (y.hasAttribute("style")) podar(y.style);
      if (tag === "button") y.type = "button";
      copiar(x, y, cuenta, hondo + 1);
      a.append(y);
    }
  }
  const llave = (x) => x?.dataset?.accion && x.dataset.accion + "\n" + (x.dataset.valor ?? "");
  let porDibujar = null, esperando = false, costo = 0;
  function dibujar() {
    esperando = false;
    if (cerrado) return;
    const { html, css } = porDibujar, antes = performance.now(), foco = llave(document.activeElement);
    try {
      const nuevo = document.createDocumentFragment();
      copiar(new DOMParser().parseFromString(html, "text/html").body, nuevo, { n: 0 }); // un documento suelto: no corre ni pide nada
      if (hoja.textContent !== css) { hoja.textContent = css; podarReglas(hoja.sheet, { n: 0 }); }
      raiz.replaceChildren(nuevo);
    } catch (e) { return cerrar(e.message); }
    if (foco) [...raiz.querySelectorAll("[data-accion]")].find((x) => llave(x) === foco)?.focus({ preventScroll: true });
    medir(); // obliga a acomodar la página: así el costo cuenta también el CSS
    costo = performance.now() - antes;
    puerto.postMessage({ t: "dibujado" });
  }
  let alto = 0;
  function medir() {
    const px = Math.ceil(raiz.getBoundingClientRect().height);
    if (px !== alto) puerto.postMessage({ t: "alto", px: (alto = px) });
  }

  let desde = 0, van = 0;
  function delHilo(m) {
    if (cerrado) return;
    const ahora = performance.now();
    if (ahora - desde > 1000) { desde = ahora; van = 0; }
    if (++van > T.mensajes) return cerrar("El bloque manda demasiados mensajes.");
    if (m?.t === "dibuja") {
      if (typeof m.html !== "string" || typeof m.css !== "string" || m.html.length + m.css.length > T.dibujo) return cerrar("El bloque dibuja algo demasiado grande.");
      porDibujar = m;
      if (!esperando) { esperando = true; setTimeout(dibujar, Math.max(16, costo * 5)); } // lo caro se dibuja menos seguido
    } else if (["pide", "pong", "error"].includes(m?.t)) {
      // Se mira antes de pasarlo: reenviar un texto de cientos de MB, una y otra vez, bota la pestaña.
      if (m.t === "error") return cerrar(typeof m.texto === "string" ? m.texto.slice(0, 300) : "El bloque falló.");
      if (m.t === "pong") { if (Number.isInteger(m.n)) puerto.postMessage({ t: "pong", n: m.n }); return; }
      if (!Number.isInteger(m.id) || typeof m.op !== "string" || typeof m.que !== "string" || m.op.length + m.que.length > 360 || (m.datos !== undefined && (typeof m.datos !== "string" || m.datos.length > T.datos))) return cerrar("El bloque hizo un pedido que no se entiende.");
      puerto.postMessage({ t: "pide", id: m.id, op: m.op, que: m.que, datos: m.datos });
    }
  }
  const poner = ({ variables, oscuro }) => {
    const r = document.documentElement;
    for (const [k, v] of Object.entries(variables)) r.style.setProperty(k, v);
    r.style.colorScheme = oscuro ? "dark" : "normal"; // igual que la página de afuera: si no, el fondo se ve blanco
  };

  addEventListener("message", (e) => {
    if (e.source !== parent || puerto) return;
    puerto = e.ports[0];
    const { hilo: fuente, codigo, estilo } = e.data;
    poner(estilo);
    puerto.onmessage = ({ data: m }) => {
      if (m.t === "estilo") return poner(m.estilo);
      if (m.t === "letra") return new FontFace(m.nombre, m.bytes, { weight: "100 900" }).load().then((f) => { document.fonts.add(f); }, () => {});
      if (!cerrado) w.postMessage(m);
    };
    // Un solo archivo: nuestro hilo primero y el bloque después. Con eso basta «worker-src blob:»; script-src no abre blob:.
    const url = URL.createObjectURL(new Blob([`(${fuente})();\n(async () => { "use strict";\n${codigo}\n})().catch(fallo);`], { type: "text/javascript" }));
    w = new Worker(url);
    w.onmessage = (x) => delHilo(x.data);
    w.onerror = (x) => { x.preventDefault(); cerrar(x.message || "El código del bloque no se puede leer."); };
    new ResizeObserver(medir).observe(raiz);
  });
  raiz.addEventListener("click", (e) => {
    const x = e.target.closest("[data-accion]");
    if (x && !cerrado && !x.disabled) w.postMessage({ t: "toque", accion: x.dataset.accion, valor: x.dataset.valor ?? null });
  });
}
