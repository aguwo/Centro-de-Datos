// Los apartados de la web: cada uno es una sección del escritorio con su botón en el dock.
// Hay dos formas de armar uno:
//   con widgets  se anota aquí con sus "columnas" y listo: la sección se arma sola (widgets.js).
//   a mano       se escribe su <section id="..." class="apartado"> en index.html y se le da "dibujar".
// La carcasa (carcasa.js) arma el dock y cambia de apartado sola; no hay que tocarla.
//
//   id        el id de su <section> (y lo que aparece en la dirección: ...#mapa)
//   nombre    lo que dice la barra de arriba y la etiqueta del dock
//   icono     el nombre de su ícono en dibujos.js (ej. "salud")
//   columnas  (con widgets) [{ ancho, widgets: [...] }, ...]: las columnas de izquierda a derecha, cada una con
//             los widgets de arriba abajo. ancho es la proporción (3 y 2 = la primera un poco más ancha)
//   vistas    (con widgets, en vez de columnas) [{ nombre, columnas }, ...]: formas de ver el apartado entre las que
//             eliges arriba (paso 62). La primera es la de siempre. En el escritorio infinito (con lugar) se elige
//             en Ajustes (paso 81). En una columna, una lista de widgets va en una fila: ["a", ["b", "c"]]
//   titulo    (con widgets, opcional) qué dice arriba de la sección; sin esto, su nombre
//   dibujar   (a mano) se llama cada vez que llegan datos nuevos
//   alMostrar (opcional) se llama al entrar al apartado
//   iniciar   (opcional) se llama una vez, al empezar (para conectar sus botones y formularios)
//   nuevo     (opcional) qué tipos se crean desde aquí con "+ Nuevo" (claves, ej. ["tarea", "evento"]). Sin lista: todos
//   soloDueno (opcional) true: solo lo ve la cuenta dueña del servidor (paso 143)
//   sinBoton  (opcional) true: no sale en la barra, el buscador ni Ajustes (las páginas ponen sus botones, paso 249)
//   abajo     (opcional) true: su botón va pegado al fondo de la barra lateral y no se puede esconder (Archivos, Ajustes)
//   lugar     (opcional) [columna, fila] en el escritorio movible (escritorio.js). Los que tienen lugar se ven
//             juntos en el lienzo (en el teléfono, uno a la vez, deslizando de lado); los demás, a pantalla completa.
//             Paso 99: el escritorio muestra lo de ahora y lo rápido; el apartado guarda todo lo demás. El plan del escritorio:
//                            [1,0] Esta semana
//             [0,1] Productividad   [1,1] Hoy   [2,1] Salud hoy
//                            [1,2] Finanzas
//   momento   (opcional, con lugar) de cuándo habla la sección («Hoy», «Esta semana»): va chico sobre su título
//   menu      (opcional, con bloques) true: los bloques se eligen en un menú a un lado, no con tarjetas arriba (paso 213);
//             el bloque con inicio: true es el que se abre si no elegiste otro
//   editable  (opcional) false: sin «Editar apartado» (paso 117). Los que van a pantalla completa se pueden editar
//   abre      (opcional, con lugar) el apartado completo de esta sección: sale «Abrir Finanzas ›» junto al título
import { dibujar as dibujarMapa, ajustarMapa } from "./mapa.js";
import { dibujarCalendario, iniciarCalendario } from "./calendario.js";
import { semestreActual, pendienteDeLaU } from "./universidad.js";
import { BLOQUES, pendienteDeSalud } from "./salud.js";
import { pendienteDeHoy } from "./hoy.js";
import { BLOQUES as FINANZAS } from "./finanzas.js";
import { pendienteDelServidor } from "./servidor.js";
import { iniciarMartita, dibujarMartita, alAbrirMartita } from "./martita.js";
import { asistente } from "./asistente.js";
import { datos } from "./base.js";
import { VERSION } from "./version.js";
import { carpetaWiki } from "./wiki-datos.js";

