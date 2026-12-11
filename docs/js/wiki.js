// Paso 272: el apartado Wiki. Arriba el mapa del sistema (tocar una pieza muestra con quién habla y su ficha);
// abajo el índice con buscador y la página abierta. Lo que dice sale de tus notas (wiki-datos.js) y se dibuja con
// textContent: nunca como HTML.
import { el, datos } from "./base.js";
import { abrirFicha } from "./ficha.js";
import { paginasDeWiki, leerPagina, leerMapa, fichaDe, buscarEnWiki } from "./wiki-datos.js";

const SVG = "http://www.w3.org/2000/svg";

function piezasDeTexto(piezas) {
  return piezas.map((p) => {
    if (p.tipo === "enlace") return el("a", { href: p.url, textContent: p.texto, target: "_blank", rel: "noopener" });
    const tag = { negrita: "strong", cursiva: "em", codigo: "code" }[p.tipo];
    return tag ? el(tag, { textContent: p.texto }) : p.texto;
  });
}
const enLinea = (texto) => piezasDeTexto(leerPagina(texto)[0]?.piezas ?? [{ tipo: "texto", texto }]);

function dibujarBloques(bloques) {
  return bloques.map((b) => {
    if (b.tipo === "titulo") return el(b.nivel <= 2 ? "h4" : "h5", { textContent: b.texto });
    if (b.tipo === "codigo") return el("pre", {}, el("code", { textContent: b.texto }));
    if (b.tipo === "lista") return el(b.numerada ? "ol" : "ul", {}, ...b.items.map((i) => el("li", {}, ...piezasDeTexto(i))));
    if (b.tipo === "tabla") return el("div", { className: "wiki-tabla" }, el("table", {},
      el("thead", {}, el("tr", {}, ...b.cabeza.map((c) => el("th", { textContent: c })))),
      el("tbody", {}, ...b.filas.map((f) => el("tr", {}, ...f.map((c) => el("td", {}, ...enLinea(c))))))));
    return el("p", {}, ...piezasDeTexto(b.piezas));
  });
}

