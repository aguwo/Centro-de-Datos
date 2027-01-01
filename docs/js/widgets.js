// Los widgets (paso 34a): cada ventana de un apartado es una pieza suelta que se puede poner en cualquier apartado.
// Un apartado con "columnas" (apartados.js) se arma solo con sus widgets: no necesita HTML propio en index.html.
// Agregar un widget = escribir su función crear y anotarlo en esta lista.
// Paso 34b: cada persona puede tener su propia disposición guardada en la base (tabla disposiciones);
// si no tiene, vale la de apartados.js.
// Paso 62: un apartado puede ofrecer varias "vistas" (apartados.js); arriba sale un selector y la que eliges
// se guarda como tu disposición. La primera es la de siempre: elegirla borra lo guardado.
// Paso 65: una vista puede llevar su ícono (un nombre de dibujos.js), que sale en su botón.
// Paso 69: las columnas se pueden partir en bloques: { bloque: "Dieta", icono: "plato" } abre una fila nueva con
// ese título, y las columnas que siguen van en ella. Una columna con nombre lo muestra arriba (ej. "Hoy", "Cómo vas").
// Paso 70: si todo va en bloques, se ve uno a la vez y se cambia con tarjetas animadas (bloques.js); la marca puede
// llevar color y resumen() para su tarjeta.
// Paso 81: en una columna, una lista de widgets (ej. ["entreno-hoy", "habitos-rapidos"]) va en una fila, lado a lado.
// Las vistas de un apartado del escritorio infinito (con lugar) no se eligen arriba sino en Ajustes.
//
// Paso 117: cada apartado a pantalla completa se puede editar (editar.js): lo tuyo se guarda con la llave apartado:<id>
// y gana sobre todo lo demás.
//
//   titulo  (opcional) lo que dice arriba de la ventana; sin título, empieza directo con su contenido
//   nombre  (si no tiene título) cómo se llama en la lista para agregar piezas al editar un apartado
//   crece   (opcional) ocupa el alto que sobra en su columna (las listas largas); las demás miden lo que su contenido
//   filtra  (opcional) elige qué muestran las otras ventanas del apartado; en el teléfono va primero
//   crear(v, ctx)  arma la ventana v una sola vez y devuelve la función que la redibuja cuando llegan datos.
//           v.sub es el <small> al lado del título (para una cuenta o un resumen).
//           ctx es lo que comparten las ventanas de un mismo apartado (ej. ctx.filtro: el área o proyecto elegido).
//           ctx.cambiar({ ... }) lo cambia y redibuja todas las ventanas del apartado.
import { hoyTexto } from "./fechas.js";
import { el, db, datos, dia, escribir } from "./base.js";
import { avisosDeDatos } from "./frescura.js";
import { tareasDeHoy, elTiempo, tuDia, planDeHoy } from "./hoy.js";
import { hayPlan } from "./plan-bloque.js";
import { tareasDelFiltro, areasYProyectos } from "./productividad.js";
import { galeria, cabecera, tablero, dentro } from "./proyectos.js";
import { tarjetasDeRamos, paginaDeRamo, loQueViene } from "./universidad.js";
import { loImportante, diasDeLaSemana, barraDeLaSemana } from "./semana.js";
import { BLOQUES, objetivoDePeso, semanaEntreno, constanciaEntreno, rutina, peso, habitosHoy, cadaHabito, porDiaDeSemana, despensa,
  caloriasDia, equilibrio, comidasDia, semanaComida, dietaHoy, entrenoHoy, habitosRapidos, medidorPeso, anillosSalud, macrosHoy } from "./salud.js";
import { semanaGasto, movimientos, porCategoria, semanasGasto, entraSale, cuentas, apartar, objetivoAhorro, historialAhorro, esteMes, suscripciones, suscripcionesDetectadas, enUnAno, suscripcionesPausadas, finanzasSemana, proximoCobro, metaAhorro, enQueGastas, periodoElegido } from "./finanzas.js";
import { plantasConSed } from "./plantas.js";
import { arbolDeCarpetas, carpetaAbierta, propiedadesCarpeta } from "./archivos.js";
import { resumenFlujo, diasFlujo, alertasFlujo, metasFlujo, tendenciaFlujo, sesionesFlujo, numerosFlujo, herramientasFlujo } from "./flujo.js";
import { cabeceraServidor, medidoresServidor, historiaServidor, serviciosServidor, sistemaServidor, procesosServidor, redServidor, tareasServidor, archivosServidor } from "./servidor.js";
import { galeriaDeFotos } from "./fotos.js";
import { icono } from "./dibujos.js";
import { guardarVista, vistaGuardada } from "./vistas.js";
import { menuDeBloques, alDeslizar } from "./bloques.js";
import { familiaDe, tipoDePagina, controlesDePagina } from "./subpaginas.js";
import { deFija, conPestana, conPestanaDeSiempre } from "./subpaginas-datos.js";
import { escenario } from "./tipo-pagina.js";
import { modo, fondo, barra, vistas, ventanas, cuenta, tuIA } from "./ajustes.js";
import { novedades } from "./novedades.js";
import { reportes } from "./reportes.js";
import { tuAsistente } from "./asistente.js";
import { APARTADOS } from "./apartados.js";
import { leToca } from "./datos-vivos.js";
import { franja } from "./franja.js"; // paso 307
import { PAGINAS_FIJAS } from "./paginas-fijas.js";
import { paginaCarpeta } from "./pagina.js";
import { wiki } from "./wiki.js";
import { historial } from "./historial.js";
import { boveda } from "./boveda.js"; // paso 285
import { habitosProgramado, fijoProgramado } from "./programados.js"; // paso 305
import { vaciasDeProductividad } from "./productividad-bloque.js";
import { GALERIA } from "./galeria-datos.js";
import { bloquesEnAjustes } from "./bloques-panel.js"; // paso 306
import { CAMBIOS, cuerpo, ponerAnchos, llaveEditada, piezaEditable, controlesDeColumna, barraDeEdicion, panelDePiezas, arrastrar, conViaje, guardarEditada } from "./editar.js";

