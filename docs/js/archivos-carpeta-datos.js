// Paso 345: lo de «Archivos» de una carpeta que se puede probar sin pantalla.
export const TROZO = 8 * 1024 * 1024;

export const extensionDe = (n) => /\.([^.]+)$/.exec(n)?.[1].toLowerCase() ?? "";
// Cómo se ve: "pdf" y "word" (como copia en PDF), "imagen", "video", "audio" u "otro" (solo se descarga).
export function claseDe(a) {
  const e = extensionDe(a.nombre);
  if (a.tipo === "application/pdf") return "pdf";
  if (["doc", "docx", "docm", "odt", "rtf"].includes(e)) return "word";
  const m = /^(image|video|audio)\//.exec(a.tipo ?? "")?.[1];
  return m === "image" ? "imagen" : m ?? "otro";
}
export function tamanoDicho(b) {
  if (!b) return "0 kB";
  if (b < 1024 * 1024) return `${Math.max(1, Math.round(b / 1024))} kB`;
  const [n, u] = b < 1024 ** 3 ? [b / 1024 ** 2, "MB"] : [b / 1024 ** 3, "GB"];
  return `${n.toFixed(1).replace(/\.0$/, "").replace(".", ",")} ${u}`;
}
// Renombrar cambia el nombre, no la extensión: de ella sale el tipo del archivo.
export function partesDelNombre(n) {
  const m = /^(.+)(\.[^.]+)$/.exec(n);
  return m ? [m[1], m[2]] : [n, ""];
}
// Qué decirle a la persona cuando no se llega al servidor. permiso: el de «red local» de Chrome, o null si no se sabe.
// intentado: ya se probó llegar. Sin eso, el permiso sin contestar se explica antes de pedirlo.
// abierta: la cuenta entra por internet, sin Tailscale ni permiso de red local.
export function avisoSinServidor(permiso, intentado = false, abierta = false) {
  if (abierta) return { texto: "El servidor de los archivos no contesta. Puede estar apagado un rato; tus archivos siguen guardados ahí.", boton: "Reintentar" };
  if (permiso === "prompt" && !intentado) return { texto: "Tus archivos están en el servidor de la casa. Al conectar, el navegador te pedirá permiso para usar tu red local: acéptalo.", boton: "Conectar" };
  if (permiso === "denied") return { texto: "El navegador tiene bloqueado el acceso a tu red local, y sin él no se llega al servidor. Actívalo en el ícono junto a la dirección → Permisos → Acceso a la red local, y recarga.", boton: "Reintentar" };
  return { texto: "No llego al servidor. Revisa que Tailscale esté prendido en este equipo y que el servidor esté encendido.", boton: "Reintentar" };
}
// Paso 357: solo la cuenta del dueño del servidor va a la copia diaria (decisión del 11-dic).
export const SIN_RESPALDO = "Quedan en un solo disco, en un servidor en una casa, y no se copian a ninguna otra parte. Si ese disco falla, se pierden. Guarda también tu propia copia de lo importante.";
// Paso 351: el nombre del tipo, el color de su cuadro y la fecha corta, como en el boceto.
export function tipoDe(a) {
  const e = extensionDe(a.nombre), clase = claseDe(a);
  if (["ppt", "pptx", "odp"].includes(e)) return { nombre: "PowerPoint", color: "ppt" };
  if (["xls", "xlsx", "ods", "csv"].includes(e)) return { nombre: "Planilla", color: "otro" };
  if (["zip", "rar", "7z", "gz", "tar"].includes(e)) return { nombre: "Comprimido", color: "otro" };
  return { pdf: { nombre: "PDF", color: "pdf" }, word: { nombre: "Word", color: "word" }, imagen: { nombre: "Imagen", color: "imagen" },
    video: { nombre: "Video", color: "imagen" }, audio: { nombre: "Audio", color: "otro" }, otro: { nombre: "Archivo", color: "otro" } }[clase];
}
// Paso 354: la segunda línea de un archivo en el buscador: dónde está y, si calzó por dentro, qué dice y en qué página.
export function detalleHallado(a, carpeta) {
  const p = a.partes?.[0];
  return [tipoDe(a).nombre + (carpeta ? ` en ${carpeta}` : ""), p && (a.paginas > 1 ? `pág. ${p.pagina}: ` : "") + p.extracto].filter(Boolean).join(" · ");
}
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export function fechaCorta(cuando, hoy = new Date()) {
  const d = new Date(cuando), corta = `${String(d.getDate()).padStart(2, "0")}-${MESES[d.getMonth()]}`;
  return d.getFullYear() === hoy.getFullYear() ? corta : `${corta}-${d.getFullYear()}`;
}
// Paso 365: ordenar lo de una carpeta. El tipo es el nombre que ya se muestra (PDF, Word, Imagen…).
export const tiposDe = (archivos) => [...new Set(archivos.map((a) => tipoDe(a).nombre))].sort((a, b) => a.localeCompare(b, "es"));
const llano = (t) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
// Por el nombre (todas las palabras, sin mirar tildes) y por tipo; "" no filtra.
export function filtrarArchivos(archivos, texto, tipo) {
  const palabras = llano(texto).split(/\s+/).filter(Boolean);
  return archivos.filter((a) => (!tipo || tipoDe(a).nombre === tipo) && palabras.every((p) => llano(a.nombre).includes(p)));
}
// Mover no tiene pedido propio en el servidor: es a la papelera y recuperar en la otra carpeta. Un corte puede perder la
// respuesta de algo que sí se hizo, así que ante cualquier falla se mira dónde quedó antes de decirlo.
// pedir: el que habla con el servidor.
export async function moverArchivo(pedir, a, destino) {
  const esta = async (nodo) => (await pedir(`/v1/nodos/${nodo}/archivos`)).archivos.find((x) => x.id === a.id);
  const recuperar = (nodo) => pedir(`/v1/papelera/${a.id}/recuperar`, { metodo: "POST", cuerpo: { nodo } });
  await pedir(`/v1/nodos/${destino}/archivos`); // antes de tocar nada: que se llegue y la carpeta sea tuya
  try {
    await pedir(`/v1/nodos/${a.nodo}/archivos/${a.id}`, { metodo: "DELETE" });
    return await recuperar(destino);
  } catch (e) {
    const alla = await esta(destino).catch(() => null);
    if (alla) return alla;
    await recuperar(a.nodo).catch(() => {});
    const aqui = await esta(a.nodo).catch(() => "no se sabe");
    if (aqui === "no se sabe") throw new Error("se cortó a medias: si no está en su carpeta, búscalo en la papelera");
    if (!aqui) throw new Error("quedó en la papelera: recupéralo desde ahí");
    throw e;
  }
}
export const espacioDicho = (e, aqui) => [`En esta carpeta ${tamanoDicho(aqui)}`, `usado en total ${tamanoDicho(e.usado)} de ${tamanoDicho(e.tope)}`, e.papelera ? `${tamanoDicho(e.papelera)} en la papelera` : ""].filter(Boolean).join(" · ");
