// Conecta el servidor a tu centro de datos (paso 137). Se corre una sola vez, como el usuario que va a correr el panel:
//   sudo -u claude node estado-servidor/conectar.mjs
// Te llega el mismo correo con enlace que usas para entrar a la web. NO hagas clic en el enlace: cópialo
// (clic derecho > Copiar dirección del enlace) y pégalo aquí. Este programa lo abre sin navegador y guarda la sesión.
// Si lo abriste por error, corre esto de nuevo.
import { createInterface } from "node:readline/promises";
import { URL, LLAVE, ARCHIVO, guardar } from "./sesion.mjs";

const rl = createInterface({ input: process.stdin, output: process.stdout });
const correo = (await rl.question("Tu correo del centro de datos: ")).trim();
const r = await fetch(`${URL}/auth/v1/otp`, {
  method: "POST", headers: { apikey: LLAVE, "Content-Type": "application/json" },
  body: JSON.stringify({ email: correo, create_user: false }),
});
if (!r.ok) { console.error(`No pude pedir el correo: ${r.status} ${await r.text()}`); process.exit(1); }
const enlace = (await rl.question("Te mandé un correo. Copia el enlace (sin abrirlo) y pégalo aquí: ")).trim();
rl.close();

// El enlace responde con una redirección que trae la sesión después del «#». No se sigue: solo se lee.
const destino = (await fetch(enlace, { redirect: "manual" })).headers.get("location") ?? "";
const renovar = /refresh_token=([^&]+)/.exec(destino)?.[1];
if (!renovar) { console.error("El enlace no sirvió (¿ya lo habías abierto?). Corre conectar.mjs otra vez."); process.exit(1); }
guardar(decodeURIComponent(renovar));
console.log(`Listo: el servidor quedó conectado (la sesión está en ${ARCHIVO}). Ahora corre instalar.sh.`);