// Paso 360: una ventana que ahora corre como bloque programado. La función fija queda de respaldo (fijoProgramado).
// ctx.alDesarmar: al rearmar el apartado hay que cerrar la caja anterior antes de abrir la nueva.
// De Finanzas hoy solo corren como bloque estas: otra ventana que agregues ahí sigue como siempre, con el color de la web.
const DE_FINANZAS_HOY = ["por-categoria", "gastos-de-esta-semana", "proximo-cobro", "meta-de-ahorro"];
function programado(bloque, deAntes) {
  return (v, ctx) => {
    if (ctx.apartado === "finanzas-hoy" && !DE_FINANZAS_HOY.includes(bloque)) return deAntes(v, ctx);
    const b = GALERIA.find((x) => x.id === bloque);
    ctx.puestos = (ctx.puestos ?? 0) + 1;
    const f = fijoProgramado(v, { id: b.id, nombre: b.nombre, permisos: b.permisos, lugar: `${ctx.apartado}:${ctx.puestos}`, deAntes: (x) => deAntes(x, ctx), periodo: () => periodoElegido(ctx), ctx });
    (ctx.alDesarmar ??= []).push(f.cerrar);
    return f.dibujar;
  };
}

// Las de Finanzas hoy (paso 17 del plan centro): además el color de su bloque, como las de antes.
function deFinanzasHoy(bloque, deAntes) {
  const color = { "gastos-de-esta-semana": "#0d9488", "proximo-cobro": "#7c3aed", "meta-de-ahorro": "#d97706" }[bloque];
  const crear = programado(bloque, deAntes);
  return (v, ctx) => { v.classList.add("w-finanzas", "con-color-bloque"); v.style.setProperty("--color-bloque", color); return crear(v, ctx); };
}

// En Finanzas hoy «por categoría» usa el color de la web, no el de Gastos: así era la de antes.
function conSuColor(crear) {
  return (v, ctx) => { if (ctx.apartado === "finanzas-hoy") v.style.setProperty("--color-en-finanzas-hoy", "var(--acento)"); return crear(v, ctx); };
}

// Dieta, Macros y Peso de Salud hoy (paso 17 del plan centro): con el color de su bloque, como las de antes.
function deSaludHoy(bloque, deAntes) {
  const crear = programado(bloque, deAntes);
  return (v, ctx) => {
    // Con el objetivo en algo compartido, un bloque no anota ahí: queda la ventana de siempre, que sí puede.
    if (bloque === "medidor-de-peso" && objetivoDePeso()?.compartido_en) return deAntes(v, ctx);
    v.classList.add("w-salud", "con-color-bloque");
    const color = BLOQUES[{ "dieta-de-hoy": "dieta", "macros-de-hoy": "dieta", "medidor-de-peso": "ejercicio", "entreno-de-hoy": "ejercicio", "habitos-por-marcar": "habitos" }[bloque]]?.color;
    if (color) v.style.setProperty("--color-bloque", color); else v.classList.remove("con-color-bloque");
    return crear(v, ctx);
  };
}

// Las ventanas de Esta semana (paso 17 del plan centro). Marcan y riegan como las de antes, también en lo compartido
// (deLaWeb). Las que no llevan título no tienen tarjeta propia: la pone el bloque. barra: la web la sigue dibujando arriba.
function deLaSemana(bloque, deAntes, { barra = false } = {}) {
  return (v, ctx) => {
    const b = GALERIA.find((x) => x.id === bloque);
    ctx.puestos = (ctx.puestos ?? 0) + 1;
    const f = fijoProgramado(v, { id: b.id, nombre: b.nombre, permisos: b.permisos, lugar: `${ctx.apartado}:${ctx.puestos}`, deAntes: (x) => deAntes(x, ctx), ctx, deLaWeb: true });
    (ctx.alDesarmar ??= []).push(f.cerrar);
    if (!barra) return f.dibujar;
    // La semana pudo cambiar en otra parte (la página de la galería): la barra escucha lo mismo que los bloques.
    const pintar = () => barraDeLaSemana(ctx);
    document.addEventListener("bloques", pintar);
    ctx.alDesarmar.push(() => document.removeEventListener("bloques", pintar));
    return () => { pintar(); f.dibujar(); };
  };
}

const alElegir = (ctx, f) => { document.addEventListener("bloques", f); (ctx.alDesarmar ??= []).push(() => document.removeEventListener("bloques", f)); };
// Las dos de Productividad (paso 17 del plan centro): como bloques, con la marca de vacío que estilos.css no ve en su sombra.
export function tareasDeProductividad(v, ctx) {
  const vacio = el("span", { hidden: true }), dibujar = deLaSemana("tareas-por-proyecto", tareasDelFiltro)(v, ctx);
  const marcar = () => { if (vacio.parentElement !== v) v.append(vacio); vacio.className = vaciasDeProductividad().tareas ? "vacio entero" : ""; };
  alElegir(ctx, marcar); // elegir otro filtro no recarga los datos
  return () => { dibujar(); marcar(); };
}
export function proyectosDeProductividad(v, ctx) {
  const vacio = el("span", { hidden: true }), dibujar = deLaSemana("mis-areas-y-proyectos", areasYProyectos)(v, ctx);
  const marcar = () => { if (vacio.parentElement !== v) v.append(vacio); vacio.className = vaciasDeProductividad().proyectos ? "vacio entero" : ""; };
  alElegir(ctx, marcar); // elegir otro filtro no recarga los datos
  return () => { dibujar(); marcar(); };
}

// «Tareas de hoy» como bloque: el aviso de que algo dejó de llegar lo sigue poniendo la web arriba, como antes.
export function tareasEnBloque(v, ctx) {
  const b = GALERIA.find((x) => x.id === "mis-tareas-de-hoy");
  ctx.puestos = (ctx.puestos ?? 0) + 1;
  const avisos = el("div");
  // El bloque dibuja en su sombra, donde estilos.css no ve si quedó vacío: la web deja la marca para que la ventana se encoja.
  const vacio = el("span", { hidden: true });
  v.append(avisos, vacio);
  const f = fijoProgramado(v, { id: b.id, nombre: b.nombre, permisos: b.permisos, lugar: `${ctx.apartado}:${ctx.puestos}`, deAntes: tareasDeHoy, ctx, deLaWeb: true });
  (ctx.alDesarmar ??= []).push(f.cerrar);
  const dibujar = () => {
    const hoy = hoyTexto();
    const hay = datos.nodos.some((n) => n.tipos.clave === "tarea" && (n.props?.prioridad_dia === hoy || (n.estado !== "Hecho" && n.fecha && dia(n.fecha) <= hoy)));
    vacio.className = hay ? "" : "vacio entero";
    avisos.replaceChildren(avisosDeDatos(dibujar));
    f.dibujar();
  };
  return dibujar;
}

