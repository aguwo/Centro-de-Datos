// Paso 4 del gestor cómodo: escuchar en vez de preguntar. Recibe los avisos cortos de la base (Broadcast privado, SQL
// 0059) con el WebSocket de Node. Un aviso solo dice que hay algo: cada vuelta lee después como siempre, con la sesión de
// siempre. Sin el SQL, sin red o si se cae, `vivo()` es false y cada vuelta pregunta seguido, igual que antes.

// Para dormir hasta que pase el tiempo o alguien toque. Un toque mientras nadie duerme no se pierde.
export function despertador() {
  let tocado = false, soltar = null;
  return {
    tocar() { if (soltar) soltar(); else tocado = true; },
    esperar(ms) {
      if (tocado) { tocado = false; return Promise.resolve(true); }
      return new Promise((ok) => {
        const reloj = setTimeout(() => { soltar = null; ok(false); }, ms);
        soltar = () => { clearTimeout(reloj); soltar = null; ok(true); };
      });
    },
  };
}

// sesion(): { token, usuario } vigente. alAviso(dato): cada aviso, y { t: "unido" } o { t: "cortado" } al cambiar.
export function escucharAvisos({ url, llave, sesion, alAviso, Socket = globalThis.WebSocket, latido = 25_000, reintento = 5000, tope = 5 * 60_000, registrar = console.error }) {
  let ws = null, unido = false, reloj = 0, otra = 0, fallas = 0, cerrado = false, ref = 0, latidoSinRespuesta = null, dicho = "";
  const decir = (t) => { if (t !== dicho) registrar(`Tiempo real: ${t}`); dicho = t; };
  const soltar = () => {
    clearInterval(reloj);
    const viejo = ws;
    ws = null;
    latidoSinRespuesta = null;
    if (unido) { unido = false; alAviso({ t: "cortado" }); }
    try { viejo?.close(); } catch { /* ya estaba cerrado */ }
  };
  const reintentar = (por) => {
    soltar();
    if (cerrado) return;
    decir(`${por}. Mientras, pregunto seguido como antes.`);
    clearTimeout(otra);
    otra = setTimeout(conectar, Math.min(tope, reintento * 2 ** Math.min(fallas++, 10)));
  };
  async function conectar() {
    if (cerrado) return;
    let s;
    try { s = await sesion(); } catch (e) { return reintentar(`sin sesión (${String(e.message).slice(0, 100)})`); }
    if (cerrado) return; // lo cerraron mientras pedía la sesión
    const tema = `realtime:servidor:${s.usuario}`;
    let token = s.token, union = null, este;
    try { este = ws = new Socket(`${url.replace(/^http/, "ws")}/realtime/v1/websocket?apikey=${llave}&vsn=1.0.0`); }
    catch (e) { return reintentar(`no pude conectar (${String(e.message).slice(0, 100)})`); }
    const mandar = (topic, event, payload) => { const n = String(++ref); este.send(JSON.stringify({ topic, event, payload, ref: n })); return n; };
    este.onopen = () => {
      if (este !== ws) return;
      union = mandar(tema, "phx_join", { config: { broadcast: { ack: false, self: false }, presence: { enabled: false }, private: true }, access_token: token });
    };
    este.onerror = () => { if (este === ws) reintentar("se cortó la conexión"); };
    este.onclose = () => { if (este === ws) reintentar("se cerró la conexión"); };
    este.onmessage = ({ data }) => {
      if (este !== ws) return;
      let m;
      try { m = JSON.parse(data); } catch { return; }
      if (m.topic === "phoenix") { if (m.ref === latidoSinRespuesta) latidoSinRespuesta = null; return; }
      if (m.topic !== tema) return;
      if (m.event === "phx_reply" && m.ref === union) {
        if (m.payload?.status !== "ok") return reintentar("la base no dejó escuchar (¿falta el SQL 0059?)");
        unido = true;
        fallas = 0;
        if (dicho) decir("volvió a escuchar.");
        dicho = "";
        alAviso({ t: "unido" });
      } else if (m.event === "broadcast") alAviso(m.payload?.payload ?? {});
      else if (m.event === "phx_error" || m.event === "phx_close") reintentar("la base cerró el canal");
      else if (m.event === "system" && m.payload?.status === "error") reintentar("la base cortó el aviso");
    };
    // El latido mantiene viva la conexión; si el anterior quedó sin respuesta, está muerta. De paso se renueva la llave.
    clearInterval(reloj);
    reloj = setInterval(async () => {
      if (este !== ws) return;
      if (!unido || latidoSinRespuesta) return reintentar("no responde");
      latidoSinRespuesta = mandar("phoenix", "heartbeat", {});
      const nueva = await sesion().catch(() => null);
      if (nueva && nueva.token !== token && este === ws) { token = nueva.token; mandar(tema, "access_token", { access_token: token }); }
    }, latido);
  }
  conectar();
  return { vivo: () => unido, cerrar() { cerrado = true; clearTimeout(otra); soltar(); } };
}
