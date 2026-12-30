// Paso 281: lo que la vista Historial entiende de cada cambio (sin tocar la página ni la base, para poder probarlo).
// Cada entrada es una fila de la tabla historial (SQL 0049): quién, por dónde, qué acción y solo lo que cambió.

// Lo que la base anota sola en cada fila: al crear o borrar viene la fila entera, y esto no dice nada (como en servidor.ts).
export const COLUMNAS_DE_LA_BASE = new Set([
  "id", "owner_id", "tipo_id", "creado_en", "actualizado_en", "creado_por", "creado_quien", "creado_canal", "editado_por",
  "editado_quien", "ediciones", "abierto_en", "archivado_en", "busqueda", "compartido_en", "valido_desde", "resumen_quien", "resumen_en", "resumen_de",
]);

// El verbo de cada acción, según en qué tabla pasó.
const VERBOS = {
  crear: "creó", editar: "editó", archivar: "archivó", desarchivar: "sacó del archivo", borrar: "borró",
  conectar: "conectó", desconectar: "desconectó",
};
const VERBOS_REGISTRO = { crear: "anotó un registro en", editar: "editó un registro de", borrar: "borró un registro de" };

// El ícono chico de cada acción (dibujos.js): según lo que se hizo, no según quién.
export const ICONO_DE_ACCION = {
  crear: "estrella", editar: "certamen", archivar: "caja", desarchivar: "repetir", borrar: "no", conectar: "red", desconectar: "red",
};

// Cómo se llama cada campo para una persona.
const CAMPOS = {
  titulo: "título", estado: "estado", fecha: "fecha", contenido: "notas", padre_id: "carpeta", tipo_id: "categoría",
  props: "propiedades", orden: "orden", relacion: "relación", valor: "valor", unidad: "unidad", clase: "clase",
  asignado_a: "a quién le toca", valido_hasta: "hasta", columnas: "columnas", nodo_id: "cosa", otro_id: "la otra cosa",
};
export const nombreDeCampo = (k) => CAMPOS[k] ?? k.replaceAll("_", " ");

// Un valor corto para leer en una línea: «vacío», «sí», una fecha sin la hora o un texto de hasta 40 letras.
export function valorCorto(v) {
  if (v === null || v === undefined || v === "") return "vacío";
  if (typeof v === "boolean") return v ? "sí" : "no";
  if (typeof v === "number") return String(v);
  const t = typeof v === "string" ? v : JSON.stringify(v);
  const fecha = /^(\d{4})-(\d{2})-(\d{2})(T00:00:00(\.0+)?(Z|\+00:00)?)?$/.exec(t);
  if (fecha) return `${+fecha[3]}/${+fecha[2]}/${fecha[1]}`;
  return t.length > 40 ? t.slice(0, 39).trimEnd() + "…" : t;
}

// Lo que cambió, en frases cortas: «título: A → B», «cambió las notas». Al crear o borrar, nada (lo dice el verbo).
export function queCambio(e) {
  if (!e.antes || !e.despues || e.tabla === "disposiciones") return [];
  const frases = [];
  for (const k of Object.keys(e.despues)) {
    if (COLUMNAS_DE_LA_BASE.has(k) || k === "archivado") continue;
    const a = e.antes[k], d = e.despues[k];
    if (k === "contenido") frases.push("cambió las notas");
    else if (k === "padre_id") frases.push("la cambió de carpeta");
    else if (k === "props" && a && d && typeof a === "object" && typeof d === "object") {
      for (const p of new Set([...Object.keys(a), ...Object.keys(d)])) {
        if (JSON.stringify(a[p]) !== JSON.stringify(d[p])) frases.push(`${nombreDeCampo(p)}: ${valorCorto(a[p])} → ${valorCorto(d[p])}`);
      }
    } else frases.push(`${nombreDeCampo(k)}: ${valorCorto(a)} → ${valorCorto(d)}`);
  }
  if (!frases.length && "resumen_en" in e.despues) frases.push("confirmó el resumen");
  return frases;
}

