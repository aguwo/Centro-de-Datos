// La ventana «El tiempo» de Hoy como bloque, contra la de antes, con un pronóstico inventado.
import { ANA, CASA, entrar, espera, resultado, vale, nav } from "./comun.mjs";

const hora = (h) => `2030-01-01T${String(h).padStart(2, "0")}:00`;
// Horas «24» en adelante: así siempre quedan próximas horas que mostrar, sea la hora que sea.
const pronostico = { current: { temperature_2m: 17.4, weather_code: 61 }, hourly: { time: Array.from({ length: 34 }, (_, h) => hora(h)), temperature_2m: Array.from({ length: 34 }, (_, h) => 8 + h / 2), precipitation_probability: Array.from({ length: 34 }, () => 20) },
  daily: { temperature_2m_max: [21.6], temperature_2m_min: [7.2], precipitation_probability_max: [40] } };
const texto = (x) => x.replace(/\s+/g, " ").trim();

for (const [nombre, o] of [["PC", undefined], ["celular", { celular: true }]]) {
  const p = await entrar(ANA, CASA, o);
  await p.context().route("https://api.open-meteo.com/**", (r) => r.fulfill({ json: pronostico, headers: { "access-control-allow-origin": "*" } }));
  await p.goto("http://127.0.0.1:8080/#hoy"); await p.reload();
  const v = p.locator("#hoy .w-el-tiempo");
  await v.locator(".caja-bloque").waitFor({ timeout: 30_000 });
  await v.scrollIntoViewIfNeeded();
  const leer = () => p.evaluate(async () => {
    const v = document.querySelector("#hoy .w-el-tiempo"), r = v.querySelector(".caja-bloque").shadowRoot, { elTiempo } = await import("/js/hoy.js");
    const m = (x, raiz) => { const b = x.getBoundingClientRect(); return [".clima-ahora", ".clima-horas", ".consejo", "dl"].map((s) => { const e = raiz.querySelector(s); if (!e) return s + " -"; const c = e.getBoundingClientRect(); return [s, Math.round(c.top - b.top), Math.round(c.left - b.left), Math.round(c.width), Math.round(c.height)].join(" "); }).concat(Math.round(b.height), [...raiz.querySelectorAll(".clima-ahora,.clima-horas,.consejo")].map((e) => e.textContent).join(" | ")).join("; "); };
    const A = m(v, r);
    const c = document.createElement("div"), t = document.createElement("h3"); c.className = v.className; c.style.cssText = v.style.cssText; t.textContent = "El tiempo"; c.append(t);
    v.after(c); v.style.display = "none"; elTiempo(c)(); await new Promise((ok) => setTimeout(ok, 500));
    const B = m(c, c); c.remove(); v.style.display = ""; return [A, B];
  });
  let x;
  await espera(async () => { x = await leer(); return x[0].includes("17°") && x[0] === x[1]; }, `${nombre}: igual que la de antes`, 20_000);
  if (x[0] !== x[1]) console.log("     bloque:", texto(x[0]), "\n     antes: ", texto(x[1]));
  await v.screenshot({ path: `/fotos/tiempo-${nombre}.png` });
  vale(!p.errores.length, `sin errores en ${nombre} ${p.errores.join(" | ")}`);
}
const [bien, mal] = resultado(); console.log(`${bien} bien, ${mal} mal`); await nav.close(); process.exit(mal ? 1 : 0);
