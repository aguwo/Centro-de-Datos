// Paso 285 (C3b): el cifrado de la bóveda y lo que manda a la base. Con vueltas bajas (rápido), salvo la prueba de la constante.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as c from "../docs/js/boveda-cripto.js";
import * as d from "../docs/js/boveda-datos.js";

const V = 1000, PASS = "una contraseña maestra larga", SECRETO = "ghp_SuperSecreto1234567890abcdefghijklmnop";

test("las vueltas de verdad son 600 000 o más (la base no acepta menos)", () => assert.ok(c.VUELTAS >= 600000));
test("cifrar y descifrar un valor; dos veces el mismo valor da textos distintos (IV nuevo)", async () => {
  const { llave } = await c.crearBoveda(PASS, V);
  const a = await c.cifrarValor(llave, SECRETO, "id-1"), b = await c.cifrarValor(llave, SECRETO, "id-1");
  assert.notEqual(a.iv, b.iv);
  assert.notEqual(a.valor, b.valor);
  assert.equal(await c.descifrarValor(llave, a, "id-1"), SECRETO);
  assert.ok(!a.valor.includes(SECRETO) && !Buffer.from(a.valor, "base64").toString("latin1").includes("ghp_"));
});
test("un valor no se abre bajo otro id (no se puede pasar de una ficha a otra)", async () => {
  const { llave } = await c.crearBoveda(PASS, V);
  const a = await c.cifrarValor(llave, "algo", "id-1");
  await assert.rejects(c.descifrarValor(llave, a, "id-2"), { codigo: "valor_malo" });
});
test("contraseña mala: no abre; la buena sí abre y lee lo cifrado antes", async () => {
  const { fila, llave } = await c.crearBoveda(PASS, V);
  const v = await c.cifrarValor(llave, SECRETO, "x");
  await assert.rejects(c.abrir(fila, "otra contraseña distinta"), { codigo: "clave_mala" });
  assert.equal(await c.descifrarValor(await c.abrir(fila, PASS), v, "x"), SECRETO);
});
test("la contraseña tiene un mínimo", async () => {
  await assert.rejects(c.crearBoveda("corta", V), { codigo: "corta" });
});
test("cada bóveda lleva sal, IV y clave distintas; la contraseña y la recuperación tienen sales distintas", async () => {
  const a = (await c.crearBoveda(PASS, V)).fila, b = (await c.crearBoveda(PASS, V)).fila;
  assert.notEqual(a.sal, b.sal); assert.notEqual(a.iv, b.iv); assert.notEqual(a.llave, b.llave);
  assert.notEqual(a.sal, a.rec_sal); assert.notEqual(a.iv, a.rec_iv); assert.notEqual(a.llave, a.rec_llave);
  assert.equal(a.vueltas, V);
});
test("lo que se guarda en la fila cumple lo que pide la base (base64 y largos del SQL 0050)", async () => {
  const { fila } = await c.crearBoveda(PASS, c.VUELTAS);
  const b64 = /^[A-Za-z0-9+/]+={0,2}$/;
  for (const k of ["sal", "iv", "llave", "rec_sal", "rec_iv", "rec_llave"]) assert.match(fila[k], b64, k);
  assert.ok(fila.sal.length >= 16 && fila.sal.length <= 64 && fila.iv.length >= 16 && fila.iv.length <= 24);
  assert.ok(fila.llave.length >= 40 && fila.llave.length <= 200);
  assert.ok(fila.vueltas >= 600000 && fila.rec_vueltas >= 600000);
  const v = await c.cifrarValor((await c.abrir(fila, PASS)), "", "i"); // el valor más corto posible
  assert.ok(v.valor.length >= 24 && v.iv.length >= 16);
});
test("el código de recuperación: 160 bits, con guiones, y abre la bóveda", async () => {
  const { fila, codigo, llave } = await c.crearBoveda(PASS, V);
  assert.match(codigo, /^([A-HJ-NP-Z2-9]{4}-){7}[A-HJ-NP-Z2-9]{4}$/);
  assert.ok(c.codigoValido(codigo) && !c.codigoValido("ABCD-EFGH") && !c.codigoValido(codigo.replace(/.$/, "0")));
  const v = await c.cifrarValor(llave, SECRETO, "x");
  const k = await c.abrirConCodigo(fila, codigo.toLowerCase().replaceAll("-", " "));
  assert.equal(await c.descifrarValor(k, v, "x"), SECRETO);
  await assert.rejects(c.abrirConCodigo(fila, c.nuevoCodigo()), { codigo: "clave_mala" });
  assert.notEqual(c.nuevoCodigo(), c.nuevoCodigo());
});
test("cambiar la contraseña: la vieja deja de abrir, la nueva abre, los valores viejos se leen y el código sigue valiendo", async () => {
  const { fila, codigo, llave } = await c.crearBoveda(PASS, V);
  const v = await c.cifrarValor(llave, SECRETO, "x");
  await assert.rejects(c.cambiarContrasena(fila, "no es esa contraseña", "contraseña nueva 123", V), { codigo: "clave_mala" });
  const nueva = { ...fila, ...(await c.cambiarContrasena(fila, PASS, "contraseña nueva 123", V)) };
  assert.equal(nueva.rec_llave, fila.rec_llave);
  await assert.rejects(c.abrir(nueva, PASS), { codigo: "clave_mala" });
  assert.equal(await c.descifrarValor(await c.abrir(nueva, "contraseña nueva 123"), v, "x"), SECRETO);
  assert.equal(await c.descifrarValor(await c.abrirConCodigo(nueva, codigo), v, "x"), SECRETO);
});
test("recuperar con el código pone una contraseña nueva y lee lo de antes", async () => {
  const { fila, codigo, llave } = await c.crearBoveda(PASS, V);
  const v = await c.cifrarValor(llave, SECRETO, "x");
  await assert.rejects(c.recuperar(fila, "ABCD", "contraseña nueva 123", V), { codigo: "codigo_malo" });
  const { columnas, llave: k } = await c.recuperar(fila, codigo, "contraseña nueva 123", V);
  assert.equal(await c.descifrarValor(k, v, "x"), SECRETO);
  assert.equal(await c.descifrarValor(await c.abrir({ ...fila, ...columnas }, "contraseña nueva 123"), v, "x"), SECRETO);
});
test("la clave de bóveda no se puede sacar del navegador (no extraíble)", async () => {
  const { fila } = await c.crearBoveda(PASS, V);
  await assert.rejects(globalThis.crypto.subtle.exportKey("raw", await c.abrir(fila, PASS)));
});

