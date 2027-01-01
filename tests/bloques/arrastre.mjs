// Un bloque propio deja arrastrar una cosa (data-arrastra): lo que llega es su id, como desde una fila de siempre.
import { ANA, CASA, entrar, espera, resultado, rest, vale, nav } from "./comun.mjs";

const tipos = Object.fromEntries((await rest(ANA, "tipos?select=id,clave&owner_id=is.null")).map((t) => [t.clave, t.id]));
const nodo = async (tipo, titulo, estado) => (await rest(ANA, "nodos", { method: "POST", body: JSON.stringify({ tipo_id: tipos[tipo], titulo, estado }) }))[0].id;
const tarea = await nodo("tarea", "Soltar esta tarea", "Por hacer"), proyecto = await nodo("proyecto", "Un proyecto", null);
const fechaDe = async (id) => (await rest(ANA, `nodos?id=eq.${id}&select=fecha`))[0].fecha;

const p = await entrar(ANA, CASA);
await p.goto("http://127.0.0.1:8080/#hoy"); await p.reload(); await p.waitForSelector("#hoy .w-el-tiempo .caja-bloque", { timeout: 30_000 });
const abrir = (directo) => p.evaluate(async (directo) => {
  const { abrirDirecto } = await import("/js/directo.js"), { abrirCaja } = await import("/js/caja.js");
  for (const d of document.querySelectorAll("dialog[open]")) d.close(); // la ventana de novedades taparía el arrastre
  document.querySelector("#prueba-arrastre")?.remove();
  const donde = Object.assign(document.createElement("div"), { id: "prueba-arrastre" });
  donde.style.cssText = "position:fixed;inset:80px auto auto 80px;width:320px;z-index:99999;background:white;color:black";
  const destino = Object.assign(document.createElement("div"), { id: "destino", textContent: "soltar aquí" });
  destino.style.cssText = "height:80px;border:1px solid;margin-top:12px";
  destino.ondragover = (e) => e.preventDefault();
  destino.ondrop = (e) => { e.preventDefault(); destino.dataset.llego = e.dataTransfer.getData("text/plain"); };
  const hueco = document.createElement("div");
  donde.append(hueco, destino); document.body.append(donde);
  (directo ? abrirDirecto : abrirCaja)(hueco, { nombre: "Prueba", estilo: { oscuro: false, variables: {} }, permisos: [], servicios: {}, cosaDe: (r) => (r === "c1" ? "id-de-verdad" : null),
    codigo: 'centro.dibujar(`<div data-arrastra="c1" style="height:30px">una tarea</div>`);' });
}, directo);
await abrir(true);
const fila = p.locator("#prueba-arrastre [data-arrastra]");
await fila.waitFor({ timeout: 10_000 });
vale(await fila.evaluate((x) => x.draggable), "en un bloque propio la fila se puede arrastrar");
await fila.dragTo(p.locator("#destino"));
await espera(async () => (await p.locator("#destino").getAttribute("data-llego")) === "id-de-verdad", "y llega el id de la cosa");
await abrir(false);
const dentro = p.frameLocator("#prueba-arrastre iframe").locator("[data-arrastra]");
await dentro.waitFor({ timeout: 10_000 });
vale(!(await dentro.evaluate((x) => x.draggable)), "en la caja aislada no se arrastra");
// En «Tu día» de verdad solo entran tareas: otra cosa soltada ahí no cambia de fecha.
await p.goto("http://127.0.0.1:8080/#hoy"); await p.reload(); await p.waitForSelector("#hoy .w-tu-dia .caja-bloque .dia", { timeout: 30_000 });
await new Promise((ok) => setTimeout(ok, 1500));
const soltar = (id) => p.evaluate((id) => {
  const d = new DataTransfer(); d.setData("text/plain", id);
  const col = document.querySelector("#hoy .w-tu-dia .caja-bloque").shadowRoot.querySelector(".dia");
  col.dispatchEvent(new DragEvent("drop", { dataTransfer: d, bubbles: true, cancelable: true, composed: true, clientY: col.getBoundingClientRect().top + 20 }));
}, id);
await soltar(proyecto); await soltar(tarea);
await espera(async () => !!(await fechaDe(tarea)), "una tarea soltada en «Tu día» queda con hora");
vale((await fechaDe(proyecto)) === null, "un proyecto soltado ahí no cambia de fecha");
vale(!p.errores.length, `sin errores ${p.errores.join(" | ")}`);
const [bien, mal] = resultado(); console.log(`${bien} bien, ${mal} mal`); await nav.close(); process.exit(mal ? 1 : 0);