// «Plan de hoy» como bloque. Como en Tareas de hoy: el aviso de datos viejos y la marca de «vacío» los pone la web.
export function planEnBloque(v, ctx) {
  const b = GALERIA.find((x) => x.id === "mi-plan-de-hoy");
  ctx.puestos = (ctx.puestos ?? 0) + 1;
  const avisos = el("div"), vacio = el("span", { hidden: true });
  v.append(avisos, vacio);
  const f = fijoProgramado(v, { id: b.id, nombre: b.nombre, permisos: b.permisos, lugar: `${ctx.apartado}:${ctx.puestos}`, deAntes: planDeHoy, ctx, deLaWeb: true });
  (ctx.alDesarmar ??= []).push(f.cerrar);
  const dibujar = () => {
    vacio.className = hayPlan() ? "" : "vacio entero";
    avisos.replaceChildren(avisosDeDatos(dibujar));
    f.dibujar();
  };
  return dibujar;
}

// «Tu día» como bloque: la agenda desde ahora. Si no hay nada con hora se ven igual sus horas, donde soltar.
function tuDiaEnBloque(v, ctx) {
  const b = GALERIA.find((x) => x.id === "mi-dia-por-horas");
  ctx.puestos = (ctx.puestos ?? 0) + 1;
  const f = fijoProgramado(v, { id: b.id, nombre: b.nombre, permisos: b.permisos, lugar: `${ctx.apartado}:${ctx.puestos}`, deAntes: tuDia, ctx, deLaWeb: true });
  (ctx.alDesarmar ??= []).push(f.cerrar);
  return f.dibujar;
}