export const APARTADOS = [
  {
    id: "hoy", nombre: "Hoy", lugar: [1, 1], nuevo: ["tarea", "evento", "habito"],
    titulo: () => new Date().toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" }),
    // Paso 94: dos vistas, que se eligen en Ajustes. Plan: tu semana en anillos y TODO lo de hoy (tareas, hábitos y
    // eventos, paso 96) en tarjetas que, al marcarlas, bajan al final; es la de siempre desde el paso 96. Clásica: solo
    // tareas (prioridades, también hoy y atrasadas). A la derecha, en las dos, el tiempo y tu día.
    vistas: [
      { nombre: "Plan", icono: "lista", columnas: [{ ancho: 3, widgets: ["plan-de-hoy"] }, { ancho: 2, widgets: ["el-tiempo", "tu-dia"] }] },
      { nombre: "Clásica", icono: "bloques", columnas: [{ ancho: 3, widgets: ["tareas-de-hoy"] }, { ancho: 2, widgets: ["el-tiempo", "tu-dia"] }] },
    ],
    icono: "sol",
    pendiente: pendienteDeHoy, // paso 120: su insignia en la barra (carcasa.js); al ser del escritorio, va en el botón Escritorio
  },
  // Paso 61: tus 7 días de un vistazo (semana.js), arriba de Hoy en el escritorio infinito.
  {
    id: "semana", nombre: "Esta semana", lugar: [1, 0], nuevo: ["evento", "tarea"],
    columnas: [{ widgets: ["lo-importante", "dias", "plantas"] }], // paso 99: las plantas con sed, que antes iban en el Resumen
    icono: "semana",
  },
  {
    id: "productividad", nombre: "Productividad", lugar: [0, 1], abre: "proyectos", nuevo: ["tarea", "proyecto"],
    columnas: [{ widgets: ["tareas"] }, { widgets: ["proyectos"] }],
    icono: "test",
  },
  // Paso 73: lo de hoy de Salud, a la derecha de Hoy en el escritorio infinito. Tocar una tarjeta abre Salud en ese bloque.
  {
    id: "salud-hoy", nombre: "Salud hoy", lugar: [2, 1], momento: "Hoy", abre: "salud", nuevo: ["habito", "alimento"], titulo: () => "Salud",
    // Paso 81: dos vistas, que se eligen en Ajustes. Bento: Dieta grande a la izquierda; a la derecha el peso y,
    // debajo, Ejercicio y Hábitos lado a lado. Anillos: los cuatro de un vistazo arriba y el detalle abajo.
    vistas: [
      { nombre: "Bento", icono: "bloques", columnas: [{ widgets: ["dieta-hoy"] }, { widgets: ["medidor-peso", ["entreno-hoy", "habitos-rapidos"]] }] },
      { nombre: "Anillos", icono: "objetivo", columnas: [{ widgets: ["anillos-salud", ["habitos-rapidos", "macros-hoy", "entreno-hoy"]] }] },
    ],
    icono: "salud",
  },
  // Paso 87: Finanzas de un vistazo, abajo de Hoy en el escritorio infinito: la semana a la izquierda; a la derecha
  // las categorías y, debajo, el próximo cobro y tu objetivo de ahorro lado a lado.
  {
    id: "finanzas-hoy", nombre: "Finanzas hoy", lugar: [1, 2], momento: "Esta semana", abre: "finanzas", nuevo: ["categoria", "cuenta"], titulo: () => "Finanzas",
    columnas: [{ widgets: ["finanzas-semana"] }, { ancho: 1.15, widgets: ["por-categoria", ["proximo-cobro", "meta-ahorro"]] }],
    icono: "billetera",
  },
  // Paso 35: una caja (área, ramo, proyecto...) completa, para verla entera y editarla. Va a pantalla completa.
  {
    id: "proyectos", nombre: "Proyectos", nuevo: ["proyecto", "tarea", "nota", "evento"],
    columnas: [{ widgets: ["galeria", "caja", "tablero", "dentro"] }], // la galería o, si abriste uno, el proyecto (paso 57)
    icono: "proyecto",
  },
  // Paso 46a: tus ramos del semestre (universidad.js). Las tarjetas; al tocar una, la página de ese ramo.
  {
    id: "universidad", nombre: "Universidad", nuevo: ["evento", "tarea", "nota"],
    titulo: () => ["Universidad", semestreActual()].filter(Boolean).join(" · "),
    columnas: [{ ancho: 3, widgets: ["ramos", "ramo"] }, { ancho: 1.1, widgets: ["lo-que-viene"] }],
    icono: "examen",
    pendiente: pendienteDeLaU,
  },
  // Paso 63: tu salud completa (salud.js). Va a pantalla completa.
  // Paso 69: tres bloques, Ejercicio, Hábitos y Dieta (paso 67, como Samsung Health); en cada uno, lo de hoy a la
  // izquierda y cómo vas a la derecha. Paso 70: se ve uno a la vez y se cambia con sus tarjetas (bloques.js).
  {
    id: "salud", nombre: "Salud", nuevo: ["habito", "alimento", "ejercicio", "rutina"],
    columnas: [
      BLOQUES.ejercicio,
      { nombre: "Hoy", ancho: 1, widgets: ["rutina", "semana-entreno"] },
      { nombre: "Cómo vas", ancho: 1.5, widgets: ["peso", "constancia-entreno"] },
      BLOQUES.habitos,
      { nombre: "Hoy", ancho: 1, widgets: ["habitos-hoy"] },
      { nombre: "Cómo vas", ancho: 1.5, widgets: ["cada-habito", "por-dia"] },
      BLOQUES.dieta,
      { nombre: "Hoy", ancho: 1, widgets: ["calorias-dia", "comidas-dia"] },
      { nombre: "Cómo vas", ancho: 1.5, widgets: ["equilibrio", "semana-comida", "despensa"] },
    ],
    icono: "salud",
    pendiente: pendienteDeSalud,
  },
  // Paso 83: tu plata (finanzas.js), como Salud: tres bloques, Gastos, Ahorro y Suscripciones, con lo de ahora a la
  // izquierda y cómo vas a la derecha. Va a pantalla completa.
  {
    id: "finanzas", nombre: "Finanzas", nuevo: ["categoria", "cuenta", "suscripcion"],
    columnas: [
      FINANZAS.gastos,
      { nombre: "Ahora", ancho: 1, widgets: ["semana-gasto", "movimientos"] }, // «Semana | Mes | Año» elige el período de todo Gastos
      { nombre: "Cómo vas", ancho: 1.25, widgets: ["en-que-gastas", "por-categoria", "semanas-gasto", "entra-sale"] }, // paso 99: la dona también aquí
      FINANZAS.ahorro,
      { nombre: "Ahora", ancho: 1, widgets: ["cuentas", "apartar"] },
      { nombre: "Cómo vas", ancho: 1.25, widgets: ["objetivo-ahorro", "historial-ahorro"] },
      FINANZAS.suscripciones,
      { nombre: "Este mes", ancho: 1, widgets: ["este-mes", "suscripciones"] },
      { nombre: "Cómo vas", ancho: 1.25, widgets: ["detectadas", "en-un-ano", "pausadas"] },
    ],
    icono: "billetera",
  },
  // Paso 101: todo tu árbol como carpetas (archivos.js), para llegar a cualquier rama aunque no tenga apartado propio.
  // Una sola ventana partida en tres, como el Explorador de Windows (paso 103): a la izquierda el árbol de carpetas
  // (en el celular se esconde y se navega con la ruta), al centro la carpeta abierta y a la derecha las propiedades de lo elegido.
  {
    id: "archivos", nombre: "Archivos", abajo: true, ajustable: true, // los bordes entre columnas se arrastran (paso 105)
    editable: false, // paso 117: es la herramienta para llegar a todo, no una plantilla
    columnas: [{ ancho: 0.95, widgets: ["arbol-carpetas"] }, { ancho: 2.6, widgets: ["carpeta"] }, { ancho: 1.05, widgets: ["propiedades-carpeta"] }],
    icono: "carpeta",
  },
  // Paso 249: una carpeta convertida en página (pagina.js). Es un solo apartado: cuál carpeta lo dice ctx.carpeta, y
  // en la dirección queda #pagina:<id>. En la barra hay un botón por página (carcasa.js).
  { id: "pagina", nombre: "Página", sinBoton: true, editable: false, columnas: [{ widgets: ["pagina-carpeta"] }], icono: "carpeta" },
  // Paso 272: cómo funciona todo lo tuyo (wiki.js). Su botón sale solo si tienes una carpeta «Wiki» con notas.
  {
    id: "wiki", nombre: "Wiki", editable: false, nuevo: ["nota"], columnas: [{ widgets: ["wiki"] }],
    get sinBoton() { return !carpetaWiki(datos.nodos, datos.yo); },
    get nuevoDentro() { return carpetaWiki(datos.nodos, datos.yo)?.id; }, // «+ Nuevo» deja la nota dentro de la Wiki
    icono: "libro",
  },
  // Las fotos de la galería del servidor (fotos.js). La galería es de la cuenta dueña del servidor.
  {
    id: "fotos", nombre: "Galería", soloDueno: true, editable: false, nuevo: ["nota"], columnas: [{ widgets: ["fotos"] }], icono: "imagen",
  },
  // Paso 137: el servidor de la casa, en vivo (servidor.js). Va a pantalla completa. A la izquierda cómo está ahora, su
  // historia y lo que más gasta; a la derecha qué corre en él. Su insignia avisa si no responde o si algo se cayó.
  {
    id: "servidor", nombre: "Servidor", nuevo: ["tarea", "nota"],
    soloDueno: true, // paso 143: solo para la cuenta dueña del servidor (base.js, sesion.dueno)
    // Paso 137b: dos vistas, arriba: el estado (lo de siempre, ahora con sus tareas programadas) y sus archivos.
    vistas: [
      { nombre: "Estado", icono: "chip", columnas: [
        { ancho: 2.6, widgets: ["servidor-cabecera", "servidor-medidores", "servidor-historia", ["servidor-procesos", "servidor-red"]] },
        { ancho: 1.2, widgets: ["servidor-servicios", "servidor-sistema", "servidor-tareas"] },
      ] },
      { nombre: "Archivos", icono: "carpeta", columnas: [{ widgets: ["servidor-cabecera", "servidor-archivos"] }] },
      // Paso 220: cómo se usa Claude Code en el servidor y dónde se van los tokens (flujo.js).
      { nombre: "Flujo", icono: "resumen", columnas: [
        // Paso 235: arriba los números de la semana y los días; después cómo gastar menos y las sesiones.
        { ancho: 2.2, widgets: ["flujo-resumen", "flujo-dias", "flujo-alertas", "flujo-sesiones"] },
        { ancho: 1.2, widgets: ["flujo-tendencia", "flujo-metas", "flujo-herramientas", "flujo-numeros"] },
      ] },
    ],
    icono: "chip",
    pendiente: pendienteDelServidor,
  },
  {
    // Paso 281: todo lo que cambió, quién lo hizo y desde dónde, con «Deshacer» (historial.js).
    id: "historial", nombre: "Historial", editable: false, columnas: [{ widgets: ["historial"] }], icono: "reloj",
  },
  {
    // Paso 285: tus claves, cifradas en el navegador con tu contraseña maestra (boveda.js).
    id: "claves", nombre: "Claves", editable: false, columnas: [{ widgets: ["boveda"] }], icono: "candado",
  },
  {
    id: "mapa", nombre: "Mapa", dibujar: dibujarMapa, alMostrar: () => ajustarMapa(true),
    icono: "red",
  },
  // Paso 53: cómo se ve la web (modo, color, fondo, vidrio, letra) y tu cuenta (ajustes.js y apariencia.js). Paso 143: tu IA.
  // Paso 145: tu asistente (nombre y logo, asistente.js). Paso 212: las novedades de cada versión (novedades.js).
  // Paso 215: reportar un problema o una idea, y tus reportes (reportes.js).
  // Paso 213: en grupos, con un menú a un lado (bloques.js, menuDeBloques): se ve un grupo a la vez, sin columnas
  // desparejas. En el teléfono primero la lista y, al tocar uno, su página. No se edita: es una herramienta, no una plantilla.
  {
    id: "ajustes", nombre: "Ajustes", abajo: true, menu: true, editable: false,
    columnas: [
      { bloque: "Tu cuenta", icono: "persona", resumen: () => {
        const p = datos.perfiles.get(datos.yo);
        return { detalle: p?.usuario ? "@" + p.usuario : "Tu foto, tu @usuario y salir" };
      } }, { widgets: ["cuenta"] },
      { bloque: "Apariencia", icono: "sol", inicio: true, resumen: () => ({ detalle: "Estilo, modo, color, fondo y letra" }) }, { widgets: ["modo", "fondo", "ventanas"] },
      { bloque: "Barra y escritorio", icono: "escritorio", resumen: () => ({ detalle: "La barra lateral y sus vistas" }) }, { widgets: ["barra", "vistas"] },
      { bloque: "Tu asistente", icono: "martita", resumen: () => ({ detalle: asistente().nombre }) }, { widgets: ["tu-asistente"] },
      { bloque: "Tu IA", icono: "red", resumen: () => ({ detalle: "Claude, ChatGPT u otra" }) }, { widgets: ["tu-ia"] },
      { bloque: "Bloques programados", icono: "bloques", resumen: () => ({ detalle: "Los que hace tu IA: permisos y apagar" }) }, { widgets: ["bloques-programados"] }, // paso 306
      { bloque: "Novedades", icono: "estrella", resumen: () => ({ detalle: "Versión v" + VERSION }) }, { widgets: ["novedades"] },
      { bloque: "Reportes", icono: "alerta", resumen: () => ({ detalle: "Algo falla o una idea" }) }, { widgets: ["reportes"] },
    ],
    // En el teléfono, volver a Ajustes (desde la barra) muestra la lista, no la última página que abriste.
    alMostrar: () => document.querySelector("#ajustes .menu-bloques")?.classList.remove("en-pagina"),
    icono: "ajustes",
  },
];

// Los cajones: paneles que salen desde la derecha sin dejar el apartado donde estás (el calendario, Martita).
// Su botón redondo está abajo a la derecha (paso 124), no en la barra. Cada uno es un <aside id="..." class="cajon">.
//   iniciar   se llama una vez, al empezar
//   dibujar   se llama al abrirlo y cada vez que llegan datos nuevos (si está cerrado, no hace nada)
//   alAbrir   (opcional) se llama solo al abrirlo (ej. poner el cursor en el chat)
//   propio    (opcional) true: ya tiene su botón en la barra (Martita): no lleva botón redondo
export const CAJONES = [
  // Paso 140: Martita, sus avisos y el chat (martita.js). Se abre con su botón, arriba en la barra.
  {
    id: "martita", nombre: "Martita", iniciar: iniciarMartita, dibujar: dibujarMartita, alAbrir: alAbrirMartita, propio: true,
    icono: "martita",
  },
  {
    id: "calendario", nombre: "Calendario", iniciar: iniciarCalendario, dibujar: dibujarCalendario,
    icono: "calendario",
  },
];
