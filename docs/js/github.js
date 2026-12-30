// Paso 309: el estado de un PR del repo de la web, leído de la API pública de GitHub (sin llaves: el repo es público). Sirve
// para el avance de un plan: unido, publicado (GitHub Pages) y si trae SQL o cambios del conector. Lo que no se pueda saber
// queda en null. La API anónima da 60 consultas por hora: lo definitivo se guarda para siempre y lo demás unos minutos.
import { pedirAbiertos, enLista } from "./abiertos.js";
const API = "https://api.github.com/repos/aguwo/Centro-de-Datos";
export const enlacePr = (n) => `https://github.com/aguwo/Centro-de-Datos/pull/${Number(n)}`;
const GUARDADOS = "martita-prs";
const VIGENCIA = 5 * 60e3;

// ¿El parche de mcp/servidor.ts cambia algo más que la línea VERSION (que sube en todos los PR)?
const soloVersion = (parche) => typeof parche === "string"
  && parche.split("\n").filter((l) => /^[+-](?![+-]{2} )/.test(l)).every((l) => /^[+-]\s*(export )?const VERSION\b/.test(l));
export function loQueToca(archivos) {
  if (!Array.isArray(archivos) || archivos.length >= 100) return { sql: null, ia: null }; // puede haber más páginas
  return {
    sql: archivos.some((a) => /^supabase\/(.+\/)?[^/]+\.sql$/.test(a.filename)),
    ia: archivos.some((a) => a.filename.startsWith("supabase/functions/mcp/") && !(a.filename.endsWith("/servidor.ts") && soloVersion(a.patch))),
  };
}

// guardado: lo que ya se sabía de ese PR; pide(url) → json. Devuelve lo nuevo; si GitHub no contesta, lo guardado marcado
// como viejo. error.cupo: se acabaron las consultas de la hora.
export async function mirarPr(n, guardado, pide, ahora = Date.now()) {
  if (guardado?.final || (guardado && !guardado.viejo && ahora - guardado.visto < VIGENCIA)) return guardado;
  try {
    const pr = await pide(`${API}/pulls/${n}`);
    const estado = pr.merged_at ? "unido" : pr.state === "open" ? "abierto" : "cerrado";
    let { sql = null, ia = null } = guardado ?? {};
    if (estado !== "abierto" && (sql === null || ia === null)) ({ sql, ia } = loQueToca(await pide(`${API}/pulls/${n}/files?per_page=100`)));
    let publicado = false;
    if (estado === "unido") {
      const [dep] = await pide(`${API}/deployments?sha=${encodeURIComponent(pr.merge_commit_sha)}&environment=github-pages`);
      // Sin despliegue propio que haya salido bien (Pages lo cancela si entra otro merge encima), se mira uno posterior.
      publicado = (dep && await salioBien(dep.id, pide)) || await despuesPublicado(pr.merged_at, pide);
    }
    return { estado, sql, ia, publicado, ...(estado === "unido" && { unidoEn: Date.parse(pr.merged_at) }), visto: ahora, final: estado === "unido" && publicado === true && sql !== null };
  } catch (e) {
    return { ...(guardado ?? { visto: 0 }), viejo: true, ...(e?.cupo && { cupo: true }) };
  }
}
const salioBien = async (id, pide) => (await pide(`${API}/deployments/${Number(id)}/statuses`)).some((s) => s.state === "success");
async function despuesPublicado(unido, pide) {
  const [ultimo] = await pide(`${API}/deployments?environment=github-pages&per_page=1`);
  if (!ultimo || !(Date.parse(ultimo.created_at) > Date.parse(unido))) return false;
  return (await salioBien(ultimo.id, pide)) ? true : null;
}

