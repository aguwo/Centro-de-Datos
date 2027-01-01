// Punto de partida de la web: la sesión y qué se dibuja cuando llegan los datos.
// Cada parte vive en su archivo:
//   base.js      conexión a Supabase, atajos, los datos cargados y el tiempo real
//   carcasa.js   la barra, el dock y el cambio de apartado (no sabe de ningún apartado en particular)
//   escritorio.js el lienzo movible: junta los apartados que tienen "lugar"
//   apartados.js la lista de apartados: agregar uno = agregarlo ahí
//   widgets.js   las ventanas sueltas con que se arman los apartados (Hoy, Productividad...)
//   mapa.js      el mapa de cajas, la leyenda y los filtros
//   panel.js     el panel de un nodo y el formulario para crear o editar
//   nuevo.js     el botón "+ Nuevo": qué se crea según el apartado donde estás
//   calendario.js el cajón del calendario (día, semana, mes) y su editor de eventos
//   postits.js   lo del Inbox como post-its pegados alrededor de las secciones del escritorio
//   hoy.js       los widgets de Hoy (usan agenda.js, clima.js y acciones.js)
//   productividad.js los widgets de Productividad: tus proyectos y sus tareas
//   tareas.js    la lista de tareas que comparten Hoy y Productividad
//   apariencia.js cómo se ve la web (modo, color, fondo, vidrio, letra): se aplica y se guarda
//   ajustes.js   los widgets del apartado Ajustes, que la cambian
//   revision.js  la revisión de la noche: una ventana que te guía paso a paso para dejar todo al día
//   plantas.js   las plantas con sed (en Esta semana)
import { subiendoFotos } from "./fotos.js";
import "./medir.js"; // paso 366: antes que todo, para medir desde el comienzo
import { traerDeLaBase } from "./apariencia.js";
import "./menu.js"; // paso 106: el clic derecho de toda la web (el zoom) // primero: así la web se pinta con tu estilo desde el comienzo
import "./clic-derecho.js"; // paso 127: y sobre tus cosas (tareas, eventos...), lo que se les puede hacer
import { pedidoAMedias } from "./crear-bloque.js"; // paso 311
import { db, $, datos, avisar, recargar, escucharCambios, dejarDeEscuchar, escribiendoEn, irA } from "./base.js";
import { iniciarCarcasa, apartadoActual, dibujarTodo, tapada, alDestapar } from "./carcasa.js";
import { enfocar } from "./mapa.js";
import { mostrarPanel, refrescarPanel } from "./panel.js";
import { cualFicha } from "./ficha.js";
import { iniciarNuevo } from "./nuevo.js";
import { dibujarPostits, iniciarPostits } from "./postits.js";
import { iniciarRevision } from "./revision.js";
import { quizasBienvenida } from "./bienvenida.js"; // paso 145: la primera vez, crear tu asistente y conectar tu IA
import { olvidarAsistente } from "./asistente.js";
import { quizasNovedades, olvidarNovedades } from "./novedades.js"; // paso 212: «Qué hay de nuevo»
import { quizasArreglados, olvidarArreglados } from "./reportes.js"; // paso 215: reportar un problema
import { empezarSaludo, quitarSaludo } from "./carga.js"; // paso 238: el saludo mientras llegan tus datos
import { olvidarHistorial } from "./historial.js"; // paso 281
import { olvidarBoveda, leerVencimientos, entregarValor } from "./boveda.js"; // paso 285
import { iniciarAvisoDeClaves } from "./aviso-claves.js"; // paso 284: avisa si pegas algo que parece una clave

iniciarCarcasa();

