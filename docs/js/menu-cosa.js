// Paso 264: el menú de una cosa, uno solo para toda la web (clic derecho, mantener el dedo, Mayús+F10 y «⋯»). Los
// grupos van siempre en este orden y lo que no aplica se esconde, sin mover lo demás:
//   1 Abrir · 2 Según su categoría · 3 Organizar · 4 Copiar · 5 Esta vista · Archivar (al final, en rojo).
// Aquí solo se decide qué sale y dónde, sin DOM: lo que hace cada opción lo pone clic-derecho.js.
import { sumarDias } from "./fechas.js";

// Une los grupos con una rayita entre los que tienen algo.
export const enGrupos = (...grupos) => grupos.map((g) => (g ?? []).filter(Boolean)).filter((g) => g.length)
  .flatMap((g, i) => (i ? ["-", ...g] : g));

// «Fecha ▸». h: { hoy, de (su día, si tiene), conHora, seRepite, diaVisto, tieneFecha }. Lo que se repite no se mueve
// desde aquí (se movería entero): solo se puede saltar el día que se está viendo.
export function opcionesDeFecha(h, hacer) {
  const a = (texto, dias) => {
    const d = sumarDias(h.hoy, dias);
    return d !== h.de && { texto, hacer: () => (h.de ? hacer.moverA(d) : hacer.ponerFecha(d)) };
  };
  if (h.seRepite) return h.diaVisto ? [{ texto: "Saltar solo este día", hacer: hacer.saltarDia }] : [];
  if (!h.de && !h.tieneFecha) return [];
  return [a("Hoy", 0), a("Mañana", 1), a("Próxima semana", 7), h.conHora && { texto: "Quitar la hora (todo el día)", hacer: hacer.quitarHora }].filter(Boolean);
}

// h: lo que es la cosa. hacer: lo que hace cada opción. lugar: lo que suma quien muestra el menú, cada parte en su
// grupo: { abrir: [], organizar: [], vista: [] }. Con puede = false (lector de un proyecto compartido) no sale nada
// que cambie datos.
export function menuDeCosa(h, hacer, lugar = {}) {
  const fecha = h.puede ? opcionesDeFecha(h, hacer) : [];
  return enGrupos(
    [hacer.abrir && { texto: "Abrir", atajo: lugar.atajoDeAbrir, hacer: hacer.abrir }, ...(lugar.abrir ?? [])],
    h.puede ? [
      h.tieneEstado && (h.hecha ? { texto: "Volver a abrir", hacer: hacer.reabrir } : { texto: "Marcar como hecha", hacer: hacer.completar }),
      fecha.length && { texto: "Fecha", sub: fecha },
      hacer.editarEvento && { texto: "Editar el evento…", hacer: hacer.editarEvento },
    ] : [],
    [
      ...(h.puede ? [
        { texto: "Cambiar el nombre", atajo: lugar.atajoDeNombre, hacer: hacer.renombrar },
        { texto: "Mover a…", hacer: hacer.mover },
        { texto: "Conectar con…", hacer: hacer.conectar },
        h.carpeta && { texto: "Ícono y color…", hacer: hacer.apariencia },
      ] : []),
      // Las páginas son tuyas (se guardan en tu cuenta): un lector también puede ponerlas y quitarlas.
      h.carpeta && (h.pagina ? { texto: "Dejar de ser página", hacer: hacer.dejarDeSer } : { texto: "Convertir en página", hacer: hacer.convertir }),
      ...(lugar.organizar ?? []),
    ],
    [{ texto: "Copiar el nombre", hacer: hacer.copiarNombre }, { texto: "Copiar el enlace", hacer: hacer.copiarEnlace }],
    lugar.vista,
    [h.puede && { texto: h.seRepite ? "Archivar (todas las veces)" : "Archivar", atajo: lugar.atajoDeArchivar, peligro: true, hacer: hacer.archivar }],
  );
}

// Varias cosas elegidas (Archivos): lo que se puede hacer con todas a la vez, en los mismos grupos.
export function menuDeVarias({ cuantas, porHacer, puede = true }, hacer, lugar = {}) {
  if (!puede) return []; // lector: nada de esto le sirve
  return enGrupos(
    [porHacer && { texto: porHacer > 1 ? `Marcar ${porHacer} como hechas` : "Marcar como hecha", hacer: hacer.completar }],
    [{ texto: "Mover a…", hacer: hacer.mover }, ...(lugar.organizar ?? [])],
    [{ texto: `Archivar ${cuantas}`, atajo: lugar.atajoDeArchivar, peligro: true, hacer: hacer.archivar }],
  );
}
