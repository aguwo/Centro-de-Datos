// Paso 324: el boceto que Martita programó, en el lugar donde va a quedar el bloque (lo pone crear-bloque.js; solo para la
// cuenta dueña). Es el bloque verdadero corriendo en su caja: lee datos reales, pero aquí no existe cómo escribir ni está
// instalado en ninguna parte. Se le piden cambios con palabras, señalando una parte si hace falta, y se aprueba o se descarta.
import { tiempoParaBloque } from "./clima.js";
import { verCarpeta } from "./carpeta-bloque.js";
import { el, db, datos, dia, ocupado, avisar } from "./base.js";
import { cargando } from "./carga.js";
import { motor, firmaDe, internet } from "./programados.js";
import { dietaElegida } from "./salud.js";
import { periodoElegido, deMasDelRegistro } from "./finanzas.js";
import { serviciosDe } from "./bloques-servicios.js";
import { ErrorDelBloque } from "./caja-reglas.js";
import { escrituras, esLectura } from "./manifiesto.js";
import { usoDe, listaDeSitios } from "./bloques-panel.js";
import { bloques, versionDe, archivosDe, leerArchivo } from "./bloques-datos.js";
import { anchoDe, altoDe } from "./resumenes.js";
import { TOPES } from "./receta.js";
import { paginasALaVista, esDelSelector } from "./selector-paginas.js";
import { pedir, cancelar, descartar, aprobar, versionDeBoceto } from "./bocetos.js";
import { trabajando, sinTomar, demora, arreglarSolo, CANCELADO } from "./bocetos-datos.js";

const EN_BOCETO = "Es un boceto: al aprobarlo, esto ya funciona.";
/**
 * Lo que un boceto puede pedir: leer, igual que un bloque puesto. Para escribir no hay servicio de verdad: cada escritura
 * es una función que solo contesta que no.
 */
export function serviciosDelBoceto(manifiesto, { carpeta, conInternet, verPaginas, alIntentar = () => {}, alEscribir = EN_BOCETO }) {
  const s = serviciosDe({ manifiesto: { permisos: manifiesto.permisos.filter(esLectura), sitios: conInternet ? manifiesto.sitios : [] }, db, datos, dia, carpeta, puedeEscribir: async () => false, internet: internet.ultimo, periodo: periodoElegido, clima: tiempoParaBloque, dieta: () => dietaElegida(), deMas: deMasDelRegistro,
    verCarpeta: carpeta ? (permisos, refDe) => verCarpeta(carpeta, permisos, refDe) : undefined, verPaginas });
  const no = (texto, avisa) => async () => { avisa?.(); throw new ErrorDelBloque(texto); };
  for (const p of escrituras(manifiesto)) s.servicios[p] = no(alEscribir, alIntentar);
  if (!conInternet) for (const x of manifiesto.sitios) s.servicios["internet:" + x] = no("Falta que permitas recibir datos de internet.");
  return { permisos: Object.keys(s.servicios), servicios: s.servicios };
}

