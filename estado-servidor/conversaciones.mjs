// Paso 335: sube las conversaciones de Claude Code de este servidor para leerlas y buscar en ellas desde la web (SQL 0053).
// Lo corre enviar.mjs, con tu sesión. Guarda solo lo que se dijo y, resumido, lo que se hizo: nunca pensamientos,
// comandos ni resultados de herramientas. Todo pasa por tapar() ANTES de salir del servidor.
//   En seco (solo cuenta, no sube ni muestra texto): node estado-servidor/conversaciones.mjs
import { watch } from "node:fs";
import { open, readdir, readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import { quitarClaves, TAPADO } from "../docs/js/claves.js";
import { despertador } from "./tiempo-real.mjs";

export const CARPETA = process.env.CONVERSACIONES ?? join(homedir(), ".claude/projects/-srv-servidor");
const SESIONES = process.env.SESIONES ?? "/var/lib/martita-claude/sesiones.json";
const TROZO = 2 * 1024 * 1024, TOPE_TEXTO = 24000, TOPE_HIZO = 60, CADA = 15_000;
const JUNTAR = 1000; // lo que se escribe dentro de un segundo sube junto
export const TOPE_HORA = 2400; // pasadas con subidas por aviso del disco en una hora; pasado eso, solo cada 15 s

// ---------- Tapar ----------
// Sobre la regla de la web (claves.js, hecha para no molestar) van dos más brutas y los valores reales del servidor.
// «contraseña del wifi: x», «**Clave:** x», «| token | x |», «la clave es: x» o el valor en la línea de abajo.
const ETIQUETA = /((?:clave|contraseña|contrasena|password|passwd|pwd|token|secreto?|api[ _-]?key|apikey|credencial)[a-z_]{0,40}["'`*]{0,3}(?:[ \t]{1,4}\p{L}{1,20}){0,3}[ \t*]{0,4}(?:[:=|]|\bes\b:?)[ \t*|]{0,6}(?:\r?\n[ \t]{0,8}(?:```[a-z]{0,10}\r?\n[ \t]{0,8})?)?)("[^"\n]{4,}"|'[^'\n]{4,}'|`[^`\n]{4,}`|[^\s|]+)/giu;
const pareceValor = (v) => { const t = v.replace(/^["'`*]+|["'`*.,;:)\]]+$/g, ""); return t.length >= 4 && !t.includes(TAPADO) && (/\d/.test(t) || /[a-z][A-Z]|[!@#$%^&*+=]/.test(t) || t.length >= 16) && !/^(https?:\/\/|\/|~\/)/.test(t); };
// Claves dadas como opción de un comando.
const OPCION = /((?:\bsshpass[ \t]{1,4}-p[ \t]{0,4}|(?<![\w-])(?:-u|--user)[ \t=]{1,4}[^\s:]{1,60}:|--password[ \t=]{1,4}))("[^"\n]+"|'[^'\n]+'|[^\s`]+)/g;
// Cadenas largas sin sentido: hex o base64 de 32 o más, y base64url de 24 o más con mayúscula, minúscula y número.
// Solo se prueba al comienzo de cada una (así un texto raro no se demora).
const LARGAS = [/(?<![A-Za-z0-9+=])(?=[A-Za-z0-9+=]*\d)(?=[A-Za-z0-9+=]*[A-Za-z])[A-Za-z0-9+=]{32,}/g,
  /(?<![\w-])(?=[\w-]*?[a-z])(?=[\w-]*?[A-Z])(?=[\w-]*?\d)[\w-]{24,}/g];
// Base64 con «/»: se tapa si algún pedazo largo mezcla mayúsculas, minúsculas y números (una ruta no suele).
const CON_BARRA = /(?<![A-Za-z0-9+/=])[A-Za-z0-9+/]{32,}={0,2}/g;
const revuelto = (x) => x.length >= 10 && /[a-z]/.test(x) && /[A-Z]/.test(x) && /\d/.test(x);

export function tapar(texto, secretos = []) {
  let t = String(texto ?? "");
  for (const s of secretos) if (t.includes(s)) t = t.split(s).join(TAPADO); // vienen de la más larga a la más corta
  t = quitarClaves(t).replace(ETIQUETA, (todo, antes, valor) => (pareceValor(valor) ? antes + TAPADO : todo))
    .replace(OPCION, (todo, antes) => antes + TAPADO);
  t = t.replace(CON_BARRA, (x) => (x.split("/").some(revuelto) ? TAPADO : x)); // antes: si no, las otras la parten
  for (const re of LARGAS) t = t.replace(re, TAPADO);
  return t;
}

// Los valores que se pueden leer en los archivos de secretos de este usuario. No se muestran ni se registran.
const mezcla = (v) => /[a-z]/.test(v) && /[A-Z]/.test(v) && /\d/.test(v);
const inocente = (v) => /^(true|false|authenticated|localhost[:\d]*|\d{1,6}|[A-Z][a-z]+\/[A-Za-z_]+)$/.test(v)
  || (/^\/[\w./-]*$/.test(v) && !mezcla(v)) || /^https?:\/\/[^@/?]+(\/[\w.-]{0,15})*\/?$/.test(v);
export function valoresDe(contenido) {
  const van = new Set();
  const sumar = (v) => { const t = String(v).trim().replace(/^["']|["',]+$/g, ""); if (t.length >= 8 && !inocente(t)) van.add(t); };
  const recorrer = (x) => { if (typeof x === "string") sumar(x); else if (x && typeof x === "object") Object.values(x).forEach(recorrer); };
  try { recorrer(JSON.parse(contenido)); return [...van]; } catch { /* no es JSON */ }
  for (const cruda of contenido.split("\n")) {
    if (/^\s*#/.test(cruda)) continue;
    const linea = cruda.replace(/\s+#\s.*$/, ""); // la nota del final no es parte del valor
    const par = linea.match(/^\s*(?:export\s+)?[\w.-]+\s*[:=]\s*(.+)$/);
    sumar(linea); // entera: una clave sola que termina en «==» parece «nombre=valor»
    if (par) sumar(par[1]);
  }
  return [...van];
}
async function archivosDeSecretos() {
  const van = [], casa = homedir();
  const mirar = async (carpeta, hondo, sirve) => {
    for (const e of await readdir(carpeta, { withFileTypes: true }).catch(() => [])) {
      const ruta = join(carpeta, e.name);
      if (e.isDirectory() && hondo > 0 && !["node_modules", ".git"].includes(e.name)) await mirar(ruta, hondo - 1, sirve);
      else if (e.isFile() && sirve(e.name)) van.push(ruta);
    }
  };
  await mirar("/srv/servidor/secretos", 3, () => true);
  for (const c of ["/srv/servidor/docker", "/srv/datos"]) await mirar(c, 2, (n) => /^\.env|\.env$/.test(n));
  await mirar(join(casa, ".config/centro-de-datos"), 1, () => true);
  van.push(join(casa, ".claude/.credentials.json"), join(casa, ".config/gh/hosts.yml"), join(casa, ".git-credentials"));
  return van;
}
export async function leerSecretos(archivos) {
  const van = new Set();
  for (const ruta of archivos ?? (await archivosDeSecretos())) {
    try { if ((await stat(ruta)).size <= 64 * 1024) for (const v of valoresDe(await readFile(ruta, "utf8"))) van.add(v); }
    catch { /* no está o no se puede leer */ }
  }
  // De la configuración de Claude Code solo interesan las llaves de sus conectores.
  if (!archivos) {
    try { for (const v of valoresDe(JSON.stringify(JSON.parse(await readFile(join(homedir(), ".claude.json"), "utf8")).mcpServers ?? {}))) van.add(v); }
    catch { /* no está */ }
  }
  return [...van].sort((a, b) => b.length - a.length);
}

// ---------- Leer ----------
const RUIDO = /<(system-reminder|task-notification|local-command-stdout|local-command-caveat|command-name|command-message|command-args|cross-session-message|ide_opened_file|ide_selection|local-command-stderr|bash-input|bash-stdout|bash-stderr)\b[\s\S]*?<\/\1>/g;
const limpiar = (t) => String(t ?? "").replace(RUIDO, "").replace(/<\/?pasted_content[^>]*>/g, "").replace(/^\[Request interrupted[^\]]*\]$/gm, "").trim();

const corto = (v) => basename(String(v ?? "")).slice(0, 80);
export function accion(nombre, datos = {}) {
  if (nombre === "Bash") return datos.description ? String(datos.description) : "Corrió un comando";
  if (nombre === "Read") return `Leyó ${corto(datos.file_path)}`;
  if (nombre === "Edit" || nombre === "Write" || nombre === "NotebookEdit") return `Cambió ${corto(datos.file_path ?? datos.notebook_path)}`;
  if (nombre === "Grep" || nombre === "Glob") return "Buscó en los archivos";
  if (nombre === "Agent" || nombre === "Task") return `Encargó a un subagente: ${datos.description ?? "sin nombre"}`;
  if (nombre === "WebSearch" || nombre === "WebFetch") return "Buscó en internet";
  if (nombre === "Skill") return `Usó la guía ${datos.skill ?? ""}`.trim();
  if (nombre.startsWith("mcp__")) return nombre.includes("Centro_de_datos") ? "Usó el centro de datos" : "Usó un conector";
  return `Usó ${nombre}`;
}

// Las líneas completas de un trozo (con su byte) → mensajes. `leido`: hasta dónde quedó firme; las acciones que aún no
// tienen respuesta se muestran, pero se vuelven a leer la próxima vez (con el mismo id, así que se reemplazan). Con `hayMas`
// (el archivo sigue más allá del trozo), si solo ellas llenan el trozo se dan por firmes: si no, no avanzaría nunca.
export function leerTrozo(buf, base = 0, hayMas = false) {
  const mensajes = [], meta = {};
  let pendiente = null, desde = 0, leido = base;
  const soltar = (texto = "", hora = null) => {
    if (!pendiente) return null;
    const m = { id: pendiente.id, orden: pendiente.orden, quien: "claude", texto, hizo: pendiente.hizo, hora: hora ?? pendiente.hora };
    mensajes.push(m);
    pendiente = null;
    return m;
  };
  for (let fin = buf.indexOf(10, desde); fin >= 0; desde = fin + 1, fin = buf.indexOf(10, desde)) {
    const orden = base + desde;
    leido = base + fin + 1;
    let d;
    try { d = JSON.parse(buf.toString("utf8", desde, fin)); } catch { continue; }
    if (d.type === "custom-title") meta.titulo = d.customTitle;
    if (d.type === "ai-title") meta.auto = d.aiTitle;
    if (d.isMeta || d.isSidechain || d.isCompactSummary || d.isVisibleInTranscriptOnly) continue;
    const hora = d.timestamp ?? null, c = d.message?.content;
    let mio = null;
    if (d.type === "attachment" && d.attachment?.type === "queued_command" && d.attachment.origin?.kind === "human" && !d.attachment.isMeta) mio = d.attachment.prompt;
    if (d.type === "user" && !(Array.isArray(c) && c.some((b) => b.type === "tool_result")) && (!d.origin || d.origin.kind === "human")) mio = Array.isArray(c) ? c.filter((b) => b.type === "text").map((b) => b.text).join("\n") : c;
    if (mio != null && d.uuid) {
      const texto = limpiar(typeof mio === "string" ? mio : "");
      if (!texto) continue;
      soltar();
      mensajes.push({ id: d.uuid, orden, quien: "yo", texto, hizo: [], hora });
      continue;
    }
    if (d.type !== "assistant" || !Array.isArray(c) || !d.uuid) continue;
    if (d.message.model && d.message.model !== "<synthetic>") meta.modelo = d.message.model;
    // Una línea da a lo más un mensaje (su id es el de la línea): si trae texto y herramientas, van juntos.
    for (const b of c.filter((x) => x.type === "tool_use")) {
      pendiente ??= { id: d.uuid, orden, hora, hizo: [] };
      if (pendiente.hizo.length < TOPE_HIZO) pendiente.hizo.push(accion(b.name, b.input));
    }
    const texto = c.filter((x) => x.type === "text").map((x) => x.text.trim()).filter(Boolean).join("\n\n");
    if (texto && !soltar(texto, hora)) mensajes.push({ id: d.uuid, orden, quien: "claude", texto, hizo: [], hora });
  }
  if (pendiente) { if (!(hayMas && pendiente.orden === base)) leido = pendiente.orden; soltar(); }
  return { mensajes, meta, leido };
}
// Postgres no acepta el byte 0 ni medias letras. Se tapa el texto entero y recién ahí se corta.
const listo = (t, secretos, tope) => tapar(String(t).replaceAll("\0", ""), secretos).slice(0, tope).toWellFormed();
export const paraSubir = (m, secretos) => ({ ...m, texto: listo(m.texto, secretos, TOPE_TEXTO), hizo: m.hizo.map((x) => listo(x, secretos, 160)) });

// El siguiente trozo desde `desde`: crece hasta que quepa al menos una línea entera.
export async function trozoDe(ruta, desde, tamano) {
  const f = await open(ruta, "r");
  try {
    for (let largo = TROZO; ; largo *= 2) {
      const buf = Buffer.alloc(Math.max(0, Math.min(largo, tamano - desde)));
      const { bytesRead } = await f.read(buf, 0, buf.length, desde);
      const hay = buf.subarray(0, bytesRead);
      if (hay.includes(10) || desde + bytesRead >= tamano || largo >= 128 * 1024 * 1024) return hay;
    }
  } finally { await f.close(); }
}

async function nombres() {
  try {
    const s = JSON.parse(await readFile(SESIONES, "utf8"));
    return new Map(Object.entries(s).map(([nombre, x]) => [x.id, { sesion: nombre, titulo: x.titulo }]));
  } catch { return new Map(); }
}

// Una vuelta (de todos los archivos, o `solo` de esos). `subir(conversacion, mensajes, leido, nueva)` guarda; si falla,
// `vistas` no avanza y se reintenta.
export async function unaVuelta({ vistas, subir, secretos, carpeta = CARPETA, pausa = 200, solo = null }) {
  const quien = await nombres(), fallas = [];
  for (const archivo of solo ?? await readdir(carpeta)) {
    const id = archivo.match(/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.jsonl$/)?.[1];
    if (!id) continue;
    try {
      const ruta = join(carpeta, archivo), { size } = await stat(ruta);
      const v = vistas.get(id) ?? { leido: 0, tamano: -1 };
      vistas.set(id, v);
      while (v.tamano !== size) {
        const buf = await trozoDe(ruta, v.leido, size), { mensajes, meta, leido } = leerTrozo(buf, v.leido, v.leido + buf.length < size);
        const s = quien.get(id), titulo = s?.titulo || meta.titulo || meta.auto || v.titulo || mensajes.find((m) => m.quien === "yo")?.texto.split("\n")[0];
        if (mensajes.length || (v.guardada && leido !== v.leido)) {
          const horas = mensajes.map((m) => m.hora).filter(Boolean).sort();
          await subir({ id, ...(s && { sesion: s.sesion }), ...(titulo && { titulo: listo(titulo, secretos, 200) }), ...(meta.modelo && { modelo: meta.modelo.slice(0, 40) }),
            ...(!v.guardada && horas[0] && { desde: horas[0] }), ...(horas.length && { hasta: horas.at(-1) }) }, mensajes.map((m) => paraSubir(m, secretos)), leido, !v.guardada);
          v.guardada = true;
        }
        v.titulo = titulo;
        const final = v.leido + buf.length >= size || leido === v.leido; // se leyó hasta el final (o no hay línea entera)
        v.leido = leido;
        if (final) v.tamano = size;
        await new Promise((ok) => setTimeout(ok, pausa)); // el panel del servidor mide en este mismo proceso
      }
    } catch (e) {
      if (e.status === 404) throw e;
      fallas.push(`${id.slice(0, 8)}: ${String(e.message).slice(0, 160)}`);
    }
  }
  return fallas;
}

// Los mensajes primero y «leido» al final, con lo demás de la conversación: recién ahí la base avisa (SQL 0059).
export async function guardarEn(pedir, conversacion, mensajes, leido, nueva) {
  const juntar = "resolution=merge-duplicates";
  if (nueva) await pedir("conversaciones?on_conflict=id", { method: "POST", prefer: juntar, body: conversacion });
  for (let i = 0; i < mensajes.length; i += 100) {
    await pedir("conversacion_mensajes?on_conflict=conversacion,id", { method: "POST", prefer: juntar,
      body: mensajes.slice(i, i + 100).map((m) => ({ ...m, conversacion: conversacion.id })) });
  }
  const { id, ...cambio } = conversacion;
  await pedir(`conversaciones?id=eq.${id}`, { method: "PATCH", body: { ...(!nueva && cambio), leido } }); // solo cuando ya entró todo
}

// El freno: si el disco avisa demasiado (algo que se disparó), se deja de correr detrás y queda la vuelta de cada 15 s.
export function freno(tope = TOPE_HORA, ventana = 3600_000) {
  const van = [];
  return { anotar: (ahora = Date.now()) => van.push(ahora), puesto(ahora = Date.now()) { while (van.length && van[0] <= ahora - ventana) van.shift(); return van.length >= tope; } };
}

// Con la sesión de enviar.mjs. Si la tabla no existe (falta el SQL 0053), espera sin llenar el registro.
// Apenas se escribe en un archivo se sube (juntando lo de un segundo); la vuelta completa sigue cada 15 s, de respaldo.
export async function subirConversaciones(pedir, { carpeta = CARPETA, cada = CADA, juntar = JUNTAR, secretos: leer = leerSecretos, parar = null } = {}) {
  const sucias = new Set(), cambio = despertador(), frenado = freno();
  let vigia = null;
  const vigilar = () => {
    try {
      vigia = watch(carpeta, (_, archivo) => { if (archivo?.endsWith(".jsonl")) { sucias.add(archivo); cambio.tocar(); } });
      vigia.on("error", () => { vigia?.close(); vigia = null; });
    } catch { vigia = null; } // la carpeta aún no está: queda la vuelta de cada 15 s
  };
  let vistas = null, secretos = [], cuando = 0, ultima = "", completa = 0, quieto = 0, porAviso = false;
  let subio = false, frenando = false;
  const subir = async (...x) => { await guardarEn(pedir, ...x); subio = true; };
  parar?.addEventListener("abort", () => cambio.tocar(), { once: true }); // solo las pruebas lo detienen
  while (!parar?.aborted) {
    let espera = cada;
    try {
      if (!vigia) vigilar();
      if (!vistas) {
        const filas = [];
        for (let van = 0; ; van += 1000) {
          const mas = await pedir(`conversaciones?select=id,leido,titulo&order=id&offset=${van}&limit=1000`);
          filas.push(...mas);
          if (mas.length < 1000) break;
        }
        vistas = new Map(filas.map((f) => [f.id, { leido: Number(f.leido), tamano: -1, titulo: f.titulo, guardada: true }]));
      }
      if (Date.now() - cuando > 10 * 60_000) { secretos = await leer(); cuando = Date.now(); }
      const entera = Date.now() - completa >= cada;
      porAviso = !entera;
      const solo = entera ? null : [...sucias];
      sucias.clear();
      if (entera) completa = Date.now();
      subio = false;
      const fallas = await unaVuelta({ vistas, subir, secretos, carpeta, solo });
      if (porAviso && subio) frenado.anotar();
      if (frenado.puesto() !== frenando) { frenando = !frenando; console.error(`Conversaciones: ${frenando ? "demasiadas subidas seguidas; por un rato, cada 15 s" : "vuelve a subir apenas se escribe"}.`); }
      const texto = fallas.join("; ");
      if (texto && texto !== ultima) console.error(`Conversaciones que no subieron: ${texto}`);
      ultima = texto;
      if (texto) quieto = Date.now() + cada; // lo que falla no se reintenta a cada letra
    } catch (e) {
      const texto = e.status === 404 ? "falta la tabla conversaciones (pega supabase/migrations/0053_conversaciones.sql)" : e.message;
      if (texto !== ultima) console.error(`Conversaciones: ${texto}`);
      ultima = texto;
      espera = e.status === 404 ? 5 * 60_000 : 60_000;
      await new Promise((ok) => setTimeout(ok, espera));
      continue;
    }
    const queda = Math.max(0, completa + cada - Date.now());
    if (Date.now() < quieto || frenado.puesto() || !vigia) await new Promise((ok) => setTimeout(ok, queda));
    else if (await cambio.esperar(queda)) await new Promise((ok) => setTimeout(ok, juntar));
  }
  vigia?.close();
}

// A mano: recorre todo sin subir nada y dice solo cuánto hay.
if (import.meta.url === `file://${process.argv[1]}`) {
  let conversaciones = new Set(), mensajes = 0, letras = 0, tapados = 0;
  const secretos = await leerSecretos(), t0 = Date.now();
  const fallas = await unaVuelta({ vistas: new Map(), secretos, pausa: 0, subir: async (c, m) => {
    conversaciones.add(c.id);
    mensajes += m.length;
    for (const x of m) { letras += x.texto.length; tapados += x.texto.split(TAPADO).length - 1; }
  } });
  console.log({ conversaciones: conversaciones.size, mensajes, megas: +(letras / 1e6).toFixed(1), tapados, secretosConocidos: secretos.length, fallas: fallas.length, segundos: (Date.now() - t0) / 1000 });
}
