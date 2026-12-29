// Los botones de los pasos de un plan. La tabla (casos-pasos.json) y la regla (cosas.js) son las mismas del cerebro de Martita:
// lo que aquí se ofrece, allá se acepta. Si cambias una, copia el archivo y su huella al otro repositorio.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { avanceDe, leerAvance } from "../docs/js/avance-datos.js";
import { componer, idsDePasos } from "../docs/js/plan-tareas.js";
import { leerPlan } from "../docs/js/plan-datos.js";
import { quitarCosa } from "../docs/js/plan-editar.js";
import { pendientesDe } from "../docs/js/pendientes-datos.js";
import { tocar, toqueDe, estadoDelChat, olvidarToques } from "../docs/js/toques.js";

const lee = (f) => readFileSync(new URL(f, import.meta.url));
const CASOS = JSON.parse(lee("casos-pasos.json")), PLAN = "abababab-1111-4111-8111-111111111111";
const idDe = (n) => `${String(n).repeat(8)}-3333-4333-8333-333333333333`;
function ver(c) {
  const tareas = new Map(c.tareas.map((t) => [idDe(t.id), { id: idDe(t.id), titulo: t.titulo, estado: t.estado, contenido: t.contenido ?? "" }]));
  const contenido = componer(`## Pasos\n${c.tareas.map((t) => `${t.escrito ?? t.id}. tarea ${idDe(t.id)}`).join("\n")}`, tareas), pasos = leerPlan(contenido).pasos;
  const a = avanceDe({ planId: PLAN, pasos, contenido, encargos: [], arranques: new Map() });
  return { a, lista: pendientesDe({ planes: [{ id: PLAN, titulo: "Plan 2026-12-24: álbum", contenido, pasos, aprobado: true }], va: [{ ...a, pasos: a.pasos.map((p) => p.estado) }], arranques: new Map(), prs: new Map() }) };
}

test("la regla es la misma que la del cerebro (cosas.js = cosas.mjs)", () => {
  assert.equal(createHash("sha256").update(lee("../docs/js/cosas.js")).digest("hex"), String(lee("huella-cosas.txt")).trim());
});
for (const c of CASOS) test(`botones: ${c.nombre}`, () => {
  const { a, lista } = ver(c), p = a.pasos.find((x) => x.estado !== "listo");
  assert.equal(a.comenzar?.numero ?? null, c.sigue, "se ofrece justo lo que Martita acepta");
  if (c.boton) assert.equal(a.comenzar.seguir ? "Seguir" : "Comenzar", c.boton);
  assert.equal(lista.filter((x) => x.tipo === "comenzar").length, c.sigue ? 1 : 0);
  if (c.suyas) {
    const alto = (l) => l.map((x) => x[0].toUpperCase() + x.slice(1));
    assert.deepEqual(p.suyas, alto(c.suyas));
    assert.deepEqual(lista.filter((x) => x.cosa).map((x) => x.cosa), alto(c.suyas), "una fila por cosa, con su botón");
  }
  if (c.reinicios) assert.deepEqual(p.toca.servicios, c.reinicios);
  if (c.marca) assert.equal(p.marcar, true);
  // Nada queda sin salida: ni pedir por el chat que se marque, ni una fila sin botón.
  for (const x of a.pasos) if (x.toca?.pedido?.startsWith("márcalo")) assert.ok(x.toca.marcar || x.suyas.length);
  for (const x of lista.filter((y) => y.tipo === "mano")) assert.ok(x.cosa || x.toca.tipo === "reiniciar" || x.toca.marcar, x.que);
});