// Map número → estado, para todos los pedidos: de a uno y a lo más 12 consultados. Si GitHub dice que se acabó la cuota, no se
// le pide nada más durante un cuarto de hora.
const PAUSA = 15 * 60e3;
export async function mirarTodos(numeros, guardados, pide, ahora = Date.now()) {
  const van = new Map();
  let consultados = 0;
  for (const n of numeros.filter((x) => Number.isInteger(x) && x > 0)) {
    const g = guardados[n];
    const enPausa = ahora - (guardados.pausa ?? 0) < PAUSA;
    if (!g?.final && (enPausa || consultados >= 12)) { van.set(n, { ...(g ?? { visto: 0 }), ...((enPausa || !g) && { viejo: true }) }); continue; }
    const p = await mirarPr(n, g, pide, ahora);
    if (p !== g) consultados++;
    if (p.cupo) guardados.pausa = ahora;
    van.set(n, p);
    if (p.estado && !p.viejo) guardados[n] = p;
  }
  return van;
}

const leer = () => { try { return JSON.parse(localStorage.getItem(GUARDADOS)) ?? {}; } catch { return {}; } };
const pedir = async (url) => {
  const r = await fetch(url, { headers: { Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw Object.assign(new Error(`GitHub ${r.status}`), { cupo: r.status === 403 || r.status === 429 });
  return r.json();
};
// Paso 320: Martita avisó que lo unió. Se anota ya, y lo demás (publicado, SQL) se vuelve a mirar en la próxima vuelta. true: no se sabía.
export function anotarUnido(n) {
  const g = leer(), p = g[n];
  if (p?.estado === "unido") return false;
  try { localStorage.setItem(GUARDADOS, JSON.stringify({ ...g, [n]: { sql: p?.sql ?? null, ia: p?.ia ?? null, estado: "unido", publicado: null, visto: 0, final: false } })); } catch { /* sin almacenamiento */ }
  return true;
}
// Lo que ya dice la lista de abiertos no se pregunta de a uno; el que salió de ella, se pregunta de nuevo.
export function conLaLista(numeros, guardados, mira, ahora = Date.now()) {
  for (const n of numeros) {
    const g = guardados[n], esta = mira(n);
    if (g?.final) continue;
    if (esta === true) guardados[n] = { sql: g?.sql ?? null, ia: g?.ia ?? null, estado: "abierto", publicado: false, visto: ahora, final: false };
    else if (esta === false && g?.estado === "abierto") guardados[n] = { ...g, visto: 0, viejo: true };
  }
  return guardados;
}
export async function mirarPrs(numeros) {
  await pedirAbiertos();
  const guardados = conLaLista(numeros, leer(), enLista), van = await mirarTodos(numeros, guardados, pedir);
  const { pausa, ...prs } = guardados;
  try { localStorage.setItem(GUARDADOS, JSON.stringify({ ...Object.fromEntries(Object.entries(prs).slice(-60)), ...(pausa && { pausa }) })); } catch { /* sin almacenamiento */ }
  return van;
}
// Solo cuándo se unió (una consulta por PR, no las cuatro de mirarPr). Si falla, se reintenta a los 10 minutos. true: supo de alguno unido.
const intentos = new Map();
export async function horaDeUnion(numeros, pide = pedir, ahora = Date.now()) {
  let hubo = false;
  if (ahora - (leer().pausa ?? 0) < PAUSA) return hubo; // sin cuota: la misma pausa que mirarTodos
  for (const n of numeros.filter((x) => !(ahora - intentos.get(x) < 10 * 60e3)).slice(0, 5)) {
    intentos.set(n, ahora);
    try {
      const pr = await pide(`${API}/pulls/${n}`), g = leer(), estado = pr.merged_at ? "unido" : pr.state === "open" ? "abierto" : "cerrado";
      localStorage.setItem(GUARDADOS, JSON.stringify({ ...g, [n]: { sql: null, ia: null, ...g[n], estado, ...(pr.merged_at && { unidoEn: Date.parse(pr.merged_at), publicado: g[n]?.publicado ?? null }), visto: 0, final: !!g[n]?.final } }));
      if (pr.merged_at) hubo = true; // solo eso cambia lo que se ve
    } catch (e) {
      if (!e?.cupo) continue; // sin respuesta o sin almacenamiento
      try { localStorage.setItem(GUARDADOS, JSON.stringify({ ...leer(), pausa: ahora })); } catch { /* sin almacenamiento */ }
      break;
    }
  }
  return hubo;
}
export const prsGuardados = () => new Map(Object.entries(leer()).filter(([n]) => n !== "pausa").map(([n, p]) => [Number(n), p]));
