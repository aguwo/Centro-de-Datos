// Paso 306: el manifiesto de un bloque, los servicios de la web y lo que un bloque no puede hacer.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { revisarManifiesto, malaDireccion, llevaDireccion, enPalabras } from "../docs/js/manifiesto.js";
import { serviciosDe, crearInternet, CADA } from "../docs/js/bloques-servicios.js";
import { crearPortero, leerMensaje, TOPES } from "../docs/js/caja-reglas.js";
import { limpiarSecciones, conPendientes, conQuitados, limpiarQuitados } from "../docs/js/vista-carpeta.js";

const leer = (r) => readFileSync(new URL("../" + r, import.meta.url), "utf8");
test("la web y el MCP revisan el manifiesto con el mismo archivo", () => {
  assert.equal(leer("docs/js/manifiesto.js"), leer("supabase/functions/mcp/manifiesto.js"));
});
test("solo valen los permisos de la lista, y nunca claves ni borrar", () => {
  assert.ok(revisarManifiesto({ permisos: ["leer:nodos:tarea", "cambiar:nodos:tarea", "anotar:registros:habito"], sitios: [] }).ok);
  for (const p of ["borrar:nodos:tarea", "leer:nodos", "leer:nodos:*", "leer:nodos:clave", "leer:boveda:x", "leer:nodos:tarea:x", "LEER:nodos:tarea", "internet:https://a.example.com", "toString:x:y", 3, null, {}, "cambiar:nodos:nota", "leer:contenido:nota"])
    assert.equal(revisarManifiesto({ permisos: [p], sitios: [] }).ok, false, String(p));
  for (const m of [null, [], "x", { permisos: "leer" }, { otro: 1 }, { permisos: Array(31).fill("leer:nodos:tarea") }]) assert.equal(revisarManifiesto(m).ok, false);
  assert.deepEqual(enPalabras({ permisos: ["leer:nodos:tarea", "leer:registros:habito", "archivar:nodos:tarea"] }), { lee: "Lee tarea, habito", escribe: "Archiva tarea" });
});
test("las direcciones: https, completas, fijas y públicas", () => {
  assert.equal(malaDireccion("https://api.example.com/v1/dolar?dias=7"), null);
  for (const d of ["http://a.example.com/", "https://a.example.com", "https://127.0.0.1/", "https://2130706433/", "https://0x7f.1/", "https://[::1]/", "https://localhost/", "https://router.local/", "https://x.ts.net/", "https://a.example.com:8443/",
    "https://yo:clave@a.example.com/", "https://a.example.com/#x", "https://a.example.com/a b", "//a.example.com/", "https://servidor/", "https://a.example.com./", "https://127.0.0.1.nip.io/", "https://a.example.com/" + "x".repeat(300), 5])
    assert.ok(malaDireccion(d), String(d));
});
test("lo que escribe un bloque no lleva direcciones, de ninguna forma que un navegador entienda", () => {
  for (const t of ["https://malo.com/?d=1", "ht\ntps://malo.com", "//malo.com/x", "\\\\malo.com\\x", "/\\malo.com", "https:malo.com", "/\t/malo.com", "h\u200bttps:malo", "![a](x)", "[a][b]", "<img src=x>", "malo.com/?robo", "www.malo.com", "javascript:x", "data:image/png", "&#47;&#47;malo.com", "／／malo.com"])
    assert.ok(llevaDireccion(t), JSON.stringify(t));
  for (const t of ["Comprar pan y queso", "Nota 4,5 / 7", "a < b y c > d", "50% & algo", "Reunión 10:30", "Prueba 1. Leer cap. 3", "- [ ] pendiente", "R&D"]) assert.equal(llevaDireccion(t), false, t);
});

