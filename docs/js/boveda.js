// Paso 285 (C3b): el apartado «Claves». Una lista de tus claves, cifradas en el navegador con tu contraseña maestra
// (boveda-cripto.js): a la base solo llega texto cifrado. La clave abierta vive SOLO en memoria (una variable de este
// módulo): nada en localStorage, sessionStorage ni IndexedDB. Se vuelve a bloquear sola a los 5 minutos sin tocar nada,
// al esconder la pestaña un buen rato, al cerrarla y al salir de la cuenta.
import { el, db, avisar, avisarError, ocupado } from "./base.js";
import { icono } from "./dibujos.js";
import { diasEntre, hoyTexto } from "./fechas.js";
import { abrir, ErrorBoveda, LARGO_MINIMO } from "./boveda-cripto.js";
import * as datosBoveda from "./boveda-datos.js";

export const BLOQUEO_MS = 5 * 60 * 1000; // sin tocar nada
export const LIMPIAR_PORTAPAPELES_MS = 30 * 1000;

let llave = null, fila = null, temporizador = null, redibujar = null, reiniciarWidget = null, vencimientos = [], escondida = null, venceLoPendiente = null;
let valorPendiente = null; // una clave que la web detectó en una nota (aviso-claves.js): pasa en memoria, no por ctx

/** Para los avisos de vencimiento: [{ id, nombre, vence }] (sin valores). Se lee al entrar y al guardar. */
export const vencimientosDeBoveda = () => vencimientos;
export async function leerVencimientos() {
  try { vencimientos = await datosBoveda.metadatos(db); } catch { vencimientos = []; }
}

/** aviso-claves.js entrega aquí la clave que encontró; el apartado la muestra en «Agregar». `alGuardar` quita la de la nota. */
// Si no se guarda en 60 s se olvida (no se queda en memoria). Con la bóveda abierta se redibuja para que aparezca el formulario.
export function entregarValor(valor, alGuardar) {
  valorPendiente = { valor, alGuardar };
  clearTimeout(venceLoPendiente);
  venceLoPendiente = setTimeout(() => { valorPendiente = null; }, 60000);
  if (llave) redibujar?.();
}
function olvidarPendiente() { valorPendiente = null; clearTimeout(venceLoPendiente); venceLoPendiente = null; }

function bloquear() {
  llave = null;
  olvidarPendiente();
  clearTimeout(temporizador);
  temporizador = null;
  redibujar?.();
}
function reiniciarBloqueo() {
  clearTimeout(temporizador);
  if (llave) temporizador = setTimeout(bloquear, BLOQUEO_MS);
}
/** Al salir de la cuenta: se olvida la clave abierta, la fila y lo que esperaba. */
export function olvidarBoveda() {
  llave = null; fila = null; vencimientos = [];
  olvidarPendiente(); clearTimeout(temporizador); temporizador = null; clearTimeout(escondida); escondida = null;
  reiniciarWidget?.(); // vacía lo que quedaba en pantalla (nombres, valores a la vista)
}
globalThis.addEventListener?.("pagehide", () => { llave = null; });
document.addEventListener("visibilitychange", () => { // pestaña escondida más de un minuto: se cierra
  if (document.hidden) { clearTimeout(escondida); escondida = setTimeout(() => { if (document.hidden) bloquear(); }, 60000); }
  else clearTimeout(escondida);
});

// Copia y, a los 30 s, limpia el portapapeles si todavía tiene lo mismo (si no se puede leer, lo vacía igual).
async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); } catch { return avisar("No se pudo copiar."); }
  avisar("Copiada. El portapapeles se limpia en 30 segundos.");
  setTimeout(async () => {
    try {
      let sigue = true;
      try { sigue = (await navigator.clipboard.readText()) === texto; } catch { /* sin permiso para leer: se vacía igual */ }
      if (sigue) await navigator.clipboard.writeText("");
    } catch { /* la pestaña perdió el foco: no se pudo, y no pasa nada más */ }
  }, LIMPIAR_PORTAPAPELES_MS);
}

const campoClave = (etiqueta, props = {}) => {
  const input = el("input", { type: "password", autocomplete: "off", spellcheck: false, ariaLabel: etiqueta, placeholder: etiqueta, ...props });
  return input;
};
// Un formulario abierto no se pierde si la página se redibuja entera (carcasa.js: dibujarApartado lo respeta).
const formulario = (props, ...hijos) => { const f = el("form", { className: "boveda-form", ...props }, ...hijos); f.dataset.conservar = ""; return f; };
const textoError = (e) => (e instanceof ErrorBoveda ? e.message : e?.message ?? String(e));

