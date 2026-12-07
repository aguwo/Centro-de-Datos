// El flujo de trabajo con Claude Code (paso 220): la parte que no dibuja. Convierte lo que mide el servidor
// (herramientas/metricas-claude/medir.py, guardado en servidor_flujo, una fila por día) en lo que muestra la web:
// las alertas en simple y con qué hacer, los números contra su meta y la tendencia por semana. Sin DOM: se prueba
// en tests/flujo.test.mjs.

export const num = (x, d = 0) => (x == null || isNaN(x) ? "—" : Number(x).toLocaleString("es-CL", { maximumFractionDigits: d, minimumFractionDigits: d }));
// Tokens en millones: «1.179 M», «6,4 M», «0,8 M».
export const millones = (n) => (n == null ? "—" : `${num(n / 1e6, n >= 1e8 ? 0 : 1)} M`);
const porLlamada = (h) => (h?.llamadas ? h.caracteres / h.llamadas / 1e3 : 0);
// La herramienta que más caracteres devuelve por llamada (la que más llena el contexto cada vez que se usa).
export const masPesada = (d) => [...(d?.herramientas ?? [])].sort((a, b) => porLlamada(b) - porLlamada(a))[0] ?? null;
const largasDeMas = (d) => d?.sesiones > 0 && d.sesiones_largas > d.sesiones / 4; // la misma regla que medir.py

// Qué hacer con cada alerta de medir.py (por su clave). La que no se conoce sale con su texto tal cual.
const ARREGLOS = {
  sesiones_largas: (d) => ({ titulo: `${num(d.sesiones_largas)} sesiones largas se llevaron el ${num(d.pct_leido_largas)} % de los tokens`,
    hacer: "Una tarea por sesión: al terminar algo, /clear o una sesión nueva. Cada turno vuelve a leer todo lo anterior." }),
  ctx_inicial: (d) => ({ titulo: `Cada sesión parte con ${num(d.ctx_inicial_k)} k tokens (meta ${num(d.metas?.ctx_inicial_k)} k)`,
    hacer: "Revisa las skills, los conectores y el CLAUDE.md: todo eso se carga antes de que escribas nada." }),
  claude_md: (d) => ({ titulo: `El CLAUDE.md pesa ${num(d.claude_md_kb, 1)} KB (meta ${num(d.metas?.claude_md_kb)} KB)`,
    hacer: "Deja solo lo que sirve para trabajar mañana; el detalle va al README." }),
  herramienta: (d, nombre) => {
    const h = (d.herramientas ?? []).find((x) => x.nombre === nombre);
    return { titulo: `${nombre} devuelve ${num(porLlamada(h), 1)} k caracteres por llamada (meta ${num(d.metas?.salida_herramienta_k)} k)`,
      hacer: "Pide menos cada vez: filtros, límites o un resumen en vez de la salida completa." };
  },
};
const ORDEN = ["sesiones_largas", "ctx_inicial", "herramienta", "claude_md"];

// Las alertas, la más cara primero. Si la medición tiene más de 3 horas, lo primero es avisar que no está llegando.
export function alertasDe(fila, ahora = Date.now()) {
  const d = fila?.datos;
  if (!d) return [];
  const lista = (d.alertas ?? []).filter((a) => a?.clave).map((a) => {
    const [tipo, nombre] = a.clave.split(/:(.*)/);
    const arreglo = ARREGLOS[tipo]?.(d, nombre);
    const [titulo, ...resto] = String(a.texto ?? a.clave).split(": ");
    return { clave: a.clave, orden: ORDEN.includes(tipo) ? ORDEN.indexOf(tipo) : ORDEN.length, tono: "aviso",
      ...(arreglo ?? { titulo, hacer: resto.join(": ") }) };
  }).sort((a, b) => a.orden - b.orden);
  if (tipoAlerta(lista[0]) === "sesiones_largas" && d.pct_leido_largas >= 50) lista[0].tono = "alerta";
  const medido = d.medido ? d.medido * 1000 : Date.parse(fila.fecha);
  if (ahora - medido > 3 * 3_600_000) lista.unshift({ clave: "atrasada", orden: -1, tono: "alerta",
    titulo: `La medición no se actualiza desde hace ${Math.round((ahora - medido) / 3_600_000)} h`,
    hacer: "El servidor la manda cada hora. Revisa estado-servidor: journalctl -u estado-servidor." });
  return lista.map(({ orden, ...a }) => a);
}
const tipoAlerta = (a) => a?.clave.split(":")[0];

