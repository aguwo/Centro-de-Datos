import { test } from "node:test";
import assert from "node:assert/strict";
import { claseDe, tamanoDicho, partesDelNombre, avisoSinServidor, tipoDe, fechaCorta, detalleHallado, tiposDe, filtrarArchivos, moverArchivo } from "../docs/js/archivos-carpeta-datos.js";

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
  // Quien entra por internet no tiene Tailscale ni permiso que dar.
  for (const p of ["prompt", "denied", null]) assert.doesNotMatch(avisoSinServidor(p, false, true).texto, /Tailscale|red local/);
});

test("tipo y fecha como en el boceto", () => {
  assert.deepEqual(tipoDe({ nombre: "Clase 08.pptx", tipo: "x/x" }), { nombre: "PowerPoint", color: "ppt" });
  assert.deepEqual(tipoDe({ nombre: "web.zip", tipo: "application/zip" }), { nombre: "Comprimido", color: "otro" });
  assert.deepEqual(tipoDe({ nombre: "a.docx", tipo: "x/x" }), { nombre: "Word", color: "word" });
  assert.equal(fechaCorta("2026-11-03T15:00:00", new Date("2026-12-25T12:00:00")), "03-nov");
  assert.equal(fechaCorta("2025-11-20T15:00:00", new Date("2026-12-25T12:00:00")), "20-nov-2025");
});

test("en el buscador: dónde está y qué dice, con la página solo si hay más de una", () => {
  const a = { nombre: "guía.pdf", tipo: "application/pdf", paginas: 9, partes: [{ pagina: 4, extracto: "la entropía" }] };
  assert.equal(detalleHallado(a, "Física"), "PDF en Física · pág. 4: la entropía");
  assert.equal(detalleHallado({ ...a, paginas: 1 }), "PDF · la entropía");
  assert.equal(detalleHallado({ ...a, partes: [] }, "Física"), "PDF en Física");
});

test("en la carpeta: se filtra por nombre sin tildes y por tipo", () => {
  const archivos = [{ nombre: "Guía de Física.pdf", tipo: "application/pdf" }, { nombre: "foto física.jpg", tipo: "image/jpeg" }, { nombre: "acta.docx", tipo: "x/x" }];
  const nombres = (t, tipo) => filtrarArchivos(archivos, t, tipo).map((a) => a.nombre);
  assert.deepEqual(tiposDe(archivos), ["Imagen", "PDF", "Word"]);
  assert.deepEqual(nombres("fisica guia", ""), ["Guía de Física.pdf"]);
  assert.deepEqual(nombres("física", "Imagen"), ["foto física.jpg"]);
  assert.equal(nombres("", "").length, 3);
});

test("mover: papelera y recuperar; si no llega a la otra carpeta, vuelve a la suya o se avisa dónde quedó", async () => {
  const a = { id: "x", nodo: "origen" };
  const correr = async (fallan) => {
    const hecho = [];
    const pedir = async (ruta, { metodo = "GET", cuerpo } = {}) => {
      const paso = `${metodo} ${ruta.split("/")[3]}${cuerpo ? " " + cuerpo.nodo : ""}`;
      hecho.push(paso);
      if (fallan.includes(paso)) throw new Error("no se pudo");
      return { id: "x" };
    };
    const error = await moverArchivo(pedir, a, "destino").then(() => "", (e) => e.message);
    return { hecho, error };
  };
  assert.deepEqual(await correr([]), { error: "", hecho: ["GET destino", "DELETE origen", "POST x destino"] });
  assert.deepEqual(await correr(["GET destino"]), { error: "no se pudo", hecho: ["GET destino"] });
  assert.deepEqual((await correr(["POST x destino"])).hecho.at(-1), "POST x origen");
  assert.match((await correr(["POST x destino", "POST x origen"])).error, /papelera/);
});
