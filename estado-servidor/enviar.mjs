// El panel del servidor (paso 137): mide el servidor cada 5 segundos y lo deja en el centro de datos con tu sesión.
// Lo corre systemd (estado-servidor.service) todo el tiempo; a mano: node estado-servidor/enviar.mjs
//
//   cada INTERVALO   reemplaza la fila de servidor_estado (la web la recibe al instante por tiempo real)
//   cada minuto      agrega una fila a servidor_muestras con el promedio del minuto (para los gráficos)
//   cada hora        borra las muestras de hace más de 2 días
// Solo SALE hacia Supabase: no abre ningún puerto, así que no cambia nada de la seguridad del servidor.
import { medir } from "./medir.mjs";
import { URL, LLAVE, renovar } from "./sesion.mjs";

export const INTERVALO = Number(process.env.INTERVALO ?? 5) * 1000;
const MINUTO = 60_000, HORA = 3_600_000, GUARDAR_DIAS = 2;

// Promedia lo juntado en un minuto (las mediciones que no traen un número no cuentan).
export function promedio(lista) {
  const prom = (k) => { const xs = lista.map((x) => x[k]).filter((x) => typeof x === "number"); return xs.length ? Math.round(10 * xs.reduce((a, b) => a + b, 0) / xs.length) / 10 : null; };
  return { cpu: prom("cpu"), ram: prom("ram"), temp: prom("temp"), baja: prom("baja"), sube: prom("sube") };
}
// Lo de una medición que va a los gráficos.
export const paraGrafico = (d) => ({ cpu: d.cpu, ram: d.ram ? Math.round(1000 * d.ram.usada / d.ram.total) / 10 : null, temp: d.temp, baja: d.red?.baja, sube: d.red?.sube });

let sesion = null;
async function pedir(ruta, { method = "GET", body, prefer } = {}) {
  if (!sesion || Date.now() > sesion.vence - 120_000) sesion = await renovar();
  const r = await fetch(`${URL}/rest/v1/${ruta}`, {
    method, body: body && JSON.stringify(body),
    headers: { apikey: LLAVE, Authorization: `Bearer ${sesion.token}`, "Content-Type": "application/json", ...(prefer && { Prefer: prefer }) },
  });
  if (r.status === 401) sesion = null; // el token se venció antes de tiempo: la próxima vuelta pide otro
  if (!r.ok) throw new Error(`${method} ${ruta.split("?")[0]}: ${r.status} ${await r.text()}`);
}

async function correr() {
  let marca = {}, minuto = [], ultimoMinuto = Date.now(), ultimaLimpieza = 0, fallas = 0;
  console.log(`Midiendo cada ${INTERVALO / 1000} s y enviando a ${URL}`);
  for (;;) {
    const inicio = Date.now();
    try {
      const m = await medir(marca);
      marca = m.marca;
      const equipo = process.env.EQUIPO ?? "servidor";
      if (!sesion) sesion = await renovar();
      await pedir("servidor_estado?on_conflict=owner_id,equipo", { method: "POST", prefer: "resolution=merge-duplicates",
        body: { owner_id: sesion.usuario, equipo, fecha: new Date(inicio).toISOString(), datos: { ...m.datos, intervalo: INTERVALO / 1000 } } });
      minuto.push(paraGrafico(m.datos));
      if (inicio - ultimoMinuto >= MINUTO) {
        await pedir("servidor_muestras", { method: "POST", body: { equipo, fecha: new Date(inicio).toISOString(), ...promedio(minuto) } });
        minuto = []; ultimoMinuto = inicio;
      }
      if (inicio - ultimaLimpieza >= HORA) {
        await pedir(`servidor_muestras?fecha=lt.${new Date(inicio - GUARDAR_DIAS * 864e5).toISOString()}`, { method: "DELETE" });
        ultimaLimpieza = inicio;
      }
      if (fallas) console.log("Volvió a funcionar.");
      fallas = 0;
    } catch (e) {
      // Sin la sesión no hay nada que hacer: se sale con error y systemd lo vuelve a intentar en un minuto.
      if (e.vencida || /No hay sesión/.test(e.message)) { console.error(e.message); process.exit(1); }
      if (fallas++ % 12 === 0) console.error(`No pude enviar (${e.message}). Sigo intentando.`); // sin llenar el registro
    }
    // Sin internet se espera un poco más entre intentos (hasta 1 minuto).
    const espera = fallas ? Math.min(MINUTO, INTERVALO * 2 ** Math.min(fallas, 4)) : INTERVALO;
    await new Promise((ok) => setTimeout(ok, Math.max(0, espera - (Date.now() - inicio))));
  }
}

if (import.meta.url === `file://${process.argv[1]}`) correr();
