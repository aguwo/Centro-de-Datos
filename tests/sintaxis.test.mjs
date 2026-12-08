// Paso 248: cada módulo de la web se puede leer. Las pruebas no importan los que usan el DOM, y un nombre importado
// dos veces (un «completar» de acciones.js y otro nuevo) dejaba la web entera sin cargar con todo en verde.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

test("todos los módulos de docs/js se pueden leer", () => {
  const carpeta = new URL("../docs/js/", import.meta.url);
  for (const archivo of readdirSync(carpeta).filter((a) => a.endsWith(".js"))) {
    const r = spawnSync(process.execPath, ["--input-type=module", "--check"], { input: readFileSync(new URL(archivo, carpeta)) });
    assert.equal(r.status, 0, `${archivo}: ${r.stderr}`);
  }
});
