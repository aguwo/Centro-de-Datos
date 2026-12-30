// lo de la Galería que se puede probar sin pantalla.
const llano = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export function nombreDelMes(mes, hoy = new Date()) { // "2026-03-01" -> "Marzo" (con el año si no es este)
  const d = new Date(`${mes.slice(0, 7)}-15T12:00:00`);
  return llano(d.toLocaleDateString("es-CL", { month: "long" })) + (d.getFullYear() === hoy.getFullYear() ? "" : ` ${d.getFullYear()}`);
}
// La hora de donde se sacó la foto, no la de quien la mira.
export const fechaDeFoto = (f) => new Date(Date.parse(f.fecha) + (f.desfase || 0) * 3_600_000)
  .toLocaleString("es-CL", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
export const duracionDicha = (ms) => { const s = Math.round((ms || 0) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
// Los vínculos de un nodo, como los pide POST /v1/fotos/varias.
export function paraVarias(filas) {
  const de = (clase) => filas.filter((f) => f.clase === clase && !f.quitado).map((f) => f.immich_id);
  return { personas: de("persona"), ciudades: de("lugar"), fotos: de("foto") };
}
