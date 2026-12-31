// Paso 246 (Fase 1, B1b): el dibujo de un bloque «tabla». Tocar un encabezado ordena o agrupa por esa columna, abajo
// van los totales y cada celda se cambia ahí mismo (con «Deshacer»). Las cuentas están en tabla.js.
// El nombre lleva data-id, así dentro de una página se elige, se abre y tiene su menú como cualquier cosa; el resto de la
// tabla no deja pasar el toque ni el teclado a la carpeta.
import { el, datos, dia, avisar, rolEn, sinHora, flotante } from "./base.js";
import { cambiar, cambiarProps } from "./acciones.js";
import { control, leer, legible } from "./panel.js";
import { menuEn } from "./menu.js";
import { icono } from "./dibujos.js";
import { iconoDe } from "./formas.js";
import { colorDeCosa } from "./piezas.js";
import { conHoraISO, horaDecimal, hoyTexto } from "./fechas.js";
import { columnasDeVista, propDe, valorEn, ordenarPor, agrupar, calculosDe, calculoDeSiempre, totalDe, celdasDeFormula, NOMBRE_DE_CALCULO,
  terminoNuevo, soloElDia, resultadoDe } from "./tabla.js";
import { resumenesDeCategoria, hayFilaPropia, guardarResumenes, valorDibujado } from "./resumen-vista.js";
import { resumenDeColumna, conResumen } from "./resumen.js";
import { columnaDeRelacion, relacionesDe, resumenesDe, relacionNueva, nombreDeRelacion, cifraLegible } from "./resumenes.js";
import { conAjuste } from "./ajuste-columnas.js";
import { esPropia } from "./propias.js";
import { opcionesDeColumna, deEstaVista } from "./ajustar.js";
import { opcionesDe } from "./clic-derecho.js";
import { botonMas } from "./menu.js";
import { resaltadas } from "./extras-bloque.js";

const tipoDeClave = (clave) => datos.tipo.get(clave);
const EN_COLUMNA = ["estado", "fecha"];
// Como en los chips: el menú se lleva el teclado al cerrarse; vuelve al botón antes de redibujar (issue #235).
function menuDe(e, opciones) {
  const boton = e.currentTarget;
  menuEn(e, opciones.map((o) => (o?.hacer ? { ...o, hacer: () => { boton.focus(); o.hacer(); } } : o)));
}
// Lo de adentro, a cualquier profundidad, con lo de otras personas de un proyecto compartido (datos.todos), como su avance.
export function columnasDeRelacion(rel = [], cosas) {
  const fuente = { dentro: dentroDeTodo(), conexiones: datos.conexiones, nodo: (id) => datos.nodo.get(id) };
  return rel.map((r) => columnaDeRelacion(r, cosas, fuente, tipoDeClave, hoyTexto()));
}
function dentroDeTodo() {
  const hijos = Map.groupBy(datos.todos ?? datos.nodos, (x) => datos.padre.get(x.id) ?? x.padre_id);
  const de = (id, vistos = new Set()) => (hijos.get(id) ?? []).filter((x) => !vistos.has(x.id) && vistos.add(x.id)).flatMap((x) => [x, ...de(x.id, vistos)]);
  return de;
}
// Lo mismo cuando el menú sale con clic derecho: el teclado vuelve a donde se abrió antes de hacer lo elegido.
const conFoco = (opciones, x) => opciones.map((o) => (o?.hacer ? { ...o, hacer: () => { x.focus?.(); o.hacer(); } }
  : Array.isArray(o?.sub) ? { ...o, sub: conFoco(o.sub, x) } : o));
const corto = (t) => (t.length > 40 ? t.slice(0, 40).trimEnd() + "…" : t);

// Guardar espera a que se suelte el dedo o el mouse: si tocaste otra celda, redibujar antes se comería ese toque.
let apretado = false;
if (typeof addEventListener === "function") {
  addEventListener("pointerdown", () => (apretado = true), true);
  for (const e of ["pointerup", "pointercancel"]) addEventListener(e, () => (apretado = false), true);
}
function despues(hacer) {
  if (!apretado) return setTimeout(hacer);
  const ya = () => { removeEventListener("pointerup", ya, true); removeEventListener("pointercancel", ya, true); setTimeout(hacer); };
  addEventListener("pointerup", ya, true);
  addEventListener("pointercancel", ya, true);
}

