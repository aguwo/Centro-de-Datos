// Paso 286: la conversación en vivo con Martita, sin nada de pantalla (voz-panel.js la dibuja; tests/voz-vivo.test.mjs
// la prueba). El protocolo está arriba de vivo.mjs (repo martita/cerebro): aquí se manda el micrófono, se toca lo que
// llega y se avisa «reproducido» cuando DE VERDAD terminó de sonar (de eso depende que un «sí» a un encargo valga).
const SILENCIO = new ArrayBuffer(640); // una trama callada

// abrirSocket(token) → WebSocket; parlante = { tocar(bytes, hz, alTerminar), parar() }; alCambiar(estado) al cambiar algo.
export function crearVozVivo({ abrirSocket, parlante, version = "", alCambiar = () => {}, ahora = Date.now }) {
  const v = { fase: "cerrada", mudo: false, oi: "", dijo: "", encargo: null, problema: "", interrumpible: false };
  let quitaEco = false; // el micrófono descuenta lo que suena: se la puede interrumpir hablando
  let ws = null, hz = 22050, sonando = 0, finLlegado = false, botando = false, tanda = 0;
  const cambiar = (x) => { Object.assign(v, x); alCambiar(v); };
  const mandar = (o) => { if (ws?.readyState === 1) ws.send(JSON.stringify(o)); };
  const sueno = () => sonando > 0 || finLlegado;

  function revisarFin() {
    if (!finLlegado || sonando > 0) return;
    finLlegado = false;
    mandar({ tipo: "reproducido" });
  }
  function callar() {
    tanda++; sonando = 0; finLlegado = false;
    parlante.parar();
  }
  function trozo(bytes) {
    if (botando) return;
    const esta = tanda;
    sonando++;
    parlante.tocar(bytes, hz, () => { if (esta !== tanda) return; sonando--; revisarFin(); });
  }
  const MENSAJES = {
    estado(m) {
      if (botando) { if (m.estado !== "durmiendo") return; botando = false; return; } // ya pasó lo cortado
      cambiar({ fase: m.estado, problema: "" });
    },
    audio(m) { hz = m.frecuencia || 22050; finLlegado = false; },
    fin_audio() { finLlegado = true; revisarFin(); },
    // Le habló encima: se calla al tiro. No se avisa «reproducido»: el servidor ya lo está oyendo a él.
    cortar() { callar(); cambiar({ dijo: "", encargo: null }); },
    oi(m) { cambiar({ oi: m.texto, dijo: "" }); },
    dijo(m) { cambiar({ dijo: m.texto }); },
    encargo(m) { cambiar({ encargo: m.encargo ? { texto: m.encargo, unir: Number.isInteger(m.unir), hasta: ahora() + m.ms, vigencia: m.vigencia } : null }); },
    error(m) { cambiar({ problema: m.texto }); },
  };
  function alMensaje({ data }) {
    if (typeof data !== "string") return trozo(data);
    let m; try { m = JSON.parse(data); } catch { return; }
    if (botando && m.tipo !== "estado") return; // era de lo que cortaste
    MENSAJES[m.tipo]?.(m);
  }

  return {
    estado: v,
    // Abre la conexión; alCortarse(codigo, llegoAAbrir, faseEnQueEstaba) si se cierra sin que lo pidieras.
    // despertar: false al reconectar una sesión que estaba en pausa (no se pone a escuchar sola).
    conectar(token, alCortarse = () => {}, { despertar = true, interrumpible = quitaEco } = {}) {
      quitaEco = interrumpible;
      cambiar({ fase: "conectando", problema: "", interrumpible: quitaEco });
      const este = ws = abrirSocket(token);
      let abierto = false;
      este.binaryType = "arraybuffer";
      este.onopen = () => { abierto = true; mandar({ tipo: "interrumpible", si: quitaEco, version }); if (despertar) mandar({ tipo: "despertar" }); };
      este.onmessage = (e) => { if (este === ws) alMensaje(e); };
      este.onclose = (e) => {
        if (este !== ws) return;
        const antes = v.fase;
        ws = null; botando = false; callar();
        cambiar({ fase: "cerrada", encargo: null });
        alCortarse(e.code, abierto, antes);
      };
    },
    // Cada trama del micrófono. Mientras ella suena solo se manda si el micrófono quita el eco (si no, se oiría a sí misma);
    // en silencio van tramas calladas,
    // así una frase que quedó a medias termina igual.
    trama(b) {
      if (ws?.readyState !== 1 || (sueno() && !quitaEco)) return;
      ws.send(v.mudo ? SILENCIO : b);
    },
    silenciar(mudo = !v.mudo) { cambiar({ mudo }); },
    despertar() { mandar({ tipo: "despertar" }); },
    // Cortarla: se calla aquí y el servidor bota lo que venía, incluido un encargo que no alcanzaste a oír entero.
    cortar() {
      botando = true;
      callar();
      mandar({ tipo: "dormir" });
      mandar({ tipo: "despertar" });
      cambiar({ fase: "escuchando", dijo: "", encargo: null });
    },
    // Segundos que quedan para el «sí» (la cuenta parte cuando ella termina de leer el encargo).
    quedan: () => (v.encargo ? Math.max(0, Math.ceil(Math.min(v.encargo.vigencia, v.encargo.hasta - ahora()) / 1000)) : 0),
    cerrar() {
      const este = ws;
      ws = null; botando = false;
      callar();
      este?.close(1000);
      cambiar({ fase: "cerrada", mudo: false, oi: "", dijo: "", encargo: null, problema: "" });
    },
  };
}

// Paso 304: mientras ella habla, cómo callarla. Si no sale ninguna de las dos, la web abierta es una versión vieja.
export const ayudaDe = ({ fase, mudo, interrumpible }) => fase === "durmiendo" ? "Toca «Hablar» para seguir."
  : !["hablando", "avisando"].includes(fase) ? "" : interrumpible && !mudo ? "Háblale encima para interrumpirla." : "Toca «Cortar» para interrumpirla.";

// Lo que dice la pantalla en cada momento.
export function rotulo({ fase, mudo }) {
  if (mudo && ["escuchando", "oyendo", "durmiendo"].includes(fase)) return "Micrófono en silencio";
  return { conectando: "Conectando…", durmiendo: "En pausa", saludando: "Saludando", escuchando: "Te escucho", oyendo: "Te oigo…",
    pensando: "Pensando…", hablando: "Hablando", avisando: "Tiene algo que avisarte", cerrada: "Sin conexión" }[fase] ?? fase;
}
