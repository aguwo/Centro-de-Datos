// Corre el radar una vez (paso 135): node radar-pc/buscar.mjs. Lo llama correr.ps1 con tu sesión en CENTRO_TOKEN.
import { SUPABASE_URL, SUPABASE_KEY } from "../docs/config.js";
import { revisar } from "./radar.mjs";

const { CENTRO_TOKEN } = process.env;
if (!CENTRO_TOKEN) { console.error("Falta tu sesión del centro de datos: corre universidad-pc/conectar.ps1 una vez."); process.exit(1); }
await revisar({ url: SUPABASE_URL, llave: SUPABASE_KEY, token: CENTRO_TOKEN });
