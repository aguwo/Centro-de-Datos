// Punto de entrada de la Edge Function "mcp" (Deno).
// URL pública: https://<proyecto>.supabase.co/functions/v1/mcp
import { createClient } from "npm:@supabase/supabase-js@2";
import { atenderPost } from "./servidor.ts";
import { crearPedirArchivos } from "./archivos.ts";
import { crearRepositorio } from "./repositorio.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
// Paso 354: la entrada del servidor de los archivos (Tailscale Funnel): solo busca y lee, con la sesión de quien pregunta.
const ARCHIVOS_IA_URL = Deno.env.get("ARCHIVOS_IA_URL") ?? "https://servidor.tail2aa47a.ts.net:8443";

function urlPublica(req: Request): string {
  const u = new URL(req.url);
  return `${SUPABASE_URL}/functions/v1${u.pathname.replace(/^\/functions\/v1/, "").replace(/\/\.well-known.*$/, "")}`;
}

// Metadatos OAuth (RFC 9728): le dicen al cliente MCP (por ejemplo Claude) dónde iniciar sesión.
function metadatosRecurso(req: Request): Response {
  return Response.json({
    resource: urlPublica(req),
    authorization_servers: [`${SUPABASE_URL}/auth/v1`],
    bearer_methods_supported: ["header"],
    scopes_supported: ["openid", "email", "profile"],
    resource_name: "Centro de datos",
  });
}

function noAutorizado(req: Request): Response {
  const meta = `${urlPublica(req)}/.well-known/oauth-protected-resource`;
  return new Response(JSON.stringify({ error: "Se necesita iniciar sesión" }), {
    status: 401,
    headers: { "content-type": "application/json", "WWW-Authenticate": `Bearer resource_metadata="${meta}"` },
  });
}

Deno.serve(async (req) => {
  const { pathname } = new URL(req.url);
  if (pathname.includes("/.well-known/oauth-protected-resource")) return metadatosRecurso(req);

  // Sin sesión válida, CUALQUIER pedido (también GET o HEAD) responde 401 con la dirección de los metadatos OAuth.
  // Algunos clientes (Gemini) revisan la dirección con GET antes de conectar: un 405 sin WWW-Authenticate les hacía
  // creer que el servidor no usa OAuth estándar.
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return noAutorizado(req);
  // Paso 280: x-centro-canal = "mcp" para que el historial (0049) sepa por dónde llegó cada cambio. Sin él, la base
  // pone "mcp" solo si el token trae client_id (los conectores OAuth, como claude.ai); Martita entra con una sesión
  // normal y quedaba «sin canal». Lo pone el servidor, no se copia de quien llama.
  // La conversación (x-centro-conversacion) va en un cliente aparte por llamada: ver conConversacion.
  const cliente = (extra: Record<string, string> = {}) =>
    createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${token}`, "x-centro-canal": "mcp", ...extra } },
      auth: { persistSession: false },
    });
  const db = cliente();
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return noAutorizado(req);

  if (req.method === "GET") return new Response("Usa POST (MCP Streamable HTTP)", { status: 405, headers: { Allow: "POST, DELETE" } });
  if (req.method === "DELETE") return new Response(null, { status: 204 });
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST, DELETE" } });

  return atenderPost(req, crearRepositorio(db, data.user.id, (c) => cliente({ "x-centro-conversacion": c }), crearPedirArchivos(ARCHIVOS_IA_URL, token)));
});
