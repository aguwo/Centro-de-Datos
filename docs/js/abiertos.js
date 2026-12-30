// Qué PR siguen abiertos, preguntado a GitHub en UNA consulta para todos (sin llaves: 60 por hora, que se comparten con el
// cerebro). «Unir» se ofrece solo para los que estén en esa lista. Si GitHub no contesta, «sin comprobar»; el que ya no estaba
// en la última que llegó sigue fuera: un PR ya unido no vuelve a quedar pendiente por una consulta que falle.
const LISTA = "https://api.github.com/repos/aguwo/Centro-de-Datos/pulls?state=open&per_page=100";
export const CADA = 5 * 60e3;
const VIEJA = 11 * 60e3, SEGUIDO = 15e3, DESFASE = 60e3; // DESFASE: el reloj del navegador contra el del servidor

let A = null; // null: nadie la está mirando (pruebas de lo demás): todo cuenta como abierto
const GUARDADA = "martita-abiertos"; // la última lista que llegó: al recargar sin cupo todavía se sabe qué estaba abierto
const guardada = () => {
  try { const g = JSON.parse(localStorage.getItem(GUARDADA)); return Array.isArray(g?.numeros) ? { numeros: new Set(g.numeros), visto: Number(g.visto) || 0 } : null; } catch { return null; }
};
const oyentes = new Set();
export const alCambiarAbiertos = (f) => { oyentes.add(f); return () => oyentes.delete(f); };

// no-store: GitHub deja sus respuestas un minuto en la memoria del navegador, y al tocar «Unir» hay que mirar de nuevo.
const pedirLista = async () => {
  const r = await fetch(LISTA, { headers: { Accept: "application/vnd.github+json" }, cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
  return r.json();
};
export function activarAbiertos(pide = pedirLista, reloj = Date.now) {
  A ??= { numeros: null, visto: 0, intento: -Infinity, falla: false, va: null, pide, reloj, version: 0, unidos: new Set(), ...guardada() };
}
export function olvidarAbiertos() { A = null; }
// Cambia con cada respuesta: sirve para saber si hay que redibujar.
export const versionDeAbiertos = () => A?.version ?? 0;

// ya: ahora mismo (tocaste «Unir»). desde: algo terminó a esa hora y la lista es de antes. Sin eso, cada 5 minutos.
export function pedirAbiertos({ ya = false, desde = 0 } = {}) {
  if (!A) return Promise.resolve();
  if (A.va && !ya) return A.va;
  const ahora = A.reloj(), hace = ahora - A.intento;
  if (!ya && !(hace >= CADA - 5e3 || (!A.falla && desde - DESFASE > A.visto && hace >= SEGUIDO))) return Promise.resolve();
  const a = A;
  a.intento = ahora;
  let salieron = false;
  const va = a.va = a.pide().then((lista) => {
    if (!Array.isArray(lista)) throw new Error("respuesta rara");
    if (ahora < a.visto) return;
    const numeros = new Set(lista.map((p) => p.number));
    salieron = !!a.numeros && [...a.numeros].some((n) => !numeros.has(n));
    Object.assign(a, { numeros, visto: ahora, falla: false });
    try { localStorage.setItem(GUARDADA, JSON.stringify({ numeros: [...numeros], visto: ahora })); } catch { /* sin almacenamiento */ }
  }).catch(() => { if (ahora >= a.visto) a.falla = true; }).then(() => { // una vieja que falla tarde no tapa a la que sí llegó
    if (a.va === va) a.va = null;
    a.version++;
    for (const f of oyentes) f(salieron);
  });
  return va;
}

// true o false según la última lista; null si no se sabe (no contestó, está vieja o es de antes de «desde»). Con «desde»
// (el PR ya existía a esa hora), no salir en una lista posterior es definitivo, aunque después GitHub no conteste.
export function enLista(n, desde = 0) {
  if (!A) return null;
  if (A.unidos.has(n)) return false;
  if (!A.numeros) return null;
  if (A.falla || A.reloj() - A.visto > VIEJA) return desde && !A.numeros.has(n) && desde + DESFASE <= A.visto ? false : null;
  if (A.numeros.has(n)) return true;
  return desde - DESFASE > A.visto ? null : false;
}
// "abierto" | "no" (ya se unió o se cerró) | "nosabe". De paso pide la lista si hace falta.
export function comoEsta(n, desde = 0) {
  if (!A) return "abierto";
  pedirAbiertos({ desde });
  const x = enLista(n, desde);
  return x === null ? "nosabe" : x ? "abierto" : "no";
}
// ¿Se le muestra como pendiente? Sin comprobar, solo si la última lista lo traía abierto o si es posterior a ella. Sin
// ninguna lista todavía (recién cargada) no se sabe nada: listar cada PR de la semana llenaba «Te toca» de ya unidos.
export function puedeFaltarUnir(n, desde = 0) {
  const esta = comoEsta(n, desde);
  return esta === "nosabe" ? !!A.numeros && (A.numeros.has(n) || desde + DESFASE > A.visto) : esta === "abierto";
}
// Martita avisó que lo unió: vale más que la lista.
export function darPorUnido(n) { A?.unidos.add(n); }
// Lo que GitHub dijo antes de un PR, al día con la lista: «abierto» solo si la lista lo confirma.
export const segunLista = (prs) => new Map([...prs].map(([n, p]) => [n, p.estado === "abierto" && comoEsta(n) !== "abierto" ? { ...p, estado: undefined, viejo: true } : p]));