export function boveda(v) {
  v.classList.add("w-boveda");
  v.setAttribute("data-sin-claves", ""); // aquí se escriben claves a propósito: aviso-claves.js no las revisa
  let estado = "cargando"; // cargando | sin_tabla | sin_boveda | codigo | bloqueada | recuperar | lista | error
  let codigoNuevo = null, revelada = new Set(), editando = null, borrando = null, descifradas = new Map(), claves = [];
  const cuerpo = el("div", { className: "boveda-cuerpo" });
  v.append(cuerpo);
  v.addEventListener("click", reiniciarBloqueo);
  v.addEventListener("keydown", reiniciarBloqueo);

  reiniciarWidget = () => { claves = []; revelada.clear(); descifradas.clear(); editando = null; borrando = null; codigoNuevo = null; estado = "cargando"; if (v.isConnected) dibujar(); };
  // Al bloquear se olvida todo lo que estaba a la vista (valores descifrados, formularios abiertos).
  redibujar = () => {
    if (!v.isConnected) return;
    if (!llave && estado === "lista") { estado = "bloqueada"; revelada.clear(); descifradas.clear(); editando = null; borrando = null; }
    dibujar();
  };

  async function cargar() {
    try {
      const r = await datosBoveda.leerBoveda(db);
      fila = r.fila ?? null;
      estado = r.estado === "hay" ? (llave ? "lista" : "bloqueada") : r.estado;
      if (estado === "lista") claves = await datosBoveda.listar(db);
    } catch (e) { estado = "error"; cuerpo.dataset.error = e.message; }
    dibujar();
  }
  async function recargarClaves() {
    claves = await datosBoveda.listar(db);
    await leerVencimientos();
    dibujar();
  }

  const parrafo = (texto, clase = "vacio") => el("p", { className: clase, textContent: texto });
  const aviso = (texto) => el("p", { className: "boveda-aviso", role: "note", textContent: texto });
  const boton = (texto, onclick, clase = "") => el("button", { type: "button", className: clase, textContent: texto, onclick });

  function dibujar() {
    cuerpo.replaceChildren(...({
      cargando: () => [parrafo("Abriendo…")],
      error: () => [parrafo("No se pudo leer la bóveda: " + (cuerpo.dataset.error ?? "error"), "nada-seccion"), boton("Reintentar", cargar)],
      sin_tabla: () => [parrafo("La bóveda aún no está lista. Cuando el servidor termine de prepararla, vuelve a entrar aquí.")],
      sin_boveda: vistaCrear,
      codigo: vistaCodigo,
      bloqueada: vistaDesbloquear,
      recuperar: vistaRecuperar,
      lista: vistaLista,
    }[estado] ?? (() => []))());
    if (estado === "lista") reiniciarBloqueo();
  }

  // ----- Crear -----
  function vistaCrear() {
    const a = campoClave("Contraseña maestra", { autocomplete: "new-password", minLength: LARGO_MINIMO });
    const b = campoClave("Repite la contraseña", { autocomplete: "new-password" });
    const ok = el("button", { type: "submit", className: "principal", textContent: "Crear mi bóveda" });
    return [
      el("h3", { textContent: "Crea tu contraseña maestra" }),
      parrafo("Aquí guardas tus claves cifradas: solo tú puedes abrirlas, ni el Centro ni ninguna IA las ve."),
      aviso("Si pierdes esta contraseña y el código de recuperación, no hay forma de recuperar tus claves."),
      formulario({ onsubmit: (ev) => { ev.preventDefault(); ocupado(ok, async () => {
        if (a.value.length < LARGO_MINIMO) return avisar(`La contraseña necesita al menos ${LARGO_MINIMO} caracteres.`);
        if (a.value !== b.value) return avisar("Las dos contraseñas no son iguales.");
        try {
          const r = await datosBoveda.crear(db, a.value);
          fila = r.fila; llave = r.llave; codigoNuevo = r.codigo; claves = []; estado = "codigo"; dibujar();
        } catch (e) { avisarError("No se pudo crear la bóveda: " + textoError(e)); }
      }); } }, a, b, ok),
    ];
  }
  function vistaCodigo() {
    const visto = el("input", { type: "checkbox", id: "boveda-anotado" });
    const seguir = el("button", { type: "button", className: "principal", textContent: "Ya lo anoté", disabled: true, onclick: () => { codigoNuevo = null; estado = "lista"; recargarClaves(); } });
    visto.onchange = () => { seguir.disabled = !visto.checked; };
    return [
      el("h3", { textContent: "Tu código de recuperación" }),
      parrafo("Anótalo en un papel o en tu gestor de contraseñas. Sirve para entrar si olvidas la contraseña maestra. No se vuelve a mostrar."),
      el("p", { className: "boveda-codigo", textContent: codigoNuevo }),
      boton("Copiar código", () => copiar(codigoNuevo)),
      el("label", { className: "boveda-anotado" }, visto, el("span", { textContent: "Lo guardé en un lugar seguro" })),
      seguir,
    ];
  }

  // ----- Desbloquear / recuperar -----
  function vistaDesbloquear() {
    const a = campoClave("Contraseña maestra", { autocomplete: "current-password" });
    const ok = el("button", { type: "submit", className: "principal", textContent: "Desbloquear" });
    queueMicrotask(() => a.isConnected && a.focus({ preventScroll: true }));
    return [
      el("h3", {}, icono("candado"), "Tus claves están bloqueadas"),
      formulario({ onsubmit: (ev) => { ev.preventDefault(); ocupado(ok, async () => {
        try { llave = await abrir(fila, a.value); a.value = ""; estado = "lista"; await recargarClaves(); }
        catch (e) { a.value = ""; avisar(textoError(e)); }
      }); } }, a, ok),
      boton("Olvidé mi contraseña", () => { estado = "recuperar"; dibujar(); }, "boveda-enlace"),
    ];
  }
  function vistaRecuperar() {
    const c = el("input", { type: "text", autocomplete: "off", spellcheck: false, ariaLabel: "Código de recuperación", placeholder: "ABCD-EFGH-…" });
    const a = campoClave("Contraseña maestra nueva", { autocomplete: "new-password" });
    const ok = el("button", { type: "submit", className: "principal", textContent: "Recuperar" });
    return [
      el("h3", { textContent: "Recuperar con el código" }),
      parrafo("Escribe el código que anotaste y elige una contraseña nueva. Tus claves siguen como estaban."),
      formulario({ onsubmit: (ev) => { ev.preventDefault(); ocupado(ok, async () => {
        try {
          const r = await datosBoveda.recuperarConCodigo(db, fila, c.value, a.value);
          fila = r.fila; llave = r.llave; estado = "lista"; avisar("Listo: tu contraseña maestra nueva ya vale."); await recargarClaves();
        } catch (e) { avisar(textoError(e)); }
      }); } }, c, a, ok),
      boton("Volver", () => { estado = "bloqueada"; dibujar(); }, "boveda-enlace"),
    ];
  }

  // ----- Lista -----
  function vistaLista() {
    if (valorPendiente && !editando) editando = "nueva";
    const barra = el("div", { className: "boveda-barra" },
      boton("Agregar", () => { editando = "nueva"; dibujar(); }, "principal"),
      boton("Cambiar contraseña", () => { editando = "contrasena"; dibujar(); }),
      boton("Bloquear", () => { bloquear(); }));
    const partes = [barra];
    if (editando === "nueva") partes.push(formularioClave(null));
    if (editando === "contrasena") partes.push(formularioContrasena());
    if (!claves.length && editando !== "nueva") partes.push(parrafo("Todavía no guardas ninguna clave. Con «Agregar» guardas la primera."));
    const ul = el("ul", { className: "boveda-lista" }, ...claves.map(filaDeClave));
    partes.push(ul);
    return partes;
  }

  function filaDeClave(c) {
    if (editando === c.id) return el("li", { className: "boveda-fila" }, formularioClave(c));
    const valor = el("span", { className: "boveda-valor", textContent: revelada.has(c.id) ? (descifradas.get(c.id) ?? "…") : "••••••••••" });
    const dias = c.vence ? diasEntre(hoyTexto(), String(c.vence).slice(0, 10)) : null;
    const vence = c.vence ? el("span", { className: "boveda-vence" + (dias <= 14 ? " pronto" : ""), textContent: dias < 0 ? `Venció el ${c.vence}` : `Vence el ${c.vence}` }) : "";
    const abrirValor = async () => { if (!llave) { avisar("Está bloqueada: desbloquea otra vez."); return null; } try { return await datosBoveda.verValor(llave, c); } catch (e) { avisar(textoError(e)); return null; } };
    return el("li", { className: "boveda-fila" },
      el("div", { className: "boveda-datos" },
        el("strong", { textContent: c.nombre }),
        c.para_que ? el("span", { className: "boveda-paraque", textContent: c.para_que }) : "",
        vence, valor),
      el("div", { className: "boveda-acciones" },
        boton(revelada.has(c.id) ? "Ocultar" : "Ver", async () => {
          if (revelada.has(c.id)) { revelada.delete(c.id); descifradas.delete(c.id); return dibujar(); }
          const t = await abrirValor();
          if (t != null) { descifradas.set(c.id, t); revelada.add(c.id); dibujar(); }
        }),
        boton("Copiar", async () => { const t = await abrirValor(); if (t != null) copiar(t); }),
        boton("Editar", () => { editando = c.id; dibujar(); }),
        borrando === c.id
          ? el("span", { className: "boveda-confirma" }, boton("Sí, borrar", async () => {
            try { await datosBoveda.borrar(db, c.id); borrando = null; revelada.delete(c.id); descifradas.delete(c.id); await recargarClaves(); }
            catch (e) { avisarError("No se pudo borrar: " + textoError(e)); }
          }, "peligro"), boton("No", () => { borrando = null; dibujar(); }))
          : boton("Borrar", () => { borrando = c.id; dibujar(); })));
  }

  function formularioClave(c) {
    const pendiente = !c ? valorPendiente : null;
    const nombre = el("input", { type: "text", maxLength: 120, ariaLabel: "Nombre", placeholder: "Nombre (ej. Clave de la API)", value: c?.nombre ?? "" });
    const paraQue = el("input", { type: "text", maxLength: 500, ariaLabel: "Para qué sirve", placeholder: "Para qué sirve (opcional)", value: c?.para_que ?? "" });
    const valor = campoClave(c ? "Valor nuevo (vacío = no cambiarlo)" : "Valor", { value: pendiente?.valor ?? "", maxLength: datosBoveda.MAX_VALOR });
    const vence = el("input", { type: "date", ariaLabel: "Vence (opcional)", value: c?.vence ? String(c.vence).slice(0, 10) : "" });
    const ok = el("button", { type: "submit", className: "principal", textContent: "Guardar" });
    const cerrar = () => { editando = null; valorPendiente = null; dibujar(); };
    queueMicrotask(() => nombre.isConnected && nombre.focus({ preventScroll: true }));
    return formulario({ onsubmit: (ev) => { ev.preventDefault(); ocupado(ok, async () => {
      try {
        await datosBoveda.guardar(db, llave, { id: c?.id, nombre: nombre.value, para_que: paraQue.value, vence: vence.value || null, valor: c && !valor.value ? null : valor.value });
        const alGuardar = pendiente?.alGuardar;
        valorPendiente = null; editando = null;
        await recargarClaves();
        avisar("Guardada.");
        try { alGuardar?.(); } catch { /* la nota ya cambió: no pasa nada */ }
      } catch (e) { avisar(textoError(e)); }
    }); } },
    pendiente ? aviso("Encontramos esta clave en una nota. Ponle un nombre y guárdala: después la quitamos de la nota.") : "",
    nombre, paraQue, valor, el("label", { className: "boveda-vence-campo" }, el("span", { textContent: "Vence (opcional)" }), vence),
    el("div", { className: "botones" }, boton("Cancelar", cerrar), ok));
  }

  function formularioContrasena() {
    const actual = campoClave("Contraseña actual", { autocomplete: "current-password" });
    const nueva = campoClave("Contraseña nueva", { autocomplete: "new-password" });
    const ok = el("button", { type: "submit", className: "principal", textContent: "Cambiar" });
    return formulario({ onsubmit: (ev) => { ev.preventDefault(); ocupado(ok, async () => {
      try { fila = await datosBoveda.cambiarClave(db, fila, actual.value, nueva.value); editando = null; avisar("Contraseña cambiada."); dibujar(); }
      catch (e) { avisar(textoError(e)); }
    }); } }, aviso("Tu código de recuperación sigue valiendo."), actual, nueva,
    el("div", { className: "botones" }, boton("Cancelar", () => { editando = null; dibujar(); }), ok));
  }

  dibujar();
  cargar().then(leerVencimientos);
}
