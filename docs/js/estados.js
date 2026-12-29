// Paso 336: un nombre por estado en todas partes (planes, pasos, sesiones y tarjetas), cada uno con su dibujo (DIBUJOS de
// avance.js) y su color. No son los de las tareas (tabla.js, secciones.js): son los del avance de un plan.
export const ESTADO = {
  hacer: { nombre: "Por hacer", tono: "suave", dibujo: "hacer" },
  curso: { nombre: "Trabajando", tono: "acento", dibujo: "curso" },
  duda: { nombre: "Sin confirmar", tono: "aviso", dibujo: "nose" }, // mandado, sin prueba de que corra (senal.js)
  toca: { nombre: "Te toca", tono: "aviso", dibujo: "toca" },
  sigue: { nombre: "Listo para seguir", tono: "partir", dibujo: "sigue" },
  fallo: { nombre: "Falló", tono: "alerta", dibujo: "fallo" },
  listo: { nombre: "Terminado", tono: "bien", dibujo: "listo" },
  prep: { nombre: "En preparación", tono: "suave", dibujo: "prep" },
  quieto: { nombre: "Sin nada en marcha", tono: "suave", dibujo: "hacer" }, // empezado, sin nada que correr ni que comenzar de un toque
  falta: { nombre: "Falta algo", tono: "suave", dibujo: "hacer" },
  espera: { nombre: "Espera tu «sí»", tono: "aviso", dibujo: "toca" },
  perdido: { nombre: "Sin noticias", tono: "alerta", dibujo: "nose" },
  unir: { nombre: "Unir PR", tono: "aviso", dibujo: "toca" },
  sincomprobar: { nombre: "Sin comprobar", tono: "suave", dibujo: "toca" },
};
// Cómo va un plan (estadoDePlan, avance-datos.js) → su estado de arriba. «Falló» gana sobre «Te toca».
export function estadoVisibleDePlan(va) {
  if (!va) return null;
  if (va.pasos.includes("fallo")) return "fallo";
  if (va.estado === "toca") return "toca";
  if (va.estado === "ejecutando") return "curso";
  if (va.estado === "sinsenal") return "duda";
  if (va.estado === "terminado") return "listo";
  if (va.estado === "preparacion") return "prep";
  return va.comenzar ? "sigue" : "quieto";
}
// Paso 5 del gestor: a primera vista hay cinco estados. El nombre fino («Espera tu «sí»», «Sin confirmar») se ve al abrir.
// Lo que no se sabe si corre te toca a ti; lo recién mandado (6 s, senal.js) ya cuenta como trabajando.
const CINCO = { toca: "toca", espera: "toca", unir: "toca", sincomprobar: "toca", duda: "toca", curso: "curso", fallo: "fallo", perdido: "fallo", listo: "listo" };
export const aCinco = (k, partiendo = false) => (partiendo && k === "duda" ? "curso" : CINCO[k] ?? "hacer");

// El orden de la lista: por lo que importa. Los terminados van aparte.
export const ORDEN_DE_PLANES = ["fallo", "toca", "sigue", "curso", "duda", "quieto", "prep", "listo"];
