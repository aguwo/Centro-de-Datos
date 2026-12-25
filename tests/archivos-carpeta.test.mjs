import { test } from "node:test";
import assert from "node:assert/strict";
import { claseDe, tamanoDicho, partesDelNombre, avisoSinServidor } from "../docs/js/archivos-carpeta-datos.js";

test("cómo se ve cada archivo, su peso y el nombre sin la extensión", () => {
  const de = (nombre, tipo) => claseDe({ nombre, tipo });
  assert.deepEqual([de("a.pdf", "application/pdf"), de("A.DOCX", "x"), de("f.jpg", "image/jpeg"), de("v.mp4", "video/mp4"), de("s.mp3", "audio/mpeg"), de("h.html", "application/octet-stream")],
    ["pdf", "word", "imagen", "video", "audio", "otro"]);
  assert.deepEqual([tamanoDicho(10), tamanoDicho(5 * 1024 ** 2), tamanoDicho(1.5 * 1024 ** 3)], ["1 kB", "5 MB", "1,5 GB"]);
  assert.deepEqual([partesDelNombre("informe.final.pdf"), partesDelNombre(".env"), partesDelNombre("sin")], [["informe.final", ".pdf"], [".env", ""], ["sin", ""]]);
});

test("sin servidor se explica según el permiso de red local", () => {
  assert.equal(avisoSinServidor("prompt").boton, "Conectar");
  assert.match(avisoSinServidor("denied").texto, /bloqueado/);
  assert.match(avisoSinServidor("prompt", true).texto, /No llego/); // ya se intentó: no se repite «Conectar»
  for (const p of ["granted", null]) assert.match(avisoSinServidor(p).texto, /Tailscale/);
});