export const WIDGETS = {
  "tareas-de-hoy": { titulo: "Tareas de hoy", crece: true, crear: tareasEnBloque },
  "el-tiempo":     { titulo: "El tiempo", crear: programado("el-tiempo", elTiempo) },
  "tu-dia":        { titulo: "Tu día", crece: true, crear: tuDiaEnBloque },
  "plan-de-hoy":   { nombre: "Plan de hoy", crece: true, crear: planEnBloque },
  "tareas":        { titulo: "Tareas", crece: true, crear: tareasDeProductividad },
  "proyectos":     { nombre: "Áreas y proyectos", crece: true, filtra: true, crear: proyectosDeProductividad },
  "galeria":       { nombre: "Galería de proyectos", crear: galeria },
  "caja":          { nombre: "Cabecera del proyecto", crear: cabecera },
  "tablero":       { titulo: "Tareas", crear: tablero },
  "dentro":        { nombre: "Lo de adentro del proyecto", crear: dentro },
  "ramos":         { nombre: "Tarjetas de ramos", crear: tarjetasDeRamos },
  "ramo":          { nombre: "Página del ramo", crear: paginaDeRamo },
  "lo-que-viene":  { titulo: "Lo que viene", crear: loQueViene },
  "lo-importante": { nombre: "Lo importante de la semana", crear: deLaSemana("lo-importante-de-la-semana", loImportante) },
  "dias":          { nombre: "Días de la semana", crece: true, crear: deLaSemana("dias-de-la-semana", diasDeLaSemana, { barra: true }) },
  "semana-entreno": { titulo: "Esta semana", crear: programado("semana-de-entreno", semanaEntreno) },
  "constancia-entreno": { titulo: "Constancia", crear: programado("constancia-de-entreno", constanciaEntreno) },
  "rutina":        { titulo: "Rutina", crear: programado("rutina", rutina) },
  "peso":          { nombre: "Peso", crear: programado("peso", peso) },
  "habitos-hoy":   { titulo: "Hábitos de hoy", crear: programado("habitos-de-hoy", habitosHoy) },
  "cada-habito":   { titulo: "Cada hábito", crear: programado("cada-habito", cadaHabito) },
  "por-dia":       { titulo: "Por día de la semana", crear: programado("por-dia", porDiaDeSemana) },
  "despensa":      { titulo: "Despensa", crear: programado("despensa", despensa) },
  "calorias-dia":  { nombre: "Calorías del día", crear: programado("calorias-del-dia", caloriasDia) },
  "equilibrio":    { titulo: "Equilibrio de nutrientes", crear: programado("equilibrio", equilibrio) },
  "comidas-dia":   { titulo: "Comidas del día", crear: programado("comidas-del-dia", comidasDia) },
  "semana-comida": { titulo: "Tendencia de la semana", crear: programado("semana-de-comida", semanaComida) },
  "dieta-hoy":     { titulo: "Dieta", crear: deSaludHoy("dieta-de-hoy", dietaHoy) },
  "entreno-hoy":   { titulo: "Ejercicio", crear: deSaludHoy("entreno-de-hoy", entrenoHoy) },
  "habitos-rapidos": { titulo: "Hábitos de hoy", crear: deSaludHoy("habitos-por-marcar", habitosRapidos) },
  "medidor-peso":  { titulo: "Peso", crear: deSaludHoy("medidor-de-peso", medidorPeso) },
  "anillos-salud": { nombre: "Anillos de salud", crear: deSaludHoy("anillos-de-salud", anillosSalud) },
  "macros-hoy":    { titulo: "Macros", crear: deSaludHoy("macros-de-hoy", macrosHoy) },
  "semana-gasto":  { nombre: "Gasto por semana, mes o año", crear: programado("semana-de-gasto", semanaGasto) },
  "movimientos":   { titulo: "Movimientos", crece: true, crear: programado("movimientos", movimientos) },
  "por-categoria": { titulo: "Presupuesto por categoría", crear: conSuColor(programado("por-categoria", porCategoria)) },
  "semanas-gasto": { titulo: "Últimas 8 semanas", crear: programado("semanas-de-gasto", semanasGasto) },
  "entra-sale":    { titulo: "Lo que entró y salió", crear: programado("lo-que-entro-y-salio", entraSale) },
  "cuentas":       { titulo: "Tus cuentas", crear: programado("tus-cuentas", cuentas) },
  "apartar":       { titulo: "Apartar plata", crear: programado("apartar-plata", apartar) },
  "objetivo-ahorro": { titulo: "Tu objetivo", crear: programado("objetivo-de-ahorro", objetivoAhorro) },
  "historial-ahorro": { titulo: "Lo que entró y salió del ahorro", crece: true, crear: programado("historial-de-ahorro", historialAhorro) },
  "este-mes":      { nombre: "Suscripciones este mes", crear: programado("suscripciones-del-mes", esteMes) }, // paso 360
  "suscripciones": { titulo: "Activas", crece: true, crear: programado("suscripciones-activas", suscripciones) },
  "detectadas":    { titulo: "¿Son suscripciones?", crear: programado("suscripciones-detectadas", suscripcionesDetectadas) },
  "en-un-ano":     { titulo: "En un año", crear: programado("suscripciones-en-un-ano", enUnAno) },
  "pausadas":      { titulo: "Pausadas", crear: programado("suscripciones-pausadas", suscripcionesPausadas) },
  "finanzas-semana": { titulo: "Gastos", crear: deFinanzasHoy("gastos-de-esta-semana", finanzasSemana) },
  "en-que-gastas": { titulo: "¿En qué gastas?", crear: programado("en-que-gastas", enQueGastas) },
  "plantas":       { titulo: "Plantas con sed", crear: deLaSemana("plantas-con-sed", plantasConSed) },
  "arbol-carpetas": { nombre: "Árbol de carpetas", crear: arbolDeCarpetas },
  "carpeta":       { nombre: "Carpeta abierta", crece: true, crear: carpetaAbierta },
  "propiedades-carpeta": { nombre: "Propiedades", crear: propiedadesCarpeta },
  "proximo-cobro": { titulo: "Próximo cobro", crear: deFinanzasHoy("proximo-cobro", proximoCobro) },
  "meta-ahorro":   { titulo: "Ahorro", crear: deFinanzasHoy("meta-de-ahorro", metaAhorro) },
  // Paso 137: el servidor de la casa, en vivo (servidor.js)
  "servidor-cabecera": { nombre: "Estado del servidor", crear: cabeceraServidor },
  "servidor-medidores": { nombre: "Medidores del servidor", crear: medidoresServidor },
  "servidor-historia": { titulo: "Historia", crear: historiaServidor },
  "servidor-servicios": { titulo: "Servicios", crear: serviciosServidor },
  "servidor-sistema": { titulo: "Sistema", crear: sistemaServidor },
  "servidor-procesos": { titulo: "Lo que más gasta", crear: procesosServidor },
  "servidor-red":  { titulo: "Red", crear: redServidor },
  "servidor-tareas": { titulo: "Tareas programadas", crear: tareasServidor }, // paso 137b
  "fotos": { nombre: "Galería", crece: true, unica: true, crear: galeriaDeFotos },
  "servidor-archivos": { nombre: "Archivos del servidor", crece: true, crear: archivosServidor }, // paso 137b
  // Paso 220: el flujo de trabajo con Claude Code (flujo.js)
  "flujo-resumen": { titulo: "Tokens de la semana", crear: resumenFlujo }, // paso 235
  "flujo-dias": { titulo: "Tokens por día", crear: diasFlujo }, // paso 235
  "flujo-alertas": { titulo: "Cómo gastar menos", crear: alertasFlujo },
  "flujo-metas": { titulo: "Contra la meta", crear: metasFlujo },
  "flujo-tendencia": { titulo: "Por semana", crear: tendenciaFlujo },
  "flujo-sesiones": { titulo: "Sesiones", crear: sesionesFlujo }, // paso 223; últimas o más caras desde el 235
  "flujo-numeros": { titulo: "La semana en números", crear: numerosFlujo },
  "flujo-herramientas": { titulo: "Lo que más llena el contexto", crear: herramientasFlujo },
  "modo":          { titulo: "Estilo y color", crear: modo },
  "fondo":         { titulo: "Fondo de pantalla", crear: fondo },
  "barra":         { titulo: "Barra lateral", crear: barra },
  "vistas":        { titulo: "Escritorio infinito", crear: vistas },
  "ventanas":      { titulo: "Ventanas y letra", crear: ventanas },
  "cuenta":        { titulo: "Tu cuenta", crear: cuenta },
  "tu-ia":         { titulo: "Tu IA", crear: tuIA }, // paso 143
  "tu-asistente":  { titulo: "Tu asistente", crear: tuAsistente }, // paso 145
  "novedades":     { titulo: "Novedades", crear: novedades }, // paso 212
  "reportes":      { titulo: "Reportes", crear: reportes }, // paso 215
  "pagina-carpeta": { nombre: "Página", crear: paginaCarpeta }, // paso 249
  "wiki":          { nombre: "Wiki", crear: wiki }, // paso 272
  "historial":     { nombre: "Historial", crece: true, crear: historial }, // paso 281
  "boveda":        { nombre: "Claves", crear: boveda }, // paso 285
  "programado-habitos": { titulo: "Constancia de hábitos", crear: habitosProgramado }, // paso 305: corre en la caja aislada
  "bloques-programados": { titulo: "Bloques programados", crear: bloquesEnAjustes }, // paso 306
};

