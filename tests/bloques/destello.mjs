// Al cargar o cambiar de subpágina, el vidrio desenfoca la foto desde el primer cuadro (docs/js/vidrio.js). Ver correr.sh.
import { vale, ANA, CASA, ia, rest, nav, entrar, resultado } from "./comun.mjs";

const id = {};
for (const n of ["Liso", "Vidrio", "Nada", "Color", "Fabrica"]) id[n] = (await ia(ANA, "crear_bloque", { nombre: n, codigo: `centro.dibujar('<p style="height:120px">hola ${n}</p>')`, permisos: [], sitios: [], dentro: "Casa" })).bloque;
const LLAVE = "carpeta:" + CASA;
const poner = async (libre) => {
  const columnas = Object.keys(id).map((n, i) => ({ programado: id[n], ancho: 2, alto: 2, ...(libre && { lugar: { x: (i % 2) * 0.5, y: i > 1 ? 300 : 0, w: 0.48, h: 260 } }), ...(n !== "Fabrica" && { apariencia: { fondo: n.toLowerCase() } }) }));
  await rest(ANA, `disposiciones?apartado=eq.${LLAVE}`, { method: "DELETE" });
  const r = await rest(ANA, "disposiciones", { method: "POST", body: JSON.stringify({ apartado: LLAVE, columnas }) });
  vale(Array.isArray(r), "página puesta " + (r.message ?? ""));
};
// Cuadro a cuadro: qué vidrio a la vista tiene encima algo a medio fundir (salvo que esté dentro de otro vidrio, que es siempre así).
const vigia = () => {
  window.malos = new Set(); window.fundidos = 0;
  const todos = (r) => [...r.querySelectorAll("*")].flatMap((x) => (x.shadowRoot ? [x, ...todos(x.shadowRoot)] : [x]));
  const cuadro = () => {
    for (const x of document.getElementById("app") ? todos(document.getElementById("app")) : []) {
      const s = getComputedStyle(x);
      if (!x.offsetWidth) continue;
      window.vistos ??= new Set(); if (s.backdropFilter !== "none") window.vistos.add(String(x.className).split(" ")[0]);
      if (x.getAnimations().some((a) => a.playState === "running" && a.effect.getKeyframes().some((k) => "opacity" in k))) window.fundidos++;
      if (s.backdropFilter === "none") continue;
      let culpable = null;
      for (let y = x.parentNode; y && y !== document; y = y.parentNode ?? y.host) { if (y.nodeType !== 1) { if (!(y = y.host)) break; } const c = getComputedStyle(y); if (c.backdropFilter !== "none") { culpable = null; break; } if (c.opacity !== "1" || c.filter !== "none") culpable ??= y.className || y.id; }
      if (culpable) window.malos.add(`${x.className} dentro de ${culpable}`);
    }
    requestAnimationFrame(cuadro);
  };
  requestAnimationFrame(cuadro);
};
const revisar = async (p, que) => {
  const { malos, fundidos } = await p.evaluate(() => { const r = { malos: [...window.malos], fundidos: window.fundidos }; window.malos.clear(); window.fundidos = 0; return r; });
  vale(!malos.length, que + ": ningún vidrio pierde la foto " + malos.slice(0, 3).join(" | "));
  vale(fundidos > 0, que + ": y sigue entrando con su fundido");
};
for (const libre of [false, true]) {
  await poner(libre);
  const p = await entrar(ANA, CASA); await p.waitForTimeout(1500);
  await p.addInitScript(vigia); await p.reload(); await p.waitForSelector('.cuerpo-pagina > [data-fondo="vidrio"]'); await p.waitForTimeout(1500);
  await revisar(p, libre ? "al cargar, libre" : "al cargar");
  vale(await p.locator(".cuerpo-pagina > [data-de-vidrio]").evaluate((x) => getComputedStyle(x).backdropFilter !== "none"), "sin elegir nada, va en vidrio");
  if (!libre) for (const a of ["finanzas", "salud"]) {
    await p.evaluate((x) => import("/js/base.js").then((m) => m.irA(x)), a); await p.waitForTimeout(2500);
    await p.evaluate(() => { window.malos.clear(); window.fundidos = 0; });
    const otra = p.locator(`#${a} [role="tab"][aria-selected="false"]:visible`).first();
    vale(await otra.count() === 1, a + " tiene otra subpágina");
    await otra.click(); await p.waitForTimeout(1500);
    await revisar(p, "al cambiar en " + a);
    await p.reload(); await p.waitForTimeout(3000); await revisar(p, "al cargar en " + a);
  }
  if (!libre) {
    await p.evaluate(() => import("/js/base.js").then((m) => m.irA("semana"))); await p.waitForTimeout(1500);
    await p.reload(); await p.waitForTimeout(3000); await revisar(p, "al cargar en semana");
    vale(await p.evaluate(() => window.vistos.has("dia-semana")), "y miró el vidrio de los días");
  }
  vale(!p.errores.length, "sin errores " + p.errores.join(" | "));
  await p.context().close();
}
await nav.close();
const [bien, mal] = resultado();
console.log(`${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
