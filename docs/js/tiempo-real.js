// Paso 4 del gestor cómodo: con el gestor abierto, la base avisa que algo cambió en las sesiones (Broadcast privado, SQL
// 0059) y cada parte lee solo lo suyo. El aviso es corto y no trae textos. Sin el SQL o si se corta, todo sigue
// preguntando como antes. Con la pestaña escondida más de un minuto se deja de escuchar; al volver se pone al día.
import { db } from "./base.js";
import { ESCONDIDA, esperaDe } from "./tiempo-real-datos.js";

const T = { quiero: false, canal: null, desde: 0, vez: 0, fallas: 0, otra: 0, corte: 0, escondida: 0, oyentes: [] };
export const escuchando = () => T.desde > 0;
export const vivoDesde = () => T.desde;
export const alAviso = (f) => T.oyentes.push(f);
const contar = (dato) => { for (const f of T.oyentes) f(dato); };

export function quererAvisos(si) {
  if (T.quiero === si) return;
  T.quiero = si;
  if (si) conectar();
  else { T.fallas = 0; soltar(); }
}
function soltar() {
  clearTimeout(T.otra);
  T.vez++;
  T.desde = 0;
  const viejo = T.canal;
  T.canal = null;
  return viejo ? db.removeChannel(viejo) : null;
}
async function conectar() {
  if (!T.quiero) return;
  await soltar(); // antes de crear otro: supabase-js reutiliza un canal con el mismo nombre
  const vez = ++T.vez;
  const usuario = (await db.auth.getSession()).data.session?.user.id;
  if (vez !== T.vez || !T.quiero || !usuario) return;
  await db.realtime.setAuth();
  if (vez !== T.vez) return;
  const canal = db.channel(`web:${usuario}`, { config: { private: true } });
  T.canal = canal;
  canal.on("broadcast", { event: "cambio" }, ({ payload }) => { if (vez === T.vez) contar(payload ?? {}); }).subscribe((estado) => {
    if (vez !== T.vez) return;
    if (estado === "SUBSCRIBED") {
      T.fallas = 0;
      T.desde = Date.now();
      return contar({ t: "unido" });
    }
    soltar();
    T.otra = setTimeout(conectar, esperaDe(T.fallas++));
  });
}
document.addEventListener("visibilitychange", () => {
  clearTimeout(T.corte);
  if (document.hidden) { T.escondida = Date.now(); T.corte = setTimeout(soltar, ESCONDIDA); return; }
  if (!T.quiero) return;
  // Un teléfono o un computador dormido congela los relojes: se mira cuánto pasó, no si alcanzó a cortar.
  if (!T.canal || Date.now() - T.escondida >= ESCONDIDA) { T.fallas = 0; conectar(); }
  else contar({ t: "unido" }); // fue un rato corto: igual se pone al día, por si algo se perdió
});
