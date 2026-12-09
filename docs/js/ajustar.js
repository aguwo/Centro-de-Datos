// Paso 263: ajustar cómo se ve una vista desde ella misma. Clic derecho (en el celular, mantener el
// dedo; con teclado, la tecla Menú o Mayús+F10) sobre un título de columna, una celda o una tarjeta: cambiar el nombre
// ahí mismo, esconder, mover, o «Más opciones…», que abre el panel «Ajustar». Las cuentas están en ajuste-columnas.js;
// aquí solo el menú, el campo para el nombre y el panel.
// Paso 264: sobre una cosa, esto va en el grupo «Esta vista» de su menú (deEstaVista).
// Paso 265: el panel es el mismo en todo bloque, con seis partes siempre en el mismo orden (PARTES).
import { el, datos, enLaWeb, flotante } from "./base.js";
import { FIJA, LARGO_NOMBRE, conAjuste, esconder, mostrar, renombrar, mover, sePuedeMover, ordenar } from "./ajuste-columnas.js";
import { FORMAS, dibujoDe } from "./galeria-formas.js";
import { paraFiltrar, operadoresDe, pideValor, condicionDe, mismaCondicion, nombreDeCondicion, NOMBRE_DE_PERIODO } from "./vista-carpeta.js";
import { PERIODOS, TOPES } from "./receta.js";
import { columnasDe } from "./tabla.js";
import { anchoDe, altoDe, MINIMO, cifraDe, cifrasDe, nombreDeCifra, esPorcentaje, graficoDe, columnasParaRepartir, TIPOS_DE_GRAFICO, POR_TIEMPO } from "./resumenes.js";

// Las formas que muestran cosa por cosa: ahí se eligen propiedades y orden. Las demás resumen o son la carpeta misma.
export const CON_PROPIEDADES = ["tarjetas", "lista", "tabla", "tablero", "calendario"];
const PARTES = [["diseno", "Diseño"], ["propiedades", "Propiedades"], ["mostrar-solo", "Mostrar solo"], ["ordenar", "Ordenar"], ["agrupar", "Agrupar"], ["abrir-en", "Abrir en"]];

// Las opciones de una columna para un menú (menu.js).
//   col: la columna ya ajustada ({ clave, nombre, deSiempre }); cols: las de siempre; ajuste: lo guardado;
//   guardar(ajuste nuevo); ajustar(): abre el panel con esa columna; aqui: dónde poner el campo del nombre;
//   lados: los nombres de mover (["a la izquierda", "a la derecha"] o, en tarjetas, ["antes", "después"]).
export function opcionesDeColumna(col, { cols, ajuste, guardar, aqui, lados = ["a la izquierda", "a la derecha"], antesDeEsconder }) {
  const moverA = (paso, lado) => sePuedeMover(ajuste, cols, col.clave, paso) && { texto: `Mover ${lado}`, hacer: () => guardar(mover(ajuste, cols, col.clave, paso)) };
  return [
    { texto: "Cambiar el nombre", hacer: () => renombrarAqui(aqui, col, (nombre) => guardar(renombrar(ajuste, col.clave, nombre, col.deSiempre))) },
    col.clave !== FIJA && { texto: "Esconder", hacer: () => { antesDeEsconder?.(); guardar(esconder(ajuste, col.clave, col.porDefecto)); } },
    moverA(-1, lados[0]),
    moverA(1, lados[1]),
  ];
}
// El grupo «Esta vista» del menú de una cosa: lo de la columna donde se hizo, en su propia lista (así no parece que
// cambias el nombre de la cosa), y el panel. abrir(parte, clave) lo abre.
export const deEstaVista = (col, opciones, abrir, que = "Columna") => [
  col && { texto: `${que} «${col.nombre}»`, sub: opcionesDeColumna(col, opciones) },
  { texto: "Ajustar la vista…", hacer: () => abrir("propiedades", col?.clave) },
];

