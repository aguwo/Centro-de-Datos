// Paso 145: tu asistente personal, con su nombre y su logo. Lo eliges la primera vez que entras (bienvenida.js) y
// lo cambias en Ajustes → «Tu asistente». Sale en la barra (el botón que abre su cajón) y arriba de ese cajón.
// Se guarda en la tabla preferencias (paso 53), clave «asistente»: { nombre, logo }. No hace falta SQL nuevo.
//   LOGOS                 los logos: dibujos SVG propios, animados con CSS (estilos.css, «Paso 145»)
//   logoDe(id, vivo)      el dibujo de un logo; vivo = se mueve siempre (si no, solo con avisos o pensando)
//                         El de Martita, además, sigue al mouse, pestañea y tiene emociones (ojo.js).
//   asistente()           { nombre, logo } que se muestra ahora
//   yaElegido()           true si esta cuenta ya eligió el suyo, false si no, null si todavía no se sabe
//   guardarAsistente(x)   lo guarda y avisa a la web con el evento «asistente»
//   elegirAsistente(v, alCambiar)  el nombre + la grilla de logos + una vista previa (la bienvenida y Ajustes)
// Martita es premium: su ojo se ve en la grilla, con candado, pero no se puede elegir. Solo la cuenta dueña del
// servidor la tiene (sesion.dueno, paso 143), y para ella es lo de siempre si no eligió otra cosa.
import { db, el, sesion } from "./base.js";
import { icono } from "./dibujos.js";
import { despertarOjos } from "./ojo.js";

const SVG = "http://www.w3.org/2000/svg";
const punto = (cx, cy, r, extra = "") => `<circle ${extra} cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${r}"/>`;
const alRededor = (n, radio, r, clase) => Array.from({ length: n }, (_, i) => {
  const a = (i * 2 * Math.PI) / n - Math.PI / 2;
  return punto(12 + radio * Math.cos(a), 12 + radio * Math.sin(a), r, `class="${clase}" style="--i:${i}"`);
}).join("");

// La luna: el arco grande de un círculo menos el de otro corrido hacia arriba a la derecha.
function luna() {
  const [x1, y1, r1, x2, y2, r2] = [11, 13, 8.5, 15.5, 9, 7];
  const d = Math.hypot(x2 - x1, y2 - y1), a = (r1 * r1 - r2 * r2 + d * d) / (2 * d), h = Math.sqrt(r1 * r1 - a * a);
  const mx = x1 + (a * (x2 - x1)) / d, my = y1 + (a * (y2 - y1)) / d;
  const p = [mx + (h * (y2 - y1)) / d, my - (h * (x2 - x1)) / d], q = [mx - (h * (y2 - y1)) / d, my + (h * (x2 - x1)) / d];
  const f = (n) => n.toFixed(2);
  return `<path class="cara" d="M${f(p[0])} ${f(p[1])}A${r1} ${r1} 0 1 0 ${f(q[0])} ${f(q[1])}A${r2} ${r2} 0 0 1 ${f(p[0])} ${f(p[1])}Z"/>`;
}