// Las columnas de un apartado: las tuyas, si las guardaste, o las de siempre.
// Lo guardado se revisa antes de usarlo: los widgets que no existen se saltan, las columnas vacías
// se quitan y, si no queda nada, vale la de siempre. Así un dato raro nunca deja un apartado en blanco.
// Por ahora lo único que se guarda es la vista elegida, así que un apartado sin vistas usa siempre la suya
// (Salud tuvo vistas hasta el paso 69: lo que quedó guardado de entonces no cuenta).
export function disposicionDe(a) {
  // Paso 213: un apartado que no se edita (Ajustes) no usa lo que se haya guardado de antes: no habría cómo deshacerlo.
  const editada = a.editable === false ? [] : normal(datos.disposiciones.get(llaveEditada(a)));
  // Lo que no se guarda en la base (el resumen() de la tarjeta de un bloque) se recupera del bloque de siempre con su nombre.
  if (editada.length) return editada.map((c) => (c.bloque ? { ...columnasDe(a).find((x) => x.bloque === c.bloque), ...c } : c));
  if (!a.vistas) return columnasDe(a);
  // Paso 223: si lo guardado es una vista elegida, vale esa vista como está hoy (si suma una ventana, te llega).
  const guardado = datos.disposiciones.get(a.id), vista = vistaGuardada(a.vistas, guardado);
  if (vista) return vista.columnas;
  const tuya = normal(guardado);
  return tuya.length ? tuya : columnasDe(a);
}
// Paso 117: la lista para agregar piezas, agrupadas por el apartado donde están de siempre (donde salen primero).
function caja() {
  const ids = (cols) => (cols ?? []).flatMap((c) => (c.widgets ?? []).flat());
  const vistos = new Set(), grupos = [];
  for (const a of APARTADOS) {
    const suyos = [...new Set([...ids(a.columnas), ...(a.vistas ?? []).flatMap((v) => ids(v.columnas))])].filter((id) => WIDGETS[id] && !WIDGETS[id].unica && !vistos.has(id));
    suyos.forEach((id) => vistos.add(id));
    if (suyos.length && !a.sinBoton) grupos.push([a.nombre, a.icono, suyos]); // una página no es pieza para otro apartado
  }
  const otras = Object.keys(WIDGETS).filter((id) => !vistos.has(id) && !WIDGETS[id].unica); // unica: solo vive en su página
  if (otras.length) grupos.push(["Otras", "puntos", otras]);
  return grupos.map(([g, ic, xs]) => [g, ic, xs.map((id) => [id, WIDGETS[id].titulo ?? WIDGETS[id].nombre ?? id])]);
}
const lista = (x) => (Array.isArray(x) ? x : []);
// Una función de redibujar que, si falla, lo anota en la consola en vez de cortar las de las otras ventanas.
const seguro = (f) => () => { try { f?.(); } catch (e) { console.error(e); } };
// Los widgets de una columna: cada uno es un id o una fila de ids (paso 81), o { pieza, alto } si le diste un alto
// (paso 119). Los que no existen se saltan.
const existe = (w) => (Array.isArray(w) ? w.filter((id) => WIDGETS[id]) : w);
const vale = (w) => (Array.isArray(w) ? w.length : WIDGETS[w]);
const piezas = (ws) => lista(ws).map((w) => {
  const p = existe(cuerpo(w));
  if (!vale(p)) return null;
  return Number(w?.alto) > 0 ? { pieza: p, alto: Math.round(Number(w.alto)) } : p;
}).filter(Boolean);
const normal = (columnas) => lista(columnas)
  .map((c) => (c?.bloque ? { ...c, bloque: String(c.bloque) }
    : { ancho: Number(c?.ancho) > 0 ? Number(c.ancho) : 1, costado: c?.costado === true, nombre: c?.nombre, widgets: piezas(c?.widgets) }))
  .filter((c) => c.bloque || c.widgets.length);
// Las columnas de siempre: las de su primera vista, si tiene vistas.
const columnasDe = (a) => a.vistas?.[0].columnas ?? a.columnas;

// Paso 62: elegir una de las vistas de un apartado. La primera es la de siempre, así que elegirla borra lo guardado
// (si algún día cambia en apartados.js, te llega sola). Las otras se guardan como tu disposición.
function elegirVista(a, vista) {
  const deSiempre = vista === a.vistas[0];
  const columnas = guardarVista(vista); // paso 223: con el nombre de la vista
  if (deSiempre) datos.disposiciones.delete(a.id);
  else datos.disposiciones.set(a.id, columnas);
  // Se ve al tiro (quien llama redibuja); la base se pone al día por detrás.
  return escribir(deSiempre ? db.from("disposiciones").delete().eq("apartado", a.id)
    : db.from("disposiciones").upsert({ apartado: a.id, columnas }, { onConflict: "owner_id,apartado" }));
}
// El selector de vistas: un botón por vista; queda marcada la que estás usando (ninguna, si armaste otra cosa).
// Lo usa también Ajustes (paso 81), para los apartados del escritorio infinito.
export function selectorDeVistas(a, redibujar) {
  const botones = a.vistas.map((vista) => el("button", { onclick: () => { elegirVista(a, vista); redibujar(); } }, vista.icono ? icono(vista.icono) : "", vista.nombre));
  const caja = el("div", { className: "segmento vistas", role: "group", ariaLabel: "Vista" }, ...botones);
  caja.marcar = (columnas) => a.vistas.forEach((vista, i) =>
    botones[i].setAttribute("aria-pressed", String(JSON.stringify(normal(vista.columnas)) === JSON.stringify(normal(columnas)))));
  return caja;
}

