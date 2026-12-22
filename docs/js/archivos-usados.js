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
      return [{ id: a.id, nombre, cambio: a.cambio === true, visto, detalle: `${a.cambio === true ? "Cambió" : visto ? "Encontró" : "Leyó"}: ${nombre}` }];
    }
    if (typeof a?.ruta === "string" && a.ruta.startsWith("/")) return [{ ruta: a.ruta, nombre: a.ruta.split("/").pop(), cambio: false, visto: false, detalle: `Leyó en el servidor: ${a.ruta}` }];
    return [];
  }).slice(0, 20);
}
// Lo que abrió o cambió va a la vista; lo que solo encontró, plegado. Si no abrió nada, lo encontrado es lo que hay: a la vista.
export function repartir(usados, max = 8) {
  const abiertos = usados.filter((a) => !a.visto), vistos = usados.filter((a) => a.visto);
  return abiertos.length ? { aLaVista: abiertos.slice(0, max), plegados: [...abiertos.slice(max), ...vistos] } : { aLaVista: vistos.slice(0, 3), plegados: vistos.slice(3) };
}
