// Paso 159: conectar dos cosas, más simple y con más opciones. Se usa en la ficha («+ Conectar») y desde el clic derecho.
// Antes solo se podía conectar hacia afuera y con las pocas relaciones que cada tipo traía (una tarea solo «trataba
// sobre» un tópico). Ahora es armar una frase:
//   1. ¿Con qué?  un buscador sobre todo lo que ves. Sin escribir, sugiere lo que está cerca (lo de su misma carpeta
//                 y lo que su tipo suele conectar). Flechas y Enter para elegir sin mouse.
//   2. ¿Cómo?     «Comprar materiales  [está bloqueada por]  Diseñar el stand»: se elige la relación entre botones
//                 (primero las que su tipo sugiere, ★), con ⇄ se da vuelta la frase, y «Otra…» deja escribir una propia.
//   3. Conectar.  Queda abierto para conectar otra; «Listo» lo cierra.
// En un proyecto compartido avisa quién la va a ver: entre dos cosas del proyecto, todos; con algo de afuera, solo tú
// (lo decide la base, SQL 0040). Un lector no conecta.
import { el, datos, avisar, sinTildes, cajasDe, rolEn, colorDe as colorDeTipo, colorDeProyecto } from "./base.js";
import { conectar } from "./acciones.js";
import { insignia } from "./dibujos.js";
import { iconoDe } from "./formas.js";

// Las relaciones de siempre: cómo se lee hacia adelante (la flecha) y su nombre corto para los botones.
export const RELACIONES = [
  { clave: "relacionado_con", texto: "está relacionada con", boton: "Relacionada" },
  { clave: "bloqueado_por", texto: "está bloqueada por", boton: "Bloqueada por" },
  { clave: "depende_de", texto: "depende de", boton: "Depende de" },
  { clave: "aporta_a", texto: "aporta a", boton: "Aporta a" },
  { clave: "trata_sobre", texto: "trata sobre", boton: "Trata sobre" },
  { clave: "usa", texto: "usa", boton: "Usa" },
  { clave: "sigue_a", texto: "va después de", boton: "Va después de" },
  { clave: "inspirado_en", texto: "se inspira en", boton: "Se inspira en" },
];
const PROHIBIDAS = ["pertenece_a"]; // estar dentro de algo no es una conexión: es su carpeta (mover)
// Cómo se lee una relación (las propias, con espacios: «hecho_con» → «hecho con»).
export const nombreRelacion = (clave) => RELACIONES.find((r) => r.clave === clave)?.texto ?? clave.replaceAll("_", " ");
// «Me salió de una charla» → «me_salio_de_una_charla»
const aClave = (t) => sinTildes(t).replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);

const MAX = 8;
// Lo que contiene cosas usa el color de su proyecto; lo demás, el de su tipo (como en la ficha).
const colorDe = (x) => (datos.tipo.get(x.tipos.clave)?.contiene ? colorDeProyecto(x.id) : colorDeTipo(x.tipos.clave));
const dondeEsta = (x) => cajasDe(x.id).map((id) => datos.nodo.get(id)?.titulo).filter(Boolean).reverse().join(" › ");

// Las relaciones que el tipo de «origen» sugiere hacia el tipo de «destino» (tipos.conexiones), en clave.
function sugeridas(origen, destino) {
  const reglas = datos.tipo.get(origen.tipos.clave)?.conexiones ?? [];
  return reglas.filter((r) => !r.hacia || r.hacia.includes(destino.tipos.clave)).map((r) => r.relacion).filter((r) => !PROHIBIDAS.includes(r));
}

// Quién va a ver la conexión entre a y b (texto para avisar), o nada si es lo de siempre (todo tuyo).
function quienLaVe(a, b) {
  if (a.compartido_en && a.compartido_en === b.compartido_en) return `La verán todos en «${datos.nodo.get(a.compartido_en)?.titulo ?? "el proyecto"}».`;
  if (a.compartido_en || b.compartido_en) return "Solo tú la verás: une algo de un proyecto compartido con algo de afuera.";
  return "";
}
const esLector = (x) => rolEn(x) === "lector";

