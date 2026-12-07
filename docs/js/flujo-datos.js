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
  const ultimas = new Map();
  for (const f of [...(filas ?? [])].filter((x) => x?.dia && x.datos).sort((a, b) => a.dia.localeCompare(b.dia))) ultimas.set(lunesDe(f.dia), f);
  return [...ultimas].slice(-cuantas).map(([lunes, { dia, datos: d }]) => ({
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

// ── Paso 235: por día, por semana, últimas sesiones y recomendaciones ─────────────────────────────────────────────
// medir.py trae desde el paso 235 `por_dia` (35 días), `por_semana` (lunes a domingo, sesiones contadas una vez),
// `sesiones_recientes` (las 8 últimas) y `tokens_sobre_tope` (lo leído en turnos que ya pasaban el tope de contexto,
// menos lo que se lee al empezar: lo que se habría ahorrado cortando a tiempo). Las mediciones viejas no lo traen.

const DIAS_SEM = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const sumarDias = (dia, n) => { const t = new Date(dia + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const fechaCorta = (dia) => `${Number(dia.slice(8))} ${MESES[Number(dia.slice(5, 7)) - 1]}`;
// «30 nov – 6 dic» (lunes a domingo).
export const rangoSemana = (lunes) => `${fechaCorta(lunes)} – ${fechaCorta(sumarDias(lunes, 6))}`;
export const diaConNombre = (dia) => `${DIAS_SEM[new Date(dia + "T00:00:00Z").getUTCDay()]} ${fechaCorta(dia)}`;
const cambio = (a, b) => (b > 0 ? Math.round((100 * (a - b)) / b) : null);

// Las semanas, de lunes a domingo, de la más vieja a la más nueva. La de `hoy` sale marcada «en curso».
export function porSemana(d, hoy) {
  const ss = (d?.por_semana ?? []).filter((s) => s?.lunes).sort((a, b) => a.lunes.localeCompare(b.lunes));
  const actual = hoy ? lunesDe(hoy) : null;
  return ss.map((s, i) => ({
    lunes: s.lunes, rango: rangoSemana(s.lunes), tokens: s.tokens ?? 0, sesiones: s.sesiones ?? 0, turnos: s.turnos ?? 0,
    dias_activos: s.dias_activos ?? 0, en_curso: s.lunes === actual,
    // Contra la semana anterior solo si las dos están completas (una en curso siempre «baja»).
    cambio_pct: i > 0 && s.lunes !== actual && ss[i - 1].lunes === sumarDias(s.lunes, -7) ? cambio(s.tokens, ss[i - 1].tokens) : null,
  }));
}

// Los números de arriba: la última semana completa (la del 30 nov al 6 dic, por ejemplo) contra la anterior, y la en curso.
export function resumenSemana(d, hoy) {
  const ss = porSemana(d, hoy);
  if (!ss.length) return null;
  const cerradas = ss.filter((s) => !s.en_curso), sem = cerradas.at(-1) ?? ss.at(-1), curso = ss.find((s) => s.en_curso) ?? null;
  return {
    semana: sem, en_curso: curso && curso !== sem ? curso : null,
    por_dia: sem.dias_activos ? sem.tokens / sem.dias_activos : null,
    por_sesion: sem.sesiones ? sem.tokens / sem.sesiones : null,
  };
}

// Los días de las últimas `cuantas` semanas (lunes a domingo, la en curso incluida), con 0 los días sin uso y
// `futuro` los que todavía no llegan. `promedio`: el de los días con uso.
export function porDia(d, hoy, cuantas = 3) {
  const datos = new Map((d?.por_dia ?? []).map((x) => [x.dia, x]));
  const desde = sumarDias(lunesDe(hoy), -7 * (cuantas - 1));
  const dias = Array.from({ length: 7 * cuantas }, (_, i) => {
    const dia = sumarDias(desde, i), x = datos.get(dia);
    return { dia, nombre: diaConNombre(dia), tokens: x?.tokens ?? 0, sesiones: x?.sesiones ?? 0, turnos: x?.turnos ?? 0,
      hoy: dia === hoy, futuro: dia > hoy, lunes: i % 7 === 0, semana: lunesDe(dia) };
  });
  const activos = dias.filter((x) => x.tokens > 0);
  return { dias, tope: Math.max(1, ...dias.map((x) => x.tokens)),
    promedio: activos.length ? activos.reduce((s, x) => s + x.tokens, 0) / activos.length : 0 };
}

// «hoy 14:22», «ayer 09:10», «sáb 5 dic 22:01» (en la hora de quien mira).
export function cuando(iso, ahora = Date.now()) {
  const t = new Date(iso);
  if (isNaN(t)) return "";
  const local = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  const hora = `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
  const dia = local(t), hoy = local(new Date(ahora)), ayer = local(new Date(ahora - 864e5));
  return `${dia === hoy ? "hoy" : dia === ayer ? "ayer" : diaConNombre(dia)} ${hora}`;
}
const duracion = (a, b) => {
  const min = Math.round((Date.parse(b) - Date.parse(a)) / 60_000);
  return isNaN(min) ? null : min < 60 ? `${min} min` : `${num(min / 60, min < 600 ? 1 : 0)} h`;
};

// Las últimas sesiones (la más nueva primero): cuándo, cuánto leyeron y si se pasaron del tope de contexto.
export function sesionesRecientes(d, ahora = Date.now()) {
  const ss = (d?.sesiones_recientes ?? []).filter((s) => s?.tokens), tope = Math.max(1, ...ss.map((s) => s.tokens));
  const max = d?.metas?.ctx_max_k ?? 200, tipica = d?.tokens_mediana;
  return ss.map((s) => ({
    pedido: s.pedido || "(sin mensaje inicial)", tokens: millones(s.tokens), ancho: (100 * s.tokens) / tope,
    cuando: cuando(s.fin ?? s.inicio, ahora), larga: s.pico_k > max,
    detalle: [`${num(s.turnos)} turnos`, duracion(s.inicio, s.fin), s.pico_k != null && `llegó a ${num(s.pico_k)} k`].filter(Boolean).join(" · "),
    veces: tipica ? Math.round(s.tokens / tipica) : null,
  }));
}

// Qué hacer para gastar menos, lo que más ahorra primero. Junta las alertas (lo que se pasó de su meta) con lo que se
// ve en los datos aunque no tenga meta. Cada una: titulo, hacer, tono (alerta | aviso | idea) y ahorro (texto o null).
export function recomendacionesDe(fila, hoy, ahora = Date.now()) {
  const d = fila?.datos;
  if (!d) return [];
  const lista = alertasDe(fila, ahora).map((a) => ({ ...a, ahorro: null }));
  const largas = lista.find((a) => a.clave === "sesiones_largas");
  if (largas && d.tokens_sobre_tope > 0) largas.ahorro = `−${millones(d.tokens_sobre_tope)} ${d.dias === 7 ? "por semana" : `en ${d.dias} días`}`;
  const peso = { alerta: 0, aviso: 1, idea: 2 };
  return [...lista, ...extrasDe(d, hoy).sort((a, b) => peso[a.tono] - peso[b.tono])].map((r) => ({ ahorro: null, ...r }));
}

// Lo que se ve en los datos aunque no tenga meta.
function extrasDe(d, hoy) {
  const extra = [];
  const ult = porSemana(d, hoy).filter((s) => !s.en_curso).at(-1);
  if (ult?.cambio_pct >= 25) extra.push({ clave: "semana_sube", tono: "aviso",
    titulo: `La semana del ${ult.rango} leyó ${num(ult.cambio_pct)} % más que la anterior`,
    hacer: "Mira abajo qué días y qué sesiones la subieron: casi siempre son una o dos sesiones que se alargaron." });
  const { dias, promedio } = porDia(d, hoy, 2), pico = dias.filter((x) => !x.futuro).sort((a, b) => b.tokens - a.tokens)[0];
  if (pico && promedio && pico.tokens >= 1.8 * promedio) extra.push({ clave: "dia_pico", tono: "idea",
    titulo: `El ${pico.nombre} leyó ${millones(pico.tokens)}, ${num(pico.tokens / promedio, 1)}× un día normal`,
    hacer: `${num(pico.sesiones)} sesiones ese día. Los días de mucho trabajo, parte cada tarea en su propia sesión desde el principio.` });
  if (d.sesiones_muchos_turnos > 0) extra.push({ clave: "turnos", tono: "aviso",
    titulo: `${num(d.sesiones_muchos_turnos)} ${d.sesiones_muchos_turnos === 1 ? "sesión pasó" : "sesiones pasaron"} los ${num(d.metas?.turnos_max)} turnos`,
    hacer: "Al cambiar de tema, /clear. Si necesitas lo anterior, pide un resumen corto y pégalo en la sesión nueva." });
  if (d.sesiones_largas > d.sesiones / 4 && d.subagentes < d.sesiones / 4) extra.push({ clave: "subagentes", tono: "idea",
    titulo: `Solo ${num(d.subagentes)} subagentes para ${num(d.sesiones)} sesiones`,
    hacer: "Para buscar o revisar mucho, pide «usa un subagente»: lee aparte y te devuelve solo la conclusión." });
  if (d.imagenes > 50) extra.push({ clave: "imagenes", tono: "idea",
    titulo: `${num(d.imagenes)} capturas abiertas esta semana`,
    hacer: "Cada una son ~1.300 tokens que se vuelven a leer en cada turno. Una pasada con capturar.sh y leer problemas.txt; abrir fotos solo de lo que falla." });
  if (d.ramas_unidas > 5) extra.push({ clave: "ramas", tono: "idea",
    titulo: `${num(d.ramas_unidas)} ramas de la web ya unidas siguen abiertas`,
    hacer: "No gastan tokens, pero ensucian cada búsqueda en el repo: bórralas en GitHub." });
  return extra;
}