// Cambia un dato de una cosa y ofrece deshacerlo. Guarda con lo de siempre (acciones.js).
function guardar(n, clave, nombre, nuevo, redibujar) {
  const actual = () => datos.nodo.get(n.id) ?? n;
  const antes = valorEn(actual(), clave) ?? null, fin = actual().props?.fecha_fin;
  const poner = (v) => (clave === "_titulo" ? cambiar(actual(), { titulo: v })
    : EN_COLUMNA.includes(clave) ? cambiar(actual(), { [clave]: v }) : cambiarProps(actual(), { [clave]: v }));
  const termino = clave === "fecha" ? terminoNuevo(antes, nuevo, fin) : undefined;
  const conTermino = (fecha, fecha_fin) => cambiar(actual(), { fecha, props: { ...actual().props, fecha_fin } });
  const r = termino ? conTermino(nuevo, termino) : poner(nuevo);
  if (r === false) return redibujar(); // solo lectura: acciones.js ya avisó
  const deshacer = () => (termino ? conTermino(antes, fin) : poner(antes));
  r.then((bien) => bien && avisar(`${nombre} de «${corto(actual().titulo)}» cambiado`, { texto: "Deshacer", hacer: deshacer }));
}

// El campo para cambiar una celda y cómo se lee lo escrito.
function campoDe(p, v) {
  if (p.tipo === "titulo") { const c = el("input", { value: v ?? "" }); return [c, () => c.value.trim() || undefined]; }
  // Un día con hora conserva su hora (la hora se cambia en la ficha).
  if (p.tipo === "fecha") {
    const c = el("input", { type: "date", value: dia(v) ?? "" }), conHora = !!v && !sinHora(new Date(v));
    return [c, () => (!c.value ? null : conHora ? conHoraISO(c.value, horaDecimal(v)) : c.value)];
  }
  if (p.tipo === "hora") { const c = el("input", { type: "time", value: v ?? "" }); return [c, () => c.value || null]; }
  const c = control(p, v);
  if (p.tipo === "fecha_hora") return [c, () => (c.value && soloElDia(v, c.value)) || leer(p, c)];
  return [c, () => leer(p, c)];
}
// Cambiar un dato de una cosa en una ventana chica, con los campos y el guardado de la tabla (lo pide el bloque «Contenido de la
// carpeta»). clave: la de la columna, «_titulo» para el nombre. Lo que no se cambia aquí abre la ficha (devuelve false).
export function cambiarCelda(n, clave) {
  const p = clave === "_titulo" ? { tipo: "titulo" } : propDe(n, clave, tipoDeClave), v = valorEn(n, clave);
  if (!p || rolEn(n) === "lector" || !seCambiaAqui(p, v)) return false;
  const siNo = p.tipo === "booleano";
  const [c, escrito] = siNo ? [el("input", { type: "checkbox", className: "check", checked: !!v }), () => c.checked] : campoDe(p, v), inicial = siNo ? !!v : c.value, nombre = clave === "_titulo" ? "Nombre" : p.nombre ?? clave;
  c.ariaLabel = `${nombre} de ${n.titulo}`;
  const d = flotante(`${nombre} de «${n.titulo}»`, el("form", { onsubmit: (e) => {
    e.preventDefault();
    const nuevo = (siNo ? c.checked : c.value) !== inicial && !c.validity?.badInput ? escrito() : undefined;
    d.close();
    if (nuevo !== undefined) guardar(datos.nodo.get(n.id) ?? n, clave, nombre, nuevo, () => {});
  } }, c, el("button", { className: "principal", textContent: "Guardar" })));
  c.focus();
  return true;
}
// Los días de la semana y lo que no es un dato simple (una lista, un objeto) se cambian en la ficha.
const seCambiaAqui = (p, v) => p.tipo !== "dias_semana" && (v === null || v === undefined || typeof v !== "object");

