// Paso 363: medir el gestor. Junta solo números (medir-datos.js) en este navegador y los sube de a poco (SQL 0058).
// Solo para la cuenta dueña del servidor. Sin el SQL, quedan aquí y se ven igual. Nada de esto relee tus datos.
import { db, sesion } from "./base.js";
import { VERSION } from "./version.js";
import { sumar, juntar, clave, demoras, empezar, seguir } from "./medir-datos.js";

const CADA_GUARDADO = 10_000, CADA_ENVIO = 15 * 60e3, ENTRE_ESCONDIDAS = 5 * 60e3, EN_USO = 60_000;
const SIN_TABLA = ["42P01", "PGRST205"];

export const aparato = () => (matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 700 ? "celular" : "pc");
const M = { yo: null, pendientes: new Map(), sinTabla: false, ultimoEnvio: Date.now(), ultimoToque: Date.now(), tic: Date.now(), reloj: 0,
  cola: [], llaves: [], ocupado: false, probando: false, clics: [], eventos: new Map(), pedidos: new Set(), episodio: null, oculta: document.hidden, escondidaAlguna: document.hidden };
const CON_EVENTOS = !!globalThis.PerformanceObserver?.supportedEntryTypes?.includes("event"); // sin esto, todo clic parecería instantáneo
const enUso = () => !document.hidden && Date.now() - M.ultimoToque < EN_USO;
const dia = () => new Date().toLocaleDateString("sv-SE");

export function medir(metrica, dato) {
  if (!M.yo) return;
  const f = { dia: dia(), version: VERSION, aparato: aparato(), metrica }, k = clave(f);
  const x = sumar(M.pendientes.get(k), metrica, dato);
  if (x) M.pendientes.set(k, x);
}

// ---------- Guardar en este navegador ----------
const LLAVE = () => `medir:${M.yo}`;
const leer = () => {
  try { const g = JSON.parse(localStorage.getItem(LLAVE())); if (g?.filas) return g; } catch { /* roto: se parte de nuevo */ }
  return { equipo: crypto.randomUUID(), filas: {}, sucias: [] };
};
const escribir = (g) => { try { localStorage.setItem(LLAVE(), JSON.stringify(g)); return true; } catch { return false; } };
const conCandado = (f) => (navigator.locks ? navigator.locks.request("medir", f) : f()); // dos pestañas no se pisan
function volcar(g) {
  for (const [k, x] of M.pendientes) {
    g.filas[k] = juntar(g.filas[k], x);
    if (!g.sucias.includes(k)) g.sucias.push(k);
  }
  M.pendientes.clear();
}
export const guardar = () => (M.yo ? conCandado(() => { if (!M.pendientes.size) return; const g = leer(); volcar(g); escribir(g); }) : Promise.resolve());
const filaDe = (equipo, k, x) => { const [d, version, ap, metrica] = k.split("|"); return { equipo, dia: d, version, aparato: ap, metrica, n: x.n, suma: x.suma, tramos: x.tramos }; };

// Sube de una vez el total de lo que cambió (no la diferencia: si se reintenta, no se cuenta dos veces).
export async function enviar() {
  if (!M.yo || M.sinTabla) return;
  const yo = M.yo;
  await guardar();
  const g = leer(), van = g.sucias.filter((k) => g.filas[k]);
  if (!van.length) return;
  M.ultimoEnvio = Date.now();
  const filas = van.map((k) => filaDe(g.equipo, k, g.filas[k]));
  const { error } = await db.from("mediciones").upsert(filas, { onConflict: "owner_id,dia,version,aparato,equipo,metrica" });
  if (M.yo !== yo) return;
  if (error) { if (SIN_TABLA.includes(error.code)) M.sinTabla = true; return; }
  await conCandado(() => {
    const ahora = leer(), subidas = new Set(van.filter((k) => JSON.stringify(ahora.filas[k]) === JSON.stringify(g.filas[k])));
    ahora.sucias = ahora.sucias.filter((k) => !subidas.has(k));
    const corte = new Date(Date.now() - 90 * 864e5).toLocaleDateString("sv-SE");
    for (const k of Object.keys(ahora.filas)) if (k < corte && !ahora.sucias.includes(k)) delete ahora.filas[k];
    escribir(ahora);
  });
}
// Para la vista: lo de la base (todos tus aparatos) y, encima, lo de este que todavía no sube.
export async function traerMediciones() {
  cerrarAcciones(true);
  await enviar();
  const g = leer(), locales = Object.entries(g.filas).map(([k, x]) => filaDe(g.equipo, k, x));
  const desde = new Date(Date.now() - 90 * 864e5).toLocaleDateString("sv-SE"), de = [];
  for (let i = 0; i < 10; i++) {
    const { data, error } = await db.from("mediciones").select("equipo, dia, version, aparato, metrica, n, suma, tramos")
      .gte("dia", desde).order("dia").order("equipo").order("version").order("aparato").order("metrica").range(i * 1000, i * 1000 + 999);
    if (error) return { filas: locales, sinTabla: SIN_TABLA.includes(error.code), falla: !SIN_TABLA.includes(error.code) };
    de.push(...data);
    if (data.length < 1000) break;
  }
  const suyas = new Set(g.sucias), mias = new Set(locales.filter((f) => suyas.has(clave(f))).map((f) => `${f.equipo}|${clave(f)}`));
  return { filas: [...de.filter((f) => !mias.has(`${f.equipo}|${clave(f)}`)), ...locales.filter((f) => suyas.has(clave(f)))], sinTabla: false, falla: false };
}