// Los números que tienen meta (y los que no, para dar contexto). ok: true dentro de la meta, false pasada, null sin meta.
export function metasDe(d) {
  if (!d) return [];
  const m = d.metas ?? {}, h = masPesada(d), filas = [];
  if (d.ctx_inicial_k != null) filas.push({ clave: "ctx_inicial", nombre: "Contexto al empezar", valor: `${num(d.ctx_inicial_k)} k`,
    detalle: `Mediana de lo que lee cada sesión antes de tu primer mensaje · meta ${num(m.ctx_inicial_k)} k`, ok: d.ctx_inicial_k <= m.ctx_inicial_k });
  if (d.sesiones != null) filas.push({ clave: "sesiones_largas", nombre: `Gasto en sesiones largas (más de ${num(m.ctx_max_k)} k)`, valor: `${num(d.pct_leido_largas)} %`,
    detalle: `${num(d.sesiones_largas)} de ${num(d.sesiones)} sesiones · meta: no más de un cuarto de las sesiones`, ok: !largasDeMas(d) });
  if (d.subagentes != null) filas.push({ clave: "subagentes", nombre: "Subagentes", valor: num(d.subagentes),
    detalle: "Sin meta: cada uno trabaja aparte y no llena tu sesión con lo que lee", ok: null });
  if (d.claude_md_kb != null) filas.push({ clave: "claude_md", nombre: "CLAUDE.md del servidor", valor: `${num(d.claude_md_kb, 1)} KB`,
    detalle: `Se lee al empezar cada sesión · meta ${num(m.claude_md_kb)} KB`, ok: d.claude_md_kb <= m.claude_md_kb });
  if (h) filas.push({ clave: "herramienta", nombre: `La herramienta más pesada: ${h.nombre}`, valor: `${num(porLlamada(h), 1)} k`,
    detalle: `Caracteres por llamada (${num(h.llamadas)} llamadas) · meta ${num(m.salida_herramienta_k)} k`, ok: porLlamada(h) <= m.salida_herramienta_k });
  return filas;
}

// El lunes de la semana de un día «AAAA-MM-DD» (sin zonas horarias: se cuenta en UTC).
export function lunesDe(dia) {
  const t = new Date(dia + "T00:00:00Z");
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
  return t.toISOString().slice(0, 10);
}
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];
export const etiquetaSemana = (lunes) => `${Number(lunes.slice(8))} ${MESES[Number(lunes.slice(5, 7)) - 1]}`;

// La tendencia: una fila por semana (la última medición de cada semana, que cubre sus 7 días), de la más vieja a la
// más nueva, hasta `cuantas` semanas.
export function semanas(filas, cuantas = 6) {
  const porSemana = new Map();
  for (const f of [...(filas ?? [])].filter((x) => x?.dia && x.datos).sort((a, b) => a.dia.localeCompare(b.dia))) porSemana.set(lunesDe(f.dia), f);
  return [...porSemana].slice(-cuantas).map(([lunes, { dia, datos: d }]) => ({
    lunes, dia, etiqueta: etiquetaSemana(lunes), sesiones: d.sesiones ?? 0, tokens: d.tokens_leidos ?? 0,
    pct_largas: d.pct_leido_largas ?? null, largas_de_mas: largasDeMas(d),
    ctx_inicial_k: d.ctx_inicial_k ?? null, ctx_alto: d.ctx_inicial_k > (d.metas?.ctx_inicial_k ?? Infinity),
  }));
}

// Las sesiones que más tokens leyeron (paso 223): con qué se pidieron y cuántas sesiones típicas valen cada una.
// Las mediciones de antes del paso 223 no las traen: lista vacía.
export function sesionesCaras(d) {
  const ss = d?.sesiones_caras ?? [], tope = Math.max(1, ...ss.map((s) => s.tokens ?? 0)), tipica = d?.tokens_mediana;
  return ss.filter((s) => s?.tokens).map((s) => ({
    pedido: s.pedido || "(sin mensaje inicial)", tokens: millones(s.tokens), ancho: (100 * s.tokens) / tope,
    detalle: [`${num(s.turnos)} turnos`, s.pico_k != null && `llegó a ${num(s.pico_k)} k`,
      d.tokens_leidos && `${num((100 * s.tokens) / d.tokens_leidos)} % de la semana`].filter(Boolean).join(" · "),
    veces: tipica ? Math.round(s.tokens / tipica) : null, dia: s.dia ?? null,
  }));
}

// La semana en números (lo que no tiene meta pero ayuda a entender el resto).
export function resumenDe(d) {
  if (!d) return [];
  const modelos = Object.entries(d.modelos ?? {}).sort((a, b) => b[1] - a[1]);
  const skills = Object.entries(d.skills ?? {}).sort((a, b) => b[1] - a[1]);
  return [
    ["Sesiones", num(d.sesiones)],
    ["Turnos", num(d.turnos)],
    ["Tokens leídos", millones(d.tokens_leidos), "Todo lo que el modelo volvió a leer en cada turno (con caché incluido)"],
    ["Tokens escritos", millones(d.tokens_escritos)],
    ["Sesión típica", d.tokens_mediana != null && `${millones(d.tokens_mediana)} · ${num(d.turnos_mediana)} turnos`, "La mediana: la mitad de las sesiones lee menos que esto"],
    [`Sesiones con más de ${num(d.metas?.turnos_max)} turnos`, d.sesiones_muchos_turnos != null && num(d.sesiones_muchos_turnos)],
    ["Modelos", modelos.length && modelos.map(([k, v]) => `${k.replace(/^claude-/, "")} ${num(v)}`).join(" · "), "Turnos por modelo"],
    ["Skills usadas", skills.length ? skills.map(([k, v]) => `${k} ${num(v)}`).join(" · ") : d.skills && "Ninguna"],
    ["Imágenes abiertas", d.imagenes != null && num(d.imagenes), "Cada captura que se abre son ~1.000 a 1.600 tokens"],
    ["Memorias", d.memorias != null && num(d.memorias)],
    ["Skills instaladas", d.skills_instaladas != null && num(d.skills_instaladas)],
    ["Ramas de la web por borrar", d.ramas_unidas != null && num(d.ramas_unidas), "Ya unidas a main"],
  ].filter(([, valor]) => valor);
}
