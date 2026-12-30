// El panel del servidor (paso 137): mide el servidor cada 5 segundos y lo deja en el centro de datos con tu sesión.
// Lo corre systemd (estado-servidor.service) todo el tiempo; a mano: node estado-servidor/enviar.mjs
//
//   cada INTERVALO   reemplaza la fila de servidor_estado (la web la recibe al instante por tiempo real); lleva qué
//                    encargos de Claude Code siguen vivos y sale antes si eso cambia (vivos.mjs)
//   cada minuto      agrega una fila a servidor_muestras con el promedio del minuto (para los gráficos)
//   cada hora        borra las muestras de hace más de 2 días y los pedidos de archivos de hace más de 1 hora
//   aparte           contesta los pedidos de archivos de la web (servidor_pedidos, archivos.mjs): la base avisa al
//                    llegar uno (tiempo-real.mjs, SQL 0059) y mira cada 30 s de respaldo; sin aviso, cada 3 s (1 s
//                    durante 2 minutos después de un pedido). Las órdenes (ordenes.mjs) escuchan igual
//   aparte           paso 220: cada hora (y al arrancar) mide cómo se usa Claude Code (flujo.mjs) y lo deja en
//                    servidor_flujo, una fila por día; borra lo de hace más de 120 días
//   aparte           paso 335: sube las conversaciones de Claude Code, ya sin claves (conversaciones.mjs, SQL 0053),
//                    apenas se escriben (juntando lo de un segundo)
//   aparte           paso 337: pasa a las sesiones de Claude Code lo que escribes en la web (ordenes.mjs, SQL 0054)
//   aparte           paso 339: baja los archivos que subes y sube los que deja cada sesión (adjuntos.mjs, SQL 0055)
//   aparte           paso 7 del gestor: avisa al celular si una sesión pregunta, termina o falla (avisos.mjs, SQL 0057);
//                    el cupo y cuán llena va cada conversación van en la misma fila de estado (medidas.mjs)
// Solo SALE hacia Supabase: no abre ningún puerto, así que no cambia nada de la seguridad del servidor.
import { medir } from "./medir.mjs";
import { URL, LLAVE, renovar } from "./sesion.mjs";
import { contestar, leerRaices } from "./archivos.mjs";
import { subirConversaciones } from "./conversaciones.mjs";
import { atenderOrdenes, CARPETA as CARPETA_WEB } from "./ordenes.mjs";
import { atenderAdjuntos } from "./adjuntos.mjs";
import { leerSecretos } from "./conversaciones.mjs";
import { leerVivos, pausa } from "./vivos.mjs";
import { despertador, escucharAvisos } from "./tiempo-real.mjs";
import { leerMedidas } from "./medidas.mjs";
import { atenderAvisos, publicado as avisos } from "./avisos.mjs";
import { atenderRevision } from "./revision.mjs";
import { medirFlujo, diaLocal, GUARDAR_DIAS as FLUJO_DIAS } from "./flujo.mjs";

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
  if (sesion && Date.now() > sesion.vence - 120_000) sesion = null;
  await conSesion();
  const r = await fetch(`${URL}/rest/v1/${ruta}`, {
    method, body: body && JSON.stringify(body),
    headers: { apikey: LLAVE, Authorization: `Bearer ${sesion.token}`, "Content-Type": "application/json", ...(prefer && { Prefer: prefer }) },
  });
  if (r.status === 401) sesion = null; // el token se venció antes de tiempo: la próxima vuelta pide otro
  if (!r.ok) throw Object.assign(new Error(`${method} ${ruta.split("?")[0]}: ${r.status} ${await r.text()}`), { status: r.status });
  return method === "GET" || prefer?.includes("return=representation") ? r.json() : null;
}
// Paso 339: los archivos viven en Storage (bucket «adjuntos»), con la misma sesión.
async function almacen(ruta, { method = "GET", body, tipo } = {}) {
  if (sesion && Date.now() > sesion.vence - 120_000) sesion = null;
  await conSesion();
  const r = await fetch(`${URL}/storage/v1/object/adjuntos/${ruta}`, { method, body,
    signal: AbortSignal.timeout(30_000), headers: { apikey: LLAVE, Authorization: `Bearer ${sesion.token}`, ...(tipo && { "Content-Type": tipo }) } });
  if (r.status === 401) sesion = null;
  if (!r.ok) throw new Error(`archivo: ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r;
}
const archivos = {
  bajar: async (ruta) => Buffer.from(await (await almacen(ruta)).arrayBuffer()),
  usuario: async () => { await conSesion(); return sesion.usuario; },
};
const subirArchivo = (ruta, datos, tipo) => almacen(ruta, { method: "POST", body: datos, tipo });
// Para que dos vueltas no pidan sesión al mismo tiempo (Supabase cambia la llave en cada renovación: la segunda fallaría).
let renovando = null;
const conSesion = async () => { if (!sesion) sesion = await (renovando ??= renovar().finally(() => (renovando = null))); };

// Paso 4 del gestor cómodo: la base avisa lo que escribes y los archivos que pides (tiempo-real.mjs, SQL 0059).
const paraOrdenes = despertador(), paraPedidos = despertador();
let oido = null;
const escuchando = () => !!oido?.vivo();
function escuchar() {
  oido = escucharAvisos({ url: URL, llave: LLAVE,
    sesion: async () => { if (sesion && Date.now() > sesion.vence - 120_000) sesion = null; await conSesion(); return sesion; },
    // Al unirse o cortarse se despiertan las dos: una para ponerse al día, la otra para volver a preguntar seguido.
    alAviso: ({ t }) => { if (t !== "pedido") paraOrdenes.tocar(); if (t !== "orden") paraPedidos.tocar(); } });
}

// Los pedidos de archivos: se leen los sin contestar del último minuto (uno más viejo ya nadie lo espera) y se contestan.
async function atenderPedidos() {
  const raices = leerRaices(process.env.ARCHIVOS);
  let rapido = 0, fallas = 0;
  for (;;) {
    let hubo = false;
    try {
      await conSesion();
      const equipo = process.env.EQUIPO ?? "servidor";
      const desde = new Date(Date.now() - MINUTO).toISOString();
      const pedidos = await pedir(`servidor_pedidos?select=id,tipo,ruta&equipo=eq.${equipo}&respondido=is.null&creado=gt.${desde}&order=creado&limit=5`);
      for (const p of pedidos) {
        const { respuesta = null, error = null } = contestar(p, raices);
        await pedir(`servidor_pedidos?id=eq.${p.id}`, { method: "PATCH", body: { respuesta, error, respondido: new Date().toISOString() } });
        hubo = true;
      }
      fallas = 0;
    } catch (e) {
      // Si la tabla no existe todavía (falta pegar la migración 0029), se revisa cada 5 minutos sin llenar el registro.
      if (fallas++ === 0) console.error(`Pedidos de archivos: ${e.status === 404 ? "falta la tabla servidor_pedidos (pega supabase/migrations/0029_servidor_archivos.sql)" : e.message}`);
      await new Promise((ok) => setTimeout(ok, e.status === 404 ? 5 * MINUTO : Math.min(MINUTO, 3000 * fallas)));
      continue;
    }
    if (hubo) rapido = Date.now() + 2 * MINUTO;
    // Escuchando, preguntar es solo el respaldo (menos que el minuto que dura un pedido).
    await paraPedidos.esperar(escuchando() ? 30_000 : Date.now() < rapido ? 1000 : 3000);
  }
}

// El flujo de trabajo con Claude Code (paso 220). Cualquier falla (el script no está, falla, falta la tabla 0046 o no hay
// internet) se anota una vez y se reintenta a la hora siguiente: el panel sigue igual.
async function medirElFlujo() {
  let ultimoError = "";
  for (;;) {
    try {
      const datos = await medirFlujo();
      const ahora = new Date();
      // Sin owner_id: la base pone el de la sesión (auth.uid()); pedir() ya consigue la sesión.
      await pedir("servidor_flujo?on_conflict=owner_id,dia", { method: "POST", prefer: "resolution=merge-duplicates",
        body: { dia: diaLocal(ahora), fecha: ahora.toISOString(), datos } });
      await pedir(`servidor_flujo?dia=lt.${diaLocal(new Date(ahora - FLUJO_DIAS * 864e5))}`, { method: "DELETE" });
      if (ultimoError) console.log("Flujo de trabajo: volvió a funcionar.");
      ultimoError = "";
    } catch (e) {
      const texto = e.status === 404 ? "falta la tabla servidor_flujo (pega supabase/migrations/0046_servidor_flujo.sql)" : e.message;
      if (texto !== ultimoError) console.error(`Flujo de trabajo: ${texto}. Lo intento de nuevo en una hora.`);
      ultimoError = texto;
    }
    await new Promise((ok) => setTimeout(ok, HORA));
  }
}

async function correr() {
  let marca = {}, minuto = [], ultimoMinuto = Date.now(), ultimaLimpieza = 0, fallas = 0;
  console.log(`Midiendo cada ${INTERVALO / 1000} s y enviando a ${URL}`);
  for (;;) {
    const inicio = Date.now();
    let encargos;
    try {
      const m = await medir(marca);
      marca = m.marca;
      const equipo = process.env.EQUIPO ?? "servidor";
      await conSesion();
      encargos = await leerVivos(); // recién leído: es la prueba de que siguen vivos
      const claude = { ...(await leerMedidas()), ...(avisos.clave && { avisos: avisos.clave }) };
      await pedir("servidor_estado?on_conflict=owner_id,equipo", { method: "POST", prefer: "resolution=merge-duplicates",
        body: { owner_id: sesion.usuario, equipo, fecha: new Date(inicio).toISOString(), datos: { ...m.datos, intervalo: INTERVALO / 1000, encargos, claude } } });
      minuto.push(paraGrafico(m.datos));
      if (inicio - ultimoMinuto >= MINUTO) {
        await pedir("servidor_muestras", { method: "POST", body: { equipo, fecha: new Date(inicio).toISOString(), ...promedio(minuto) } });
        minuto = []; ultimoMinuto = inicio;
      }
      if (inicio - ultimaLimpieza >= HORA) {
        await pedir(`servidor_muestras?fecha=lt.${new Date(inicio - GUARDAR_DIAS * 864e5).toISOString()}`, { method: "DELETE" });
        await pedir(`servidor_pedidos?creado=lt.${new Date(inicio - HORA).toISOString()}`, { method: "DELETE" }).catch(() => {});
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
    // Sin fallas, la espera se corta apenas cambia quién está vivo.
    const queda = Math.max(0, espera - (Date.now() - inicio));
    if (fallas) await new Promise((ok) => setTimeout(ok, queda));
    else await pausa(queda, encargos);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) { correr(); escuchar(); atenderPedidos(); medirElFlujo(); subirConversaciones(pedir); atenderOrdenes(pedir, archivos, { escuchando, despierta: paraOrdenes });
  atenderAvisos(pedir);
  atenderRevision(pedir, archivos.usuario);
  atenderAdjuntos({ pedir, ...archivos, subir: subirArchivo, quitar: (ruta) => almacen(ruta, { method: "DELETE" }), carpeta: CARPETA_WEB, secretos: leerSecretos }); }
