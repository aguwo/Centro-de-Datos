// Paso 202 (antes 162): el número de versión es uno solo. Vive en docs/js/version.js; el agente lo repite y el CHANGELOG lo cuenta.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { VERSION } from "../docs/js/version.js";

const leer = (ruta) => readFileSync(new URL("../" + ruta, import.meta.url), "utf8");

test("la versión tiene la forma MAYOR.MENOR.PARCHE", () => {
  assert.match(VERSION, /^\d+\.\d+\.\d+$/);
});

test("el agente dice la misma versión que la web", () => {
  const agente = leer("supabase/functions/mcp/servidor.ts").match(/export const VERSION = "([^"]+)"/)?.[1];
  assert.equal(agente, VERSION, "cambia VERSION en supabase/functions/mcp/servidor.ts igual que en docs/js/version.js");
});

test("el CHANGELOG cuenta la versión actual", () => {
  const titulos = [...leer("CHANGELOG.md").matchAll(/^### v(\d+\.\d+\.\d+)/gm)].map((m) => m[1]);
  assert.equal(titulos[0], VERSION, "la primera versión del CHANGELOG.md tiene que ser la de docs/js/version.js");
});
