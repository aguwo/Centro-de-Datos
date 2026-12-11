// Paso 272: el apartado Wiki. Arriba el mapa del sistema (tocar una pieza muestra con quién habla y su ficha);
// abajo el índice con buscador y la página abierta. Lo que dice sale de tus notas (wiki-datos.js) y se dibuja con
// textContent: nunca como HTML.
import { el, datos } from "./base.js";
import { abrirFicha } from "./ficha.js";
import { paginasDeWiki, leerPagina, leerMapa, fichaDe, buscarEnWiki } from "./wiki-datos.js";

const SVG = "http://www.w3.org/2000/svg";
const suave = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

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
  let paginas = [], mapa = null, abierta = null, elegida = null, firma = "", trazos = [];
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
    if (mover) hoja.scrollIntoView({ block: "nearest", behavior: suave() });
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
          const b = el("button", { type: "button", className: "wiki-pieza" + (p.donde === "planeado" ? " planeado" : ""), onclick: () => elegir(p.nombre) },
            el("strong", { textContent: p.nombre }), el("small", { textContent: p.corto }));
          b.dataset.pieza = p.nombre;
          return b;
        })));
      // Paso 273: cada nivel es un tramo de la pirámide; el ancho de su borde de arriba y de abajo, en %.
      const borde = (k) => 40 + (60 * k) / mapa.niveles.length + "%";
      fila.style.setProperty("--arriba", borde(i));
      fila.style.setProperty("--abajo", borde(i + 1));
      return fila;
    }));
    // Una línea por pareja; se crean una vez, así encenderlas y apagarlas se ve suave.
    const parejas = new Map();
    for (const c of mapa.conexiones) {
      const llave = [c.de, c.a].sort().join("|");
      parejas.set(llave, [...(parejas.get(llave) ?? []), c]);
    }
    trazos = [...parejas.values()].map((cs) => {
      const l = document.createElementNS(SVG, "path");
      if (cs.every((c) => c.planeada)) l.classList.add("planeada");
      return { l, de: cs[0].de, a: cs[0].a };
    });
    lineas.replaceChildren(...trazos.map((t) => t.l));
    marcar();
  }

  function elegir(nombre) {
    elegida = elegida === nombre ? null : nombre;
    marcar();
    // En pantallas angostas la ficha queda bajo el mapa: se asoma para que se note que pasó algo.
    if (elegida && matchMedia("(max-width: 900px)").matches) detalle.querySelector("h4")?.scrollIntoView({ block: "nearest", behavior: suave() });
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

  // Flechas rectas, de la orilla de una pieza a la orilla de la otra, por detrás de las demás. Se miden en la
  // pantalla, así sirven en cualquier ancho. Dos de la misma fila se unen por debajo, para no cruzar a la del medio.
  function trazar() {
    if (!mapa || !plano.clientWidth) return;
    const base = plano.getBoundingClientRect();
    const cajas = new Map([...plano.querySelectorAll(".wiki-pieza")].map((b) => {
      const r = b.getBoundingClientRect(), w = r.width / 2, h = r.height / 2;
      return [b.dataset.pieza, { x: r.left - base.left + w, y: r.top - base.top + h, w, h }];
    }));
    for (const { l, de, a } of trazos) {
      const p = cajas.get(de), q = cajas.get(a);
      let desde, antes, hasta, linea;
      if (Math.abs(p.y - q.y) < 8) {
        const abajo = Math.max(p.y + p.h, q.y + q.h) + 12;
        desde = [p.x, p.y + p.h];
        antes = [q.x, abajo];
        hasta = [q.x, q.y + q.h];
        linea = `M${desde}V${abajo}H${q.x}L${hasta}`;
      } else {
        const dx = q.x - p.x, dy = q.y - p.y;
        const orilla = (c) => Math.min(c.w / Math.abs(dx), c.h / Math.abs(dy)); // qué parte del camino queda dentro
        desde = antes = [p.x + dx * orilla(p), p.y + dy * orilla(p)];
        hasta = [q.x - dx * orilla(q), q.y - dy * orilla(q)];
        linea = `M${desde}L${hasta}`;
      }
      // La punta: dos trazos cortos hacia atrás desde donde llega.
      const angulo = Math.atan2(hasta[1] - antes[1], hasta[0] - antes[0]);
      const ala = (giro) => [hasta[0] - 8 * Math.cos(angulo + giro), hasta[1] - 8 * Math.sin(angulo + giro)];
      l.setAttribute("d", `${linea}M${ala(0.5)}L${hasta}L${ala(-0.5)}`);
      l.classList.toggle("activa", de === elegida || a === elegida);
    }
  }
  new ResizeObserver(trazar).observe(plano);

  return () => {
    const nuevas = paginasDeWiki(datos.nodos, datos.yo);
    const f = JSON.stringify([!!datos.cargado, nuevas.map((p) => [p.id, p.titulo, p.contenido])]);
    if (f === firma) return;
    firma = f;
    paginas = nuevas;
    mapa = leerMapa(paginas);
    nada.hidden = !datos.cargado || !!paginas.length;
    abajo.hidden = !paginas.length;
    if (!paginas.some((p) => p.id === abierta)) abierta = paginas[0]?.id ?? null;
    armarMapa();
    dibujarIndice();
    dibujarHoja();
  };
}