// Paso 152: la web se actualiza sola al publicarse (sw.js, que se instala desde index.html). Paso 153: y si se publicó mientras la tenías abierta,
// al volver a la pestaña se recarga sola (si estás llenando algo, te ofrece «Actualizar» para no perderlo);
// con la pestaña a la vista, cada 5 minutos revisa y te lo ofrece. document.lastModified = la versión que tienes.
// sw.js baja la nueva por detrás: solo hay «versión nueva» cuando ya está entera, y recargar es inmediato.
const tuVersion = Date.parse(document.lastModified);
const masNueva = (fecha) => Date.parse(fecha) > tuVersion + 1000;
const hayVersionNueva = async () => {
  const sw = navigator.serviceWorker?.controller;
  if (!sw) {
    const r = await fetch(location.pathname, { method: "HEAD", cache: "no-store" }).catch(() => null);
    return masNueva(r?.headers.get("last-modified"));
  }
  return new Promise((ok) => {
    const canal = new MessageChannel();
    canal.port1.onmessage = (e) => ok(masNueva(e.data.fecha));
    sw.postMessage({ tipo: "revisar" }, [canal.port2]);
  });
};
navigator.serviceWorker?.addEventListener("message", (e) => { if (e.data?.tipo === "version-lista" && masNueva(e.data.fecha)) ofrecer(); });
// La primera vez no hay copia guardada: se arma cuando ya cargó todo.
setTimeout(() => navigator.serviceWorker?.ready.then((r) => r.active?.postMessage({ tipo: "revisar" })), 30e3);
const ofrecer = () => avisar("Hay una versión nueva de la web.", { texto: "Actualizar", hacer: () => location.reload() });
const ocupado = () => !$("panel").classList.contains("oculto") || !!document.querySelector("dialog[open]") || escribiendoEn(document.body) || pedidoAMedias() || subiendoFotos();
document.addEventListener("visibilitychange", async () => {
  if (!document.hidden && (await hayVersionNueva())) ocupado() ? ofrecer() : location.reload();
});
setInterval(async () => { if (!document.hidden && (await hayVersionNueva())) ofrecer(); }, 5 * 60e3);

// Cada vez que se cargan los datos se dibujan todos los apartados (así cambiar de uno a otro
// es instantáneo y lo que cambió en otro lado aparece solo). detail.cambios dice qué cambió: se redibuja solo eso.
document.addEventListener("datos", ({ detail }) => {
  const { cambios } = detail;
  dibujarTodo(cambios);
  if (!tapada() && !cambios?.soloTexto && (!cambios || cambios.tablas.has("nodos"))) dibujarPostits();
  if (detail.enfocarId) (apartadoActual() === "mapa" ? enfocar : mostrarPanel)(detail.enfocarId);
  else if (!cambios?.soloTexto || cambios.ids.has(cualFicha())) refrescarPanel();
});

// Si cambió el modo (claro u oscuro) o llegaron tus ajustes de la base, se redibuja (el mapa lee los colores al dibujarse).
document.addEventListener("apariencia", () => dibujarTodo());

alDestapar(dibujarPostits);
iniciarNuevo();
iniciarPostits();
iniciarRevision();
iniciarAvisoDeClaves(avisar, (valor, alGuardar) => { entregarValor(valor, alGuardar); irA("claves"); });

// Sesión: con Google (Supabase Auth, paso 144). Sin sesión se ve solo el botón para entrar.
const SOLO_CON_SESION = ["nuevo", "revisar", "cajones", "app", "dock"];
function mostrarApp(conSesion) {
  $("login").classList.toggle("oculto", conSesion);
  for (const id of SOLO_CON_SESION) $(id).classList.toggle("oculto", !conSesion);
}
$("entrar-google").onclick = async () => {
  // Google vuelve a la web sin el #apartado: Supabase usa la parte después del # para entregar la sesión.
  const { error } = await db.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname } });
  if (error) avisar(`No pude abrir Google: ${error.message}`);
};
// Si Google o Supabase no dejaron entrar, vuelven con error_description (en el # o en ?...); se muestra en vez de nada.
const errorDeEntrada = () => {
  const e = new URLSearchParams(location.hash.slice(1)).get("error_description") ?? new URLSearchParams(location.search).get("error_description");
  return e ? `No pude entrar: ${e}. Prueba otra vez.` : "";
};
let deQuien = null; // la cuenta cuyos datos ya se pidieron
db.auth.onAuthStateChange((_evento, sesion) => {
  mostrarApp(!!sesion);
  document.dispatchEvent(new CustomEvent("cuenta", { detail: !!sesion })); // sin sesión, los bloques programados se cierran
  // Supabase repite el aviso cada vez que vuelves a la pestaña: los datos se leen enteros solo al entrar (o si no llegaron).
  const entro = sesion && (deQuien !== sesion.user.id || (datos.intentado && !datos.cargado));
  deQuien = sesion?.user.id ?? null;
  if (sesion) { empezarSaludo(sesion.user); if (entro) recargar(); escucharCambios(); traerDeLaBase(); quizasBienvenida(); quizasNovedades(); quizasArreglados(); leerVencimientos(); }
  else { quitarSaludo(); dejarDeEscuchar(); olvidarAsistente(); olvidarNovedades(); olvidarArreglados(); olvidarHistorial(); olvidarBoveda(); avisar(errorDeEntrada()); }
});
