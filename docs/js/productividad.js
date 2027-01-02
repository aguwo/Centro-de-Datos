// Los widgets de Productividad (paso 32): tus proyectos y sus tareas. Comparten ctx (widgets.js):
// ctx.area es el chip elegido y ctx.filtro, el chip o uno de sus proyectos: lo que muestra "tareas".
// Viven en ctx y no dentro del widget para que no se pierdan si la ventana se vuelve a armar.
//   proyectos  una fila de chips: tus áreas (Proyectos, Universidad...) y al final Todas y Sin proyecto. Elegir uno filtra las tareas
//              y muestra debajo solo sus proyectos, tópicos y ramos, cada uno con su color, su avance, cuántas
//              tareas van atrasadas y la próxima. Tocar uno lo filtra (tocarlo de nuevo vuelve al área).
//              Soltar una tarea encima de un chip o un proyecto la mueve ahí. Un proyecto sin nada pendiente se puede cerrar.
//              Las áreas se ordenan arrastrando un chip sobre otro; el orden queda en cada área (nodos.orden).
//              Paso 37c: los objetivos del área van primero y agrupan lo que les aporta (sus proyectos y ramos);
//              lo que no aporta a ninguno queda abajo. Tocar un objetivo filtra las tareas de todo lo suyo.
//              Los subproyectos (un proyecto, tópico o ramo dentro de otro) van debajo del suyo, con sangría.
//   tareas     las del filtro, por grupo (atrasadas, hoy, próximas, sin fecha; las hechas, plegadas).
//              "Agregar tarea" entiende fechas escritas ("dentista mañana 10:00") y deja la tarea en lo elegido.
//   orden      (paso 254) en cada ventana se elige: por fecha, alfabético o a mi manera (arrastrando una sobre otra).
// Lo del Inbox no aparece aquí: son los post-its (postits.js).
import { el, datos, dia, cajasDe, areaDe, areasEnOrden, proyectoDe, colorDe, colorDeProyecto, irA, conNodo } from "./base.js";
import { hoyTexto, corto } from "./fechas.js";
import { cambiar, mover, ordenar } from "./acciones.js";
import { listaDeTareas, seccion, porFecha, agregarTarea } from "./tareas.js";
import { esObjetivo, aportesDe, comoVa } from "./objetivos.js";
import { anidar } from "./arbol.js";
import { ORDENES, comparador, moverEn } from "./orden.js";
import { menuEn } from "./menu.js";
import { preferencia, cambiar as preferir } from "./apariencia.js";

export const LISTADOS = ["proyecto", "topico", "ramo"]; // lo que aparece bajo cada área (paso 36b: los ramos también; paso 110: son su propia categoría)
export const TODAS = "todas", SIN = "sin"; // los filtros que no son un proyecto ni un área
export const NOMBRE = { [TODAS]: "Todas", [SIN]: "Sin proyecto" };
export const filtroDe = (ctx) => ctx.filtro ?? TODAS;
export const enCaja = (id) => id !== TODAS && id !== SIN;
export const nombreDe = (id) => NOMBRE[id] ?? datos.nodo.get(id)?.titulo ?? "";

export const deTipo = (clave) => datos.nodos.filter((n) => n.tipos.clave === clave && n.estado !== "Inbox");
// Las tareas de un filtro: todas, las que no están en ningún proyecto, o las que están dentro de esa caja (a cualquier profundidad).
// Un objetivo (paso 37b) cuenta como caja junto con lo que le aporta: sus tareas son las de esos proyectos y ramos.
const cajas = (id) => [id, ...(esObjetivo(datos.nodo.get(id)) ? aportesDe(id).map((a) => a.id) : [])];
export const de = (id) => deTipo("tarea").filter((n) => (id === TODAS ? true : id === SIN ? !proyectoDe(n.id) : cajas(id).some((c) => cajasDe(n.id).includes(c))));

