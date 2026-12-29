// Paso 290: dibuja una tarjeta (tarjetas-datos.js dice qué lleva): título y estado, sesión, resumen, los detalles plegados
// y, si espera tu «sí», los botones. La usan el chat (también lo hablado) y la pestaña Encargos.
import { el } from "./base.js";
import { icono, iconoClaude } from "./dibujos.js";
import { textoReintentar, alRenovarse } from "./encargos-datos.js";
import { enlacePr } from "./github.js";
import { dibujo } from "./avance.js";
import { ESTADO } from "./estados.js";

const abiertos = new Set(); // los detalles que abriste: siguen abiertos aunque la tarjeta cambie de estado
export const olvidarTarjetas = () => abiertos.clear();

// clave: de quién es (para recordar lo abierto); bloques: cómo dibuja martita.js un texto con formato; enviar(texto, propuesta);
// reintentar(id): tocaste «Reintentar» en uno que no se pudo (paso 308); unir(n): pides la tarjeta para unir ese PR (paso 320).
export function dibujarTarjeta(t, { clave, bloques, enviar, reintentar, unir, ver, hora = "" }) {
  const x = el("div", { className: "tarjeta" },
    el("div", { className: "tarjeta-cabeza" }, icono(t.tipo === "comando" ? "base" : t.tipo === "pr" ? "red" : "chip"), el("b", { textContent: t.titulo })),
    el("div", { className: "tarjeta-datos" }, el("span", { className: "tarjeta-estado", textContent: t.nombre }),
      t.sesion ? el("span", { className: "tarjeta-sesion", textContent: t.sesion + (t.sigue ? " · sigue la anterior" : ""), title: "La sesión de Claude Code" }) : "",
      t.modelo ? el("span", { className: "tarjeta-sesion", textContent: t.modelo, title: "El modelo con que trabaja Claude Code" }) : "", hora),
    el("p", { textContent: t.resumen }));
  if (t.datos) x.append(el("dl", { className: "tarjeta-lista" }, ...t.datos.flatMap(([que, dice, ojo]) => [el("dt", { textContent: que }), el("dd", { className: ojo ? "ojo" : "", textContent: dice })])));
  // El nombre de la sesión de Claude Code es un código: en el gestor no va a la vista, sino con el encargo completo.
  for (const d of t.detalles) x.append(detalle(t.tipo === "encargo" && t.sesion && d.nombre === "Encargo completo" ? { ...d, sesion: t.sesion } : d, `${clave}:${d.nombre}`, bloques));
  if (t.subs) x.append(subsesiones(t, `${clave}:subs`));
  if (t.nota) x.append(el("small", { textContent: t.nota }));
  if (t.botones && enviar) {
    x.append(el("div", { className: "tarjeta-botones", role: "group", ariaLabel: "Tu respuesta" }, ...t.botones.map((b) =>
      el("button", { type: "button", className: b.peligro ? "principal" : "", textContent: b.texto, onclick: (ev) => { for (const y of ev.currentTarget.parentElement.children) y.disabled = true; enviar(b.manda, t.propuesta); } }))));
  }
  const deSesion = [
    t.reintentar && reintentar && botonReintentar(t, reintentar),
    t.enlace && el("a", { className: "tarjeta-claude", href: t.enlace, target: "_blank", rel: "noopener noreferrer", ariaLabel: "Abrir en Claude", title: "Abrir en Claude" }, iconoClaude(), el("span", { textContent: "Abrir en Claude" })),
    ...(unir ? t.porUnir ?? [] : []).map((n) => el("button", { type: "button", className: "principal", textContent: `Unir el PR #${n}`, onclick: (ev) => { const x = ev.currentTarget; x.disabled = true; setTimeout(() => { x.disabled = false; }, 5000); unir(n); } })), // si cancelas, se puede pedir de nuevo
    ...(t.sinComprobar ?? []).map((n) => el("button", { type: "button", disabled: true, textContent: `PR #${n}: sin comprobar` })),
    ver && t.tipo === "encargo" && t.sesion && el("button", { type: "button", className: "tarjeta-ver", onclick: () => ver(t.sesion) }, el("span", { className: "fuera-del-gestor", textContent: "Ver en el gestor" }), el("span", { className: "en-el-gestor", textContent: "Ver la sesión" })), // paso 328
    t.pr && el("a", { href: enlacePr(t.pr), target: "_blank", rel: "noopener noreferrer", textContent: "Ver en GitHub" }),
  ].filter(Boolean);
  if (deSesion.length) x.append(el("div", { className: "tarjeta-botones" }, ...deSesion));
  x.dataset.estado = t.estado;
  if (t.tipo === "encargo" && t.estado !== "espera") x.prepend(linea(t, x, `${clave}:linea`, unir && t.porUnir?.length ? "unir" : t.estado));
  x.style.setProperty("--c", `var(--${t.tono})`);
  return x;
}
// Paso 336: en el gestor el encargo ya se ve al medio, así que aquí va en una línea que se abre (fuera de él no se muestra).
function linea(t, tarjeta, clave, estado) { // con un PR por unir, la línea lo dice
  const b = el("button", { type: "button", className: "tarjeta-linea", title: t.titulo },
    el("b", { textContent: t.paso ? `Paso ${t.paso}` : t.titulo }), t.modelo ? el("span", { textContent: t.modelo }) : "", el("span", { className: "tarjeta-estado" }, ESTADO[estado] ? dibujo(ESTADO[estado].dibujo) : "", estado === "unir" ? ESTADO.unir.nombre : t.nombre), dibujo("baja"));
  const poner = (si) => { b.setAttribute("aria-expanded", String(si)); tarjeta.classList.toggle("abierta", si); };
  b.onclick = () => { const si = !abiertos.has(clave); if (si) abiertos.add(clave); else abiertos.delete(clave); poner(si); };
  poner(abiertos.has(clave));
  return b;
}
function botonReintentar(t, reintentar) {
  const x = el("button", { type: "button", className: "principal", disabled: t.pidiendo, textContent: t.pidiendo ? "Reintentando…" : textoReintentar(t.renueva, undefined, t.programado),
    onclick: () => { x.disabled = true; reintentar(t.reintentar, t); } });
  if (!t.pidiendo) alRenovarse(x, t.renueva, t.programado);
  return x;
}
function detalle(d, clave, bloques) {
  const cuerpo = el("div", { className: "tarjeta-cuerpo" });
  if (d.codigo) cuerpo.append(el("pre", {}, el("code", { textContent: d.codigo })));
  else if (d.formato) cuerpo.append(...bloques(d.texto));
  else cuerpo.append(el("p", { textContent: d.texto })); // el encargo, tal cual se manda
  if (d.sesion) cuerpo.append(el("small", { className: "tarjeta-codigo", textContent: `Sesión: ${d.sesion}` }));
  return d.fijo ? cuerpo : plegado(d.nombre, clave, cuerpo);
}
// Los subagentes que abrió Claude Code en esa sesión, del más nuevo al más viejo.
function subsesiones(t, clave) {
  return plegado(`Subagentes (${t.cuantas})`, clave, el("div", { className: "tarjeta-cuerpo" }, el("ul", { className: "tarjeta-subs" }, ...t.subs.map((s) => {
    const li = el("li", {}, el("b", { textContent: s.nombre }), el("small", {}, el("span", { className: "tarjeta-estado", textContent: s.nombreEstado }), ` ${[s.tipo, s.hora].filter(Boolean).join(" · ")}`));
    li.style.setProperty("--c", `var(--${s.tono})`);
    return li;
  })), t.cuantas > t.subs.length ? el("p", { textContent: `Se ven las ${t.subs.length} más nuevas.` }) : ""));
}
function plegado(nombre, clave, cuerpo) {
  const x = el("details", { open: abiertos.has(clave) }, el("summary", { textContent: nombre }), cuerpo);
  x.ontoggle = () => { 
    if (!x.open) return abiertos.delete(clave);
    if (!abiertos.has(clave)) x.closest(".tarjeta")?.scrollIntoView({ block: "nearest" }); // recién abierto: que se vea entero, con sus botones
    abiertos.add(clave);
  };
  return x;
}
