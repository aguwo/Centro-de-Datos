// Paso 212: las novedades («Qué hay de nuevo»). Plan de la web, tarea 0b.2. Tabla novedades (SQL 0044).
//   quizasNovedades  al entrar: si la web que tienes trae novedades destacadas que no has visto, las muestra en una
//                    ventana. Lo visto se guarda en preferencias, clave «novedades»: { vista: "0.12.8" }.
//                    Una cuenta sin esa preferencia ve solo las destacadas de los últimos 14 días (paso 217), no todo lo de antes.
//                    Después del aviso «Hay una versión nueva» (paso 153) la web se recarga, y es ahí donde sale.
//   novedades        la ventana de Ajustes → Novedades: todo lo publicado, lo más nuevo arriba. La cuenta dueña del
//                    servidor además ve sus borradores y escribe, cambia o borra (la base solo la deja a ella).
// Una novedad se muestra recién cuando tu web llega a esa versión: así se puede escribir antes de unir el PR.
// Paso 216: cada PR trae la suya en docs/novedades.json y se publica sola al unirlo; la tabla queda para corregir
// o agregar sin PR (si las dos tienen la misma versión, manda la de la base: version.js, juntarNovedades).
// El título y el texto se ponen con textContent: nunca como HTML.
import { db, el, avisar, sesion } from "./base.js";
import { VERSION, CAMBIOS, compararVersiones, porMostrar, juntarNovedades, FOTO_DE_NOVEDAD } from "./version.js";

const fechaLarga = (f) => new Date(f + "T12:00:00").toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" });

// Una novedad dibujada (en la ventana y en Ajustes).
function tarjeta(n, acciones) {
  return el("article", { className: "novedad" + (n.importancia === "destacada" ? " destacada" : "") + (n.publicada ? "" : " borrador") },
    el("header", {},
      el("span", { className: "nov-version", textContent: "v" + n.version }),
      el("span", { className: "nov-fecha", textContent: fechaLarga(n.fecha) }),
      n.publicada ? "" : el("span", { className: "nov-marca", textContent: "Borrador" }),
      acciones && n.origen === "repo" ? el("span", { className: "nov-marca", textContent: "Del PR" }) : "",
      n.importancia === "destacada" ? el("span", { className: "nov-marca", textContent: "Destacada" }) : ""),
    el("h3", { textContent: n.titulo }),
    n.foto && FOTO_DE_NOVEDAD.test(n.foto) && !n.foto.includes("..") ? el("img", { src: n.foto, alt: "", loading: "lazy", decoding: "async" }) : "",
    n.texto ? el("p", { className: "nov-texto", textContent: n.texto }) : "",
    acciones ?? "");
}

// Las del archivo (vienen con la web) y las de la base. Si falla una, se usan las otras.
async function delRepo() {
  try { const r = await fetch("novedades.json", { cache: "no-cache" }); return r.ok ? await r.json() : null; } catch { return null; }
}
async function traer() {
  const [archivo, base] = await Promise.all([delRepo(),
    db.from("novedades").select("version, fecha, titulo, texto, foto, importancia, publicada")]);
  if (!archivo && base.error) return null;
  return juntarNovedades(archivo, base.error ? [] : base.data);
}
async function vistaGuardada() {
  const { data, error } = await db.from("preferencias").select("valor").eq("clave", "novedades").maybeSingle();
  return error ? undefined : (data?.valor?.vista ?? null);
}
// Paso 217: con await. Antes se armaba la consulta y nunca se mandaba (Supabase solo la manda al esperarla), así que
// «lo que ya viste» no se guardaba y la ventana no salía nunca.
const marcarVista = async (version = VERSION) => { await
  db.from("preferencias").upsert({ clave: "novedades", valor: { vista: version }, actualizado: new Date().toISOString() }, { onConflict: "owner_id,clave" }); };

let revisada = false;
export async function quizasNovedades() {
  if (revisada) return;
  revisada = true;
  const vista = await vistaGuardada();
  if (vista === undefined) { revisada = false; return; } // la base no contestó: se intenta en la próxima entrada
  if (vista && compararVersiones(vista, VERSION) >= 0) return;
  const lista = await traer();
  if (!lista) return;
  const mostrar = porMostrar(lista, vista);
  if (!mostrar.length) return void marcarVista();
  // Si está abierta otra ventana (la bienvenida), espera a que se cierre.
  const abrir = () => document.querySelector("dialog[open]") ? setTimeout(abrir, 1500) : mostrarNovedades(mostrar);
  abrir();
}
// Al salir de la cuenta: la próxima que entre se revisa de nuevo.
export const olvidarNovedades = () => { revisada = false; };

// La ventana «Qué hay de nuevo» con estas novedades (exportada para mirarla con datos de ejemplo).
export function mostrarNovedades(lista) {
  const d = el("dialog", { className: "dialogo novedades-ventana vidrio", ariaLabel: "Qué hay de nuevo",
    onclose: () => { d.remove(); marcarVista(); } });
  d.append(el("div", { className: "nov-marco" },
    el("header", { className: "bien-cabeza" },
      el("h2", { textContent: "Qué hay de nuevo" }),
      el("p", { textContent: lista.length === 1 ? "Esto llegó desde la última vez que entraste." : `${lista.length} cosas llegaron desde la última vez que entraste.` })),
    el("div", { className: "nov-lista" }, ...lista.map((n) => tarjeta(n))),
    el("div", { className: "pie" },
      el("a", { href: CAMBIOS, target: "_blank", rel: "noopener", className: "chico saltar", textContent: "Todos los cambios" }),
      el("button", { type: "button", className: "principal", textContent: "Entendido", onclick: () => d.close() }))));
  document.body.append(d);
  d.showModal();
  // Paso 217: el foco en «Entendido» sin desplazar: que se lea desde arriba (en el celular, autofocus la abría ya bajada).
  d.querySelector(".pie .principal").focus({ preventScroll: true });
  d.scrollTop = 0;
}