let cuantos = 0;
/** La vista de los bocetos de un lugar. escrito: Map(página -> el cambio a medio escribir). Devuelve { caja, dibujar(boceto, pagina, puestos), quitar() }. */
export function vistaBoceto({ escrito, alAprobar = () => {} }) {
  const caja = el("section", { className: "boceto", ariaLabel: "Boceto del bloque" });
  let actual = null; // lo que se está viendo: una conversación
  const boton = (textContent, onclick, className = "") => el("button", { type: "button", textContent, className, onclick });

  function abrir(b, pagina) {
    const id = "cambio-boceto-" + ++cuantos;
    let puestos = 0, aLaVista = null, dibujada = null, parte = null, senalando = false, vieja = "", quieto = false, listo = null;
    const titulo = el("h4"), dibujo = el("div", { className: "dibujo-bloque" }), espera = el("div", { className: "espera-boceto" });
    const tarjeta = el("section", { className: "grupo-carpeta programado tarjeta-boceto" }, titulo, espera, dibujo);
    Object.assign(tarjeta.dataset, { ancho: anchoDe({}), anchoCelular: 2, alto: altoDe({}) });
    const estado = el("div", { className: "estado-boceto", role: "status" }), uso = el("div", { className: "uso-boceto" });
    const campo = el("textarea", { id, rows: 2, maxLength: 2000, placeholder: "Ej. más grande el total, y sin los que ya están hechos", value: escrito.get(b.clave) ?? "" });
    campo.oninput = () => { escrito.set(b.clave, campo.value); };
    const elegida = el("p", { className: "parte-boceto", hidden: true });
    const senalar = boton("Señalar una parte", () => modoSenalar(!senalando));
    const mandar = boton("Pedir el cambio", pedirCambio), si = boton("Aprobar", (e) => ocupado(e.currentTarget, poner), "principal");
    const cambios = el("div", { className: "cambios-boceto" }, el("label", { htmlFor: id, textContent: "¿Le cambiarías algo?" }), campo, elegida,
      el("div", { className: "botones-bloque" }, mandar, senalar));
    const dejar = boton("Descartar", async () => {
      if (dejar.dataset.seguro === undefined) { dejar.dataset.seguro = ""; dejar.textContent = "¿Descartar el boceto?"; setTimeout(() => { delete dejar.dataset.seguro; dejar.textContent = "Descartar"; }, 5000); return; }
      await ocupado(dejar, () => descartar(b));
    });
    const decidir = el("div", { className: "decidir-boceto" }, uso, el("div", { className: "botones-bloque" }, si, dejar));
    const cuerpo = el("div", { className: "cuerpo-pagina" }, tarjeta), abajo = el("div", { className: "pedir-bloque" }, estado, cambios, decidir);
    abajo.dataset.teclas = ""; // las flechas son del cuadro, no del escritorio
    for (const t of ["touchstart", "touchend"]) abajo.addEventListener(t, (e) => e.stopPropagation(), { passive: true });

    // Los sitios de internet que él aceptó. Una versión recibe datos solo si todos los suyos están aquí: pedir uno nuevo vuelve a preguntar.
    // En un cambio parte con lo que el bloque ya tenía aceptado, con la regla de la base (guardar_bloque): sirve mientras
    // no lea ni escriba nada nuevo.
    const aceptados = new Set();
    let heredado = null; // los permisos con que se aceptó internet
    const conInternet = (m) => m.sitios.length > 0 && m.sitios.every((s) => aceptados.has(s)) && (!heredado || m.permisos.every((p) => heredado.has(p)));
    const suyo = b.bloque?.id, deAntes = (async () => {
      if (!suyo) return; // un cambio es siempre de un bloque tuyo: lo que ya tenía no se vuelve a preguntar (paso 358)
      const { manifiesto } = await versionDe(suyo, b.bloque.version);
      for (const s of manifiesto.sitios) aceptados.add(s);
      heredado = new Set(manifiesto.permisos);
    })().catch(() => {}); // sin poder leerlo, se vuelve a preguntar
    const fallidas = new Map(); // versión -> el error que dio al abrirse
    const ultima = () => b.versiones.at(-1);
    const m = motor(dibujo, {
      cual: "boceto:" + b.conversacion, tarjeta, puede: () => !!aLaVista && !quieto && !!bloques.apagados && !bloques.apagados.has("todos"),
      fuente: async () => {
        const de = aLaVista, v = await versionDeBoceto(de);
        await deAntes;
        return { de, nombre: v.nombre, codigo: v.codigo, ...(suyo && { archivos: { lista: archivosDe(suyo), leer: (nombre) => leerArchivo(suyo, nombre) } }), ...serviciosDelBoceto(v.manifiesto, { verPaginas: esDelSelector(b.bloque) ? paginasALaVista : undefined, carpeta: pagina.carpeta ?? null, conInternet: conInternet(v.manifiesto), alIntentar: () => decir(EN_BOCETO) }) };
      },
      alMostrar: ({ de }) => { dibujada = de; pintar(); },
      alCaer: (texto, { de }) => {
        // Una versión que no anda: se le pide a Martita que la arregle (una vez) y mientras tanto se vuelve a la última que sí.
        fallidas.set(de, texto);
        if (de !== aLaVista) return; // ya venía otra: esa se abre sola
        dibujada = null;
        const suya = b.versiones.find((v) => v.id === aLaVista);
        if (suya && arreglarSolo(b, suya)) arreglar("arreglo:" + suya.id);
        const buena = b.versiones.slice(0, b.versiones.indexOf(suya)).findLast((v) => !fallidas.has(v.id));
        if (buena) { aLaVista = buena.id; m.reabrir(); }
        pintar();
      },
      alSenalar: (p) => { parte = { texto: p.texto, camino: p.camino, html: p.html }; pintarParte(); if (matchMedia("(hover: hover)").matches) campo.focus({ preventScroll: true }); },
    });
    const arreglar = (unaVez) => pedir(pagina, "El boceto falló al abrirse.", { boceto: b, unaVez, sobre: ultima().id, falla: fallidas.get(ultima().id).slice(0, 300) });

    let dicho = "";
    const decir = (texto) => { dicho = texto; pintar(); };
    function modoSenalar(que) {
      senalando = que; senalar.ariaPressed = String(que);
      if (!que) parte = null;
      m.senalar(que); pintarParte();
    }
    function pintarParte() {
      elegida.hidden = !senalando;
      elegida.replaceChildren(...(parte ? ["Señalaste ", el("b", { textContent: parte.texto ? `«${parte.texto.length > 60 ? parte.texto.slice(0, 60) + "…" : parte.texto}»` : "una parte sin texto" }), ". Tócala de nuevo para tomar lo que la rodea."] : ["Toca en el boceto la parte que quieres cambiar."]));
    }
    async function pedirCambio() {
      const texto = campo.value.trim();
      if (!texto) { decir("Escribe primero qué le cambiarías."); return campo.focus(); }
      if (!await ocupado(mandar, () => pedir(pagina, texto, { boceto: b, sobre: aLaVista, ...(parte && { parte }) }))) return;
      campo.value = ""; escrito.delete(b.clave); dicho = "";
      modoSenalar(false);
    }
    // Se aprueba solo lo que ya se vio dibujado y con su lista de permisos puesta.
    const sePuedeAprobar = () => !trabajando(b) && !!aLaVista && dibujada === aLaVista && uso.dataset.version === aLaVista;
    async function poner() {
      if (!suyo && puestos >= TOPES.bloques) return avisar(`Una página lleva hasta ${TOPES.bloques} bloques. Quita uno para poner este.`);
      const de = dibujada; // lo que está a la vista ahora, aunque llegue otra mientras tanto
      if (!sePuedeAprobar()) return;
      const { nombre, manifiesto } = await versionDeBoceto(de);
      if (await aprobar(b, de, pagina, { internet: conInternet(manifiesto) })) { alAprobar(); avisar(suyo ? `«${nombre}» quedó cambiado.` : `«${nombre}» quedó puesto en «${pagina.nombre}».`); }
    }
    const reintentar = () => { const u = b.ultimo; return pedir(pagina, u.texto, { boceto: b, ...(u.sobre && { sobre: u.sobre }), ...(u.parte && { parte: u.parte }), ...(u.falla && { falla: u.falla }) }); };

    async function pintar() {
      const va = trabajando(b), hay = b.versiones.length > 0, u = b.ultimo, fallo = fallidas.get(ultima()?.id), version = b.versiones.find((v) => v.id === aLaVista);
      caja.classList.toggle("trabajando", va);
      tarjeta.ariaBusy = String(va);
      titulo.replaceChildren(version?.nombre ?? bloques.todos.get(suyo)?.nombre ?? "Tu bloque", el("small", { textContent: suyo ? "Boceto del cambio" : "Boceto" }));
      espera.hidden = hay; dibujo.hidden = !hay;
      cambios.hidden = !hay; decidir.hidden = !hay;
      for (const x of [mandar, senalar]) x.disabled = va;
      si.disabled = !sePuedeAprobar();
      if (!hay) espera.replaceChildren(...(va ? [listo ??= cargando(suyo ? "Martita está haciendo el cambio…" : "Martita está programando tu bloque…")] : []), el("p", { textContent: `Pediste: «${u.texto}»` }));
      const lineas = [];
      if (sinTomar(b)) lineas.push(el("p", { textContent: "Martita todavía no lo toma. Puede que esté apagada o que falte reiniciarla. Tu pedido queda esperando." }));
      else if (demora(b)) lineas.push(el("p", { textContent: "Está tardando más de lo normal. Puedes cancelarlo y pedirlo de nuevo." }));
      else if (va) lineas.push(el("p", { textContent: u.falla ? "Falló al abrirse. Martita ya lo está arreglando…" : hay ? "Martita está haciendo el cambio…" : "Suele tardar menos de un minuto. Puedes seguir usando la web: aparece aquí mismo." }));
      else if (u.estado === "error" && u.error !== CANCELADO) lineas.push(el("p", {}, el("b", { textContent: "No salió. " }), u.error ?? "Martita no pudo hacerlo."));
      else if (fallo) lineas.push(el("p", {}, el("b", { textContent: aLaVista !== ultima().id ? "Lo último falló al abrirse, así que ves la versión anterior. " : "El boceto falló al abrirse. " }), fallo));
      else if (dicho) lineas.push(el("p", { textContent: dicho }));
      else if (version) lineas.push(el("p", { textContent: version.texto }));
      const conError = !va && u.estado === "error" && u.error !== CANCELADO, roto = !va && !conError && fallo;
      const botones = [va && boton("Cancelar", (e) => ocupado(e.currentTarget, () => cancelar(b))), conError && boton("Reintentar", (e) => ocupado(e.currentTarget, reintentar), "principal"),
        roto && boton("Pedir que lo arregle", (e) => ocupado(e.currentTarget, () => arreglar())), conError && !hay && boton("Cerrar", () => descartar(b))].filter(Boolean);
      // Igual a lo que ya se ve, no se toca: se redibuja cada pocos segundos y se perdería el foco (y un lector lo repetiría).
      const clave = lineas.map((x) => x.textContent).join() + botones.map((x) => x.textContent).join();
      if (estado.dataset.clave !== clave) { estado.dataset.clave = clave; estado.replaceChildren(...lineas, ...(botones.length ? [el("div", { className: "botones-bloque" }, ...botones)] : [])); }
      if (!version) return;
      const de = aLaVista, v = await versionDeBoceto(de).catch(() => null);
      await deAntes;
      if (!v || de !== aLaVista) return;
      const acepto = conInternet(v.manifiesto);
      if (uso.dataset.de === de + acepto) return;
      uso.dataset.de = de + acepto; uso.dataset.version = de;
      const { lee, escribe } = usoDe(v.manifiesto), sitios = v.manifiesto.sitios.length;
      uso.replaceChildren(el("p", { textContent: [lee ? lee + "." : "No lee tus datos.", escribe ? `Al aprobarlo podrá escribir sin preguntar: ${escribe[0].toLowerCase()}${escribe.slice(1)}.` : "No escribe nada.", sitios ? "" : "No usa internet."].filter(Boolean).join(" ") }),
        ...(sitios ? [el("p", { textContent: acepto ? "Recibe datos de internet, solo de aquí:" : "Al aprobarlo recibirá datos de internet sin preguntar, solo de aquí:" }), listaDeSitios(v.manifiesto),
          ...(acepto ? [] : [boton("Permitir internet", () => { for (const s of v.manifiesto.sitios) aceptados.add(s); heredado = null; internet.bajarTodos(v.manifiesto.sitios).then(() => m.cambio()); m.reemplazar(); pintar(); })])] : []));
      si.disabled = !sePuedeAprobar();
    }

    const alDato = async () => { // cambió algo del centro: al bloque se le avisa solo si es de lo que lee
      if (!aLaVista) return;
      const v = await versionDeBoceto(aLaVista).catch(() => null), f = v && firmaDe(v.manifiesto.permisos);
      if (f && f !== vieja) { if (vieja) m.cambio(); vieja = f; }
    };
    const alBloque = () => m.revisar();
    document.addEventListener("datos", alDato); document.addEventListener("bloques", alBloque);
    pintarParte();
    caja.replaceChildren(cuerpo, abajo);
    let vista = null; // la última versión que llegó
    return {
      conversacion: b.conversacion,
      actualizar(nuevo, donde, van) {
        b = nuevo; pagina = donde; puestos = van;
        const u = ultima();
        if (u && u.id !== vista) {
          const primera = vista === null;
          vista = u.id; aLaVista = u.id; dicho = ""; vieja = "";
          // La primera al abrir respeta la marca de caída (motor): si la web se cerró mal con ella, no se abre sola.
          if (primera) m.revisar(); else m.reemplazar();
          alDato();
        }
        pintar();
      },
      desmontar() { quieto = true; m.desmontar(); document.removeEventListener("datos", alDato); document.removeEventListener("bloques", alBloque); caja.replaceChildren(); },
    };
  }
  return {
    caja,
    dibujar(b, pagina, puestos) {
      if (actual?.conversacion !== b.conversacion) { actual?.desmontar(); actual = abrir(b, pagina); }
      actual.actualizar(b, pagina, puestos);
    },
    quitar() { actual?.desmontar(); actual = null; },
  };
}