// Paso 105: un apartado con ajustable: true deja cambiar el ancho de sus columnas arrastrando el borde entre ellas
// (en el PC; con el teclado, las flechas sobre el borde). Los anchos se recuerdan en este navegador.
const MINIMO = 180; // lo más angosta que queda una columna, en px
function anchosGuardados(id, k) {
  try { const a = JSON.parse(localStorage.getItem("anchos:" + id)); return Array.isArray(a) && a.length === k ? a : null; } catch { return null; }
}
function bordes(id, g) {
  const columnas = [...g.children];
  columnas.slice(0, -1).forEach((c, i) => {
    const borde = el("div", { className: "borde-columna", role: "separator", ariaOrientation: "vertical", ariaLabel: "Cambiar el ancho", tabIndex: 0 });
    // Mueve el borde i en dx px: crece una columna y se achica la de al lado (ninguna baja del mínimo).
    const correr = (anchos, dx) => {
      const par = anchos[i] + anchos[i + 1], izq = Math.min(Math.max(anchos[i] + dx, MINIMO), par - MINIMO);
      const nuevos = [...anchos];
      nuevos[i] = izq; nuevos[i + 1] = par - izq;
      ponerAnchos(g, nuevos);
      return nuevos;
    };
    const medir = () => columnas.map((x) => x.getBoundingClientRect().width);
    const guardar = (anchos) => { try { localStorage.setItem("anchos:" + id, JSON.stringify(anchos.map(Math.round))); } catch {} };
    borde.onpointerdown = (e) => {
      e.preventDefault();
      const desde = e.clientX, anchos = medir();
      let ultimos = anchos;
      borde.setPointerCapture(e.pointerId);
      g.classList.add("ajustando");
      borde.onpointermove = (m) => (ultimos = correr(anchos, m.clientX - desde));
      borde.onpointerup = () => { borde.onpointermove = borde.onpointerup = null; g.classList.remove("ajustando"); guardar(ultimos); };
    };
    borde.onkeydown = (e) => {
      const paso = { ArrowLeft: -24, ArrowRight: 24 }[e.key];
      if (paso) { e.preventDefault(); e.stopPropagation(); guardar(correr(medir(), paso)); }
    };
    c.append(borde);
  });
}

