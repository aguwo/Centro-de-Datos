// Datos públicos de tu proyecto Supabase. La "publishable key" (o anon key) es pública por diseño:
// la seguridad la pone Row Level Security (paso 5), no esconder esta llave.
// NUNCA pongas aquí la service_role key ni la contraseña de la base de datos.
export const SUPABASE_URL = "https://fugvincuaakcnvujtqlt.supabase.co";
export const SUPABASE_KEY = "sb_publishable_wRHmAdtjRyyril1ZeuAHlQ_zAS1zy35";
// Paso 286: la voz en vivo de Martita. Solo se llega con Tailscale (tailscale serve en el servidor, sin Funnel).
export const VOZ_URL = "wss://servidor.tail2aa47a.ts.net:5443";
// Paso 345: los archivos de cada carpeta viven en el disco del servidor. Solo se llega con Tailscale.
export const ARCHIVOS_URL = "https://servidor.tail2aa47a.ts.net:5444";
// La entrada de las demás cuentas, por internet (Cloudflare Tunnel). Vacía = cerrada: no ven el bloque «Archivos».
// Se llena recién cuando el túnel está abierto (README del servidor, «Archivos del centro»): "https://archivos.<dominio>".
export const ARCHIVOS_ABIERTOS_URL = "";