// ---------- Clics y teclas ----------
// El navegador solo informa las que demoran 16 ms o más: cada clic se anota aparte y el que no aparece cuenta como rápido.
const donde = () => (document.getElementById("martita")?.classList.contains("gestor") ? "clic" : "clic_web");
function anotarAccion(tipo, e) { if (M.yo && CON_EVENTOS && e.isTrusted && !document.hidden) M.clics.push({ t: e.timeStamp, metrica: tipo === "tecla" ? "teclado" : donde(), ms: 0 }); }
function alMedirEventos(lista) {
  for (const x of lista.getEntries()) {
    if (!x.interactionId) continue;
    if (!M.yo) continue;
    const y = M.eventos.get(x.interactionId) ?? { t: x.startTime, ms: 0 };
    y.ms = Math.max(y.ms, x.duration);
    M.eventos.set(x.interactionId, y);
  }
}
function cerrarAcciones(todas = false) {
  const limite = performance.now() - (todas ? 0 : 3000);
  for (const [id, x] of M.eventos) {
    if (x.t > limite) continue;
    const c = M.clics.find((y) => Math.abs(y.t - x.t) < 800 && !y.visto);
    if (c) { c.ms = x.ms; c.visto = true; }
    M.eventos.delete(id);
  }
  M.clics = M.clics.filter((c) => {
    if (c.t > limite) return true;
    medir(c.metrica, { valor: c.ms });
    return false;
  });
}

// ---------- Lo que avisan las otras partes ----------
export function botonPedido(id) { if (!M.yo) return; M.pedidos.add(id); medir("boton", { suma: 0 }); }
export const botonFallo = () => medir("boton", { n: 0, suma: 1 });
export function botonResuelto(ok) { medir("boton", { suma: ok ? 0 : 1 }); }
export function respuestas(filas) {
  for (const f of filas) {
    const d = f.datos ?? {};
    if (f.responde_a && (d.unir_fallo || d.encargo_fallo || d.reintento_fallo) && M.pedidos.delete(f.responde_a)) botonFallo();
  }
}
export function mensajesVistos(previos, filas, desde) {
  for (const ms of demoras(previos, filas, desde, Date.now())) medir("mensaje", { valor: ms });
}
export const ocultaDesde = () => M.vueltaEn ?? 0;
export const midiendoPendiente = () => !!M.episodio;
const anotarResuelto = (r) => { medir("toques", { valor: r.toques }); medir("pantallas", { valor: r.pantallas }); };
function seguirPendiente(pantalla = M.episodio?.pantalla) {
  if (!M.episodio) return;
  const r = seguir(M.episodio, M.llaves, pantalla, Date.now(), M.ocupado);
  M.episodio = r.sigue;
  if (r.resuelto) anotarResuelto(r.resuelto);
}
export function pendientesAlDia(llaves, pantalla, ocupado) {
  if (!M.episodio) return;
  Object.assign(M, { llaves, ocupado });
  seguirPendiente(pantalla);
}
export const pantallaAhora = { dice: () => "" };
function alTocar(e) {
  if (!e.isTrusted) return;
  const b = e.target.closest?.("#martita button, #martita a");
  if (!b) return;
  const k = b.closest(".pendientes") && b.dataset.k;
  if (k) {
    if (b.textContent === "Descartar") { M.episodio = null; return; }
    const antes = M.episodio;
    M.episodio = empezar(antes, k.slice(k.indexOf(":") + 1), pantallaAhora.dice(), Date.now());
    if (antes && antes !== M.episodio && antes.fuera) anotarResuelto(antes.fuera); // el anterior ya había salido
  }
  if (M.episodio) M.episodio.toques++;
}

// ---------- El vidrio ----------
// Mueve algo detrás de los paneles y cuenta los cuadros con y sin desenfoque, en orden con-sin-sin-con. Siempre lo deja como estaba.
export async function probarVidrio(fase = 3000) {
  let cortada = document.hidden; // escondida, el navegador no pinta: la prueba no vale
  const cortar = () => { cortada ||= document.hidden; };
  document.addEventListener("visibilitychange", cortar);
  const fondo = document.createElement("div");
  fondo.className = "medir-fondo";
  document.body.append(fondo);
  M.probando = true;
  const total = { vidrio_con: [], vidrio_sin: [] };
  try {
    for (const k of ["vidrio_con", "vidrio_sin", "vidrio_sin", "vidrio_con"]) {
      document.documentElement.classList.toggle("sin-vidrio", k === "vidrio_sin");
      await new Promise((listo) => {
        let antes = null, inicio = null;
        const paso = (t) => {
          inicio ??= t;
          if (antes !== null && t - inicio > 300) total[k].push(t - antes);
          antes = t;
          fondo.style.transform = `translate3d(${Math.sin(t / 300) * 20}%, ${Math.cos(t / 400) * 20}%, 0)`;
          if (t - inicio < fase && !cortada) requestAnimationFrame(paso); else listo();
        };
        requestAnimationFrame(paso);
      });
      if (cortada) return false;
    }
    for (const [k, xs] of Object.entries(total)) for (const ms of xs) medir(k, { valor: ms });
    return true;
  } finally {
    document.removeEventListener("visibilitychange", cortar);
    M.probando = false;
    fondo.remove();
    document.documentElement.classList.remove("sin-vidrio");
  }
}