// Cómo va un filtro: cuántas tareas tiene, cuántas hechas y atrasadas, y cuál es la próxima.
export function resumen(id) {
  const hoy = hoyTexto(), ts = de(id), abiertas = ts.filter((n) => n.estado !== "Hecho").sort(porFecha);
  return { total: ts.length, hechas: ts.length - abiertas.length, abiertas: abiertas.length,
    atrasadas: abiertas.filter((n) => dia(n.fecha) && dia(n.fecha) < hoy).length, proxima: abiertas.find((n) => n.fecha) ?? abiertas[0] };
}
export const cuenta = (r) => [r.atrasadas && `${r.atrasadas} atrasada${r.atrasadas > 1 ? "s" : ""}`, `${r.hechas} de ${r.total}`].filter(Boolean).join(" · ");

// ---------- el orden (paso 254) ----------
export const DE_TAREA = (n) => ({ id: n.id, nombre: n.titulo, fecha: n.fecha });
export const DE_PROYECTO = (p) => ({ id: p.id, nombre: p.nombre, fecha: p.proxima?.fecha });
const ordenDeTareas = () => comparador(preferencia().ordenTareas, preferencia().misTareas, DE_TAREA);

// El botón que dice cómo están ordenadas y deja elegir otra forma. cual = "ordenTareas" o "ordenProyectos".
function botonDeOrden(cual, que, redibujar) {
  const b = el("button", { type: "button", className: "pildora orden", ariaHasPopup: "menu",
    onclick: (e) => menuEn(e, Object.entries(ORDENES).map(([id, texto]) => ({ texto, marcado: preferencia()[cual] === id,
      hacer: () => { preferir({ [cual]: id }); redibujar(); } }))) });
  const poner = () => {
    const nombre = ORDENES[preferencia()[cual]] ?? ORDENES.fecha;
    b.textContent = nombre + " ▾";
    b.title = `Orden de ${que}: ${nombre.toLowerCase()}` + (preferencia()[cual] === "mio" ? " (arrastra una sobre otra del mismo grupo)" : "");
    b.ariaLabel = b.title;
  };
  return [b, poner];
}
// Soltar «id» sobre «sobre» en «a mi manera»: se guarda el orden de todas, con esa en su puesto nuevo.
export function acomodar(lista, cosas, de, id, sobre, redibujar) {
  const ids = [...cosas].sort(comparador("mio", preferencia()[lista], de)).map((x) => x.id);
  preferir({ [lista]: moverEn(ids, id, sobre).slice(0, 600) });
  redibujar();
}

