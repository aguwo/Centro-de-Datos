// Paso 296: el formato de tus notas (Markdown corto), sin DOM para poder probarlo en Node (tests/nota-texto.test.mjs).
// La nota se guarda igual que siempre, como texto: así Martita y los demás la leen igual. Aquí se lee para dibujarla
// (notas-formato.js) y se calcula qué cambia al tocar un botón de la barra. Lo de dentro de una línea lo lee texto.js.
import { leerLinea } from "./texto.js";

const ITEM = /^(\s*)(?:([-*•])|(\d+)[.)])\s+(?:\[([ xX])\]\s+)?(.*)$/;
const TITULO = /^\s*(#{1,6})\s+(.*)$/, CITA = /^\s*>\s?(.*)$/, RAYA = /^\s*([-*_])(?:\s*\1){2,}\s*$/, CERCA = /^\s*```/;
const FILA = /^\s*\|(.*)\|\s*$/, bajoCabeza = (l) => FILA.test(l) && l.includes("-") && /^[\s:|-]+$/.test(l);
// «## Plan ##» es «Plan», pero «## C#» es «C#»: los # del final se van solo si hay un espacio antes.
function textoDeTitulo(l) {
  const m = TITULO.exec(l);
  if (!m) return null;
  const t = m[2].trimEnd();
  let i = t.length;
  while (t[i - 1] === "#") i--;
  return i < t.length && (i === 0 || /\s/.test(t[i - 1])) ? t.slice(0, i).trimEnd() : t;
}
const celdas = (l) => FILA.exec(l)[1].split("|").map((c) => leerLinea(c.trim()));
const enLineas = (t) => String(t ?? "").replace(/\r\n?/g, "\n").split("\n");

// leerNota(texto) -> [bloque, ...]; todos con «linea», la línea del texto donde empiezan (para editar justo ahí).
//   { tipo: "titulo", nivel, piezas } · { tipo: "parrafo" | "cita", piezas } · { tipo: "raya" } · { tipo: "codigo", texto }
//   { tipo: "tabla", cabeza: [piezas], filas: [[piezas]] }
//   { tipo: "lista", numerada, desde, items: [{ piezas, linea, hecho: null | true | false, dentro: [lista, ...] }] }
export function leerNota(texto) {
  const lineas = enLineas(texto), bloques = [];
  let suelto = null; // el párrafo o la cita que se va juntando
  let listas = []; // las listas abiertas, de afuera hacia adentro: [{ sangria, lista }]
  const cerrar = () => { if (suelto) bloques.push({ tipo: suelto.tipo, piezas: leerLinea(suelto.lineas.join("\n")), linea: suelto.linea }); suelto = null; listas = []; };
  const juntar = (tipo, l, linea) => { if (suelto?.tipo !== tipo) { cerrar(); suelto = { tipo, lineas: [], linea }; } suelto.lineas.push(l); };
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i];
    let m;
    if (CERCA.test(l)) {
      cerrar();
      const linea = i, dentro = [];
      for (i++; i < lineas.length && !CERCA.test(lineas[i]); i++) dentro.push(lineas[i]);
      bloques.push({ tipo: "codigo", texto: dentro.join("\n"), linea });
    } else if (!l.trim()) cerrar();
    else if ((m = TITULO.exec(l))) { cerrar(); bloques.push({ tipo: "titulo", nivel: m[1].length, piezas: leerLinea(textoDeTitulo(l)), linea: i }); }
    else if (RAYA.test(l)) { cerrar(); bloques.push({ tipo: "raya", linea: i }); }
    else if (FILA.test(l) && bajoCabeza(lineas[i + 1] ?? "")) {
      cerrar();
      const linea = i, cabeza = celdas(l), filas = [];
      for (i += 2; i < lineas.length && FILA.test(lineas[i]); i++) filas.push(celdas(lineas[i]));
      i--;
      bloques.push({ tipo: "tabla", cabeza, filas, linea });
    } else if ((m = ITEM.exec(l))) {
      if (suelto) cerrar();
      const sangria = m[1].replaceAll("\t", "    ").length, numerada = !!m[3];
      while (listas.length && listas.at(-1).sangria > sangria) listas.pop();
      let nivel = listas.at(-1);
      if (nivel && nivel.sangria === sangria && nivel.lista.numerada !== numerada) { listas.pop(); nivel = listas.at(-1); }
      if (!nivel || nivel.sangria < sangria) { // una lista nueva: adentro del último punto, o suelta
        const lista = { tipo: "lista", numerada, desde: numerada ? Number(m[3]) : 1, items: [], linea: i };
        (nivel ? nivel.lista.items.at(-1).dentro : bloques).push(lista);
        listas.push(nivel = { sangria, lista });
      }
      nivel.lista.items.push({ piezas: leerLinea(m[5]), linea: i, hecho: m[4] ? m[4] !== " " : null, dentro: [] });
    } else if ((m = CITA.exec(l))) juntar("cita", m[1], i);
    else juntar("parrafo", l, i);
  }
  cerrar();
  return bloques;
}

// Marcar o desmarcar la casilla de una línea. null si esa línea ya no es una casilla (la nota cambió mientras tanto).
export function marcarCasilla(texto, linea, hecho) {
  const lineas = enLineas(texto), m = ITEM.exec(lineas[linea] ?? "");
  if (!m?.[4]) return null;
  lineas[linea] = lineas[linea].replace(/\[[ xX]\]/, hecho ? "[x]" : "[ ]");
  return lineas.join("\n");
}