// estado: { orden: { col, al }, agrupar: col, calculos: { col: que } }, lo que elegiste en esta tabla (se guarda con
// la vista, paso 248). elegir(estado nuevo) lo guarda; llave la distingue de otras tablas; redibujar() la vuelve a armar.
// Paso 263: estado.columnas es el ajuste de las columnas (ajuste-columnas.js); ajustar(columnas) lo guarda con el estado
// de ese momento. abrirPanel(parte, clave) abre «Ajustar» (paso 265).
export function tabla(cosas, { estado = {}, elegir: guardarEleccion = () => {}, llave = "", calculo, redibujar = () => {}, ajustar, abrirPanel = () => {} } = {}) {
  const hoy = hoyTexto();
  // Paso 250: las columnas de relación que agregaste (lo de adentro o lo conectado), después de las propias.
  const fuente = { dentro: dentroDeTodo(), conexiones: datos.conexiones, nodo: (id) => datos.nodo.get(id) };
  const rel = estado.rel ?? [];
  const base = [...columnasDeVista(cosas, tipoDeClave, { calculo }), ...columnasDeRelacion(rel, cosas)];
  // Paso 263: en el orden elegido y con su nombre; las escondidas no se dibujan. Esconder la columna por la que se ordena
  // o se agrupa quita el orden o los grupos (si no, no quedaría ningún título para verlo ni quitarlo).
  const ajuste = estado.columnas, todas = conAjuste(base, ajuste), cols = todas.filter((c) => !c.oculta);
  const conAjustes = ajustar !== false;
  const guardarAjuste = (columnas) => {
    const ocultas = conAjuste(base, columnas).filter((c) => c.oculta).map((c) => c.clave), mas = {};
    if (estado.orden?.col && ocultas.includes(estado.orden.col)) mas.orden = null;
    if (estado.agrupar && ocultas.includes(estado.agrupar)) mas.agrupar = null;
    return ajustar ? ajustar(columnas, mas) : guardarEleccion({ ...estado, ...mas, columnas });
  };
  const conRel = (nuevas, mas = {}) => () => guardarEleccion({ ...estado, ...mas, rel: nuevas });
  const elegida = (clave) => todas.find((c) => c.clave === clave);
  const por = elegida(estado.orden?.col), grupo = elegida(estado.agrupar);
  const ordenadas = por ? ordenarPor(cosas, por, estado.orden.al) : cosas;
  const formula = elegida("_formula"), calculadas = formula && celdasDeFormula(formula.formula, cosas, tipoDeClave, hoy);
  const cambiarVista = (cambio) => () => guardarEleccion({ ...estado, ...cambio });

  // Paso 261: las propiedades de resumen son de la categoría; con una sola categoría en la tabla se pueden guardar y quitar aquí.
  const claves = [...new Set(cosas.map((n) => n.tipos?.clave))], deCategoria = claves.length === 1 ? claves[0] : null;
  const nombreDeCategoria = deCategoria && (tipoDeClave(deCategoria)?.nombre ?? deCategoria);
  // Una columna de relación pasa a ser una propiedad de la categoría: se calcula para cada cosa y se ve en la ficha, las
  // tarjetas, la cabecera y los números. La columna se va de la lista de relaciones (ahora es una propiedad).
  const guardarComoPropiedad = (col) => async () => {
    const antes = resumenesDeCategoria(deCategoria), conFila = hayFilaPropia(deCategoria);
    const def = resumenDeColumna(col.rel, col.nombre, antes), r = def && conResumen(antes, def);
    if (!r) return void avisar("Esta columna solo lista nombres: no hay nada que calcular.");
    if (!r.ok) return void avisar(r.error);
    if (!r.repetida && !(await guardarResumenes(deCategoria, r.lista))) return;
    const sinColumna = { ...estado, rel: rel.filter((x) => x.id !== col.rel.id), ...(por === col && { orden: null }), ...(grupo === col && { agrupar: null }) };
    guardarEleccion(sinColumna);
    avisar(r.repetida ? `«${col.nombre}» ya era una propiedad de ${nombreDeCategoria}.` : `«${col.nombre}» ahora es una propiedad de ${nombreDeCategoria}: se ve en la ficha, las tarjetas y la tabla.`,
      r.repetida ? undefined : { texto: "Deshacer", hacer: async () => { await guardarResumenes(deCategoria, conFila ? antes : null); guardarEleccion({ ...estado }); } });
  };
  const quitarPropiedad = (col) => async () => {
    const antes = resumenesDeCategoria(deCategoria), conFila = hayFilaPropia(deCategoria);
    if (!(await guardarResumenes(deCategoria, antes.filter((d) => d.clave !== col.resumen.clave)))) return;
    guardarEleccion({ ...estado, ...(por === col && { orden: null }), ...(grupo === col && { agrupar: null }) });
    avisar(`«${col.nombre}» ya no es una propiedad de ${nombreDeCategoria}.`, { texto: "Deshacer", hacer: () => guardarResumenes(deCategoria, conFila ? antes : null) });
  };

  // Paso 263: lo de cada columna (cambiar el nombre, esconder, mover, «Más opciones…»). Al esconderla, el teclado pasa
  // al título de al lado, que sigue ahí después de redibujar.
  const paraColumna = (col, aqui) => ({ cols: base, ajuste, guardar: guardarAjuste, aqui,
    antesDeEsconder: () => {
      const i = cols.indexOf(col), vecina = cols[i + 1] ?? cols[i - 1];
      caja.querySelector(`th[data-col="${CSS.escape(vecina.clave)}"] button`)?.focus();
    } });
  // entre: lo que va entre lo de la columna y «Más opciones…» (lo de su categoría).
  const delTitulo = (col, aqui, entre = []) => [...(conAjustes ? opcionesDeColumna(col, paraColumna(col, aqui)) : []), ...(entre.length ? ["-", ...entre] : []),
    ...(conAjustes ? ["-", { texto: "Más opciones…", hacer: () => abrirPanel("propiedades", col.clave) }] : [])];
  const encabezado = (col) => {
    const al = por === col ? estado.orden.al : 0;
    const texto = col.nombre + (al ? (al > 0 ? " ▴" : " ▾") : "") + (grupo === col ? " · agrupado" : "");
    const conCol = (th) => { th.dataset.col = col.clave; return th; };
    // La fórmula no se ordena: su título es un botón solo para lo del paso 263.
    if (col.clave === "_formula" && !conAjustes) return conCol(el("th", { scope: "col", textContent: texto }));
    if (col.clave === "_formula") {
      const b = el("button", { type: "button", textContent: texto, ariaHasPopup: "menu", onclick: (e) => menuDe(e, delTitulo(col, b)) });
      b.dataset.celda = `${llave}|cabeza|${col.clave}`;
      return conCol(el("th", { scope: "col" }, b));
    }
    const boton = el("button", { type: "button", textContent: texto, ariaHasPopup: "menu", onclick: (e) => menuDe(e, menuDeTitulo(col, boton, al)) });
    boton.dataset.celda = `${llave}|cabeza|${col.clave}`;
    return conCol(el("th", { scope: "col", ariaSort: al ? (al > 0 ? "ascending" : "descending") : "none" }, boton));
  };
  // El mismo menú con clic y con clic derecho: ordenar, agrupar, lo de la relación o la propiedad, y lo del paso 263.
  const menuDeTitulo = (col, boton, al = por === col ? estado.orden.al : 0) => col.clave === "_formula" ? delTitulo(col, boton) : [
      { texto: "Ordenar de menor a mayor", marcado: al > 0, hacer: cambiarVista({ orden: { col: col.clave, al: 1 } }) },
      { texto: "Ordenar de mayor a menor", marcado: al < 0, hacer: cambiarVista({ orden: { col: col.clave, al: -1 } }) },
      al && { texto: "Quitar el orden", hacer: cambiarVista({ orden: null }) },
      "-",
      col.clave !== "_titulo" && grupo !== col && { texto: "Agrupar por esto", hacer: cambiarVista({ agrupar: col.clave }) },
      grupo && { texto: "Quitar los grupos", hacer: cambiarVista({ agrupar: null }) },
      ...(col.rel ? ["-", ...resumenesDe(col, cosas, tipoDeClave).map((r) => ({ texto: r.nombre, marcado: col.que === r.que && (r.campo === undefined || col.rel.campo === r.campo),
        hacer: conRel(rel.map((x) => (x.id === col.rel.id ? { ...x, que: r.que, campo: r.campo } : x))) })),
      "-", { texto: "Quitar la columna", hacer: conRel(rel.filter((x) => x.id !== col.rel.id),
        { ...(al && { orden: null }), ...(grupo === col && { agrupar: null }) }) },
      ...(col.que !== "nombres" && deCategoria ? [{ texto: `Guardar como propiedad de ${nombreDeCategoria}`, hacer: guardarComoPropiedad(col) }] : [])] : []),
      "-",
      ...delTitulo(col, boton, col.resumen && deCategoria ? [{ texto: "Propiedad de la categoría", sub: [
        { texto: `Quitar de las propiedades de ${nombreDeCategoria}`, hacer: quitarPropiedad(col) },
        hayFilaPropia(deCategoria) && { texto: `Restaurar los resúmenes de «${nombreDeCategoria}»`, hacer: async () => { await guardarResumenes(deCategoria, null); guardarEleccion({ ...estado }); } }] }] : []),
    ];

  // Una celda que se cambia: un botón con lo que dice; al tocarlo queda el campo. Enter o salir guarda; Escape no.
  function editable(n, col, p, mostrar) {
    const caja = el("div", { className: "celda-tabla" });
    const clave = `${llave}|${n.id}|${col.clave}`;
    // El botón de la celda (en el nombre, el lápiz): lleva la marca para devolverle el teclado al redibujar.
    const botonDe = (x) => (x.matches("button") ? x : x.querySelector("button"));
    const boton = (texto) => {
      const b = mostrar(texto, () => abrir());
      botonDe(b).dataset.celda = clave;
      return b;
    };
    const dice = (v) => (col.clave === "_titulo" ? v ?? "" : legible(p, v) ?? "");
    function abrir() {
      const a = datos.nodo.get(n.id) ?? n, v = valorEn(a, col.clave);
      const [c, escrito] = campoDe(p, v), inicial = c.value;
      c.ariaLabel = `${col.nombre} de ${a.titulo}`;
      let listo = false;
      const terminar = (seGuarda, volver) => {
        if (listo) return;
        listo = true;
        const nuevo = seGuarda && c.value !== inicial && !c.validity?.badInput ? escrito() : undefined;
        caja.classList.remove("celda-editando");
        const b = boton(dice(nuevo === undefined ? v : nuevo));
        caja.replaceChildren(b);
        if (volver) botonDe(b).focus();
        despues(() => (nuevo === undefined ? redibujar() : guardar(a, col.clave, col.nombre, nuevo, redibujar)));
      };
      let conTeclado = false; // en una lista, las flechas cambian el valor: ahí se guarda con Enter o al salir
      // Con llaves: devolver false desde un on… anula el toque, y la lista no se abría (paso 247).
      c.onpointerdown = () => { conTeclado = false; };
      c.onkeydown = (e) => {
        if (e.key !== "Enter" && e.key !== "Escape") return void (conTeclado = true);
        e.preventDefault();
        e.stopPropagation();
        terminar(e.key === "Enter", true);
      };
      // Cambiar de ventana también «sale» del campo, pero sigue siendo el activo: no se guarda a medias.
      c.onblur = () => document.activeElement !== c && terminar(true);
      if (c.matches("select")) c.onchange = () => !conTeclado && terminar(true, document.activeElement === c);
      c.dataset.celda = clave;
      caja.classList.add("celda-editando");
      caja.replaceChildren(c);
      c.focus();
      // Una lista se abre con el mismo toque. Donde el navegador no deja (Safari), se abre al tocarla.
      if (c.matches("select")) try { c.showPicker?.(); } catch {}
    }
    caja.append(boton(dice(valorEn(n, col.clave))));
    return caja;
  }

  const celdaDeNombre = (n) => {
    const cosa = (texto) => {
      const s = el("span", { className: "nombre-detalle" }, icono(iconoDe(n)), el("span", { textContent: texto }), botonMas());
      s.dataset.id = n.id;
      s.style.setProperty("--c", colorDeCosa(n));
      return s;
    };
    if (rolEn(n) === "lector") return cosa(n.titulo);
    return editable(n, todas[0], { tipo: "titulo" }, (texto, abrir) => el("div", { className: "con-lapiz" }, cosa(texto),
      el("button", { type: "button", className: "lapiz-celda", textContent: "✎", title: "Cambiar el nombre", ariaLabel: `Cambiar el nombre de ${texto}`, onclick: abrir })));
  };

  const celda = (n, col) => {
    if (col.clave === "_titulo") return celdaDeNombre(n);
    if (col.rel) {
      if (col.que !== "nombres") { const v = col.valor(n); return el("span", { textContent: v === null ? "" : cifraLegible(col.que, v) }); }
      // Cada nombre se abre como cualquier cosa de la página (lleva su data-id).
      return el("span", { className: "relacionadas-celda" }, ...col.suyas(n).map((x) => {
        const s = el("span", { textContent: x.titulo });
        s.dataset.id = x.id;
        return s;
      }));
    }
    if (col.clave === "_categoria") return el("span", { textContent: n.tipos.nombre });
    if (col.resumen) { const r = resultadoDe(n, col); return r ? valorDibujado(r) : el("span"); }
    if (esPropia(col.clave)) return el("span", { textContent: legible(col, valorEn(n, col.clave)) ?? "" }); // paso 283: solo lectura
    if (col.clave === "_formula") { const r = calculadas.get(n.id); return el("span", { className: r.error ? "error-celda" : "", textContent: r.texto }); }
    const p = propDe(n, col.clave, tipoDeClave), v = valorEn(n, col.clave);
    if (!p || rolEn(n) === "lector" || !seCambiaAqui(p, v)) return el("span", { textContent: p ? legible(p, v) ?? "" : v ?? "" });
    if (p.tipo === "booleano") {
      const c = el("input", { type: "checkbox", className: "check", checked: !!v, ariaLabel: `${col.nombre} de ${n.titulo}`,
        onchange: () => guardar(n, col.clave, col.nombre, c.checked, redibujar) });
      c.dataset.celda = `${llave}|${n.id}|${col.clave}`;
      return c;
    }
    return editable(n, col, p, (texto, abrir) => el("button", { type: "button", className: "valor-celda" + (texto ? "" : " vacia"), textContent: texto || "—",
      ariaLabel: `${col.nombre} de ${n.titulo}: ${texto || "vacío"}. Cambiar`, onclick: abrir }));
  };

  // El «+» del final: agregar una columna de relación.
  const posibles = relacionesDe(cosas, fuente).filter((p) => !rel.some((r) => r.de === p.de && r.categoria === p.categoria));
  const mas = posibles.length && rel.length < 8 && el("button", { type: "button", textContent: "+", title: "Agregar columna de relación", ariaLabel: "Agregar columna de relación", ariaHasPopup: "menu",
    onclick: (e) => menuDe(e, posibles.map((p) => ({ texto: nombreDeRelacion(p, (c) => datos.tipo.get(c)?.nombre ?? c),
      hacer: conRel([...rel, relacionNueva(p, rel, tipoDeClave)]) }))) });
  if (mas) mas.dataset.celda = `${llave}|cabeza|_mas`;

  const total = (col) => {
    const opciones = calculosDe(col);
    if (!opciones.length) return "";
    const que = estado.calculos?.[col.clave] ?? calculoDeSiempre(col, calculo);
    const elegir = (k) => cambiarVista({ calculos: { ...estado.calculos, [col.clave]: k } });
    const texto = totalDe(que, col, cosas, tipoDeClave, hoy);
    const b = el("button", { type: "button", className: "total-celda" + (texto ? "" : " vacia"), textContent: texto || "Calcular", ariaHasPopup: "menu",
      ariaLabel: `${col.nombre}: ${texto || "calcular"}`, onclick: (e) => menuDe(e, [
        ...opciones.map((k) => ({ texto: NOMBRE_DE_CALCULO[k], marcado: que === k, hacer: elegir(k) })),
        { texto: "Nada", marcado: !que, hacer: elegir("") }]) });
    b.dataset.celda = `${llave}|total|${col.clave}`;
    return b;
  };

  const td = (col, ...hijos) => { const x = el("td", { className: col.tipo === "numero" ? "de-numero" : "" }, ...hijos); x.dataset.col = col.clave; return x; };
  // Paso 277: las filas que cumplen lo que se pidió resaltar (una nota bajo 4, algo atrasado…).
  const resalte = resaltadas(cosas, estado.resaltar, (n) => tipoDeClave(n.tipos?.clave)?.propiedades);
  const fila = (n) => {
    const tr = el("tr", { className: resalte.has(n.id) ? "resaltada" : "" }, ...cols.map((col) => td(col, celda(n, col))), mas ? el("td") : "");
    tr.dataset.fila = n.id; // su menú sale desde cualquier celda (paso 264)
    return tr;
  };
  const cuerpos = (grupo ? agrupar(ordenadas, grupo) : [[null, ordenadas]]).map(([nombre, xs]) => el("tbody", {},
    nombre === null ? "" : el("tr", { className: "grupo" }, el("th", { colSpan: cols.length + (mas ? 1 : 0), scope: "rowgroup", textContent: `${nombre} · ${xs.length}` })),
    ...xs.map(fila)));
  const pie = el("tfoot", {}, el("tr", {}, ...cols.map((col, i) => td(col,
    i ? total(col) : el("span", { textContent: `${cosas.length} ${cosas.length === 1 ? "cosa" : "cosas"}` }))), mas ? el("td") : ""));

  const caja = el("div", { className: "tabla-bloque" });
  caja.append(el("table", { className: "detalles-archivos tabla-de-bloque" }, el("thead", {}, el("tr", {}, ...cols.map(encabezado), mas ? el("th", { className: "mas-columna" }, mas) : "")), ...cuerpos, pie));
  caja.dataset.llave = llave;
  if (conAjustes) caja.dataset.ajustable = "";
  // Lo de la columna de esa celda, con su nombre (para el menú de la cosa, en pagina.js).
  caja.opcionesDeAjuste = (x) => {
    const lugar = x.closest?.("td[data-col]"), col = lugar && elegida(lugar.dataset.col);
    if (!col || !conAjustes) return [];
    const aqui = lugar.querySelector("[data-id], button") ?? lugar;
    return conFoco(deEstaVista(col, paraColumna(col, aqui), abrirPanel), x);
  };
  // Solo el nombre es «la cosa» para la carpeta; botones y campos hacen lo suyo (si no, Enter abriría la ficha).
  const esDeLaCarpeta = (e) => e.target.closest("[data-id]") && !e.target.closest("button, input, select");
  for (const e of ["click", "dblclick", "contextmenu", "keydown"]) caja.addEventListener(e, (ev) => {
    if (!esDeLaCarpeta(ev) && !(ev.type === "keydown" && ev.altKey)) ev.stopPropagation(); // Alt+1…9 y Alt+flechas siguen
  });
  // Clic derecho en un título: lo de su columna. En una celda: el menú de la cosa de esa fila, con lo de la columna
  // en «Esta vista» (paso 264). Sobre el nombre, el mismo menú lo arma pagina.js.
  caja.addEventListener("contextmenu", (ev) => {
    const lugar = ev.target.closest("th[data-col], td[data-col]"), col = lugar && elegida(lugar.dataset.col);
    if (!col || esDeLaCarpeta(ev) || ev.target.closest("input, select, .celda-editando")) return;
    const aqui = lugar.querySelector("button") ?? lugar;
    if (lugar.matches("th")) return conAjustes && menuEn(ev, conFoco(menuDeTitulo(col, aqui), aqui));
    const n = datos.nodo.get(lugar.closest("tr").dataset.fila);
    if (n) menuEn(ev, opcionesDe(n, { vista: caja.opcionesDeAjuste(ev.target) }));
    else if (conAjustes) menuEn(ev, conFoco(delTitulo(col, aqui), aqui)); // la fila de totales: lo de la columna
  });
  return caja;
}
