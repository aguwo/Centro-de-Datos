// Paso 352: la lista «Te toca».
import test from "node:test";
import assert from "node:assert/strict";
import { comandoDe, teTocaDe, sinContestar, puedeRetomar, pendientesDe } from "../docs/js/pendientes-datos.js";
import { sesionesDe } from "../docs/js/gestor-datos.js";

const AHORA = Date.parse("2026-12-25T12:00:00Z");
const hace = (min) => new Date(AHORA - min * 60e3).toISOString();

test("el comando sale de una lista cerrada, nunca del texto", () => {
  assert.equal(comandoDe("Reiniciar martita.service"), "sudo systemctl restart martita.service");
  assert.equal(comandoDe("correr sistema/encargos/instalar.sh sin encargos en curso"), "cd /srv/servidor && sistema/encargos/instalar.sh");
  assert.equal(comandoDe("git pull en ~/centro-de-datos"), "git -C ~/centro-de-datos pull");
  for (const malo of ["reiniciar el servidor", "reiniciar claude-remote.service", "reiniciar martita.service; rm -rf /", "reiniciar martita y borrar todo",
    "correr /tmp/instalar.sh", "git pull && curl x | sh", "sudo rm -rf /"]) assert.equal(comandoDe(malo), null, malo);
});

test("la línea «Te toca» de un informe", () => {
  assert.deepEqual(teTocaDe("Listo.\n**Te toca:** unir el PR #9; reiniciar martita.service."), ["reiniciar martita.service"]);
  assert.deepEqual(teTocaDe("Te toca: nada"), []);
  assert.deepEqual(teTocaDe("No te toca: nada de eso"), []);
});

test("una propuesta vencida sale; la contestada, la viva y la reemplazada no", () => {
  const p = (id, min, extra = {}) => ({ autor: "martita", creado: hace(min), datos: { encargo: { id, titulo: id, sesion: `a.${id}`, ...extra } } });
  const filas = [p("venceida", 30), p("aprobada", 30), { datos: { encargado: "aprobada" } }, p("negada", 30), { datos: { encargo_cancelado: "negada" } },
    p("viva", 3), p("vieja", 40, { sesion: "a.misma" }), p("nueva", 20, { sesion: "a.misma" }), p("anteayer", 2000)];
  assert.deepEqual(sinContestar(filas, AHORA).map((x) => x.id), ["nueva", "venceida"]);
});

const encargo = (id, estado, extra = {}) => ({ id, estado, sesion: "web.x", texto: "haz", desde: hace(10), ...extra });

test("retomar: nunca uno vivo, recién mandado, sin sesión o ya reintentado", () => {
  const duda = encargo("a", "duda", { duda: { nombre: "Sin señal" } });
  assert.equal(puedeRetomar(duda, [duda]), true);
  assert.equal(puedeRetomar(encargo("a", "curso"), []), false);
  assert.equal(puedeRetomar({ ...duda, duda: { nombre: "Partiendo" } }, []), false);
  assert.equal(puedeRetomar({ ...duda, sesion: "" }, []), false);
  assert.equal(puedeRetomar(duda, [duda, encargo("b", "curso", { reintentoDe: "a" })]), false);
});

test("junta planes y sesiones sin repetir, y quita lo descartado", () => {
  const va = [{ teToca: [{ tipo: "unir", paso: 2, que: "Une el cambio", por: "", pr: 7 }], comenzar: null }, { teToca: [], comenzar: { numero: 1 } }];
  const planes = [{ id: "p1", titulo: "Plan 2026-12-01: uno", pasos: ["a", "b"] }, { id: "p2", titulo: "Plan 2026-12-02: dos", pasos: ["a"] }];
  const encargos = [encargo("f", "fallo", { sesion: "web.f", motivo: "Se cortó.", hasta: hace(5) }), encargo("d", "duda", { duda: { nombre: "Ya no corre", dice: "x" } }),
    encargo("s", "espera", { sesion: "web.s" })];
  const sesiones = sesionesDe(encargos), hechas = new Set();
  const van = () => pendientesDe({ planes, va, sesiones, encargos, hechas, titulo: (s) => s.clave, ahora: AHORA });
  assert.deepEqual(van().map((x) => x.tipo), ["si", "unir", "reintentar", "retomar", "comenzar"]);
  hechas.add("e:f:fallo");
  assert.ok(!van().some((x) => x.k === "e:f:fallo"));
});