export const LOGOS = {
  // El ojo de Martita: el iris de luces que gira y la pupila, que mira, pestañea y siente (ojo.js).
  // Capas de la pupila: mirada (hacia dónde mira) > animo (su emoción) > parpado (pestañear) > pupila (latir).
  martita: { nombre: "Martita", premium: true,
    svg: `<g class="iris">${alRededor(8, 8.3, 1.7, "luz")}</g>` +
      '<g class="mirada"><g class="animo"><g class="parpado"><circle class="pupila" cx="12" cy="12" r="3.6"/></g></g>' +
      '<path class="contenta" d="M9.2 13.6 12 10.6l2.8 3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></g>' },
  orbe: { nombre: "Orbe",
    svg: '<circle class="onda" cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" stroke-width="1"/>' +
      '<circle class="halo" cx="12" cy="12" r="8"/><circle class="nucleo" cx="12" cy="12" r="5"/>' },
  chispa: { nombre: "Chispa",
    svg: '<path class="grande" d="M10.5 3c.5 5 2.5 7 7.5 7.5-5 .5-7 2.5-7.5 7.5-.5-5-2.5-7-7.5-7.5 5-.5 7-2.5 7.5-7.5z" transform="translate(0 2)"/>' +
      '<path class="chica" d="M18.5 2c.25 2 1 2.75 3 3-2 .25-2.75 1-3 3-.25-2-1-2.75-3-3 2-.25 2.75-1 3-3z"/>' },
  ondas: { nombre: "Ondas",
    svg: [[2, 7], [6.5, 4], [11, 2], [15.5, 5], [20, 8]].map(([x, y], i) =>
      `<rect class="barra" style="--i:${i}" x="${x}" y="${y}" width="2.6" height="${24 - 2 * y}" rx="1.3"/>`).join("") },
  atomo: { nombre: "Átomo",
    svg: '<g class="giro" fill="none" stroke="currentColor" stroke-width="1.3">' +
      [0, 60, 120].map((g) => `<ellipse cx="12" cy="12" rx="10.2" ry="4" transform="rotate(${g} 12 12)"/>`).join("") +
      '</g><circle class="nucleo" cx="12" cy="12" r="2.4"/><g class="giro rapido"><circle cx="22.2" cy="12" r="1.5"/></g>' },
  brote: { nombre: "Brote",
    svg: '<g class="tallo"><path d="M12 22v-9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M12 13C12 7.5 15.5 4 21 4c0 5.5-3.5 9-9 9z"/><path class="hoja-chica" d="M12 15.5C12 11.5 9.5 9 5 9c0 4 2.5 6.5 7 6.5z"/></g>' },
  robot: { nombre: "Robot",
    svg: '<path d="M12 6V3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle class="antena" cx="12" cy="2.6" r="1.6"/>' +
      '<rect x="3.5" y="6.5" width="17" height="14" rx="5" fill="none" stroke="currentColor" stroke-width="2"/>' +
      '<g class="ojos"><circle cx="9" cy="13.2" r="1.9"/><circle cx="15" cy="13.2" r="1.9"/></g>' },
  luna: { nombre: "Luna",
    svg: luna() + punto(16.5, 8, 1.1, 'class="brillo" style="--i:0"') + punto(20, 12, .8, 'class="brillo" style="--i:1"') + punto(13.5, 4.5, .7, 'class="brillo" style="--i:2"') },
  prisma: { nombre: "Prisma",
    svg: '<g class="giro lento"><path d="M12 2 21 7v10l-9 5-9-5V7z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path class="cara" d="M12 2 21 7l-9 5-9-5z" opacity=".55"/><path d="M12 12v10" stroke="currentColor" stroke-width="1.2"/></g>' },
};

export function logoDe(id, vivo = false) {
  const x = document.createElementNS(SVG, "svg");
  x.setAttribute("viewBox", "0 0 24 24");
  x.setAttribute("aria-hidden", "true");
  x.setAttribute("class", "icono logo-asistente" + (vivo ? " vivo" : ""));
  x.dataset.logo = LOGOS[id] ? id : "orbe";
  x.innerHTML = (LOGOS[id] ?? LOGOS.orbe).svg; // dibujos escritos aquí mismo: nada que venga de afuera
  if (x.dataset.logo === "martita") despertarOjos();
  return x;
}

// ---------- Lo elegido ----------
const DE_SIEMPRE = { nombre: "Tu asistente", logo: "orbe" };
const MARTITA = { nombre: "Martita", logo: "martita" };
export const MAX_NOMBRE = 24;
let elegido; // undefined: no se sabe todavía; null: no eligió; { nombre, logo }
export const puedePremium = () => sesion.dueno === true;
const limpio = (x) => {
  const nombre = typeof x?.nombre === "string" ? x.nombre.trim().slice(0, MAX_NOMBRE) : "";
  if (!nombre || !LOGOS[x?.logo]) return null;
  return { nombre, logo: LOGOS[x.logo].premium && !puedePremium() ? DE_SIEMPRE.logo : x.logo };
};
export const yaElegido = () => (elegido === undefined ? null : !!elegido);
export const asistente = () => limpio(elegido) ?? (sesion.dueno === false ? DE_SIEMPRE : MARTITA);
const avisarCambio = () => document.dispatchEvent(new Event("asistente"));

// Se pregunta a la base al entrar (main.js). Si falla, no se sabe (null) y no se muestra la bienvenida: mejor eso que
// pedirle elegir de nuevo a alguien que ya eligió.
export async function cargarAsistente() {
  const { data, error } = await db.from("preferencias").select("valor").eq("clave", "asistente").maybeSingle();
  if (error) { console.error(error); return null; }
  elegido = data?.valor ?? null;
  avisarCambio();
  return yaElegido();
}
export function olvidarAsistente() { elegido = undefined; avisarCambio(); }