// El panel. n: desde dónde se conecta. alCambiar(): para que la ficha se redibuje; listo(): cerrarlo.
// estado vive afuera (en la ficha) para que un redibujo no borre lo que escribiste.
export function panelConectar(n, estado, { listo }) {
  if (esLector(n)) return el("p", { className: "vacio conectar-nuevo", textContent: "En este proyecto eres lector: puedes mirar las conexiones, pero no hacer nuevas." });
  const caja = el("div", { className: "conectar-nuevo" });
  dibujar();
  return caja;

  function dibujar() {
    const otro = datos.nodo.get(estado.con);
    caja.replaceChildren(...(otro ? armarFrase(otro) : buscar()));
  }

  // ---------- 1. ¿Con qué? ----------
  function buscar() {
    const lista = el("ul", { className: "candidatos", role: "listbox", ariaLabel: "Con qué conectar" });
    const campo = el("input", { type: "search", value: estado.texto ?? "", placeholder: "¿Con qué la conectas? Escribe un nombre…",
      ariaLabel: "Buscar con qué conectar", autocomplete: "off",
      oninput: () => { estado.texto = campo.value; estado.marcado = 0; llenar(); },
      onkeydown: (e) => {
        const botones = [...lista.querySelectorAll("button")];
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          estado.marcado = Math.max(0, Math.min(botones.length - 1, (estado.marcado ?? 0) + (e.key === "ArrowDown" ? 1 : -1)));
          marcar(botones);
        } else if (e.key === "Enter") { e.preventDefault(); botones[estado.marcado ?? 0]?.click(); }
      } });
    const titulo = el("small", { className: "pista" });
    function llenar() {
      const texto = sinTildes((estado.texto ?? "").trim());
      const cerca = new Set([datos.padre.get(n.id), ...datos.todos.filter((x) => datos.padre.get(x.id) === datos.padre.get(n.id)).map((x) => x.id)]);
      const conRegla = new Set((datos.tipo.get(n.tipos.clave)?.conexiones ?? []).flatMap((r) => r.hacia ?? []));
      const puntaje = (x) => {
        const t = sinTildes(x.titulo);
        return (texto ? (t.startsWith(texto) ? 4 : t.split(/\s+/).some((p) => p.startsWith(texto)) ? 3 : 1) : 0)
          + (cerca.has(x.id) ? 2 : 0) + (conRegla.has(x.tipos.clave) ? 1 : 0) + (x.estado === "Hecho" ? -1 : 0);
      };
      const candidatos = datos.todos
        .filter((x) => x.id !== n.id && (texto ? sinTildes(x.titulo).includes(texto) : cerca.has(x.id) || conRegla.has(x.tipos.clave)))
        .map((x) => [x, puntaje(x)]).sort((a, b) => b[1] - a[1] || a[0].titulo.localeCompare(b[0].titulo, "es")).slice(0, MAX).map(([x]) => x);
      titulo.textContent = texto ? "" : "Sugerencias: lo que está cerca y lo que suele conectarse";
      lista.replaceChildren(...candidatos.map((x) => el("li", {}, el("button", { type: "button", role: "option",
        onclick: () => { estado.con = x.id; estado.relacion = null; estado.alReves = false; dibujar(); } },
      insignia(iconoDe(x), colorDe(x), "chica"),
      el("span", { className: "que" }, el("span", { textContent: x.titulo }), el("small", { textContent: [x.tipos.nombre, dondeEsta(x) && "en " + dondeEsta(x)].filter(Boolean).join(" · ") }))))),
      candidatos.length ? "" : el("li", { className: "vacio", textContent: texto ? "Nada con ese nombre." : "Escribe para buscar entre todas tus cosas." }));
      marcar([...lista.querySelectorAll("button")]);
    }
    function marcar(botones) { botones.forEach((b, i) => b.ariaSelected = String(i === (estado.marcado ?? 0))); }
    llenar();
    setTimeout(() => campo.focus());
    return [el("div", { className: "fila" }, campo, el("button", { type: "button", textContent: "Listo", onclick: listo })), titulo, lista];
  }

  // ---------- 2. ¿Cómo? ----------
  function armarFrase(otro) {
    const [a, b] = estado.alReves ? [otro, n] : [n, otro];
    const sug = sugeridas(a, b);
    const claves = [...sug, ...RELACIONES.map((r) => r.clave).filter((c) => !sug.includes(c))];
    estado.relacion ??= sug[0] ?? "relacionado_con";
    const propia = estado.relacion === "otra";
    const relacion = propia ? aClave(estado.otra ?? "") : estado.relacion;
    const ya = datos.conexiones.some((c) => c.origen_id === a.id && c.destino_id === b.id && c.relacion === relacion);
    const lector = esLector(otro) && otro.compartido_en !== n.compartido_en;

    const punta = (x) => el("span", { className: "punta" }, insignia(iconoDe(x), colorDe(x), "chica"), el("b", { textContent: x.titulo }));
    const frase = el("p", { className: "frase" }, punta(a),
      el("span", { className: "verbo", textContent: propia ? (estado.otra?.trim() || "…") : nombreRelacion(relacion) }), punta(b),
      el("button", { type: "button", className: "chico", textContent: "⇄", title: "Dar vuelta la frase", ariaLabel: "Dar vuelta la frase",
        onclick: () => { estado.alReves = !estado.alReves; estado.relacion = null; dibujar(); } }));
    const botones = el("div", { className: "relaciones", role: "group", ariaLabel: "Relación" },
      ...claves.map((c) => el("button", { type: "button", ariaPressed: String(c === estado.relacion),
        textContent: (sug.includes(c) ? "★ " : "") + (RELACIONES.find((r) => r.clave === c)?.boton ?? nombreRelacion(c)),
        title: sug.includes(c) ? "Sugerida para estos tipos" : "", onclick: () => { estado.relacion = c; dibujar(); } })),
      el("button", { type: "button", ariaPressed: String(propia), textContent: "Otra…", onclick: () => { estado.relacion = "otra"; dibujar(); } }));
    const otra = propia ? el("input", { value: estado.otra ?? "", placeholder: "Ej. salió de, es parte de la idea de…", ariaLabel: "Relación propia", maxLength: 40,
      oninput: () => { estado.otra = otra.value; frase.querySelector(".verbo").textContent = otra.value.trim() || "…"; },
      onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); hacer.click(); } } }) : "";
    if (otra) setTimeout(() => otra.focus());
    const aviso = lector ? `Eres lector en el proyecto de «${otro.titulo}»: no puedes conectarla.` : ya ? "Ya están conectadas así." : quienLaVe(a, b);
    const hacer = el("button", { type: "button", className: "principal", textContent: "Conectar", disabled: ya || lector, onclick: async () => {
      const r = propia ? aClave(estado.otra ?? "") : estado.relacion;
      if (!r || r.length < 2) return avisar("Escribe cómo se relacionan (por ejemplo «salió de»).");
      if (PROHIBIDAS.includes(r)) return avisar("Para poner algo dentro de una carpeta, muévelo (no se conecta).");
      if (await conectar(a.id, { relacion: r, destino_id: b.id })) {
        avisar(`Conectadas: «${a.titulo}» ${nombreRelacion(r)} «${b.titulo}».`);
        Object.assign(estado, { con: null, texto: "", relacion: null, alReves: false, otra: "" });
        dibujar();
      }
    } });
    return [frase, botones, otra, el("small", { className: "pista", textContent: aviso }),
      el("div", { className: "fila final" },
        el("button", { type: "button", textContent: "‹ Elegir otra cosa", onclick: () => { estado.con = null; dibujar(); } }), hacer)];
  }
}
