// Paso 305 (D1): lo que corre DENTRO de la caja de un bloque programado. Aquí solo hay dos funciones y sus topes;
// caja.js las pasa a texto y las mete en el iframe. No pueden usar nada de fuera de sí mismas (ni imports).
//
//   hilo()   va en un Worker, junto al código del bloque. Un hilo no tiene página: ni document, ni enlaces, ni
//            formularios, ni WebRTC, ni cómo navegar. Si se queda pegado, se corta sin trabar la web.
//   marco()  va en el iframe aislado. Recibe el HTML que pide dibujar el bloque, copia solo las etiquetas y atributos
//            de su lista y le avisa al hilo lo que tocas. Es código nuestro: el del bloque nunca corre aquí.
// Paso 318: se abrió a todo lo visual (sombras, filtros, animaciones, imágenes y letras propias, dibujo libre). La pared es
// la misma: el bloque sigue en el hilo y sin red; lo que cambió es la lista de lo que puede pedir que se dibuje.

/** Lo que ve el bloque: el objeto `centro`. Es la única puerta hacia la web. */
export function hilo(colores, menos, propio) {
  const yo = propio ?? self; // propio: el hilo de mentira de un bloque directo (directo.js). En la caja no va, y es el Worker
  const mandar = yo.postMessage.bind(yo), oir = yo.addEventListener.bind(yo);
  const Letra = yo.FontFace, letrasDelHilo = yo.fonts, rafDeVerdad = yo.requestAnimationFrame?.bind(yo);
  // La muralla es la CSP del iframe, que el hilo hereda. Esto es una segunda capa: lo que un bloque no debe usar, ni existe.
  if (!propio) for (const n of ["fetch", "XMLHttpRequest", "WebSocket", "WebSocketStream", "EventSource", "WebTransport", "importScripts", "Worker", "SharedWorker",
    "BroadcastChannel", "indexedDB", "caches", "FontFace", "RTCPeerConnection", "Notification", "GPU"])
    for (let o = self; o; o = Object.getPrototypeOf(o)) if (Object.hasOwn(o, n)) try { delete o[n]; } catch { /* no se deja borrar: queda la CSP */ }
  // El dibujo libre es solo 2D: un programa de WebGL o WebGPU mal hecho congela la tarjeta gráfica, y con ella el teléfono entero.
  if (!propio) try { delete Object.getPrototypeOf(navigator).gpu; } catch { /* no estaba */ }
  if (!propio && self.OffscreenCanvas) {
    const deVerdad = OffscreenCanvas.prototype.getContext, aplica = Reflect.apply; // guardada ahora: el bloque puede cambiar «call» y quedarse con la de verdad
    OffscreenCanvas.prototype.getContext = function (tipo, o) { return String(tipo) === "2d" ? aplica(deVerdad, this, ["2d", o]) : null; };
  }

  // Dibujo libre: se pinta aquí, en un lienzo que no está en la página, y cada cuadro terminado va al iframe, que lo pone en su
  // <canvas data-lienzo="x">. (Pasarle el lienzo del iframe al hilo sería más directo, pero WebKit a veces no muestra lo pintado.)
  const pintores = new Map(), vivos = new Map(), enPausa = [];
  let seVe = true, reloj = 0, antes = 0, pedido = false;
  const toca = (v, p) => p && !v.enviado && (v.sucio || (p.animar && seVe && !menos));
  function cuadro(ahora) {
    pedido = false;
    if (seVe) reloj += Math.min(100, Math.max(0, ahora - antes)); // en pausa el tiempo no corre: al volver sigue donde iba
    antes = ahora;
    for (const [nombre, v] of vivos) {
      const p = pintores.get(nombre);
      if (!toca(v, p)) continue;
      v.sucio = false;
      const w = Math.max(1, Math.round(v.ancho * v.densidad)), h = Math.max(1, Math.round(v.alto * v.densidad));
      try {
        if (v.lienzo.width !== w || v.lienzo.height !== h) { v.lienzo.width = w; v.lienzo.height = h; }
        const x = v.x ??= yo.alContexto?.(v.lienzo.getContext("2d")) ?? v.lienzo.getContext("2d");
        x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); x.setTransform(v.densidad, 0, 0, v.densidad, 0, 0);
        try { p.pintar(x, v.ancho, v.alto, menos ? 0 : reloj / 1000); } finally { x.restore(); }
        const mapa = v.lienzo.transferToImageBitmap();
        v.enviado = true; // el siguiente, cuando este ya esté puesto: si la página va lenta, no se acumulan
        mandar({ t: "cuadro", nombre, mapa }, [mapa]);
      } catch (e) { return yo.fallo(e); }
    }
    programar();
  }
  function programar() {
    if (pedido || !rafDeVerdad || ![...vivos].some(([n, v]) => toca(v, pintores.get(n)))) return;
    pedido = true;
    rafDeVerdad(cuadro);
  }
  const ensuciar = () => { for (const v of vivos.values()) v.sucio = true; programar(); };
  // El de siempre también se detiene cuando el bloque no se ve.
  if (rafDeVerdad) yo.requestAnimationFrame = (f) => (seVe ? rafDeVerdad(f) : -enPausa.push(f));

  const esperan = new Map(), oyentes = { toque: [], cambio: [], escribe: [] };
  let n = 0;
  const texto = (e) => String(e?.message ?? e).slice(0, 300);
  yo.fallo = (e) => mandar({ t: "error", texto: texto(e) });
  oir("error", (e) => { e.preventDefault(); yo.fallo(e); });
  oir("unhandledrejection", (e) => { e.preventDefault(); yo.fallo(e.reason); });
  oir("message", ({ data: m }) => {
    if (m.t === "ping") mandar({ t: "pong", n: m.n });
    else if (m.t === "respuesta") {
      const p = esperan.get(m.id);
      esperan.delete(m.id);
      if (p) m.ok ? p.bien(m.datos) : p.mal(yo.suyo?.(new Error(m.error)) ?? new Error(m.error));
    } else if (m.t === "toque") for (const f of oyentes.toque) f(m.accion, m.valor, m.campos);
    else if (m.t === "escribe") for (const f of oyentes.escribe) f(m.campo, m.valor, m.campos);
    else if (m.t === "eco") mandar({ t: "eco" }); // ya leyó todo lo escrito (y dibujó lo que iba a dibujar)
    else if (m.t === "cambio") for (const f of oyentes.cambio) f();
    else if (m.t === "lienzo") { vivos.set(m.nombre, { lienzo: new OffscreenCanvas(1, 1), ancho: m.ancho, alto: m.alto, densidad: m.densidad, sucio: true }); programar(); }
    else if (m.t === "mide") { const v = vivos.get(m.nombre); if (v && (v.ancho !== m.ancho || v.alto !== m.alto || v.densidad !== m.densidad)) { Object.assign(v, { ancho: m.ancho, alto: m.alto, densidad: m.densidad, sucio: true }); programar(); } }
    else if (m.t === "puesto") { const v = vivos.get(m.nombre); if (v) { v.enviado = false; programar(); } }
    else if (m.t === "sin-lienzo") vivos.delete(m.nombre);
    else if (m.t === "colores") { colores = m.variables; ensuciar(); }
    else if (m.t === "mueve") {
      const cambio = menos !== m.menos;
      seVe = m.ve; menos = m.menos;
      if (seVe) for (const f of enPausa.splice(0)) rafDeVerdad(f);
      if (cambio) ensuciar(); else programar();
    }
  });
  const pedir = (op, que, datos) => new Promise((bien, mal) => {
    const texto = datos === undefined ? undefined : JSON.stringify(datos);
    esperan.set(++n, { bien, mal });
    mandar({ t: "pide", id: n, op, que: String(que), datos: texto });
  });
  const archivo = (nombre) => new Promise((bien, mal) => { esperan.set(++n, { bien, mal }); mandar({ t: "archivo", id: n, nombre: String(nombre) }); });
  const traer = yo.traer ?? ((p) => p);
  yo.centro = Object.freeze({
    /** Pide un dato a la web, que decide si lo entrega. Ej. await centro.leer("registros:habito") */
    leer: (que, datos) => pedir("leer", que, datos),
    /** El período elegido en Finanzas: { tipo: "semana"|"mes"|"ano", desde, hasta, actual }. Si cambia, se avisa con alCambiar. */
    periodo: () => pedir("leer", "periodo"),
    /** El tiempo de hoy en la ciudad de la web: { ahora, texto, dibujo, max, min, lluvia, horas: [{ h, t, lluvia }], consejo }. */
    clima: () => pedir("leer", "clima"),
    /** El día que se mira en la Dieta y las metas diarias: { dia, metas: { kcal, proteina, carbos, grasa, sugeridas } }. */
    dieta: () => pedir("leer", "dieta"),
    /** La semana que se mira, con sus eventos y tareas por día (pide leer:nodos:evento y leer:nodos:tarea). */
    semana: () => pedir("leer", "semana"),
    /** Lo de hoy por horas: { hoy, cosas: [{ ref, titulo, ini, fin, tarea, unico, color }] } (mismos permisos que semana). */
    agenda: () => pedir("leer", "agenda"),
    /** La lista del plan de hoy y cómo va la semana (leer nodos evento, tarea y habito, y registros:habito). */
    plan: () => pedir("leer", "plan"),
    /** Lo de Productividad: { tareas, proyectos } según lo elegido (leer nodos tarea, proyecto, topico, ramo, area y objetivo). */
    productividad: () => pedir("leer", "productividad"),
    /** «Fecha: viernes 2 de enero», si el texto trae una fecha escrita. */
    fecha: (texto) => pedir("leer", "fecha", { texto }),
    /** La carpeta de la página y lo que tiene adentro, solo de los tipos que el bloque lee. */
    carpeta: () => pedir("leer", "carpeta"),
    /** En el selector de una página: sus pestañas y subpáginas, con su dato. Cuál está elegida cambia con alCambiar. */
    paginas: () => pedir("leer", "paginas"),
    /** Lo último que la web bajó de uno de sus sitios declarados: { texto, cuando }. La dirección va igual que en el manifiesto. */
    internet: (sitio) => pedir("internet", sitio),
    /** Escribir en el centro: la web lo confirma con la persona la primera vez. ref: el de algo que se leyó. No hay borrar. */
    crear: (tipo, datos) => pedir("crear", "nodos:" + tipo, datos ?? {}),
    cambiar: (tipo, ref, datos) => pedir("cambiar", "nodos:" + tipo, { ref, datos }),
    archivar: (tipo, ref) => pedir("archivar", "nodos:" + tipo, { ref }),
    anotar: (clase, datos) => pedir("anotar", "registros:" + clase, datos ?? {}),
    /** Dibuja el bloque. Se manda entero y la caja cambia solo lo distinto: lo demás sigue como estaba, con sus animaciones.
     *  Lo que se toca lleva data-accion (y si quieres data-valor). En una lista, data-clave dice cuál es cuál. */
    dibujar: (html, css = "") => mandar({ t: "dibuja", html: String(html), css: String(css) }),
    /** Lo que va al lado del título de la ventana: { texto, lado: [{ texto, formulario, aviso }] }. texto cambia el título en una
     *  ventana fija; formulario, lo mismo que data-formulario, lo hace un botón. Solo en los bloques propios. */
    titulo: ({ texto = null, lado = [] } = {}) => mandar({ t: "titulo", texto: texto === null ? null : String(texto), lado: JSON.parse(JSON.stringify(lado)) }),
    /** pendiente(true): hay algo hecho sin guardar; la web no cierra el bloque aunque la pantalla se apague. */
    pendiente: (hay) => mandar({ t: "pendiente", hay: hay === true }),
    /** f(accion, valor, campos) cuando se toca algo con data-accion. campos: { nombre: valor } de los que llevan data-campo. */
    alTocar: (f) => { oyentes.toque.push(f); },
    /** f(campo, valor, campos) mientras la persona escribe o elige en un campo con data-campo. */
    alEscribir: (f) => { oyentes.escribe.push(f); },
    /** f() cuando cambiaron los datos que el bloque puede leer. */
    alCambiar: (f) => { oyentes.cambio.push(f); },
    /** Dibujo libre en el <canvas data-lienzo="nombre"> del dibujo. pintar(x, ancho, alto, segundos): x es el contexto 2D, ya
     *  limpio y en píxeles de CSS. Se llama al aparecer, al cambiar de tamaño o de colores y, con animar, en cada cuadro
     *  mientras se ve (una sola vez si la persona pidió menos movimiento). Devuelve una función para volver a pintar. */
    lienzo: (nombre, pintar, { animar = false } = {}) => {
      nombre = String(nombre);
      pintores.set(nombre, { pintar, animar: !!animar });
      const otra = () => { const v = vivos.get(nombre); if (v) { v.sucio = true; programar(); } };
      otra();
      return otra;
    },
    /** Una imagen guardada en el bloque, para dibujarla en un lienzo. En el HTML va directo: <img src="archivo:nombre">. */
    imagen: (nombre) => traer((async () => { const a = await archivo(nombre); return createImageBitmap(new Blob([a.bytes], { type: a.tipo })); })()),
    /** Deja lista una letra guardada para usarla en un lienzo (x.font = "20px nombre"). En el CSS va directo: font-family: nombre. */
    letra: (nombre) => traer((async () => { const a = await archivo(nombre), f = new Letra(String(nombre), a.bytes); await f.load(); letrasDelHilo.add(f); })()),
    /** El valor de una variable de la web, para un lienzo: centro.color("--acento"). */
    color: (variable) => colores[variable] ?? "",
    /** La persona pidió menos movimiento en su teléfono. */
    get menosMovimiento() { return menos; },
  });
}