// ---- Lo que sale hacia la base: nunca el valor ni la contraseña en claro ----
function baseFalsa() {
  const pedidos = [], tablas = { boveda: [], boveda_claves: [] };
  const consulta = (tabla) => {
    const q = { _f: [], _op: "select" };
    const api = {
      insert: (f) => { pedidos.push({ tabla, op: "insert", cuerpo: f }); tablas[tabla].push(structuredClone(f)); return api; },
      update: (f) => { pedidos.push({ tabla, op: "update", cuerpo: f }); q._op = "update"; q._set = f; return api; },
      delete: () => { q._op = "delete"; return api; },
      select: () => { q._sel = true; return api; }, order: () => api, not: () => api,
      eq: (col, v) => { q._f.push([col, v]); return api; },
      maybeSingle: async () => ({ data: tablas[tabla][0] ?? null, error: null }),
      then: (ok) => {
        let rows = tablas[tabla].filter((r) => q._f.every(([k, v]) => r[k] === v));
        if (q._op === "update") rows.forEach((r) => Object.assign(r, q._set));
        if (q._op === "delete") tablas[tabla] = tablas[tabla].filter((r) => !rows.includes(r));
        return Promise.resolve({ data: q._op === "select" || (q._sel && q._op === "update") ? rows : null, error: null }).then(ok);
      },
    };
    return api;
  };
  return { db: { from: consulta }, pedidos, tablas };
}
test("crear la bóveda y guardar, leer, cambiar y borrar una clave: nada en claro llega a la base", async () => {
  const { db, pedidos, tablas } = baseFalsa();
  assert.equal((await d.leerBoveda(db)).estado, "sin_boveda");
  const { fila, llave } = await d.crear(db, PASS, V);
  assert.equal((await d.leerBoveda(db)).estado, "hay");
  const id = await d.guardar(db, llave, { nombre: "GitHub", para_que: "Subir código", vence: "2027-01-30", valor: SECRETO });
  assert.equal((await d.listar(db)).length, 1);
  const [guardada] = await d.listar(db);
  assert.equal(await d.verValor(llave, guardada), SECRETO);
  await d.guardar(db, llave, { id, nombre: "GitHub", valor: SECRETO + "2" }); // cambia el valor
  await d.guardar(db, llave, { id, nombre: "GitHub 2", vence: null, valor: null }); // cambia solo el nombre: no toca el valor
  assert.equal(await d.verValor(llave, (await d.listar(db))[0]), SECRETO + "2");
  await d.borrar(db, id);
  assert.equal((await d.listar(db)).length, 0);
  const todo = JSON.stringify(pedidos);
  assert.ok(pedidos.length >= 4);
  for (const prohibido of [SECRETO, PASS, "ghp_"]) assert.ok(!todo.includes(prohibido), "salió en claro: " + prohibido.slice(0, 4));
  assert.ok(!pedidos.some((p) => p.tabla === "boveda_claves" && p.op === "update" && "valor" in p.cuerpo && p.cuerpo.nombre === "GitHub 2"), "cambiar el nombre no debe reescribir el valor");
  assert.ok(fila.llave && !("contrasena" in fila));
  assert.ok(tablas.boveda.length === 1);
});
test("los avisos de vencimiento piden solo nombre y fecha (sin iv ni valor)", async () => {
  let pedido = "";
  const db = { from: () => ({ select: (cols) => { pedido = cols; return { not: async () => ({ data: [{ id: "a", nombre: "G", vence: "2027-01-01" }], error: null }) }; } }) };
  assert.deepEqual(await d.metadatos(db), [{ id: "a", nombre: "G", vence: "2027-01-01" }]);
  assert.equal(pedido, "id, nombre, vence");
});
test("si la tabla aún no existe (SQL sin aplicar) no se rompe: «sin_tabla»", async () => {
  const falta = { code: "PGRST205", message: "Could not find the table 'public.boveda' in the schema cache" };
  const db = { from: () => ({ select: () => ({ maybeSingle: async () => ({ data: null, error: falta }), not: async () => ({ data: null, error: falta }) }) }) };
  assert.equal((await d.leerBoveda(db)).estado, "sin_tabla");
  assert.deepEqual(await d.metadatos(db), []);
  assert.equal(d.tablaFaltante({ message: "relation \"public.boveda\" does not exist" }), true);
  assert.equal(d.tablaFaltante({ message: "JWT expired" }), false);
});
test("el nombre y «para qué sirve» se guardan a la vista: no aceptan una clave pegada", async () => {
  assert.match(d.problemaDeTexto({ nombre: SECRETO }), /a la vista/);
  assert.match(d.problemaDeTexto({ nombre: "GitHub", para_que: "token: Zorro_1234Abc" }), /a la vista/);
  assert.match(d.problemaDeTexto({ nombre: "  " }), /nombre/);
  assert.equal(d.problemaDeTexto({ nombre: "GitHub", para_que: "Subir el código del servidor" }), null);
  const { db, pedidos } = baseFalsa();
  const { llave } = await c.crearBoveda(PASS, V);
  await assert.rejects(d.guardar(db, llave, { nombre: SECRETO, valor: "x" }), /a la vista/);
  assert.equal(pedidos.length, 0);
});

test("cambiar la contraseña o recuperar avisa si no cambió ninguna fila (otra pestaña la cambió antes)", async () => {
  const { db } = baseFalsa();
  const { fila } = await d.crear(db, PASS, V);
  const viejo = { ...fila, sal: "otra-sal-que-ya-no-existe" }; // la fila que esta pestaña cree tener ya no coincide
  await assert.rejects(d.cambiarClave(db, viejo, PASS, "contraseña nueva larga", V));
  const r = await d.cambiarClave(db, fila, PASS, "contraseña nueva larga", V);
  assert.ok(r.sal);
});
test("el largo del valor se mide en bytes (8000 letras con tilde no caben en el SQL)", async () => {
  const { db } = baseFalsa();
  const { llave } = await d.crear(db, PASS, V);
  await assert.rejects(d.guardar(db, llave, { nombre: "x", valor: "ñ".repeat(5000) }), /muy largo/);
  await d.guardar(db, llave, { nombre: "x", valor: "ñ".repeat(3000) });
});
