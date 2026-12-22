// Paso 289: los archivos que Martita usó en una respuesta (martita_mensajes.datos.archivos, los deja su cerebro):
//   { id, titulo, tipo, cambio? }  → una nota o cosa del centro de datos (cambio: la creó o la cambió)
//   { id, titulo, tipo, visto }    → solo le salió en una búsqueda (paso 291)
//   { ruta }                       → un archivo del servidor que leyó
// Funciones puras, con pruebas (tests/archivos-usados.test.mjs). Lo que venga raro se salta.
export function archivosDe(datos) {
  const lista = Array.isArray(datos?.archivos) ? datos.archivos : [];
  return lista.flatMap((a) => {
    if (typeof a?.id === "string" && typeof a.titulo === "string") {
      const nombre = a.titulo.trim() || "Sin título", visto = a.visto === true;
      return [{ id: a.id, nombre, tipo: String(a.tipo ?? ""), cambio: a.cambio === true, visto, detalle: `${a.cambio === true ? "Cambió" : visto ? "Encontró" : "Leyó"}: ${nombre}` }];
    }
    if (typeof a?.ruta === "string" && a.ruta.startsWith("/")) return [{ ruta: a.ruta, nombre: a.ruta.split("/").pop(), cambio: false, visto: false, detalle: `Leyó en el servidor: ${a.ruta}` }];
    return [];
  }).slice(0, 20);
}
// A la vista, hasta tres: lo que abrió o cambió; si no abrió nada, lo que encontró. El resto, plegado.
export function repartir(usados, max = 3) {
  const abiertos = usados.filter((a) => !a.visto), primero = (abiertos.length ? abiertos : usados).slice(0, max);
  return { aLaVista: primero, plegados: usados.filter((a) => !primero.includes(a)) };
}
// La lista completa, por lo que hizo con cada una. Los grupos vacíos no salen.
export function agrupar(usados) {
  return [["Guardó", usados.filter((a) => a.cambio)], ["Leyó", usados.filter((a) => !a.cambio && !a.visto)], ["Encontró al buscar", usados.filter((a) => a.visto && !a.cambio)]]
    .filter(([, notas]) => notas.length);
}