// ---------- tareas ----------
export function tareasDelFiltro(v, ctx) {
  // Agregar: queda por hacer, con la fecha que hayas escrito, y dentro de lo que tengas elegido.
  const { form, cuando: vista, campo } = agregarTarea(() => (enCaja(filtroDe(ctx)) ? filtroDe(ctx) : undefined));
  // El proyecto elegido se puede abrir completo en la página Proyectos.
  const abrir = el("button", { className: "abrir", textContent: "Abrir ↗", title: "Ver y editar todo en Proyectos",
    onclick: () => irA("proyectos", { caja: filtroDe(ctx) }) });
  const lista = el("div", { className: "desliza grupos" });
  const [orden, ponerOrden] = botonDeOrden("ordenTareas", "las tareas", () => ctx.cambiar({}));
  v.querySelector("h3").append(orden, abrir);
  v.append(form, vista, lista);
  // Arrastrar una tarea sobre otra (solo en «a mi manera»). El resto de lo que se puede soltar sigue igual.
  const encima = (e) => preferencia().ordenTareas === "mio" && e.target.closest(".tareas li[data-id]");
  lista.ondragover = (e) => { if (encima(e)) e.preventDefault(); };
  lista.ondrop = (e) => {
    const li = encima(e), id = e.dataTransfer.getData("text/plain");
    if (!li || datos.nodo.get(id)?.tipos.clave !== "tarea") return;
    e.preventDefault();
    acomodar("misTareas", deTipo("tarea").filter((n) => n.estado !== "Hecho"), DE_TAREA, id, li.dataset.id, () => ctx.cambiar({}));
  };

  return () => {
    ponerOrden();
    const f = filtroDe(ctx), hoy = hoyTexto(), ts = de(f).sort(ordenDeTareas()), abiertas = ts.filter((n) => n.estado !== "Hecho");
    v.sub.textContent = `${nombreDe(f)} · ${cuenta(resumen(f))}`;
    abrir.hidden = datos.nodo.get(f)?.tipos.clave !== "proyecto"; // Proyectos muestra solo proyectos
    campo.placeholder = enCaja(f) ? `Agregar tarea a ${nombreDe(f)}…` : "Agregar tarea…";
    const cuando = (n) => (dia(n.fecha) ? (dia(n.fecha) < hoy ? "atrasadas" : dia(n.fecha) === hoy ? "hoy" : "proximas") : "sinFecha");
    const grupo = (g) => abiertas.filter((n) => cuando(n) === g);
    const opciones = { sinCaja: datos.nodo.get(f)?.tipos.clave === "proyecto", conFecha: true }; // dentro de un proyecto no hace falta decir cuál
    const hechas = ts.filter((n) => n.estado === "Hecho");
    lista.replaceChildren(
      ...seccion("Atrasadas", listaDeTareas(grupo("atrasadas"), { ...opciones, atrasada: true }), "alerta"),
      ...seccion("Hoy", listaDeTareas(grupo("hoy"), { ...opciones, conFecha: false })),
      ...seccion("Próximas", listaDeTareas(grupo("proximas"), opciones)),
      ...seccion("Sin fecha", listaDeTareas(grupo("sinFecha"), opciones)),
      hechas.length ? el("details", { className: "hechas" }, el("summary", { textContent: `Hechas (${hechas.length})` }), listaDeTareas(hechas, opciones)) : "",
      abiertas.length || hechas.length ? "" : el("p", { className: "vacio entero", textContent: "No hay tareas aquí. Agrega la primera arriba." }));
  };
}