test("«Ya lo hice»: sale de lo que falta, queda anotado, y lo último termina el paso", () => {
  const t = "Notas\n\n## Avance del plan\n- estado: falta que Agustín conecte el disco (el azul, no el gris), hacer el análisis | sesión: a.b";
  const r = quitarCosa(t, "que Agustín conecte el disco (el azul, no el gris)");
  assert.match(r.contenido, /- estado: falta hacer el análisis \| sesión: a\.b \| ya hizo: que Agustín conecte el disco \(el azul, no el gris\)$/);
  assert.equal(quitarCosa(r.contenido, "que Agustín conecte el disco (el azul, no el gris)"), null, "la segunda vez no hace nada");
  const fin = quitarCosa(r.contenido, "hacer el análisis").contenido;
  assert.match(fin, /estado: terminado .*confirmado: Agustín$/);
  // Con un PR sin unir, lo suyo queda hecho pero el paso no se da por confirmado.
  const pr = quitarCosa(r.contenido, "hacer el análisis", undefined, ["unir el PR #7"]).contenido;
  assert.match(pr, /estado: falta unir el PR #7 /);
  assert.doesNotMatch(pr, /confirmado|terminado/);
  assert.equal(quitarCosa("sin avance", "x"), null);
});
test("lo que ya hizo no vuelve a faltar aunque el cerebro lo haya anotado de nuevo", () => {
  const [f] = leerAvance("## Avance\n- Paso 1: A | estado: falta conectar el disco, probar | ya hizo: conectar el disco");
  assert.deepEqual([f.estado, f.faltan], ["falta", ["probar"]]);
});

test("lo que ya hizo vale para la línea del encargo siguiente; un reinicio se pide de nuevo", () => {
  const f = leerAvance("## Avance\n- Paso 1: A | estado: falta el resto | ya hizo: que Agustín conecte el disco, reiniciar album.service\n- Paso 1: A | estado: falta que Agustín conecte el disco, reiniciar album.service\n- Paso 2: B | estado: falta que Agustín conecte el disco");
  assert.deepEqual(f.map((x) => x.faltan.length), [1, 1, 1]);
  assert.deepEqual(f[1].faltan, ["reiniciar album.service"]);
});
test("Immich, como quedó el 28-dic, sale terminado", () => {
  const contenido = "## Hito del plan\n- servicio album reiniciado | va: cumplido\n\n## Avance del plan\n- base de datos: no | IA: no | estado: terminado | confirmado: Agustín\n- base de datos: no | IA: no | estado: terminado | confirmado: Agustín | hecha: sí";
  assert.equal(ver({ tareas: [{ id: 1, titulo: "Instalar el álbum", estado: "Hecho", contenido }] }).a.pasos[0].estado, "listo");
});
test("una tarea archivada o un paso de texto no corren las tareas de lugar", () => {
  const nota = `## Pasos\n1. Uno a mano\n2. tarea ${idDe(1)}\n3. tarea ${idDe(2)}`;
  assert.deepEqual(idsDePasos(nota, new Map([[idDe(2), {}]])), [null, idDe(2)]);
});
test("reabrir un paso que ya se había confirmado lo vuelve a pedir", () => {
  const t = { titulo: "A", estado: "Por hacer", contenido: "## Avance del plan\n- estado: terminado | hecha: sí | ya hizo: que confirmes si quedó listo" };
  const [f] = leerAvance(componer(`## Pasos\n1. tarea ${idDe(1)}`, new Map([[idDe(1), t]])));
  assert.deepEqual([f.estado, f.faltan.length], ["falta", 1]);
});
test("un toque: cambia antes de trabajar, el segundo no hace nada, y si falla se reintenta", async () => {
  let veces = 0, soltar;
  const espera = new Promise((ok) => { soltar = ok; }), o = { dice: "Guardando…", trabajo: () => { veces++; return espera; } };
  const uno = tocar("k", o);
  assert.deepEqual([veces, toqueDe("k").dice], [0, "Guardando…"]);
  await tocar("k", o);
  soltar(); await uno;
  assert.deepEqual([veces, toqueDe("k")], [1, null]);
  await tocar("k", { dice: "x", trabajo: async () => { throw new Error("sin red"); } });
  assert.deepEqual(toqueDe("k").dice, "Reintentar");
  await tocar("k", { dice: "Pidiendo…", chat: true, trabajo: async () => true });
  assert.equal(toqueDe("k"), null, "Martita contestó antes de que terminara el envío");
  estadoDelChat(true);
  await tocar("k", { dice: "Pidiendo…", chat: true, trabajo: async () => true });
  assert.equal(toqueDe("k").fase, "va", "sigue en eso hasta que Martita conteste");
  estadoDelChat(false);
  assert.equal(toqueDe("k"), null);
  olvidarToques();
});
