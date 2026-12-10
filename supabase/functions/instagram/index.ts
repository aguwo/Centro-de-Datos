// Edge Function "instagram" (paso 270): la puerta de Instagram de Martita. Meta avisa aquí cuando le llega un mensaje
// a la cuenta de Martita, y si lo escribió el dueño queda en el buzón (martita_mensajes, canal «instagram»). El
// servidor no se abre a internet: Martita lo lee del buzón y contesta ella misma por la API de Instagram.
// Sin sesión (Meta no tiene una): la protege la firma de cada aviso. Si falta un secreto, no entra nada.
//   INSTAGRAM_VERIFICAR  la palabra que se escribe en el panel de Meta al conectar el webhook
//   INSTAGRAM_SECRETO    la clave de la app (pueden ser dos separadas por coma: la de la app y la de Instagram)
//   INSTAGRAM_DE         el identificador del Instagram del dueño; mientras falte, el registro dice quién escribió
import { firmaValida, iguales, leerAviso } from "./mensajes.js";

const URL_BASE = Deno.env.get("SUPABASE_URL")!;
const LLAVE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const rest = (ruta: string, init: RequestInit = {}) => fetch(`${URL_BASE}/rest/v1/${ruta}`, {
  ...init, headers: { apikey: LLAVE, authorization: `Bearer ${LLAVE}`, "content-type": "application/json", ...init.headers },
});

// La llave de servicio se salta la seguridad por fila: el dueño de cada fila se pone aquí, y es el del servidor.
async function dueno(): Promise<string> {
  const r = await rest("servidor_duenos?select=usuario&order=desde&limit=1");
  const filas = r.ok ? await r.json() : [];
  if (!filas[0]?.usuario) throw new Error(`no encuentro al dueño del servidor (${r.status})`);
  return filas[0].usuario;
}

Deno.serve(async (req) => {
  // Meta comprueba la dirección una vez: hay que devolverle su número si trae la palabra correcta.
  if (req.method === "GET") {
    const q = new URL(req.url).searchParams, palabra = Deno.env.get("INSTAGRAM_VERIFICAR");
    return palabra && q.get("hub.mode") === "subscribe" && iguales(q.get("hub.verify_token") ?? "", palabra)
      ? new Response(q.get("hub.challenge") ?? "") : new Response("no", { status: 403 });
  }
  if (req.method !== "POST") return new Response("no", { status: 405 });
  if (Number(req.headers.get("content-length") ?? 0) > 1_000_000) return new Response("no", { status: 413 });
  const cuerpo = await req.text();
  const secretos = (Deno.env.get("INSTAGRAM_SECRETO") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const cual = await firmaValida(cuerpo, req.headers.get("x-hub-signature-256"), secretos);
  if (cual < 0) return new Response("firma mala", { status: 401 });
  let aviso;
  try { aviso = JSON.parse(cuerpo); } catch { return new Response("no es JSON", { status: 400 }); }

  const { mensajes, ajenos, adjuntos } = leerAviso(aviso, Deno.env.get("INSTAGRAM_DE")?.trim() ?? "");
  console.log(JSON.stringify({ secreto: cual, mensajes: mensajes.length, ajenos, adjuntos })); // sin el texto de nadie
  try {
    if (mensajes.length) {
      const owner_id = await dueno();
      for (const m of mensajes) {
        const r = await rest("martita_mensajes", {
          method: "POST", headers: { prefer: "return=minimal" },
          body: JSON.stringify({ owner_id, canal: "instagram", autor: "agustin", texto: m.texto, id_externo: m.id_externo, datos: { de: m.de } }),
        });
        // 409: Meta reintentó un aviso que ya estaba guardado.
        if (!r.ok && r.status !== 409) throw new Error(`no pude guardar (${r.status}): ${(await r.text()).slice(0, 200)}`);
      }
    }
  } catch (e) {
    console.error(String((e as Error).message));
    return new Response("error", { status: 500 }); // Meta lo vuelve a mandar
  }
  return new Response("ok");
});
