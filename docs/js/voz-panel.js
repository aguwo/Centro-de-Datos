// Paso 286: el panel de voz en vivo, en el cajón de Martita (en lugar de donde escribes). Solo para la cuenta dueña.
// La conexión es directa al servidor por Tailscale (VOZ_URL, config.js) y entra con tu sesión; no se abre nada al
// cargar la web: solo al tocar el micrófono. Lo que se dice queda en el chat (lo guarda Martita).
import { db, el, $, sesion } from "./base.js";
import { VOZ_URL } from "../config.js";
import { icono } from "./dibujos.js";
import { crearVozVivo, rotulo } from "./voz-vivo.js";

let voz = null, audio = null, reloj = null, turno = 0;
const piezas = {};

function parlanteDe(ctx) {
  const fuentes = new Set();
  let cuando = 0;
  return {
    tocar(bytes, hz, alTerminar) {
      const pcm = new Int16Array(bytes, 0, bytes.byteLength >> 1);
      if (!pcm.length) return queueMicrotask(alTerminar);
      const b = ctx.createBuffer(1, pcm.length, hz), canal = b.getChannelData(0);
      for (let i = 0; i < pcm.length; i++) canal[i] = pcm[i] / 32768;
      const f = ctx.createBufferSource();
      f.buffer = b;
      f.connect(ctx.destination);
      f.onended = () => { fuentes.delete(f); alTerminar(); };
      fuentes.add(f);
      cuando = Math.max(cuando, ctx.currentTime + 0.03);
      f.start(cuando);
      cuando += b.duration;
    },
    parar() {
      cuando = 0;
      for (const f of fuentes) { f.onended = null; f.stop(); }
      fuentes.clear();
    },
  };
}

async function tokenVigente() {
  let { data: { session } } = await db.auth.getSession();
  if (session && session.expires_at * 1000 - Date.now() < 5 * 60e3) ({ data: { session } } = await db.auth.refreshSession());
  return session?.access_token;
}

function errorDeMicrofono(e) {
  if (e?.name === "NotAllowedError") return "No tengo permiso para el micrófono. Actívalo en el candado de la barra del navegador y prueba de nuevo.";
  if (e?.name === "NotFoundError") return "No encuentro un micrófono en este equipo.";
  return `No pude usar el micrófono: ${e?.message ?? e}`;
}

async function conectar(mio, opciones) {
  const token = await tokenVigente();
  if (mio !== turno) return;
  if (!token) return fallar("Tu sesión venció. Entra de nuevo.");
  // Primero se ve si se llega al servidor (y si el navegador pide permiso para la red local, se pide aquí).
  try { await fetch(VOZ_URL.replace(/^ws/, "http"), { mode: "no-cors", signal: AbortSignal.timeout(20_000) }); }
  catch { if (mio === turno) fallar("No llego al servidor. Revisa que Tailscale esté encendido en este equipo; si el navegador pregunta por la red local, permítelo."); return; }
  if (mio !== turno) return;
  const desde = Date.now();
  voz.conectar(token, (codigo, abrio, fase) => {
    // Venció el token: se entra con el nuevo (cada hora). Si se cortara recién abierta, no se insiste.
    if (codigo === 4001 && Date.now() - desde > 10_000) return conectar(mio, { despertar: fase !== "durmiendo" });
    fallar(codigo === 4000 ? "La voz se abrió en otro equipo o pestaña."
      : abrio ? "Se cortó la conexión con Martita." : "El servidor responde, pero Martita no me dejó entrar: puede estar apagada o no reconocer tu sesión.");
  }, opciones);
}

export async function empezarVoz() {
  if (voz) return;
  const mio = ++turno;
  // Los dos audios se crean dentro del toque: en el teléfono no se puede después.
  let ctx;
  try { ctx = new AudioContext(); ctx.resume(); } catch { return fallar("Este navegador no puede tocar audio."); }
  const a = audio = { ctx, micro: null };
  voz = crearVozVivo({
    abrirSocket: (token) => new WebSocket(VOZ_URL, ["martita", `sesion.${token}`]),
    parlante: parlanteDe(ctx), alCambiar: dibujar,
  });
  mostrar(true);
  dibujar({ ...voz.estado, fase: "conectando" });
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("este navegador no lo permite");
    const micro = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    if (mio !== turno) return micro.getTracks().forEach((t) => t.stop());
    a.micro = micro;
    await ctx.audioWorklet.addModule(new URL("voz-micro.js", import.meta.url));
    if (mio !== turno) return;
    const nodo = new AudioWorkletNode(ctx, "voz-micro", { numberOfOutputs: 0 });
    nodo.port.onmessage = (e) => voz?.trama(e.data);
    ctx.createMediaStreamSource(micro).connect(nodo);
    micro.getAudioTracks()[0].onended = () => { if (mio === turno) fallar("El micrófono se desconectó."); };
  } catch (e) { if (mio === turno) fallar(errorDeMicrofono(e)); return; }
  await conectar(mio);
}