// ---------- proyectos ----------
export function areasYProyectos(v, ctx) {
  const chips = el("div", { className: "pildoras", role: "group", ariaLabel: "Áreas" });
  const lista = el("ul", { className: "desliza proyectos" });
  const [orden, ponerOrden] = botonDeOrden("ordenProyectos", "los proyectos", () => ctx.cambiar({}));
  let proyectosDeAhora = []; // para ordenarlos a mano
  v.append(chips, el("div", { className: "barra-orden" }, orden), lista);
  let primera = TODAS; // el primer chip: lo que se ve si no has elegido nada
  const areaElegida = (p = primera) => ctx.area ?? p;
  const elegir = (filtro, area = areaElegida()) => ctx.cambiar({ filtro, area });

  // Un chip: elige el área (y con eso, qué proyectos se ven y qué tareas).
  const chip = (c) => {
    const b = el("button", { textContent: c.nombre, title: cuenta(c), ariaPressed: String(c.id === areaElegida()),
      onclick: () => elegir(c.id, c.id) });
    if (c.atrasadas) b.classList.add("con-atrasadas");
    if (c.nodo) {
      b.draggable = true; // arrastrar un área sobre otra las reordena
      b.ondragstart = (e) => e.dataTransfer.setData("text/plain", c.id);
      recibir(b, c);
    }
    return b;
  };
  // Un objetivo: anillo, "Objetivo · cuánto llevas", su barra con la rayita de hoy, y debajo lo que le aporta.
  const objetivo = (o, suyos) => {
    const va = comoVa(o);
    const barra = el("span", { className: "barra-p" }, el("span", { style: `width: ${Math.min(1, Math.max(0, va.avance ?? 0)) * 100}%` }));
    if (va.tiempo !== null) barra.append(el("i", { className: "hoy", style: `left: ${va.tiempo * 100}%` }));
    const b = el("button", { className: "filtro", ariaPressed: String(o.id === filtroDe(ctx)),
      title: va.tiempo === null ? va.texto : `${va.texto} · pasó el ${Math.round(va.tiempo * 100)} % del tiempo`,
      onclick: () => elegir(filtroDe(ctx) === o.id ? areaElegida() : o.id) },
      el("span", { className: "nombre" }, el("i", { className: "anillo" }), o.titulo),
      el("span", { className: "meta", textContent: `Objetivo · ${va.texto}` }), barra);
    const li = el("li", { className: "objetivo" + (va.atrasado ? " atrasado" : "") }, b,
      el("ul", { className: "aportan" }, ...(suyos.length ? arbol(suyos) : [el("li", { className: "vacio", textContent: "Nada le aporta todavía." })])));
    li.style.setProperty("--objetivo", colorDe("objetivo"));
    recibir(b, { id: o.id, nodo: o });
    conNodo(b, o); // paso 166: clic derecho para editarlo
    return li;
  };
  // Una lista de proyectos como árbol (anidar, en arbol.js): cada uno debajo de su caja más cercana en la lista.
  const arbol = (lista) => {
    const { raices, hijosDe } = anidar(lista, cajasDe);
    const rama = (p) => proyecto(p, hijosDe(p.id).map(rama));
    return raices.map(rama);
  };
  // Un proyecto: su color, su avance y la próxima tarea. Si no le queda nada pendiente, "Cerrar proyecto".
  // hijos: los subproyectos que van debajo (arbol() los arma); el avance del de arriba ya cuenta sus tareas.
  const proyecto = (p, hijos = []) => {
    const b = el("button", { className: "filtro", ariaPressed: String(p.id === filtroDe(ctx)),
      onclick: () => elegir(filtroDe(ctx) === p.id ? areaElegida() : p.id) },
      el("span", { className: "nombre" }, el("i", { className: "punto" }), p.nombre),
      el("span", { className: "meta" + (p.atrasadas ? " atrasada" : ""), textContent: [p.nodo.tipos.clave !== "proyecto" && p.nodo.tipos.nombre, cuenta(p)].filter(Boolean).join(" · ") }),
      el("span", { className: "barra-p" }, el("span", { style: `width: ${p.total ? (p.hechas / p.total) * 100 : 0}%` })));
    if (p.proxima) b.append(el("span", { className: "proxima", textContent: `Próxima: ${p.proxima.titulo}${p.proxima.fecha ? " · " + corto(dia(p.proxima.fecha)) : ""}` }));
    const fila = el("div", { className: "fila" }, b); // la fila del proyecto; sus subproyectos van debajo, fuera de ella
    const li = el("li", { className: "proyecto" }, fila);
    li.style.setProperty("--c", colorDeProyecto(p.id));
    // Un ramo no termina por quedarse sin tareas (termina con el semestre): cerrar es solo para proyectos.
    if (!p.abiertas && p.nodo.tipos.clave === "proyecto") fila.append(el("button", { className: "cerrar", textContent: "✓ Cerrar proyecto",
      title: "No le queda nada pendiente: marcarlo como hecho", onclick: () => cambiar(p.nodo, { estado: "Hecho" }) }));
    recibir(li, p);
    conNodo(li, p.nodo); // paso 166
    // Paso 254: en «a mi manera» se arrastran para ordenarlos.
    if (preferencia().ordenProyectos === "mio") {
      li.draggable = true;
      // Con un tipo propio: así un proyecto arrastrado no cae en un día, en Tu día ni en una carpeta (esos leen texto).
      li.ondragstart = (e) => { e.stopPropagation(); e.dataTransfer.setData("application/x-orden", p.id); };
      const soltarTarea = li.ondrop;
      li.ondrop = (e) => {
        const id = e.dataTransfer.getData("application/x-orden");
        if (!id) return soltarTarea(e);
        e.preventDefault(); e.stopPropagation();
        li.classList.remove("soltar");
        acomodar("misProyectos", proyectosDeAhora, DE_PROYECTO, id, p.id, () => ctx.cambiar({}));
      };
    }
    if (hijos.length) li.append(el("ul", { className: "subproyectos", ariaLabel: `Dentro de ${p.nombre}` }, ...hijos));
    return li;
  };

  return () => {
    ponerOrden();
    const { proyectos, filas, area, visibles, metas, sueltos, sigue } = armarAreas(areaElegida);
    proyectosDeAhora = proyectos;
    primera = filas[0].id;
    if (area !== areaElegida() || !sigue(filtroDe(ctx)))
      return elegir(area, area); // lo elegido se cerró o se borró

    chips.replaceChildren(...filas.map(chip));
    lista.replaceChildren(...metas.map((o) => objetivo(o, visibles.filter((p) => aporta(p, o)))),
      ...(metas.length && sueltos.length ? [el("li", { className: "sueltos", textContent: "Sin objetivo" })] : []),
      ...arbol(sueltos));
    if (!visibles.length && !metas.length) lista.append(el("li", { className: "vacio entero", textContent: area === SIN
      ? "Aquí están las tareas que no son de ningún proyecto." : "Esta área no tiene proyectos, tópicos ni ramos activos." }));
  };
}

