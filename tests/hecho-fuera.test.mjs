// Lo que ya se hizo por fuera deja de pedirse: un servicio reiniciado y un PR que ya no está abierto.
import test from "node:test";
import assert from "node:assert/strict";
import { activarAbiertos, olvidarAbiertos, pedirAbiertos, comoEsta, darPorUnido, segunLista } from "../docs/js/abiertos.js";
import { conLaLista } from "../docs/js/github.js";
import { pendientesDe } from "../docs/js/pendientes-datos.js";
import { sesionesDe } from "../docs/js/gestor-datos.js";
import { avanceDe, estadoDePlan, porPartirSolo, porLanzar } from "../docs/js/avance-datos.js";
import { prsDeTarjeta } from "../docs/js/tarjetas-datos.js";
import { leerArranques } from "../estado-servidor/medir.mjs";

const AHORA = Date.parse("2026-12-28T12:00:00Z");
const hace = (min) => new Date(AHORA - min * 60e3).toISOString();
const encargo = (extra = {}) => ({ id: "e1", estado: "listo", sesion: "web.x", texto: "haz", desde: hace(40), hasta: hace(30), ...extra });
const sueltos = (e, x = {}) => { const resueltos = []; return { resueltos, van: pendientesDe({ sesiones: sesionesDe([e]), encargos: [e], titulo: () => "x", ahora: AHORA, resueltos, ...x }) }; };

test("el servidor dice cuándo partió cada servicio que corre", () => {
  const salida = "Id=martita.service\nActiveState=active\nActiveEnterTimestamp=@100\n\nId=archivos.service\nActiveState=failed\nActiveEnterTimestamp=@5\n";
  assert.deepEqual(leerArranques(salida), { martita: 100_000 });
});

test("un reinicio hecho por fuera deja de pedirse y queda con su hora", () => {
  const e = encargo({ resultado: "Te toca: reiniciar martita.service" });
  assert.equal(sueltos(e, { arranques: {} }).van.length, 1); // servidor sin actualizar
  assert.equal(sueltos(e, { arranques: { martita: AHORA - 60 * 60e3 } }).van.length, 1); // partió antes del pedido
  const { van, resueltos } = sueltos(e, { arranques: { martita: AHORA - 5 * 60e3 } });
  assert.deepEqual([van.length, resueltos.map((r) => r.cuando)], [0, [AHORA - 5 * 60e3]]);
});

test("en un plan: el paso queda terminado, sin botón ni «Seguir»", () => {
  const x = { planId: "p", pasos: ["a"], contenido: "## Avance\n- Paso 1: a | estado: falta reiniciar martita.service", encargos: [encargo({ plan: { id: "p", paso: 1, texto: "a" } })], aprobado: true, ahora: AHORA };
  assert.equal(avanceDe({ ...x, arranques: {} }).teToca[0].tipo, "reiniciar");
  const a = avanceDe({ ...x, arranques: { martita: AHORA } });
  assert.deepEqual([a.pasos[0].estado, a.teToca.length, a.comenzar], ["listo", 0, null]);
  assert.equal(estadoDePlan({ ...x, arranques: { martita: AHORA } }).resueltos[0].cuando, AHORA);
});

test("un reinicio de antes de la unión no vale, y el panel no cuenta con su PR sin unir", () => {
  const x = { planId: "p", pasos: ["a"], contenido: "## Avance\n- Paso 1: a | PR #8 | estado: falta reiniciar martita.service", encargos: [encargo({ plan: { id: "p", paso: 1, texto: "a" } })], aprobado: true, ahora: AHORA };
  const prs = new Map([[8, { estado: "unido", publicado: true, sql: false, ia: false, unidoEn: AHORA - 10 * 60e3 }]]);
  assert.equal(avanceDe({ ...x, prs, arranques: { martita: AHORA - 20 * 60e3 } }).teToca[0].tipo, "reiniciar");
  assert.equal(avanceDe({ ...x, prs, arranques: { martita: AHORA } }).teToca.length, 0);
  const e = encargo({ prs: [8], resultado: "Te toca: reiniciar estado-servidor.service" });
  assert.equal(sueltos(e, { arranques: { "estado-servidor": AHORA }, prs: new Map() }).van.filter((v) => v.tipo === "mano").length, 1);
});

test("«Unir» solo para los abiertos; sin respuesta, «sin comprobar»; y no se ofrece repetir el paso", async (t) => {
  t.after(olvidarAbiertos);
  let ahora = AHORA, abiertos = [{ number: 7 }], cae = false, consultas = 0;
  activarAbiertos(async () => { consultas++; if (cae) throw new Error("sin red"); return abiertos; }, () => ahora);
  await pedirAbiertos();
  assert.deepEqual([comoEsta(7), comoEsta(8)], ["abierto", "no"]);
  await pedirAbiertos();
  assert.equal(consultas, 1); // dentro de los 5 minutos no se repite
  assert.equal(comoEsta(9, ahora + 5 * 60e3), "nosabe"); // la sesión terminó después de la lista
  const e = encargo({ prs: [8] });
  assert.equal(sueltos(e).van.length, 0);
  assert.deepEqual(prsDeTarjeta([7, 8], new Set(), e.hasta), { porUnir: [7] });
  darPorUnido(7);
  assert.equal(comoEsta(7), "no"); // vale más que la lista
  cae = true;
  ahora += 6 * 60e3;
  await pedirAbiertos();
  assert.equal(comoEsta(8), "nosabe");
  assert.deepEqual(prsDeTarjeta([8], new Set(), e.hasta), { porUnir: [], sinComprobar: [8] });
  assert.deepEqual(sueltos(e).van.map((v) => [v.que, v.sinComprobar]), [["PR #8 sin comprobar", true]]);
  const prs = segunLista(new Map([[8, { estado: "abierto" }]]));
  const x = { planId: "p", pasos: ["a", "b"], contenido: "## Avance\n- Paso 1: a | PR #8 | estado: falta hacer lo demás", encargos: [], prs, aprobado: true, ahora };
  const a = avanceDe(x);
  assert.deepEqual([a.teToca.length, a.comenzar, porPartirSolo(a, 2), porLanzar(a, 1)], [0, null, null, false]);
  assert.ok(!estadoDePlan(x).faltan.some((f) => f.que.startsWith("Unir")));
});

test("la lista reemplaza la pregunta de a uno, y el que salió de ella se vuelve a mirar", () => {
  const g = conLaLista([1, 2], { 2: { estado: "abierto", visto: AHORA } }, (n) => n === 1, AHORA);
  assert.deepEqual([g[1].estado, g[2].visto], ["abierto", 0]);
});