// Qué se hizo y con qué, para una línea: { verbo, objeto }. tituloDe(id) da el título actual de otro nodo (conexiones).
export function describir(e, tituloDe = () => null) {
  const titulo = e.titulo || tituloDe(e.nodo_id) || "algo que ya no existe";
  if (e.tabla === "disposiciones") return { verbo: "cambió la página", objeto: e.fila };
  if (e.tabla === "registros") return { verbo: VERBOS_REGISTRO[e.accion] ?? VERBOS[e.accion] ?? e.accion, objeto: titulo };
  if (e.tabla === "conexiones") {
    const fila = e.despues ?? e.antes ?? {};
    const otro = tituloDe(e.otro_id) ?? "algo que ya no existe";
    const rel = fila.relacion ? ` (${fila.relacion.replaceAll("_", " ")})` : "";
    const verbo = e.accion === "editar" ? "editó la conexión de" : VERBOS[e.accion] ?? e.accion;
    return { verbo, objeto: titulo, con: otro + rel };
  }
  // Un cambio que deshizo otro (columna deshace): se dice así, no «editó».
  if (e.deshace) return { verbo: "deshizo un cambio en", objeto: titulo };
  return { verbo: VERBOS[e.accion] ?? e.accion, objeto: titulo };
}

// Una frase entera, para la ventana de confirmar: «Editó «Comprar pan»: título: A → B».
export function frase(e, tituloDe) {
  const d = describir(e, tituloDe), cambios = queCambio(e);
  const base = `${d.verbo[0].toUpperCase()}${d.verbo.slice(1)} «${d.objeto}»${d.con ? ` con «${d.con}»` : ""}`;
  return cambios.length ? `${base}: ${cambios.join(", ")}` : base;
}

// El session_id del token de esta sesión (para decir «Esta sesión»). null si no se puede leer.
export function sesionDelToken(token) {
  try {
    const parte = token.split(".")[1].replaceAll("-", "+").replaceAll("_", "/");
    return JSON.parse(atob(parte.padEnd(Math.ceil(parte.length / 4) * 4, "="))).session_id ?? null;
  } catch { return null; }
}

// Quién hizo el cambio, para leer. Gana el nombre que le pusiste (historial_nombres); si lo hizo otra cuenta de un
// proyecto compartido, su nombre. Si no: «Esta sesión», «Web · abc123», «IA por el conector · abc123» o «Sistema».
export function nombreDeQuien(e, { nombres = new Map(), miSesion = null, yo = null, nombreDe = () => "alguien" } = {}) {
  if (e.autor_id && yo && e.autor_id !== yo) return nombreDe(e.autor_id);
  if (nombres.has(e.quien)) return nombres.get(e.quien);
  if (!e.quien) return "Sin dato";
  if (e.quien === "sistema") return "Sistema";
  if (e.quien === "cuenta") return "Tu cuenta";
  const [clase, id = ""] = e.quien.split(":");
  if (clase === "sesion" && miSesion && id === miSesion) return "Esta sesión";
  if (clase === "sesion" && e.canal === "web") return "Web · " + id.slice(0, 6);
  // Paso 283: la última edición de un nodo no guarda el canal (canal sin poner): no se supone que fue el conector.
  if (clase === "sesion" && e.canal === undefined) return "Sesión · " + id.slice(0, 6);
  return "IA por el conector · " + id.slice(0, 6);
}
// ¿Se le puede poner nombre? Solo a una sesión o cliente tuyo (no a otra cuenta ni al sistema).
export const sePuedeNombrar = (e, yo) => /^(sesion|cliente):/.test(e.quien ?? "") && (!e.autor_id || !yo || e.autor_id === yo);
// El nombre que se escribe: sin espacios de más, de 1 a 60 letras (como pide la base). null si no sirve.
export function limpiarNombre(t) {
  const n = (t ?? "").replace(/\s+/g, " ").trim();
  return n.length >= 1 && n.length <= 60 ? n : null;
}

