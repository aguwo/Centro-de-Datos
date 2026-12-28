// Paso 216: cada versión tiene su novedad en docs/novedades.json. La escribe scripts/armar-version.mjs con la nota del PR.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { VERSION, novedadValida, juntarNovedades, compararVersiones } from "../docs/js/version.js";

const novedades = JSON.parse(readFileSync(new URL("../docs/novedades.json", import.meta.url), "utf8"));

test("la versión actual tiene su novedad", () => {
  assert.ok(novedades.some((n) => n.version === VERSION),
    `falta la novedad de la v${VERSION} en docs/novedades.json: cuenta en simple qué cambia para quien usa la web`);
});

test("las novedades del archivo cumplen las reglas de la base", () => {
  assert.ok(Array.isArray(novedades));
  for (const n of novedades) {
    assert.ok(novedadValida(n), `la novedad v${n.version} no cumple las reglas (versión, fecha AAAA-MM-DD, título de 1 a 120, texto hasta 4000, importancia, foto)`);
    assert.deepEqual(Object.keys(n).filter((k) => !["version", "fecha", "titulo", "texto", "foto", "importancia"].includes(k)), [], `v${n.version}: campo desconocido`);
    if (n.foto) assert.ok(existsSync(new URL("../docs/" + n.foto, import.meta.url)), `v${n.version}: la foto docs/${n.foto} no existe`);
    // Paso 217 (pedido de Agustín): las destacadas llevan imagen, un archivo de docs/novedades/ (mirar.sh con RECORTE).
    if (n.importancia === "destacada") assert.ok(n.foto, `v${n.version} es destacada: lleva foto (docs/novedades/vX-Y-Z.webp)`);
    assert.ok(compararVersiones(n.version, VERSION) <= 0, `v${n.version} es más nueva que la web (v${VERSION})`);
  }
  const versiones = novedades.map((n) => n.version);
  assert.equal(new Set(versiones).size, versiones.length, "hay dos novedades con la misma versión");
  assert.deepEqual(versiones, [...versiones].sort((a, b) => compararVersiones(b, a)), "van de la más nueva a la más vieja");
});

test("la base manda sobre el archivo, y lo inválido no se muestra", () => {
  const juntas = juntarNovedades(
    [{ version: "1.0.1", fecha: "2026-12-06", titulo: "Del PR" }, { version: "1.0.0", fecha: "2026-12-06", titulo: "Vieja" },
      { version: "1.0.2", fecha: "2026-12-06", titulo: "Con foto de afuera", foto: "https://otro.sitio/x.png" }],
    [{ version: "1.0.0", titulo: "Corregida", publicada: true }]);
  assert.deepEqual(juntas.map((n) => [n.version, n.titulo, n.origen]), [["1.0.1", "Del PR", "repo"], ["1.0.0", "Corregida", "base"]]);
  assert.equal(juntas[0].publicada, true, "lo del archivo ya está publicado");
  assert.equal(juntas[0].importancia, "normal");
  assert.deepEqual(juntarNovedades(null, null), []);
  const conFoto = juntarNovedades([{ version: "1.0.0", fecha: "2026-12-06", titulo: "A", foto: "novedades/a.webp" }], [{ version: "1.0.0", titulo: "B", foto: null }]);
  assert.equal(conFoto[0].foto, "novedades/a.webp", "si la base no trae foto, queda la del archivo");
});
