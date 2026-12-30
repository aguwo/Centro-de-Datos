// Paso 307: las páginas fijas donde se puede poner un bloque programado.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PAGINAS_FIJAS, llaveDeFijos, llaveDeEspera, ESPERA } from "../docs/js/paginas-fijas.js";
import { idsDePaginas, limpiarSecciones, conPendientes, esProgramado } from "../docs/js/vista-carpeta.js";
const leer = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("la web y el MCP tienen la misma lista", () => {
  assert.equal(leer("docs/js/paginas-fijas.js"), leer("supabase/functions/mcp/paginas-fijas.js"));
});
test("cada página fija es un apartado con ese nombre, y las que faltan son a propósito", () => {
  const deLaWeb = Object.fromEntries([...leer("docs/js/apartados.js").split("export const CAJONES")[0].matchAll(/\bid: "([\w-]+)",\s+nombre: "([^"]+)"/g)].map((m) => [m[1], m[2]]));
  for (const [id, nombre] of Object.entries(PAGINAS_FIJAS)) assert.equal(deLaWeb[id], nombre, id);
  // Una página nueva se suma a paginas-fijas.js, o aquí si no debe llevar bloques.
  assert.deepEqual(Object.keys(deLaWeb).filter((id) => !PAGINAS_FIJAS[id]).sort(), ["ajustes", "archivos", "claves", "fotos", "mapa", "pagina"]);
});
test("sus filas no se confunden con las de otras cosas ni entre sí", () => {
  const id = "a0000000-0000-0000-0000-000000000001", llaves = [llaveDeFijos("hoy"), llaveDeEspera("hoy", id), llaveDeEspera("salud-hoy", id)];
  assert.deepEqual(idsDePaginas(new Map(llaves.map((k) => [k, []]))), []);
  assert.equal(new Set(llaves).size, 3);
  assert.ok(llaves[1].startsWith(ESPERA) && !llaves[0].startsWith(ESPERA));
});
test("guarda lo mismo que una página de carpeta: lo de antes y, al final, los que esperan", () => {
  const guardadas = limpiarSecciones([{ programado: "habitos", ancho: 2, alto: 9 }, { muestra: "todo", como: "lista" }, 3]).filter(esProgramado);
  assert.deepEqual(conPendientes(guardadas, ["habitos", "b1"]), [{ programado: "habitos", ancho: 2 }, { programado: "b1" }]);
});
