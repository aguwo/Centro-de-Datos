// Ver los archivos del servidor desde la web (paso 137b). La web no le habla al servidor: deja un «pedido» en la tabla
// servidor_pedidos («muéstrame /srv/servidor/docker») y este programa, que ya está conectado, lo contesta en la misma fila.
//
// SOLO LEE. Nunca escribe, borra ni ejecuta nada de lo pedido. Y solo mira dentro de unas carpetas permitidas:
//   ARCHIVOS="/srv/servidor,/srv/datos"   (las de siempre; se cambian con esa variable en el servicio)
// Fuera de ellas, nada. Los enlaces simbólicos se siguen hasta el final y si apuntan afuera, tampoco.
// Lo que parece secreto (.env, secretos/, llaves, .git) aparece con candado en la lista, pero no se abre.
import { readdirSync, lstatSync, statSync, realpathSync, openSync, readSync, closeSync, readFileSync } from "node:fs";
import { resolve, basename, join, extname, sep } from "node:path";

export const RAICES_DE_SIEMPRE = ["/srv/servidor", "/srv/datos"];
export const MAX_TEXTO = 256 * 1024;      // de un archivo de texto se manda hasta esto (el resto queda cortado)
export const MAX_IMAGEN = 1536 * 1024;    // una imagen más grande no se manda
export const MAX_LISTA = 1000;            // entradas de una carpeta

// Nombres que nunca se abren (en cualquier parte de la ruta). La lista sale de lo que ya se trata como secreto en
// /srv/servidor/.gitignore, más llaves, la sesión del centro de datos y el .git (su config puede traer tokens).
const SECRETOS = [/^\.env(\..*)?$/i, /\.env$/i, /^secretos?$/i, /\.(key|pem|p12|pfx|kdbx|keystore|jks)$/i, /^id_(rsa|dsa|ecdsa|ed25519)/i,
  /^\.git$/, /^\.netrc$/, /^\.pgpass$/, /^\.ssh$/, /^\.gnupg$/, /credential/i, /^sesion(\.nueva)?$/i, /^\.npmrc$/];
export const esSecreto = (nombre) => SECRETOS.some((r) => r.test(nombre));

const IMAGENES = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp" };

export const leerRaices = (texto) => (texto ? texto.split(",").map((x) => x.trim()).filter((x) => x.startsWith("/")) : RAICES_DE_SIEMPRE);

// ¿Se puede mirar esta ruta? Devuelve la ruta real (sin enlaces ni «..») o lanza un error que se le muestra a la persona.
// Se revisa la ruta pedida Y la real: los dos deben estar dentro de una raíz y sin partes secretas.
export function permitida(pedida, raices) {
  if (typeof pedida !== "string" || !pedida.startsWith("/") || pedida.length > 1024 || pedida.includes("\0")) throw falla("Ruta no válida.");
  const dentro = (r, x) => x === r || x.startsWith(r.endsWith(sep) ? r : r + sep);
  const limpia = resolve(pedida);
  const fuera = () => falla("Esa carpeta no está entre las que se pueden ver.");
  if (!raices.some((r) => dentro(resolve(r), limpia))) throw fuera(); // antes de mirar el disco: de afuera no se sabe ni si existe
  let real;
  try { real = realpathSync(limpia); } catch { throw falla("No existe (o no se puede leer)."); }
  const raiz = raices.map((r) => { try { return realpathSync(r); } catch { return null; } }).filter(Boolean).find((r) => dentro(r, real));
  if (!raiz) throw fuera();
  const partes = real.slice(raiz.length).split(sep).filter(Boolean);
  if ([...partes, ...limpia.split(sep).filter(Boolean)].some(esSecreto)) throw falla("Es un archivo protegido (puede tener claves): no se muestra.");
  return real;
}
const falla = (mensaje) => Object.assign(new Error(mensaje), { paraLaPersona: true });

// Nombres de usuario y de grupo desde /etc/passwd y /etc/group (para «dueño»).
let nombres = null;
function dueno(uid, gid) {
  if (!nombres) {
    const tabla = (archivo) => new Map((readFileSync(archivo, "utf8")).split("\n").map((l) => l.split(":")).filter((c) => c.length > 2).map((c) => [+c[2], c[0]]));
    try { nombres = { u: tabla("/etc/passwd"), g: tabla("/etc/group") }; } catch { nombres = { u: new Map(), g: new Map() }; }
  }
  return `${nombres.u.get(uid) ?? uid}:${nombres.g.get(gid) ?? gid}`;
}
// 0o100644 → «rw-r--r--»
export const permisos = (modo) => [6, 3, 0].map((s) => ((modo >> s) & 4 ? "r" : "-") + ((modo >> s) & 2 ? "w" : "-") + ((modo >> s) & 1 ? "x" : "-")).join("");

