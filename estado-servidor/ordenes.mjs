// Paso 337: lo que se escribe en el gestor de planes a una sesión de Claude Code (SQL 0054). Lo corre enviar.mjs, con tu
// sesión. Aquí solo se pasa el recado: se deja en ~/.config/centro-de-datos/web/ y lo hace sistema/encargos/encargo.py
// (repo Servidor), que teclea en la sesión o la retoma. Solo sirve para los encargos ya aprobados (sesiones.json).
import { mkdir, readdir, readFile, rename, rm, stat, utimes, writeFile } from "node:fs/promises";
import { connect } from "node:net";
import { homedir } from "node:os";
import { join } from "node:path";
import { leerSecretos, tapar } from "./conversaciones.mjs";
import { archivosDeOrden } from "./adjuntos.mjs";
import { despertador } from "./tiempo-real.mjs";

const SESIONES = process.env.SESIONES ?? "/var/lib/martita-claude/sesiones.json";
export const CARPETA = process.env.WEB_ORDENES ?? join(homedir(), ".config/centro-de-datos/web");
const SOCKET = process.env.SOCKET_ORDENES ?? "/run/encargos-web.sock";
const CADA = 2000, RESPALDO = 20_000, VIGENTE = 30_000, VIEJA = 24 * 3600_000, ARRANCANDO = 30_000;
const NOMBRE = /^(?=.{3,40}$)[a-z0-9]+(-[a-z0-9]+)*\.[a-z0-9]+(-[a-z0-9]+)*$/, ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const json = async (ruta, sino = null) => { try { return JSON.parse(await readFile(ruta, "utf8")); } catch { return sino; } };
const hay = (ruta) => stat(ruta).then(() => true, () => false);

// ¿El proceso que dice tener la sesión sigue vivo y es de los encargos?
async function corriendo(carpeta, sesion) {
  const pid = await json(join(carpeta, "vivos", sesion));
  if (!Number.isInteger(pid)) return false;
  return (await readFile(`/proc/${pid}/cmdline`, "utf8").catch(() => "")).includes("encargo");
}
// La abriste a mano (martita-sesion) y no la tiene un encargo: dos procesos en la misma conversación la enredan.
async function abiertaAMano(id) {
  for (const pid of await readdir("/proc").catch(() => [])) {
    if (!/^\d+$/.test(pid)) continue;
    const args = (await readFile(`/proc/${pid}/cmdline`, "utf8").catch(() => "")).split("\0");
    if (/(^|\/)claude$/.test(args[0]) && args.some((a, i) => a === id && args[i - 1] === "--resume") && !args.includes("--fork-session")) return true;
  }
  return false;
}

// Lo que se muestra de una pregunta: sin claves. La respuesta vuelve por posición, no por el texto.
export const preguntaParaLaWeb = (p, secretos) => p && {
  clave: String(p.clave),
  preguntas: (p.preguntas ?? []).slice(0, 4).map((q) => ({
    titulo: tapar(q.header, secretos).slice(0, 60), texto: tapar(q.question, secretos).slice(0, 600), varias: !!q.multiSelect,
    opciones: (q.options ?? []).slice(0, 6).map((o) => ({ nombre: tapar(o.label, secretos).slice(0, 120), que: tapar(o.description, secretos).slice(0, 300) })),
  })),
};
export const respuestasPara = (pregunta, lista) => Object.fromEntries((pregunta?.preguntas ?? []).map((q, i) => [q.question, String(lista?.[i] ?? "")]).filter(([, v]) => v.trim()));

export function avisar(pedido, socket = SOCKET) {
  return new Promise((ok, mal) => {
    const s = connect(socket);
    s.on("error", mal);
    s.on("connect", () => s.end(JSON.stringify(pedido), ok));
  });
}

async function dejar(carpeta, orden, extra = {}) {
  const donde = join(carpeta, "ordenes", orden.sesion);
  await mkdir(donde, { recursive: true, mode: 0o700 });
  const ruta = join(donde, `${orden.id}.json`);
  await writeFile(`${ruta}.tmp`, JSON.stringify({ id: orden.id, tipo: orden.tipo, texto: orden.texto, ...extra }), { mode: 0o600 });
  await rename(`${ruta}.tmp`, ruta);
}

