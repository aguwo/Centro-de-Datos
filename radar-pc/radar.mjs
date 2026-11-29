// El radar de Martita (paso 135): busca en internet lo nuevo de cada tema que vigilas y lo guarda como notas «Hallazgo».
//
// Cada tema es un nodo «radar» (qué buscar, dónde, cada cuánto, activo). Este archivo no sabe de ningún tema:
// para agregar uno, creas un radar en la web o le pides a Martita que lo cree.
//
//   tocaBuscar(radar, hoy)    si a ese radar ya le toca otra búsqueda, según su frecuencia
//   pregunta(radar, previos)  lo que se le pide a Claude: qué buscar, tu contexto y lo que ya encontró antes
//   leerHallazgos(texto)      saca la lista de hallazgos de la respuesta de Claude, sin repetir los previos
//   revisar(conexion)         lo de arriba con internet: trae tus radares, busca y guarda (lo corre buscar.mjs)
//
// Quien busca es `claude -p` (Claude Code con tu plan Pro) con búsqueda web. Solo puede buscar y leer páginas:
// guardar lo hace este archivo con tu sesión, igual que la web (cada usuario ve solo lo suyo).
import { spawnSync } from "node:child_process";

export const ZONA = "America/Santiago";
const DIAS = { Diaria: 1, Semanal: 7, Mensual: 30 };
const hoyEnChile = () => new Date().toLocaleDateString("sv-SE", { timeZone: ZONA });
const enlaceLimpio = (e) => String(e ?? "").trim().replace(/[?#].*$/, "").replace(/\/$/, "").toLowerCase();

export function tocaBuscar({ props = {} }, hoy = hoyEnChile()) {
  if (props.activo === false) return false;
  if (!props.ultima_busqueda) return true;
  const pasaron = (Date.parse(hoy) - Date.parse(props.ultima_busqueda)) / 86400000;
  return pasaron >= (DIAS[props.frecuencia] ?? DIAS.Semanal);
}

export function pregunta({ titulo, contenido, props = {} }, previos = [], hoy = hoyEnChile()) {
  return [
    `Hoy es ${hoy}. Eres Martita, la asistente de Agustin, y vigilas este tema por él: «${titulo}».`,
    `Qué buscar: ${props.que_buscar || titulo}.`,
    props.lugar && `Dónde: ${props.lugar}.`,
    contenido && `Para qué le sirve (su contexto):\n${contenido}`,
    props.ultima_busqueda && `Busca solo lo nuevo o lo que siga vigente desde ${props.ultima_busqueda}.`,
    previos.length && `Ya se lo contaste, no lo repitas:\n${previos.map((p) => `- ${p.titulo} ${p.enlace ?? ""}`).join("\n")}`,
    `Busca en internet en fuentes confiables. Responde SOLO con un arreglo JSON (puede ser []), máximo 5 elementos, así:`,
    `[{"titulo":"...","enlace":"https://...","resumen":"qué es, en 1-2 frases","por_que":"por qué le sirve a él",` +
      `"como_aplicarlo":"pasos concretos para usarlo en su vida","cierre":"AAAA-MM-DD o null si no tiene plazo"}]`,
  ].filter(Boolean).join("\n\n");
}

export function leerHallazgos(texto, previos = []) {
  const json = String(texto).match(/\[[\s\S]*\]/)?.[0];
  if (!json) return [];
  let lista;
  try { lista = JSON.parse(json); } catch { return []; }
  const vistos = new Set(previos.map((p) => enlaceLimpio(p.enlace)).filter(Boolean));
  return (Array.isArray(lista) ? lista : []).filter((h) => {
    if (!h?.titulo || !h?.enlace) return false;
    const clave = enlaceLimpio(h.enlace);
    if (vistos.has(clave)) return false;
    vistos.add(clave);
    return true;
  }).map((h) => ({ ...h, cierre: /^\d{4}-\d{2}-\d{2}$/.test(h.cierre ?? "") ? h.cierre : null }));
}

export const contenidoDe = (h) => [h.resumen, h.por_que && `**Por qué te sirve:** ${h.por_que}`,
  h.como_aplicarlo && `**Cómo aplicarlo:** ${h.como_aplicarlo}`, h.cierre && `**Cierra:** ${h.cierre}`].filter(Boolean).join("\n\n");

// ---------- con internet ----------
// conexion = { url, llave, token }: la dirección de Supabase, la llave pública (docs/config.js) y tu sesión.
async function pedir({ url, llave, token }, ruta, { method = "GET", body } = {}) {
  const res = await fetch(`${url}/rest/v1/${ruta}`, {
    method, body: body && JSON.stringify(body),
    headers: { apikey: llave, Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "return=representation" },
  });
  if (!res.ok) throw new Error(`${method} ${ruta.split("?")[0]}: ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

// Le pregunta a Claude Code. La pregunta va por la entrada (sin problemas de comillas) y solo puede buscar y leer la web.
function preguntarAClaude(texto) {
  const r = spawnSync("claude", ["-p", "--output-format", "json", "--allowedTools", "WebSearch", "WebFetch"],
    { input: texto, encoding: "utf8", shell: process.platform === "win32", timeout: 10 * 60 * 1000 });
  if (r.status !== 0) throw new Error(`claude -p falló: ${r.stderr || r.error?.message}`);
  return JSON.parse(r.stdout).result;
}

export async function revisar(conexion, hoy = hoyEnChile()) {
  const tipos = await pedir(conexion, "tipos?select=id,clave,owner_id&clave=in.(radar,nota,tarea)");
  const tipo = (clave) => (tipos.find((t) => t.clave === clave && t.owner_id) ?? tipos.find((t) => t.clave === clave)).id;
  const nodos = (clave, extra = "") => pedir(conexion, `nodos?select=id,titulo,contenido,props&tipo_id=eq.${tipo(clave)}&archivado=eq.false${extra}`);
  const conectar = (origen_id, destino_id) => pedir(conexion, "conexiones", { method: "POST", body: { origen_id, relacion: "pertenece_a", destino_id } });

  const radares = (await nodos("radar")).filter((r) => tocaBuscar(r, hoy));
  if (!radares.length) return console.log("Ningún radar toca hoy.");
  const arbol = await pedir(conexion, `arbol?select=id,padre_id&or=(id.in.(${radares.map((r) => r.id)}),padre_id.in.(${radares.map((r) => r.id)}))`);
  const notas = await nodos("nota", "&props->>tipo=eq.Hallazgo");

  for (const radar of radares) {
    const suyas = new Set(arbol.filter((a) => a.padre_id === radar.id).map((a) => a.id));
    const previos = notas.filter((n) => suyas.has(n.id)).map((n) => ({ titulo: n.titulo, enlace: n.props?.enlace }));
    let hallazgos;
    try { hallazgos = leerHallazgos(preguntarAClaude(pregunta(radar, previos, hoy)), previos); }
    catch (e) { console.warn(`«${radar.titulo}»: ${e.message}`); continue; } // sin marcar la fecha: se reintenta la próxima vez

    const padre = arbol.find((a) => a.id === radar.id)?.padre_id; // el área o proyecto del radar, para las tareas con plazo
    for (const h of hallazgos) {
      const [nota] = await pedir(conexion, "nodos", { method: "POST", body: {
        tipo_id: tipo("nota"), titulo: h.titulo, contenido: contenidoDe(h),
        props: { tipo: "Hallazgo", enlace: h.enlace, conversada: false } } });
      await conectar(nota.id, radar.id);
      if (h.cierre && padre) {
        const [tarea] = await pedir(conexion, "nodos", { method: "POST", body: {
          tipo_id: tipo("tarea"), titulo: `Revisar antes del cierre: ${h.titulo}`, contenido: h.enlace, estado: "Por hacer", fecha: h.cierre } });
        await conectar(tarea.id, padre);
      }
    }
    await pedir(conexion, `nodos?id=eq.${radar.id}`, { method: "PATCH", body: { props: { ...radar.props, ultima_busqueda: hoy } } });
    console.log(`«${radar.titulo}»: ${hallazgos.length} hallazgo(s) nuevo(s).`);
  }
}
