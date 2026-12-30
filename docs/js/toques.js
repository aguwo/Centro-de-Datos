// Lo que pasa al tocar un botón que tarda (le pide algo a Martita, a GitHub o a la base):
//   - se nota al instante: el botón cambia y el navegador lo pinta ANTES de hacer el trabajo (web.dev, «Optimize INP»);
//   - el estado vive aquí, no en el botón: las listas se rehacen con cada dato nuevo y el botón nuevo nace como estaba;
//   - dos toques seguidos son uno;
//   - si falla, el mismo botón pasa a «Reintentar».
const vivos = new Map(); // clave → { fase: "va" | "fallo", dice, chat }
let respondiendo = false, cambios = 0, alCambiar = () => {};
export const versionDeToques = () => cambios; // para las firmas de lo que se dibuja
export const toqueDe = (k) => vivos.get(k) ?? null;
export const alCambiarToques = (f) => { alCambiar = f; };
const poner = (k, v) => { if (v) vivos.set(k, v); else vivos.delete(k); cambios++; };

// Deja pintar: espera el cuadro siguiente y recién entonces sigue. Con la pestaña escondida no hay cuadros: no se espera.
export const dejarPintar = () => new Promise((ok) => {
  if (typeof requestAnimationFrame !== "function" || document.hidden) return setTimeout(ok);
  requestAnimationFrame(() => setTimeout(ok));
});

// Para abrir algo que demora en dibujarse: quien llama marca antes lo tocado; hacer() va después de que eso se vea.
// De un mismo grupo vale el último toque: con dos seguidos, el primero ya no se dibuja.
const turnos = new Map();
export async function trasPintar(grupo, hacer) {
  const n = (turnos.get(grupo) ?? 0) + 1;
  turnos.set(grupo, n);
  await dejarPintar();
  if (turnos.get(grupo) === n) hacer();
}

// trabajo(): lo que se hace; si lanza, queda en «Reintentar»; si devuelve false, no había nada que hacer.
// chat: sigue «en eso» hasta que Martita conteste (estadoDelChat).
export async function tocar(k, { dice, trabajo, chat = false }, boton = null) {
  if (vivos.get(k)?.fase === "va") return;
  poner(k, { fase: "va", dice, chat });
  if (boton) vestir(boton, vivos.get(k));
  await dejarPintar();
  try {
    const hizo = await trabajo();
    if (!chat || hizo === false || !respondiendo) poner(k, null); else vivos.get(k).enviado = true;
  } catch { poner(k, { fase: "fallo", dice: "Reintentar" }); }
  alCambiar();
}
// ¿Está respondiendo Martita? Cuando ya no, se sueltan los que la esperaban (uno que todavía no sale se suelta al salir).
export function estadoDelChat(va) { respondiendo = va; if (!va) for (const [k, v] of vivos) if (v.enviado && v.fase === "va") poner(k, null); }
export function olvidarToques() { vivos.clear(); cambios++; }

function vestir(boton, v) {
  boton.disabled = v.fase === "va";
  if (v.fase === "va") boton.setAttribute("aria-busy", "true"); else boton.removeAttribute("aria-busy");
  boton.textContent = v.dice;
}
// Le pone a un botón lo que hace al tocarlo, y cómo está ahora mismo.
export function conToque(boton, k, o) {
  const v = toqueDe(k);
  if (v) vestir(boton, v);
  boton.onclick = () => { tocar(k, o, boton); };
  return boton;
}