export async function guardarAsistente(x) {
  const valor = limpio(x);
  if (!valor) return "Ponle un nombre";
  elegido = valor;
  avisarCambio();
  const { error } = await db.from("preferencias").upsert({ clave: "asistente", valor, actualizado: new Date().toISOString() }, { onConflict: "owner_id,clave" });
  return error ? `No pude guardarlo: ${error.message}` : null;
}
document.addEventListener("dueno", avisarCambio); // para la cuenta dueña cambia lo de siempre (Martita)

// ---------- Elegir ----------
const IDEAS = ["Nova", "Atlas", "Iris", "Kai", "Lumi", "Odín"];
// Dibuja en v el nombre, la grilla de logos y una vista previa grande. alCambiar({ nombre, logo }) en cada cambio.
// Devuelve { valor(), poner(x) }.
export function elegirAsistente(v, alCambiar = () => {}) {
  let actual = { ...asistente() };
  const previa = el("div", { className: "asis-previa", ariaHidden: "true" });
  const nombrePrevio = el("b", { className: "asis-previa-nombre" });
  const campo = el("input", { type: "text", maxLength: MAX_NOMBRE, className: "asis-nombre", placeholder: "Ej. Nova", ariaLabel: "Nombre de tu asistente",
    autocomplete: "off", spellcheck: false, oninput: () => cambiar({ nombre: campo.value }) });
  const ideas = el("div", { className: "asis-ideas" }, ...IDEAS.map((n) =>
    el("button", { type: "button", className: "pildora", textContent: n, onclick: () => { campo.value = n; cambiar({ nombre: n }); } })));
  const nota = el("p", { className: "asis-nota", hidden: true, ariaLive: "polite" });
  const grilla = el("div", { className: "asis-logos", role: "radiogroup", ariaLabel: "Logo de tu asistente" }, ...Object.entries(LOGOS).map(([id, l]) => {
    const bloqueado = l.premium && !puedePremium();
    const b = el("button", { type: "button", className: "asis-logo" + (bloqueado ? " bloqueado" : ""), role: "radio", title: bloqueado ? `${l.nombre} · Premium` : l.nombre,
      onclick: () => {
        if (!bloqueado) return cambiar({ logo: id });
        nota.hidden = false;
        nota.replaceChildren(icono("candado"), el("span", { textContent: `${l.nombre} es el asistente premium: su ojo es solo para el plan Premium. Por ahora elige otro; luego podrás cambiarlo en Ajustes.` }));
      } },
      logoDe(id, true), el("span", { textContent: l.nombre }),
      bloqueado ? el("i", { className: "asis-premium" }, icono("candado"), "Premium") : "");
    b.dataset.logo = id;
    if (bloqueado) b.ariaDisabled = "true";
    return b;
  }));

  function pintar() {
    previa.replaceChildren(logoDe(actual.logo, true), nombrePrevio);
    nombrePrevio.textContent = actual.nombre.trim() || "…";
    for (const b of grilla.children) b.ariaChecked = String(b.dataset.logo === actual.logo);
  }
  function cambiar(x) {
    actual = { ...actual, ...x };
    if (x.logo) nota.hidden = true;
    pintar();
    alCambiar(actual);
  }
  v.append(previa, el("label", { className: "asis-etiqueta" }, "¿Cómo se llama?", campo), ideas,
    el("p", { className: "asis-etiqueta", textContent: "Elige su logo" }), grilla, nota);
  campo.value = actual.nombre === DE_SIEMPRE.nombre ? "" : actual.nombre;
  if (!campo.value) actual.nombre = "";
  pintar();
  return { valor: () => ({ ...actual, nombre: actual.nombre.trim() }), campo,
    poner: (x) => { actual = { ...x }; campo.value = x.nombre; pintar(); } };
}

// La ventana de Ajustes (widgets.js): lo mismo, y se guarda solo (el nombre, un momento después de escribir).
export function tuAsistente(v) {
  v.classList.add("tu-asistente");
  const estado = el("p", { className: "asis-guardado", ariaLive: "polite" });
  let espera;
  const elegir = elegirAsistente(v, (x) => {
    clearTimeout(espera);
    estado.textContent = "";
    espera = setTimeout(async () => {
      if (!x.nombre.trim()) return (estado.textContent = "Ponle un nombre");
      const a = asistente();
      if (a.nombre === x.nombre.trim() && a.logo === x.logo && yaElegido()) return;
      estado.textContent = (await guardarAsistente(x)) ?? "✓ Guardado";
    }, 600);
  });
  v.append(estado);
  // Si cambió en otra parte (la bienvenida, otra pestaña al volver a entrar), se pone al día sin pisar lo que escribes.
  return () => { if (!v.contains(document.activeElement)) elegir.poner(asistente()); };
}
