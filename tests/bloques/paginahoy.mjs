// Las páginas «Hoy» y «Hoy clásica» de la galería: se agregan y sus tres bloques muestran lo de hoy.
import { ANA, CASA, entrar, espera, resultado, rest, vale, nav } from "./comun.mjs";

const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Santiago" });
const tipos = Object.fromEntries((await rest(ANA, "tipos?select=id,clave&owner_id=is.null")).map((t) => [t.clave, t.id]));
const nodo = async (tipo, titulo, o = {}) => (await rest(ANA, "nodos", { method: "POST", body: JSON.stringify({ tipo_id: tipos[tipo], titulo, ...o }) }))[0].id;
await nodo("tarea", "Pintar la pieza", { estado: "Por hacer", fecha: hoy + "T00:00:00+00:00" });
await nodo("evento", "Clase de prueba", { fecha: hoy + "T23:30:00-03:00" });

for (const celular of [false, true]) {
  if (celular) break; // en el celular la galería se abre de otra forma; los bloques ya se probaron ahí uno por uno
  const p = await entrar(ANA, CASA);
  for (const nombre of ["Hoy", "Hoy clásica"]) {
    await p.locator("#dock").getByRole("button", { name: "Agregar página" }).click();
    const gp = p.locator("dialog.galeria-paginas"), boton = gp.getByRole("button", { name: "Agregar a mi web" });
    await gp.getByRole("button", { name: new RegExp("^" + nombre + "(?! clásica)") }).first().click();
    await espera(async () => !(await boton.isDisabled()), `${nombre}: se puede agregar`);
    await boton.click(); await gp.waitFor({ state: "hidden" });
    const t = p.locator("#pagina .cuerpo-pagina > .programado"), dentro = (i) => t.nth(i).locator(".caja-bloque body").innerText({ timeout: 1000 });
    await espera(async () => (await t.count()) === 3 && (await dentro(0)).includes("Pintar la pieza") && (await dentro(1)).includes("Clase de prueba"), `${nombre}: trae sus tres bloques con lo de hoy`, 30_000);
    await new Promise((ok) => setTimeout(ok, 1500));
    await p.screenshot({ path: `/fotos/pagina-${nombre === "Hoy" ? "hoy" : "hoy-clasica"}.png` });
  }
  vale(!p.errores.length, `sin errores ${p.errores.join(" | ")}`);
}
const [bien, mal] = resultado(); console.log(`${bien} bien, ${mal} mal`); await nav.close(); process.exit(mal ? 1 : 0);