// El nombre se cambia ahí mismo: un campo encima del título. Enter o salir guarda; Escape no. Después el teclado vuelve.
export function renombrarAqui(aqui, col, guardar) {
  const r = aqui.getBoundingClientRect();
  const campo = el("input", { className: "renombrar-aqui", value: col.nombre, placeholder: col.deSiempre, maxLength: LARGO_NOMBRE,
    ariaLabel: `Nombre de la columna «${col.deSiempre}»` });
  Object.assign(campo.style, { left: enLaWeb(r.left) + "px", top: enLaWeb(r.top) + "px", width: enLaWeb(Math.max(r.width, 140)) + "px", height: enLaWeb(Math.max(r.height, 32)) + "px" });
  (aqui.closest("dialog[open]") ?? document.body).append(campo);
  let listo = false;
  const terminar = (seGuarda) => {
    if (listo) return;
    listo = true;
    const nuevo = campo.value.trim();
    campo.remove();
    if (aqui.isConnected) (aqui.closest("button, [tabindex]") ?? aqui).focus();
    if (seGuarda && nuevo !== col.nombre) guardar(nuevo);
  };
  campo.onkeydown = (e) => {
    if (e.key !== "Enter" && e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    terminar(e.key === "Enter");
  };
  campo.onblur = () => document.activeElement !== campo && terminar(true);
  campo.focus();
  campo.select();
  return campo;
}

// ---------- El panel «Ajustar» ----------
// s: la sección (el bloque) como está al abrirlo. cambiar(cambio) la guarda: recibe todo lo cambiado desde que se abrió,
// porque guardar tarda y el segundo cambio no puede pisar al primero. info(s) → { titulo, cols, todas }: las columnas
// de esa forma y lo que muestra sin filtrar. parte: cuál se abre; foco: la clave de la propiedad desde donde se abrió.
export function abrirAjustar({ s: inicial, cambiar, info, parte = "propiedades", foco }) {
  let s = inicial, todoLoCambiado = {};
  const poner = (cambio, enfocar) => {
    todoLoCambiado = { ...todoLoCambiado, ...cambio };
    s = { ...s, ...cambio };
    for (const [k, v] of Object.entries(s)) if (v === null || v === undefined || (Array.isArray(v) && !v.length)) delete s[k];
    cambiar(todoLoCambiado);
    pintar(enfocar);
  };
  // Lo que va dentro de «tabla» (columnas, orden, grupos). Un null lo quita.
  const ponerEnTabla = (cambio, enfocar) => {
    const t = { ...s.tabla, ...cambio };
    for (const [k, v] of Object.entries(t)) if (v === null || v === undefined) delete t[k];
    poner({ tabla: Object.keys(t).length ? t : null }, enfocar);
  };
  // En una tabla, esconder la columna del orden o de los grupos los quita (no quedaría título donde verlo).
  const ponerColumnas = (columnas, enfocar) => {
    const ocultas = s.como === "tabla" ? conAjuste(info(s).cols, columnas).filter((c) => c.oculta).map((c) => c.clave) : [];
    ponerEnTabla({ columnas, ...(ocultas.includes(s.tabla?.orden?.col) && { orden: null }), ...(ocultas.includes(s.tabla?.agrupar) && { agrupar: null }) }, enfocar);
  };

  const marcar = (x, clave) => { x.dataset.ajuste = clave; return x; };
  const nota = (textContent) => el("p", { className: "pista", textContent });
  // Una lista para elegir, con su rótulo. opciones: [[valor, texto]].
  const elegir = (rotulo, opciones, valor, alCambiar, clave) => {
    const x = marcar(el("select", { onchange: () => alCambiar(x.value) }, ...opciones.map(([v, t]) => el("option", { value: v, textContent: t }))), clave);
    x.value = valor ?? "";
    return el("label", { className: "campo-ajustar" }, el("span", { textContent: rotulo }), x);
  };

  const diseno = () => {
    const formas = el("div", { className: "formas-ajustar", role: "group", ariaLabel: "Forma" }, ...Object.entries(FORMAS).map(([como, f]) =>
      marcar(el("button", { type: "button", className: "opcion-forma", ariaPressed: String(s.como === como), onclick: () => {
        const minimo = MINIMO[como] ?? 1;
        poner({ como, ...(anchoDe(s) < minimo && { ancho: minimo }), ...(altoDe(s) < minimo && { alto: minimo }) }, `forma|${como}`);
      } }, dibujoDe(como), el("span", {}, el("b", { textContent: f.nombre }))), `forma|${como}`)));
    const minimo = MINIMO[s.como] ?? 1;
    const medida = (rotulo, clave, valor, hasta) => elegir(rotulo, Array.from({ length: hasta - minimo + 1 }, (_, i) => [String(minimo + i), String(minimo + i)]),
      String(valor), (v) => poner({ [clave]: Number(v) }, clave), clave);
    return [formas, el("div", { className: "fila-ajustar" }, medida("Ancho", "ancho", anchoDe(s), 4), medida("Alto", "alto", altoDe(s), 3)), ...delResumen()];
  };
  // Lo propio de número, avance y gráfico (lo mismo que sus chips al editar la página).
  const delResumen = () => {
    const tipoDe = (k) => datos.tipo.get(k), { todas } = info(s), cols = columnasDe(todas, tipoDe);
    if (s.como === "numero" || s.como === "anillo") {
      const actual = cifraDe(s, todas, cols, tipoDe);
      const cifras = cifrasDe(todas, cols, tipoDe).filter((c) => s.como === "numero" || esPorcentaje(c.que));
      if (!actual) return [];
      const i = cifras.findIndex((c) => c.que === actual.que && c.campo === actual.campo);
      return [elegir("Qué muestra", cifras.map((c, k) => [String(k), nombreDeCifra(c, cols)]), String(i), (v) => poner({ cifra: cifras[v] }, "cifra"), "cifra")];
    }
    if (s.como !== "grafico") return [];
    const g = graficoDe(s, cols), sumables = cols.filter((c) => c.tipo === "numero");
    const con = (cambio) => ({ grafico: { tipo: g.tipo, por: g.por, que: g.que, ...(g.campo && { campo: g.campo }), ...cambio } });
    return [
      elegir("Tipo de gráfico", Object.entries(TIPOS_DE_GRAFICO), g.tipo, (tipo) => poner(con({ tipo, por: (tipo === "tiempo") === (g.tipo === "tiempo") ? g.por : undefined }), "tipo"), "tipo"),
      elegir("Repartido por", g.tipo === "tiempo" ? Object.entries(POR_TIEMPO) : columnasParaRepartir(cols).map((c) => [c.clave, c.nombre]), g.por, (por) => poner(con({ por }), "por"), "por"),
      ...(sumables.length ? [elegir("Qué cuenta", [["", "Cuántas cosas"], ...sumables.map((c) => [c.clave, `Suma de ${c.nombre}`])], g.campo ?? "",
        (campo) => poner(con(campo ? { que: "total", campo } : { que: "cuantos", campo: undefined }), "que"), "que")] : []),
    ];
  };

  const propiedades = () => {
    if (!CON_PROPIEDADES.includes(s.como)) return [nota("Esta forma no muestra propiedades. Cambia la forma en «Diseño».")];
    const todas = conAjuste(info(s).cols, s.tabla?.columnas), a = s.tabla?.columnas;
    if (todas.length < 2) return [nota("No hay propiedades que mostrar todavía.")];
    const fila = (c, i) => {
      const fija = c.clave === FIJA, nombre = c.deSiempre;
      const ver = el("input", { type: "checkbox", className: "check", checked: !c.oculta, disabled: fija, ariaLabel: `Mostrar «${nombre}»`,
        title: fija ? "El nombre se ve siempre: es por donde se abre cada cosa" : "",
        onchange: () => ponerColumnas((ver.checked ? mostrar : esconder)(a, c.clave, c.porDefecto), `${c.clave}|ver`) });
      const campo = el("input", { value: c.nombre === nombre ? "" : c.nombre, placeholder: nombre, maxLength: LARGO_NOMBRE, ariaLabel: `Nombre de «${nombre}»`,
        onchange: () => ponerColumnas(renombrar(a, c.clave, campo.value, nombre), `${c.clave}|nombre`),
        onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); campo.blur(); campo.focus(); } } });
      // Se mueve dentro de su grupo (con varias categorías, cada una tiene su lista).
      const grupo = todas.filter((x) => x.grupo === c.grupo), j = grupo.indexOf(c);
      const correr = (paso) => () => {
        const claves = todas.map((x) => x.clave), otra = claves.indexOf(grupo[j + paso].clave);
        [claves[i], claves[otra]] = [claves[otra], claves[i]];
        ponerColumnas(ordenar(a, claves), `${c.clave}|${paso < 0 ? "antes" : "despues"}`);
      };
      const subir = el("button", { type: "button", className: "chico", textContent: "↑", ariaLabel: `Mover «${nombre}» antes`, disabled: fija || j < 1 || grupo[j - 1].clave === FIJA, onclick: correr(-1) });
      const bajar = el("button", { type: "button", className: "chico", textContent: "↓", ariaLabel: `Mover «${nombre}» después`, disabled: fija || j >= grupo.length - 1, onclick: correr(1) });
      for (const [x, que] of [[ver, "ver"], [campo, "nombre"], [subir, "antes"], [bajar, "despues"]]) marcar(x, `${c.clave}|${que}`);
      const li = el("li", { className: c.oculta ? "oculta" : "" }, ver, campo, subir, bajar);
      li.dataset.col = c.clave;
      return li;
    };
    const grupos = Map.groupBy(todas, (c) => c.grupo ?? "");
    const lista = el("div", { className: "lista-ajustar" }, ...[...grupos].flatMap(([grupo, xs]) =>
      [grupo ? el("h4", { textContent: grupo }) : "", el("ul", { className: "ajustar-columnas" }, ...xs.map((c) => fila(c, todas.indexOf(c))))]));
    return [lista, el("div", { className: "pie-ajustar" }, marcar(el("button", { type: "button", textContent: "Restaurar columnas", disabled: !a, onclick: () => ponerColumnas(undefined, "restaurar") }), "restaurar"))];
  };

  // Lo que se está armando en «Mostrar solo», entre dibujos.
  let nueva = { campo: "", op: "", valor: "" };
  const mostrarSolo = () => {
    const cols = paraFiltrar(columnasDeFiltro()), filtro = s.filtro ?? [];
    const nombreDe = (campo) => cols.find((c) => c.clave === (campo === "Título" ? FIJA : campo))?.nombre ?? campo;
    const periodo = typeof s.periodo === "object" ? "" : s.periodo ?? "todo";
    const cuando = elegir("Cuándo", [...(periodo ? [] : [["", "Entre fechas"]]), ...PERIODOS.map((p) => [p, NOMBRE_DE_PERIODO[p]])], periodo,
      (p) => p && poner({ periodo: p === "todo" ? null : p }, "periodo"), "periodo");
    const puestas = el("ul", { className: "condiciones-ajustar" }, ...filtro.map((c, i) => el("li", {}, el("span", { textContent: nombreDeCondicion(c, nombreDe(c.campo)) }),
      marcar(el("button", { type: "button", className: "chico", textContent: "×", ariaLabel: `Quitar «${nombreDeCondicion(c, nombreDe(c.campo))}»`,
        onclick: () => poner({ filtro: filtro.filter((_, k) => k !== i) }, "campo") }), `quitar|${i}`))));
    if (filtro.length >= TOPES.condiciones) return [cuando, puestas, nota(`Hasta ${TOPES.condiciones} condiciones.`)];
    const col = cols.find((c) => c.clave === nueva.campo) ?? cols[0];
    const ops = operadoresDe(col), op = ops.some(([k]) => k === nueva.op) ? nueva.op : ops[0][0];
    const opciones = col.tipo === "estado" ? ["Inbox", "Por hacer", "En curso", "Esperando", "Hecho"] : col.tipo === "seleccion" ? col.opciones ?? [] : null;
    let valor = null;
    if (pideValor(op)) {
      const tipo = col.tipo === "numero" ? "number" : col.tipo === "fecha" || col.tipo === "fecha_hora" ? "date" : "text";
      valor = opciones
        ? el("select", {}, ...opciones.map((o) => el("option", { value: o, textContent: o })))
        : el("input", { type: tipo, step: tipo === "number" ? "any" : null, maxLength: TOPES.texto, placeholder: "Valor" });
      valor.ariaLabel = "Valor";
      if (nueva.valor && (!opciones || opciones.includes(nueva.valor))) valor.value = nueva.valor;
      valor.oninput = () => (nueva.valor = valor.value);
      marcar(valor, "valor");
    }
    const agregar = (e) => {
      e.preventDefault();
      const c = condicionDe(col, op, valor?.value);
      if (!c) return valor?.focus();
      nueva = { campo: col.clave, op, valor: "" };
      poner({ filtro: [...filtro.filter((x) => !mismaCondicion(x, c)), c] }, "campo");
    };
    return [cuando, filtro.length ? puestas : nota("Se ve todo. Agrega una condición para ver solo lo que la cumple."),
      el("form", { className: "nueva-condicion", onsubmit: agregar },
        elegir("Mostrar solo donde", cols.map((c) => [c.clave, c.nombre]), col.clave, (campo) => { nueva = { campo, op: "", valor: "" }; pintar("campo"); }, "campo"),
        elegir("Condición", ops, op, (o) => { nueva = { ...nueva, campo: col.clave, op: o }; pintar("op"); }, "op"),
        valor ?? "", el("button", { textContent: "Agregar" }))];
  };
  // Para filtrar sirven las de todas las categorías, también en número o gráfico.
  const columnasDeFiltro = () => info({ ...s, como: "tabla" }).cols;

  const ordenarParte = () => {
    if (!CON_PROPIEDADES.includes(s.como)) return [nota("Esta forma no muestra una cosa tras otra: no hay nada que ordenar.")];
    const cols = conAjuste(info(s).cols, s.tabla?.columnas).filter((c) => c.clave !== "_formula" && (s.como !== "tabla" || !c.oculta));
    const orden = s.tabla?.orden;
    return [elegir("Ordenar por", [["", "Como siempre"], ...cols.map((c) => [c.clave, c.nombre])], orden?.col ?? "",
      (col) => ponerEnTabla({ orden: col ? { col, al: orden?.al ?? 1 } : null }, "por"), "por"),
    orden ? elegir("Sentido", [["1", "De menor a mayor"], ["-1", "De mayor a menor"]], String(orden.al),
      (al) => ponerEnTabla({ orden: { col: orden.col, al: Number(al) } }, "al"), "al") : ""];
  };

  const agrupar = () => {
    if (s.como !== "tabla") return [nota(s.como === "tablero" ? "«Por etapa» ya agrupa por estado. Elegir otra cosa llega en el próximo paso." : "Por ahora se agrupa solo en la tabla. En las demás formas llega en el próximo paso.")];
    const cols = conAjuste(info(s).cols, s.tabla?.columnas).filter((c) => !c.oculta && c.clave !== "_titulo" && c.clave !== "_formula");
    return [elegir("Agrupar por", [["", "Sin grupos"], ...cols.map((c) => [c.clave, c.nombre])], s.tabla?.agrupar ?? "", (v) => ponerEnTabla({ agrupar: v || null }, "grupo"), "grupo")];
  };

  const dibujar = { diseno, propiedades, "mostrar-solo": mostrarSolo, ordenar: ordenarParte, agrupar,
    "abrir-en": () => [nota("Todo se abre en su ficha. Elegir dónde llega en el próximo paso.")] };
  let actual = parte;
  const id = "ajustar-" + Math.random().toString(36).slice(2, 8);
  const panel = el("div", { className: "parte-ajustar", role: "tabpanel", id: `${id}-parte`, tabIndex: -1 });
  const pestanas = PARTES.map(([k, nombre], i) => {
    const p = el("button", { type: "button", role: "tab", id: `${id}-tab-${k}`, textContent: nombre, onclick: () => ir(k),
      onkeydown: (e) => {
        const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!paso) return;
        e.preventDefault();
        const j = (i + paso + PARTES.length) % PARTES.length;
        ir(PARTES[j][0]);
        pestanas[j].focus();
      } });
    p.setAttribute("aria-controls", panel.id);
    return p;
  });
  function ir(k) {
    actual = k;
    pintar();
  }
  // enfocar: la marca (data-ajuste) del control que se queda con el teclado después de dibujar.
  function pintar(enfocar) {
    PARTES.forEach(([k], i) => Object.assign(pestanas[i], { ariaSelected: String(k === actual), tabIndex: k === actual ? 0 : -1 }));
    panel.setAttribute("aria-labelledby", `${id}-tab-${actual}`);
    const corrido = panel.querySelector(".lista-ajustar")?.scrollTop;
    panel.replaceChildren(...dibujar[actual]());
    if (corrido) panel.querySelector(".lista-ajustar").scrollTop = corrido;
    if (!enfocar) return;
    // Un control que quedó apagado o ya no está le pasa el teclado a su fila o a la parte.
    const x = [...panel.querySelectorAll("[data-ajuste]")].find((y) => y.dataset.ajuste === enfocar);
    (x && !x.disabled ? x : x?.closest("li")?.querySelector("input:not(:disabled)") ?? panel).focus();
  }

  const d = flotante(`Ajustar «${info(s).titulo}»`, el("div", { className: "segmento pestanas-ajustar", role: "tablist", ariaLabel: "Qué ajustar" }, ...pestanas), panel);
  d.classList.add("dialogo-ajustar");
  pintar();
  if (foco) {
    const li = [...panel.querySelectorAll("li[data-col]")].find((x) => x.dataset.col === foco);
    li?.querySelector("input:not(:disabled)")?.focus();
    li?.scrollIntoView({ block: "nearest" });
  }
  return d;
}
