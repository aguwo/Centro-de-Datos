// Paso 288: «JWT expired». El permiso (token) con que la web le habla a la base dura una hora, y la librería lo renueva
// mirando el reloj del aparato: si está atrasado, o la pestaña despertó con una consulta a medio salir, se manda uno
// vencido y la base responde 401. Aquí se renueva y se repite la consulta UNA vez. Repetir es seguro también al
// escribir: con 401 la base rechazó la consulta antes de hacer nada.
export const SESION_VENCIDA = "Tu sesión venció. Entra de nuevo con Google.";
export const SIN_RENOVAR = "No pude renovar tu sesión. Revisa tu internet y recarga la página.";

const tokenDe = (headers) => new Headers(headers).get("Authorization")?.replace(/^Bearer /i, "") ?? "";
function cuentaDe(token) {
  try {
    const parte = token.split(".")[1].replaceAll("-", "+").replaceAll("_", "/");
    return JSON.parse(atob(parte.padEnd(Math.ceil(parte.length / 4) * 4, "="))).sub ?? null;
  } catch { return null; }
}
async function esVencida(r) {
  if (r.status !== 401) return false;
  const cuerpo = await r.clone().json().catch(() => null);
  return /jwt expired/i.test(cuerpo?.message ?? "");
}
// La misma respuesta de error, con un mensaje que se entiende.
const conMensaje = (message) => new Response(JSON.stringify({ code: "PGRST303", message, details: null, hint: null }),
  { status: 401, headers: { "Content-Type": "application/json" } });

// pedir: el fetch de siempre. auth: () => db.auth (función, porque db se crea después que esto).
export function conSesionRenovada(pedir, auth) {
  let renovando = null; // varias consultas vencen juntas (recargar() lee 9 cosas): se renueva una sola vez
  const renovar = (usado) => (renovando ??= (async () => {
    const { data } = await auth().getSession();
    if (data.session && data.session.access_token !== usado) return { token: data.session.access_token }; // otra ya la renovó
    const { data: nueva, error } = await auth().refreshSession();
    if (nueva?.session) return { token: nueva.session.access_token };
    const { data: ahora, error: sinLeer } = await auth().getSession();
    if (ahora.session && ahora.session.access_token !== usado) return { token: ahora.session.access_token }; // la renovó otra pestaña justo recién
    // Rechazada de verdad: 400, 401 o 403, o la librería ya la cerró. Lo demás (sin red, Supabase ocupado) no saca a nadie.
    if (![400, 401, 403].includes(error?.status) && (ahora.session || sinLeer)) return { mensaje: SIN_RENOVAR };
    // Con el reloj atrasado la librería cree que sigue viva y no la cierra: se cierra aquí para que salga el botón de entrar.
    if (ahora.session) await auth().signOut({ scope: "local" });
    return { mensaje: SESION_VENCIDA };
  })().catch(() => ({ mensaje: SIN_RENOVAR })).finally(() => { renovando = null; }));

  return async (url, init = {}) => {
    const r = await pedir(url, init);
    if (!(await esVencida(r))) return r;
    const usado = tokenDe(init.headers);
    const { token, mensaje } = await renovar(usado);
    if (!token) return conMensaje(mensaje);
    if (cuentaDe(token) !== cuentaDe(usado)) return conMensaje(SIN_RENOVAR); // entró otra cuenta: esto no era suyo
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${token}`);
    const otra = await pedir(url, { ...init, headers });
    return (await esVencida(otra)) ? conMensaje(SIN_RENOVAR) : otra;
  };
}