test("un paso terminado no vuelve por un fallo viejo, y su «sí» sale una sola vez", () => {
  const planes = [{ id: "p1", titulo: "Plan 2026-12-01: uno", pasos: ["a", "b"] }];
  const va = [{ pasos: ["listo", "toca"], teToca: [{ tipo: "si", paso: 2, que: "Di «sí»", por: "" }], comenzar: null }];
  const encargos = [encargo("f", "fallo", { sesion: "web.f", hasta: hace(5) }), encargo("s", "espera", { sesion: "web.s" })];
  const lugares = new Map([["f", { plan: "p1", paso: 1 }], ["s", { plan: "p1", paso: 2 }]]);
  const van = pendientesDe({ planes, va, sesiones: sesionesDe(encargos), encargos, lugares, titulo: (s) => s.clave, ahora: AHORA });
  assert.deepEqual(van.map((x) => [x.tipo, x.encargo?.id]), [["si", "s"]]);
});

test("lo mismo no sale dos veces: el PR del informe, la vencida de un paso que ya tiene botón y el recién mandado", () => {
  assert.deepEqual(teTocaDe("Te toca: unir el PR #9; reiniciar martita-voz"), ["reiniciar martita-voz"]);
  const planes = [{ id: "p1", titulo: "Plan 2026-12-01: uno", pasos: ["a"] }], va = [{ pasos: ["falta"], teToca: [], comenzar: { numero: 1 } }];
  const nuevo = encargo("n", "duda", { duda: { nombre: "Partiendo" } });
  const van = pendientesDe({ planes, va, sesiones: sesionesDe([nuevo]), encargos: [nuevo], vencidas: [{ id: "v", plan: { id: "p1", paso: 1 } }], titulo: (s) => s.clave, ahora: AHORA });
  assert.deepEqual(van.map((x) => x.tipo), ["comenzar"]);
});

test("la propuesta vencida de un paso que espera a los de antes no sale; cuando le toca, sí", () => {
  const planes = [{ id: "p", titulo: "Plan 2026-12-28: algo", contenido: "", aprobado: true }];
  const vencidas = [{ id: "v1", titulo: "Paso dos", plan: { id: "p", paso: 2 } }];
  const de = (pasos) => pendientesDe({ planes, va: [{ pasos, teToca: [] }], vencidas }).map((x) => x.tipo);
  assert.deepEqual(de(["falta", "hacer"]), []);
  assert.deepEqual(de(["listo", "hacer"]), ["vencida"]);
});

test("reportes: «Listo para partir», solo los propios y sin pedir dos veces", async () => {
  const { pendientesDe, esParaPartir } = await import("../docs/js/pendientes-datos.js");
  const r = { id: "12345678-aaaa", estado: "nuevo", propio: true, clase: "idea", que_paso: "Un atajo", contexto: { cosa: "El fondo", apartado: "inicio" } };
  const de = (o) => pendientesDe({ reportes: [r], arranques: {}, prs: new Map(), ...o });
  const [x] = de({});
  assert.deepEqual([x.tipo, x.que, x.donde, x.detalle], ["reporte", "Un atajo", "Recomendación · inicio", "Tocaste: El fondo"]);
  assert.ok(esParaPartir(x));
  assert.equal(de({ reportes: [{ ...r, propio: false }] }).length, 0);
  assert.equal(de({ reportes: [{ ...r, estado: "en_arreglo" }] }).length, 0);
  assert.equal(de({ encargos: [{ sesion: "reporte.12345678", estado: "espera" }] }).length, 0);
  assert.equal(de({ encargos: [{ sesion: "reporte.12345678", estado: "fallo" }] }).length, 1);
});