// Una vuelta. `estado` se guarda entre vueltas.
export async function unaVuelta({ pedir, estado, carpeta = CARPETA, rutaSesiones = SESIONES, secretos = [], lanzar = avisar, aMano = abiertaAMano, vivo = corriendo, ahora = Date.now(), bajar, usuario, mirar = true }) {
  const sesiones = Object.fromEntries(Object.entries(await json(rutaSesiones, {})).filter(([n]) => NOMBRE.test(n)));
  // `mirar`: false solo cuando se está escuchando, no hay nada abierto y se miró hace poco: entonces no se pregunta.
  const ordenes = mirar ? await pedir("conversacion_ordenes?select=id,sesion,tipo,cuando,texto,datos,estado,creado&estado=in.(pendiente,entregada)&order=creado&limit=100") : [];
  await mkdir(carpeta, { recursive: true, mode: 0o700 });
  if (mirar) {
    estado.abiertas = ordenes.length;
    estado.miradas = ahora;
    // La tabla está: recién ahí las sesiones pueden preguntar (encargo.py mira la fecha de este archivo, hasta 60 s).
    await utimes(join(carpeta, ".web"), new Date(), new Date()).catch(() => writeFile(join(carpeta, ".web"), "", { mode: 0o600 }));
  }

  const cambiar = (id, cuerpo, si = "") => pedir(`conversacion_ordenes?id=eq.${id}${si}`, { method: "PATCH", body: cuerpo, ...(si && { prefer: "return=representation" }) });
  const fallo = (o, por) => cambiar(o.id, { estado: "fallo", respuesta: por });
  // Se toma solo si sigue pendiente: si la quitaste de la cola justo antes, no se manda.
  const tomar = async (o) => (await cambiar(o.id, { estado: "entregada" }, "&estado=eq.pendiente"))?.length > 0;

  // Cómo quedaron las ya entregadas.
  const hechas = join(carpeta, "hechas");
  for (const f of await readdir(hechas).catch(() => [])) {
    const id = f.replace(/\.json$/, "");
    if (!f.endsWith(".json") || !ID.test(id)) continue;
    const r = await json(join(hechas, f));
    if (r) await cambiar(id, { estado: r.ok ? "hecha" : "fallo", respuesta: tapar(r.texto, secretos).slice(0, 8000) });
    await rm(join(hechas, f), { force: true });
  }

  // Paso 339: el mensaje sale con sus archivos ya en el disco; si no se pueden bajar, no sale.
  // Una falla pasajera (la red) se reintenta en la vuelta siguiente, hasta 10 minutos.
  const conArchivos = async (o) => {
    try {
      const bajando = async (ruta) => { await utimes(join(carpeta, ".web"), new Date(), new Date()).catch(() => {}); return bajar(ruta); };
      return { adjuntos: await archivosDeOrden({ pedir, bajar: bajando, usuario, ids: o.datos?.adjuntos, orden: o.id, carpeta }) };
    } catch (e) {
      if (e.definitivo || ahora - Date.parse(o.creado) > 10 * 60_000) { await fallo(o, `No pude bajar los archivos: ${String(e.message).slice(0, 200)}`); o.estado = "fallo"; }
      return null;
    }
  };
  const filas = new Map(), vivas = {}, preguntas = {};
  for (const nombre of Object.keys(sesiones)) {
    vivas[nombre] = await vivo(carpeta, nombre);
    preguntas[nombre] = vivas[nombre] ? await json(join(carpeta, "preguntas", `${nombre}.json`)) : null;
  }
  const lanzarUna = async (sesion) => {
    if (ahora - (estado.lanzadas.get(sesion) ?? -ARRANCANDO) < ARRANCANDO) return;
    estado.lanzadas.set(sesion, ahora);
    await lanzar({ sesion });
  };
  const yaConMensaje = new Set();
  // Primero los «detener»: anulan lo que esperaba antes.
  for (const o of [...ordenes].sort((a, b) => (b.tipo === "detener") - (a.tipo === "detener"))) {
    if (!["pendiente", "entregada"].includes(o.estado)) continue;
    const s = sesiones[o.sesion], edad = ahora - Date.parse(o.creado);
    if (!s || !ID.test(o.id)) { await fallo(o, "A esa sesión no se le puede escribir."); continue; }
    if (o.estado === "entregada") {
      const sinTomar = await hay(join(carpeta, "ordenes", o.sesion, `${o.id}.json`));
      // Terminó antes de alcanzar a leerlo: se retoma. Lo demás ya no sirve.
      if (sinTomar && !vivas[o.sesion]) {
        if (o.tipo === "mensaje" && edad < VIEJA) await lanzarUna(o.sesion);
        else if (o.tipo === "margen" && edad < 5 * 60_000) {
          // No partió (cupo lleno): se vuelve a pedir.
          if (ahora - (estado.lanzadas.get(o.id) ?? -ARRANCANDO) >= ARRANCANDO) { estado.lanzadas.set(o.id, ahora); await lanzar({ sesion: o.sesion, margen: o.id }); }
        } else { await rm(join(carpeta, "ordenes", o.sesion, `${o.id}.json`), { force: true }); await fallo(o, "Ya había terminado."); }
      } else if (!sinTomar && edad > VIEJA) await fallo(o, "No supe cómo terminó.");
      if (o.tipo === "mensaje" && sinTomar) yaConMensaje.add(o.sesion);
      continue;
    }
    if (edad > VIEJA) { await fallo(o, "Pasó más de un día sin poder entregarse."); continue; }
    if (o.tipo === "margen") {
      if (await tomar(o)) { await dejar(carpeta, o); estado.lanzadas.set(o.id, ahora); await lanzar({ sesion: o.sesion, margen: o.id }); }
    } else if (o.tipo === "detener") {
      // Lo que estaba en cola no se manda solo después de detenerla.
      for (const x of ordenes) if (x !== o && x.sesion === o.sesion && x.tipo === "mensaje" && x.estado === "pendiente" && x.creado <= o.creado) {
        await fallo(x, "La detuviste antes de que lo leyera.");
        x.estado = "fallo";
      }
      if (!vivas[o.sesion]) await cambiar(o.id, { estado: "hecha" });
      else if (await tomar(o)) await dejar(carpeta, o);
    } else if (o.tipo === "responder") {
      const p = preguntas[o.sesion];
      if (!p || p.clave !== o.datos?.clave) await fallo(o, "Ya no está preguntando eso.");
      else if (await tomar(o)) await dejar(carpeta, o, { clave: p.clave, respuestas: respuestasPara(p, o.datos.respuestas) });
    } else if (vivas[o.sesion]) {
      // «Al terminar» se queda aquí mientras trabaja (así se puede quitar); «ahora», salvo que esté preguntando.
      if (o.cuando === "ahora" && !preguntas[o.sesion]) {
        const extra = await conArchivos(o);
        if (extra && await tomar(o)) await dejar(carpeta, o, extra);
      }
    } else if (!yaConMensaje.has(o.sesion)) {
      // Terminada: la retoma un mensaje a la vez, en orden.
      yaConMensaje.add(o.sesion);
      if (await aMano(s.id)) await fallo(o, "La tienes abierta en el servidor: escríbele ahí o ciérrala.");
      else if (ahora - (estado.lanzadas.get(o.sesion) ?? -ARRANCANDO) >= ARRANCANDO) {
        const extra = await conArchivos(o);
        if (extra && await tomar(o)) {
          await dejar(carpeta, o, extra);
          await lanzarUna(o.sesion);
        }
      }
    }
  }

  // Cómo está cada una: solo lo que cambió, y todas cada 30 s (la web sabe así que el servidor sigue ahí).
  const todas = ahora - estado.completa >= VIGENTE;
  for (const nombre of Object.keys(sesiones)) {
    const fila = { sesion: nombre, trabajando: vivas[nombre], pregunta: preguntaParaLaWeb(preguntas[nombre], secretos) ?? null };
    const firma = JSON.stringify(fila);
    if (todas || estado.firmas.get(nombre) !== firma) filas.set(nombre, { fila, firma });
  }
  if (filas.size) {
    await pedir("conversacion_sesiones?on_conflict=owner_id,sesion", { method: "POST", prefer: "resolution=merge-duplicates",
      body: [...filas.values()].map((x) => ({ ...x.fila, visto: new Date(ahora).toISOString() })) });
    for (const [n, x] of filas) estado.firmas.set(n, x.firma);
  }
  if (todas) {
    estado.completa = ahora;
    await pedir(`conversacion_sesiones?visto=lt.${new Date(ahora - 3600_000).toISOString()}`, { method: "DELETE" });
    await pedir(`conversacion_ordenes?creado=lt.${new Date(ahora - 30 * VIEJA).toISOString()}`, { method: "DELETE" });
  }
}
export const estadoNuevo = () => ({ lanzadas: new Map(), firmas: new Map(), completa: 0, abiertas: 0, miradas: 0 });
// Con algo abierto se pregunta como siempre (las descargas y los relanzamientos dependen de eso).
export const tocaMirar = (estado, { escuchando, aviso }, ahora = Date.now()) => !escuchando || aviso || estado.abiertas > 0 || ahora - estado.miradas >= RESPALDO;

export async function atenderOrdenes(pedir, archivos = {}, { escuchando = () => false, despierta = despertador() } = {}) {
  const estado = estadoNuevo();
  let secretos = [], cuando = 0, ultima = "", aviso = true;
  for (;;) {
    let espera = CADA;
    try {
      if (Date.now() - cuando > 10 * 60_000) { secretos = await leerSecretos(); cuando = Date.now(); }
      await unaVuelta({ pedir, estado, secretos, mirar: tocaMirar(estado, { escuchando: escuchando(), aviso }), ...archivos });
      ultima = "";
    } catch (e) {
      const texto = e.status === 404 ? "faltan las tablas (pega supabase/migrations/0054_escribir_sesiones.sql)" : e.message;
      if (texto !== ultima) console.error(`Escribirles desde la web: ${texto}`);
      ultima = texto;
      espera = e.status === 404 ? 5 * 60_000 : 10_000;
      await new Promise((ok) => setTimeout(ok, espera));
      estado.miradas = 0; // al volver, mirar
      espera = 0;
    }
    // La vuelta local sigue cada 2 s (no cuesta nada: son archivos); un aviso de la base la adelanta.
    aviso = await despierta.esperar(espera);
  }
}