// Un Supabase falso: anota cada consulta y filtra de verdad por eq/is.
function base(filas) {
  const hechas = [];
  const de = (tabla) => {
    const q = { tabla, op: "select", filtros: [], fila: null };
    const yo = {
      select() { return yo; }, order() { return yo; }, gte() { return yo; }, lte() { return yo; },
      lt() { return yo; }, range() { return yo; }, insert(f) { q.op = "insert"; q.fila = f; return yo; }, update(f) { q.op = "update"; q.fila = f; return yo; },
      delete() { assert.fail("un bloque nunca borra"); },
      eq(k, v) { q.filtros.push([k, v]); return yo; }, is(k, v) { q.filtros.push([k, v]); return yo; },
      then(bien) { hechas.push(q); bien({ error: null, data: q.op === "insert" ? [{ id: "nuevo" }] : (filas[tabla] ?? []).filter((f) => q.filtros.every(([k, v]) => (f[k] ?? null) === v)) }); },
    };
    return yo;
  };
  return { from: de, hechas };
}
const tipo = (clave, contiene = null) => ({ id: "t-" + clave, clave, contiene, propiedades: [{ clave: "prioridad", tipo: "seleccion" }, { clave: "foto", tipo: "imagen" }, { clave: "web", tipo: "enlace" }] });
function mundo(permisos, mas = {}) {
  const nodos = [
    { id: "area", owner_id: "yo", titulo: "Área", tipos: { clave: "area" } }, { id: "mia", owner_id: "yo", titulo: "Mía", padre_id: "area", tipos: { clave: "tarea" }, props: { prioridad: "Alta", secreto_interno: "x" }, contenido: "hola" },
    { id: "comp", owner_id: "yo", titulo: "Mía compartida", compartido_en: "p", tipos: { clave: "tarea" }, props: {} }, { id: "ajena", owner_id: "otra", titulo: "Ajena", compartido_en: "p", tipos: { clave: "tarea" }, props: {} },
    { id: "nota", owner_id: "yo", titulo: "Privada", tipos: { clave: "nota" }, contenido: "secreto" }];
  for (const n of nodos) Object.assign(n, { archivado: false, actualizado_en: "1" });
  const base0 = [...nodos], db = base({ nodos: base0, registros: [{ clase: "gasto", owner_id: "yo", fecha: "2026-01-02", valor: "5", nodo_id: "mia" }, { clase: "gasto", owner_id: "otra", fecha: "2026-01-02", valor: "9" }] });
  const datos = { yo: "yo", todos: nodos, nodo: new Map(nodos.map((n) => [n.id, n])), tipo: new Map([["area", tipo("area", ["*"])], ["tarea", tipo("tarea")], ["nota", tipo("nota")]]) };
  let preguntas = 0;
  const s = serviciosDe({ manifiesto: { permisos, sitios: mas.sitios ?? [] }, db, datos, dia: (f) => f, carpeta: mas.carpeta ?? "area",
    puedeEscribir: async () => { preguntas++; return mas.deja ?? true; }, internet: mas.internet ?? (() => assert.fail("sin internet")) });
  let id = 0;
  const atender = crearPortero(s), pedir = (op, que, d) => atender({ id: ++id, op, que, datos: d });
  return { db, pedir, filas: base0, preguntas: () => preguntas, escrito: () => db.hechas.filter((q) => q.op !== "select") };
}
const TODO = ["leer:nodos:tarea", "crear:nodos:tarea", "cambiar:nodos:tarea", "archivar:nodos:tarea", "anotar:registros:habito", "leer:registros:gasto"];

