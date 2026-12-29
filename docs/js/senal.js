// La prueba de que un encargo sigue vivo. El servidor la manda cada 5 s en su fila de estado (estado-servidor/vivos.mjs),
// que llega por tiempo real (servidor.js la anota aquí). Sin una prueba reciente nada se muestra como «Trabajando»,
// aunque lo último guardado diga eso. Sin base ni pantalla: se prueba con tests/senal.test.mjs.
export const VENCE = 14_000; // dos envíos perdidos y un poco más
const ATRASADO = 120_000; // un aviso que llega con más que esto ya no prueba nada (margen para relojes corridos)
const PARTIENDO = 6_000; // recién mandado: la señal de antes todavía puede no nombrarlo

let S = null; // null: nadie la está mirando (pruebas de lo demás)
let reloj = null, firma = "";
// Paso 7 del gestor: lo que el servidor cuenta de Claude en la misma fila (cupo, cuán llena va cada sesión y la clave de
// los avisos). Vale aunque la señal esté vieja: el cupo trae su hora de renovación y el llenado de algo quieto no cambia.
export const claudeDe = () => S?.claude ?? {};
const oyentes = new Set();

// Cuándo partió cada servicio del servidor (ms): con eso un «reiniciar» ya hecho deja de pedirse.
const NINGUNO = {}; // siempre el mismo: quien guarda lo calculado compara por identidad
export const arranquesDe = () => S?.arranques ?? NINGUNO;
export const alCambiarSenal = (f) => { oyentes.add(f); return () => oyentes.delete(f); };
export function mirarSenal() { S ??= { recibida: 0, medida: 0, ids: [], sesiones: [] }; }
export function olvidarSenal() { S = null; firma = ""; clearTimeout(reloj); }

// fila: la de servidor_estado. enVivo: llegó sola por tiempo real; si se leyó de la base, vale solo si su hora es de recién
// (un dato guardado no prueba nada, aunque sea más nuevo que el anterior).
export function anotarSenal(fila, enVivo, ahora = Date.now()) {
  const medida = Date.parse(fila?.fecha), e = fila?.datos?.encargos;
  if (!S || !e || isNaN(medida) || medida < S.medida) return; // sin el dato (un servidor sin actualizar) no hay prueba
  const recibida = enVivo ? (ahora - medida < ATRASADO ? ahora : 0) : Math.abs(ahora - medida) < VENCE ? Math.min(ahora, medida) : 0;
  S = { recibida: Math.max(recibida, S.recibida), medida, ids: e.ids ?? [], sesiones: e.sesiones ?? [], claude: fila.datos.claude ?? {}, arranques: fila.datos.arranques ?? {} };
  avisar(ahora);
}

export function senalDe(ahora = Date.now()) {
  if (!S) return null;
  return { fresca: ahora - S.recibida < VENCE, medida: S.medida, ids: new Set(S.ids), sesiones: new Set(S.sesiones) };
}

// Avisa solo si cambió algo que se ve; y programa el aviso de que venció, por si no llega nada más.
function avisar(ahora = Date.now()) {
  clearTimeout(reloj);
  const s = senalDe(ahora);
  if (!s) return;
  if (s.fresca && typeof document !== "undefined") reloj = setTimeout(avisar, S.recibida + VENCE - ahora + 50);
  // Sin la hora de la medición: cambia con cada respuesta aunque no se vea nada distinto, y redibujar cada 5 s se come toques.
  const va = JSON.stringify([s.fresca, [...s.ids], [...s.sesiones], S.claude, S.arranques], (k, v) => (k === "visto" ? undefined : v));
  if (va === firma) return;
  firma = va;
  for (const f of oyentes) f();
}

// ¿La sesión trabaja? Lo guardado solo vale sin nadie mirando la señal.
export function sesionViva(sesion, guardado, senal = senalDe()) {
  return senal ? senal.fresca && senal.sesiones.has(sesion) : !!guardado;
}

const hora = (ms) => new Date(ms).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

// Un encargo que lo guardado da por «en curso»: null si hay prueba de que corre; si no, qué decir en su lugar.
// esUltimo: es el más nuevo de su sesión (una sesión retomada desde la web no trae el id del encargo).
export function dudaDe(e, senal, esUltimo, ahora = Date.now()) {
  if (!senal) return null;
  const dia = senal.medida && new Date(senal.medida).toDateString() !== new Date(ahora).toDateString()
    ? `el ${new Date(senal.medida).toLocaleDateString("es-CL", { day: "numeric", month: "short" })} ` : "";
  if (!senal.fresca) return { nombre: "Sin señal", dice: senal.medida ? `Sin señal, último dato ${dia}a las ${hora(senal.medida)}.` : "Sin señal del servidor." };
  if (senal.ids.has(e.id) || (esUltimo && senal.sesiones.has(e.sesion))) return null;
  if (ahora - Date.parse(e.desde) < PARTIENDO) return { nombre: "Partiendo", dice: "Recién mandado: todavía no hay señal de que corra." };
  return { nombre: "Ya no corre", dice: "Ya no está corriendo. Falta que llegue cómo terminó." };
}