export function wiki(v) {
  let paginas = [], mapa = null, abierta = null, elegida = null, firma = "";
  const plano = el("div", { className: "wiki-mapa" }), detalle = el("div", { className: "wiki-detalle" });
  detalle.setAttribute("aria-live", "polite");
  const zonaMapa = el("section", { className: "wiki-arriba", ariaLabel: "Mapa del sistema" }, plano, detalle);
  const buscar = el("input", { type: "search", placeholder: "Buscar en la Wiki", ariaLabel: "Buscar en la Wiki", oninput: () => dibujarIndice() });
  const indice = el("ul", { className: "wiki-indice" });
  const hoja = el("article", { className: "wiki-hoja" });
  const abajo = el("div", { className: "wiki-abajo" }, el("nav", { ariaLabel: "Páginas de la Wiki" }, buscar, indice), hoja);
  const nada = el("p", { className: "nada-seccion", textContent: "Para armar tu Wiki, crea en Archivos una carpeta llamada «Wiki» y escribe notas adentro." });
  const lineas = document.createElementNS(SVG, "svg");
  lineas.setAttribute("aria-hidden", "true");
  v.append(nada, zonaMapa, abajo);

  const abrir = (id, mover) => {
    abierta = id;
    dibujarIndice();
    dibujarHoja();
    if (mover) hoja.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  function dibujarIndice() {
    const salen = buscarEnWiki(paginas, buscar.value);
    indice.replaceChildren(...salen.map(({ pagina, trozo }) => {
      const b = el("button", { type: "button", onclick: () => abrir(pagina.id, true) }, el("span", { textContent: pagina.titulo }), trozo ? el("small", { textContent: trozo }) : "");
      b.setAttribute("aria-current", pagina.id === abierta ? "page" : "false");
      return el("li", {}, b);
    }));
    if (!salen.length) indice.append(el("li", { className: "nada-seccion", textContent: "Nada con esas palabras." }));
  }

  function dibujarHoja() {
    const p = paginas.find((x) => x.id === abierta);
    if (!p) return hoja.replaceChildren();
    hoja.replaceChildren(el("header", {}, el("h3", { textContent: p.titulo }),
      el("button", { type: "button", className: "wiki-editar", textContent: "Editar", onclick: () => abrirFicha(p.id) })),
    ...dibujarBloques(leerPagina(p.contenido)));
  }

  // ---------- el mapa ----------
  function armarMapa() {
    zonaMapa.hidden = !mapa;
    if (!mapa) return;
    if (!mapa.piezas.some((p) => p.nombre === elegida)) elegida = null;
    plano.replaceChildren(lineas, ...mapa.niveles.map((n, i) => {
      const fila = el("div", { className: "wiki-nivel" }, el("span", { className: "wiki-rotulo", textContent: n.nombre }),
        el("div", { className: "wiki-piezas" }, ...n.piezas.map((p) => {
          const b = el("button", { type: "button", className: "wiki-pieza " + p.donde, onclick: () => elegir(p.nombre) },
            el("strong", { textContent: p.nombre }), el("small", { textContent: p.corto }));
          b.dataset.pieza = p.nombre;
          return b;
        })));
      fila.style.setProperty("--i", i);
      return fila;
    }));
    marcar();
  }

  function elegir(nombre) {
    elegida = elegida === nombre ? null : nombre;
    marcar();
  }

  function marcar() {
    const suyas = elegida ? mapa.conexiones.filter((c) => c.de === elegida || c.a === elegida) : [];
    const cerca = new Set(suyas.flatMap((c) => [c.de, c.a]));
    plano.classList.toggle("con-elegida", !!elegida);
    for (const b of plano.querySelectorAll(".wiki-pieza")) {
      b.setAttribute("aria-pressed", String(b.dataset.pieza === elegida));
      b.classList.toggle("cerca", cerca.has(b.dataset.pieza));
    }
    trazar();
    dibujarDetalle(suyas);
  }

  function dibujarDetalle(suyas) {
    if (!elegida) return detalle.replaceChildren(el("p", { className: "wiki-pista", textContent: "Toca una pieza para ver qué hace y con quién habla." }));
    const ficha = fichaDe(paginas, elegida);
    const caja = el("div", { className: "wiki-ficha" }, el("h4", { textContent: elegida }),
      ...(ficha ? dibujarBloques(ficha.bloques) : []),
      suyas.length ? el("h5", { textContent: "Con quién habla" }) : "",
      el("ul", { className: "wiki-conexiones" }, ...suyas.map((c) => el("li", { className: c.planeada ? "planeada" : "" },
        el("strong", { textContent: c.de + " → " + c.a }), el("span", { textContent: [c.por, c.que].filter(Boolean).join(": ") })))));
    detalle.replaceChildren(caja);
  }

  // Las líneas van de centro a centro, por detrás de las piezas. Se miden en la pantalla, así sirven en cualquier ancho.
  function trazar() {
    if (!mapa || !plano.clientWidth) return;
    const base = plano.getBoundingClientRect();
    const centro = new Map([...plano.querySelectorAll(".wiki-pieza")].map((b) => {
      const r = b.getBoundingClientRect();
      // offset*: el lugar sin las animaciones de entrada ni el achique al apretar
      return [b.dataset.pieza, [r.left - base.left + r.width / 2, r.top - base.top + r.height / 2]];
    }));
    const vistas = new Set();
    lineas.replaceChildren(...mapa.conexiones.flatMap((c) => {
      const llave = [c.de, c.a].sort().join("|"), a = centro.get(c.de), b = centro.get(c.a);
      const activa = c.de === elegida || c.a === elegida;
      if (!a || !b || vistas.has(llave)) return [];
      vistas.add(llave);
      const medio = (a[1] + b[1]) / 2, l = document.createElementNS(SVG, "path");
      // Dos piezas de la misma fila se unen con un arco por arriba.
      l.setAttribute("d", Math.abs(a[1] - b[1]) < 8 ? `M${a}Q${(a[0] + b[0]) / 2},${a[1] - 56} ${b}` : `M${a}C${a[0]},${medio} ${b[0]},${medio} ${b}`);
      l.setAttribute("class", [activa && "activa", c.planeada && "planeada"].filter(Boolean).join(" "));
      return [l];
    }));
  }
  new ResizeObserver(trazar).observe(plano);

  return () => {
    const nuevas = paginasDeWiki(datos.nodos);
    const f = JSON.stringify(nuevas.map((p) => [p.id, p.titulo, p.contenido]));
    if (f === firma) return;
    firma = f;
    paginas = nuevas;
    mapa = leerMapa(paginas);
    nada.hidden = !!paginas.length;
    abajo.hidden = !paginas.length;
    if (!paginas.some((p) => p.id === abierta)) abierta = paginas[0]?.id ?? null;
    armarMapa();
    dibujarIndice();
    dibujarHoja();
  };
}
