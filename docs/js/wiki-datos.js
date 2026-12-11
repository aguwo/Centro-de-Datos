// Paso 272: lo que el apartado Wiki entiende de tus notas. La Wiki es la carpeta llamada «Wiki» y sus páginas son las
// notas de adentro: aquí no hay texto de nadie, todo sale de tu cuenta. El mapa se arma con las dos tablas de una página
// (una que empieza con «Pieza | Nivel» y otra con «De | A»), y la ficha de una pieza es la sección «## su nombre».
// Sin DOM, para poder probarlo en Node (tests/wiki.test.mjs).
import { leerTexto } from "./texto.js";

const plano = (t) => String(t ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

// Solo una carpeta TUYA (yo): en un proyecto compartido otra persona puede tener una «Wiki», y no debe tapar la tuya.
// Si tienes dos, gana la más antigua.
export const carpetaWiki = (nodos, yo) => (nodos ?? []).filter((n) => plano(n.titulo) === "wiki" && n.tipos?.clave !== "nota" &&
  (!n.owner_id || n.owner_id === yo) && nodos.some((h) => h.padre_id === n.id && h.tipos?.clave === "nota"))
  .sort((a, b) => String(a.creado_en).localeCompare(String(b.creado_en)))[0] ?? null;

// Las páginas, en orden de número: «Wiki 2» antes que «Wiki 10».
export function paginasDeWiki(nodos, yo) {
  const c = carpetaWiki(nodos, yo);
  return c ? nodos.filter((n) => n.padre_id === c.id && n.tipos?.clave === "nota")
    .sort((a, b) => a.titulo.localeCompare(b.titulo, "es", { numeric: true })) : [];
}

const FILA = /^\s*\|(.*)\|\s*$/;
const celdas = (l) => FILA.exec(l)[1].split("|").map((c) => c.trim());

// Una nota -> bloques: títulos y tablas aquí; párrafos, listas y código, como los lee el chat (texto.js).
export function leerPagina(texto) {
  const lineas = String(texto ?? "").replace(/\r\n?/g, "\n").split("\n"), bloques = [];
  let suelto = [], enCodigo = false;
  const cerrar = () => { bloques.push(...leerTexto(suelto.join("\n"))); suelto = []; };
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i];
    if (/^\s*```/.test(l)) enCodigo = !enCodigo;
    const titulo = !enCodigo && /^\s*(#{1,6})\s+(.*)$/.exec(l);
    if (titulo) { cerrar(); bloques.push({ tipo: "titulo", nivel: titulo[1].length, texto: titulo[2].replace(/\*\*|`/g, "") }); continue; }
    if (!enCodigo && FILA.test(l) && /^\s*\|[\s:|-]+\|\s*$/.test(lineas[i + 1] ?? "")) {
      cerrar();
      const cabeza = celdas(l), filas = [];
      for (i += 2; i < lineas.length && FILA.test(lineas[i]); i++) filas.push(celdas(lineas[i]));
      i--;
      bloques.push({ tipo: "tabla", cabeza, filas });
      continue;
    }
    suelto.push(l);
  }
  cerrar();
  return bloques;
}

// El mapa: { pagina, niveles: [{ nombre, piezas }], piezas, conexiones } o null si ninguna página trae las dos tablas.
export function leerMapa(paginas) {
  for (const pagina of paginas) {
    const tablas = leerPagina(pagina.contenido).filter((b) => b.tipo === "tabla");
    const con = (a, b) => tablas.find((t) => plano(t.cabeza[0]) === a && plano(t.cabeza[1]) === b);
    const p = con("pieza", "nivel"), c = con("de", "a");
    if (!p || !c) continue;
    const piezas = p.filas.filter((f) => f[0] && f[1]).map(([nombre, nivel, donde = "", corto = ""]) => ({ nombre, nivel, donde: plano(donde), corto }));
    const nombres = new Set(piezas.map((x) => x.nombre));
    // Una conexión a una pieza que no está en la tabla se salta: no hay dónde dibujarla.
    const conexiones = c.filas.filter(([de, a]) => nombres.has(de) && nombres.has(a))
      .map(([de, a, por = "", que = ""]) => ({ de, a, por, que, planeada: /planead|falta/i.test(por) }));
    const niveles = [...new Set(piezas.map((x) => x.nivel))].map((nombre) => ({ nombre, piezas: piezas.filter((x) => x.nivel === nombre) }));
    return piezas.length ? { pagina, niveles, piezas, conexiones } : null;
  }
  return null;
}

// La ficha de una pieza: lo que va bajo el título que lleva su nombre, hasta el siguiente título igual o más grande.
export function fichaDe(paginas, nombre) {
  for (const pagina of paginas) {
    const bloques = leerPagina(pagina.contenido);
    const i = bloques.findIndex((b) => b.tipo === "titulo" && plano(b.texto) === plano(nombre));
    if (i < 0) continue;
    const sigue = bloques.findIndex((b, j) => j > i && b.tipo === "titulo" && b.nivel <= bloques[i].nivel);
    return { pagina, bloques: bloques.slice(i + 1, sigue < 0 ? undefined : sigue) };
  }
  return null;
}

// Buscar: las páginas que tienen TODAS las palabras (sin importar tildes ni mayúsculas), con la línea donde aparece la
// primera. Las que la tienen en el título van antes.
export function buscarEnWiki(paginas, consulta) {
  const palabras = plano(consulta).split(/\s+/).filter(Boolean);
  if (!palabras.length) return paginas.map((pagina) => ({ pagina, trozo: "" }));
  return paginas.flatMap((pagina) => {
    const titulo = plano(pagina.titulo), todo = titulo + "\n" + plano(pagina.contenido);
    if (!palabras.every((p) => todo.includes(p))) return [];
    const linea = String(pagina.contenido ?? "").split("\n").find((l) => palabras.some((p) => plano(l).includes(p))) ?? "";
    const trozo = linea.replace(/[#*`|]+/g, " ").replace(/^\s*-\s+/, "").replace(/\s+/g, " ").trim();
    return [{ pagina, trozo: trozo.length > 90 ? trozo.slice(0, 90) + "…" : trozo, enTitulo: palabras.every((p) => titulo.includes(p)) }];
  }).sort((a, b) => b.enTitulo - a.enTitulo);
}
