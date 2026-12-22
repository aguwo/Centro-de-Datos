// Paso 290: dibuja una tarjeta (tarjetas-datos.js dice qué lleva): título y estado, sesión, resumen, los detalles plegados
// y, si espera tu «sí», los botones. La usan el chat (también lo hablado) y la pestaña Encargos.
import { el } from "./base.js";
import { icono } from "./dibujos.js";

const abiertos = new Set(); // los detalles que abriste: siguen abiertos aunque la tarjeta cambie de estado
export const olvidarTarjetas = () => abiertos.clear();

// clave: de quién es (para recordar lo abierto); bloques: cómo dibuja martita.js un texto con formato; enviar(texto, propuesta).
export function dibujarTarjeta(t, { clave, bloques, enviar, hora = "" }) {
  const x = el("div", { className: "tarjeta" },
    el("div", { className: "tarjeta-cabeza" }, icono(t.tipo === "comando" ? "base" : "chip"), el("b", { textContent: t.titulo })),
    el("div", { className: "tarjeta-datos" }, el("span", { className: "tarjeta-estado", textContent: t.nombre }),
      t.sesion ? el("span", { className: "tarjeta-sesion", textContent: t.sesion + (t.sigue ? " · sigue la anterior" : ""), title: "La sesión de Claude Code" }) : "", hora),
    el("p", { textContent: t.resumen }));
  for (const d of t.detalles) x.append(detalle(d, `${clave}:${d.nombre}`, bloques));
  if (t.nota) x.append(el("small", { textContent: t.nota }));
  if (t.botones && enviar) {
    x.append(el("div", { className: "tarjeta-botones", role: "group", ariaLabel: "Tu respuesta" }, ...t.botones.map((b) =>
      el("button", { type: "button", className: b.peligro ? "principal" : "", textContent: b.texto, onclick: () => enviar(b.manda, t.propuesta) }))));
  }
  x.dataset.estado = t.estado;
  x.style.setProperty("--c", `var(--${t.tono})`);
  return x;
}
function detalle(d, clave, bloques) {
  const cuerpo = el("div", { className: "tarjeta-cuerpo" });
  if (d.codigo) cuerpo.append(el("pre", {}, el("code", { textContent: d.codigo })));
  else if (d.formato) cuerpo.append(...bloques(d.texto));
  else cuerpo.append(el("p", { textContent: d.texto })); // el encargo, tal cual se manda
  if (d.fijo) return cuerpo;
  const x = el("details", { open: abiertos.has(clave) }, el("summary", { textContent: d.nombre }), cuerpo);
  x.ontoggle = () => { 
    if (!x.open) return abiertos.delete(clave);
    if (!abiertos.has(clave)) x.closest(".tarjeta")?.scrollIntoView({ block: "nearest" }); // recién abierto: que se vea entero, con sus botones
    abiertos.add(clave);
  };
  return x;
}
