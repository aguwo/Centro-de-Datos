// Cuánto cuesta un bloque directo contra uno en la caja, con las páginas de la galería (no es una prueba: imprime números).
//   tests/bloques/correr.sh <carpeta> medir
// Para la caja se sirve un directo.js que abre siempre abrirCaja: la web no lleva ningún interruptor para esto.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { ANA, CASA, rest, nav, entrar } from "./comun.mjs";
await nav.close();
const hoy = new Date().toISOString();
await rest(ANA, "registros", { method: "POST", body: JSON.stringify(Array.from({ length: 300 }, (_, i) => ({ clase: i % 9 ? "gasto" : "ingreso", titulo: "Cosa " + i, valor: 1000 + i * 37, unidad: "CLP", fecha: new Date(Date.now() - (i % 60) * 864e5).toISOString() }))) });
const tipos = Object.fromEntries((await rest(ANA, "tipos?select=id,clave&owner_id=is.null")).map((t) => [t.clave, t.id]));
await rest(ANA, "nodos", { method: "POST", body: JSON.stringify([...Array.from({ length: 12 }, (_, i) => ({ tipo_id: tipos.suscripcion, titulo: "Servicio " + i, estado: null, fecha: null, props: { activa: i % 4 > 0, periodo: "Mensual", precio: 3000 + i * 500, fecha_cobro: hoy.slice(0, 10) } })),
  ...Array.from({ length: 80 }, (_, i) => ({ tipo_id: tipos.tarea, titulo: "Tarea " + i, estado: "Por hacer", fecha: new Date(Date.now() + (i % 14 - 3) * 864e5).toISOString(), props: {} }))]) });
// La memoria que es solo de cada proceso de Chromium, sumada (cada iframe puede ser otro proceso).
const memoria = () => { let kb = 0; for (const p of execSync("ls /proc").toString().split("\n").filter((x) => /^\d+$/.test(x))) try { if (/chrom|headless/.test(readFileSync(`/proc/${p}/cmdline`, "utf8"))) kb += Number(readFileSync(`/proc/${p}/smaps_rollup`, "utf8").match(/^Pss:\s+(\d+)/m)?.[1] ?? 0); } catch { /* ya no está */ } return kb / 1024; };
const PAGINAS = ["mi-plata", "mi-semana", "suscripciones"], medio = (xs) => xs.sort((a, b) => a - b)[xs.length >> 1], tabla = [];
for (const [que, celular] of [["PC", false], ["S21", true]]) for (const id of PAGINAS) {
  const r = { caja: [], directo: [] };
  for (let v = 0; v < 3; v++) for (const como of v % 2 ? ["directo", "caja"] : ["caja", "directo"]) {
    const uno = await chromium.launch(), p = await entrar(ANA, CASA, { celular, nav: uno, antes: async (ctx) => {
      if (como === "caja") await ctx.route("**/js/directo.js", (x) => x.fulfill({ contentType: "text/javascript", body: 'export { abrirCaja as abrirDirecto } from "./caja.js"; export const seQuedoPegado = async () => false, olvidarPegado = () => {};' }));
    } });
    if (celular) { await p.setViewportSize({ width: 360, height: 800 }); await (await p.context().newCDPSession(p)).send("Emulation.setCPUThrottlingRate", { rate: 4 }); }
    await p.waitForTimeout(1500);
    const antes = memoria();
    const x = await p.evaluate(async (id) => {
      const [{ motor }, { PAGINAS, bloquesDe }, { codigoDe, manifiestoDe }, { serviciosDelBoceto }] = await Promise.all(["programados", "galeria-paginas-datos", "galeria-datos", "boceto"].map((m) => import(`/js/${m}.js`)));
      const g = await import("/js/galeria-bloques.js"), cod = codigoDe ?? g.codigoDe, man = manifiestoDe ?? g.manifiestoDe;
      const caja = document.createElement("div"); caja.style.cssText = "position:fixed;inset:0;z-index:9999;overflow:auto;background:#fff"; document.body.append(caja);
      let largo = 0, peor = 0, ult = performance.now(), sigue = true; (function f() { const t = performance.now(); peor = Math.max(peor, t - ult); ult = t; if (sigue) requestAnimationFrame(f); })();
      new PerformanceObserver((l) => { for (const e of l.getEntries()) largo += e.duration; }).observe({ type: "longtask" });
      const bs = bloquesDe(PAGINAS.find((q) => q.id === id)), t0 = performance.now(); let listos = 0, primero = 0;
      await Promise.race([new Promise((ok) => setTimeout(ok, 20000)), new Promise((ok) => { for (const b of bs) { const d = document.createElement("div"); caja.append(d); let ya = false;
        motor(d, { cual: "medir:" + b.id, desdeElInicio: true, fuente: async () => ({ directo: true, nombre: b.nombre, codigo: await cod(b), ...serviciosDelBoceto(man(b), { carpeta: null, conInternet: false }) }), alMostrar: () => { if (ya) return; ya = true; primero ||= performance.now() - t0; if (++listos === bs.length) ok(); } }); } })]);
      const todos = performance.now() - t0; await new Promise((ok) => setTimeout(ok, 2500)); sigue = false;
      return { listos, de: bs.length, primero, todos, largo, peor, iframes: caja.querySelectorAll("iframe").length };
    }, id);
    x.mb = memoria() - antes; if (x.listos !== x.de || (como === "caja") !== x.iframes > 0) console.log("OJO", que, id, como, JSON.stringify(x));
    r[como].push(x); await uno.close();
  }
  for (const como of ["caja", "directo"]) { const f = { donde: que, pagina: id, como }; for (const k of ["primero", "todos", "largo", "peor", "mb"]) f[k] = Math.round(medio(r[como].map((x) => x[k]))); tabla.push(f); }
}
console.table(tabla); process.exit(0);
