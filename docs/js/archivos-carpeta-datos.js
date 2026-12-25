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
export function avisoSinServidor(permiso, intentado = false) {
  if (permiso === "prompt" && !intentado) return { texto: "Tus archivos están en el servidor de la casa. Al conectar, el navegador te pedirá permiso para usar tu red local: acéptalo.", boton: "Conectar" };
  if (permiso === "denied") return { texto: "El navegador tiene bloqueado el acceso a tu red local, y sin él no se llega al servidor. Actívalo en el ícono junto a la dirección → Permisos → Acceso a la red local, y recarga.", boton: "Reintentar" };
  return { texto: "No llego al servidor. Revisa que Tailscale esté prendido en este equipo y que el servidor esté encendido.", boton: "Reintentar" };
}
