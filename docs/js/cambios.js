// Paso 344: «Ver qué cambió», para decidir sin leer código. Primero lo principal de un PR (qué cambia, para qué sirve, qué
// probar después de unirlo y las fotos de antes y después); plegado, el resto de su texto y sus líneas. Tocar una línea la comenta en el cuadro de su sesión. Lee la API pública de GitHub, como
// github.js. Todo lo de afuera va con textContent.
import { el, flotante } from "./base.js";
import { enlacePr } from "./github.js";
import { cargando } from "./carga.js";
import { fotosDeSesiones } from "./adjuntos.js";
import { lineasDeParche, comentarioDeLinea, lineasFijas, cosasQueProbar, restoDelCuerpo, parejasDeFotos, TOPE_LINEAS } from "./cambios-datos.js";

const API = "https://api.github.com/repos/aguwo/Centro-de-Datos/pulls";
async function pedir(url) {
  const r = await fetch(url, { headers: { Accept: "application/vnd.github+json" } });
  if (!r.ok) throw new Error(r.status === 403 || r.status === 429 ? "GitHub no deja consultar más por esta hora." : "GitHub no contestó.");
  return r.json();
}

function archivo(n, a, comentar) {
  const lineas = lineasDeParche(a.patch), van = lineas.slice(0, TOPE_LINEAS);
  return el("details", { className: "cambios-archivo" },
    el("summary", {}, el("span", { textContent: a.filename }), el("small", { textContent: `+${a.additions} −${a.deletions}` })),
    van.length ? el("div", { className: "cambios-lineas" }, ...van.map((l) => (l.signo === "@" ? el("p", { textContent: l.texto })
      : el("button", { type: "button", className: l.signo === "+" ? "mas" : l.signo === "-" ? "menos" : "", ariaLabel: `Comentar la línea ${l.numero}: ${l.texto}`,
        onclick: () => comentar(comentarioDeLinea(n, a.filename, l)) }, el("i", { textContent: l.numero }), el("span", { textContent: `${l.signo} ${l.texto}` })))))
      : el("p", { textContent: "Sin vista de las líneas: es binario o muy grande." }),
    lineas.length > van.length ? el("p", { textContent: "Hay más líneas: míralas en GitHub." }) : "");
}

async function fotos(caja, sesiones) {
  const van = parejasDeFotos(await fotosDeSesiones(sesiones));
  if (!van.length) return;
  const lado = (titulo, f, que) => (f ? el("figure", {}, el("a", { href: f.url, target: "_blank", rel: "noopener noreferrer" },
    el("img", { src: f.url, alt: `${titulo}: ${que}`, loading: "lazy" })), el("figcaption", { textContent: titulo })) : "");
  caja.replaceChildren(el("h4", { textContent: "Antes y después" }),
    ...van.map((p) => el("div", { className: "cambios-fotos" }, lado("Antes", p.antes, p.que), lado("Después", p.despues, p.que))));
}

// Lo principal del PR, en simple. Lo que su texto no dice, se dice; los PR de antes solo traen «Qué cambia».
function principal(pr) {
  const { cambia, para, probar, pruebas } = lineasFijas(pr.body), cosas = cosasQueProbar(probar);
  return [el("p", { className: "cambios-que", textContent: cambia || pr.title }),
    para ? el("p", { textContent: `Para qué sirve: ${para}` }) : "",
    el("h4", { textContent: pr.merged_at ? "Ya está unido. Prueba en la web" : "Después de unirlo, prueba en la web" }),
    cosas.length ? el("ul", { className: "cambios-probar" }, ...cosas.map((c) => el("li", { textContent: c }))) : el("p", { className: "cambios-nota", textContent: "Este PR no dice qué probar." }),
    pruebas ? el("p", { className: "cambios-nota", textContent: `Pruebas: ${pruebas}` }) : ""];
}

// n: el PR; sesiones: las que trabajaron en él; comentar(texto): lo lleva al cuadro de la sesión.
export function abrirCambios({ n, sesiones = [], comentar }) {
  const resumen = el("div", {}), imagenes = el("div", {}), resto = el("div", {}, cargando());
  const d = flotante(`Qué cambió en el PR #${n}`, resumen, imagenes, resto,
    el("p", {}, el("a", { href: enlacePr(n), target: "_blank", rel: "noopener noreferrer", textContent: "Ver en GitHub" })));
  d.classList.add("cambios");
  const elegir = (texto) => { d.close(); comentar(texto); };
  fotos(imagenes, sesiones).catch(() => {});
  Promise.all([pedir(`${API}/${Number(n)}`), pedir(`${API}/${Number(n)}/files?per_page=100`)]).then(([pr, van]) => {
    resumen.replaceChildren(...principal(pr).filter(Boolean));
    const texto = restoDelCuerpo(pr.body), cuantos = `${van.length} ${van.length === 1 ? "archivo" : "archivos"}`;
    resto.replaceChildren(el("details", { className: "cambios-resto" }, el("summary", { textContent: `Lo demás: ${texto ? "detalles y " : ""}${cuantos}` }),
      texto ? el("p", { className: "cambios-texto", textContent: texto }) : "",
      el("p", { className: "cambios-nota", textContent: "Toca una línea para comentarla: queda escrito en su sesión." }), ...van.map((a) => archivo(Number(n), a, elegir)),
      van.length >= 100 ? el("p", { textContent: "Hay más archivos: míralos en GitHub." }) : ""));
  }).catch((e) => resto.replaceChildren(el("p", { role: "alert", textContent: e.message || "No pude leer el PR." })));
}
