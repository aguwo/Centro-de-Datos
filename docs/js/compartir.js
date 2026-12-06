// Paso 156: proyectos compartidos (SQL 0039). Un proyecto tuyo se comparte con otras cuentas por su @usuario:
//   editor  crea, cambia, mueve dentro del proyecto y borra (menos el proyecto mismo)
//   lector  solo mira
// Lo que se crea dentro queda en el centro de datos del dueño. La base hace cumplir todo (seguridad por fila y las
// funciones invitar, responder_invitacion, quitar_miembro): aquí solo se dibuja.
//   botonCompartir(n)  el botón de la cabecera del proyecto: «Compartir», «Compartido · 2» o «Editor · de Ana»
//   abrirCompartir(p)  la ventana: quiénes están, invitar (el dueño), cambiar roles, quitar o salir
//   invitaciones()     las invitaciones que esperan tu respuesta (arriba de la galería de Proyectos)
//   asignar(n)         a quién le toca una tarea o evento de un proyecto compartido (en su ficha)
// Las fotos son solo de Google (la base no acepta otras) y se piden sin decir desde dónde (no-referrer).
import { db, el, datos, flotante, avisar, avisarError, recargar, rolEn, nombreDe, irA } from "./base.js";
import { cambiar } from "./acciones.js";

const ROLES = [["editor", "Editor: crea y cambia"], ["lector", "Lector: solo mira"]];
const NOMBRE_ROL = { dueño: "Dueño", editor: "Editor", lector: "Lector" };

// El proyecto compartido donde está n (él mismo si es el proyecto), si lo ves.
const raizDe = (n) => datos.nodo.get(n?.compartido_en) ?? null;
const aceptados = (p) => (datos.miembros.get(p.id) ?? []).filter((m) => m.aceptado).length;

// El botón para la cabecera de un proyecto. Nada si no se puede compartir (un subproyecto de uno compartido:
// se comparte todo desde el de arriba, y el botón de ese lo dice).
export function botonCompartir(n) {
  const rol = rolEn(n), raiz = raizDe(n);
  if (raiz && raiz.id !== n.id) return el("button", { textContent: "En «" + raiz.titulo + "», compartido", onclick: () => abrirCompartir(raiz) });
  if (rol === "dueño") {
    const k = n.compartido_en ? aceptados(n) : 0;
    return el("button", { textContent: n.compartido_en ? (k ? `Compartido · ${k} ${k === 1 ? "persona" : "personas"}` : "Compartido · esperando") : "Compartir",
      onclick: () => abrirCompartir(n) });
  }
  return el("button", { textContent: `${NOMBRE_ROL[rol] ?? "Invitado"} · de ${nombreDe(n.owner_id)}`, onclick: () => abrirCompartir(n) });
}

export function abrirCompartir(p) {
  const esDueno = rolEn(p) === "dueño";
  const lista = el("ul", { className: "miembros" });
  const usuario = el("input", { placeholder: "@usuario", ariaLabel: "Usuario a invitar", autocomplete: "off", spellcheck: false });
  const rol = el("select", { ariaLabel: "Rol" }, ...ROLES.map(([v, t]) => el("option", { value: v, textContent: t })));
  const invitar = el("form", { className: "invitar", onsubmit: async (e) => {
    e.preventDefault();
    const u = usuario.value.trim().replace(/^@/, "").toLowerCase();
    if (!u) return usuario.focus();
    const { error } = await db.rpc("invitar", { p_proyecto: p.id, p_usuario: u, p_rol: rol.value });
    if (error) return avisarError(error.message);
    usuario.value = "";
    avisar(`Invitaste a @${u}: entra cuando acepte.`);
    dibujar();
  } }, usuario, rol, el("button", { className: "principal", textContent: "Invitar" }));
  const explicacion = el("p", { className: "explicacion", textContent: esDueno
    ? "Se invita por el @usuario exacto (cada uno lo elige en Ajustes → Tu cuenta). Lo que creen aquí queda en tu centro de datos; " +
      "si alguien sale, lo que hizo se queda. Las IA conectadas de cada miembro (y Martita) también ven el proyecto."
    : "Este proyecto es de " + nombreDe(p.owner_id) + ". Lo que creas aquí queda en su centro de datos." });
  const d = flotante("Compartir «" + p.titulo + "»", explicacion, esDueno ? invitar : "", lista);
  d.classList.add("compartir");
  dibujar();

  async function dibujar() {
    const { data, error } = await db.rpc("miembros_de", { p_proyecto: p.id });
    if (error) return lista.replaceChildren(el("li", { className: "vacio", textContent: error.message }));
    // Sin miembros todavía, la función no contesta (aún no es compartido): sales tú solo.
    const filas = data.length ? data : [{ usuario_id: datos.yo, rol: "dueño", aceptado: true, ...datos.perfiles.get(datos.yo) }];
    lista.replaceChildren(...filas.map(fila));
    if (!datos.perfiles.get(datos.yo)) lista.append(el("li", { className: "vacio", textContent: "Todavía no tienes @usuario: créalo en Ajustes → Tu cuenta para que te puedan invitar." }));
  }

  function fila(m) {
    const yo = m.usuario_id === datos.yo, deDueno = m.rol === "dueño";
    const cara = m.foto ? el("img", { className: "cara", src: m.foto, alt: "", referrerPolicy: "no-referrer" })
      : el("span", { className: "cara", textContent: (m.nombre || m.usuario || "?").slice(0, 1).toUpperCase() });
    const quien = el("span", { className: "quien" },
      el("b", { textContent: (m.nombre || (m.usuario ? "@" + m.usuario : "Sin perfil")) + (yo ? " (tú)" : "") }),
      el("small", { textContent: [m.usuario && "@" + m.usuario, !m.aceptado && "invitado, sin responder"].filter(Boolean).join(" · ") }));
    let papel;
    if (esDueno && !deDueno && m.usuario) {
      papel = el("select", { ariaLabel: "Rol de " + (m.nombre || m.usuario), onchange: async () => {
        const { error } = await db.rpc("invitar", { p_proyecto: p.id, p_usuario: m.usuario, p_rol: papel.value });
        if (error) { avisarError(error.message); papel.value = m.rol; }
      } }, ...ROLES.map(([v]) => el("option", { value: v, textContent: NOMBRE_ROL[v] })));
      papel.value = m.rol;
    } else papel = el("span", { className: "chip", textContent: NOMBRE_ROL[m.rol] });
    const puedeSacar = !deDueno && (esDueno || yo);
    const sacar = puedeSacar ? el("button", { className: "chico", textContent: yo ? "Salir" : "Quitar", onclick: async () => {
      if (yo && !confirm(`¿Salir de «${p.titulo}»? Dejarás de verlo; lo que hiciste se queda.`)) return;
      const { error } = await db.rpc("quitar_miembro", { p_proyecto: p.id, p_usuario: m.usuario_id });
      if (error) return avisarError(error.message);
      if (yo) { d.close(); irA("proyectos", { caja: null }); recargar(); } else dibujar();
    } }) : "";
    return el("li", {}, cara, quien, papel, sacar);
  }
}

