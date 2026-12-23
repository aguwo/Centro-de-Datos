// Paso 307: las páginas fijas de la web donde se puede poner un bloque programado (franja.js), con su id de apartados.js.
// Este archivo va igual en supabase/functions/mcp/paginas-fijas.js (tests/paginas-fijas.test.mjs revisa que no se separen).
// No están Ajustes ni Claves (ahí se dan permisos y se escribe la contraseña maestra: nada programado al lado), ni Archivos
// y el Mapa, que ocupan toda la pantalla.
export const PAGINAS_FIJAS = {
  hoy: "Hoy", semana: "Esta semana", productividad: "Productividad", "salud-hoy": "Salud hoy", "finanzas-hoy": "Finanzas hoy",
  proyectos: "Proyectos", universidad: "Universidad", salud: "Salud", finanzas: "Finanzas", wiki: "Wiki", servidor: "Servidor", historial: "Historial",
};
// En la tabla disposiciones: los bloques de esa página, con su orden y su tamaño ([{ programado, ancho, alto }], como en una
// página de carpeta), y una fila por cada uno que espera su lugar (lo dejó tu IA, o tú desde la ventana del bloque). Van en
// filas aparte para que nadie tenga que reescribir la lista, que puede estar abierta y a medio editar.
export const FIJOS = "programados:";
export const llaveDeFijos = (pagina) => FIJOS + pagina;
export const ESPERA = "bloque-en:";
export const llaveDeEspera = (pagina, bloque) => `${ESPERA}${pagina}:${bloque}`;
