// Paso 311: el pedido que la persona le pega a su IA para que le haga un bloque. Lo arma la web con lo que ella escribió y la
// página donde está, así no hay que nombrarla. Función pura: tests/pedido-bloque.test.mjs.
// Las reglas para programarlo no van aquí: las entrega la herramienta guia_de_bloques del MCP.
export const LARGO = 2000; // letras del pedido
const enUnaLinea = (t) => String(t ?? "").replace(/\s+/g, " ").trim().slice(0, 120);

// Paso 331: las IA que la web abre con el pedido. El «?q=» que lo deja escrito no está documentado y puede perderse (al
// iniciar sesión, por ejemplo): por eso la web además lo copia. Gemini no tiene cómo recibirlo. Se pide solo dejarlo escrito; ChatGPT puede enviarlo solo (por ejemplo, sin sesión iniciada).
export const IAS_PEDIDO = [
  { id: "claude", nombre: "Claude", direccion: "https://claude.ai/new", recibe: true },
  { id: "chatgpt", nombre: "ChatGPT", direccion: "https://chatgpt.com/", recibe: true },
  { id: "gemini", nombre: "Gemini", direccion: "https://gemini.google.com/app", recibe: false },
];
export const LARGO_DIRECCION = 8000; // una dirección más larga se puede cortar o rechazar: se abre sin el pedido y se pega

/** { url, escrito }: escrito dice si el pedido va en la dirección. */
export function enlaceIA(ia, pedido) {
  const u = new URL(ia.direccion);
  if (ia.recibe) u.searchParams.set("q", pedido);
  return ia.recibe && u.href.length <= LARGO_DIRECCION ? { url: u.href, escrito: true } : { url: ia.direccion, escrito: false };
}

/** pagina: { nombre, fija: "hoy" } si es una página fija (paginas-fijas.js), o { nombre, carpeta: <id> } si es una carpeta. */
export function armarPedido(texto, { nombre, fija, carpeta }) {
  const quiero = String(texto ?? "").trim().slice(0, LARGO);
  return `Hazme un bloque programado para mi página «${enUnaLinea(nombre)}» del Centro de datos.

Lo que quiero ver o hacer ahí:
${quiero}

Cómo hacerlo, con el conector Centro de datos:
1. Lee primero guia_de_bloques.
2. Créalo con crear_bloque y ${fija ? `pagina: "${fija}"` : `dentro: "${carpeta}"`}, para que quede en esa página.
3. Usa los colores, las letras y los espacios de la web, y que se lea bien en el celular y en el computador.
4. Pide solo los permisos que necesite. Si algo de lo que quiero no se puede, dímelo en simple y haz lo más parecido.
Si no tienes ese conector, no escribas el código: dime que falta conectarlo.`;
}

/** Paso 338: el pedido para cambiar un bloque que ya está. bloque: { id, nombre }. */
export function armarCambio(texto, { nombre: pagina }, { id, nombre }) {
  const quiero = String(texto ?? "").trim().slice(0, LARGO);
  return `Cambia mi bloque programado «${enUnaLinea(nombre)}» (id ${id}) de la página «${enUnaLinea(pagina)}» del Centro de datos.

Lo que quiero cambiar:
${quiero}

Cómo hacerlo, con el conector Centro de datos:
1. Lee primero guia_de_bloques.
2. Lee su código con ver_bloques y bloque: "${id}".
3. Guárdalo con cambiar_bloque y bloque: "${id}". No crees otro bloque ni mandes pagina ni dentro.
4. Cambia solo lo que pido: lo demás queda igual.
5. Pide permisos nuevos solo si hacen falta. Si algo de lo que quiero no se puede, dímelo en simple y haz lo más parecido.
Si no tienes ese conector, no escribas el código: dime que falta conectarlo.`;
}