// Las invitaciones pendientes, para arriba de la galería (nada si no hay).
export function invitaciones() {
  if (!datos.invitaciones.length) return "";
  return el("section", { className: "invitaciones vidrio ventana" }, el("h3", { textContent: "Te invitaron" }),
    ...datos.invitaciones.map((i) => el("div", { className: "invitacion" },
      el("span", {}, el("b", { textContent: i.titulo }),
        el("small", { textContent: `${i.de_nombre || (i.de_usuario ? "@" + i.de_usuario : "Alguien")} te invita como ${i.rol === "editor" ? "editor (crear y cambiar)" : "lector (solo mirar)"}` })),
      el("button", { className: "principal", textContent: "Aceptar", onclick: () => responder(i, true) }),
      el("button", { textContent: "Rechazar", onclick: () => responder(i, false) }))));
}
async function responder(i, aceptar) {
  const { error } = await db.rpc("responder_invitacion", { p_proyecto: i.proyecto_id, p_aceptar: aceptar });
  if (error) return avisarError(error.message);
  avisar(aceptar ? `Entraste a «${i.titulo}».` : "Invitación rechazada.");
  await recargar();
  if (aceptar) irA("proyectos", { caja: i.proyecto_id });
}

// Avisa una vez por invitación nueva, estés donde estés.
const avisadas = new Set();
document.addEventListener("datos", () => {
  const nueva = datos.invitaciones.find((i) => !avisadas.has(i.proyecto_id));
  for (const i of datos.invitaciones) avisadas.add(i.proyecto_id);
  if (nueva) avisar(`${nueva.de_nombre || "Alguien"} te invitó a «${nueva.titulo}»`, { texto: "Ver", hacer: () => irA("proyectos", { caja: null }) });
});

// A quién le toca: para la ficha de una tarea o evento dentro de un proyecto compartido (nada si no lo es).
export function asignar(n) {
  const raiz = raizDe(n);
  if (!raiz || !["tarea", "evento"].includes(n.tipos.clave)) return "";
  const gente = [raiz.owner_id, ...(datos.miembros.get(raiz.id) ?? []).filter((m) => m.aceptado && m.rol === "editor").map((m) => m.usuario_id)];
  const s = el("select", { ariaLabel: "Asignada a", disabled: rolEn(n) === "lector",
    onchange: () => cambiar(n, { asignado_a: s.value || null }) },
  el("option", { value: "", textContent: "Nadie todavía" }),
  ...gente.map((id) => el("option", { value: id, textContent: nombreDe(id) + (id === datos.yo ? " (tú)" : "") })));
  s.value = n.asignado_a ?? "";
  return el("label", { className: "asignada" }, el("span", { textContent: "Le toca a" }), s,
    el("small", { className: "vacio", textContent: "Sale en el Hoy y el calendario de quien la tiene." }));
}
