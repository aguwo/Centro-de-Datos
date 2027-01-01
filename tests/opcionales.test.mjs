// Las propiedades opcionales del alimento: se guardan y se leen, sin llenar la ficha ni las tablas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { seUsa, nutrientesDe, llaveDeUso } from "../docs/js/opcionales.js";
import { columnasDeVista, usarEnUso } from "../docs/js/tabla.js";
import { conAjuste, mostrar } from "../docs/js/ajuste-columnas.js";
import { serviciosDe } from "../docs/js/bloques-servicios.js";

const kcal = { clave: "kcal_100g", nombre: "kcal", tipo: "numero" }, despensa = { clave: "despensa", nombre: "Despensa", tipo: "seleccion", opcional: true, grupo: "despensa" },
  compra = { clave: "compra", nombre: "Compra", tipo: "seleccion", opcional: true, grupo: "despensa" }, azucar = { clave: "azucares_100g", nombre: "Azúcares", tipo: "numero", opcional: true, grupo: "nutrientes" };
const props = [kcal, despensa, compra, azucar], alimento = (p, id = "a") => ({ id, titulo: id, tipos: { clave: "alimento" }, props: p, owner_id: "yo" });

test("la despensa se ve entera si la usas; si no, aparte", () => {
  const van = (cosas, d) => props.filter((p) => seUsa(p, props, cosas, d)).map((p) => p.clave);
  assert.deepEqual(van([alimento({ azucares_100g: 1 })]), ["kcal_100g"]);
  assert.deepEqual(van([alimento({ despensa: "Bajo" })]), ["kcal_100g", "despensa", "compra"]);
  assert.deepEqual(van([], new Map([[llaveDeUso("despensa"), []]])), ["kcal_100g", "despensa", "compra"]);
});
test("a la tabla de alimentos no le aparecen columnas, pero se pueden pedir", () => {
  const cols = columnasDeVista([alimento({ despensa: "Bajo", azucares_100g: 3 })], () => ({ propiedades: props }));
  const ve = (a) => conAjuste(cols, a).filter((c) => !c.oculta).map((c) => c.clave);
  assert.deepEqual(ve(), ["_titulo", "kcal_100g", "despensa", "compra"]);
  assert.ok(ve(mostrar(undefined, "azucares_100g", false)).includes("azucares_100g"));
});
test("una tabla con solo algunos alimentos sigue mostrando la despensa si la usas en otros", () => {
  usarEnUso(() => [[alimento({ despensa: "Bajo" }), alimento({})], new Map()]);
  const cols = columnasDeVista([alimento({})], () => ({ propiedades: props })).filter((c) => c.porDefecto).map((c) => c.clave);
  usarEnUso((_, cosas) => [cosas]);
  assert.deepEqual(cols, ["_titulo", "kcal_100g", "despensa", "compra"]);
});
test("se guarda solo lo que vino, y la función de antes no estorba", () => {
  assert.deepEqual(nutrientesDe({ nutrientes: { azucares_100g: 0, fibra_100g: null, sal_100g: "1", otra: 3 } }), { azucares_100g: 0 });
  assert.deepEqual(nutrientesDe({ codigo: "1" }), {});
});
test("un bloque que lee alimentos recibe el azúcar sin pedir otro permiso", async () => {
  const todos = [alimento({ kcal_100g: 50, azucares_100g: 4.6 }), alimento({ kcal_100g: 50 }, "b")];
  const { servicios } = serviciosDe({ manifiesto: { permisos: ["leer:nodos:alimento"], sitios: [] }, db: {}, dia: (f) => f, carpeta: null, puedeEscribir: async () => false, internet() {},
    datos: { yo: "yo", todos, nodo: new Map(todos.map((n) => [n.id, n])), tipo: new Map([["alimento", { propiedades: props }]]), registros: [] } });
  const [a, b] = await servicios["leer:nodos:alimento"]();
  assert.equal(a.props.azucares_100g, 4.6);
  assert.ok(!("azucares_100g" in b.props));
});
test("las claves son las mismas en la función, la base y la guía", () => {
  const leer = (f) => readFileSync(new URL("../supabase/" + f, import.meta.url), "utf8");
  const sql = [...leer("migrations/0063_nutrientes_de_alimentos.sql").matchAll(/\('(\w+_100g)'/g)].map((m) => m[1]), guia = leer("functions/mcp/guia-bloques.ts");
  assert.deepEqual([...leer("functions/alimentos/index.ts").matchAll(/"(\w+_100g)", 1/g)].map((m) => m[1]), sql);
  for (const k of sql) assert.ok(guia.includes(k), k);
});
