// Paso 305 (D1): las reglas de la caja de los bloques programados. Que no se escape se prueba en navegadores: tests/caja/correr.sh
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TOPES, leerMensaje, crearPortero, habitosParaElBloque } from "../docs/js/caja-reglas.js";

const HABITOS = "leer:registros:habito";
const pide = (op, que, id = 1) => ({ t: "pide", id, op, que });

test("el portero entrega lo permitido y nada más", async () => {
  let leidas = 0;
  const servicios = { [HABITOS]: async () => { leidas++; return [{ dia: "2026-01-01" }]; }, "leer:registros:gasto": async () => assert.fail("no debía leer gastos") };
  const atender = crearPortero({ permisos: [HABITOS], servicios });
  assert.deepEqual(await atender(pide("leer", "registros:habito", 7)), { t: "respuesta", id: 7, ok: true, datos: [{ dia: "2026-01-01" }] });
  for (const [op, que] of [["leer", "registros:gasto"], ["leer", "nodos"], ["leer", "registros"], ["leer", "registros:habito,gasto"], ["escribir", "registros:habito"],
    ["borrar", "registros:habito"], ["leer", "__proto__"], ["constructor", ""], ["leer:registros", "habito "]]) {
    const r = await atender(pide(op, que));
    assert.equal(r.ok, false, op + ":" + que);
    assert.equal(r.datos, undefined);
  }
  assert.equal(leidas, 1);
});
test("un permiso sin servicio tampoco pasa, y lo heredado de Object no cuenta", async () => {
  const atender = crearPortero({ permisos: ["toString:", "leer:nodos"], servicios: {} });
  assert.equal((await atender(pide("toString", ""))).ok, false);
  assert.equal((await atender(pide("leer", "nodos"))).ok, false);
});
test("topes: por minuto, a la vez y filas; y el error de la base no se le cuenta", async (t) => {
  let ahora = 0;
  const con = (f) => crearPortero({ permisos: [HABITOS], servicios: { [HABITOS]: f }, ahora: () => ahora });
  let a = con(async () => []);
  for (let i = 0; i < TOPES.pedidos; i++) assert.equal((await a(pide("leer", "registros:habito"))).ok, true);
  assert.equal((await a(pide("leer", "registros:habito"))).ok, false);
  ahora = 60_001;
  assert.equal((await a(pide("leer", "registros:habito"))).ok, true);
  a = con(() => new Promise(() => {}));
  for (let i = 0; i < TOPES.aLaVez; i++) a(pide("leer", "registros:habito"));
  assert.equal((await a(pide("leer", "registros:habito"))).ok, false);
  assert.equal((await con(async () => Array(TOPES.filas + 1))(pide("leer", "registros:habito"))).ok, false);
  t.mock.method(console, "error", () => {});
  assert.equal((await con(async () => { throw new Error("tabla secreta"); })(pide("leer", "registros:habito"))).error, "No se pudieron leer los datos.");
});
test("los mensajes raros se botan y lo demás llega recortado", () => {
  for (const m of [null, 1, "x", {}, { t: "otro" }, { t: "alto", px: "9" }, { t: "alto", px: NaN }, { t: "pong", n: "1" }, { t: "pide", id: 1, op: {}, que: "x" }, { t: "pide", id: 1, op: "leer", que: "x".repeat(400) }])
    assert.equal(leerMensaje(m), null);
  for (const nombre of [undefined, 1, "", "a", "../x", "https://x", "A", "x".repeat(41)]) assert.equal(leerMensaje({ t: "archivo", nombre }), null);
  for (const m of [{ x: 2, y: 0 }, { x: -1, y: 0 }, { x: NaN, y: 0 }, { x: "0", y: 0 }, { x: 0 }]) assert.equal(leerMensaje({ t: "menu", ...m }), null); // paso 329
  assert.deepEqual(leerMensaje({ t: "menu", x: 0.5, y: 1, otra: 1 }), { t: "menu", x: 0.5, y: 1 });
  for (const cual of ["c3", "nuevo:suscripcion", "anotar:gasto", "anotar:ingreso", "nuevo:suscripcion:r1", "periodo:mes", "periodo:ano:2026-01-01", "categoria:r1:c2", "no-es:r3"]) assert.deepEqual(leerMensaje({ t: "formulario", cual, valores: { x: 1 } }), { t: "formulario", cual });
  for (const cual of ["c0", "r1", "periodo:dia", "periodo:mes:ayer", "categoria:c1:c2", "categoria:r1:r2", "no-es:c1", "nuevo:suscripcion:c1", "nuevo:", "anotar:transferencia", "nuevo:A b", "a0000000-0000-0000-0000-000000000002", 3]) assert.equal(leerMensaje({ t: "formulario", cual }), null);
  // Lo que va junto al título: textos cortos y formularios que existen; lo demás no pasa.
  assert.deepEqual(leerMensaje({ t: "titulo", texto: "x".repeat(200), lado: [{ texto: "a", formulario: "anotar:gasto", onclick: "x" }, { texto: "b", formulario: "borrar:r1" }, { texto: 3 }, null, { texto: "fuera" }] }),
    { t: "titulo", texto: "x".repeat(80), lado: [{ texto: "a", formulario: "anotar:gasto" }] });
  assert.deepEqual(leerMensaje({ t: "titulo", texto: " ", lado: "no" }), { t: "titulo", texto: null, lado: [] });
  assert.equal(leerMensaje({ t: "menu", x: 1, y: 1, cosa: "r1" })?.cosa, "r1");
  assert.equal(leerMensaje({ t: "menu", x: 0, y: 0, cosa: "c12" }).cosa, "c12");
  for (const cosa of ["12", "c0", "a0000000-0000-0000-0000-000000000002", "c1 ", 7, null]) assert.deepEqual(leerMensaje({ t: "menu", x: 0, y: 0, cosa }), { t: "menu", x: 0, y: 0 });
  assert.deepEqual(leerMensaje({ t: "archivo", nombre: "foto", bloque: "otro" }), { t: "archivo", nombre: "foto" });
  assert.deepEqual(leerMensaje({ t: "alto", px: 1e9 }), { t: "alto", px: TOPES.alto[1] });
  assert.equal(leerMensaje({ t: "error", texto: "x".repeat(9999) }).texto.length, 300);
  assert.deepEqual(leerMensaje({ t: "pide", id: 1, op: "leer", que: "x", filtro: "or=1" }), { t: "pide", id: 1, op: "leer", que: "x" });
});
test("al bloque le llegan el día, el nombre y un número; ni ids ni valores", () => {
  const filas = [{ id: "r1", fecha: "2026-01-01", titulo: "Viejo", nodo_id: "n1", nodo: { titulo: "Leer" }, valor: null }, { id: "r2", fecha: "2026-01-02", titulo: "Suelto", nodo_id: null, nodo: null },
    { id: "r3", fecha: "2026-01-02", titulo: null, nodo_id: "n1", nodo: { titulo: "Leer" } }];
  assert.deepEqual(habitosParaElBloque(filas, (f) => f), [{ dia: "2026-01-01", habito: "Leer", cual: 1 }, { dia: "2026-01-02", habito: "Suelto", cual: 2 }, { dia: "2026-01-02", habito: "Leer", cual: 1 }]);
});
test("las murallas siguen puestas", () => {
  const leer = (r) => readFileSync(new URL("../docs/" + r, import.meta.url), "utf8");
  const pagina = leer("index.html"), caja = leer("js/caja.js");
  assert.match(pagina, /<meta charset="utf-8">\s*(<!--[\s\S]*?-->\s*)?<meta http-equiv="Content-Security-Policy" content="frame-src 'none'">/); // antes de cualquier otra cosa
  assert.match(caja, /setAttribute\("sandbox", "allow-scripts"\)/);
  assert.match(caja, /default-src 'none'; script-src 'nonce-\$\{nonce\}'; worker-src blob:; img-src blob:; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'/);
});

test("el período no gasta el cupo de pedidos del minuto", async () => {
  const p = crearPortero({ permisos: ["leer:periodo"], servicios: { "leer:periodo": async () => 1 } });
  for (let i = 0; i < 40; i++) assert.equal((await p({ id: i, op: "leer", que: "periodo" })).ok, true);
});
