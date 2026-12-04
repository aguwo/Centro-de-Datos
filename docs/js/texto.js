// Paso 140: leer el texto de un mensaje de Martita. Ella escribe en un Markdown corto (negritas, listas, enlaces, código)
// y lo que dice puede traer texto de afuera (una nota, un correo, una página). Por eso aquí NO se arma HTML: se parte el
// texto en piezas y martita.js las dibuja con textContent. Solo se aceptan enlaces http(s); lo demás queda como texto.
// Sin DOM, para poder probarlo en Node (tests/texto.test.mjs).
//
//   leerTexto(texto) -> [bloque, ...]
//     { tipo: "parrafo", piezas }               piezas: lo de abajo
//     { tipo: "lista", numerada, items: [piezas, ...] }
//     { tipo: "codigo", texto }                  un bloque entre ``` ```
//   piezas -> [{ tipo: "texto" | "negrita" | "cursiva" | "codigo", texto } | { tipo: "enlace", texto, url }, ...]

const VINETA = /^\s*[-*•]\s+(.*)$/, NUMERO = /^\s*\d+[.)]\s+(.*)$/;

export function leerTexto(texto) {
  const bloques = [], lineas = String(texto ?? "").replace(/\r\n?/g, "\n").split("\n");
  let parrafo = [], lista = null;
  const cerrarParrafo = () => { if (parrafo.length) bloques.push({ tipo: "parrafo", piezas: leerLinea(parrafo.join("\n")) }); parrafo = []; };
  const cerrarLista = () => { if (lista) bloques.push(lista); lista = null; };
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i];
    if (/^\s*```/.test(l)) { // bloque de código: hasta el siguiente ``` (o el final)
      cerrarParrafo(); cerrarLista();
      const dentro = [];
      for (i++; i < lineas.length && !/^\s*```/.test(lineas[i]); i++) dentro.push(lineas[i]);
      bloques.push({ tipo: "codigo", texto: dentro.join("\n") });
      continue;
    }
    const v = VINETA.exec(l), n = !v && NUMERO.exec(l);
    if (v || n) {
      cerrarParrafo();
      if (lista && lista.numerada !== !!n) cerrarLista();
      lista ??= { tipo: "lista", numerada: !!n, items: [] };
      lista.items.push(leerLinea((v || n)[1]));
      continue;
    }
    if (!l.trim()) { cerrarParrafo(); cerrarLista(); continue; }
    cerrarLista();
    // Los títulos (# …) se leen como una línea en negrita: en un chat no hacen falta tamaños.
    const titulo = /^\s*#{1,6}\s+(.*)$/.exec(l);
    parrafo.push(titulo ? `**${titulo[1].replace(/\*\*/g, "")}**` : l);
  }
  cerrarParrafo(); cerrarLista();
  return bloques;
}

// Lo de dentro de una línea. El orden importa: primero el código (lo de adentro no se lee), después enlaces y estilos.
const PIEZA = /`([^`\n]+)`|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*\n]+?)\*\*|(?<![\w*])[*_]([^*_\n]+?)[*_](?![\w*])|(https?:\/\/[^\s<>()]+[^\s<>().,;:!?¿¡"'»])/g;

export function leerLinea(linea) {
  const piezas = [];
  let desde = 0;
  const texto = (t) => { if (!t) return; const u = piezas.at(-1); if (u?.tipo === "texto") u.texto += t; else piezas.push({ tipo: "texto", texto: t }); };
  for (const m of linea.matchAll(PIEZA)) {
    texto(linea.slice(desde, m.index));
    const [todo, codigo, etiqueta, url, negrita, cursiva, suelta] = m;
    if (codigo) piezas.push({ tipo: "codigo", texto: codigo });
    else if (url) piezas.push({ tipo: "enlace", texto: etiqueta, url });
    else if (negrita) piezas.push({ tipo: "negrita", texto: negrita });
    else if (cursiva) piezas.push({ tipo: "cursiva", texto: cursiva });
    else if (suelta) piezas.push({ tipo: "enlace", texto: suelta, url: suelta });
    else texto(todo);
    desde = m.index + todo.length;
  }
  texto(linea.slice(desde));
  return piezas;
}