function soltar() {
  turno++;
  clearInterval(reloj); reloj = null;
  voz?.cerrar(); voz = null;
  audio?.micro?.getTracks().forEach((t) => t.stop());
  audio?.ctx.close().catch(() => {});
  audio = null;
}
// Termina la conversación y suelta el micrófono.
export function terminarVoz() {
  soltar();
  mostrar(false);
}
// Algo salió mal: se suelta todo y el panel queda con la razón y «Reintentar».
function fallar(texto) {
  soltar();
  mostrar(true);
  dibujar({ fase: "cerrada", mudo: false, oi: "", dijo: "", encargo: null, problema: texto });
}

function mostrar(abierta) {
  $("chat-voz").hidden = !abierta;
  $("martita").classList.toggle("en-voz", abierta);
}

function dibujar(v) {
  const p = piezas, abierta = v.fase !== "cerrada";
  p.caja.dataset.fase = v.fase;
  p.caja.toggleAttribute("data-mudo", v.mudo);
  p.rotulo.textContent = rotulo(v);
  p.ayuda.textContent = v.fase === "durmiendo" ? "Toca «Hablar» para seguir." : "";
  p.oi.textContent = v.oi; p.oi.hidden = !v.oi;
  p.dijo.textContent = v.dijo; p.dijo.hidden = !v.dijo;
  p.problema.textContent = v.problema; p.problema.hidden = !v.problema;
  p.encargo.hidden = !v.encargo;
  if (v.encargo) { p.encargoTexto.textContent = v.encargo.texto; contar(); reloj ??= setInterval(contar, 500); }
  else { clearInterval(reloj); reloj = null; }
  p.mudo.hidden = p.cortar.hidden = !abierta || v.fase === "conectando";
  p.mudo.setAttribute("aria-pressed", String(v.mudo));
  p.mudo.replaceChildren(icono(v.mudo ? "microfono-no" : "microfono"), el("span", { textContent: v.mudo ? "Activar" : "Silenciar" }));
  p.hablar.hidden = v.fase !== "durmiendo";
  p.cortar.hidden ||= !["pensando", "hablando", "avisando"].includes(v.fase);
  p.reintentar.hidden = abierta;
  p.terminar.textContent = abierta ? "Terminar" : "Cerrar";
}
function contar() {
  const s = voz?.quedan() ?? 0;
  piezas.encargoTiempo.textContent = `${s} s`;
  if (!s) piezas.encargo.hidden = true;
}

function armar() {
  const boton = (texto, hacer, className = "") => el("button", { type: "button", className, textContent: texto, onclick: hacer });
  const p = piezas;
  p.caja = $("chat-voz");
  p.rotulo = el("b", { role: "status" });
  p.ayuda = el("small");
  p.oi = el("p", { className: "voz-oi" });
  p.dijo = el("p", { className: "voz-dijo" });
  p.problema = el("p", { className: "voz-problema", role: "alert" });
  p.encargoTexto = el("p");
  p.encargoTiempo = el("span", { ariaHidden: "true" });
  p.encargo = el("div", { className: "voz-encargo", role: "group", ariaLabel: "Encargo esperando tu sí", hidden: true },
    el("div", {}, el("b", { textContent: "Espera tu sí" }), p.encargoTiempo), p.encargoTexto,
    el("small", { textContent: "Claude Code tiene acceso completo al servidor. Di «sí» o «no»." }));
  p.mudo = boton("", () => voz?.silenciar());
  p.hablar = boton("Hablar", () => voz?.despertar(), "principal");
  p.cortar = boton("Cortar", () => voz?.cortar());
  p.reintentar = boton("Reintentar", () => { terminarVoz(); empezarVoz(); }, "principal");
  p.terminar = boton("Terminar", terminarVoz, "voz-terminar");
  p.caja.replaceChildren(
    el("div", { className: "voz-cabeza" }, el("span", { className: "voz-luz", ariaHidden: "true" }), p.rotulo, p.ayuda),
    p.oi, p.dijo, p.problema, p.encargo,
    el("div", { className: "voz-botones" }, p.mudo, p.hablar, p.cortar, p.reintentar, p.terminar));
}

export function iniciarVoz() {
  armar();
  const abrir = $("chat-voz-boton");
  abrir.replaceChildren(icono("microfono"));
  abrir.onclick = empezarVoz;
  const segunCuenta = () => { abrir.hidden = sesion.dueno !== true; if (abrir.hidden) terminarVoz(); };
  document.addEventListener("dueno", segunCuenta);
  segunCuenta();
  // Cerrar el cajón (o salir de la página) suelta el micrófono.
  const cajon = $("martita");
  new MutationObserver(() => { if (audio && !cajon.classList.contains("abierto")) terminarVoz(); }).observe(cajon, { attributeFilter: ["class"] });
  addEventListener("pagehide", terminarVoz);
}