// El día de una fecha, en tu hora, como AAAA-MM-DD.
const diaLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
// El nombre del día: «Hoy», «Ayer», «12 dic» (con el año si no es este).
export function nombreDelDia(fecha, ahora = new Date()) {
  const d = new Date(fecha), dia = diaLocal(d);
  if (dia === diaLocal(ahora)) return "Hoy";
  const ayer = new Date(ahora); ayer.setDate(ayer.getDate() - 1);
  if (dia === diaLocal(ayer)) return "Ayer";
  return d.toLocaleDateString("es-CL", { day: "numeric", month: "short", ...(d.getFullYear() !== ahora.getFullYear() ? { year: "numeric" } : {}) }).replace(".", "");
}
// Las entradas (de la más nueva a la más vieja) agrupadas por día, en el mismo orden: [{ dia, entradas }].
export function agruparPorDia(entradas, ahora = new Date()) {
  const grupos = [];
  for (const e of entradas) {
    const dia = nombreDelDia(e.cuando, ahora);
    if (grupos.at(-1)?.dia === dia) grupos.at(-1).entradas.push(e);
    else grupos.push({ dia, entradas: [e] });
  }
  return grupos;
}
// La hora de un cambio, «14:05».
export const horaDe = (fecha) => new Date(fecha).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false });

// La categoría de lo que cambió (su clave): la que tenía en el cambio o, si no la guarda, la de la cosa hoy.
// tipoPorId(id) da la clave de un tipo; claveDeNodo(id), la categoría actual de un nodo.
export function categoriaDe(e, tipoPorId, claveDeNodo) {
  const tipo = (e.despues ?? e.antes)?.tipo_id;
  return (e.tabla === "nodos" && tipo ? tipoPorId(tipo) : null) ?? claveDeNodo(e.nodo_id) ?? null;
}

// Lo que pasó al deshacer, para avisar. Con ok:false (alguien cambió esto después) viene la lista para preguntar.
export function resultadoDeDeshacer(r) {
  if (!r) return { ok: false, texto: "No se pudo deshacer." };
  const conflictos = r.conflictos ?? [];
  if (!r.ok) return { ok: false, conflicto: conflictos.length > 0, conflictos, texto: r.mensaje ?? "Alguien cambió esto después." };
  const avisos = (r.saltados ?? []).map((s) => {
    const t = s.titulo ? `«${s.titulo}»` : "Un cambio";
    if (s.motivo === "claves tapadas") return `${t}: no vuelve ${(s.campos ?? []).map(nombreDeCampo).join(", ") || "lo que tenía"}, porque tenía una clave`;
    if (s.motivo === "ya existe") return `${t} ya estaba de vuelta`;
    if (s.motivo === "tiene cosas adentro") return `${t} tiene cosas adentro: archiva lo de adentro antes`;
    return `${t}: ${s.motivo}`;
  });
  const hecho = r.deshechos > 0 ? "Listo, se deshizo." : "No había nada que deshacer.";
  return { ok: true, texto: [hecho, ...avisos].join(" "), avisos };
}

// Paso 282: deshacer en grupo. Un grupo es todo lo de una conversación (o una vuelta del bibliotecario: manda su
// conversación), todo lo de una misma acción (la tanda: borrar algo con sus conexiones) o, si la IA no mandó
// conversación, una «sesión de trabajo»: lo que hizo ese mismo quién sin pausas de más de PAUSA_MINUTOS.
export const PAUSA_MINUTOS = 30;
export const MAXIMO_GRUPO = 2000; // lo que acepta deshacer() de una vez

// La sesión de trabajo de e: entre las entradas de su mismo quién, las que están pegadas a e (sin una pausa mayor).
export function sesionDeTrabajo(entradas, e, pausaMin = PAUSA_MINUTOS) {
  const mias = entradas.filter((x) => x.quien === e.quien).sort((a, b) => a.id - b.id);
  let i = mias.findIndex((x) => x.id === e.id);
  if (i < 0) return [];
  const pausa = pausaMin * 60000, t = (x) => new Date(x.cuando).getTime();
  let ini = i, fin = i;
  while (ini > 0 && t(mias[ini]) - t(mias[ini - 1]) <= pausa) ini--;
  while (fin < mias.length - 1 && t(mias[fin + 1]) - t(mias[fin]) <= pausa) fin++;
  return mias.slice(ini, fin + 1);
}