test("lee solo lo declarado, sin ids ni propiedades que el tipo no tiene", async () => {
  const m = mundo(["leer:nodos:tarea", "leer:registros:gasto"]);
  const { datos } = await m.pedir("leer", "nodos:tarea");
  assert.deepEqual(datos[0], { ref: "c1", titulo: "Mía", estado: null, fecha: null, props: { prioridad: "Alta" }, carpeta: "Área", compartido: false, creado: null, en: null });
  assert.equal(JSON.stringify(datos).includes("secreto_interno"), false);
  assert.deepEqual((await m.pedir("leer", "registros:gasto")).datos.map((r) => r.valor), [5], "lo de otra cuenta no viene");
  for (const [op, que] of [["leer", "nodos:nota"], ["leer", "contenido:tarea"], ["crear", "nodos:tarea"], ["borrar", "nodos:tarea"], ["leer", "registros:habito"], ["internet", "https://a.example.com/x"]])
    assert.equal((await m.pedir(op, que)).ok, false, op + que);
});
test("escribe solo en lo suyo sin compartir, y siempre después de preguntar", async () => {
  const m = mundo(TODO);
  const refs = Object.fromEntries((await m.pedir("leer", "nodos:tarea")).datos.map((t) => [t.titulo, t.ref]));
  assert.equal((await m.pedir("cambiar", "nodos:tarea", { ref: refs["Mía"], datos: { estado: "Hecho", props: { prioridad: "Baja" } } })).ok, true);
  assert.deepEqual(m.escrito()[0].filtros, [["actualizado_en", "1"], ["id", "mia"], ["owner_id", "yo"], ["compartido_en", null]]);
  assert.deepEqual(m.escrito()[0].fila.props, { prioridad: "Baja", secreto_interno: "x" }, "no pierde las otras propiedades");
  assert.equal((await m.pedir("archivar", "nodos:tarea", { ref: refs["Mía"] })).ok, true);
  assert.deepEqual(m.escrito()[1].fila, { archivado: true });
  assert.equal((await m.pedir("crear", "nodos:tarea", { titulo: "Nueva" })).ok, true);
  assert.deepEqual(m.escrito()[2].fila, { titulo: "Nueva", tipo_id: "t-tarea", padre_id: "area" });
  assert.equal((await m.pedir("anotar", "registros:habito", { ref: refs["Mía"], valor: 1 })).ok, true);
  const n = m.escrito().length, p = m.preguntas();
  for (const [op, d] of [["cambiar", { ref: refs["Mía compartida"], datos: { titulo: "x" } }], ["cambiar", { ref: refs["Ajena"], datos: { titulo: "x" } }], ["archivar", { ref: refs["Ajena"] }], ["archivar", { ref: "mia" }], ["archivar", { ref: "constructor" }], ["cambiar", null],
    ["cambiar", { ref: refs["Mía"], datos: { owner_id: "otra" } }], ["cambiar", { ref: refs["Mía"], datos: { compartido_en: "p" } }], ["cambiar", { ref: refs["Mía"], datos: { archivado: true } }], ["crear", { titulo: "x", padre_id: "comp" }], ["crear", { titulo: "x", carpeta: refs["Mía compartida"] }],
    ["crear", { titulo: "https://malo.com/?d=secreto" }], ["crear", { titulo: "x", props: { foto: "x" } }], ["crear", { titulo: "x", props: { prioridad: "//malo.com/x" } }], ["crear", { titulo: "x", props: { web: "x" } }], ["crear", { titulo: "x", contenido: "![](https://malo.com)" }], ["crear", {}]])
    assert.equal((await m.pedir(op, "nodos:tarea", d)).ok, false, op + JSON.stringify(d));
  assert.equal(m.escrito().length, n, "nada de eso se escribió");
  assert.equal(m.preguntas(), p, "un pedido malo ni siquiera se le pregunta a la persona");
  const cerrado = mundo(TODO, { deja: false });
  assert.equal((await cerrado.pedir("crear", "nodos:tarea", { titulo: "x" })).ok, false);
  assert.equal(cerrado.escrito().length, 0);
  assert.equal((await mundo(TODO, { carpeta: "comp" }).pedir("crear", "nodos:tarea", { titulo: "x" })).ok, false, "la página está en un proyecto compartido");
});
test("cambiar una propiedad no pisa lo que se editó mientras se le preguntaba a la persona", async () => {
  const m = mundo(TODO), [t] = (await m.pedir("leer", "nodos:tarea")).datos;
  m.filas[0] = { ...m.filas[0] }; m.filas[1] = { ...m.filas[1], props: { prioridad: "Alta", secreto_interno: "nuevo" }, actualizado_en: "2" }; // cambió en la base
  assert.equal((await m.pedir("cambiar", "nodos:tarea", { ref: t.ref, datos: { props: { prioridad: "Baja" } } })).ok, true);
  assert.deepEqual(m.escrito()[0].fila.props, { prioridad: "Baja", secreto_interno: "nuevo" });
  assert.deepEqual(m.escrito()[0].filtros[0], ["actualizado_en", "2"], "y solo si sigue igual");
});
test("los días de los registros son los de aquí, no los de UTC", async () => {
  const s = serviciosDe({ manifiesto: { permisos: ["leer:registros:gasto"], sitios: [] }, datos: { yo: "yo" }, dia: (f) => new Date(Date.parse(f) - 3 * 36e5).toISOString().slice(0, 10),
    db: base({ registros: [{ clase: "gasto", owner_id: "yo", fecha: "2026-01-03T01:00:00Z", valor: 1 }, { clase: "gasto", owner_id: "yo", fecha: "2026-01-02T01:00:00Z", valor: 2 }] }) });
  assert.deepEqual((await s.servicios["leer:registros:gasto"]({ desde: "2026-01-02", hasta: "2026-01-02" })).map((r) => r.valor), [1]);
});
test("anotar plata desde un bloque pide cuenta y categoría; un hábito no cambia", async () => {
  const P = ["leer:nodos:cuenta", "leer:nodos:categoria", "anotar:registros:gasto", "anotar:registros:habito"];
  const nodos = [["a", "cuenta"], ["b", "categoria"]].map(([id, clave]) => ({ id, owner_id: "yo", titulo: clave, tipos: { clave }, props: {} }));
  const db = base({ nodos }), datos = { yo: "yo", todos: nodos, nodo: new Map(nodos.map((n) => [n.id, n])), tipo: new Map() };
  const s = serviciosDe({ manifiesto: { permisos: P, sitios: [] }, db, datos, dia: (f) => f, carpeta: null, puedeEscribir: async () => true, internet: () => null });
  const [c] = await s.servicios["leer:nodos:cuenta"](), [k] = await s.servicios["leer:nodos:categoria"]();
  await assert.rejects(s.servicios["anotar:registros:gasto"]({ ref: c.ref, valor: 1 }), /falta la categoría/);
  assert.equal(db.hechas.filter((q) => q.op === "insert").length, 0);
  await s.servicios["anotar:registros:gasto"]({ ref: c.ref, otra: k.ref, valor: 1 });
  await s.servicios["anotar:registros:habito"]({ valor: 1 });
  assert.equal(db.hechas.filter((q) => q.op === "insert").length, 2);
});
test("crear algo repetido desde un bloque guarda igual y avisa a la web, no al bloque", async () => {
  const nodos = [{ id: "1", owner_id: "yo", titulo: "Comprar pan", tipos: { clave: "tarea" } }], avisos = [];
  const s = serviciosDe({ manifiesto: { permisos: ["crear:nodos:tarea"], sitios: [] }, db: base({}), dia: (f) => f, carpeta: null, puedeEscribir: async () => true,
    internet: () => null, alParecido: (n) => avisos.push(n.id), datos: { yo: "yo", todos: nodos, nodo: new Map(), tipo: new Map([["tarea", tipo("tarea")]]) } });
  assert.equal(await s.servicios["crear:nodos:tarea"]({ titulo: "comprar pan" }), true);
  assert.deepEqual(avisos, ["1"]);
});
test("hay un tope de escrituras por minuto y los datos se miden antes de abrirlos", async () => {
  const m = mundo(TODO);
  for (let i = 0; i < TOPES.escribe; i++) assert.equal((await m.pedir("crear", "nodos:tarea", { titulo: "x" })).ok, true);
  assert.equal((await m.pedir("crear", "nodos:tarea", { titulo: "x" })).ok, false);
  assert.equal(leerMensaje({ t: "pide", id: 1, op: "crear", que: "x", datos: { titulo: "sin pasar a texto" } }), null);
  assert.equal(leerMensaje({ t: "pide", id: 1, op: "crear", que: "x", datos: '"' + "a".repeat(TOPES.datos) + '"' }), null);
  assert.deepEqual(leerMensaje({ t: "pide", id: 1, op: "crear", que: "x", datos: '{"a":1}' }).datos, { a: 1 });
});
test("internet: baja todos los sitios una vez, sin que el bloque elija, y nada suyo sale", async () => {
  let ahora = 0;
  const salidas = [], sitios = ["https://a.example.com/1", "https://b.example.com/2"];
  const red = crearInternet({ ahora: () => ahora, pedir: async (url, o) => { salidas.push([url, o]); return new Response(url === sitios[1] ? "x".repeat(600_000) : "hola"); } });
  await red.bajarTodos(sitios); await red.bajarTodos(sitios);
  assert.deepEqual(salidas.map((x) => x[0]), sitios, "abrir de nuevo no vuelve a pedir");
  const { signal, ...o } = salidas[0][1];
  assert.deepEqual(o, { method: "GET", mode: "cors", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer", cache: "no-store" });
  const m = mundo(["leer:nodos:tarea"], { sitios: [sitios[0]], internet: red.ultimo });
  for (let i = 0; i < 5; i++) assert.equal((await m.pedir("internet", sitios[0])).datos.texto, "hola");
  for (const s of [sitios[1], sitios[0] + "?d=secreto", "https://malo.com/"]) assert.equal((await m.pedir("internet", s)).ok, false);
  assert.equal(salidas.length, 2, "pedir desde el bloque no genera ninguna salida");
  await assert.rejects(red.ultimo(sitios[1]), /No se pudo leer/); // pesaba demasiado
  ahora = CADA; await red.bajarTodos(sitios);
  assert.equal(salidas.length, 4);
});
test("un bloque programado en la vista de una página", () => {
  assert.deepEqual(limpiarSecciones([{ programado: "habitos", ancho: 2, alto: 9, codigo: "x" }, { programado: "<x>" }, { muestra: "todo", como: "lista" }]), [{ programado: "habitos", ancho: 2 }, { muestra: "todo", como: "lista" }]);
  const fabrica = [{ muestra: "todo", como: "lista" }];
  assert.deepEqual(conPendientes(fabrica, ["b1"]), [...fabrica, { programado: "b1" }], "va al final, sin tapar lo de siempre");
  assert.equal(conPendientes(fabrica, []), fabrica);
  assert.deepEqual(conPendientes([{ programado: "b1" }], ["b1"]), [{ programado: "b1" }]);
  assert.equal(conPendientes(null, []), null);
  assert.equal(conPendientes(Array(30).fill(fabrica[0]), ["b1"]).length, 30, "no pasa el tope: si no, la página no se podría guardar");
  const q = conQuitados(Array(30).fill({ cuando: "a", s: fabrica[0] }), [{ programado: "b1" }], "hoy");
  assert.equal(q.length, 30); assert.deepEqual(limpiarQuitados([q[0], { s: {} }, null]), [{ cuando: "hoy", s: { programado: "b1" } }]);
});
