// Paso 202 (antes 162): el número de versión es uno solo. Vive en docs/js/version.js; el agente lo repite y el CHANGELOG lo cuenta.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { VERSION, compararVersiones, porMostrar } from "../docs/js/version.js";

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

// Paso 212: las novedades que salen en la ventana al entrar.
test("compara versiones por número, no como texto", () => {
  assert.ok(compararVersiones("0.12.10", "0.12.9") > 0);
  assert.ok(compararVersiones("0.9.0", "0.12.0") < 0);
  assert.equal(compararVersiones("1.0.0", "1.0.0"), 0);
});

test("la ventana muestra solo lo destacado y publicado entre lo que viste y tu web", () => {
  const n = (version, importancia = "destacada", publicada = true, fecha = "2026-11-01") => ({ version, importancia, publicada, fecha });
  const lista = [n("0.12.7"), n("0.12.8"), n("0.12.9", "normal"), n("0.12.10", "destacada", false), n("0.12.11"), n("0.13.0")];
  assert.deepEqual(porMostrar(lista, "0.12.7", "0.12.11").map((x) => x.version), ["0.12.11", "0.12.8"]);
  assert.deepEqual(porMostrar(lista, null, "0.12.11", new Date("2026-12-06T12:00:00")), [], "una cuenta nueva no recibe todo lo de antes");
  const recientes = [n("0.12.9", "destacada", true, "2026-12-06"), n("0.12.8", "destacada", true, "2026-11-01"), n("0.12.10", "normal", true, "2026-12-06")];
  assert.deepEqual(porMostrar(recientes, null, "0.12.11", new Date("2026-12-06T12:00:00")).map((x) => x.version), ["0.12.9"],
    "sin «vista», solo las destacadas de los últimos 14 días");
  assert.deepEqual(porMostrar(lista, "0.12.11", "0.12.11"), [], "lo visto no vuelve a salir");
});
