// Paso 270: lo que se puede probar sin Supabase de la puerta de Instagram: la firma de Meta y qué mensajes se aceptan.
// JavaScript simple (sin tipos) para que lo importen igual Deno (index.ts) y las pruebas (Node).
const bytes = (t) => new TextEncoder().encode(t);

// Compara sin cortar antes en la primera diferencia (para que el tiempo no delate cuánto se acertó).
export function iguales(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// X-Hub-Signature-256 = «sha256=» + HMAC del cuerpo tal como llegó. La documentación de Meta no dice si firma con la
// clave de la app o con la de Instagram: se aceptan las dos y se devuelve cuál fue (-1 = ninguna).
export async function firmaValida(cuerpo, firma, secretos) {
  for (const [i, secreto] of secretos.entries()) {
    const llave = await crypto.subtle.importKey("raw", bytes(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const mac = new Uint8Array(await crypto.subtle.sign("HMAC", llave, bytes(cuerpo)));
    if (iguales(`sha256=${[...mac].map((x) => x.toString(16).padStart(2, "0")).join("")}`, firma ?? "")) return i;
  }
  return -1;
}

// ¿Es un enlace a una publicación de instagram.com? (los reels compartidos podrían llegar así, o como video suelto)
function esPublicacion(url) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && /^(www\.)?instagram\.com$/.test(u.hostname) && /\/(reels?|p|tv)\//.test(u.pathname);
  } catch { return false; }
}
const anfitrion = (url) => { try { return new URL(url).hostname; } catch { return "(sin dirección)"; } };

// De un aviso de Meta, los mensajes que entran al buzón: solo los que mandó `de` (el Instagram del dueño). Lo propio
// (ecos), lo borrado y lo de cualquier otra persona se ignora. `ajenos` y `adjuntos` son para el registro.
export function leerAviso(aviso, de) {
  const mensajes = [], ajenos = [], adjuntos = [];
  if (aviso?.object !== "instagram") return { mensajes, ajenos, adjuntos };
  for (const entrada of aviso.entry ?? []) {
    for (const e of entrada.messaging ?? []) {
      const m = e.message, quien = String(e.sender?.id ?? "");
      if (!m?.mid || !quien || m.is_echo || m.is_self || m.is_deleted) continue;
      if (!de || quien !== de) { ajenos.push(quien); continue; }
      const partes = [m.text];
      for (const a of m.attachments ?? []) {
        const url = a.payload?.url ?? "";
        adjuntos.push({ tipo: String(a.type), anfitrion: anfitrion(url) });
        partes.push(esPublicacion(url) ? url : `[Adjunto de Instagram (${String(a.type).slice(0, 30)}) que todavía no se puede abrir]`);
      }
      const texto = partes.filter(Boolean).join("\n").slice(0, 20000);
      if (texto) mensajes.push({ id_externo: String(m.mid), de: quien, texto });
    }
  }
  return { mensajes, ajenos, adjuntos };
}