// Ajustes → Novedades.
export function novedades(v) {
  const lista = el("div", { className: "nov-lista" });
  const escribir = el("div", { className: "nov-escribir" });
  v.append(el("p", { className: "pista", textContent: "Lo que trae cada versión de la web. Lo destacado te sale en una ventana la primera vez que entras." }),
    escribir, lista,
    el("p", { className: "version" }, el("a", { href: CAMBIOS, target: "_blank", rel: "noopener", textContent: "El registro completo de cambios" })));

  // Se traen una vez (y otra al saber si eres la dueña o al guardar), no cada vez que llegan tus datos.
  let todas = null;
  const dibujar = async (deNuevo) => {
    if (todas && deNuevo !== true) return;
    const r = await traer();
    if (!r) return lista.replaceChildren(el("p", { className: "pista", textContent: "Todavía no hay novedades." }));
    todas = r;
    const dueno = sesion.dueno === true;
    escribir.replaceChildren(...(dueno ? [el("button", { type: "button", className: "chico", textContent: "Escribir una novedad", onclick: () => formulario() }),
      el("small", { className: "pista", textContent: " Cada PR ya trae la suya (docs/novedades.json). Esto es para corregir o agregar sin PR." })] : []));
    const visibles = todas.filter((n) => n.publicada || dueno);
    lista.replaceChildren(...(visibles.length ? visibles.map((n) => tarjeta(n, dueno
      ? el("div", { className: "nov-acciones" }, el("button", { type: "button", className: "chico", textContent: n.origen === "repo" ? "Corregir" : "Editar", title: n.origen === "repo" ? "Guarda la corrección en la base: manda sobre la del PR" : "", onclick: () => formulario(n) }))
      : null)) : [el("p", { className: "pista", textContent: "Todavía no hay novedades." })]));
  };

  // Solo la cuenta dueña llega aquí (y la base igual lo exige).
  function formulario(n) {
    const nueva = !n;
    n ??= { version: VERSION, fecha: new Date().toLocaleDateString("en-CA"), titulo: "", texto: "", foto: "", importancia: "normal", publicada: false };
    const version = el("input", { value: n.version, required: true, pattern: "[0-9]+\\.[0-9]+\\.[0-9]+", ariaLabel: "Versión", readOnly: !nueva });
    const fecha = el("input", { type: "date", value: n.fecha, required: true, ariaLabel: "Fecha" });
    const titulo = el("input", { className: "titulo-grande", value: n.titulo, required: true, maxLength: 120, placeholder: "Título", ariaLabel: "Título" });
    const texto = el("textarea", { value: n.texto, rows: 5, maxLength: 4000, placeholder: "Qué cambia para quien usa la web, en simple", ariaLabel: "Texto" });
    const foto = el("input", { value: n.foto ?? "", placeholder: "novedades/v0-12-8.png (opcional, archivo dentro de docs/)", ariaLabel: "Foto",
      pattern: "[a-z0-9][a-z0-9\\/_.\\-]*\\.(png|jpe?g|webp)" });
    const destacada = el("input", { type: "checkbox", checked: n.importancia === "destacada" });
    const publicada = el("input", { type: "checkbox", checked: n.publicada });
    const d = el("dialog", { className: "dialogo vidrio", ariaLabel: nueva ? "Escribir una novedad" : "Editar novedad", onclose: () => d.remove() });
    const borrar = nueva || n.origen === "repo" ? "" : el("button", { type: "button", className: "peligro eliminar", textContent: "Borrar", onclick: async () => {
      if (!confirm(`¿Borrar la novedad de la v${n.version}?`)) return;
      const { error } = await db.from("novedades").delete().eq("version", n.version);
      if (error) return avisar(error.message);
      d.close(); avisar("Novedad borrada."); dibujar(true);
    } });
    d.append(el("form", { onsubmit: async (e) => {
      e.preventDefault();
      if (!nueva || !todas.some((x) => x.version === version.value) || confirm(`Ya hay una novedad para la v${version.value}. ¿Reemplazarla?`)) {
        const fila = { version: version.value.trim(), fecha: fecha.value, titulo: titulo.value.trim(), texto: texto.value.trim(),
          foto: foto.value.trim() || null, importancia: destacada.checked ? "destacada" : "normal", publicada: publicada.checked };
        const { error } = await db.from("novedades").upsert(fila, { onConflict: "version" });
        if (error) return avisar(error.message);
        d.close(); avisar(fila.publicada ? "Novedad publicada." : "Borrador guardado."); dibujar(true);
      }
    } },
    titulo,
    el("label", { className: "fila" }, "Versión", version, "Fecha", fecha),
    texto, foto,
    el("label", { className: "fila" }, destacada, "Destacada: sale en una ventana al entrar"),
    el("label", { className: "fila" }, publicada, "Publicada: la ven todas las cuentas"),
    el("div", { className: "pie" }, borrar,
      el("button", { type: "button", className: "chico", textContent: "Cancelar", onclick: () => d.close() }),
      el("button", { className: "principal", textContent: "Guardar" }))));
    document.body.append(d);
    d.showModal();
    titulo.focus();
  }

  document.addEventListener("dueno", () => dibujar(true));
  return () => dibujar();
}
