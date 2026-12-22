// Paso 289: los archivos que Martita usó en una respuesta (martita_mensajes.datos.archivos, los deja su cerebro):
//   { id, titulo, tipo, cambio? }  → una nota o cosa del centro de datos (cambio: la creó o la cambió)
//   { ruta }                       → un archivo del servidor que leyó
// Función pura, con pruebas (tests/archivos-usados.test.mjs). Lo que venga raro se salta.
export function archivosDe(datos) {
  const lista = Array.isArray(datos?.archivos) ? datos.archivos : [];
  return lista.flatMap((a) => {
    if (typeof a?.id === "string" && typeof a.titulo === "string") {
      const nombre = a.titulo.trim() || "Sin título";
      return [{ id: a.id, nombre, cambio: a.cambio === true, detalle: `${a.cambio === true ? "Cambió" : "Leyó"}: ${nombre}` }];
    }
    if (typeof a?.ruta === "string" && a.ruta.startsWith("/")) return [{ ruta: a.ruta, nombre: a.ruta.split("/").pop(), cambio: false, detalle: `Leyó en el servidor: ${a.ruta}` }];
    return [];
  }).slice(0, 8);
}
