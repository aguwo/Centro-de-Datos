// Paso 309: el estado de un PR del repo de la web, leído de la API pública de GitHub (sin llaves: el repo es público). Sirve
// para el avance de un plan: unido, publicado (GitHub Pages) y si trae SQL o cambios del conector. Lo que no se pueda saber
// queda en null. La API anónima da 60 consultas por hora: lo definitivo se guarda para siempre y lo demás unos minutos.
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
    sql: archivos.some((a) => /^supabase\/[^/]+\.sql$/.test(a.filename)),
    ia: archivos.some((a) => a.filename.startsWith("supabase/functions/mcp/") && !(a.filename.endsWith("/servidor.ts") && soloVersion(a.patch))),
  };
}

// guardado: lo que ya se sabía de ese PR; pide(url) → json. Devuelve lo nuevo, o lo guardado si GitHub no contesta.
export async function mirarPr(n, guardado, pide, ahora = Date.now()) {
  if (guardado?.final || (guardado && ahora - guardado.visto < VIGENCIA)) return guardado;
  try {
    const pr = await pide(`${API}/pulls/${n}`);
    const estado = pr.merged_at ? "unido" : pr.state === "open" ? "abierto" : "cerrado";
    let { sql = null, ia = null } = guardado ?? {};
    if (estado !== "abierto" && (sql === null || ia === null)) ({ sql, ia } = loQueToca(await pide(`${API}/pulls/${n}/files?per_page=100`)));
    let publicado = false;
    if (estado === "unido") {
      publicado = null;
      const [dep] = await pide(`${API}/deployments?sha=${encodeURIComponent(pr.merge_commit_sha)}&environment=github-pages`);
      if (dep) publicado = (await pide(`${API}/deployments/${Number(dep.id)}/statuses`)).some((s) => s.state === "success");
      // Otro merge pudo adelantarse a publicar: si no hay despliegue propio, se compara con el último que salió bien.
      else publicado = await despuesPublicado(pr.merged_at, pide);
    }
    return { estado, sql, ia, publicado, visto: ahora, final: estado === "unido" && publicado === true && sql !== null };
  } catch {
    return guardado ?? { visto: 0 };
  }
}
async function despuesPublicado(unido, pide) {
  const [ultimo] = await pide(`${API}/deployments?environment=github-pages&per_page=1`);
  if (!ultimo || !(Date.parse(ultimo.created_at) > Date.parse(unido))) return false;
  return (await pide(`${API}/deployments/${Number(ultimo.id)}/statuses`)).some((s) => s.state === "success") ? true : null;
}

const leer = () => { try { return JSON.parse(localStorage.getItem(GUARDADOS)) ?? {}; } catch { return {}; } };
const pedir = async (url) => {
  const r = await fetch(url, { headers: { Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
  return r.json();
};
// Map número → estado. De a uno, para no gastar la cuota si GitHub empieza a negarse.
export async function mirarPrs(numeros) {
  const guardados = leer(), van = new Map();
  for (const n of numeros.filter((x) => Number.isInteger(x) && x > 0).slice(0, 12)) {
    const p = await mirarPr(n, guardados[n], pedir);
    van.set(n, p);
    if (p.estado) guardados[n] = p;
  }
  try { localStorage.setItem(GUARDADOS, JSON.stringify(Object.fromEntries(Object.entries(guardados).slice(-60)))); } catch { /* sin almacenamiento */ }
  return van;
}
export const prsGuardados = () => new Map(Object.entries(leer()).map(([n, p]) => [Number(n), p]));
