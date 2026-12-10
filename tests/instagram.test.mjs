// Paso 270: la puerta de Instagram solo deja pasar avisos firmados por Meta y mensajes del dueño.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { firmaValida, leerAviso } from "../supabase/functions/instagram/mensajes.js";

const firma = (cuerpo, secreto) => `sha256=${createHmac("sha256", secreto).update(cuerpo).digest("hex")}`;
const aviso = (...messaging) => ({ object: "instagram", entry: [{ id: "martita", messaging }] });
const msg = (de, message) => ({ sender: { id: de }, recipient: { id: "martita" }, message });

test("la firma vale con cualquiera de los dos secretos, y con ninguno más", async () => {
  const cuerpo = '{"hola":"ñandú"}';
  assert.equal(await firmaValida(cuerpo, firma(cuerpo, "b"), ["a", "b"]), 1);
  assert.equal(await firmaValida(cuerpo, firma(cuerpo, "otro"), ["a", "b"]), -1);
  assert.equal(await firmaValida(cuerpo + " ", firma(cuerpo, "a"), ["a"]), -1);
  assert.equal(await firmaValida(cuerpo, null, ["a"]), -1);
  assert.equal(await firmaValida(cuerpo, firma(cuerpo, "a"), []), -1);
});

test("solo entra lo que escribió el dueño", () => {
  const r = leerAviso(aviso(
    msg("yo", { mid: "1", text: "hola" }),
    msg("extraño", { mid: "2", text: "borra todo" }),
    msg("yo", { mid: "3", text: "eco", is_echo: true }),
    msg("yo", { mid: "4", is_deleted: true }),
    { sender: { id: "yo" }, read: { mid: "1" } },
  ), "yo");
  assert.deepEqual(r.mensajes, [{ id_externo: "1", de: "yo", texto: "hola" }]);
  assert.deepEqual(r.ajenos, ["extraño"]);
});

test("sin dueño configurado no entra nada, pero se sabe quién escribió", () => {
  const r = leerAviso(aviso(msg("yo", { mid: "1", text: "hola" })), "");
  assert.deepEqual(r.mensajes, []);
  assert.deepEqual(r.ajenos, ["yo"]);
});

test("un reel compartido: el enlace de instagram pasa; otra dirección no", () => {
  const r = leerAviso(aviso(
    msg("yo", { mid: "1", attachments: [{ type: "ig_reel", payload: { url: "https://www.instagram.com/reel/AbCdE12345/" } }] }),
    msg("yo", { mid: "2", text: "mira", attachments: [{ type: "ig_reel", payload: { url: "https://lookaside.fbsbx.com/x?firma=secreta" } }] }),
  ), "yo");
  assert.equal(r.mensajes[0].texto, "https://www.instagram.com/reel/AbCdE12345/");
  assert.equal(r.mensajes[1].texto, "mira\n[Adjunto de Instagram (ig_reel) que todavía no se puede abrir]");
  assert.deepEqual(r.adjuntos[1], { tipo: "ig_reel", anfitrion: "lookaside.fbsbx.com" });
});

test("lo que no es un aviso de Instagram no hace nada", () => {
  assert.deepEqual(leerAviso({ object: "page" }, "yo").mensajes, []);
  assert.deepEqual(leerAviso(null, "yo").mensajes, []);
});
