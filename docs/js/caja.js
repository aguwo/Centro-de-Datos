// Paso 305 (D1): la caja aislada donde corre un bloque programado, del lado de la web.
//
// El código del bloque pasa por tres murallas:
//   1. Un iframe sandbox="allow-scripts" sin allow-same-origin: otro origen. No ve la página, la sesión, las cookies ni
//      lo guardado en el navegador, y no puede abrir ventanas, mandar formularios ni mover la página de arriba.
//   2. Su CSP (abajo): nada de internet. Y la de index.html, frame-src 'none': el iframe tampoco puede navegar
//      (cambiar su dirección sería otra forma de mandar datos afuera, y la CSP de adentro no lo impide).
//      img-src blob: (paso 318) deja ver solo imágenes que ya están aquí adentro: una dirección blob: nunca sale a internet.
//   3. Dentro del iframe el bloque corre en un hilo (caja-marco.js), sin página. Solo pide dibujar.
// Todo lo que pide pasa por el portero (caja-reglas.js). No importa base.js: la caja no sabe de Supabase.
import { arrastreDeAgenda } from "./agenda-bloque.js";
import { arrastreDeProductividad } from "./productividad-bloque.js";
import { hilo, marco } from "./caja-marco.js";
import { TOPES, leerMensaje, crearPortero } from "./caja-reglas.js";
import { revisarArchivo } from "./archivos-bloque.js";

const CSP = (nonce) => `default-src 'none'; script-src 'nonce-${nonce}'; worker-src blob:; img-src blob:; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'`;
export const BASE = `*{box-sizing:border-box}html,body{margin:0;background:transparent;overflow:hidden}
body{font:var(--letra-m,14px)/1.5 var(--sans,system-ui);letter-spacing:var(--interletra-texto,0);color:var(--texto)}
img{max-width:100%;height:auto}img:not([src]){opacity:0}canvas{display:block;width:100%;height:150px}
button{font:inherit;letter-spacing:inherit;color:inherit}a[data-enlace]{color:var(--acento);text-decoration:underline;cursor:pointer}
input:not([type=checkbox],[type=radio],[type=range],[type=color]),textarea,select{font:inherit;letter-spacing:inherit;color:inherit;background:transparent;border:1px solid var(--linea);border-radius:var(--radio-s,8px);padding:6px 10px;min-height:40px;max-width:100%}
input[type=checkbox],input[type=radio]{width:18px;height:18px;accent-color:var(--acento)}option{color:CanvasText;background:Canvas}:focus-visible{outline:2px solid var(--acento);outline-offset:-2px}`;

// Lo que manda la caja sobre el bloque: la pausa, menos movimiento y los topes. Va en la primera capa, donde «!important» le
// gana a cualquier regla del bloque; el nombre de la capa cambia cada vez para que no pueda escribir en ella.
const TODO = (s) => `${s},${s}::before,${s}::after`;
const NADA = "filter:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;box-shadow:none!important;text-shadow:none!important;mix-blend-mode:normal!important;mask-image:none!important;-webkit-mask-image:none!important;will-change:auto!important;animation:none!important;transition:none!important";
export const MANDA = `${TODO("html[en-pausa] *")}{animation-play-state:paused!important}
${TODO("html[liviano] *")}{${NADA}}${TODO("[sin-efectos]")}{${NADA}}
[senalado]{outline:2px solid var(--acento)!important;outline-offset:2px!important}
html[senalando] *{cursor:crosshair!important;-webkit-user-select:none!important;user-select:none!important}html[senalando] :disabled{pointer-events:none!important}
[sin-relleno]{fill:none!important;stroke:none!important}
:is(mask,pattern,clipPath,marker) *{mask:none!important;filter:none!important;clip-path:none!important;marker:none!important}
@media (prefers-reduced-motion:reduce){${TODO("*")}{animation-duration:.01ms!important;animation-delay:0s!important;animation-iteration-count:1!important;transition-duration:.01ms!important;transition-delay:0s!important}}`;

const paginaDeLaCaja = (nonce, oscuro) => `<!doctype html><html lang="es"${oscuro ? ' style="color-scheme:dark"' : ""}><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP(nonce)}"><style>@layer c${nonce}{${MANDA}}${BASE}</style></head>
<body><div id="bloque" style="display:flow-root"></div><script nonce="${nonce}">(${marco})(${JSON.stringify(TOPES)})</script></body></html>`;

