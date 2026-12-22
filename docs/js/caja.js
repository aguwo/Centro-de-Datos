// Paso 305 (D1): la caja aislada donde corre un bloque programado, del lado de la web.
//
// El código del bloque pasa por tres murallas:
//   1. Un iframe sandbox="allow-scripts" sin allow-same-origin: otro origen. No ve la página, la sesión, las cookies ni
//      lo guardado en el navegador, y no puede abrir ventanas, mandar formularios ni mover la página de arriba.
//   2. Su CSP (abajo): nada de internet. Y la de index.html, frame-src 'none': el iframe tampoco puede navegar
//      (cambiar su dirección sería otra forma de mandar datos afuera, y la CSP de adentro no lo impide).
//   3. Dentro del iframe el bloque corre en un hilo (caja-marco.js), sin página. Solo pide dibujar.
// Todo lo que pide pasa por el portero (caja-reglas.js). No importa base.js: la caja no sabe de Supabase.
import { hilo, marco } from "./caja-marco.js";
import { TOPES, leerMensaje, crearPortero } from "./caja-reglas.js";

const CSP = (nonce) => `default-src 'none'; script-src 'nonce-${nonce}'; worker-src blob:; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'`;
const BASE = `*{box-sizing:border-box}html,body{margin:0;background:transparent;overflow:hidden}
body{font:var(--letra-m,14px)/1.5 var(--sans,system-ui);letter-spacing:var(--interletra-texto,0);color:var(--texto)}
button{font:inherit;letter-spacing:inherit;color:inherit}:focus-visible{outline:2px solid var(--acento);outline-offset:-2px}`;

const paginaDeLaCaja = (nonce, oscuro) => `<!doctype html><html lang="es"${oscuro ? ' style="color-scheme:dark"' : ""}><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP(nonce)}"><style>${BASE}</style><style id="hoja"></style></head>
<body><div id="bloque" style="display:flow-root"></div><script nonce="${nonce}">(${marco})(${JSON.stringify(TOPES)})</script></body></html>`;

/**
 * Abre un bloque dentro de `donde`.
 * @param {HTMLElement} donde
 * @param {{ nombre: string, codigo: string, permisos: string[], servicios: Record<string, (datos?: unknown) => Promise<unknown>>,
 *   estilo: { variables: Record<string, string>, oscuro: boolean }, alDibujar?: () => void, alFallar?: (texto: string) => void }} o
 * @returns {{ estilo(e): void, letra(nombre: string, bytes: ArrayBuffer): void, cambio(): void, cerrar(): void }}
 */
export function abrirCaja(donde, { nombre, codigo, permisos, servicios, estilo, alDibujar = () => {}, alFallar = () => {} }) {
  if (codigo.length > TOPES.codigo) { alFallar("El código del bloque es demasiado largo."); return { estilo() {}, letra() {}, cambio() {}, cerrar() {} }; }
  const atender = crearPortero({ permisos, servicios });
  const { port1: puerto, port2: suyo } = new MessageChannel();
  const f = document.createElement("iframe");
  f.setAttribute("sandbox", "allow-scripts");
  f.setAttribute("referrerpolicy", "no-referrer");
  f.className = "caja-bloque";
  f.title = nombre;
  f.srcdoc = paginaDeLaCaja(crypto.randomUUID(), estilo.oscuro);

  let abierta = true, cargo = false, dibujo = false, espera = false, faltas = 0, latidos = 0, n = 0, van = 0;
  const cerrar = () => {
    if (!abierta) return;
    abierta = false;
    clearInterval(reloj);
    puerto.close();
    f.remove(); // con el iframe se va también su hilo
  };
  const fallar = (texto) => { if (abierta) { cerrar(); alFallar(texto); } };
  const mandar = (m, pasar = []) => { if (abierta) puerto.postMessage(m, pasar); };

  // El vigía. Cuenta latidos y no segundos: si el equipo se durmió, no lo da por pegado al despertar.
  const reloj = setInterval(() => {
    van = 0;
    if (!cargo) return;
    if (++latidos >= TOPES.primero && !dibujo) return fallar("El bloque no alcanzó a dibujar nada.");
    if (espera && ++faltas >= TOPES.faltas) return fallar("El bloque se quedó pegado y se cerró.");
    if (!espera) { espera = true; mandar({ t: "ping", n: ++n }); }
  }, TOPES.latido);

  puerto.onmessage = async ({ data }) => {
    if (!abierta) return;
    if (++van > TOPES.mensajes * TOPES.latido / 1000 * 2) return fallar("El bloque manda demasiados mensajes.");
    const m = leerMensaje(data);
    if (!m) return;
    if (m.t === "alto") f.style.height = m.px + "px";
    else if (m.t === "dibujado") { if (!dibujo) { dibujo = true; alDibujar(); } }
    else if (m.t === "pong") { if (m.n === n) { espera = false; faltas = 0; } }
    else if (m.t === "error") fallar(m.texto || "El bloque falló.");
    else mandar(await atender(m));
  };
  f.onload = () => {
    if (cargo) return fallar("El bloque intentó salir de su caja y se cerró."); // una segunda carga: cambió de dirección
    cargo = true;
    f.contentWindow.postMessage({ hilo: String(hilo), codigo, estilo }, "*", [suyo]); // "*": su origen es nulo, no hay otro que poner
  };
  donde.append(f);
  return { estilo: (e) => mandar({ t: "estilo", estilo: e }), letra: (nom, bytes) => mandar({ t: "letra", nombre: nom, bytes }), cambio: () => mandar({ t: "cambio" }), cerrar };
}