export const aporta = (p, o) => aportesDe(o.id).includes(p.nodo);
// Lo que se ve en «Áreas y proyectos»: los chips (filas), y del área elegida sus objetivos (metas) y proyectos (visibles;
// sueltos: los que no aportan a ningún objetivo). elegida(primera) dice qué área está elegida.
export function armarAreas(elegida) {
  const fila = (n) => ({ id: n.id, nombre: n.titulo, nodo: n, ...resumen(n.id) });
  const proyectos = LISTADOS.flatMap(deTipo).filter((p) => p.estado !== "Hecho").map(fila)
    .sort(comparador(preferencia().ordenProyectos, preferencia().misProyectos, DE_PROYECTO));
  // Los objetivos siguen el mismo criterio (a mano no se arrastran: quedan por fecha).
  const objetivos = datos.nodos.filter(esObjetivo).sort(comparador(preferencia().ordenProyectos, [], DE_TAREA));
  // Las áreas que tienen proyectos u objetivos activos, o tareas pendientes, en tu orden; Todas y Sin proyecto, al final.
  const areas = areasEnOrden().map(fila).filter((a) => a.abiertas || [...proyectos, ...objetivos].some((p) => areaDe(p.id) === a.id));
  const filas = [...areas, ...[TODAS, SIN].map((id) => ({ id, nombre: NOMBRE[id], ...resumen(id) }))];
  const quiere = elegida(filas[0].id);
  const area = filas.some((c) => c.id === quiere) ? quiere : TODAS; // el área pudo quedarse sin nada activo
  const enArea = (n) => area === TODAS || areaDe(n.id) === area;
  const visibles = proyectos.filter(enArea), metas = area === SIN ? [] : objetivos.filter(enArea);
  const sigue = (f) => f === area || visibles.some((p) => p.id === f) || metas.some((o) => o.id === f);
  // Cada objetivo con lo que le aporta (lo que aporta a dos objetivos sale en los dos); lo demás, abajo.
  const sueltos = visibles.filter((p) => !metas.some((o) => aporta(p, o)));
  return { proyectos, filas, area, visibles, metas, sueltos, sigue };
}

// Deja el área "a" justo antes de "antesDe" y guarda el nuevo orden (solo en las que cambiaron de lugar).
export function reordenar(a, antesDe) {
  const lista = areasEnOrden().filter((n) => n !== a);
  lista.splice(lista.indexOf(antesDe), 0, a);
  ordenar(lista);
}

// Soltar una tarea encima de un área o proyecto la mueve ahí; soltar un área sobre otra las reordena.
function recibir(destino, f) {
  const tarea = (e) => datos.nodo.get(e.dataTransfer.getData("text/plain"));
  // stopPropagation: un subproyecto está dentro del <li> del suyo; soltar en él no debe mover la tarea también al de arriba.
  destino.ondragover = (e) => { e.preventDefault(); e.stopPropagation(); destino.classList.add("soltar"); };
  destino.ondragleave = () => destino.classList.remove("soltar");
  destino.ondrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    destino.classList.remove("soltar");
    const n = tarea(e);
    if (n?.tipos.clave === "tarea" && datos.padre.get(n.id) !== f.id) mover(n, f.id);
    if (n?.tipos.clave === "area" && f.nodo?.tipos.clave === "area" && n !== f.nodo) reordenar(n, f.nodo);
  };
}