// Los ids que de verdad están deshechos: X lo está si algún cambio que deshace a X sigue en pie (no lo deshizo a su
// vez otro). Así un «rehacer» (deshacer el deshacer) vuelve a dejar a X aplicado. deshaces: los cambios con `deshace`
// que apuntan a estas entradas (y a los que las deshicieron, en cadena).
export function estanDeshechos(entradas, deshaces = []) {
  const porObjetivo = new Map();
  for (const u of [...entradas, ...deshaces]) if (u.deshace != null) {
    if (!porObjetivo.has(u.deshace)) porObjetivo.set(u.deshace, []);
    porObjetivo.get(u.deshace).push(u);
  }
  const memo = new Map();
  const deshecho = (id, vistos = new Set()) => {
    if (memo.has(id)) return memo.get(id);
    if (vistos.has(id)) return false;
    vistos.add(id);
    const r = (porObjetivo.get(id) ?? []).some((u) => !deshecho(u.id, vistos));
    memo.set(id, r);
    return r;
  };
  const fuera = new Set();
  for (const id of new Set([...entradas, ...deshaces].map((x) => x.id))) if (deshecho(id)) fuera.add(id);
  return fuera;
}

// Lo que de verdad hay que deshacer de un grupo: sin los cambios que ya están deshechos ni los que son ellos mismos
// un deshacer (se anulan con lo que deshicieron). Del más nuevo al más viejo.
export function paraDeshacer(entradas, deshaces = []) {
  const fuera = estanDeshechos(entradas, deshaces);
  return entradas.filter((e) => e.deshace == null && !fuera.has(e.id)).sort((a, b) => b.id - a.id);
}

// Los conflictos que de verdad son de otro: deshacer() avisa de todo cambio posterior a la misma fila que no se
// manda, y eso incluye lo del propio grupo que se dejó fuera (lo ya deshecho y los deshacer). propios: esos ids.
export function conflictosReales(conflictos, propios) {
  return (conflictos ?? []).filter((c) => !propios.has(c.id));
}

// Un borrado con claves tapadas: deshacer() solo lo devuelve si se fuerza (y volvería con «[clave quitada]»).
export function borradoConClave(e) {
  return e.despues == null && e.antes != null && (e.tapados ?? []).some((t) => Object.hasOwn(e.antes, t));
}

// Saca del grupo lo que choca: los cambios a una fila que alguien cambió después (la lista de conflictos de deshacer).
export function sinLoQueChoca(entradas, conflictos) {
  const choca = new Set((conflictos ?? []).map((c) => `${c.tabla}:${c.fila}`));
  return entradas.filter((e) => !choca.has(`${e.tabla}:${e.fila}`));
}

// «12 cambios en 5 cosas», para la pregunta.
export function resumenDeGrupo(entradas) {
  const n = entradas.length;
  const cosas = new Set(entradas.map((e) => e.nodo_id ?? `${e.tabla}:${e.fila}`)).size;
  const c = `${n} ${n === 1 ? "cambio" : "cambios"}`;
  return cosas > 1 ? `${c} en ${cosas} cosas` : c;
}

// El nombre del grupo, para el título: { conversacion: "x" } → «toda la conversación «x»»; { tanda } → «toda esta
// acción»; { sesion: "Claude" } → «todo lo de esa sesión de trabajo (Claude)».
export function nombreDeGrupo(g) {
  if (g.conversacion) return `toda la conversación «${g.conversacion}»`;
  if (g.tanda) return "toda esta acción";
  return g.sesion ? `todo lo de esa sesión de trabajo (${g.sesion})` : "todo lo de esa sesión de trabajo";
}