/** El dibujante, dentro del iframe. T: los topes (TOPES de caja-reglas.js).
 *  afuera: solo en un bloque directo (directo.js), donde dibuja en un shadow DOM de la misma página en vez de un documento
 *  propio: { sombra, html, hilo, cuidar, familia, media }. Es el mismo código para que un bloque se vea y se porte igual en los dos. */
export function marco(T, afuera) {
  const D = afuera?.sombra ?? document, alCerrar = []; // D: donde está lo dibujado. alCerrar: lo que con un iframe se iba solo
  const HTML = new Set(("div span p h1 h2 h3 h4 h5 h6 b strong i em small br hr ul ol li dl dt dd table caption colgroup col thead tbody tfoot tr th td section header footer figure figcaption time code pre button " +
    "article aside nav main blockquote q cite abbr mark s u del ins sub sup kbd wbr ruby rt rp progress meter img canvas a label input textarea select option optgroup").split(" "));
  // Sin <use> (anidado se multiplica solo y pega la página), sin <animate> (cambiaría atributos ya revisados y no se puede
  // pausar) y sin <foreignObject> ni <feImage>.
  const SVG = new Set(("svg g path rect circle ellipse line polyline polygon text tspan textPath title desc defs linearGradient radialGradient stop clipPath mask pattern marker image filter " +
    "feBlend feColorMatrix feComponentTransfer feFuncR feFuncG feFuncB feFuncA feComposite feConvolveMatrix feDiffuseLighting feDisplacementMap feDistantLight feDropShadow feFlood feGaussianBlur " +
    "feMerge feMergeNode feMorphology feOffset fePointLight feSpecularLighting feSpotLight feTile feTurbulence").split(" "));
  const ATRIBUTOS = new Set(("class style title role tabindex hidden disabled lang dir datetime colspan rowspan span scope width height id alt value min max low high optimum start reversed " +
    "viewbox preserveaspectratio d x y x1 y1 x2 y2 cx cy r rx ry dx dy points transform pathlength fill fill-opacity fill-rule stroke stroke-width stroke-miterlimit " +
    "stroke-opacity stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin opacity text-anchor dominant-baseline font-size font-weight font-family font-style letter-spacing word-spacing " +
    "text-decoration textlength lengthadjust startoffset rotate color vector-effect paint-order shape-rendering text-rendering image-rendering " +
    "offset stop-color stop-opacity gradientunits gradienttransform spreadmethod fx fy fr clip-path clip-rule clippathunits mask maskunits maskcontentunits patternunits patterncontentunits patterntransform " +
    "marker-start marker-mid marker-end markerwidth markerheight markerunits refx refy orient filter filterunits primitiveunits in in2 result stddeviation type values tablevalues slope intercept amplitude exponent " +
    "k1 k2 k3 k4 operator mode basefrequency numoctaves seed stitchtiles scale xchannelselector ychannelselector radius flood-color flood-opacity lighting-color surfacescale diffuseconstant specularconstant " +
    "specularexponent azimuth elevation z pointsatx pointsaty pointsatz limitingconeangle order kernelmatrix divisor bias edgemode preservealpha targetx targety").split(" "));
  // Campos (paso 358): solo estos. Sin «password» ni «file»: un bloque no pide claves ni archivos.
  const CAMPOS = new Set("text number date time datetime-local month week search email tel url checkbox radio range color".split(" "));
  const DE_CAMPOS = new Set("type name placeholder maxlength minlength step checked selected rows cols inputmode for multiple".split(" "));
  const ES_CAMPO = "input,textarea,select", LARGO = 2000; // letras de un campo
  const LIBRES = /^(aria|data)-[a-z0-9-]+$/, vale = (n) => ATRIBUTOS.has(n) || DE_CAMPOS.has(n) || LIBRES.test(n);
  // Lo que en un filtro de SVG se paga por cada píxel tiene un máximo.
  const MAXIMOS = { numoctaves: 5, stddeviation: 100, radius: 20, order: 5 };
  // En el CSS vale todo menos esto: lo que atrapa el dedo o la ventana, y un reflejo que se duplica en cada nivel.
  const VEDADO = /^(-webkit-text-security|-webkit-box-reflect|touch-action|-ms-touch-action|overscroll-behavior|(-webkit-)?app-region|-webkit-touch-callout|behavior|-moz-binding|view-transition-)/;
  const DE_LA_CAJA = /^(animation|transition|filter|(-webkit-)?(backdrop|mask)|box-shadow|text-shadow|mix-blend|will-change|fill$|stroke$|clip-path|marker)/;
  const REGLAS = new Set(("CSSStyleRule CSSMediaRule CSSNestedDeclarations CSSKeyframesRule CSSSupportsRule CSSContainerRule CSSLayerBlockRule CSSLayerStatementRule CSSPropertyRule CSSStartingStyleRule CSSScopeRule").split(" "));
  const NS = "http://www.w3.org/2000/svg", raiz = D.getElementById("bloque"), html = afuera?.html ?? document.documentElement;
  let puerto, w, cerrado = false;

  const cerrar = (texto) => {
    if (cerrado) return;
    cerrado = true;
    w?.terminate();
    raiz.replaceChildren(); D.adoptedStyleSheets = []; // antes de que el navegador intente acomodarlo
    puerto.postMessage({ t: "error", texto });
  };
  const ponerLetra = (f) => { if (cerrado) return; document.fonts.add(f); alCerrar.push(() => document.fonts.delete(f)); };

  // ---------- Los archivos del bloque: los entrega la web, ya revisados. Nada se baja desde aquí. ----------
  const NOMBRE = /^[a-z0-9][a-z0-9-]{1,39}$/, archivos = new Map(); // nombre -> { espera, tipo, bytes, url } o { error }
  let letras = [], faltan = false;
  const listos = new Map(); // nombre -> los que esperan
  function pedirArchivo(nombre) {
    if (!NOMBRE.test(nombre)) return Promise.resolve({ error: "Ese nombre de archivo no sirve." });
    if (archivos.has(nombre)) return archivos.get(nombre).espera;
    if (archivos.size >= T.archivos) return Promise.resolve({ error: "El bloque pide demasiados archivos." });
    const a = {};
    a.espera = new Promise((bien) => listos.set(nombre, bien));
    archivos.set(nombre, a);
    puerto.postMessage({ t: "archivo", nombre });
    return a.espera;
  }
  async function llegoArchivo({ nombre, tipo, bytes, error }) {
    const a = archivos.get(nombre);
    if (!a || !listos.has(nombre)) return;
    if (error) a.error = error;
    else {
      Object.assign(a, { tipo, bytes });
      if (tipo.startsWith("image/")) propias.add(a.url = URL.createObjectURL(new Blob([bytes], { type: tipo })));
      else await new FontFace(afuera?.familia(nombre) ?? nombre, bytes.slice(0)).load().then(ponerLetra, () => { a.error = "Esa letra no se puede leer."; });
    }
    listos.get(nombre)(a); listos.delete(nombre);
    if (a.url && faltan && porDibujar) { hojaDe = null; pronto(); }
  }
  // La dirección local de una imagen, o null si todavía no llega.
  function direccion(nombre) {
    const a = archivos.get(nombre);
    if (!a) pedirArchivo(nombre);
    if (!a?.url && !a?.error) faltan = true;
    return a?.url ?? null;
  }

  // ---------- El CSS ----------
  // Primera capa contra direcciones (la muralla es la CSP): solo «#algo» del mismo dibujo y las de los archivos del bloque.
  const propias = new Set(); // solo las direcciones que hizo la caja: el bloque también puede fabricar blob:, y esos nadie los revisó
  const NUESTRO = /url\(\s*(["']?)(#[^"'()\s\\]+|blob:(?:null|https?:\/\/[^/"'()\s\\]+)\/[0-9a-f-]+)\1\s*\)/gi;
  function raro(texto) {
    const t = texto.replace(NUESTRO, (todo, _, u) => (u[0] === "#" || propias.has(u) ? "" : todo));
    return /(url|src|image|element|paint)\(/i.test(t) || /image-set\([^)]*["']/i.test(t) || /\\0*(75|55|72|52|6c|4c|73|53|69|49)/i.test(t); // «u\72l(» también es url(
  }
  // Las letras de un bloque directo llevan otro nombre en la página, para no pisar las de la web ni las de otro bloque.
  const conSusLetras = (t) => (afuera ? letras.reduce((x, n) => x.replace(new RegExp(`(^|[\\s,:])(["']?)${n}\\2(?=$|[\\s,;!])`, "gi"), (_, antes) => `${antes}"${afuera.familia(n)}"`), t) : t);
  function podar(estilo, enElemento = false) {
    if (afuera && letras.length) for (const n of [...estilo]) if (n === "font-family" || n.startsWith("--")) {
      const v = estilo.getPropertyValue(n), otro = conSusLetras(v);
      if (otro !== v) estilo.setProperty(n, otro, estilo.getPropertyPriority(n));
    }
    // «font» con var() no se reparte en sus partes: se cambia entera.
    if (afuera && letras.length && /var\(/.test(estilo.font)) { const otra = conSusLetras(estilo.font); if (otra !== estilo.font) estilo.setProperty("font", otra, estilo.getPropertyPriority("font")); }
    for (const n of [...estilo]) {
      if (VEDADO.test(n)) estilo.removeProperty(n);
      // En el elemento, «!important» le ganaría a la pausa y a los topes de la caja.
      else if (enElemento && DE_LA_CAJA.test(n) && estilo.getPropertyPriority(n)) estilo.setProperty(n, estilo.getPropertyValue(n));
    }
    if (!/[(\\]/.test(estilo.cssText)) return;
    if (/archivo:/i.test(estilo.cssText)) estilo.cssText = estilo.cssText.replace(/url\(\s*(["']?)archivo:([^"'()\s]+)\1\s*\)/gi, (_, __, x) => { const u = direccion(x); return u ? `url("${u}")` : "linear-gradient(transparent,transparent)"; });
    // Una imagen de puntero se dibuja fuera del bloque.
    if (/url\(|var\(/i.test(estilo.getPropertyValue("cursor"))) estilo.removeProperty("cursor");
    for (const n of [...estilo]) if (raro(estilo.getPropertyValue(n))) estilo.removeProperty(n);
    if (raro(estilo.cssText)) estilo.cssText = ""; // quedó escondida en una abreviatura con var()
  }
  const funciones = (t) => (!t || t === "none" ? 0 : (t.match(/\w\(/g) ?? []).length);
  const radio = (t) => Math.max(0, ...[...(t ?? "").matchAll(/(?:blur|drop-shadow)\([^)]*?([\d.]+)px\)/g)].map((m) => Number(m[1])));
  const difusa = (t) => Math.max(0, ...[...(t ?? "").matchAll(/(?:-?[\d.]+px\s+){2}([\d.]+)px/g)].map((m) => Number(m[1]))); // lo difuso de una sombra
  const SIMPLE = /^\s*(-?[\d.]+(%|[a-z]+)?|#[0-9a-f]{3,8}|(rgb|hsl|hwb|lab|lch|oklab|oklch|color)a?\([^()]*\))\s*$/i;
  const carosAlMover = new Map(); // las animaciones que mueven filtros o sombras -> el desenfoque más grande que alcanzan
  function podarReglas(de, cuenta) {
    for (let i = de.cssRules.length - 1; i >= 0; i--) {
      const x = de.cssRules[i], nombre = x.constructor.name;
      if (afuera) {
        if (/:host|::slotted|::part/i.test(x.selectorText ?? "")) { de.deleteRule(i); continue; } // la caja de afuera es de la web
        if (x.selectorText?.includes(":root")) x.selectorText = x.selectorText.replace(/:root\b/g, ":where(html):not(._)");
        if (nombre === "CSSPropertyRule") afuera.propiedad(x);
        // El ancho que mira un bloque es el suyo, no el de la ventana.
        const otras = nombre === "CSSMediaRule" && afuera.media(x.media.mediaText);
        if (otras) {
          const adentro = [...x.cssRules].map((y) => y.cssText).join("\n");
          de.deleteRule(i);
          for (const [caja, media] of otras.toReversed()) de.insertRule(`@container bloque ${caja}{${media ? `@media ${media}{${adentro}}` : adentro}}`, i);
          i += otras.length; // se revisan como cualquiera
          continue;
        }
      }
      if (!REGLAS.has(nombre) || x.selectorText?.includes(":has(") || (nombre === "CSSPropertyRule" && raro(x.cssText))) { de.deleteRule(i); continue; }
      if (++cuenta.n > T.reglas) throw new Error("El bloque usa demasiadas reglas de CSS.");
      if (nombre === "CSSKeyframesRule") {
        for (const k of x.cssRules) {
          if (++cuenta.n > T.reglas) throw new Error("El bloque usa demasiadas reglas de CSS.");
          podar(k.style);
          for (const n of ["display", "column-count", "column-width"]) k.style.removeProperty(n);
          // Una variable que cambia sola podría traer una grilla o un filtro después de revisar: se animan números y colores.
          for (const n of [...k.style]) if (n.startsWith("--") && !SIMPLE.test(k.style.getPropertyValue(n))) k.style.removeProperty(n);
          if (/filter|shadow/.test(k.style.cssText)) carosAlMover.set(x.name, Math.max(carosAlMover.get(x.name) ?? 0, radio(k.style.filter), radio(k.style.backdropFilter), difusa(k.style.boxShadow)));
        }
        continue;
      }
      if (x.style) podar(x.style);
      if (x.cssRules?.length) podarReglas(x, cuenta);
    }
  }
  // La hoja se revisa suelta y recién después se pone: así nada de lo que se bota alcanza a pedirse.
  // Para saber si hay efectos se mira lo que entendió el navegador, no lo escrito: «f\\69lter» también es filter.
  let hojaDe = null, enHoja = "";
  const EFECTOS = /filter|shadow|animation|blend|mask|will-change|translatez|3d|perspective/i;
  function ponerHoja(css) {
    if (hojaDe === css) return;
    const hoja = new CSSStyleSheet();
    hoja.replaceSync(afuera?.medidas(css) ?? css);
    carosAlMover.clear();
    podarReglas(hoja, { n: 0 });
    D.adoptedStyleSheets = [hoja];
    hojaDe = css; enHoja = [...hoja.cssRules].map((x) => x.cssText).join("\n");
  }

  // ---------- El HTML ----------
  // Copia lo permitido a elementos nuevos. Lo que no está en la lista se bota con todo lo de adentro.
  function copiar(de, a, cuenta, hondo = 1) {
    if (hondo > T.hondo && de.childElementCount) throw new Error("El bloque anida demasiados elementos.");
    cuenta.hondo = Math.max(cuenta.hondo, hondo);
    for (const x of de.childNodes) {
      if (x.nodeType === 3) { a.append(x.data); continue; }
      if (x.nodeType !== 1) continue;
      if (++cuenta.n > T.elementos) throw new Error("El bloque dibuja demasiados elementos.");
      const svg = x.namespaceURI === NS, tag = x.localName;
      if (!(svg ? SVG : HTML).has(tag)) continue;
      if (tag === "input" && !CAMPOS.has((x.getAttribute("type") ?? "text").toLowerCase())) continue;
      const y = svg ? document.createElementNS(NS, tag) : document.createElement(tag);
      for (const { name, value } of x.attributes) {
        const n = name.toLowerCase();
        if (!vale(n) || n === "data-enlace") continue;
        if (tag === "canvas" && (n === "width" || n === "height")) continue; // el lienzo mide lo que diga su CSS
        if (!LIBRES.test(n) && !["title", "alt", "class", "style"].includes(n) && (raro(value) || (/url\(/i.test(value) && !/^\s*url\(\s*["']?#[^"'()\s]+["']?\s*\)\s*$/i.test(value)))) continue;
        y.setAttribute(name, afuera && n === "font-family" ? conSusLetras(value) : afuera && n === "style" ? afuera.medidas(value) : n in MAXIMOS ? value.replace(/[\d.]+(e[+-]?\d+)?/gi, (v) => String(Math.min(MAXIMOS[n], Number(v) || 0))) : value);
      }
      if (afuera && !svg && y.hasAttribute("data-arrastra")) y.draggable = true; // solo en los propios: se arrastra a la agenda (caja.js)
      const suyo = x.getAttribute(svg ? "href" : "src") ?? x.getAttribute("xlink:href") ?? "";
      if (tag === "img" || tag === "image") {
        // «foto:REF»: la portada que la web ya muestra de esa cosa. La dirección la pone la web, no el bloque, y solo fuera de la caja.
        const u = suyo.startsWith("foto:") ? afuera?.foto?.(suyo.slice(5)) : suyo.startsWith("archivo:") && direccion(suyo.slice(8));
        if (u) y.setAttribute(svg ? "href" : "src", u);
        if (u && suyo.startsWith("foto:")) y.onerror = () => y.remove(); // si la foto ya no está, queda el dibujo
        if (!svg) { y.alt = x.getAttribute("alt") ?? ""; y.draggable = false; }
      } else if (tag === "textPath" && /^#[\w-]+$/.test(suyo)) y.setAttribute("href", suyo);
      if (y.hasAttribute("style")) { podar(y.style, true); y.setAttribute("style", y.style.cssText); cuenta.css.push(y.style.cssText); } // sin lo que no se entendió
      for (const n of ["filter", "mask"]) if (y.hasAttribute(n)) cuenta.css.push(n);
      if (tag === "button") y.type = "button";
      if (!svg && y.matches(ES_CAMPO)) { y.setAttribute("autocomplete", "off"); if (tag !== "select") y.maxLength = y.maxLength < 0 ? LARGO : Math.min(LARGO, y.maxLength); }
      // Un enlace nunca lleva href aquí adentro (navegar cerraría la caja): la web lo abre afuera, cuando la persona lo toca.
      if (tag === "a" && !svg) { if (x.hasAttribute("href")) y.dataset.enlace = x.getAttribute("href"); if (y.dataset.enlace) { y.setAttribute("role", "link"); y.tabIndex = 0; } }
      copiar(x, y, cuenta, hondo + 1);
      a.append(y);
    }
  }

  // ---------- Cambiar solo lo distinto ----------
  // Lo que no cambió sigue siendo el mismo elemento: conserva su animación, su foco, lo que se bajó por dentro y su lienzo.
  const llave = (x) => (x?.dataset?.campo ? "campo\n" + x.dataset.campo + (x.type === "radio" ? "\n" + x.value : "") : x?.dataset?.accion && x.dataset.accion + "\n" + (x.dataset.valor ?? ""));
  const clave = (x) => (x.nodeType !== 1 ? null : x.dataset.clave ?? (x.localName === "canvas" ? x.dataset.lienzo : null) ?? (x.id || null) ?? llave(x) ?? null);
  const calza = (a, b) => a.nodeType === b.nodeType && (a.nodeType !== 1 || (a.localName === b.localName && a.namespaceURI === b.namespaceURI));
  const NUESTROS = new Set(["sin-efectos", "sin-relleno", "senalado"]);
  function igualarAtributos(a, b) {
    const medidas = a.localName === "canvas"; // el ancho y el alto de un lienzo los pone la caja según lo que se pinta
    for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !NUESTROS.has(name) && !(medidas && /^(width|height)$/.test(name))) a.removeAttribute(name);
    for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  }
  // Lo que la persona escribió o marcó se queda al redibujar, salvo que el dibujo diga otra cosa que el dibujo anterior.
  // (Para vaciar un campo después de enviarlo, el bloque le cambia el data-clave: es un campo nuevo.)
  function escrito(x) {
    if (x.localName === "input") {
      const v = x.getAttribute("value"), c = x.hasAttribute("checked");
      return () => { if (x.getAttribute("value") !== v) x.value = x.getAttribute("value") ?? ""; if (x.hasAttribute("checked") !== c) x.checked = !c; };
    }
    if (x.localName === "textarea") { const v = x.defaultValue; return () => { if (x.defaultValue !== v) x.value = x.defaultValue; }; }
    if (x.localName === "select") {
      const marcadas = () => [...x.options].filter((o) => o.defaultSelected).map((o) => o.value);
      const antes = String(marcadas()), elegidas = [...x.selectedOptions].map((o) => o.value);
      return () => {
        const ahora = marcadas(), quiere = String(ahora) === antes ? elegidas : ahora;
        if (quiere.some((v) => [...x.options].some((o) => o.value === v))) for (const o of x.options) o.selected = quiere.includes(o.value);
      };
    }
  }
  // Si el dibujo cambia alrededor (un aviso antes), un campo puede crearse de nuevo: lo escrito se le devuelve por su clave.
  const lista = () => [...raiz.querySelectorAll(ES_CAMPO)].filter(clave);
  const dibujado = (x) => JSON.stringify(x.localName === "input" ? [x.getAttribute("value"), x.hasAttribute("checked")] : x.localName === "textarea" ? x.defaultValue : [...x.options].filter((o) => o.defaultSelected).map((o) => o.value));
  function guardarCampos() {
    const antes = new Map(lista().map((x) => [clave(x), { x, d: dibujado(x), v: x.value, c: x.checked, s: x.options && [...x.selectedOptions].map((o) => o.value) }]));
    return () => {
      for (const y of lista()) {
        const a = antes.get(clave(y));
        if (!a || a.x === y || a.d !== dibujado(y)) continue;
        if (a.s) for (const o of y.options) o.selected = a.s.includes(o.value);
        else if (y.type === "checkbox" || y.type === "radio") y.checked = a.c;
        else y.value = a.v;
      }
    };
  }
  function igualar(a, b) {
    const nuevos = [...b.childNodes], quedan = new Set(nuevos.map(clave).filter(Boolean)), porClave = new Map();
    for (const x of a.childNodes) { const k = clave(x); if (k) porClave.set(k, [...porClave.get(k) ?? [], x]); }
    // Si las etiquetas son las mismas y en el mismo orden, cada una sigue siendo la que era, aunque le cambie la clase.
    const iguales = a.childNodes.length === nuevos.length && nuevos.every((n, i) => calza(a.childNodes[i], n));
    const propia = (x) => x.nodeType === 1 && (x.dataset.clave || x.id);
    let aqui = a.firstChild;
    for (const n of nuevos) {
      const k = clave(n);
      let x = null;
      if (k) { const ks = porClave.get(k), i = ks ? ks.findIndex((y) => calza(y, n)) : -1; if (i >= 0) [x] = ks.splice(i, 1);
        else if (aqui && calza(aqui, n) && !propia(n) && !propia(aqui) && !quedan.has(clave(aqui))) x = aqui; } // el mismo botón con otro valor
      else {
        // El que sigue sin clave: primero uno de la misma clase, un poco más adelante; si no, el de este lugar.
        let y = aqui, i = 0;
        if (n.nodeType === 1 && !iguales) for (; y && i < 40; y = y.nextSibling, i++) if (!clave(y) && calza(y, n) && y.getAttribute("class") === n.getAttribute("class")) { x = y; break; }
        if (!x && aqui && !clave(aqui) && calza(aqui, n)) x = aqui;
      }
      if (!x) { a.insertBefore(n, aqui); continue; }
      // Los de entremedio que ya no van se sacan antes: así este no se mueve (moverlo reinicia sus animaciones).
      while (aqui && aqui !== x && !(clave(aqui) && quedan.has(clave(aqui)))) { const y = aqui.nextSibling; aqui.remove(); aqui = y; }
      if (aqui === x) aqui = x.nextSibling;
      else if (a.moveBefore) a.moveBefore(x, aqui); else a.insertBefore(x, aqui);
      if (x.nodeType === 3) { if (x.data !== n.data) x.data = n.data; } else { const despues = escrito(x); igualarAtributos(x, n); igualar(x, n); despues?.(); }
    }
    while (aqui) { const y = aqui.nextSibling; aqui.remove(); aqui = y; }
  }

  // ---------- Los topes de lo que cuesta ----------
  // Una grilla dentro de otra dentro de otra: en WebKit (el del iPhone) cada nivel multiplica lo que tarda. Con 8 son 0,3 s;
  // con 16, minutos. Con las columnas de texto pasa lo mismo y antes: cada una cuenta por cuatro. Todo lo demás aguanta 24
  // niveles. Se mira antes de que el navegador acomode nada.
  function contarGrillas(x, van) {
    const c = getComputedStyle(x);
    van += /grid/.test(c.display) + (c.columnCount !== "auto" || c.columnWidth !== "auto" ? 4 : 0);
    if (van > T.grillas) throw new Error(`El bloque anida demasiadas grillas de CSS (hasta ${T.grillas}) o columnas de texto (hasta ${T.grillas / 4}).`);
    for (const y of x.children) contarGrillas(y, van);
  }
  // Un dibujo chico con filtros o sombras a montones deja pegada la web entera (el iframe suele compartir proceso con ella, y
  // ahí ni el vigía alcanza a cortarlo). Se suma lo que cuesta cada elemento, en orden; al que no cabe se le quitan los efectos.
  function limitarEfectos(css) {
    for (const x of raiz.querySelectorAll("[sin-efectos], [sin-relleno]")) { x.removeAttribute("sin-efectos"); x.removeAttribute("sin-relleno"); }
    // Una trama dentro de otra se multiplica en cada nivel.
    const tramas = [...raiz.querySelectorAll("pattern *")].filter((x) => { const c = getComputedStyle(x); return [c.fill, c.stroke].some((v) => { const id = v.match(/#([^"')]+)/)?.[1]; return id && D.getElementById(id)?.localName === "pattern"; }); });
    for (const x of tramas) x.setAttribute("sin-relleno", "");
    if (!EFECTOS.test(css)) return;
    const partes = /:(before|after)/.test(css) ? [null, "::before", "::after"] : [null], sobran = [], van = { filtro: 0, sombra: 0, mueve: 0 };
    for (const x of raiz.querySelectorAll("*")) {
      let filtro = 0, sombra = 0, mueve = 0;
      for (const p of partes) {
        const c = getComputedStyle(x, p);
        if (p && c.content === "none") continue;
        const fondo = c.backdropFilter ?? c.webkitBackdropFilter, ids = [...`${c.filter} ${fondo}`.matchAll(/#([^"')]+)/g)], anima = c.animationName !== "none" ? c.animationName.split(", ") : [];
        let f = funciones(c.filter) + funciones(fondo) + ids.reduce((s, [, id]) => s + (D.getElementById(id)?.childElementCount ?? 0), 0) + (c.mixBlendMode !== "normal") + ((c.maskImage ?? c.webkitMaskImage ?? "none") !== "none");
        const caro = anima.some((n) => carosAlMover.has(n)), suya = difusa(c.boxShadow);
        if (caro) f = (f + 1) * 3;
        if (f) {
          const r = x.getBoundingClientRect(), borde = 6 * Math.max(radio(c.filter), radio(fondo), ...anima.map((n) => carosAlMover.get(n) ?? 0)) + 4 * suya;
          f *= 1 + suya / 30; // desenfocar algo que además tiene una sombra grande cuesta mucho más en WebKit
          filtro += f * ((p ? parseFloat(c.width) || r.width : r.width) + borde) * ((p ? parseFloat(c.height) || r.height : r.height) + borde) + f * 2000;
        }
        for (const s of [c.boxShadow, c.textShadow]) if (s && s !== "none") sombra += (s.match(/(rgb|color|lab|lch|hsl)a?\(/g) ?? [1]).length;
        if (anima.length || c.willChange !== "auto") mueve++;
      }
      if (!filtro && !sombra && !mueve) continue;
      if (van.filtro + filtro > T.filtro || van.sombra + sombra > T.sombras || van.mueve + mueve > T.animados) { sobran.push(x); continue; }
      van.filtro += filtro; van.sombra += sombra; van.mueve += mueve;
    }
    for (const x of sobran) x.setAttribute("sin-efectos", "");
  }
  // Y si aun así el teléfono no da abasto (cuadros de más de un cuarto de segundo, varios seguidos), el bloque pasa a liviano:
  // sin filtros, sombras ni animaciones. Prueba de nuevo una vez; a la segunda queda así hasta que se abra otra vez.
  let mirando = 0, lentos = 0, veces = 0, seVe = true;
  function mirarFluidez(cuadros = 40) {
    if (mirando) { mirando = Math.max(mirando, cuadros); return; }
    mirando = cuadros;
    let antes = null;
    requestAnimationFrame(function paso(t) {
      if (cerrado || !seVe || document.hidden || html.hasAttribute("liviano")) { mirando = 0; return; }
      if (antes !== null) lentos = t - antes > 250 ? lentos + 1 : 0;
      antes = t;
      if (lentos >= 4) {
        lentos = 0; mirando = 0; veces++;
        html.setAttribute("liviano", "");
        if (veces < 2) setTimeout(() => { html.removeAttribute("liviano"); mirarFluidez(); }, 5000);
        return;
      }
      if (--mirando > 0) requestAnimationFrame(paso);
    });
  }
  const vistazo = setInterval(() => { if (seVe && !document.hidden && D.getAnimations().length) mirarFluidez(); }, 3000);
  alCerrar.push(() => clearInterval(vistazo));
  for (const e of ["animationstart", "transitionrun"]) D.addEventListener(e, () => mirarFluidez());

  // ---------- El dibujo libre ----------
  const lienzos = new Map(); // el elemento -> su nombre
  function medida(c) {
    const ancho = Math.max(1, c.clientWidth), alto = Math.max(1, c.clientHeight);
    return { nombre: lienzos.get(c), ancho, alto, densidad: Math.min(devicePixelRatio || 1, 2, Math.sqrt(T.lienzo / (ancho * alto))) };
  }
  const alMedir = new ResizeObserver((xs) => { for (const { target: c } of xs) if (!cerrado && lienzos.has(c)) w.postMessage({ t: "mide", ...medida(c) }); });
  function atenderLienzos() {
    for (const [c, nombre] of lienzos) if (!raiz.contains(c) || c.dataset.lienzo !== nombre) { lienzos.delete(c); alMedir.unobserve(c); if (![...lienzos.values()].includes(nombre)) w.postMessage({ t: "sin-lienzo", nombre }); }
    for (const c of raiz.querySelectorAll("canvas[data-lienzo]")) {
      if (lienzos.has(c) || lienzos.size >= T.lienzos || [...lienzos.values()].includes(c.dataset.lienzo)) continue;
      lienzos.set(c, c.dataset.lienzo);
      w.postMessage({ t: "lienzo", ...medida(c) });
      alMedir.observe(c);
    }
  }

  function ponerCuadro({ nombre, mapa }) {
    if (!(mapa instanceof ImageBitmap)) return;
    const c = [...lienzos].find(([, n]) => n === nombre)?.[0];
    if (c && mapa.width * mapa.height <= T.lienzo * 1.01) {
      if (c.width !== mapa.width || c.height !== mapa.height) { c.width = mapa.width; c.height = mapa.height; }
      c.getContext("bitmaprenderer").transferFromImageBitmap(mapa);
    }
    mapa.close();
    if (c) w.postMessage({ t: "puesto", nombre });
  }

  let porDibujar = null, esperando = false, costo = 0, conEfectos = false, alEco = null;
  const pronto = () => { if (!esperando) { esperando = true; setTimeout(afuera ? () => afuera.cuidar(dibujar) : dibujar, Math.max(16, costo * 5)); } }; // lo caro se dibuja menos seguido
  function dibujar() {
    esperando = false;
    if (cerrado || !porDibujar) return;
    const { html: texto, css } = porDibujar, antes = performance.now(), activo = D.activeElement, foco = llave(activo), cursor = [activo?.selectionStart, activo?.selectionEnd];
    faltan = false;
    try {
      const nuevo = document.createDocumentFragment(), cuenta = { n: 0, hondo: 0, css: [] };
      ponerHoja(css);
      copiar(new DOMParser().parseFromString(texto, "text/html").body, nuevo, cuenta); // un documento suelto: no corre ni pide nada
      if (faltan) hojaDe = null; // al llegar el archivo se revisa de nuevo
      const todoElCss = enHoja + "\n" + cuenta.css.join("\n");
      // Con @container, mirar un estilo ya obliga a acomodar: ahí no se alcanza a revisar antes y el tope general es el de las grillas.
      if (cuenta.hondo > T.grillas && /container/i.test(afuera ? css + cuenta.css : todoElCss)) throw new Error(`Con @container, el bloque anida hasta ${T.grillas} elementos.`);
      const devolver = guardarCampos();
      // En un bloque propio, lo marcado con data-desliza: cada fila (data-clave) viaja de donde estaba a donde quedó.
      const lugares = () => new Map([...(afuera && raiz.querySelectorAll("[data-desliza] > [data-clave]") || [])].map((x) => [x.dataset.clave, x.getBoundingClientRect()]));
      const antesDe = lugares();
      igualar(raiz, nuevo);
      devolver();
      if (antesDe.size && !matchMedia("(prefers-reduced-motion: reduce)").matches) for (const x of raiz.querySelectorAll("[data-desliza] > [data-clave]")) {
        const de = antesDe.get(x.dataset.clave), a = x.getBoundingClientRect(), dy = de ? (de.top - a.top) / (a.height / x.offsetHeight || 1) : 0;
        const como = { duration: 400, easing: "cubic-bezier(.2,.7,.2,1)" };
        if (!de) x.animate({ opacity: [0, getComputedStyle(x).opacity] }, como);
        else if (Math.abs(dy) > 1) x.animate({ transform: [`translateY(${dy}px)`, "none"] }, como);
      }
      if (cuenta.hondo > T.grillas || /column/i.test(todoElCss)) for (const x of raiz.children) contarGrillas(x, 0);
      for (const n of letras) if (!archivos.has(n) && (css.includes(n) || texto.includes(n))) pedirArchivo(n);
      limitarEfectos(todoElCss);
      conEfectos = EFECTOS.test(todoElCss);
    } catch (e) { return cerrar(e.message); }
    if (foco && D.activeElement !== activo) {
      const x = [...raiz.querySelectorAll("[data-accion], [data-campo]")].find((y) => llave(y) === foco);
      x?.focus({ preventScroll: true });
      if (cursor[0] != null) try { x?.setSelectionRange(...cursor); } catch { /* este campo no tiene cursor */ }
    }
    medir(); // obliga a acomodar la página: así el costo cuenta también el CSS
    atenderLienzos();
    if (conEfectos || lienzos.size) mirarFluidez();
    costo = performance.now() - antes;
    puerto.postMessage({ t: "dibujado" });
  }
  let alto = 0;
  function medir() {
    const px = Math.ceil(raiz.getBoundingClientRect().height);
    if (px !== alto) puerto.postMessage({ t: "alto", px: (alto = px) });
  }

  let desde = 0, van = 0, pedido = 0;
  const pedidos = new Map(); // el número que ve la web -> el del hilo
  function delHilo(m) {
    if (cerrado) return;
    const ahora = performance.now();
    if (ahora - desde > 1000) { desde = ahora; van = 0; }
    if (++van > T.mensajes + (lienzos.size && T.cuadros)) return cerrar("El bloque manda demasiados mensajes.");
    if (m?.t === "cuadro") ponerCuadro(m);
    else if (m?.t === "dibuja") {
      if (typeof m.html !== "string" || typeof m.css !== "string" || m.html.length + m.css.length > T.dibujo) return cerrar("El bloque dibuja algo demasiado grande.");
      porDibujar = m;
      pronto();
    } else if (m?.t === "archivo") {
      if (!Number.isInteger(m.id) || typeof m.nombre !== "string" || m.nombre.length > 40) return cerrar("El bloque hizo un pedido que no se entiende.");
      const suyo = w;
      pedirArchivo(m.nombre).then((a) => { if (!cerrado) suyo.postMessage(a.error ? { t: "respuesta", id: m.id, ok: false, error: a.error } : { t: "respuesta", id: m.id, ok: true, datos: { tipo: a.tipo, bytes: a.bytes } }); });
    } else if (m?.t === "titulo") {
      if (!Array.isArray(m.lado) || m.lado.length > 24 || JSON.stringify(m).length > 5000) return cerrar("El bloque hizo un pedido que no se entiende.");
      puerto.postMessage({ t: "titulo", texto: m.texto, lado: m.lado });
    } else if (m?.t === "eco") {
      const f = alEco;
      alEco = null;
      if (f) { if (afuera) afuera.cuidar(dibujar); else dibujar(); f(); } // con lo escrito ya dibujado
    } else if (m?.t === "pendiente") {
      puerto.postMessage({ t: "pendiente", hay: m.hay === true });
    } else if (["pide", "pong", "error"].includes(m?.t)) {
      // Se mira antes de pasarlo: reenviar un texto de cientos de MB, una y otra vez, bota la pestaña.
      if (m.t === "error") return cerrar(typeof m.texto === "string" ? m.texto.slice(0, 300) : "El bloque falló.");
      if (m.t === "pong") { if (Number.isInteger(m.n)) puerto.postMessage({ t: "pong", n: m.n }); return; }
      if (!Number.isInteger(m.id) || typeof m.op !== "string" || typeof m.que !== "string" || m.op.length + m.que.length > 360 || (m.datos !== undefined && (typeof m.datos !== "string" || m.datos.length > T.datos))) return cerrar("El bloque hizo un pedido que no se entiende.");
      // Hacia la web cada pedido lleva un número que no se repite aunque cambie el hilo: una respuesta atrasada no cae en otro.
      pedidos.set(++pedido, m.id);
      puerto.postMessage({ t: "pide", id: pedido, op: m.op, que: m.que, datos: m.datos });
    }
  }
  const poner = ({ variables, oscuro }) => {
    for (const [k, v] of Object.entries(variables)) html.style.setProperty(k, v);
    html.style.colorScheme = oscuro ? "dark" : "normal"; // igual que la página de afuera: si no, el fondo se ve blanco
  };
  // Fuera de la vista todo se detiene al momento (la web además cierra el bloque a los 3 segundos).
  const calma = matchMedia("(prefers-reduced-motion: reduce)");
  function movimiento() {
    html.toggleAttribute("en-pausa", !seVe);
    if (!cerrado) w.postMessage({ t: "mueve", ve: seVe, menos: calma.matches });
  }
  calma.addEventListener("change", movimiento);
  alCerrar.push(() => calma.removeEventListener("change", movimiento), () => alMedir.disconnect(), () => { for (const u of propias) URL.revokeObjectURL(u); });

  // Echa a andar el código del bloque en un hilo nuevo.
  let fuente = "", variables = {};
  function arrancar(codigo) {
    if (afuera) {
      const nuevo = w = afuera.hilo(codigo, variables, calma.matches);
      nuevo.onmessage = (x) => { if (w === nuevo) delHilo(x.data); };
      nuevo.onerror = (x) => { if (w === nuevo) cerrar(x.message || "El código del bloque no se puede leer."); };
      return;
    }
    // Un solo archivo: nuestro hilo primero y el bloque después. Con eso basta «worker-src blob:»; script-src no abre blob:.
    const url = URL.createObjectURL(new Blob([`(${fuente})(${JSON.stringify(variables)}, ${calma.matches});\n(async () => { "use strict";\n${codigo}\n})().catch(fallo);`], { type: "text/javascript" }));
    const nuevo = w = new Worker(url);
    nuevo.onmessage = (x) => { if (w === nuevo) delHilo(x.data); };
    nuevo.onerror = (x) => { x.preventDefault(); if (w === nuevo) cerrar(x.message || "El código del bloque no se puede leer."); };
  }
  // Paso 324: otro código en la misma caja (un boceto que cambió). El hilo viejo se corta y lo dibujado se queda: el primer
  // dibujo del nuevo cambia solo lo distinto, así lo demás no parpadea ni parte de nuevo sus animaciones.
  function cambiarCodigo(codigo) {
    if (cerrado) return;
    w.terminate();
    pedidos.clear(); porDibujar = null;
    for (const c of lienzos.keys()) alMedir.unobserve(c);
    lienzos.clear(); // el hilo nuevo no los conoce: se le avisan al dibujar
    senalar(false);
    arrancar(codigo);
    movimiento();
  }

  // ---------- Señalar una parte (paso 324) ----------
  // Mientras se señala, un toque no llega al bloque: marca lo tocado y le cuenta a la web qué es. Lo mismo otra vez: lo que lo rodea.
  let senalando = false;
  function senalar(si) {
    senalando = si;
    html.toggleAttribute("senalando", si);
    if (!si) for (const x of raiz.querySelectorAll("[senalado]")) x.removeAttribute("senalado");
  }
  const corto = (t, n) => String(t ?? "").replace(/\s+/g, " ").trim().slice(0, n);
  const nombreDe = (x) => x.localName + (x.getAttribute("class") ? "." + x.getAttribute("class").trim().split(/\s+/).join(".") : "");
  raiz.addEventListener("mousedown", (e) => { if (senalando) e.preventDefault(); }, true); // señalando, un campo no toma el foco
  raiz.addEventListener("click", (e) => {
    if (!senalando) return;
    e.preventDefault(); e.stopImmediatePropagation();
    let x = e.target;
    if (x === raiz) return;
    if (x.hasAttribute("senalado") && x.parentElement !== raiz) x = x.parentElement;
    else for (let y = x.parentElement; y && y !== raiz; y = y.parentElement) if (y.hasAttribute("senalado") && y.parentElement !== raiz) { x = y.parentElement; break; }
    for (const y of raiz.querySelectorAll("[senalado]")) y.removeAttribute("senalado");
    const camino = [];
    for (let y = x; y && y !== raiz && camino.length < 5; y = y.parentElement) camino.unshift(nombreDe(y));
    const pedazo = x.outerHTML;
    x.setAttribute("senalado", "");
    puerto.postMessage({ t: "senalado", texto: corto(x.textContent, 120), camino: corto(camino.join(" > "), 300), html: corto(pedazo, 500) });
  }, true);

  function partir(suyo, { codigo, estilo, hilo, letras: suyas }) {
    puerto = suyo;
    fuente = hilo; variables = estilo.variables;
    letras = suyas;
    poner(estilo);
    puerto.onmessage = ({ data: m }) => {
      if (m.t === "estilo") { poner(m.estilo); variables = m.estilo.variables; if (afuera?.cambioElTema(m.estilo.oscuro) && porDibujar) { hojaDe = null; pronto(); } if (!cerrado) w.postMessage({ t: "colores", variables: m.estilo.variables }); return; }
      if (m.t === "letra") return new FontFace(m.nombre, m.bytes, { weight: "100 900" }).load().then(ponerLetra, () => {});
      if (m.t === "archivo") return llegoArchivo(m);
      if (m.t === "ve") { seVe = m.ve; movimiento(); if (seVe) mirarFluidez(); return; }
      if (m.t === "codigo") { cambiarCodigo(m.codigo); return puerto.postMessage({ t: "cambiado" }); } // lo dibujado desde aquí ya es del nuevo
      if (m.t === "senalar") return senalar(m.si);
      // Un botón que el bloque puso en la cabeza de la ventana: le llega como los de adentro.
      if (m.t === "tocar") return void w?.postMessage({ t: "toque", accion: m.accion, valor: m.valor ?? null, campos: campos() });
      if (m.t === "respuesta") { const id = pedidos.get(m.id); if (id === undefined) return; pedidos.delete(m.id); m.id = id; }
      if (!cerrado) w.postMessage(m);
    };
    arrancar(codigo);
    const mide = new ResizeObserver(medir);
    mide.observe(raiz);
    alCerrar.push(() => mide.disconnect());
  }
  if (!afuera) addEventListener("message", (e) => { if (e.source === parent && !puerto) partir(e.ports[0], e.data); });
  // Paso 329: el clic derecho abre el menú de la web, que está afuera. Con texto pintado queda el del navegador, para copiar.
  // Con el dedo apretado, lo mismo que menu.js: si el navegador no manda su clic derecho, se manda aquí, y sale una sola vez.
  const parte = (x) => Math.min(1, Math.max(0, x)), menu = (e, blanco = e.target) => {
    const r = afuera ? D.host.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
    const de = blanco.closest?.("[data-cosa]")?.dataset;
    puerto?.postMessage({ t: "menu", x: parte((e.clientX - r.left) / r.width), y: parte((e.clientY - r.top) / r.height), cosa: de?.cosa, dia: de?.dia });
  };
  let dedo = null, tragar = 0;
  const soltar = () => { clearTimeout(dedo?.reloj); dedo = null; };
  D.addEventListener("pointerdown", (e) => {
    soltar(); tragar = 0;
    const blanco = e.target; // después, visto desde afuera de una sombra, el blanco ya es otro
    // Lo de una agenda se arrastra con el dedo apretado (agenda-bloque.js): su menú lo abre la web al soltar sin mover.
    if (e.pointerType === "touch" && e.isPrimary && !e.target.closest?.(ES_CAMPO) && !(afuera && e.target.closest?.("[data-agenda]"))) dedo = { x: e.clientX, y: e.clientY, reloj: setTimeout(() => { dedo = null; tragar = Date.now() + 10000; menu(e, blanco); }, 550) };
  }, true);
  D.addEventListener("pointermove", (e) => { if (dedo && Math.hypot(e.clientX - dedo.x, e.clientY - dedo.y) > 10) soltar(); }, true);
  for (const t of ["pointerup", "pointercancel", "scroll"]) D.addEventListener(t, soltar, true);
  // Al soltar, el toque que el navegador imita se llevaría el foco (y con eso el menú se cierra) y tocaría el botón de abajo.
  D.addEventListener("touchend", (e) => { if (Date.now() < tragar && e.cancelable) e.preventDefault(); }, { capture: true, passive: false });
  D.addEventListener("click", (e) => { if (Date.now() < tragar) { tragar = 0; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  D.addEventListener("contextmenu", (e) => {
    const conDedo = !!dedo;
    soltar();
    if (afuera) e.stopPropagation(); // a la web le llega el que manda menu(), igual que desde un iframe
    if (Date.now() < tragar) return e.preventDefault();
    if (afuera && e.pointerType !== "mouse" && e.target.closest?.("[data-agenda]") && e.isTrusted) return e.preventDefault();
    if (!puerto || !e.isTrusted || e.target.closest?.(ES_CAMPO) || (!conDedo && String((D.getSelection ?? getSelection).call(D.getSelection ? D : window)))) return;
    e.preventDefault();
    menu(e);
  });
  // Lo que hay en los campos con data-campo, por nombre.
  function campos() {
    const todo = {};
    for (const x of [...raiz.querySelectorAll("input[data-campo],textarea[data-campo],select[data-campo]")].slice(0, 50)) {
      const k = x.dataset.campo.slice(0, 40);
      if (x.type === "radio") { if (x.checked) todo[k] = x.value.slice(0, LARGO); else todo[k] ??= null; }
      else todo[k] = x.type === "checkbox" ? x.checked : x.value.slice(0, LARGO);
    }
    return todo;
  }
  let sinEnviar = false;
  const hayEscrito = (hay) => { if (hay !== sinEnviar) puerto.postMessage({ t: "escrito", hay: (sinEnviar = hay) }); };
  const tocar = (x) => { if (!cerrado && !x.disabled) { hayEscrito(false); w.postMessage({ t: "toque", accion: x.dataset.accion, valor: x.dataset.valor ?? null, campos: campos() }); } };
  const deTexto = (x) => x.matches("textarea,select,input:not([type=checkbox],[type=radio])");
  raiz.addEventListener("input", (e) => {
    const x = e.target;
    if (cerrado || !x.matches(ES_CAMPO)) return;
    if (deTexto(x)) hayEscrito(true);
    if (x.dataset.campo) w.postMessage({ t: "escribe", campo: x.dataset.campo.slice(0, 40), valor: x.type === "checkbox" ? x.checked : x.value.slice(0, LARGO), campos: campos() });
  });
  // Un campo con data-formulario: al terminar de cambiarlo, la web recibe «<data-formulario>:<lo escrito>».
  raiz.addEventListener("change", (e) => {
    const x = e.target;
    if (cerrado || !e.isTrusted || !x.matches("input[data-formulario]")) return;
    hayEscrito(false);
    puerto.postMessage({ t: "formulario", cual: `${x.dataset.formulario}:${x.value.slice(0, 20)}` });
  });
  raiz.addEventListener("keydown", (e) => {
    if (e.isComposing || senalando) return;
    // En una lista de pestañas (role="tablist"), las flechas pasan a la de al lado y la eligen.
    const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key], pestana = paso && !e.ctrlKey && !e.metaKey && !e.altKey && e.target.closest('[role="tab"]');
    if (pestana) {
      const todas = [...pestana.closest('[role="tablist"]')?.querySelectorAll('[role="tab"]:not(:disabled)') ?? []], otra = todas[(todas.indexOf(pestana) + paso + todas.length) % todas.length];
      if (!otra || otra === pestana) return;
      e.preventDefault();
      otra.focus();
      if (otra.dataset.formulario) { if (e.isTrusted && !cerrado) puerto.postMessage({ t: "formulario", cual: otra.dataset.formulario }); } else if (otra.dataset.accion) tocar(otra);
      return;
    }
    // Un dibujo que hace de botón (una parte de una dona) se toca con el teclado igual que uno de verdad.
    if (["Enter", " "].includes(e.key) && e.target.matches('[data-accion][role="button"]:not(button)')) { e.preventDefault(); return tocar(e.target); }
    if (e.key !== "Enter") return;
    if (e.target.matches("a[data-enlace]")) { e.preventDefault(); if (e.isTrusted) puerto.postMessage({ t: "enlace", url: e.target.dataset.enlace }); }
    // Enter en un campo de un formulario de varios: como tocar el botón que lo guarda (data-enter dice su data-clave).
    else if (e.target.matches("input[data-enter]")) {
      e.preventDefault();
      if (!e.isTrusted || cerrado) return;
      // El bloque redibuja en su hilo: se espera a que haya leído lo escrito antes de mirar qué dice el botón.
      const clave = e.target.dataset.enter;
      alEco = () => {
        const boton = [...raiz.querySelectorAll("button[data-formulario]")].find((b) => b.dataset.clave === clave);
        if (boton && !boton.disabled) { puerto.postMessage({ t: "formulario", cual: boton.dataset.formulario }); if (boton.dataset.accion) tocar(boton); }
      };
      w.postMessage({ t: "eco" });
    } else if (e.target.matches("input[data-accion]") && deTexto(e.target)) { e.preventDefault(); tocar(e.target); }
  });
  raiz.addEventListener("click", (e) => {
    const enlace = e.target.closest("[data-enlace]");
    // isTrusted: un toque de verdad. El código del bloque corre en el hilo y no puede fabricar uno.
    if (enlace) { e.preventDefault(); if (e.isTrusted && !cerrado) puerto.postMessage({ t: "enlace", url: enlace.dataset.enlace }); return; }
    // El botón ⋯ de una fila (data-mas): el menú de su cosa, como con el clic derecho.
    const mas = e.target.closest("[data-mas]");
    if (mas) { e.preventDefault(); if (e.isTrusted && !cerrado) menu(e, mas); return; }
    // Pide el formulario de la web (nueva cosa o editar una). Solo con un toque de verdad; lo abre y lo guarda la web.
    const form = e.target.closest("[data-formulario]");
    if (form && !form.matches(ES_CAMPO)) { e.preventDefault(); if (e.isTrusted && !cerrado && !form.disabled) puerto.postMessage({ t: "formulario", cual: form.dataset.formulario });
      if (!form.dataset.accion) return; } // con data-accion además se le avisa al bloque
    const x = e.target.closest("[data-accion]"), campo = e.target.closest(ES_CAMPO);
    // Un campo de texto se toca para escribir (envía con Enter); y el toque de un <label> llega otra vez desde su casilla.
    if (!x || (campo && deTexto(campo)) || (e.target.closest("label")?.control && !e.target.matches(ES_CAMPO))) return;
    tocar(x);
  });
  return { partir, soltar() { cerrado = true; soltar(); w?.terminate(); for (const f of alCerrar.splice(0)) f(); } };
}