// Arma la <section> de un apartado: su título y sus columnas de ventanas. extra (opcional) va junto al título
// (la carcasa pone ahí «Abrir Finanzas ›» en las secciones del escritorio, paso 99).
// Una columna con costado: true (paso 38b) va pegada al borde izquierdo, a todo el alto, y se esconde con su botón;
// queda escondida o no según la dejaste la última vez (en este navegador).
// Devuelve la sección (para ponerla en la página) y la función que la redibuja entera.
// Las ventanas se arman al primer dibujo y se vuelven a armar solo si cambió la disposición.
// Paso 117: un apartado a pantalla completa trae «Editar apartado» arriba a la derecha. Mientras editas, ctx.editando
// es el borrador de sus columnas: se dibuja ese, con los controles de editar.js sobre cada pieza y cada columna.
// Paso 118: ctx.antes y ctx.despues guardan los borradores para deshacer y rehacer; la barra de arriba y el panel
// «Agregar» se arman una vez al entrar a editar y se quitan al salir.
/** Las pestañas de un apartado, si se ve un bloque a la vez: sus marcas ({ bloque, icono, color, resumen }). */
export function pestanasDe(a) {
  const cols = a.menu || a.lugar || !(a.columnas || a.vistas) ? [] : disposicionDe(a), marcas = cols.filter((c) => c.bloque);
  return marcas.length > 1 && cols.find((c) => !c.costado)?.bloque ? marcas : [];
}
export function montar(a, extra) {
  const titulo = el("h2", { className: "sobre-foto", id: a.id + "-titulo" });
  // La barra: una fila bajo el título, a todo el ancho, para pastillas o avisos de un widget (vacía no se ve).
  const barra = el("div", { className: "barra-apartado" });
  const vistas = a.vistas?.length > 1 && !a.lugar ? selectorDeVistas(a, () => dibujar()) : null;
  // Las páginas fijas (no las secciones del Escritorio ni las herramientas) tienen subpáginas y tipo, como las tuyas.
  const controles = !a.lugar && !a.abajo && a.id !== "pagina" ? controlesDePagina() : null, clavePagina = deFija(a.id);
  const tira = el("div", { className: "partes-pagina", hidden: true }); // el selector, si no tiene pestañas suyas
  let selector = null, familia = null;
  const cabeza = vistas || extra || controles ? el("div", { className: "cabeza-apartado" }, titulo, vistas ?? "", extra ?? "", controles?.nodo ?? "") : titulo;
  const seccion = el("section", { id: a.id, className: "apartado con-widgets oculto" }, cabeza, barra);
  const ctx = { barra, apartado: a.id, cambiar(campos) { Object.assign(ctx, campos); dibujar(); } };
  if (a.id === "finanzas") document.addEventListener("periodo", ({ detail }) => ctx.cambiar(detail)); // elegido desde un bloque de una página
  let armada = { clave: null, grilla: null, redibujar: [] };
  const bloques = Object.hasOwn(PAGINAS_FIJAS, a.id) ? franja(a) : null; // paso 307: tus bloques programados, al final
  // En el marco va lo que cambia de lugar: la grilla (o las pestañas, sin su selector) y tus bloques del final.
  const escena = controles && escenario({ redibujar: () => dibujar(), pagina: () => seccion, hijos: () => [armada.grilla.querySelector(":scope > .escena-bloques") ?? armada.grilla, bloques?.seccion.isConnected && bloques.seccion] });
  const deLado = () => [armada.grilla?.querySelector(":scope > .escena-bloques") ?? armada.grilla, bloques?.seccion]; // lo que se mueve al pasar a otra página
  if (controles) alDeslizar(seccion, (paso) => { if (tira.isConnected && !tira.hidden) selector?.vecino(paso); }); // con pestañas, lo hace su escena
  const claveDeAhora = () => conPestana(clavePagina, ctx.pestana());
  const ponerTipo = () => { if (!controles) return; controles.poner(claveDeAhora()); escena.poner(ctx.editando || bloques?.editando() ? "normal" : tipoDePagina(claveDeAhora()), claveDeAhora()); };
  if (controles) {
    if (bloques) bloques.alDibujar = () => { if (armada.grilla) ponerTipo(); };
    ctx.pestana = () => (pestanasDe(a).length && selector ? selector.pestana() : null);
    ctx.abrirPestana = (p) => selector?.abrir(p);
  }
  if (bloques) { seccion.dataset.menuPagina = ""; seccion.opcionesDePagina = () => (ctx.editando ? [] : bloques.opcionesDePagina()); } // paso 329: menu.js
  const editable = !a.lugar && a.editable !== false;
  if (editable) seccion.append(el("button", { className: "boton-icono editar-apartado", title: "Editar apartado", ariaLabel: "Editar apartado",
    onclick: () => (ctx.editando ? salir() : ctx.cambiar({ editando: disposicionDe(a), antes: [], despues: [] })) }, icono("secciones")));
  // Cada cambio deja el borrador anterior para deshacer (hasta 50) y se anima (las piezas viajan a su lugar nuevo).
  const HISTORIA = 50;
  // Si el cambio vino del teclado (el agarre o la esquina de una pieza), el foco vuelve a ese botón en la pieza rearmada.
  const editar = (cambio, ...x) => {
    const f = document.activeElement, clave = seccion.contains(f) && f.closest("[data-clave]")?.dataset.clave, cual = f?.classList?.[0];
    conViaje(seccion, () => ctx.cambiar({ editando: CAMBIOS[cambio](ctx.editando, ...x), antes: [...ctx.antes, ctx.editando].slice(-HISTORIA), despues: [] }));
    if (clave) seccion.querySelector(`[data-clave="${CSS.escape(clave)}"] > .${cual}`)?.focus();
  };
  const deshacer = () => ctx.antes.length && conViaje(seccion, () =>
    ctx.cambiar({ editando: ctx.antes.at(-1), antes: ctx.antes.slice(0, -1), despues: [...ctx.despues, ctx.editando] }));
  const rehacer = () => ctx.despues.length && conViaje(seccion, () =>
    ctx.cambiar({ editando: ctx.despues.at(-1), despues: ctx.despues.slice(0, -1), antes: [...ctx.antes, ctx.editando] }));
  const salir = () => { edicion.alSalir(); ctx.cambiar({ editando: null, antes: [], despues: [] }); };
  function guardar(columnas = normal(ctx.editando)) {
    guardarEditada(a, columnas, normal(columnasDe(a)));
    salir();
  }
  if (editable) addEventListener("keydown", (e) => {
    if (!ctx.editando || seccion.classList.contains("oculto") || !(e.ctrlKey || e.metaKey) || e.target.matches("input, textarea")) return;
    const k = e.key.toLowerCase();
    if (k === "z" && !e.shiftKey) { e.preventDefault(); deshacer(); }
    else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); rehacer(); }
  });
  // Arrastrar una pieza del apartado (de [ci, pi] a donde caiga) o una tarjeta del panel (una pieza nueva).
  const primera = () => ctx.editando.findIndex((c, i) => !c.bloque && !c.costado && seccion.querySelector(`.columna[data-ci="${i}"]`)?.checkVisibility());
  const agregar = (id) => { const ci = primera(); if (ci >= 0) editar("poner", ci, Infinity, id); };
  const panel = editable && panelDePiezas(a, caja(), { agregar,
    alArrastrar: (e, tarjeta, id) => arrastrar(e, { seccion, pieza: tarjeta, soltar: (d) => d && editar("poner", d.ci, d.pi, id), tocar: () => agregar(id) }) });
  const edicion = editable && barraDeEdicion(a, { deshacer, rehacer, volver: () => guardar(selector && pestanasDe(a).length ? normal(conPestanaDeSiempre(ctx.editando, columnasDe(a), selector.pestana())) : null), cancelar: salir, guardar: () => guardar(),
    ver: (celular) => conViaje(seccion, () => seccion.classList.toggle("vista-celular", celular)) });

  function armar(columnas) {
    escena?.quitar();
    const estaba = familia ? null : selector?.pestana(); // al armar de nuevo (editar, cancelar) se sigue en la misma pestaña
    selector = null;
    for (const cerrar of ctx.alDesarmar?.splice(0) ?? []) cerrar();
    ctx.puestos = 0;
    const redibujar = [];
    const ventana = (id) => {
      const w = WIDGETS[id], sub = el("small");
      const v = el("div", { className: ["ventana vidrio", "w-" + id, w.crece && "crece", w.filtra && "filtra"].filter(Boolean).join(" ") },
        w.titulo ? el("h3", {}, w.titulo, sub) : "");
      v.sub = sub;
      v.dataset.pieza = id;
      // Paso 238: antes de que lleguen los datos la primera vez no se ve ninguna ventana (el saludo de carga.js las
      // tapa y después aparecen todas juntas): ya no hace falta un esqueleto en vez de su vacío.
      // Paso 117: una pieza puesta fuera de su apartado puede no tener lo que necesita; si falla, avisa y no tumba el resto.
      try { redibujar.push(Object.assign(seguro(w.crear(v, ctx)), { ventana: id })); }
      catch (e) { console.error(e); v.append(el("p", { className: "nada-seccion", textContent: "Esta pieza no funciona en este apartado." })); }
      return v;
    };
    const b = ctx.editando, vistas = new Map();
    const centro = columnas.filter((c) => !c.costado), lado = columnas.filter((c) => c.costado);
    // Los bloques (paso 69): cada marca { bloque } abre una fila nueva con su título y sus propias columnas.
    const grupos = [];
    for (const c of centro) if (c.bloque || !grupos.length) grupos.push({ b: c.bloque ? c : null, cols: c.bloque ? [] : [c] }); else grupos.at(-1).cols.push(c);
    const grillaDe = (cols) => {
      const pieza = (w) => {
        const p = cuerpo(w), x = Array.isArray(p) ? el("div", { className: "fila-ventanas" }, ...p.map(ventana)) : ventana(p);
        if (w.alto) { x.classList.add("con-alto"); x.style.height = w.alto + "px"; }
        return x;
      };
      // Editando, cada pieza lleva sus controles y cada columna los suyos arriba y «+ Agregar pieza…» abajo.
      // (Van en una caja aparte: una ventana se vuelve a llenar al redibujarse y se llevaría los controles.)
      // Paso 118: cada pieza lleva una clave (su id y cuántas veces va), para animar su viaje cuando cambia de lugar.
      const conControles = (ci) => (w, pi) => {
        if (!b) return pieza(w);
        const k = String(cuerpo(w)), n = (vistas.get(k) ?? 0) + 1;
        vistas.set(k, n);
        return piezaEditable(pieza(w), { clave: k + "#" + n, ci, pi, b, editar,
          alArrastrar: (e, caja) => arrastrar(e, { seccion, pieza: caja, propia: true, soltar: (d) => d && editar("llevar", [ci, pi], [d.ci, d.pi]) }) });
      };
      const g = el("div", { className: "columnas" }, ...cols.map((c) => { const ci = columnas.indexOf(c);
        const col = el("div", { className: "columna" }, b ? controlesDeColumna(b, ci, editar) : "", c.nombre ? el("h2", { textContent: c.nombre }) : "",
          ...c.widgets.map(conControles(ci)), b ? el("div", { className: "final-columna" }) : "");
        col.dataset.ci = ci;
        col.dataset.ancho = c.ancho ?? 1;
        return col; }));
      const anchos = (a.ajustable && anchosGuardados(a.id, cols.length)) || cols.map((c) => c.ancho ?? 1);
      ponerAnchos(g, anchos);
      if (a.ajustable) bordes(a.id, g);
      return g;
    };
    // Paso 70: con dos o más bloques se ve uno a la vez, con su selector arriba (bloques.js).
    let grilla;
    if (grupos.length > 1 && grupos.every((g) => g.b) && a.menu) {
      // Paso 213: con menu: true (Ajustes), los bloques se eligen en una lista a un lado (bloques.js).
      const { menu, redibujar: opciones } = menuDeBloques(a, grupos.map(({ b, cols }) => ({ b, grilla: grillaDe(cols) })));
      grilla = menu;
      redibujar.push(opciones);
    } else if (grupos.length > 1 && grupos.every((g) => g.b)) {
      selector = familiaDe(clavePagina, grupos.map(({ b, cols }) => ({ b, grilla: grillaDe(cols) }))).armar({ contenido: deLado, cambiar: bloques && ((id) => bloques.cambiar(id)), pedida: ctx.pedida ?? estaba, alElegir: (_, lado, solo) => {
        ctx.pedida = null;
        if (!solo && !seccion.classList.contains("oculto")) history.pushState(null, "", `#${a.id}:${selector.pestana()}`);
        ponerTipo();
      } });
      ctx.pedida = null;
      grilla = el("div", { className: "grupos-widgets" }, selector.selector, selector.escena);
      redibujar.push(selector.redibujar);
    } else grilla = grupos.length === 1 && !grupos[0].b ? grillaDe(grupos[0].cols)
      : el("div", { className: "grupos-widgets" }, ...grupos.map(({ b, cols }) => el("div", { className: "grupo-widgets" },
        b ? el("h2", { className: "titulo-bloque sobre-foto" }, b.icono ? icono(b.icono) : "", b.bloque) : "", grillaDe(cols))));
    const costado = lado.length ? el("aside", { className: "costado vidrio" }, botonCostado(), ...lado.flatMap((c) => c.widgets.flat().map(ventana))) : null;
    barra.replaceChildren(); // lo que puso la disposición anterior (ej. otra vista) no se queda
    armada.costado?.remove();
    if (b) {
      if (!edicion.isConnected) { barra.after(edicion); seccion.append(panel); }
      edicion.poner({ antes: ctx.antes.length, despues: ctx.despues.length, tuya: datos.disposiciones.has(llaveEditada(a)) });
    } else if (edicion?.isConnected) { edicion.remove(); panel.remove(); }
    seccion.classList.toggle("editando", !!b);
    if (armada.grilla) armada.grilla.replaceWith(grilla);
    else seccion.append(grilla);
    if (costado) cabeza.after(costado);
    seccion.classList.toggle("con-costado", !!costado);
    armada = { clave: claveArmada(columnas), grilla, costado, redibujar };
  }

  const guardado = "costado-cerrado:" + a.id;
  const leer = () => { try { return localStorage.getItem(guardado) === "1"; } catch { return false; } };
  seccion.classList.toggle("costado-cerrado", leer());
  function botonCostado() {
    const b = el("button", { className: "plegar", onclick: () => {
      const cerrado = seccion.classList.toggle("costado-cerrado");
      try { localStorage.setItem(guardado, cerrado ? "1" : "0"); } catch {}
      poner();
    } });
    const poner = () => { const c = seccion.classList.contains("costado-cerrado");
      b.textContent = c ? "›" : "‹"; b.title = c ? "Mostrar el costado" : "Esconder el costado"; b.ariaExpanded = String(!c); };
    poner();
    return b;
  }

  // Con pestañas, sus tarjetas van con las de sus subpáginas: si cambian, se arma de nuevo.
  const claveArmada = (columnas) => JSON.stringify([columnas, !!ctx.editando, ...(controles && pestanasDe(a).length ? [familiaDe(clavePagina, [{ b: { bloque: "" } }])?.firma] : [])]);
  // Sin pestañas, el selector sale solo si tiene subpáginas.
  function ponerTira() {
    if (!controles || pestanasDe(a).length) { tira.hidden = true; familia = null; return; }
    const suya = familiaDe(clavePagina), firma = suya?.firma ?? null;
    if (firma !== familia) { familia = firma; selector = suya?.armar({ contenido: deLado, cambiar: bloques && ((id) => bloques.cambiar(id)) }) ?? null; tira.replaceChildren(...(suya ? [selector.selector] : [])); }
    if (!tira.isConnected) barra.before(tira);
    tira.hidden = !suya || !!ctx.editando;
    selector?.redibujar();
  }
  // cambios (datos-vivos.js): qué cambió; se saltan las ventanas que no lo usan. Sin decirlo, o recién armada, todas.
  function dibujar(cambios) {
    const columnas = ctx.editando ?? disposicionDe(a), antes = armada;
    if (escena?.ocupado()) return; // moviendo algo en el lienzo: al soltar se dibuja
    if (claveArmada(columnas) !== armada.clave) armar(columnas);
    ponerTira();
    vistas?.marcar(columnas);
    // Paso 99: en el escritorio, de cuándo habla la sección («Esta semana») va chico arriba del nombre.
    titulo.replaceChildren(a.momento ? el("small", { className: "sobre-titulo", textContent: a.momento }) : "", a.titulo?.() ?? a.nombre);
    for (const r of armada.redibujar) if (armada !== antes || !r.ventana || leToca(r.ventana, cambios)) r();
    // Después de la grilla y fuera de ella: si se moviera con cada cambio, sus cajas se recargarían.
    if (bloques && !bloques.seccion.isConnected) armada.grilla.after(bloques.seccion);
    if (bloques) seguro(bloques.dibujar)();
    ponerTipo();
  }
  return { seccion, dibujar, ctx };
}