function entrada(carpeta, nombre) {
  const ruta = join(carpeta, nombre);
  const l = lstatSync(ruta);
  let s = l, roto = false;
  if (l.isSymbolicLink()) { try { s = statSync(ruta); } catch { roto = true; } }
  const tipo = s.isDirectory() ? "carpeta" : s.isFile() ? "archivo" : "otro";
  const e = { nombre, tipo, tamano: tipo === "archivo" ? s.size : null, modificado: s.mtime.toISOString(), permisos: permisos(l.mode), dueno: dueno(l.uid, l.gid) };
  if (l.isSymbolicLink()) e.enlace = roto ? "roto" : true;
  if (esSecreto(nombre)) e.protegido = true;
  if (tipo === "carpeta" && !e.protegido) { try { e.dentro = readdirSync(ruta).length; } catch { e.dentro = null; } }
  return e;
}

// Lo que hay en una carpeta: primero las carpetas, después los archivos, por nombre.
export function listar(pedida, raices) {
  const ruta = permitida(pedida, raices);
  if (!statSync(ruta).isDirectory()) throw falla("No es una carpeta.");
  const todos = readdirSync(ruta);
  const lista = todos.slice(0, MAX_LISTA).map((n) => { try { return entrada(ruta, n); } catch { return { nombre: n, tipo: "otro", error: true }; } })
    .sort((a, b) => (a.tipo === "carpeta" ? 0 : 1) - (b.tipo === "carpeta" ? 0 : 1) || a.nombre.localeCompare(b.nombre, "es", { numeric: true }));
  return { ruta: pedida, real: ruta, entradas: lista, total: todos.length, cortado: todos.length > MAX_LISTA };
}

// Un archivo: si es texto, su contenido (hasta MAX_TEXTO); si es una imagen chica, en base64; si no, solo sus datos.
export function abrir(pedida, raices) {
  const ruta = permitida(pedida, raices);
  const s = statSync(ruta);
  if (!s.isFile()) throw falla("No es un archivo.");
  const base = { ruta: pedida, nombre: basename(ruta), tamano: s.size, modificado: s.mtime.toISOString(), permisos: permisos(s.mode), dueno: dueno(s.uid, s.gid) };
  const imagen = IMAGENES[extname(ruta).toLowerCase()];
  if (imagen) return s.size <= MAX_IMAGEN ? { ...base, clase: "imagen", mime: imagen, base64: readFileSync(ruta).toString("base64") } : { ...base, clase: "grande" };
  const cuanto = Math.min(s.size, MAX_TEXTO);
  const buf = Buffer.alloc(cuanto);
  const fd = openSync(ruta, "r");
  let leidos;
  try { leidos = readSync(fd, buf, 0, cuanto, 0); } finally { closeSync(fd); }
  const trozo = buf.subarray(0, leidos);
  if (esBinario(trozo)) return { ...base, clase: "binario" };
  return { ...base, clase: "texto", texto: trozo.toString("utf8"), cortado: s.size > leidos };
}
// Un archivo con bytes 0 o con muchos caracteres de control no es texto.
export function esBinario(buf) {
  const muestra = buf.subarray(0, 8192);
  if (muestra.includes(0)) return true;
  let raros = 0;
  for (const b of muestra) if (b < 7 || (b > 13 && b < 32 && b !== 27)) raros++;
  return muestra.length > 0 && raros / muestra.length > 0.1;
}

// Contesta un pedido de la tabla. Nunca lanza: lo que falle va en «error», con un texto que se entienda.
export function contestar(pedido, raices) {
  try {
    if (pedido.tipo === "raices") return { respuesta: { entradas: raices.map((r) => { try { return { ...entrada("/", r.slice(1)), nombre: r }; } catch { return { nombre: r, tipo: "carpeta", error: true }; } }) } };
    if (pedido.tipo === "carpeta") return { respuesta: listar(pedido.ruta, raices) };
    if (pedido.tipo === "archivo") return { respuesta: abrir(pedido.ruta, raices) };
    return { error: "Pedido desconocido." };
  } catch (e) {
    return { error: e.paraLaPersona ? e.message : e.code === "EACCES" ? "El panel no tiene permiso para leer eso." : "No se pudo leer." };
  }
}