/**
 * Abre un bloque dentro de `donde`. directo: quien lo pone en la misma página en vez de un iframe (directo.js); sin él, la caja.
 * @param {HTMLElement} donde
 * @param {{ nombre: string, codigo: string, permisos: string[], servicios: Record<string, (datos?: unknown) => Promise<unknown>>,
 *   estilo: { variables: Record<string, string>, oscuro: boolean },
 *   archivos?: { lista: { nombre: string, tipo: string }[], leer: (nombre: string) => Promise<ArrayBuffer> }, alDibujar?: () => void, alFallar?: (texto: string, elAnterior: boolean) => void,
 *   alSenalar?: (parte: { texto: string, camino: string, html: string }) => void, alEnlace?: (url: string) => void, alMudar?: () => void }} o
 * @returns {{ escrito(): boolean, codigo(o: { codigo: string, permisos: string[], servicios: object }): void, senalar(si: boolean): void, estilo(e): void, letra(nombre: string, bytes: ArrayBuffer): void, cambio(): void, ve(si: boolean): void, cerrar(): void }}
 */
export function abrirCaja(donde, { nombre, codigo, permisos, servicios, estilo, archivos = { lista: [], leer: null }, alDibujar = () => {}, alFallar = () => {}, alSenalar = () => {}, alEnlace = () => {}, alMudar = () => {}, cosaDe, registroDe, alFormulario, alTitular }, directo = null) {
  if (codigo.length > TOPES.codigo) { alFallar("El código del bloque es demasiado largo."); return { escrito: () => false, pendiente: () => false, tocar() {}, codigo() {}, senalar() {}, estilo() {}, letra() {}, cambio() {}, ve() {}, cerrar() {} }; }
  let atender = crearPortero({ permisos, servicios, sinTopes: !!directo });
  const { port1: puerto, port2: suyo } = new MessageChannel();
  const f = directo ? directo.crear(estilo) : document.createElement("iframe");
  if (!directo) {
    f.setAttribute("sandbox", "allow-scripts");
    f.setAttribute("referrerpolicy", "no-referrer");
    f.title = nombre;
    f.srcdoc = paginaDeLaCaja(crypto.randomUUID(), estilo.oscuro);
  }
  f.className = "caja-bloque";

  let abierta = true, cargo = false, dibujo = false, cambiando = 0, espera = false, faltas = 0, latidos = 0, n = 0, van = 0, sinEnviar = false, porGuardar = false, seVe = true; // sin verse, el que dibuja con requestAnimationFrame espera
  const cerrar = () => {
    if (!abierta) return;
    abierta = false;
    clearInterval(reloj);
    puerto.close();
    directo?.cerrar();
    f.remove(); // con el iframe se va también su hilo
  };
  const fallar = (texto) => { if (abierta) { cerrar(); alFallar(texto, cambiando > 0); } }; // true: falló el código anterior, cuando el nuevo ya iba en camino
  // Una imagen o una letra del bloque: solo las suyas, una vez cada una, y revisada de nuevo aquí (pudo guardarla otra persona).
  const dados = new Set();
  async function darArchivo(nombre) {
    if (dados.has(nombre)) return;
    dados.add(nombre);
    const no = (error) => mandar({ t: "archivo", nombre, error });
    if (!archivos.lista.some((a) => a.nombre === nombre)) return no(`El bloque no tiene un archivo «${nombre}».`);
    try {
      const bytes = await archivos.leer(nombre), r = revisarArchivo(new Uint8Array(bytes));
      if (!r.ok) return no(r.error);
      const copia = bytes.slice(0);
      mandar({ t: "archivo", nombre, tipo: r.tipo, bytes: copia }, [copia]);
    } catch { no(`No se pudo leer el archivo «${nombre}».`); }
  }
  const mandar = (m, pasar = []) => { if (abierta) puerto.postMessage(m, pasar); };

  // El vigía. Cuenta latidos y no segundos: si el equipo se durmió, no lo da por pegado al despertar.
  const reloj = setInterval(() => {
    van = 0;
    if (!cargo) return;
    if (seVe && ++latidos >= TOPES.primero && !dibujo) return fallar("El bloque no alcanzó a dibujar nada.");
    if (espera && ++faltas >= TOPES.faltas) return fallar("El bloque se quedó pegado y se cerró.");
    if (!espera && !directo) { // un directo pegado no deja correr ni esto: de eso se ocupa su marca (directo.js)
      espera = true; mandar({ t: "ping", n: ++n }); }
  }, TOPES.latido);

  puerto.onmessage = async ({ data }) => {
    if (!abierta) return;
    if (++van > TOPES.mensajes * TOPES.latido / 1000 * 2) return fallar("El bloque manda demasiados mensajes.");
    const m = leerMensaje(data);
    if (!m) return;
    if (m.t === "alto") { if (!directo && f.getClientRects().length) f.style.height = m.px + "px"; } // en un apartado escondido todo mide cero: vale lo de antes
    else if (m.t === "cambiado") cambiando--;
    else if (m.t === "dibujado") { if (!dibujo && !cambiando) { dibujo = true; alDibujar(); } }
    else if (m.t === "pong") { if (m.n === n) { espera = false; faltas = 0; } }
    else if (m.t === "error") fallar(m.texto || "El bloque falló.");
    else if (m.t === "archivo") darArchivo(m.nombre);
    else if (m.t === "senalado") alSenalar(m);
    else if (m.t === "titulo") alTitular?.(m);
    else if (m.t === "escrito") sinEnviar = m.hay;
    else if (m.t === "pendiente") porGuardar = m.hay;
    // El toque dentro de la caja también activa esta página: sin uno reciente no se abre nada.
    else if (m.t === "enlace") { if (navigator.userActivation?.isActive !== false) alEnlace(m.url); }
    else if (m.t === "formulario") { if (navigator.userActivation?.isActive !== false) alFormulario?.(m.cual); }
    else if (m.t === "menu") { // paso 329: el clic derecho no sale solo del iframe; se repite sobre él y sigue como en cualquier parte
      const r = f.getBoundingClientRect(), deRegistro = m.cosa?.[0] === "r", id = m.cosa && (deRegistro ? registroDe : cosaDe)?.(m.cosa), que = deRegistro ? "registro" : "nodo";
      // Sobre una cosa suya sale el menú de esa cosa. El iframe la lleva solo mientras dura el evento.
      if (id) f.dataset[que] = id;
      if (id && m.dia) f.dataset.dia = m.dia;
      f.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: r.left + m.x * r.width, clientY: r.top + m.y * r.height, button: 2 }));
      delete f.dataset[que];
      delete f.dataset.dia;
    }
    else mandar(await atender(m));
  };
  const paraEmpezar = { codigo, estilo, letras: archivos.lista.filter((a) => a.tipo.startsWith("font/")).map((a) => a.nombre) };
  let ventana = null;
  if (!directo) f.onload = () => {
    // La web cambió la tarjeta de lugar y el navegador recargó el iframe: es otra ventana. Si navegó él mismo, es la de siempre.
    if (cargo && f.contentWindow !== ventana) { cerrar(); return alMudar(); }
    if (cargo) return fallar("El bloque intentó salir de su caja y se cerró."); // una segunda carga: cambió de dirección
    cargo = true; ventana = f.contentWindow;
    f.contentWindow.postMessage({ ...paraEmpezar, hilo: String(hilo) }, "*", [suyo]); // "*": su origen es nulo, no hay otro que poner
  };
  donde.append(f);
  // Arrastrar una cosa desde un bloque propio (data-arrastra="REF"), como una fila de siempre: viaja su id, que pone la web.
  // El código del bloque no ve el arrastre ni el id. cosaDe solo viene en lo tuyo; en la caja de otra persona no hay nada.
  if (directo) f.addEventListener("dragstart", (e) => {
    const x = e.composedPath().find((n) => n.dataset?.arrastra), id = x && cosaDe?.(x.dataset.arrastra);
    if (id) e.dataTransfer.setData("text/plain", id);
  }, true); // en la bajada: el bloque directo no deja subir sus eventos (directo.js)
  if (directo) { cargo = true; directo.partir(suyo, paraEmpezar); }
  // Y la agenda por horas (data-agenda): soltar una tarea a una hora y mover lo que ya está.
  if (directo && f.shadowRoot) arrastreDeAgenda(f.shadowRoot, () => alFormulario?.agenda);
  // Y Productividad: soltar sobre un área, un proyecto u otra tarea.
  if (directo && f.shadowRoot) arrastreDeProductividad(f.shadowRoot, () => alFormulario?.productividad?.());
  // Paso 324: el mismo bloque con otro código, sin cerrar la caja (caja-marco.js). El vigía parte de cero con el hilo nuevo.
  const otroCodigo = (o) => {
    if (o.codigo.length > TOPES.codigo) return fallar("El código del bloque es demasiado largo.");
    atender = crearPortero({ ...o, sinTopes: !!directo });
    cosaDe = o.cosaDe;
    alFormulario = o.alFormulario;
    registroDe = o.registroDe;
    alTitular = o.alTitular;
    espera = dibujo = sinEnviar = porGuardar = false; faltas = latidos = 0;
    cambiando++; // un «dibujado» que venía en camino es del código anterior
    mandar({ t: "codigo", codigo: o.codigo });
  };
  return { directo: !!directo, escrito: () => sinEnviar, pendiente: () => porGuardar, codigo: otroCodigo, senalar: (si) => mandar({ t: "senalar", si }), estilo: (e) => mandar({ t: "estilo", estilo: e }), letra: (nom, bytes) => mandar({ t: "letra", nombre: nom, bytes }), cambio: () => mandar({ t: "cambio" }), tocar: (accion, valor) => mandar({ t: "tocar", accion, valor }), ve: (si) => { seVe = si; mandar({ t: "ve", ve: si }); }, cerrar };
}