// ---------- Encender y apagar ----------
// Cuánto rato estuvo así: en uso, a la vista sin usar (reposo) o escondida. Van aparte porque escondida casi no consulta.
function contarTiempo(escondida) {
  const ahora = Date.now(), paso = ahora - M.tic;
  M.tic = ahora;
  // Con la pestaña escondida el navegador espacia los relojes; más de 70 s es que el equipo estaba dormido.
  if (paso > 0 && paso <= 70_000) medir(escondida ? "escondida" : enUso() ? "uso" : "reposo", { suma: paso / 1000 });
}
function tictac() {
  const ahora = Date.now();
  contarTiempo(document.hidden);
  cerrarAcciones();
  seguirPendiente();
  guardar().then(() => {
    // Solo si usaste la web desde el último envío: sin nadie usándola, medir no consulta nada (va con el próximo envío).
    if (ahora - M.ultimoEnvio >= CADA_ENVIO && M.ultimoToque > M.ultimoEnvio && leer().sucias.length) enviar();
  });
}
// Lo de la primera lectura llega antes de saber si la cuenta es la dueña: espera en una cola y se anota (o se bota) al saberlo.
function alSondear({ que, url, n, ms, motivo }, uso = enUso(), escondida = document.hidden) {
  if (!M.yo) { if (sesion.dueno !== false && M.cola.length < 500) M.cola.push([{ que, url, n, ms, motivo }, uso, escondida]); return; }
  if (que === "consulta" || que === "bytes") {
    const k = url.includes("/rest/v1/mediciones") ? "propio" : escondida ? "consulta_escondida" : uso ? "consulta_uso" : "consulta_reposo";
    medir(k, que === "consulta" ? {} : { n: 0, suma: n });
  } else if (que === "recarga") { if (uso) medir(`rec_${motivo}`, {}); }
  else if (que === "tiempo") medir(motivo, { valor: ms });
  else if (que === "error" && uso) medir("error", {});
}
document.addEventListener("sonda", (e) => alSondear(e.detail));
for (const tipo of ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"]) addEventListener(tipo, () => { M.ultimoToque = Date.now(); }, { capture: true, passive: true });
addEventListener("click", (e) => { if (e.detail) anotarAccion("clic", e); alTocar(e); }, true);
addEventListener("keydown", (e) => anotarAccion("tecla", e), true);
document.addEventListener("visibilitychange", () => {
  // Volver a la pestaña es usarla: lo que se relee al volver no es reposo.
  contarTiempo(!document.hidden); // lo que pasó hasta aquí fue en el estado anterior
  if (!document.hidden) { M.vueltaEn = M.ultimoToque = Date.now(); return; }
  M.escondidaAlguna = true;
  if (!M.yo) return;
  cerrarAcciones(true);
  if (Date.now() - M.ultimoEnvio >= ENTRE_ESCONDIDAS) enviar(); else guardar();
});
try {
  const soporta = PerformanceObserver.supportedEntryTypes;
  if (soporta.includes("event")) new PerformanceObserver(alMedirEventos).observe({ type: "event", durationThreshold: 16 });
  const largo = ["long-animation-frame", "longtask"].find((t) => soporta.includes(t));
  if (largo) new PerformanceObserver((l) => { for (const x of l.getEntries()) if (x.duration >= 100 && !M.probando && enUso()) medir("congelon", { suma: x.duration }); }).observe({ type: largo });
} catch { /* un navegador sin estas medidas: se mide lo demás */ }

document.addEventListener("dueno", async () => {
  clearInterval(M.reloj);
  if (!sesion.dueno) { Object.assign(M, { yo: null, episodio: null, clics: [], cola: [] }); M.pendientes.clear(); M.pedidos.clear(); M.eventos.clear(); return; }
  const { data } = await db.auth.getSession();
  M.yo = data.session?.user.id ?? null;
  M.tic = Date.now();
  for (const x of M.cola.splice(0)) alSondear(...x);
  M.reloj = setInterval(tictac, CADA_GUARDADO);
});
// Cuánto demoró la web en abrir: hasta que llegan tus datos la primera vez. No cuenta si la pestaña estuvo escondida.
document.addEventListener("intentado", () => {
  const ms = performance.now();
  if (M.escondidaAlguna) return;
  const anotar = (van) => { if (M.yo) medir("abrir", { valor: ms }); else if (van) setTimeout(() => anotar(van - 1), 500); };
  anotar(20); // el aviso de «eres el dueño» puede llegar después
}, { once: true });