// ---------- La barra ----------
// darFormato(texto, ini, fin, accion) -> { desde, hasta, nuevo, ini, fin }: qué trozo se cambia, por qué, y qué queda elegido.
const MARCAS = { negrita: "**", cursiva: "*" };
const PREFIJO = { titulo: "## ", lista: "- ", numerada: "1. ", casilla: "- [ ] " };
const claseDe = (l) => {
  const m = ITEM.exec(l);
  return TITULO.test(l) ? "titulo" : m ? (m[4] ? "casilla" : m[3] ? "numerada" : "lista") : null;
};
export function darFormato(texto, ini, fin, accion) {
  if (accion in MARCAS) return ponerMarca(texto, ini, fin, MARCAS[accion]);
  if (accion === "enlace") {
    const elegido = texto.slice(ini, fin), es = /^https?:\/\/\S+$/.test(elegido);
    const nuevo = es ? `[enlace](${elegido})` : `[${elegido || "texto"}](https://)`;
    // Queda elegido lo que falta escribir: el nombre, o la dirección.
    return es || !elegido ? { desde: ini, hasta: fin, nuevo, ini: ini + 1, fin: ini + 1 + (es ? 6 : 5) }
      : { desde: ini, hasta: fin, nuevo, ini: ini + elegido.length + 3, fin: ini + elegido.length + 11 };
  }
  // Lo demás va por línea: se pone en todas las elegidas o, si todas lo tienen, se quita.
  const desde = texto.lastIndexOf("\n", ini - 1) + 1, corte = texto.indexOf("\n", Math.max(ini, fin - (fin > ini && texto[fin - 1] === "\n" ? 1 : 0)));
  const hasta = corte < 0 ? texto.length : corte;
  const lineas = texto.slice(desde, hasta).split("\n"), conTexto = lineas.filter((l) => l.trim());
  const quitar = conTexto.length > 0 && conTexto.every((l) => claseDe(l) === accion);
  let numero = 0;
  const nuevas = lineas.map((l) => {
    if (!l.trim() && lineas.length > 1) return l;
    const sangria = accion === "titulo" ? "" : /^\s*/.exec(l)[0], limpia = textoDeTitulo(l) ?? ITEM.exec(l)?.[5] ?? l.trim();
    return quitar ? sangria + limpia : sangria + (accion === "numerada" ? `${++numero}. ` : PREFIJO[accion]) + limpia;
  });
  const nuevo = nuevas.join("\n");
  if (ini !== fin) return { desde, hasta, nuevo, ini: desde, fin: desde + nuevo.length };
  const cursor = Math.max(desde, desde + nuevo.length - (hasta - ini)); // a la misma distancia del final de la línea
  return { desde, hasta, nuevo, ini: cursor, fin: cursor };
}
function ponerMarca(texto, ini, fin, marca) {
  const n = marca.length;
  while (ini < fin && /\s/.test(texto[ini])) ini++; // «** hola**» no se lee como negrita: los espacios quedan afuera
  while (fin > ini && /\s/.test(texto[fin - 1])) fin--;
  // ¿Ya la tiene justo afuera? Con «*» hay que mirar que no sea la mitad de un «**» (tres asteriscos son las dos).
  const cuenta = (i, paso) => { let k = 0; while (texto[i + k * paso] === "*") k++; return k; };
  const antes = cuenta(ini - 1, -1), despues = cuenta(fin, 1), tiene = (k) => (n === 2 ? k >= 2 : k === 1 || k === 3);
  if (tiene(antes) && tiene(despues)) return { desde: ini - n, hasta: fin + n, nuevo: texto.slice(ini, fin), ini: ini - n, fin: fin - n };
  // Una marca no cruza líneas: con varias elegidas, va en cada una (después de su viñeta).
  const nuevo = texto.slice(ini, fin).split("\n").map((l, i) => {
    if (i && !l.trim() || (!l && ini !== fin)) return l;
    const pre = /^\s*(?:#{1,6}\s+|(?:[-*•]|\d+[.)])\s+(?:\[[ xX]\]\s+)?)?/.exec(l)[0], resto = l.slice(pre.length).trimEnd();
    return pre + marca + resto + marca;
  }).join("\n");
  const varias = nuevo.includes("\n") || !nuevo.startsWith(marca);
  return { desde: ini, hasta: fin, nuevo, ini: varias ? ini : ini + n, fin: varias ? ini + nuevo.length : ini + nuevo.length - n };
}

// Enter dentro de una lista sigue la lista; en un punto vacío, la termina. null = un Enter normal.
export function alEnter(texto, pos) {
  const desde = texto.lastIndexOf("\n", pos - 1) + 1, m = ITEM.exec(texto.slice(desde, pos));
  if (!m) return null;
  const corte = texto.indexOf("\n", pos), resto = texto.slice(pos, corte < 0 ? texto.length : corte);
  if (!m[5].trim() && !resto.trim()) return { desde, hasta: pos, nuevo: "", ini: desde, fin: desde };
  const nuevo = `\n${m[1]}${m[3] ? `${Number(m[3]) + 1}.` : m[2]} ${m[4] ? "[ ] " : ""}`;
  return { desde: pos, hasta: pos, nuevo, ini: pos + nuevo.length, fin: pos + nuevo.length };
}
